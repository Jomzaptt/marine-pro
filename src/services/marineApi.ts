import { GeoPoint, RemoteEnrichment, TaxonNode, TaxonRank } from '../types/taxonomy';
import {
  getCachedEnrichment,
  getCachedRemoteChildren,
  setCachedEnrichment,
  setCachedRemoteChildren,
} from './cacheDb';

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 5200): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    if (res.status === 204) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function mapRemoteRank(rawRank?: string): TaxonRank | null {
  if (!rawRank) return null;
  const r = rawRank.toLowerCase().trim();
  if (r === 'kingdom') return 'kingdom';
  if (r === 'phylum' || r === 'division') return 'phylum';
  if (r === 'subphylum' || r === 'subdivision') return 'subphylum';
  if (r === 'class' || r === 'megaclass' || r === 'superclass') return 'class';
  if (r === 'subclass' || r === 'infraclass') return 'subclass';
  if (r === 'order' || r === 'superorder' || r === 'suborder' || r === 'infraorder') return 'order';
  if (r === 'family' || r === 'superfamily' || r === 'subfamily') return 'family';
  if (r === 'genus' || r === 'subgenus') return 'genus';
  if (r === 'species') return 'species';
  return null;
}

const NEXT_FALLBACK_RANK: Record<TaxonRank, TaxonRank> = {
  root: 'kingdom',
  kingdom: 'phylum',
  phylum: 'class',
  subphylum: 'class',
  class: 'order',
  subclass: 'order',
  order: 'family',
  family: 'genus',
  genus: 'species',
  species: 'species',
};

interface WormsRecord {
  AphiaID: number;
  scientificname: string;
  authority?: string;
  rank?: string;
  status?: string;
  isMarine?: number;
}

interface GbifSpeciesResult {
  key: number;
  canonicalName?: string;
  scientificName?: string;
  authorship?: string;
  rank?: string;
  vernacularName?: string;
  numDescendants?: number;
}

interface InatTaxonResult {
  id: number;
  name: string;
  preferred_common_name?: string;
  english_common_name?: string;
  wikipedia_summary?: string;
  default_photo?: { medium_url?: string; square_url?: string; attribution?: string };
  taxon_photos?: { photo?: { medium_url?: string; large_url?: string; attribution?: string } }[];
}

/**
 * Resolve image URL chain for Mainland China direct connectivity:
 * 1. Local pre-bundled static image (if curated `/specimens/...`)
 * 2. Direct CDN (iNaturalist open data / GBIF)
 * 3. wsrv.nl Cloudflare global edge proxy rewrite (bypasses blocked wikimedia.org)
 */
export function getImageCandidateChain(primaryUrl?: string): string[] {
  if (!primaryUrl) return [];
  const candidates: string[] = [];
  if (primaryUrl.startsWith('/') || primaryUrl.startsWith('./')) {
    candidates.push(primaryUrl);
    return candidates;
  }
  const isBlockedDirectInCn =
    primaryUrl.includes('wikimedia.org') || primaryUrl.includes('wikipedia.org');

  const proxied = `https://wsrv.nl/?url=${encodeURIComponent(primaryUrl)}&w=800&q=82&output=webp`;
  if (isBlockedDirectInCn) {
    candidates.push(proxied);
  } else {
    candidates.push(primaryUrl);
    candidates.push(proxied);
  }
  return candidates;
}

/**
 * Quick localized common-name & thumbnail lookup via iNaturalist (locale=zh-CN)
 */
async function lookupInatMeta(latinName: string): Promise<{
  zhName?: string;
  enName?: string;
  thumbUrl?: string;
}> {
  const url = `https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(
    latinName
  )}&per_page=3&locale=zh-CN`;
  const data = await fetchJsonWithTimeout<{ results?: InatTaxonResult[] }>(url, 3800);
  const exact = data?.results?.find(
    (item) => item.name.toLowerCase() === latinName.toLowerCase()
  );
  if (!exact) return {};
  const hasChinese =
    exact.preferred_common_name && /[\u4e00-\u9fa5]/.test(exact.preferred_common_name);
  return {
    zhName: hasChinese ? exact.preferred_common_name : undefined,
    enName: exact.english_common_name || (!hasChinese ? exact.preferred_common_name : undefined),
    thumbUrl: exact.default_photo?.medium_url || exact.default_photo?.square_url,
  };
}

/**
 * Dual-Engine Mainland-Direct Infinite Taxonomic Expansion (WoRMS + GBIF)
 */
export async function expandRemoteChildren(parentNode: TaxonNode): Promise<{
  children: TaxonNode[];
  engine: 'cache' | 'worms' | 'gbif' | 'none';
}> {
  if (parentNode.rank === 'species') {
    return { children: [], engine: 'none' };
  }

  const cached = await getCachedRemoteChildren(parentNode.id);
  if (cached && cached.length > 0) {
    return { children: cached, engine: 'cache' };
  }

  let aphiaId = parentNode.aphiaId;
  if (!aphiaId && parentNode.nameLatin) {
    const cleanLatin = parentNode.nameLatin.replace(/_[a-z]+$/i, '');
    const resolvedId = await fetchJsonWithTimeout<number>(
      `https://www.marinespecies.org/rest/AphiaIDByName/${encodeURIComponent(
        cleanLatin
      )}?marine_only=true`,
      4500
    );
    if (typeof resolvedId === 'number' && resolvedId > 0) {
      aphiaId = resolvedId;
    }
  }

  const results: TaxonNode[] = [];
  let engineUsed: 'worms' | 'gbif' | 'none' = 'none';

  // Engine 1: WoRMS (World Register of Marine Species - authoritative marine-only taxonomy)
  if (aphiaId) {
    const wormsList = await fetchJsonWithTimeout<WormsRecord[]>(
      `https://www.marinespecies.org/rest/AphiaChildrenByAphiaID/${aphiaId}?marine_only=true&offset=1`,
      6000
    );
    if (Array.isArray(wormsList) && wormsList.length > 0) {
      engineUsed = 'worms';
      const accepted = wormsList
        .filter((r) => !r.status || r.status === 'accepted' || r.status === 'alternate representation')
        .slice(0, 45);

      for (const rec of accepted) {
        if (!rec.scientificname) continue;
        const mappedRank = mapRemoteRank(rec.rank) || NEXT_FALLBACK_RANK[parentNode.rank];
        const id = `worms-${rec.AphiaID}`;
        results.push({
          id,
          parentId: parentNode.id,
          rank: mappedRank,
          nameZh: rec.scientificname,
          nameLatin: rec.scientificname,
          authorYear: rec.authority,
          aphiaId: rec.AphiaID,
          summaryZh: `来自世界海洋物种目录（WoRMS #${rec.AphiaID}）的权威海洋分类单元，隶属 ${parentNode.nameZh}（${parentNode.nameLatin}）。点击可查看实拍图集、海域观测点或生成中文博物解读。`,
          isObscure: true,
          obscurityScore: mappedRank === 'species' ? 4 : 3,
          iconMotif: parentNode.iconMotif || 'shell',
          source: 'worms',
        });
      }
    }
  }

  // Engine 2 Fallback: GBIF Species API (also directly reachable in Mainland China)
  if (results.length === 0) {
    let gbifKey = parentNode.gbifKey;
    if (!gbifKey) {
      const cleanLatin = parentNode.nameLatin.replace(/_[a-z]+$/i, '');
      const match = await fetchJsonWithTimeout<{ usageKey?: number }>(
        `https://api.gbif.org/v1/species/match?name=${encodeURIComponent(cleanLatin)}`,
        4500
      );
      gbifKey = match?.usageKey;
    }

    if (gbifKey) {
      const gbifChildren = await fetchJsonWithTimeout<{ results?: GbifSpeciesResult[] }>(
        `https://api.gbif.org/v1/species/${gbifKey}/children?limit=45`,
        5500
      );
      if (gbifChildren?.results && gbifChildren.results.length > 0) {
        engineUsed = 'gbif';
        for (const rec of gbifChildren.results) {
          const latin = rec.canonicalName || rec.scientificName;
          if (!latin) continue;
          const mappedRank = mapRemoteRank(rec.rank) || NEXT_FALLBACK_RANK[parentNode.rank];
          results.push({
            id: `gbif-${rec.key}`,
            parentId: parentNode.id,
            rank: mappedRank,
            nameZh: rec.vernacularName || latin,
            nameLatin: latin,
            authorYear: rec.authorship,
            gbifKey: rec.key,
            summaryZh: `来自全球生物多样性信息网络（GBIF #${rec.key}）的分类节点，隶属 ${parentNode.nameZh}。点击可拉取实拍影像与全球海域分布记录。`,
            isObscure: true,
            obscurityScore: 4,
            iconMotif: parentNode.iconMotif || 'shell',
            source: 'gbif',
          });
        }
      }
    }
  }

  // Enrich top 8 expanded nodes with Chinese common names & real wildlife thumbnails from iNaturalist
  if (results.length > 0) {
    const topSlice = results.slice(0, 8);
    await Promise.allSettled(
      topSlice.map(async (item) => {
        const meta = await lookupInatMeta(item.nameLatin);
        if (meta.zhName) item.nameZh = meta.zhName;
        if (meta.enName) item.nameEn = meta.enName;
        if (meta.thumbUrl) item.imageUrl = meta.thumbUrl;
      })
    );
    await setCachedRemoteChildren(parentNode.id, results);
  }

  return { children: results, engine: engineUsed };
}

/**
 * Multi-source Rich Specimen Enrichment (Photos + GBIF Global Map Points + Optional Wiki Probe)
 */
export async function fetchTaxonEnrichment(node: TaxonNode): Promise<RemoteEnrichment> {
  const cached = await getCachedEnrichment(node.id);
  if (cached) return cached;

  const cleanLatin = node.nameLatin.replace(/_[a-z]+$/i, '');
  const photos: { url: string; attribution?: string; source: string }[] = [];
  const occurrences: GeoPoint[] = [];
  let wikiExtractZh: string | undefined;
  let wikiExtractEn: string | undefined;
  let resolvedGbifKey = node.gbifKey;

  const inatTask = (async () => {
    const data = await fetchJsonWithTimeout<{ results?: InatTaxonResult[] }>(
      `https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(
        cleanLatin
      )}&per_page=3&locale=zh-CN`,
      4800
    );
    const exact =
      data?.results?.find((r) => r.name.toLowerCase() === cleanLatin.toLowerCase()) ||
      data?.results?.[0];
    if (!exact) return;

    if (exact.taxon_photos && exact.taxon_photos.length > 0) {
      for (const tp of exact.taxon_photos.slice(0, 6)) {
        const url = tp.photo?.large_url || tp.photo?.medium_url;
        if (url) {
          photos.push({
            url,
            attribution: tp.photo?.attribution,
            source: 'iNaturalist 野外实拍',
          });
        }
      }
    } else if (exact.default_photo?.medium_url) {
      photos.push({
        url: exact.default_photo.medium_url,
        attribution: exact.default_photo.attribution,
        source: 'iNaturalist',
      });
    }
  })();

  const gbifTask = (async () => {
    if (!resolvedGbifKey) {
      const match = await fetchJsonWithTimeout<{ usageKey?: number }>(
        `https://api.gbif.org/v1/species/match?name=${encodeURIComponent(cleanLatin)}`,
        4500
      );
      resolvedGbifKey = match?.usageKey;
    }
    if (!resolvedGbifKey) return;

    const occ = await fetchJsonWithTimeout<{
      results?: {
        decimalLatitude?: number;
        decimalLongitude?: number;
        country?: string;
        year?: number;
        depth?: number;
        media?: { type?: string; identifier?: string; rightsHolder?: string }[];
      }[];
    }>(
      `https://api.gbif.org/v1/occurrence/search?taxonKey=${resolvedGbifKey}&hasCoordinate=true&limit=45`,
      5200
    );

    for (const r of occ?.results || []) {
      if (typeof r.decimalLatitude === 'number' && typeof r.decimalLongitude === 'number') {
        occurrences.push({
          lat: r.decimalLatitude,
          lng: r.decimalLongitude,
          country: r.country,
          year: r.year,
          depth: r.depth,
        });
      }
      if (photos.length < 8 && r.media) {
        for (const m of r.media) {
          if (
            m.identifier &&
            (m.type === 'StillImage' || /\.(jpg|jpeg|png|webp)$/i.test(m.identifier))
          ) {
            if (!photos.some((p) => p.url === m.identifier)) {
              photos.push({
                url: m.identifier,
                attribution: m.rightsHolder,
                source: 'GBIF 标本与观测库',
              });
            }
          }
        }
      }
    }
  })();

  // Silent fast probe for Wikipedia (gracefully degrades to undefined in 3.2s if blocked on Mainland broadband)
  const wikiTask = (async () => {
    const zhTitle = node.nameZh.split('（')[0].trim();
    const zhData = await fetchJsonWithTimeout<{ extract?: string }>(
      `https://zh.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(zhTitle)}`,
      3200
    );
    if (zhData?.extract) {
      wikiExtractZh = zhData.extract;
    }
    const enData = await fetchJsonWithTimeout<{ extract?: string }>(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanLatin)}`,
      3200
    );
    if (enData?.extract) {
      wikiExtractEn = enData.extract;
    }
  })();

  await Promise.allSettled([inatTask, gbifTask, wikiTask]);

  const enrichment: RemoteEnrichment = {
    taxonId: node.id,
    photos: photos.slice(0, 8),
    wikiExtractZh,
    wikiExtractEn,
    occurrences,
    gbifKey: resolvedGbifKey,
    fetchedAt: Date.now(),
  };

  await setCachedEnrichment(enrichment);
  return enrichment;
}

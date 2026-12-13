import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'public', 'specimens');

async function extractSpeciesEntries() {
  const files = [
    path.join(rootDir, 'src', 'data', 'invertebratesCatalog.ts'),
    path.join(rootDir, 'src', 'data', 'chordatesAndAlgaeCatalog.ts'),
  ];
  const entries = [];
  for (const f of files) {
    const text = await fs.readFile(f, 'utf8');
    const blocks = text.split('species: {').slice(1);
    for (const b of blocks) {
      const idMatch = b.match(/id:\s*'([^']+)'/);
      const latinMatch = b.match(/nameLatin:\s*'([^']+)'/);
      if (idMatch && latinMatch) {
        entries.push({ id: idMatch[1], latin: latinMatch[1] });
      }
    }
  }
  return entries;
}

async function fetchJson(url, timeoutMs = 6500) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'PelagiaNaturalistArchive/1.0 (Educational Taxonomy)' },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function findPhotoUrl(latin) {
  // 1. iNaturalist exact species photo (real wildlife / underwater photos, fast CDN)
  const inat = await fetchJson(
    `https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(latin)}&per_page=3`
  );
  const exactInat =
    inat?.results?.find((r) => r.name?.toLowerCase() === latin.toLowerCase()) ||
    inat?.results?.[0];
  if (exactInat?.default_photo?.medium_url) {
    return exactInat.default_photo.medium_url;
  }

  // 2. English Wikipedia REST summary thumbnail (museum / ROV expedition photos for abyssal taxa!)
  const wiki = await fetchJson(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(latin)}`
  );
  if (wiki?.thumbnail?.source) {
    return wiki.thumbnail.source;
  }

  // 3. Genus-level fallback on Wikipedia / iNaturalist for newly described ultra-rare species
  const genus = latin.split(' ')[0];
  if (genus && genus !== latin) {
    const wikiGenus = await fetchJson(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(genus)}`
    );
    if (wikiGenus?.thumbnail?.source) {
      return wikiGenus.thumbnail.source;
    }
    const inatGenus = await fetchJson(
      `https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(genus)}&per_page=1`
    );
    if (inatGenus?.results?.[0]?.default_photo?.medium_url) {
      return inatGenus.results[0].default_photo.medium_url;
    }
  }

  return null;
}

async function downloadBinary(url, timeoutMs = 8000) {
  const candidates = [
    url,
    `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=640&q=82&output=jpg`,
  ];
  for (const target of candidates) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(target, {
        signal: ctrl.signal,
        headers: { 'User-Agent': 'PelagiaNaturalistArchive/1.0' },
      });
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('image')) {
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length > 1200) return buf;
        }
      }
    } catch {
      // try next
    } finally {
      clearTimeout(t);
    }
  }
  return null;
}

async function main() {
  await fs.mkdir(outDir, { recursive: true });
  const entries = await extractSpeciesEntries();
  console.log(`Found ${entries.length} curated species to prefetch...`);

  let okCount = 0;
  const concurrency = 5;
  let cursor = 0;

  async function worker() {
    while (cursor < entries.length) {
      const item = entries[cursor++];
      const dest = path.join(outDir, `${item.id}.jpg`);
      try {
        const stat = await fs.stat(dest);
        if (stat.size > 1200) {
          okCount++;
          continue;
        }
      } catch {
        // Need download
      }

      const photoUrl = await findPhotoUrl(item.latin);
      if (!photoUrl) {
        console.log(`[SKIP] No public photo found for ${item.latin}`);
        continue;
      }
      const buf = await downloadBinary(photoUrl);
      if (buf) {
        await fs.writeFile(dest, buf);
        okCount++;
        console.log(`[OK] ${item.id} <- ${item.latin} (${Math.round(buf.length / 1024)} KB)`);
      } else {
        console.log(`[FAIL] Could not download image for ${item.latin}`);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  console.log(`Done! Pre-bundled ${okCount}/${entries.length} local specimen plates.`);
}

main();

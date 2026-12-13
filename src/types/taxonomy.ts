export type TaxonRank =
  | 'root'
  | 'kingdom'
  | 'phylum'
  | 'subphylum'
  | 'class'
  | 'subclass'
  | 'order'
  | 'family'
  | 'genus'
  | 'species';

export type StandardRank =
  | 'kingdom'
  | 'phylum'
  | 'class'
  | 'order'
  | 'family'
  | 'genus'
  | 'species';

export const STANDARD_RANKS: StandardRank[] = [
  'kingdom',
  'phylum',
  'class',
  'order',
  'family',
  'genus',
  'species',
];

export const ALL_DISPLAY_RANKS: TaxonRank[] = [
  'kingdom',
  'phylum',
  'subphylum',
  'class',
  'subclass',
  'order',
  'family',
  'genus',
  'species',
];

export const RANK_META: Record<
  TaxonRank,
  { zh: string; en: string; shortZh: string; order: number; isIntermediate: boolean; color: string }
> = {
  root: { zh: '总域', en: 'Marine Biota', shortZh: '源', order: 0, isIntermediate: false, color: '#584B3B' },
  kingdom: { zh: '界', en: 'Kingdom', shortZh: '界', order: 1, isIntermediate: false, color: '#8C3A23' },
  phylum: { zh: '门', en: 'Phylum', shortZh: '门', order: 2, isIntermediate: false, color: '#7A4B1E' },
  subphylum: { zh: '亚门', en: 'Subphylum', shortZh: '亚门', order: 2.5, isIntermediate: true, color: '#8F6438' },
  class: { zh: '纲', en: 'Class', shortZh: '纲', order: 3, isIntermediate: false, color: '#386148' },
  subclass: { zh: '亚纲', en: 'Subclass', shortZh: '亚纲', order: 3.5, isIntermediate: true, color: '#4E755D' },
  order: { zh: '目', en: 'Order', shortZh: '目', order: 4, isIntermediate: false, color: '#21556B' },
  family: { zh: '科', en: 'Family', shortZh: '科', order: 5, isIntermediate: false, color: '#2E4C6D' },
  genus: { zh: '属', en: 'Genus', shortZh: '属', order: 6, isIntermediate: false, color: '#6B3A5B' },
  species: { zh: '种', en: 'Species', shortZh: '种', order: 7, isIntermediate: false, color: '#8C3A23' },
};

export type NoveltyTag =
  | 'living-fossil'
  | 'bioluminescent'
  | 'hydrothermal-whalefall'
  | 'abyssal-gigantism'
  | 'bizarre-symbiosis'
  | 'transparent-phantom'
  | 'extreme-physiology';

export const NOVELTY_TAG_META: Record<
  NoveltyTag,
  { label: string; desc: string; color: string; bg: string }
> = {
  'living-fossil': {
    label: '活化石演化支',
    desc: '跨越数亿年地质时代形态几乎未变的古老遗存',
    color: '#7A4B1E',
    bg: 'rgba(122, 75, 30, 0.12)',
  },
  bioluminescent: {
    label: '生物发光奇迹',
    desc: '在黑暗深海或夜海自身合成荧光素发出冷光',
    color: '#21556B',
    bg: 'rgba(33, 85, 107, 0.12)',
  },
  'hydrothermal-whalefall': {
    label: '热液喷口与鲸落',
    desc: '不靠太阳光合作用，依赖深海化能合成或鲸骨腐殖生存',
    color: '#8C3A23',
    bg: 'rgba(140, 58, 35, 0.12)',
  },
  'abyssal-gigantism': {
    label: '深海/极地巨型化',
    desc: '突破浅海同类体型常识的深渊或极地巨兽',
    color: '#2E4C6D',
    bg: 'rgba(46, 76, 109, 0.12)',
  },
  'bizarre-symbiosis': {
    label: '奇特共生与寄生',
    desc: '跨门类的终身囚笼相伴、精神控制寄生或借壳育儿',
    color: '#386148',
    bg: 'rgba(56, 97, 72, 0.12)',
  },
  'transparent-phantom': {
    label: '透明幽灵形态',
    desc: '全身近乎透明或如丝带、果冻般的隐形海洋生命',
    color: '#5B4B7A',
    bg: 'rgba(91, 75, 122, 0.12)',
  },
  'extreme-physiology': {
    label: '极端生理颠覆',
    desc: '不用氧气呼吸、铁质装甲、单细胞20厘米或消化自身大脑',
    color: '#8C3A23',
    bg: 'rgba(140, 58, 35, 0.14)',
  },
};

export type EcologicalRelationType = 'symbiosis' | 'predation' | 'parasitism' | 'community';

export const RELATION_META: Record<
  EcologicalRelationType,
  { label: string; color: string; dash?: string; arrow: string }
> = {
  symbiosis: { label: '互利/栖居共生', color: '#2E6B5E', arrow: '⇄' },
  predation: { label: '捕食与天敌链', color: '#9E3B24', arrow: '→' },
  parasitism: { label: '寄生/盗食/侵占', color: '#6E3B5E', dash: '5 3', arrow: '⇢' },
  community: { label: '同群落生态演替', color: '#966018', dash: '3 3', arrow: '⋯' },
};

export interface EcologicalLink {
  id: string;
  sourceId: string;
  targetId: string;
  type: EcologicalRelationType;
  labelZh: string;
  detailZh: string;
}

export interface TaxonNode {
  id: string;
  parentId: string | null;
  rank: TaxonRank;
  nameZh: string;
  nameLatin: string;
  nameEn?: string;
  authorYear?: string;
  aphiaId?: number;
  gbifKey?: number;
  summaryZh: string;
  anatomyNoteZh?: string;
  funFactZh?: string;
  isObscure?: boolean;
  obscurityScore?: 1 | 2 | 3 | 4 | 5;
  tags?: NoveltyTag[];
  depthMin?: number;
  depthMax?: number;
  sizeCm?: number;
  sizeLabelZh?: string;
  habitatZh?: string;
  lifestyleZh?: string;
  imageUrl?: string;
  galleryUrls?: string[];
  iconMotif?: string;
  source?: 'curated' | 'worms' | 'gbif';
  remoteFetched?: boolean;
}

export interface SpecimenBookmark {
  taxonId: string;
  nameZh: string;
  nameLatin: string;
  rank: TaxonRank;
  phylumId?: string;
  phylumZh?: string;
  note: string;
  savedAt: number;
  snapshotNode?: TaxonNode;
}

export interface GeoPoint {
  lat: number;
  lng: number;
  country?: string;
  year?: number;
  depth?: number;
}

export interface RemoteEnrichment {
  taxonId: string;
  photos: { url: string; attribution?: string; source: string }[];
  wikiExtractZh?: string;
  wikiExtractEn?: string;
  occurrences: GeoPoint[];
  gbifKey?: number;
  fetchedAt: number;
}

export interface AiConfig {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  model: string;
}

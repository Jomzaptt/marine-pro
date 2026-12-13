import { NoveltyTag, TaxonNode, TaxonRank } from '../types/taxonomy';

export type CladeTuple = [
  nameZh: string,
  nameLatin: string,
  summaryZh?: string,
  aphiaId?: number,
  isObscure?: boolean
];

export interface SpeciesLineageSpec {
  phylumId: string;
  subphylum?: CladeTuple;
  class: CladeTuple;
  subclass?: CladeTuple;
  order: CladeTuple;
  family: CladeTuple;
  genus: CladeTuple;
  species: {
    id: string;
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
    depthMin: number;
    depthMax: number;
    sizeCm: number;
    sizeLabelZh: string;
    habitatZh: string;
    lifestyleZh: string;
    imageUrl?: string;
    iconMotif?: string;
  };
}

function slugRank(rank: TaxonRank, latin: string): string {
  const prefixMap: Record<TaxonRank, string> = {
    root: 'root',
    kingdom: 'k',
    phylum: 'p',
    subphylum: 'sp-rank',
    class: 'c',
    subclass: 'sc-rank',
    order: 'o',
    family: 'f',
    genus: 'g',
    species: 'sp',
  };
  return `${prefixMap[rank]}-${latin.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}

const DEFAULT_RANK_DESC: Record<string, (zh: string, latin: string) => string> = {
  subphylum: (zh, latin) => `${zh}（${latin}），承上启下的关键海洋演化亚门分支。`,
  class: (zh, latin) => `${zh}（${latin}），基于体腔体制、骨骼结构与胚胎发育划分的核心纲级类群。`,
  subclass: (zh, latin) => `${zh}（${latin}），纲下分化显著的关键演化亚纲。`,
  order: (zh, latin) => `${zh}（${latin}），共享关键摄食、运动器官或壳体构型的目级分类单元。`,
  family: (zh, latin) => `${zh}（${latin}），生态位与形态解剖高度协同演化的科级分类群。`,
  genus: (zh, latin) => `${zh}（${latin}），亲缘关系最近、共享属征的物种集合（双名法属名来源）。`,
};

export function compileLineages(
  baseNodes: TaxonNode[],
  specs: SpeciesLineageSpec[]
): TaxonNode[] {
  const nodeMap = new Map<string, TaxonNode>();
  for (const n of baseNodes) {
    nodeMap.set(n.id, { ...n });
  }

  for (const spec of specs) {
    const phylumNode = nodeMap.get(spec.phylumId);
    let currentParentId = spec.phylumId;
    const inheritedMotif = spec.species.iconMotif || phylumNode?.iconMotif || 'shell';

    const steps: { rank: TaxonRank; tuple?: CladeTuple }[] = [
      { rank: 'subphylum', tuple: spec.subphylum },
      { rank: 'class', tuple: spec.class },
      { rank: 'subclass', tuple: spec.subclass },
      { rank: 'order', tuple: spec.order },
      { rank: 'family', tuple: spec.family },
      { rank: 'genus', tuple: spec.genus },
    ];

    for (const step of steps) {
      if (!step.tuple) continue;
      const [nameZh, nameLatin, customSummary, aphiaId, isObscure] = step.tuple;
      const id = slugRank(step.rank, nameLatin);
      const existing = nodeMap.get(id);

      if (!existing) {
        nodeMap.set(id, {
          id,
          parentId: currentParentId,
          rank: step.rank,
          nameZh,
          nameLatin,
          aphiaId,
          summaryZh: customSummary || DEFAULT_RANK_DESC[step.rank](nameZh, nameLatin),
          isObscure: isObscure ?? phylumNode?.isObscure,
          iconMotif: inheritedMotif,
          source: 'curated',
        });
      } else {
        if (customSummary && existing.summaryZh.includes('分类单元')) {
          existing.summaryZh = customSummary;
        }
        if (aphiaId && !existing.aphiaId) {
          existing.aphiaId = aphiaId;
        }
      }
      currentParentId = id;
    }

    const s = spec.species;
    nodeMap.set(s.id, {
      id: s.id,
      parentId: currentParentId,
      rank: 'species',
      nameZh: s.nameZh,
      nameLatin: s.nameLatin,
      nameEn: s.nameEn,
      authorYear: s.authorYear,
      aphiaId: s.aphiaId,
      gbifKey: s.gbifKey,
      summaryZh: s.summaryZh,
      anatomyNoteZh: s.anatomyNoteZh,
      funFactZh: s.funFactZh,
      isObscure: s.isObscure,
      obscurityScore: s.obscurityScore,
      tags: s.tags,
      depthMin: s.depthMin,
      depthMax: s.depthMax,
      sizeCm: s.sizeCm,
      sizeLabelZh: s.sizeLabelZh,
      habitatZh: s.habitatZh,
      lifestyleZh: s.lifestyleZh,
      imageUrl: s.imageUrl || `./specimens/${s.id}.jpg`,
      iconMotif: inheritedMotif,
      source: 'curated',
    });
  }

  return Array.from(nodeMap.values());
}

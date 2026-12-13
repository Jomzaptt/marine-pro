import { EcologicalLink, NoveltyTag, RANK_META, TaxonNode } from '../types/taxonomy';

export interface TaxonomyIndex {
  byId: Map<string, TaxonNode>;
  rawChildrenByParent: Map<string, TaxonNode[]>;
  representativeImageByNode: Map<string, string>;
  descendantSpeciesCount: Map<string, number>;
}

export function buildTaxonomyIndex(nodes: TaxonNode[]): TaxonomyIndex {
  const byId = new Map<string, TaxonNode>();
  const rawChildrenByParent = new Map<string, TaxonNode[]>();

  for (const n of nodes) {
    byId.set(n.id, n);
  }

  for (const n of nodes) {
    if (!n.parentId) continue;
    const list = rawChildrenByParent.get(n.parentId) || [];
    list.push(n);
    rawChildrenByParent.set(n.parentId, list);
  }

  const representativeImageByNode = new Map<string, string>();
  const descendantSpeciesCount = new Map<string, number>();

  function dfs(nodeId: string): { img?: string; spCount: number } {
    const node = byId.get(nodeId);
    if (!node) return { spCount: 0 };

    const kids = rawChildrenByParent.get(nodeId) || [];
    let firstImg = node.imageUrl;
    let count = node.rank === 'species' ? 1 : 0;

    for (const k of kids) {
      const sub = dfs(k.id);
      if (!firstImg && sub.img) {
        firstImg = sub.img;
      }
      count += sub.spCount;
    }

    if (firstImg) {
      representativeImageByNode.set(nodeId, firstImg);
    }
    descendantSpeciesCount.set(nodeId, count);
    return { img: firstImg, spCount: count };
  }

  dfs('root-marine');

  return {
    byId,
    rawChildrenByParent,
    representativeImageByNode,
    descendantSpeciesCount,
  };
}

export function getEffectiveParentId(
  node: TaxonNode,
  byId: Map<string, TaxonNode>,
  strictSevenRanks: boolean
): string | null {
  if (!strictSevenRanks) return node.parentId;
  let curParentId = node.parentId;
  while (curParentId) {
    const parent = byId.get(curParentId);
    if (!parent) return null;
    if (!RANK_META[parent.rank].isIntermediate) {
      return parent.id;
    }
    curParentId = parent.parentId;
  }
  return null;
}

export function getEffectiveChildren(
  parentId: string,
  index: TaxonomyIndex,
  strictSevenRanks: boolean
): TaxonNode[] {
  const direct = index.rawChildrenByParent.get(parentId) || [];
  if (!strictSevenRanks) return direct;

  const result: TaxonNode[] = [];
  for (const child of direct) {
    if (RANK_META[child.rank].isIntermediate) {
      result.push(...getEffectiveChildren(child.id, index, strictSevenRanks));
    } else {
      result.push(child);
    }
  }
  return result;
}

export function getLineagePath(
  taxonId: string,
  byId: Map<string, TaxonNode>,
  strictSevenRanks = false
): TaxonNode[] {
  const path: TaxonNode[] = [];
  let cur = byId.get(taxonId);
  const visited = new Set<string>();

  while (cur && !visited.has(cur.id)) {
    visited.add(cur.id);
    if (cur.rank !== 'root') {
      if (!strictSevenRanks || !RANK_META[cur.rank].isIntermediate) {
        path.unshift(cur);
      }
    }
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return path;
}

export function getAncestorPhylum(
  taxonId: string,
  byId: Map<string, TaxonNode>
): TaxonNode | undefined {
  let cur = byId.get(taxonId);
  const visited = new Set<string>();
  while (cur && !visited.has(cur.id)) {
    visited.add(cur.id);
    if (cur.rank === 'phylum') return cur;
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return undefined;
}

export function nodeMatchesFilter(
  nodeId: string,
  index: TaxonomyIndex,
  activeTag: NoveltyTag | null,
  depthFilter: [number, number] | null,
  obscureOnly: boolean
): boolean {
  if (!activeTag && !depthFilter && !obscureOnly) return true;

  const checkSelf = (n: TaxonNode): boolean => {
    if (obscureOnly && !n.isObscure) return false;
    if (activeTag && (!n.tags || !n.tags.includes(activeTag))) return false;
    if (depthFilter) {
      if (typeof n.depthMin !== 'number' || typeof n.depthMax !== 'number') return false;
      const [minD, maxD] = depthFilter;
      if (n.depthMax < minD || n.depthMin > maxD) return false;
    }
    return true;
  };

  const stack = [nodeId];
  while (stack.length > 0) {
    const id = stack.pop()!;
    const n = index.byId.get(id);
    if (!n) continue;
    if (n.rank === 'species' && checkSelf(n)) return true;
    if (!activeTag && !depthFilter && obscureOnly && n.isObscure) return true;
    const kids = index.rawChildrenByParent.get(id) || [];
    for (const k of kids) stack.push(k.id);
  }
  return false;
}

export function getLinksForTaxon(
  taxonId: string,
  links: EcologicalLink[]
): EcologicalLink[] {
  return links.filter((l) => l.sourceId === taxonId || l.targetId === taxonId);
}

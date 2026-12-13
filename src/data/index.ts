import { ROOT_AND_PHYLA_NODES } from './kingdomsAndPhyla';
import { INVERTEBRATE_LINEAGES } from './invertebratesCatalog';
import { CHORDATE_AND_ALGAE_LINEAGES } from './chordatesAndAlgaeCatalog';
import { compileLineages } from './lineageBuilder';
import { ECOLOGICAL_LINKS } from './ecologicalLinks';
import { TaxonNode } from '../types/taxonomy';

export const INITIAL_TAXON_NODES: TaxonNode[] = compileLineages(
  ROOT_AND_PHYLA_NODES,
  [...INVERTEBRATE_LINEAGES, ...CHORDATE_AND_ALGAE_LINEAGES]
);

export const ALL_PHYLA_IDS: string[] = ROOT_AND_PHYLA_NODES.filter(
  (n) => n.rank === 'phylum'
).map((n) => n.id);

export { ECOLOGICAL_LINKS };

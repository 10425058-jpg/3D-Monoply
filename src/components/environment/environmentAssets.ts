import { ARCHIPELAGO } from './archipelagoLayout';
import type { EnvironmentQuality } from './environmentLayout';
import type { EnvironmentPlacement } from './GltfEnvironmentModel';
import { FAR_LEFT, FAR_RIGHT, LEFT_ISLAND, LOW_FAR_LEFT, RIGHT_ISLAND, SUNSET_KINGDOM } from './sunsetKingdomLayout';

const REFINED_MODELS = new Set(['royal-island-left', 'royal-island-right', 'royal-island-citadel', 'crown-foundation']);
const SCENIC_MODELS = new Set(['royal-island-left', 'royal-island-right', 'royal-island-citadel', 'sky-garden', 'sky-windmill']);

export function qualityAsset(id: string, quality: EnvironmentQuality | 'distant') {
  let name = id;
  if (quality !== 'distant') {
    if (SCENIC_MODELS.has(id)) name += '-final-v1';
    else if (REFINED_MODELS.has(id)) name += '-v4';
  }
  return `${name}${quality === 'high' ? '' : `-${quality}`}.glb`;
}

type Waterfall = { variant: 'left' | 'right'; name: string; landsInPool?: boolean };
type IslandSite = {
  id: string;
  name: string;
  placements: readonly EnvironmentPlacement[];
  atmosphere: number;
  waterfalls?: readonly Waterfall[];
};

const [harbor, ...sanctuaries] = SUNSET_KINGDOM['sky-garden'];
const coastal = [{ variant: 'left', name: 'waterfall' }] as const;
const nearSites: readonly IslandSite[] = [
  { id: 'westgate', name: 'floating-island-left', placements: [LEFT_ISLAND], atmosphere: 0, waterfalls: coastal },
  { id: 'eastcourt', name: 'floating-island-right', placements: [RIGHT_ISLAND], atmosphere: 0,
    waterfalls: [{ variant: 'right', name: 'waterfall' }] },
  { id: 'citadel', name: 'royal-island-citadel', placements: SUNSET_KINGDOM['royal-island-citadel'], atmosphere: .045, waterfalls: coastal },
  { id: 'windmill', name: 'sky-windmill', placements: SUNSET_KINGDOM['sky-windmill'], atmosphere: .045, waterfalls: coastal },
  { id: 'sakura', name: 'sky-garden', placements: sanctuaries, atmosphere: .045, waterfalls: coastal },
  { id: 'harbor', name: 'skyship-harbor', placements: [harbor], atmosphere: .045, waterfalls: coastal },
  { id: 'observatory', name: 'skyway-observatory', placements: ARCHIPELAGO.observatory, atmosphere: .12 },
  { id: 'aqueduct', name: 'skyway-aqueduct', placements: ARCHIPELAGO.ruins, atmosphere: .12,
    waterfalls: [...coastal, { variant: 'right', name: 'upper-cascade', landsInPool: true }] },
  { id: 'hamlet', name: 'skyway-hamlet', placements: ARCHIPELAGO.hamlet, atmosphere: .12, waterfalls: coastal },
];

export function royalIslandBatches(quality: EnvironmentQuality) {
  const distantSites: IslandSite[] = [
    { id: 'westgate', name: 'floating-island-left-distant', placements: quality === 'low' ? LOW_FAR_LEFT : FAR_LEFT, atmosphere: .34 },
  ];
  if (quality === 'high') {
    distantSites.push({ id: 'eastcourt', name: 'floating-island-right-distant', placements: FAR_RIGHT, atmosphere: .34 });
  }
  const batch = (site: IslandSite, tier: EnvironmentQuality | 'distant') => ({
    ...site,
    file: `royal-islands-v19/royal-island-v19-${site.id}${tier === 'high' ? '' : `-${tier}`}.glb`,
  });
  return [...nearSites.map(site => batch(site, quality)), ...distantSites.map(site => batch(site, 'distant'))];
}

export const fantasyWorldFiles = (quality: EnvironmentQuality) =>
  [...royalIslandBatches(quality).map(({ file }) => file), qualityAsset('fantasy-airship', quality)];

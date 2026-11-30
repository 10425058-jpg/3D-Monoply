import { ARCHIPELAGO, type ArchipelagoKind } from './archipelagoLayout';
import type { EnvironmentQuality } from './environmentLayout';
import { SUNSET_KINGDOM, type SunsetLandmark } from './sunsetKingdomLayout';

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

export const supportingFiles = (quality: EnvironmentQuality) =>
  (Object.keys(ARCHIPELAGO) as ArchipelagoKind[]).map(kind => qualityAsset(`sky-${kind}`, quality));

export const sunsetFiles = (quality: EnvironmentQuality) =>
  (Object.keys(SUNSET_KINGDOM) as SunsetLandmark[]).map(id => qualityAsset(id, quality));

export function fantasyWorldFiles(quality: EnvironmentQuality) {
  const files = ['royal-island-left', 'royal-island-right', 'fantasy-airship'].map(id => qualityAsset(id, quality));
  files.push(qualityAsset('royal-island-left', 'distant'));
  if (quality === 'high') files.push(qualityAsset('royal-island-right', 'distant'));
  return files.concat(supportingFiles(quality), sunsetFiles(quality));
}

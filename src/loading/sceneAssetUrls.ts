import type { GraphicsQuality } from './graphicsQuality';

const assetUrl = (path: string) => new URL(`assets/${path}`, document.baseURI).href;

export const centralCityUrl = (quality: GraphicsQuality) =>
  assetUrl(`models/central-city/central-royal-district${quality === 'high' ? '' : `-${quality}`}.glb`);

export const environmentModelUrl = (file: string) => assetUrl(`models/environment/${file}`);
export const sakuraModelUrl = (detail: 'full' | 'lite' | 'scenic') =>
  assetUrl(`models/sakura/Sakura_Cherry_Blossom_Tree${detail === 'full' ? '' : '_Lite'}.glb`);

export const playerStatueUrl = (statue: string) => assetUrl(`models/player-islands/${statue}Statue.glb`);
export const playerTokenUrl = (file: string) => assetUrl(`models/player-tokens/${file}`);
export const cloudAtlasUrl = (quality: GraphicsQuality) => assetUrl(`textures/environment/cloud-volume-v3-${quality}.png`);

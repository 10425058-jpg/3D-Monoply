import { ARCADE_PROPERTY_STAGES, type ArcadeStage } from '../components/3d/arcadePropertyAssets';
import { arcadeStageUrl } from '../components/3d/arcadePropertyModels';
import { PLAYER_ISLANDS } from '../components/3d/playerIslandLayout';
import { fantasyWorldFiles } from '../components/environment/environmentAssets';
import { royalTokenAsset } from '../data/royalTokenAssets';
import type { SceneState } from '../presentation/SceneStore';
import type { GraphicsQuality } from './graphicsQuality';
import { centralCityUrl, cloudAtlasUrl, environmentModelUrl, playerStatueUrl, playerTokenUrl, sakuraModelUrl } from './sceneAssetUrls';

export type SceneAsset = { url: string; label: string } & (
  | { kind: 'model'; decoders?: false }
  | { kind: 'texture' }
  | { kind: 'arcade'; stage: ArcadeStage }
);

export type SceneAssetState = Pick<SceneState, 'players' | 'properties' | 'ruleset'>;

export function sharedSceneAssets(quality: GraphicsQuality): SceneAsset[] {
  const sakura: SceneAsset[] = [{ url: sakuraModelUrl('lite'), label: 'Sakura groves', kind: 'model' }];
  if (quality === 'high') sakura.push({ url: sakuraModelUrl('full'), label: 'Detailed Sakura groves', kind: 'model' });
  return [
    { url: centralCityUrl(quality), label: 'Royal city', kind: 'model' },
    { url: cloudAtlasUrl(quality), label: 'Cloud atlas', kind: 'texture' },
    ...sakura,
    ...PLAYER_ISLANDS.map(({ statue }): SceneAsset => ({
      url: playerStatueUrl(statue), label: 'Royal statues', kind: 'model', decoders: false,
    })),
    ...fantasyWorldFiles(quality).map((file): SceneAsset => ({
      url: environmentModelUrl(file), label: 'Floating kingdoms', kind: 'model',
    })),
  ];
}

export function requiredSceneAssets(quality: GraphicsQuality, { players, properties, ruleset }: SceneAssetState) {
  const assets = sharedSceneAssets(quality);
  for (const player of players) {
    const token = royalTokenAsset(player.token);
    if (token && !player.isBankrupt) assets.push({
      url: playerTokenUrl(token.file), label: token.name, kind: 'model', decoders: false,
    });
  }
  if (ruleset === 'arcade') {
    const levels = new Set(Object.values(properties)
      .filter(property => property.ownerId !== null).map(property => property.developmentLevel));
    ARCADE_PROPERTY_STAGES.forEach((stage, level) => {
      if (levels.has(level as 0 | 1 | 2 | 3)) assets.push({ url: arcadeStageUrl(stage), label: 'Property lots', kind: 'arcade', stage });
    });
  }
  return [...new Map(assets.map(asset => [asset.url, asset])).values()];
}

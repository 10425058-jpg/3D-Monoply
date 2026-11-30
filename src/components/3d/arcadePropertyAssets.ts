export const ARCADE_PROPERTY_STAGES = ['land', 'house', 'apartment', 'hotel'] as const;
export const OWNER_PENNANT_MATERIAL = 'Arcade owner pennant';
export type ArcadeStage = typeof ARCADE_PROPERTY_STAGES[number];

export const arcadePropertyAsset = (stage: ArcadeStage, extension: 'glb' | 'png') =>
  `assets/models/arcade-properties/${stage}.${extension}`;

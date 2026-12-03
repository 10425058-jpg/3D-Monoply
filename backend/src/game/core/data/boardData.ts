import { BoardSpace, ColorGroup } from '../types/game';

export const COLOR_GROUP_TOTALS: Record<ColorGroup, number> = {
  brown: 2,
  light_blue: 3,
  pink: 3,
  orange: 3,
  red: 3,
  yellow: 3,
  green: 3,
  dark_blue: 2,
  railroad: 4,
  utility: 2,
  none: 0,
};

export const BOARD_SPACES: BoardSpace[] = [
  {
    id: 0,
    name: 'Royal Gateway',
    shortName: 'Royal Gateway',
    type: 'go',
    colorGroup: 'none',
    colorHex: '#10b981',
  },
  {
    id: 1,
    name: 'Windmill Farm',
    shortName: 'Windmill Farm',
    type: 'property',
    colorGroup: 'brown',
    colorHex: '#78350f',
    price: 60,
    rent: [2, 10, 30, 90, 160, 250],
    houseCost: 50,
    mortgageValue: 30,
  },
  {
    id: 2,
    name: 'Kingdom Treasury',
    shortName: 'Kingdom Treasury',
    type: 'chest',
    colorGroup: 'none',
    colorHex: '#38bdf8',
  },
  {
    id: 3,
    name: 'Oakwood Village',
    shortName: 'Oakwood Village',
    type: 'property',
    colorGroup: 'brown',
    colorHex: '#78350f',
    price: 60,
    rent: [4, 20, 60, 180, 320, 450],
    houseCost: 50,
    mortgageValue: 30,
  },
  {
    id: 4,
    name: 'Royal Tribute',
    shortName: 'Royal Tribute',
    type: 'tax',
    colorGroup: 'none',
    colorHex: '#64748b',
    taxAmount: 200,
  },
  {
    id: 5,
    name: 'Grand Gate Terminal',
    shortName: 'Grand Gate',
    type: 'railroad',
    colorGroup: 'railroad',
    colorHex: '#1e293b',
    price: 200,
    rent: [25, 50, 100, 200],
    mortgageValue: 100,
  },
  {
    id: 6,
    name: 'Crystal Lake',
    shortName: 'Crystal Lake',
    type: 'property',
    colorGroup: 'light_blue',
    colorHex: '#38bdf8',
    price: 100,
    rent: [6, 30, 90, 270, 400, 550],
    houseCost: 50,
    mortgageValue: 50,
  },
  {
    id: 7,
    name: 'Wheel of Fate',
    shortName: 'Wheel of Fate',
    type: 'chance',
    colorGroup: 'none',
    colorHex: '#f97316',
  },
  {
    id: 8,
    name: 'Lotus Pavilion',
    shortName: 'Lotus Pavilion',
    type: 'property',
    colorGroup: 'light_blue',
    colorHex: '#38bdf8',
    price: 100,
    rent: [6, 30, 90, 270, 400, 550],
    houseCost: 50,
    mortgageValue: 50,
  },
  {
    id: 9,
    name: 'Azure Gardens',
    shortName: 'Azure Gardens',
    type: 'property',
    colorGroup: 'light_blue',
    colorHex: '#38bdf8',
    price: 120,
    rent: [8, 40, 100, 300, 450, 600],
    houseCost: 50,
    mortgageValue: 60,
  },
  {
    id: 10,
    name: 'Royal Dungeon',
    shortName: 'Royal Dungeon',
    type: 'jail',
    colorGroup: 'none',
    colorHex: '#f59e0b',
  },
  {
    id: 11,
    name: 'Cherry Blossom Lane',
    shortName: 'Blossom Lane',
    type: 'property',
    colorGroup: 'pink',
    colorHex: '#ec4899',
    price: 140,
    rent: [10, 50, 150, 450, 625, 750],
    houseCost: 100,
    mortgageValue: 70,
  },
  {
    id: 12,
    name: 'Crystal Energy Tower',
    shortName: 'Crystal Tower',
    type: 'utility',
    colorGroup: 'utility',
    colorHex: '#eab308',
    price: 150,
    mortgageValue: 75,
  },
  {
    id: 13,
    name: 'Sakura Temple',
    shortName: 'Sakura Temple',
    type: 'property',
    colorGroup: 'pink',
    colorHex: '#ec4899',
    price: 140,
    rent: [10, 50, 150, 450, 625, 750],
    houseCost: 100,
    mortgageValue: 70,
  },
  {
    id: 14,
    name: 'Blossom Palace',
    shortName: 'Blossom Palace',
    type: 'property',
    colorGroup: 'pink',
    colorHex: '#ec4899',
    price: 160,
    rent: [12, 60, 180, 500, 700, 900],
    houseCost: 100,
    mortgageValue: 80,
  },
  {
    id: 15,
    name: 'Skyship Harbor',
    shortName: 'Skyship Harbor',
    type: 'railroad',
    colorGroup: 'railroad',
    colorHex: '#1e293b',
    price: 200,
    rent: [25, 50, 100, 200],
    mortgageValue: 100,
  },
  {
    id: 16,
    name: 'Artisan Guild',
    shortName: 'Artisan Guild',
    type: 'property',
    colorGroup: 'orange',
    colorHex: '#f97316',
    price: 180,
    rent: [14, 70, 200, 550, 750, 950],
    houseCost: 100,
    mortgageValue: 90,
  },
  {
    id: 17,
    name: 'Kingdom Treasury',
    shortName: 'Kingdom Treasury',
    type: 'chest',
    colorGroup: 'none',
    colorHex: '#38bdf8',
  },
  {
    id: 18,
    name: 'Festival Square',
    shortName: 'Festival Square',
    type: 'property',
    colorGroup: 'orange',
    colorHex: '#f97316',
    price: 180,
    rent: [14, 70, 200, 550, 750, 950],
    houseCost: 100,
    mortgageValue: 90,
  },
  {
    id: 19,
    name: 'Royal Market',
    shortName: 'Royal Market',
    type: 'property',
    colorGroup: 'orange',
    colorHex: '#f97316',
    price: 200,
    rent: [16, 80, 220, 600, 800, 1000],
    houseCost: 100,
    mortgageValue: 100,
  },
  {
    id: 20,
    name: 'Carriage Plaza',
    shortName: 'Carriage Plaza',
    type: 'free_parking',
    colorGroup: 'none',
    colorHex: '#ef4444',
  },
  {
    id: 21,
    name: 'Crimson Barracks',
    shortName: 'Crimson Barracks',
    type: 'property',
    colorGroup: 'red',
    colorHex: '#ef4444',
    price: 220,
    rent: [18, 90, 250, 700, 875, 1050],
    houseCost: 150,
    mortgageValue: 110,
  },
  {
    id: 22,
    name: 'Wheel of Fate',
    shortName: 'Wheel of Fate',
    type: 'chance',
    colorGroup: 'none',
    colorHex: '#3b82f6',
  },
  {
    id: 23,
    name: "Knight's Citadel",
    shortName: "Knight's Citadel",
    type: 'property',
    colorGroup: 'red',
    colorHex: '#ef4444',
    price: 220,
    rent: [18, 90, 250, 700, 875, 1050],
    houseCost: 150,
    mortgageValue: 110,
  },
  {
    id: 24,
    name: 'Dragon Fortress',
    shortName: 'Dragon Fortress',
    type: 'property',
    colorGroup: 'red',
    colorHex: '#ef4444',
    price: 240,
    rent: [20, 100, 300, 750, 925, 1100],
    houseCost: 150,
    mortgageValue: 120,
  },
  {
    id: 25,
    name: 'Royal Carriage Station',
    shortName: 'Carriage Station',
    type: 'railroad',
    colorGroup: 'railroad',
    colorHex: '#1e293b',
    price: 200,
    rent: [25, 50, 100, 200],
    mortgageValue: 100,
  },
  {
    id: 26,
    name: "Scholars' Academy",
    shortName: "Scholars' Academy",
    type: 'property',
    colorGroup: 'yellow',
    colorHex: '#eab308',
    price: 260,
    rent: [22, 110, 330, 800, 975, 1150],
    houseCost: 150,
    mortgageValue: 130,
  },
  {
    id: 27,
    name: 'Golden Theater',
    shortName: 'Golden Theater',
    type: 'property',
    colorGroup: 'yellow',
    colorHex: '#eab308',
    price: 260,
    rent: [22, 110, 330, 800, 975, 1150],
    houseCost: 150,
    mortgageValue: 130,
  },
  {
    id: 28,
    name: 'Royal Fountainworks',
    shortName: 'Fountainworks',
    type: 'utility',
    colorGroup: 'utility',
    colorHex: '#eab308',
    price: 150,
    mortgageValue: 75,
  },
  {
    id: 29,
    name: 'Imperial Forum',
    shortName: 'Imperial Forum',
    type: 'property',
    colorGroup: 'yellow',
    colorHex: '#eab308',
    price: 280,
    rent: [24, 120, 360, 850, 1025, 1200],
    houseCost: 150,
    mortgageValue: 140,
  },
  {
    id: 30,
    name: 'Royal Sentence',
    shortName: 'Royal Sentence',
    type: 'go_to_jail',
    colorGroup: 'none',
    colorHex: '#dc2626',
  },
  {
    id: 31,
    name: 'Emerald Grove',
    shortName: 'Emerald Grove',
    type: 'property',
    colorGroup: 'green',
    colorHex: '#16a34a',
    price: 300,
    rent: [26, 130, 390, 900, 1100, 1275],
    houseCost: 200,
    mortgageValue: 150,
  },
  {
    id: 32,
    name: 'Enchanted Sanctuary',
    shortName: 'Sanctuary',
    type: 'property',
    colorGroup: 'green',
    colorHex: '#16a34a',
    price: 300,
    rent: [26, 130, 390, 900, 1100, 1275],
    houseCost: 200,
    mortgageValue: 150,
  },
  {
    id: 33,
    name: 'Kingdom Treasury',
    shortName: 'Kingdom Treasury',
    type: 'chest',
    colorGroup: 'none',
    colorHex: '#38bdf8',
  },
  {
    id: 34,
    name: 'Celestial Gardens',
    shortName: 'Celestial Gardens',
    type: 'property',
    colorGroup: 'green',
    colorHex: '#16a34a',
    price: 320,
    rent: [28, 150, 450, 1000, 1200, 1400],
    houseCost: 200,
    mortgageValue: 160,
  },
  {
    id: 35,
    name: 'Arcane Transit',
    shortName: 'Arcane Transit',
    type: 'railroad',
    colorGroup: 'railroad',
    colorHex: '#1e293b',
    price: 200,
    rent: [25, 50, 100, 200],
    mortgageValue: 100,
  },
  {
    id: 36,
    name: 'Wheel of Fate',
    shortName: 'Wheel of Fate',
    type: 'chance',
    colorGroup: 'none',
    colorHex: '#3b82f6',
  },
  {
    id: 37,
    name: 'Sapphire Estate',
    shortName: 'Sapphire Estate',
    type: 'property',
    colorGroup: 'dark_blue',
    colorHex: '#1d4ed8',
    price: 350,
    rent: [35, 175, 500, 1100, 1300, 1500],
    houseCost: 200,
    mortgageValue: 175,
  },
  {
    id: 38,
    name: 'Noble Levy',
    shortName: 'Noble Levy',
    type: 'tax',
    colorGroup: 'none',
    colorHex: '#eab308',
    taxAmount: 100,
  },
  {
    id: 39,
    name: 'Crown Palace',
    shortName: 'Crown Palace',
    type: 'property',
    colorGroup: 'dark_blue',
    colorHex: '#1d4ed8',
    price: 400,
    rent: [50, 200, 600, 1400, 1700, 2000],
    houseCost: 200,
    mortgageValue: 200,
  },
];

export type District = Exclude<ColorGroup, 'railroad' | 'utility' | 'none'>;

export const DISTRICT_NAMES: Record<District, string> = {
  brown: 'Old Kingdom Outskirts',
  light_blue: 'Lakeside Sky Gardens',
  pink: 'Sakura District',
  orange: 'Merchant and Festival District',
  red: 'Crimson Noble District',
  yellow: 'Golden Civic District',
  green: 'Enchanted Garden District',
  dark_blue: 'Royal Palace District',
};

export const DECK_NAMES = {
  chance: BOARD_SPACES[7].name,
  chest: BOARD_SPACES[2].name,
} as const;

const FUNCTIONAL_SUBTITLES: Partial<Record<BoardSpace['type'], string>> = {
  go: 'GO',
  jail: 'Jail / Just Visiting',
  free_parking: 'Free Parking',
  go_to_jail: 'Go To Jail',
  chance: 'Chance',
  chest: 'Community Chest',
  railroad: 'Railroad',
  utility: 'Utility',
  tax: 'Tax',
};

export function boardSpaceSubtitle(space: BoardSpace): string {
  return FUNCTIONAL_SUBTITLES[space.type] ?? DISTRICT_NAMES[space.colorGroup as District];
}

export interface SpaceTransform {
  position: [number, number, number];
  rotationY: number;
  width: number;
  depth: number;
  isCorner: boolean;
  innerStripDirection: [number, number, number]; // Vector pointing toward board center
}

/**
 * Computes the exact 3D world position, dimensions, and rotation for each of the 40 spaces.
 * Total board size is 22 x 22 units.
 * Corners are 2.9 x 2.9 units; regular spaces are 1.8 x 2.9 units (9 * 1.8 + 2 * 2.9 = 22.0).
 */
export function getSpaceTransform(id: number): SpaceTransform {
  const cornerSize = 2.9;
  const edgeWidth = 1.8;
  const edgeDepth = 2.9;
  const cornerCenter = 11 - cornerSize / 2; // 9.55

  if (id === 0) {
    return {
      position: [cornerCenter, 0, cornerCenter],
      rotationY: 0,
      width: cornerSize,
      depth: cornerSize,
      isCorner: true,
      innerStripDirection: [-1, 0, -1],
    };
  }
  if (id > 0 && id < 10) {
    const idx = id - 1;
    const x = 7.2 - idx * edgeWidth;
    return {
      position: [x, 0, cornerCenter],
      rotationY: 0,
      width: edgeWidth,
      depth: edgeDepth,
      isCorner: false,
      innerStripDirection: [0, 0, -1],
    };
  }
  if (id === 10) {
    return {
      position: [-cornerCenter, 0, cornerCenter],
      rotationY: -Math.PI / 2,
      width: cornerSize,
      depth: cornerSize,
      isCorner: true,
      innerStripDirection: [1, 0, -1],
    };
  }
  if (id > 10 && id < 20) {
    const idx = id - 11;
    const z = 7.2 - idx * edgeWidth;
    return {
      position: [-cornerCenter, 0, z],
      rotationY: -Math.PI / 2,
      width: edgeWidth,
      depth: edgeDepth,
      isCorner: false,
      innerStripDirection: [1, 0, 0],
    };
  }
  if (id === 20) {
    return {
      position: [-cornerCenter, 0, -cornerCenter],
      rotationY: Math.PI,
      width: cornerSize,
      depth: cornerSize,
      isCorner: true,
      innerStripDirection: [1, 0, 1],
    };
  }
  if (id > 20 && id < 30) {
    const idx = id - 21;
    const x = -7.2 + idx * edgeWidth;
    return {
      position: [x, 0, -cornerCenter],
      rotationY: Math.PI,
      width: edgeWidth,
      depth: edgeDepth,
      isCorner: false,
      innerStripDirection: [0, 0, 1],
    };
  }
  if (id === 30) {
    return {
      position: [cornerCenter, 0, -cornerCenter],
      rotationY: Math.PI / 2,
      width: cornerSize,
      depth: cornerSize,
      isCorner: true,
      innerStripDirection: [-1, 0, 1],
    };
  }
  // id 31..39
  const idx = id - 31;
  const z = -7.2 + idx * edgeWidth;
  return {
    position: [cornerCenter, 0, z],
    rotationY: Math.PI / 2,
    width: edgeWidth,
    depth: edgeDepth,
    isCorner: false,
    innerStripDirection: [-1, 0, 0],
  };
}

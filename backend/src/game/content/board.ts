import { BOARD_SPACES as royalBoard } from '../core/data/boardData';
import type { BoardSpace } from '../rules/types';

// central-castle@1 uses the same IDs and economy as before, with shared display names.
export const BOARD_SPACES: BoardSpace[] = royalBoard.map(
  ({ shortName, colorHex, houseCost, mortgageValue, ...space }) => space,
);

import type { MatchActivityEvent } from '../core/game/matchActivity';
import type { OpeningRoll } from '../core/game/opening';
import type { GameData } from '../core/store/gameRules';
import type { LogEntry } from '../core/types/game';
import type { DiceState } from '../rules/types';

/** Stored on the server. Public projections are explicitly constructed from this checkpoint. */
export interface ParityCheckpoint {
  version: 1;
  game: GameData;
  dice: DiceState | null;
  decisionAt?: number | null;
  settlementEndsAt?: number;
}

export interface EffectTrace {
  roll?: DiceState;
  openingRolls?: OpeningRoll[];
  notice?: 'TIME_EXPIRED' | 'OPENING_COMPLETE' | 'DECISION_EXPIRED';
  motion: { seat: number; position: number; inJail: boolean }[];
  activity: MatchActivityEvent[];
  logs: LogEntry[];
}

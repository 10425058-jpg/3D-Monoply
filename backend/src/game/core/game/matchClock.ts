import { matchModes, type MatchMode } from '../../../matchConfig';
import type { rankNetWorth } from './netWorth';
import type { GameData } from '../store/gameRules';

export const SETTLEMENT_MS = 12_000;

export interface MatchClock {
  mode: MatchMode;
  startedAt: number | null;
  deadline: number | null;
}

export interface TimedResult {
  reason: 'TIME_LIMIT';
  rankings: ReturnType<typeof rankNetWorth>;
  shared: boolean;
}

export function startMatchClock(mode: MatchMode, now: number): MatchClock {
  const duration = matchModes[mode].durationMs;
  return { mode, startedAt: now, deadline: duration === null ? null : now + duration };
}

export function matchExpired(clock: MatchClock | undefined, now: number) {
  return clock?.deadline != null && now >= clock.deadline;
}

export function beginOrderedMatch(game: GameData, now: number): Partial<GameData> {
  const opening = game.opening;
  if (!game.matchClock || !opening?.order || opening.startAt === null || now < opening.startAt) return {};
  return { opening: null, openingRolls: opening.rolls, turnOrder: opening.order,
    currentPlayerIndex: game.players.findIndex(player => player.id === opening.order![0]),
    turnPhase: 'PRE_ROLL', matchClock: startMatchClock(game.matchClock.mode, now) };
}

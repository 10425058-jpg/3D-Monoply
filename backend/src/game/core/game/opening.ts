export const OPENING_READY_MS = 90_000;
export const OPENING_ROUND_MS = 25_000;
export const OPENING_RESULTS_MS = 3_000;

export interface OpeningRoll {
  seat: number;
  round: number;
  dice: [number, number];
  total: number;
  automatic: boolean;
}

export interface OpeningState {
  round: number;
  ready: number[];
  groups: number[][];
  pending: number[];
  rolls: Record<number, OpeningRoll>;
  readyBy: number;
  closeAt: number | null;
  startAt: number | null;
  order: number[] | null;
}

export function createOpening(seats: number[], now: number): OpeningState {
  return { round: 1, ready: [], groups: [seats], pending: seats, rolls: {},
    readyBy: now + OPENING_READY_MS, closeAt: null, startAt: null, order: null };
}

export function readyForOpening(state: OpeningState, seat: number, now: number): OpeningState {
  if (state.closeAt !== null || now >= state.readyBy || !state.pending.includes(seat) || state.ready.includes(seat)) return state;
  const ready = [...state.ready, seat];
  return { ...state, ready, closeAt: ready.length === state.pending.length ? now + OPENING_ROUND_MS : null };
}

export function openingDue(state: OpeningState) {
  return state.startAt ?? state.closeAt ?? state.readyBy;
}

export function canRollOpening(state: OpeningState, seat: number, now: number) {
  return state.closeAt !== null && now < state.closeAt && state.pending.includes(seat);
}

/** Split each existing tie group independently. Resolved places keep their relative priority. */
export function commitOpeningRoll(state: OpeningState, seat: number, now: number, nextInt: (max: number) => number,
  automatic = false): OpeningState {
  if (state.closeAt === null || !state.pending.includes(seat) || (!automatic && now >= state.closeAt)) return state;
  const dice: [number, number] = [nextInt(6) + 1, nextInt(6) + 1];
  const rolls = { ...state.rolls, [seat]: { seat, round: state.round, dice, total: dice[0] + dice[1], automatic } };
  const pending = state.pending.filter(candidate => candidate !== seat);
  if (pending.length) return { ...state, rolls, pending };

  const groups = state.groups.flatMap(group => {
    if (group.length < 2) return [group];
    const byScore = new Map<number, number[]>();
    for (const candidate of group) {
      const score = rolls[candidate].total;
      byScore.set(score, [...(byScore.get(score) ?? []), candidate]);
    }
    return [...byScore.entries()].sort(([left], [right]) => right - left).map(([, seats]) => seats);
  });
  const tied = groups.filter(group => group.length > 1).flat();
  return tied.length ? { ...state, groups, rolls, round: state.round + 1, pending: tied, closeAt: now + OPENING_ROUND_MS } :
    { ...state, groups, rolls, pending: [], closeAt: null, order: groups.flat(), startAt: now + OPENING_RESULTS_MS };
}

export function expireOpeningRound(state: OpeningState, now: number, nextInt: (maximum: number) => number) {
  if (state.startAt !== null || now < openingDue(state)) return { state, rolls: [] as OpeningRoll[] };
  // Once the readiness timeout passes, only unready seats roll automatically.
  // Ready players still get the full manual roll window.
  const expiredReadiness = state.closeAt === null;
  let next = expiredReadiness ? { ...state, closeAt: now + OPENING_ROUND_MS } : state;
  const expiredSeats = expiredReadiness ? next.pending.filter(seat => !next.ready.includes(seat)) : next.pending;
  const rolls = [];
  for (const seat of expiredSeats) {
    next = commitOpeningRoll(next, seat, now, nextInt, true);
    rolls.push(next.rolls[seat]);
  }
  return { state: next, rolls };
}

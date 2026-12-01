import { useGameStore } from '../store/useGameStore';
import { beginOrderedMatch, matchExpired, SETTLEMENT_MS } from '../../backend/src/game/core/game/matchClock';
import { commitOpeningRoll, expireOpeningRound, openingDue, readyForOpening } from '../../backend/src/game/core/game/opening';
import { hasCommittedDecision, settleCommittedDecision, timeLimitResult } from '../../backend/src/game/core/game/settlement';

const nextInt = (maximum: number) => Math.floor(Math.random() * maximum);

export function rollSoloOpening(seat: number, now = Date.now()) {
  const state = useGameStore.getState();
  const opening = state.opening;
  if (!opening || state.players.find(player => player.id === seat)?.isAI !== false) return;
  const next = commitOpeningRoll(opening, seat, now, nextInt);
  if (next !== opening) useGameStore.setState({ opening: next });
}

export function tickSoloMatch(now = Date.now()) {
  const game = useGameStore.getState();
  if (game.opening) {
    const { opening } = game;
    if (opening.startAt !== null) {
      if (now >= opening.startAt) useGameStore.setState(beginOrderedMatch(game, now));
      return;
    }
    if (now >= openingDue(opening)) {
      useGameStore.setState({ opening: expireOpeningRound(opening, now, nextInt).state });
      return;
    }
    if (opening.closeAt === null) {
      const ready = game.players.reduce((round, player) => readyForOpening(round, player.id, now), opening);
      if (ready !== opening) useGameStore.setState({ opening: ready });
      return;
    }
    const ai = game.players.find(player => player.isAI && opening.pending.includes(player.id));
    if (ai) useGameStore.setState({ opening: commitOpeningRoll(opening, ai.id, now, nextInt, true) });
    return;
  }
  if (!matchExpired(game.matchClock, now) || game.winner || game.timedResult) return;
  if (game.turnPhase === 'ROLLING' || game.turnPhase === 'MOVING') return;
  if (hasCommittedDecision(game)) {
    if (now < game.matchClock!.deadline! + SETTLEMENT_MS) return;
    settleCommittedDecision(game);
    if (useGameStore.getState() !== game) return;
  }
  useGameStore.setState({ timedResult: timeLimitResult(game), turnPhase: 'GAME_OVER' });
}

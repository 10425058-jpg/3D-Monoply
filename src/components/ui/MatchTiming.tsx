import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Clock3, Dice5, ListOrdered } from 'lucide-react';
import { matchModes, type MatchMode } from '../../../backend/src/matchConfig';
import type { MatchClock } from '../../../backend/src/game/core/game/matchClock';
import { openingDue, OPENING_ROUND_MS, type OpeningRoll, type OpeningState } from '../../../backend/src/game/core/game/opening';
import { sounds } from '../../utils/audio';
import { CharacterAvatar } from './Avatars';
import { RoyalButton, RoyalModal, RoyalNotice } from './RoyalUI';
import './match-timing.css';

export function useMatchTime(offset = 0) {
  const [local, setLocal] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setLocal(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);
  return local + offset;
}

export function formatCountdown(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function MatchCountdown({ clock, offset, final }: { clock?: MatchClock | null; offset?: number; final?: boolean }) {
  if (clock?.deadline == null) return null;
  return <TimedCountdown key={clock.deadline} deadline={clock.deadline} offset={offset} final={final} label={matchModes[clock.mode].label} />;
}

function TimedCountdown({ deadline, offset, final, label }: { deadline: number; offset?: number; final?: boolean; label: string }) {
  const now = useMatchTime(offset);
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const previous = useRef(remaining);
  const announced = useRef(new Set<number>());
  const [warning, setWarning] = useState<number>();
  useEffect(() => {
    const crossed = [60, 30, 10].filter(seconds => !announced.current.has(seconds) && previous.current > seconds && remaining <= seconds).pop();
    previous.current = remaining;
    if (crossed && remaining > 0) {
      announced.current.add(crossed);
      setWarning(remaining);
    } else if (warning !== undefined && remaining <= warning - 4) setWarning(undefined);
  }, [remaining, warning]);
  if (final) return null;
  return <div className="match-clock" role="timer" title={label} aria-label={label} data-clock-warning={remaining <= 60 || undefined}>
    <Clock3 size={15} aria-hidden="true" /> <strong>{formatCountdown(deadline - now)}</strong>
    {(warning !== undefined || remaining === 0) && <span className="match-clock-warning" role="status">{remaining === 0 ? 'Time expired' : `${warning} seconds remaining`}</span>}
  </div>;
}

const faces = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
type OpeningPlayer = { id: number; name: string; color: string; portrait?: string };

export function OpeningDialog({ opening, players, mode, viewer, offset, enabled, roll, liveRolls, feedback, onExit }: {
  opening: OpeningState; players: readonly OpeningPlayer[]; mode: MatchMode; viewer?: number; offset?: number;
  enabled: boolean; roll: () => void; liveRolls?: readonly OpeningRoll[]; feedback?: React.ReactNode; onExit?: () => void;
}) {
  const now = useMatchTime(offset);
  const reduced = useReducedMotion();
  const keyFor = (seat: number, round: number) => `${seat}:${round}`;
  const seen = useRef(new Set(Object.values(opening.rolls).map(item => keyFor(item.seat, item.round))));
  const live = (roll: OpeningRoll) => !liveRolls || liveRolls.some(event => event.seat === roll.seat && event.round === roll.round);
  useEffect(() => {
    const fresh = Object.values(opening.rolls).filter(item => !seen.current.has(keyFor(item.seat, item.round)));
    if (fresh.some(live)) sounds.playDiceRoll();
    for (const item of fresh) seen.current.add(keyFor(item.seat, item.round));
  }, [opening.rolls, liveRolls]);

  const order = opening.order;
  const bySeat = new Map(players.map(player => [player.id, player]));
  const rows = order ? order.map(seat => bySeat.get(seat)).filter((player): player is OpeningPlayer => !!player) : players;
  const mayRoll = enabled && viewer !== undefined && opening.closeAt !== null && now < opening.closeAt && opening.pending.includes(viewer);
  const timer = formatCountdown(Math.min(opening.closeAt === null ? Infinity : OPENING_ROUND_MS, openingDue(opening) - now));
  const status = order ? 'The match starts shortly.' : opening.closeAt === null ? 'Waiting for the boards to load' :
    opening.round > 1 ? `Round ${opening.round} · Tied players roll again` : 'Highest roll goes first';
  return <RoyalModal notification title={order ? 'Turn Order Results' : 'Opening Dice Roll'} icon={order ? ListOrdered : Dice5} priority="decision"
    className="opening-match" description={`${matchModes[mode].label} · ${status}`} footer={<>
      {onExit && <RoyalButton onClick={onExit}>Leave board</RoyalButton>}
      {!order && <RoyalButton variant="primary" disabled={!mayRoll} onClick={roll}><Dice5 size={18} />Roll for turn order</RoyalButton>}
    </>}>
    <ol className="opening-roll-list" aria-label={order ? 'Final turn order' : 'Opening dice results'}>{rows.map((player, index) => {
      const result = opening.rolls[player.id];
      const pending = !order && opening.pending.includes(player.id);
      return <li key={player.id}>
        {order && <strong className="opening-rank">{index + 1}</strong>}
        <CharacterAvatar size={35} color={player.color} character={player.portrait ?? player.name} />
        <strong className="opening-name">{player.name}{player.id === viewer && ' · You'}</strong>
        {result ? <motion.span className="opening-dice" key={keyFor(player.id, result.round)}
          initial={!seen.current.has(keyFor(player.id, result.round)) && live(result) && !reduced ? { y: -6, opacity: 0, rotate: -12 } : false}
          animate={{ y: 0, opacity: 1, rotate: 0 }} aria-label={`Rolled ${result.dice[0]} and ${result.dice[1]}, total ${result.total}`}>
          <span aria-hidden="true">{faces[result.dice[0] - 1]} {faces[result.dice[1] - 1]}</span><b>{result.total}</b>
        </motion.span> : <small>{opening.ready.includes(player.id) ? 'Ready' : 'Waiting'}</small>}
        {pending && result && <small>Reroll</small>}
      </li>;
    })}</ol>
    <RoyalNotice>{order ? status : opening.closeAt === null ? `Board readiness · ${timer}` : `Automatic rolls in ${timer}`}</RoyalNotice>
    {feedback}
  </RoyalModal>;
}

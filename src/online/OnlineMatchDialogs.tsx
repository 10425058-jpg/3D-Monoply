import { DECK_NAMES } from '../data/boardData';
import React, { useState } from 'react';
import { ArrowRight, DoorOpen, Flag, Trophy } from 'lucide-react';
import { ActivityLog } from '../components/ui/ActivityLog';
import { seatPortraits } from '../components/ui/Avatars';
import { FinalStandings } from '../components/ui/FinalStandings';
import { VictoryCelebration } from '../components/ui/GameplayFeedback';
import { RoyalButton, RoyalModal } from '../components/ui/RoyalUI';
import type { DeckCard } from '../types/game';
import type { MatchActivityEvent } from '../game/matchActivity';
import { cash } from './components';
import { isAbsentOpponent, matchActionLabels, type MatchManagementAction } from './matchHudActions';
import type { Match, OnlinePlayer } from './types';

const confirmationCopy = {
  forfeit: {
    title: 'Forfeit your match?',
    description: 'You’ll give up your cash and properties. The other players can continue.',
  },
  'forfeit-player': {
    title: 'Remove the absent player?',
    description: 'The server will confirm the player’s disconnect grace period before removing them.',
  },
  abandon: {
    title: 'End the match for everyone?',
    description: 'This match will end without a winner.',
  },
};

export function OnlineMatchOptions({ match, viewer, canSubmit, submit, onClose, onLobby }: {
  match: Match;
  viewer?: OnlinePlayer;
  canSubmit: (action: MatchManagementAction, targetPlayerId?: string) => boolean;
  submit: (action: MatchManagementAction, targetPlayerId?: string) => boolean;
  onClose: () => void;
  onLobby: () => void;
}) {
  const [selected, setSelected] = useState('');
  const [confirmation, setConfirmation] = useState<{ action: MatchManagementAction; target?: string } | null>(null);
  const targets = match.players.filter(player => isAbsentOpponent(player, viewer) &&
    (!match.parity || match.parity.forfeitTargetIds?.includes(player.playerId)));
  const target = targets.find(player => player.playerId === selected) ?? targets[0];

  if (confirmation) {
    const { action, target } = confirmation;
    const { title, description } = confirmationCopy[action];
    return <RoyalModal title={title} description={description} icon={Flag} size="small" tone="ruby" onClose={onClose}
      footer={<>
        <RoyalButton onClick={() => setConfirmation(null)}>Cancel</RoyalButton>
        <RoyalButton variant="danger" disabled={!canSubmit(action, target)} onClick={() => {
          if (submit(action, target)) onClose();
        }}>{matchActionLabels[action]}</RoyalButton>
      </>}>{null}</RoyalModal>;
  }

  return <RoyalModal title="Match options" icon={DoorOpen} size="small" onClose={onClose} dismissOnBackdrop>
    <div className="online-match-options">
      {match.allowedActions.includes('forfeit-player') && target && <div className="online-absent-player">
        <label className="trade-field"><span>Disconnected player</span><select value={target.playerId} onChange={event => setSelected(event.target.value)}>
          {targets.map(player => <option key={player.playerId} value={player.playerId}>{player.username}</option>)}
        </select></label>
        <RoyalButton disabled={!canSubmit('forfeit-player', target.playerId)}
          onClick={() => setConfirmation({ action: 'forfeit-player', target: target.playerId })}>Forfeit absent player</RoyalButton>
      </div>}
      {match.allowedActions.includes('forfeit') && <RoyalButton disabled={!canSubmit('forfeit')}
        onClick={() => setConfirmation({ action: 'forfeit' })}>Forfeit</RoyalButton>}
      {match.allowedActions.includes('abandon') && <RoyalButton disabled={!canSubmit('abandon')}
        onClick={() => setConfirmation({ action: 'abandon' })}>{match.parity ? 'Abandon match' : 'Abandon paused match'}</RoyalButton>}
      {viewer?.isBankrupt && <RoyalButton onClick={onLobby}>Back to lobby <ArrowRight size={16} /></RoyalButton>}
    </div>
  </RoyalModal>;
}

export function OnlineStandings({ match, card, activity, onLobby }: {
  match: Match; card?: DeckCard; activity: readonly MatchActivityEvent[]; onLobby: () => void;
}) {
  const winner = match.players.find(player => player.playerId === match.winnerPlayerId);
  const abandoned = match.status === 'ABANDONED';
  const rows = (match.standings ?? []).flatMap(row => {
    const player = match.players.find(candidate => candidate.playerId === row.playerId);
    if (!player) return [];
    const deeds = match.properties.filter(property => property.ownerPlayerId === player.playerId).length;
    return [{
      id: player.playerId, name: player.username, color: player.color, avatar: seatPortraits[player.seatOrder], rank: row.rank,
      details: row.equity ? `${cash(row.netWorth)} net worth${player.isBankrupt ? ' · Eliminated' : ''}` :
        `${cash(row.netWorth)} net · ${cash(row.money)} cash · ${deeds} ${deeds === 1 ? 'deed' : 'deeds'}`,
      equity: row.equity,
    }];
  });
  return <RoyalModal notification title={abandoned ? 'Match abandoned' : 'Final standings'} icon={abandoned ? Flag : Trophy}
    size="large" className="winner-modal" priority="result" onClose={onLobby}
    footer={<RoyalButton variant="primary" onClick={onLobby}>Back to lobby <ArrowRight size={16} /></RoyalButton>}>
    <VictoryCelebration />
    {winner && <h3>{winner.username} wins!</h3>}
    {match.status === 'FINISHED' && <p>{match.finishReason === 'TIME_LIMIT' ?
      `Time expired · ${match.parity?.sharedResult ? 'Shared first place' : 'Highest net worth'}` :
      match.finishReason === 'TURN_LIMIT' ? 'Highest net worth after 80 completed turns' : 'Last player standing'}</p>}
    {card && <p><strong>{DECK_NAMES[card.deck]} · {card.title}</strong><br />{card.description}</p>}
    {rows.length > 0 && <FinalStandings label="Final standings" rows={rows} />}
    <ActivityLog events={activity} matchId={match.matchId} layout="embedded" />
  </RoyalModal>;
}

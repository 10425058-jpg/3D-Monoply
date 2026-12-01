import type { MatchAction, MatchActionFields } from '../../backend/src/game/parity/actions';
import type { EffectTrace } from '../../backend/src/game/parity/state';
import type { MatchMode, OnlineRuleset } from '../../backend/src/matchConfig';
import type { MatchClock } from '../../backend/src/game/core/game/matchClock';
import type { OpeningRoll, OpeningState } from '../../backend/src/game/core/game/opening';
import type { NetWorth } from '../../backend/src/game/core/game/netWorth';
import type { GameData } from '../../backend/src/game/core/store/gameRules';
import type { ArcadeLevel, DeckCard, PropertyAuction, RailroadRaid, SoloRuleset, TradeOffer, TurnPhase } from '../types/game';

export type OnlineToken = 'rubber_duck' | 'cat' | 'racecar' | 'yacht';
export interface User { id: string; username: string; email: string; avatarUrl: string | null; createdAt: string }
export interface SessionTokens { accessToken: string; csrfToken: string; expiresIn: number }
export interface AuthResponse extends SessionTokens { user: User }
export interface RoomMember {
  userId: string; username: string; avatarUrl: string | null; seatOrder: number;
  token: OnlineToken; color: string; isReady: boolean; isHost: boolean;
}
export interface Room {
  roomId: string; roomRevision: number; status: 'WAITING' | 'IN_PROGRESS' | 'CLOSED';
  hostUserId: string; mapId: 'central-castle'; maxPlayers: number; isPrivate: boolean;
  rulesetId?: OnlineRuleset; durationMode?: MatchMode;
  members: RoomMember[]; matchId: string | null;
}
export interface RoomSummary { roomId: string; mapId: string; memberCount: number; maxPlayers: number; status: 'WAITING';
  rulesetId?: OnlineRuleset; durationMode?: MatchMode }
export interface RoomPage { items: RoomSummary[]; nextCursor: string | null }
export interface ActiveMatchSummary {
  matchId: string; roomId: string; status: 'IN_PROGRESS' | 'PAUSED';
  mapId: string; turnNumber: number; startedAt: string; updatedAt: string;
}
export interface ActiveMatchPage { items: ActiveMatchSummary[] }
export type ActionName = MatchAction;
export type ActionFields = MatchActionFields;
export interface OnlinePlayer {
  playerId: string; userId: string; username: string; avatarUrl: string | null;
  token: OnlineToken; color: string; seatOrder: number; position: number; money: number;
  inJail: boolean; jailTurns: number; heldJailCardIds: string[]; isBankrupt: boolean;
  connectionStatus: 'CONNECTED' | 'DISCONNECTED'; disconnectedAt: string | null;
}
export interface ParityView {
  ruleset: SoloRuleset;
  opening: OpeningState | null;
  openingRolls: Record<number, OpeningRoll> | null;
  turnOrder: number[] | null;
  clock: MatchClock | null;
  serverTime: number;
  decisionAt: number | null;
  settlementEndsAt: number | null;
  sharedResult: boolean;
  pendingDebt: GameData['pendingDebt'];
  auction: PropertyAuction | null;
  pendingTrade: TradeOffer | null;
  railroadRaid: Pick<RailroadRaid, 'attackerId' | 'mode'> | null;
  activeCard: DeckCard | null;
  pendingDeck: DeckCard['deck'] | null;
  cardDrawId: number;
  arcadeLanding: GameData['arcadeLanding'];
  deedActions: Record<number, ActionName[]>;
  landmarks: Record<number, number>;
  development: Record<number, ArcadeLevel>;
  deedRents: Record<number, number>;
  forfeitTargetIds?: string[];
}
export interface Match {
  matchId: string; roomId: string; status: 'IN_PROGRESS' | 'PAUSED' | 'FINISHED' | 'ABANDONED';
  mapId: 'central-castle'; rulesetId: OnlineRuleset; contentVersion: 'central-castle@1' | 'central-castle@2';
  durationMode?: MatchMode; parity?: ParityView;
  serverTimeOffset?: number;
  players: OnlinePlayer[];
  properties: { spaceId: number; ownerPlayerId: string | null; houses: number; isMortgaged: boolean }[];
  currentPlayerId: string | null; turnNumber: number; completedTurns: number;
  turnPhase: TurnPhase;
  dice: { values: [number, number]; total: number; rolledByPlayerId: string } | null;
  doublesCount: number; pendingExtraRoll: boolean; pendingPurchaseSpaceId: number | null;
  lastCardResolved: { cardId: string; deck: 'chance' | 'chest'; playerId: string;
    effects: { type: string; amount?: number; targetSpaceId?: number }[]; stateVersion: number; resolvedAt: string } | null;
  allowedActions: ActionName[]; winnerPlayerId: string | null; finishReason: 'LAST_PLAYER' | 'TURN_LIMIT' | 'TIME_LIMIT' | null;
  stateVersion: number; pausedAt: string | null; pauseReason: string | null;
  allPlayersOfflineSince: string | null; startedAt: string; updatedAt: string;
  standings?: { playerId: string; rank: number; money: number; netWorth: number; equity?: NetWorth }[];
  activityEvents?: PublicActivityEvent[];
}
export interface ActionBody extends ActionFields { clientActionId: string; expectedStateVersion: number; contentVersion: string }
export interface ActionReceipt { actionId: string; matchId: string; stateVersion: number; status: Match['status'];
  events: { type: string; payload: Record<string, unknown> }[] }
export interface PublicActivityEvent {
  type: string; eventId: string; sequence: number; stateVersion: number; occurredAt: string; payload: Record<string, unknown>;
}
export interface EventPayloads {
  'room:snapshot': Room;
  'room:updated': Room;
  'room:host_changed': { roomId: string; previousHostUserId: string; newHostUserId: string; roomRevision: number };
  'match:started': { matchId: string; stateVersion: number };
  'match:snapshot': Match;
  'game:parity': EffectTrace;
  'game:dice_rolled': { playerId: string; dice: [number, number]; total: number; fromPosition: number; toPosition: number };
  'game:player_moved': { playerId: string; fromPosition: number; toPosition: number; passedGo: boolean };
  'game:property_purchased': { playerId: string; spaceId: number; price: number; balance: number };
  'game:property_declined': { playerId: string; spaceId: number };
  'game:rent_paid': { payerPlayerId: string; ownerPlayerId: string; spaceId: number; amount: number };
  'game:money_changed': { playerId: string; amount: number; balance: number; reason: string };
  'game:card_resolved': { playerId: string; cardId: string; deck: 'chance' | 'chest'; effects: { type: string; amount?: number; targetSpaceId?: number }[]; resolvedAt: string };
  'game:jail_changed': { playerId: string; inJail: boolean; jailTurns: number; releaseReason?: 'DOUBLES' | 'BAIL' | 'CARD' };
  'game:extra_roll': { playerId: string };
  'game:turn_changed': { currentPlayerId: string | null; turnPhase: string };
  'game:paused': { pausedAt: string; reason: string };
  'game:resumed': { matchId: string; stateVersion: number };
  'game:player_bankrupt': { playerId: string; creditorPlayerId: string | null; reason: string;
    forfeitedCash?: number; creditorBalance?: number | null; transferredSpaceIds?: number[] };
  'game:finished': { winnerPlayerId: string | null; finishReason: string; standings: { playerId: string; rank: number; netWorth: number }[] };
  'game:abandoned': { reason: string };
  'player:connection_changed': { playerId: string; connectionStatus: string; disconnectedAt: string | null };
}
export interface Envelope<T = unknown> { eventId: string; occurredAt: string; payload: T;
  roomId?: string; matchId?: string; stateVersion?: number; sequence?: number }
export type Connection = 'connecting' | 'connected' | 'reconnecting' | 'offline';

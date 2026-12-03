import { BOARD_SPACES, DECK_NAMES } from '../data/boardData';
import { getBoardCard } from '../data/cardsData';
import { activityActors, type MatchActivityEvent } from './matchActivity';

// V15 stored rendered sentences in Solo saves and parity activity receipts.
const legacyPlaces: Record<string, number> = {
  'Mediterranean Avenue': 1, 'Baltic Avenue': 3, 'Income Tax': 4,
  'Reading Railroad': 5, 'Oriental Avenue': 6, 'Vermont Avenue': 8, 'Connecticut Avenue': 9,
  'St. Charles Place': 11, 'Electric Company': 12, 'States Avenue': 13, 'Virginia Avenue': 14,
  'Pennsylvania Railroad': 15, 'St. James Place': 16, 'Tennessee Avenue': 18, 'New York Avenue': 19,
  'Kentucky Avenue': 21, 'Indiana Avenue': 23, 'Illinois Avenue': 24, 'Illinois Ave.': 24,
  'B. & O. Railroad': 25, 'Atlantic Avenue': 26, 'Ventnor Avenue': 27, 'Water Works': 28,
  'Marvin Gardens': 29, 'Pacific Avenue': 31, 'North Carolina Avenue': 32, 'Pennsylvania Avenue': 34,
  'Short Line': 35, 'Park Place': 37, 'Luxury Tax': 38, 'Boardwalk': 39,
};

const escape = (value: string) => value.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&');
const legacyNames = new Map(Object.entries(legacyPlaces).map(([place, id]) => [place.toLowerCase(), BOARD_SPACES[id].name]));
const placePattern = [...legacyNames.keys()].map(escape).join('|');

export function currentBoardCopy(text: string, playerNames: readonly string[] = []) {
  const players = [...new Set(playerNames.filter(Boolean))].sort((a, b) => b.length - a.length);
  // Names in a stored narrative can themselves include a location.
  const actors = players.length ? '(?:' + players.map(escape).join('|') + ') (?=paid|drew|rolled|landed|moved|bought|purchased|passed|owes|now owns|received|mortgaged|sold|built|was|went)|' : '';
  return text.replace(new RegExp(actors + '\\b(?:' + placePattern + ')(?!\\w)', 'gi'), match =>
    legacyNames.get(match.toLowerCase()) ?? match);
}

export function currentBoardActivity(event: MatchActivityEvent): MatchActivityEvent {
  const names = activityActors(event).map(actor => actor.name);
  const card = event.card && getBoardCard(event.card.id);
  return {
    ...event,
    title: card && event.actor
      ? event.actor.name + ' drew ' + DECK_NAMES[card.deck] + ' — ' + card.title
      : currentBoardCopy(event.title, names),
    card: card && event.card ? { ...event.card, title: card.title, instruction: card.description } : event.card,
    details: event.details?.map(detail => currentBoardCopy(detail, names)),
    transfers: event.transfers?.map(transfer => ({
      ...transfer, reason: transfer.reason && currentBoardCopy(transfer.reason, names),
    })),
  };
}

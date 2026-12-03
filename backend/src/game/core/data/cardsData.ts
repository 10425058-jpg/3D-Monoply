import type { DeckCard } from '../types/game';
import { BOARD_SPACES, DECK_NAMES } from './boardData';

const gateway = BOARD_SPACES[0].name;
const dungeon = BOARD_SPACES[10].name;
export const PARDON_CARD_TITLE = 'Royal Pardon';

function advanceCard(id: string, deck: DeckCard['deck'], targetSpaceId: number, salary: 'land' | 'pass' | 'none'): DeckCard {
  const name = BOARD_SPACES[targetSpaceId].name;
  const title = 'Advance to ' + name;
  const destination = salary === 'land' ? name + ' (GO)' : name;
  const reward = salary === 'land' ? ' Collect $200.' :
    salary === 'pass' ? ' If you pass ' + gateway + ' (GO), collect $200.' : '';
  return { id, deck, title, description: 'Advance to ' + destination + '.' + reward, actionType: 'move_to', targetSpaceId };
}

export const CHANCE_CARDS: DeckCard[] = [
  advanceCard('ch_1', 'chance', 0, 'land'),
  advanceCard('ch_2', 'chance', 24, 'pass'),
  advanceCard('ch_3', 'chance', 11, 'pass'),
  {
    id: 'ch_4',
    deck: 'chance',
    title: 'The Crystal Circuit',
    description: `Advance to the nearest utility. If unowned, you may buy it from the Bank. If another player owns it and it is not mortgaged, pay 10 times the total of the same two dice used to land on ${DECK_NAMES.chance}. Do not roll again.`,
    actionType: 'nearest_utility',
  },
  {
    id: 'ch_5',
    deck: 'chance',
    title: 'Royal Transport Detour',
    description: 'Advance to the nearest royal transport hub (railroad). Pay the owner any rent due.',
    actionType: 'nearest_railroad',
  },
  {
    id: 'ch_6',
    deck: 'chance',
    title: 'Treasury Dividend',
    description: 'The Bank issues a royal dividend. Collect $50.',
    actionType: 'collect',
    amount: 50,
  },
  {
    id: 'ch_7',
    deck: 'chance',
    title: PARDON_CARD_TITLE,
    description: `Keep this card until you use it to leave the ${dungeon} (Jail).`,
    actionType: 'get_out_of_jail',
  },
  {
    id: 'ch_8',
    deck: 'chance',
    title: 'Turn Back at the Crossroads',
    description: 'Move your token back 3 spaces.',
    actionType: 'move_relative',
    steps: -3,
  },
  {
    id: 'ch_9',
    deck: 'chance',
    title: 'Royal Summons',
    description: `Go directly to the ${dungeon} (Jail). Skip the ${gateway} (GO) and forfeit the $200 salary.`,
    actionType: 'go_to_jail',
  },
  {
    id: 'ch_10',
    deck: 'chance',
    title: 'Restoration Decree',
    description: 'Repair your properties. Pay $25 per house and $100 per hotel you own.',
    actionType: 'repairs',
    perHouse: 25,
    perHotel: 100,
  },
  {
    id: 'ch_11',
    deck: 'chance',
    title: 'Carriage Speed Fine',
    description: 'The royal watch fines your carriage for speeding. Pay $15.',
    actionType: 'pay',
    amount: 15,
  },
  advanceCard('ch_12', 'chance', 5, 'pass'),
  advanceCard('ch_13', 'chance', 39, 'none'),
  {
    id: 'ch_14',
    deck: 'chance',
    title: 'Keeper of the Royal Council',
    description: 'The council names you its keeper. Pay each other player $50.',
    actionType: 'pay_each_player',
    amount: 50,
  },
  {
    id: 'ch_15',
    deck: 'chance',
    title: 'Guild Loan Matures',
    description: 'Your building loan from the guild matures. Collect $150.',
    actionType: 'collect',
    amount: 150,
  },
  {
    id: 'ch_16',
    deck: 'chance',
    title: 'Academy Riddle Prize',
    description: 'You win the academy’s riddle contest. Collect $100.',
    actionType: 'collect',
    amount: 100,
  },
];

export const COMMUNITY_CHEST_CARDS: DeckCard[] = [
  advanceCard('cc_1', 'chest', 0, 'land'),
  {
    id: 'cc_2',
    deck: 'chest',
    title: 'Treasury Ledger Correction',
    description: 'The Bank corrects a ledger error in your favor. Collect $200.',
    actionType: 'collect',
    amount: 200,
  },
  {
    id: 'cc_3',
    deck: 'chest',
    title: 'Court Healer’s Fee',
    description: 'The court healer sends a bill. Pay $50.',
    actionType: 'pay',
    amount: 50,
  },
  {
    id: 'cc_4',
    deck: 'chest',
    title: 'Guild Share Sale',
    description: 'Collect $50 from selling your shares in a guild.',
    actionType: 'collect',
    amount: 50,
  },
  {
    id: 'cc_5',
    deck: 'chest',
    title: PARDON_CARD_TITLE,
    description: `Keep this card until you use it to leave the ${dungeon} (Jail).`,
    actionType: 'get_out_of_jail',
  },
  {
    id: 'cc_6',
    deck: 'chest',
    title: 'Royal Summons',
    description: `Go directly to the ${dungeon} (Jail). Skip the ${gateway} (GO) and forfeit the $200 salary.`,
    actionType: 'go_to_jail',
  },
  {
    id: 'cc_7',
    deck: 'chest',
    title: 'Festival Savings Mature',
    description: 'Your festival savings mature. Collect $100.',
    actionType: 'collect',
    amount: 100,
  },
  {
    id: 'cc_8',
    deck: 'chest',
    title: 'Royal Tribute Refund',
    description: 'The treasury refunds part of your tribute. Collect $20.',
    actionType: 'collect',
    amount: 20,
  },
  {
    id: 'cc_9',
    deck: 'chest',
    title: 'Royal Birthday',
    description: 'The kingdom celebrates your birthday. Collect $10 from each other player.',
    actionType: 'collect_from_each_player',
    amount: 10,
  },
  {
    id: 'cc_10',
    deck: 'chest',
    title: 'Royal Assurance Matures',
    description: 'Your assurance policy matures. Collect $100.',
    actionType: 'collect',
    amount: 100,
  },
  {
    id: 'cc_11',
    deck: 'chest',
    title: 'Infirmary Fees',
    description: 'Pay $100 to the royal infirmary.',
    actionType: 'pay',
    amount: 100,
  },
  {
    id: 'cc_12',
    deck: 'chest',
    title: 'Academy Tuition',
    description: 'Pay the academy $50 in tuition.',
    actionType: 'pay',
    amount: 50,
  },
  {
    id: 'cc_13',
    deck: 'chest',
    title: 'Council Adviser’s Fee',
    description: 'The royal council pays you $25 for your advice.',
    actionType: 'collect',
    amount: 25,
  },
  {
    id: 'cc_14',
    deck: 'chest',
    title: 'Promenade Repairs',
    description: 'Pay $40 per house and $115 per hotel you own for promenade repairs.',
    actionType: 'repairs',
    perHouse: 40,
    perHotel: 115,
  },
  {
    id: 'cc_15',
    deck: 'chest',
    title: 'Second Place at the Royal Pageant',
    description: 'The royal pageant awards you second prize. Collect $10.',
    actionType: 'collect',
    amount: 10,
  },
  {
    id: 'cc_16',
    deck: 'chest',
    title: 'Noble Inheritance',
    description: 'Collect your inheritance of $100.',
    actionType: 'collect',
    amount: 100,
  },
];

const cardsById = new Map([...CHANCE_CARDS, ...COMMUNITY_CHEST_CARDS].map(card => [card.id, card]));

export function getBoardCard(id: string) {
  return cardsById.get(id);
}

/** Saved decks and pending draws may still carry older copy. Keep their action data. */
export function withCurrentCardText(card: DeckCard): DeckCard {
  const current = getBoardCard(card.id);
  if (!current || (card.title === current.title && card.description === current.description)) return card;
  return { ...card, title: current.title, description: current.description };
}

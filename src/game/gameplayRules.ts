import { BOARD_SPACES, DECK_NAMES } from '../data/boardData';
import type { Rule } from '../components/ui/RulesModal';
import type { MatchMode } from '../../backend/src/matchConfig';

export function gameplayRules(arcade: boolean, mode?: MatchMode): readonly Rule[] {
  const rules: Rule[] = [
        ['Roll & move', 'Roll two dice and travel clockwise around the board. The ' + BOARD_SPACES[0].name + ' is GO.'],
        ['Acquire property', 'Buy unowned spaces and collect rent when rivals land on your holdings.'],
        arcade ? ['Develop your streets', 'Buy a street, then choose one upgrade per landing. Land becomes a house, then an apartment, then a hotel. Each stage has its own cost and rent.'] :
          ['Build your district', 'Own every property in a color group to build houses and hotels evenly.'],
        ['Manage your fortune', 'Draw and confirm cards, confirm rent payments, and use mortgages to raise cash.'],
        ['Watch the dice', 'Rolling doubles grants another turn. Three consecutive doubles send you to the ' + BOARD_SPACES[10].name + '.'],
        ['Grow your landmark', 'Upgrade your city landmark to increase the bonus you collect each time you pass the ' + BOARD_SPACES[0].name + '.'],
        ['Railroad bonus', 'Landing on a railroad unlocks a Bank Heist or a chance to shut down a rival landmark.'],
        [BOARD_SPACES[10].name + ' (Jail)', 'Before rolling, pay $50 bail or use a held Jail card. Jail doubles release you without an extra roll; after three failed attempts, raise the bail and move using that roll.'],
        ['Raise funds', (arcade ?
          'Sell one stage for half its upgrade cost, rounded down. A street can be mortgaged at Land. Unmortgaged deeds carry their development in a trade.' :
          'Sell buildings evenly for half cost or mortgage eligible deeds. A mortgaged deed blocks construction in its group.') +
          ' Release a mortgage for principal plus 10% interest rounded up to whole dollars.'],
        [DECK_NAMES.chance + ' & ' + DECK_NAMES.chest, 'Draw from these decks when you land on their Chance or Community Chest spaces.'],
        ['Board economy', 'Building stock is unlimited. Only unmortgaged companion railroads and utilities count toward rent. Unowned deeds may be auctioned.'],
      ];
  if (mode) {
    rules.unshift(['Opening dice', 'Roll for turn order. Tied seats roll again until their order is resolved.']);
    rules.push(mode === 'unlimited' ? ['Match result', 'The last surviving player wins.'] :
      ['Match result', 'The last surviving player wins. At the time limit, committed payments settle before the city compares net worth.']);
  }
  return rules;
}

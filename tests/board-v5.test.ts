import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BOARD_SPACES,getSpaceTransform} from '../src/data/boardData';
import {CONTENT} from '../backend/src/game/content';
import {CHANCE_CARDS, COMMUNITY_CHEST_CARDS, withCurrentCardText} from '../src/data/cardsData';
import {BOARD_EMBLEMS} from '../src/data/boardHeraldry';
import {cornerLandmarks, specialLandmarks} from '../src/components/3d/royalLandmarks';
import {districtLandmarks} from '../src/components/3d/royalDistricts';
import {BoardModel} from '../src/components/3d/royalBoardKit';
import {currentBoardActivity} from '../src/game/boardHistory';
const baseline=JSON.parse(readFileSync(new URL('./fixtures/board-catalog-main-v5.json',import.meta.url),'utf8'));

test('V16 preserves every established board price, rent, color and exact space transform',()=>{
  const mechanics = ({name, shortName, ...data}: typeof BOARD_SPACES[number]) => data;
  assert.deepEqual(BOARD_SPACES.map(mechanics),baseline.spaces.map(mechanics));
  assert.deepEqual(BOARD_SPACES.map(s=>getSpaceTransform(s.id)),baseline.transforms);
});
test('shared presentation maps all 40 spaces to the unchanged central-castle@1 server catalog',()=>{
  assert.equal(CONTENT.version,'central-castle@1');
  for(const client of BOARD_SPACES){
    const server=CONTENT.spaces[client.id];
    for(const field of ['id','name','type','colorGroup','price','rent','taxAmount'] as const)assert.deepEqual(client[field],server[field],`${client.id}: ${field}`);
  }
});

const royalNames: Record<number, string> = {
  0: "Royal Gateway",
  1: "Windmill Farm",
  2: "Kingdom Treasury",
  3: "Oakwood Village",
  4: "Royal Tribute",
  5: "Grand Gate Terminal",
  6: "Crystal Lake",
  7: "Wheel of Fate",
  8: "Lotus Pavilion",
  9: "Azure Gardens",
  10: "Royal Dungeon",
  11: "Cherry Blossom Lane",
  12: "Crystal Energy Tower",
  13: "Sakura Temple",
  14: "Blossom Palace",
  15: "Skyship Harbor",
  16: "Artisan Guild",
  17: "Kingdom Treasury",
  18: "Festival Square",
  19: "Royal Market",
  20: "Carriage Plaza",
  21: "Crimson Barracks",
  22: "Wheel of Fate",
  23: "Knight's Citadel",
  24: "Dragon Fortress",
  25: "Royal Carriage Station",
  26: "Scholars' Academy",
  27: "Golden Theater",
  28: "Royal Fountainworks",
  29: "Imperial Forum",
  30: "Royal Sentence",
  31: "Emerald Grove",
  32: "Enchanted Sanctuary",
  33: "Kingdom Treasury",
  34: "Celestial Gardens",
  35: "Arcane Transit",
  36: "Wheel of Fate",
  37: "Sapphire Estate",
  38: "Noble Levy",
  39: "Crown Palace",
};

test('each of the 40 board IDs has the exact V16 name, a short engraving and its own landmark composition', () => {
  const artworks = new Set<string>();
  for (const space of BOARD_SPACES) {
    assert.equal(space.name, royalNames[space.id]);
    assert.ok(space.shortName.length <= space.name.length);
    assert.ok(BOARD_EMBLEMS[space.id]);
    const model = new BoardModel();
    (cornerLandmarks[space.id] ?? specialLandmarks[space.id] ?? districtLandmarks[space.id])(model);
    assert.ok(model.pieces.length >= 10, space.name);
    const layout = JSON.stringify(model.pieces);
    assert.ok(!artworks.has(layout), space.name + ' has the same sculpture as another space');
    artworks.add(layout);
  }
  assert.equal(artworks.size, 40);
});

test('themed cards point to the original destination IDs and rehydrate their copy from saved IDs', () => {
  const cards = [...CHANCE_CARDS, ...COMMUNITY_CHEST_CARDS];
  assert.deepEqual(Object.fromEntries(cards.flatMap(card =>
    card.actionType === 'move_to' ? [[card.id, card.targetSpaceId]] : [])),
  { ch_1: 0, ch_2: 24, ch_3: 11, ch_12: 5, ch_13: 39, cc_1: 0 });
  for (const card of cards) {
    const { description, ...server } = card;
    assert.deepEqual(CONTENT.cards.find(entry => entry.id === card.id), server);
    if (card.targetSpaceId !== undefined) assert.ok(description.includes(royalNames[card.targetSpaceId]));
  }
  const saved = { ...cards[1], title: 'Advance to Illinois Ave.', description: 'Advance to Illinois Avenue.' };
  assert.deepEqual(withCurrentCardText(saved), cards[1]);
  const event = currentBoardActivity({
    id: '1', matchId: 'old-match', kind: 'card', sequence: 1, title: 'Boardwalk drew Chance — Advance to Illinois Ave.',
    actor: { id: '0', name: 'Boardwalk' }, card: { id: saved.id, deck: saved.deck, title: saved.title, instruction: saved.description },
    details: ['Boardwalk moved to Illinois Avenue.'],
  });
  assert.equal(event.title, 'Boardwalk drew Wheel of Fate — Advance to Dragon Fortress');
  assert.deepEqual(event.details, ['Boardwalk moved to Dragon Fortress.']);
});

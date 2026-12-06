import {useEffect} from 'react';
import {useGameStore} from '../store/useGameStore';
import {CHANCE_CARDS,COMMUNITY_CHEST_CARDS,getBoardCard} from '../data/cardsData';

type GameState = ReturnType<typeof useGameStore.getState>;
const turnSnapshot = (state: GameState) => {
  const player = state.players[state.currentPlayerIndex];
  return { gameId: state.gameId, phase: state.turnPhase, speed: state.gameSpeed,
    dice: [...state.dice], playerId: player?.id, tile: player?.position };
};

/** Deterministic browser fixtures are available only in opt-in loopback Solo QA. */
export function useSoloAudit(){
  useEffect(()=>{
    if(!['localhost','127.0.0.1'].includes(location.hostname)||!new URLSearchParams(location.search).has('soloTest'))return;
    const state=()=>{const s=useGameStore.getState();return {gameId:s.gameId,players:s.players,properties:s.properties,dice:s.dice,turnPhase:s.turnPhase,
      currentPlayerIndex:s.currentPlayerIndex,pendingDebt:s.pendingDebt,pendingTrade:s.pendingTrade,activeCard:s.activeCard,heldJailCards:s.heldJailCards,auction:s.auction,railroadRaid:s.railroadRaid,winner:s.winner,logs:s.logs,
      ruleset:s.ruleset,arcadeLanding:s.arcadeLanding,activity:s.activity};};
    const fixture=(name:string)=>{
      const names=['opening','rent','font-rent','building','hotel','jail','go-to-jail','chance','ai-chance','chest','card-chain','debt','bankruptcy','victory','ai','ai-opening','six-players','ownership','debt-trade','birthday-trade','auction-small-bid','utility-unowned','utility-self','utility-opponent',
        'arcade-evolution','arcade-activity','arcade-gallery','arcade-gallery-empty','royal-tokens','royal-tokens-property',
        'arcade-rent','arcade-rent-short','ai-rent','railroad-rent'];
      if(!names.includes(name))throw new Error('Unknown Solo QA fixture');
      const arcade = name.startsWith('arcade-');
      const royal = name.startsWith('royal-tokens');
      const aiChance = name === 'ai-chance';
      const aiLanding = aiChance || name === 'ai-rent';
      const count = arcade || royal ? 4 : name === 'victory' || aiLanding ? 2 :
        name === 'six-players' ? 6 : name === 'font-rent' ? 5 : 3;
      const tokenIds = royal ? ['rubber_duck','cat','racecar','top_hat'] as const
        : ['rubber_duck','cat','racecar','yacht','top_hat','scottie_dog'] as const;
      useGameStore.getState().startNewGame(Array.from({length:count},(_, i) => ({
        name: arcade ? ['You', 'Victoria', 'Arthur', 'Elena'][i] : i === 0 ? 'You' : `Rival ${i}`,
        isAI: (royal || name === 'ai' || name === 'ai-opening' || name === 'arcade-activity' || name.startsWith('arcade-rent') || aiLanding) && i > 0,
        token: tokenIds[i],
        color: ['#f59e0b','#ec4899','#3b82f6','#10b981','#9c74df','#e56d52'][i],
      })), arcade ? 'arcade' : 'classic');
      const s=useGameStore.getState(),players=s.players.map(p=>({...p})),properties={...s.properties};
      if (name === 'royal-tokens-property') players.forEach(player => { player.position = 18; });
      const own=(id:number,ownerId:number,houses=0,isMortgaged=false)=>properties[id]={spaceId:id,ownerId,houses,isMortgaged};
      let selectedSpaceId:number|null=null,chanceDeck=[...CHANCE_CARDS],chestDeck=[...COMMUNITY_CHEST_CARDS],heldJailCards=s.heldJailCards;
      if(name==='rent')own(3,1);
      if(name==='font-rent')own(3,4);
      if(name==='ai-rent')own(3,0);
      if (name.startsWith('arcade-rent')) {
        players[0].position = 3;
        properties[6] = { ...properties[6], ownerId: 1, developmentLevel: 2 };
        if (name === 'arcade-rent-short') {
          players[0].money = 60;
          properties[3] = { ...properties[3], ownerId: 0, developmentLevel: 1 };
          own(39, 0);
        }
      }
      if(name==='go-to-jail')players[0].position=27;
      if(name==='building'||name==='hotel'){own(1,0,name==='hotel'?4:0);own(3,0,name==='hotel'?4:0);selectedSpaceId=1;}
      if(name==='jail'){
        players[0]={...players[0],position:10,inJail:true,getOutOfJailCards:1};
        heldJailCards={0:[CHANCE_CARDS.find(c=>c.id==='ch_7')!]};chanceDeck=chanceDeck.filter(c=>c.id!=='ch_7');
      }
      if(name==='chance'||aiChance){players[aiChance?1:0].position=4;const card=chanceDeck.find(c=>c.id==='ch_6')!;chanceDeck=[card,...chanceDeck.filter(c=>c!==card)];}
      if(name==='chest'){players[0].position=39;const card=chestDeck.find(c=>c.id==='cc_2')!;chestDeck=[card,...chestDeck.filter(c=>c!==card)];}
      if(name==='card-chain'){
        players[0].position=33;const card=chanceDeck.find(c=>c.id==='ch_8')!;chanceDeck=[card,...chanceDeck.filter(c=>c!==card)];
      }
      if (name === 'railroad-rent') {
        players[0].position = 3;
        own(15, 1);
        const card = chanceDeck.find(candidate => candidate.id === 'ch_5')!;
        chanceDeck = [card, ...chanceDeck.filter(candidate => candidate !== card)];
      }
      if(['debt','bankruptcy','victory'].includes(name)){players[0].position=1;players[0].money=name==='debt'?120:10;if(name==='debt')own(5,0);}
      if(name==='ownership'){own(1,0);own(3,1,0,true);own(6,2,2);own(8,2,2);own(9,2,2);}
      if(name==='debt-trade'){players[0].money=0;own(39,0);}
      if(name==='birthday-trade'){players[0].isAI=true;players[1].money=0;own(39,1);}
      if (name === 'arcade-evolution') players.slice(1).forEach(player => { player.position = 7; });
      if (name === 'arcade-gallery') {
        const gallery = [6, 16, 26, 37];
        ([0, 1, 2, 3] as const).forEach(level => {
          const street = gallery[level];
          properties[street] = { ...properties[street], ownerId: level, developmentLevel: level };
        });
      }
      if (name === 'arcade-activity') {
        [4, 39, 3, 7].forEach((position, index) => { players[index].position = position; });
        properties[6] = { ...properties[6], ownerId: 0, developmentLevel: 1 };
        const chance = chanceDeck.find(card => card.id === 'ch_6')!;
        chanceDeck = [chance, ...chanceDeck.filter(card => card !== chance)];
        const chest = chestDeck.find(card => card.id === 'cc_2')!;
        chestDeck = [chest, ...chestDeck.filter(card => card !== chest)];
      }
      useGameStore.setState({players,properties,selectedSpaceId,gameSpeed:2,chanceDeck,chestDeck,heldJailCards,
        ...((aiLanding || name === 'ai-opening') && {currentPlayerIndex:1})});
      if(aiLanding){
        const original = Math.random, rolls = [.03, .20];
        try {
          Math.random = () => rolls.shift() ?? original();
          useGameStore.getState().rollDice();
        } finally { Math.random = original; }
      }
      if(name==='debt-trade')useGameStore.setState({turnPhase:'DEBT_RESOLUTION',pendingDebt:{amount:270,creditorId:1,reason:'Rent'}});
      if(name==='birthday-trade'){
        useGameStore.setState({turnPhase:'CARD_DRAWN',activeCard:COMMUNITY_CHEST_CARDS.find(card=>card.id==='cc_9')!,doublesCount:1});
        useGameStore.getState().applyActiveCard();
      }
      if(name==='auction-small-bid'){
        players[0].position=3;players[1].money=11;
        useGameStore.setState({players,turnPhase:'LANDED_ACTION'});
        useGameStore.getState().auctionCurrentProperty();
        useGameStore.getState().placeAuctionBid(10,0);
      }
      if(name.startsWith('utility-')){
        players[0].position=7;
        if(name!=='utility-unowned')own(12,name==='utility-self'?0:1);
        useGameStore.setState({players,properties,dice:[3,4],turnPhase:'CARD_DRAWN',activeCard:CHANCE_CARDS.find(card=>card.id==='ch_4')!});
      }
      return state();
    };
    const observeTurn = (listener: (turn: ReturnType<typeof turnSnapshot>) => void) => {
      listener(turnSnapshot(useGameStore.getState()));
      return useGameStore.subscribe((next, previous) => {
        const player = next.players[next.currentPlayerIndex];
        const before = previous.players[previous.currentPlayerIndex];
        if (next.gameId !== previous.gameId || next.turnPhase !== previous.turnPhase || next.dice !== previous.dice ||
          player?.id !== before?.id || player?.position !== before?.position || next.gameSpeed !== previous.gameSpeed) {
          listener(turnSnapshot(next));
        }
      });
    };
    const prepareArcadeVisit = (spaceId: number) => {
      const game = useGameStore.getState();
      if (game.ruleset !== 'arcade' || game.turnPhase !== 'PRE_ROLL' || !game.properties[spaceId]) {
        throw new Error('Arcade visit fixtures require a buyable tile and a ready turn');
      }
      useGameStore.setState({
        players: game.players.map((player, index) => index === game.currentPlayerIndex ?
          { ...player, position: (spaceId + 37) % 40 } : player),
      });
    };
    const prepareCard = (seat: number, cardId: string) => {
      const game = useGameStore.getState();
      const card = getBoardCard(cardId);
      if (game.turnPhase !== 'PRE_ROLL' || !game.players[seat] || !card) throw new Error('Card fixtures require a ready turn');
      const deckKey = card.deck === 'chance' ? 'chanceDeck' : 'chestDeck';
      useGameStore.setState({
        players: game.players.map((player, index) => index === seat ? { ...player, position: card.deck === 'chance' ? 7 : 2 } : player),
        [deckKey]: [card, ...game[deckKey].filter(entry => entry.id !== cardId)],
        currentPlayerIndex: seat, cardDrawId: game.cardDrawId + 1, turnPhase: 'CARD_PENDING',
      });
    };
    // Loopback-only test API replaces the removed 1x/2x UI controls.
    const setSpeed = (speed: 1 | 2) => useGameStore.getState().setGameSpeed(speed);
    const api={fixture,state,observeTurn,prepareArcadeVisit,prepareCard,setSpeed};(window as any).__soloTest=api;
    return()=>{if((window as any).__soloTest===api)delete (window as any).__soloTest;};
  },[]);
}

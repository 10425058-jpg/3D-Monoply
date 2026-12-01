import React, { useEffect } from 'react';
import { useStore } from 'zustand';
import { Scene3D } from '../components/3d/Scene3D';
import { RoyalModalsEnabled } from '../components/ui/RoyalUI';
import { BOARD_SPACES } from '../data/boardData';
import { CHANCE_CARDS, COMMUNITY_CHEST_CARDS } from '../data/cardsData';
import { GameSceneBoundary, GameStartupOverlay, useGameStartup } from '../loading/GameStartup';
import { PresentationProvider } from '../presentation/PresentationProvider';
import { SceneStoreProvider, useSceneState } from '../presentation/SceneStore';
import { Busy, ErrorNotice, type Quality } from './components';
import { OnlineMatchHud } from './OnlineMatchHud';
import type { OnlineController } from './onlineController';
import { useSession } from './useSession';
import '../app-ui.css';
import '../fantasy-hud.css';
import '../game-effects.css';

const cards = new Map([...CHANCE_CARDS, ...COMMUNITY_CHEST_CARDS].map(card => [card.id, card]));
type MatchScreenProps = { controller: OnlineController; quality: Quality; settings: () => void; onLobby: () => void };

function OnlineMatch({ controller, quality, settings, onLobby }: MatchScreenProps) {
  const match = useStore(controller.state, s => s.match);
  const error = useStore(controller.state, s => s.error);
  const auth = useSession();
  const players = useSceneState(s => s.players);
  const properties = useSceneState(s => s.properties);
  const ruleset = useSceneState(s => s.ruleset);
  const startup = useGameStartup(`online-${match?.matchId}`, quality, { players, properties, ruleset });

  if (!match) {
    return <main className="city-shell"><Busy text="Rejoining the city…" /><ErrorNotice message={error} />
      <button className="city-button outline" onClick={onLobby}>Back to lobby</button></main>;
  }

  return <>
    <main className="monopoly-app online-match" ref={element => { if (element) element.inert = !startup.revealed; }}>
      <div className="world-layer">
        <GameSceneBoundary key={startup.attempt} report={startup.report}>
          <Scene3D quality={quality} mount={startup.mount} frameAttempt={startup.frameAttempt} />
        </GameSceneBoundary>
      </div>
      <div className="world-vignette" aria-hidden="true" />
      {startup.ready && <RoyalModalsEnabled.Provider value={startup.revealed}>
        <OnlineMatchHud controller={controller} match={match} viewerUserId={auth.user?.id} revealed={startup.revealed}
          card={match.lastCardResolved ? cards.get(match.lastCardResolved.cardId) : undefined} settings={settings} onLobby={onLobby} />
      </RoyalModalsEnabled.Provider>}
    </main>
    <GameStartupOverlay startup={startup} onExit={onLobby} exitLabel="Back to lobby" />
  </>;
}

/** Loaded only after an authorized REST snapshot confirms the server match. */
export default function OnlineMatchScreen(props: MatchScreenProps) {
  useEffect(() => {
    props.controller.setSpaceNames(new Map(BOARD_SPACES.map(space => [space.id, space.name])), id => cards.get(id));
    return () => props.controller.setSpaceNames(null);
  }, [props.controller]);

  return <SceneStoreProvider value={props.controller.presenter.store}>
    <PresentationProvider><OnlineMatch {...props} /></PresentationProvider>
  </SceneStoreProvider>;
}

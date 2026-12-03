import { create } from 'zustand';
import { createGameRules, type GameData, type GameStore } from '../../backend/src/game/core/store/gameRules';
import { currentBoardActivity, currentBoardCopy } from '../game/boardHistory';
import { matchModeIds } from '../../backend/src/matchConfig';

const storage = {
  getItem: (key: string) => typeof window === 'undefined' ? null : window.localStorage.getItem(key),
  setItem: (key: string, value: string) => { if (typeof window !== 'undefined') window.localStorage.setItem(key, value); },
};

const sessionKey = 'monopoly-solo-match-v15';
const animationPhases = new Set(['ROLLING', 'MOVING']);

function restoreMatch(): GameData | undefined {
  if (typeof window === 'undefined' || new URLSearchParams(window.location.search).has('soloTest')) return;
  try {
    const saved = window.sessionStorage.getItem(sessionKey);
    if (!saved) return;
    const state = JSON.parse(saved) as GameData;
    if (state.gameId > 0 && state.matchClock && matchModeIds.includes(state.matchClock.mode) &&
      Array.isArray(state.players) && state.players.length >= 2 && state.properties && !animationPhases.has(state.turnPhase)) {
      const names = state.players.map(player => player.name);
      return { ...state, activity: state.activity?.map(currentBoardActivity) ?? [],
        logs: state.logs.map(log => ({ ...log, message: currentBoardCopy(log.message, names),
          transfers: log.transfers?.map(transfer => ({ ...transfer, reason: currentBoardCopy(transfer.reason, names) })),
        })),
      };
    }
  } catch { /* A new Solo game is still available if browser storage is unavailable. */ }
}

export const useGameStore = create<GameStore>((set, get) => createGameRules(set, get, { storage }, restoreMatch()));

if (typeof window !== 'undefined' && !new URLSearchParams(window.location.search).has('soloTest')) {
  useGameStore.subscribe((next, previous) => {
    if (!next.matchClock || animationPhases.has(next.turnPhase)) return;
    if (next.gameId === previous.gameId && next.turnPhase === previous.turnPhase && next.players === previous.players &&
      next.properties === previous.properties && next.opening === previous.opening && next.activity === previous.activity &&
      next.pendingTrade === previous.pendingTrade && next.auction === previous.auction && next.activeCard === previous.activeCard &&
      next.gameSpeed === previous.gameSpeed && next.cameraMode === previous.cameraMode && next.metaProgress === previous.metaProgress) return;
    const checkpoint = Object.fromEntries(Object.entries({ ...next, selectedSpaceId: null, hoveredSpaceId: null,
      isSetupModalOpen: false, isTradeModalOpen: false, isRulebookOpen: false }).filter(([, value]) => typeof value !== 'function'));
    try { window.sessionStorage.setItem(sessionKey, JSON.stringify(checkpoint)); } catch { /* Optional browser storage. */ }
  });
}

import { createGameRules, type GameData, type GameRuntime, type GameStore } from './gameRules';

/** Execute a command and its existing movement callbacks before the server commits. */
export function headlessGame(runtime: Pick<GameRuntime, 'nextInt' | 'now'>, checkpoint?: GameData,
  onChange?: (before: GameStore, after: GameStore) => void) {
  const callbacks = new Set<() => void>();
  let state: GameStore;
  const get = () => state;
  const set = (patch: Partial<GameStore> | ((current: GameStore) => Partial<GameStore>)) => {
    const delta = typeof patch === 'function' ? patch(state) : patch;
    if (Object.keys(delta).length === 0) return;
    const previous = state;
    state = { ...state, ...delta };
    onChange?.(previous, state);
  };
  state = createGameRules(set, get, {
    ...runtime,
    missions: false,
    schedule(callback) {
      callbacks.add(callback);
      return () => { callbacks.delete(callback); };
    },
  }, checkpoint && structuredClone(checkpoint));

  return {
    get,
    set,
    execute(command: (game: GameStore) => void) {
      const before = state;
      command(state);
      for (let step = 0; callbacks.size; step++) {
        if (step >= 200) throw new Error('Game movement exceeded its callback bound');
        const callback = callbacks.values().next().value!;
        callbacks.delete(callback);
        callback();
      }
      return state !== before;
    },
    checkpoint(): GameData {
      return Object.fromEntries(Object.entries(state).filter(([, value]) => typeof value !== 'function')) as unknown as GameData;
    },
  };
}

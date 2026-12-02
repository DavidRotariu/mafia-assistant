"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { GameState } from "@/lib/game/types";

// ponytail: full-snapshot undo, capped; switch to patches only if localStorage size bites.
const MAX_HISTORY = 200;

const emptyGame = (): GameState => ({
  version: 1,
  players: [],
  phase: { kind: "setup" },
  nominations: [],
  executedToday: null,
  log: [],
});

interface Store {
  game: GameState | null;
  history: GameState[];
  newGame: () => void;
  resetGame: () => void;
  undo: () => void;
  /** Apply a pure GameState transition (from lib/game) and push the previous state onto the undo stack. */
  apply: (fn: (g: GameState) => GameState) => void;
}

export const useGameStore = create<Store>()(
  persist(
    (set) => ({
      game: null,
      history: [],
      newGame: () => set({ game: emptyGame(), history: [] }),
      resetGame: () => set({ game: null, history: [] }),
      undo: () =>
        set((s) => (s.history.length ? { game: s.history.at(-1)!, history: s.history.slice(0, -1) } : s)),
      apply: (fn) =>
        set((s) => (s.game ? { game: fn(s.game), history: [...s.history, s.game].slice(-MAX_HISTORY) } : s)),
    }),
    { name: "mafia-narator", version: 1 },
  ),
);

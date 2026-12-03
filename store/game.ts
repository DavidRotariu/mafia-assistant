"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ActionResult } from "@/lib/game/actions";
import { createPlayers } from "@/lib/game/setup";
import type { GameState } from "@/lib/game/types";
import { reviewAfter } from "@/lib/game/win";

// ponytail: full-snapshot undo, capped; switch to patches only if localStorage size bites.
const MAX_HISTORY = 200;

const emptyGame = (names: string[] = []): GameState => ({
  version: 1,
  players: createPlayers(names),
  phase: { kind: "setup" },
  nominations: [],
  executedToday: null,
  log: [],
});

interface Store {
  game: GameState | null;
  history: GameState[];
  /** Names from the previous game's player list; survives resetGame. */
  lastNames: string[];
  /** Grimoire privacy blur (hide roles and markers). UI state: saved, but not undoable. */
  blur: boolean;
  /** Start a new game, optionally with these players already seated (in seat order). */
  newGame: (names?: string[]) => void;
  resetGame: () => void;
  /** Restores the previous state. Returns what was undone (the newest log entry it removed), or null if nothing. */
  undo: () => string | null;
  setLastNames: (names: string[]) => void;
  toggleBlur: () => void;
  /**
   * Apply a pure GameState transition (from lib/game) and push the previous state onto the undo stack.
   * Every change is then reviewed for an Omul din umbră takeover or a win (lib/game/win.ts), in the same undo step.
   */
  apply: (fn: (g: GameState) => GameState) => void;
  /** Like apply, for lib/game/actions functions. Returns their warnings. */
  act: (fn: (g: GameState) => ActionResult) => string[];
}

export const useGameStore = create<Store>()(
  persist(
    (set, get) => ({
      game: null,
      history: [],
      lastNames: [],
      blur: false,
      newGame: (names) => set({ game: emptyGame(names), history: [] }),
      resetGame: () => set({ game: null, history: [] }),
      undo: () => {
        const { game, history } = get();
        const prev = history.at(-1);
        if (!prev) return null;
        set({ game: prev, history: history.slice(0, -1) });
        return game && game.log.length > prev.log.length ? game.log.at(-1)!.text : "last change";
      },
      setLastNames: (lastNames) => set({ lastNames }),
      toggleBlur: () => set((s) => ({ blur: !s.blur })),
      apply: (fn) =>
        set((s) =>
          s.game ? { game: reviewAfter(s.game, fn(s.game)), history: [...s.history, s.game].slice(-MAX_HISTORY) } : s,
        ),
      act: (fn) => {
        let warnings: string[] = [];
        get().apply((g) => {
          const r = fn(g);
          warnings = r.warnings;
          return r.state;
        });
        return warnings;
      },
    }),
    { name: "mafia-narator", version: 1 },
  ),
);

/** True only on the client, so persisted state (localStorage) never causes a hydration mismatch. */
export const useMounted = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

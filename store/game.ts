"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import type { ActionResult } from "@/lib/game/actions";
import { migrateSaved, SAVE_VERSION } from "@/lib/game/migrate";
import { createPlayers } from "@/lib/game/setup";
import type { GameState } from "@/lib/game/types";
import { reviewAfter } from "@/lib/game/win";

const KEY = "mafia-narator";

export type TextSize = "normal" | "large" | "xl";
/** Root font size per setting (Tailwind sizes are rem, so everything scales). */
export const TEXT_SCALE: Record<TextSize, number> = { normal: 1, large: 1.125, xl: 1.25 };
/** Where a save that couldn't be read or migrated is kept, untouched, for "Copy raw data". */
export const BACKUP_KEY = "mafia-narator-backup";

function backup(raw: string | null) {
  if (raw !== null) localStorage.setItem(BACKUP_KEY, raw);
}

/** JSON storage that backs up unreadable data instead of letting the next save overwrite it. */
const safeStorage: PersistStorage<Store> = {
  getItem: (name) => {
    const raw = localStorage.getItem(name);
    if (raw === null) return null;
    try {
      return JSON.parse(raw);
    } catch {
      backup(raw);
      return { state: { loadError: true } as Store, version: SAVE_VERSION };
    }
  },
  setItem: (name, value) => localStorage.setItem(name, JSON.stringify(value)),
  removeItem: (name) => localStorage.removeItem(name),
};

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
  /** Saved player groups (seat order), loaded with one tap on the Players screen. */
  groups: { name: string; names: string[] }[];
  /** Save (or replace, by name) a group. */
  saveGroup: (name: string, names: string[]) => void;
  deleteGroup: (name: string) => void;
  /** Grimoire privacy blur (hide roles and markers). UI state: saved, but not undoable. */
  blur: boolean;
  /** Keep the screen on during a game (Menu toggle). */
  wakeLock: boolean;
  /** Night "Dim" slider: black overlay opacity, 0–0.7. */
  dim: number;
  /** Night red-tint mode. */
  redTint: boolean;
  /** Base font size (Menu → Text size): scales every rem. */
  textSize: TextSize;
  /** Phase label ("Day 2") whose "Since last time" card was dismissed, so it doesn't pop up again. */
  seenSummary: string;
  /** The saved game couldn't be loaded; its raw data is in BACKUP_KEY. */
  loadError: boolean;
  /** Start a new game, optionally with these players already seated (in seat order). */
  newGame: (names?: string[]) => void;
  resetGame: () => void;
  /** Restores the previous state. Returns what was undone (the newest log entry it removed), or null if nothing. */
  undo: () => string | null;
  /** Undo back to when the history had `length` entries (an action toast's Undo). Returns what was undone. */
  undoTo: (length: number) => string | null;
  setLastNames: (names: string[]) => void;
  toggleBlur: () => void;
  setPrefs: (p: Partial<Pick<Store, "wakeLock" | "dim" | "redTint" | "loadError" | "seenSummary" | "textSize">>) => void;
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
      groups: [],
      blur: false,
      wakeLock: true,
      dim: 0,
      redTint: false,
      textSize: "normal",
      seenSummary: "",
      loadError: false,
      newGame: (names) => set({ game: emptyGame(names), history: [] }),
      resetGame: () => set({ game: null, history: [] }),
      undo: () => {
        const { game, history } = get();
        const prev = history.at(-1);
        if (!prev) return null;
        set({ game: prev, history: history.slice(0, -1) });
        return game && game.log.length > prev.log.length ? game.log.at(-1)!.text : "last change";
      },
      undoTo: (length) => {
        const { game, history } = get();
        const target = history[length];
        if (!target) return null;
        set({ game: target, history: history.slice(0, length) });
        return game && game.log.length > target.log.length ? game.log[target.log.length].text : "last change";
      },
      setLastNames: (lastNames) => set({ lastNames }),
      saveGroup: (name, names) => set((s) => ({ groups: [...s.groups.filter((g) => g.name !== name), { name, names }] })),
      deleteGroup: (name) => set((s) => ({ groups: s.groups.filter((g) => g.name !== name) })),
      toggleBlur: () => set((s) => ({ blur: !s.blur })),
      setPrefs: (p) => set(p),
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
    {
      name: KEY,
      version: SAVE_VERSION,
      storage: safeStorage,
      // A save from an older build is migrated; if that fails it's backed up, never silently dropped.
      migrate: (persisted, version) => {
        try {
          return migrateSaved(persisted, version) as unknown as Store;
        } catch (e) {
          console.error("Couldn't migrate the saved game", e);
          backup(localStorage.getItem(KEY));
          return { loadError: true } as Store;
        }
      },
    },
  ),
);

/** True only on the client, so persisted state (localStorage) never causes a hydration mismatch. */
export const useMounted = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

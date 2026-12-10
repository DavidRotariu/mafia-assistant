import type { GameState, Nomination, Player } from "./types";

/**
 * Version of what the store saves in localStorage. Bump it, and add a step below, whenever a change would break
 * loading a game saved by an older build.
 *   1: milestones 1–6 builds.
 *   2: same shape, with every field normalised (old `{ by, target }` nominations converted).
 */
export const SAVE_VERSION = 2;

/** What the store persists (see store/game.ts). */
export interface Saved {
  game: GameState | null;
  history: GameState[];
  lastNames: string[];
  blur: boolean;
  [key: string]: unknown;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const arr = <T>(v: unknown, fallback: T[] = []): T[] => (Array.isArray(v) ? (v as T[]) : fallback);

function player(v: unknown, seat: number): Player {
  if (!isObj(v) || typeof v.id !== "string" || typeof v.name !== "string") throw new Error(`Bad player at seat ${seat + 1}`);
  return {
    ...(v as unknown as Player),
    seat,
    roleId: typeof v.roleId === "string" ? v.roleId : null,
    alive: v.alive !== false,
    deadVoteUsed: v.deadVoteUsed === true,
    reminders: arr(v.reminders),
  };
}

function nomination(v: unknown): Nomination {
  if (!isObj(v)) throw new Error("Bad nomination");
  // Milestone 3 shape: { by, target, votes }.
  const nominator = (v.nominator ?? v.by) as string;
  const nominee = (v.nominee ?? v.target) as string;
  if (typeof nominator !== "string" || typeof nominee !== "string") throw new Error("Bad nomination");
  const voters = arr<string>(v.voters);
  return {
    ...(v as unknown as Nomination),
    nominator,
    nominee,
    voters,
    votes: typeof v.votes === "number" ? v.votes : voters.length,
    locked: v.locked ?? !("voters" in v), // an old nomination with a count but no voters was final
    usedDeadVotes: arr(v.usedDeadVotes),
  } as Nomination;
}

/** Normalise one saved game; throws if it can't be understood. */
export function migrateGame(v: unknown): GameState {
  if (!isObj(v) || !Array.isArray(v.players)) throw new Error("Saved game has no players");
  const phase = isObj(v.phase) && typeof v.phase.kind === "string" ? (v.phase as GameState["phase"]) : { kind: "setup" as const };
  return {
    ...(v as unknown as GameState),
    version: 1,
    players: v.players.map(player),
    phase,
    nominations: arr(v.nominations).map(nomination),
    executedToday: typeof v.executedToday === "string" ? v.executedToday : null,
    log: arr(v.log),
  };
}

/** Bring a saved store from `fromVersion` up to SAVE_VERSION. Throws when it can't; the caller backs it up. */
export function migrateSaved(persisted: unknown, fromVersion: number): Saved {
  if (fromVersion > SAVE_VERSION) throw new Error(`Saved by a newer version of the app (${fromVersion})`);
  if (!isObj(persisted)) throw new Error("Saved data isn't an object");
  let s: Obj = { ...persisted };
  if (fromVersion < 2) {
    s = {
      ...s,
      game: s.game == null ? null : migrateGame(s.game),
      // Undo history is nice to keep but not worth failing the load for.
      history: (() => {
        try {
          return arr(s.history).map(migrateGame);
        } catch {
          return [];
        }
      })(),
      lastNames: arr<string>(s.lastNames).filter((n) => typeof n === "string"),
      blur: s.blur === true,
    };
  }
  return s as Saved;
}

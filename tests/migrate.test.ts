import { beforeEach, describe, expect, it, vi } from "vitest";
import { migrateSaved, SAVE_VERSION } from "@/lib/game/migrate";

/** A save written by a milestone 3–4 build (persist version 1): old nomination shape, missing fields. */
const V1 = {
  state: {
    game: {
      version: 1,
      players: [
        { id: "a", name: "Vlad", seat: 0, roleId: "bau-bau", alive: true, reminders: [] },
        { id: "b", name: "Ioana", seat: 1, roleId: "vecin", alive: false }, // no deadVoteUsed, no reminders
        { id: "c", name: "Dani", seat: 2, roleId: null, alive: true, deadVoteUsed: false, reminders: [] },
      ],
      phase: { kind: "day", number: 2 },
      nominations: [{ by: "a", target: "c", votes: 2 }],
      executedToday: null,
      log: [{ at: "2026-12-01T20:00:00.000Z", phase: "Night 1", text: "Night 1 started" }],
    },
    history: [{ broken: true }],
  },
  version: 1,
};

describe("migrateSaved", () => {
  it("brings a v1 save up to date", () => {
    const s = migrateSaved(V1.state, 1);
    expect(s.game!.players[1]).toMatchObject({ name: "Ioana", alive: false, deadVoteUsed: false, reminders: [] });
    expect(s.game!.nominations[0]).toEqual({
      by: "a",
      target: "c",
      nominator: "a",
      nominee: "c",
      voters: [],
      votes: 2,
      locked: true,
      usedDeadVotes: [],
    });
    expect(s.game!.phase).toEqual({ kind: "day", number: 2 });
    expect(s.game!.log).toHaveLength(1);
    expect(s.history).toEqual([]); // unreadable undo history is dropped, the game is kept
    expect(s.lastNames).toEqual([]);
    expect(s.blur).toBe(false);
  });

  it("keeps a v1 save with no game", () => {
    expect(migrateSaved({ game: null, lastNames: ["A", "B"] }, 1)).toMatchObject({ game: null, lastNames: ["A", "B"] });
  });

  it("refuses what it can't understand", () => {
    expect(() => migrateSaved("nonsense", 1)).toThrow();
    expect(() => migrateSaved({ game: { players: "x" } }, 1)).toThrow(/no players/);
    expect(() => migrateSaved({ game: { players: [{ name: "no id" }] } }, 1)).toThrow(/Bad player/);
    expect(() => migrateSaved(V1.state, SAVE_VERSION + 1)).toThrow(/newer version/);
  });
});

describe("store loading (fake localStorage)", () => {
  let data: Map<string, string>;
  beforeEach(() => {
    data = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.resetModules();
  });
  const load = async () => (await import("@/store/game")).useGameStore.getState();

  it("loads a v1 save and rewrites it as the current version", async () => {
    data.set("mafia-narator", JSON.stringify(V1));
    const s = await load();
    expect(s.loadError).toBe(false);
    expect(s.game!.players.map((p) => p.name)).toEqual(["Vlad", "Ioana", "Dani"]);
    expect(JSON.parse(data.get("mafia-narator")!).version).toBe(SAVE_VERSION);
  });

  it("backs up a save that can't be migrated, and doesn't wipe it", async () => {
    const raw = JSON.stringify({ state: { game: { players: "broken" } }, version: 1 });
    data.set("mafia-narator", raw);
    const s = await load();
    expect(s.loadError).toBe(true);
    expect(s.game).toBeNull();
    expect(data.get("mafia-narator-backup")).toBe(raw);
  });

  it("backs up unreadable JSON", async () => {
    data.set("mafia-narator", "{not json");
    const s = await load();
    expect(s.loadError).toBe(true);
    expect(data.get("mafia-narator-backup")).toBe("{not json");
  });
});

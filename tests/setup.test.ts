import { describe, expect, it } from "vitest";
import { ROLES_BY_ID } from "@/lib/data/roles";
import {
  applyDeal,
  countRoles,
  createPlayers,
  dealRandom,
  hasFalsMafiot,
  reorderSeats,
  setFalsMafiot,
  setRole,
  setShownRole,
  startFirstNight,
  targetCounts,
  validateSetup,
  type Rng,
} from "@/lib/game/setup";
import type { GameState, Player } from "@/lib/game/types";

function mulberry32(seed: number): Rng {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const names = (n: number) => Array.from({ length: n }, (_, i) => `P${i + 1}`);
const game = (players: Player[]): GameState => ({
  version: 1,
  players,
  phase: { kind: "setup" },
  nominations: [],
  executedToday: null,
  log: [],
});
/** Players with the given roles, in seat order. */
const withRoles = (roleIds: (string | null)[]) =>
  createPlayers(names(roleIds.length)).map((p, i) => ({ ...p, roleId: roleIds[i] }));
const dealt = (n: number, seed: number) => applyDeal(createPlayers(names(n)), dealRandom(n, mulberry32(seed)));
const SEEDS = Array.from({ length: 60 }, (_, i) => i);

describe("createPlayers / reorderSeats", () => {
  it("creates alive players in seat order with unique ids and trimmed names", () => {
    const ps = createPlayers([" Vlad ", "Ioana", "Dani"]);
    expect(ps.map((p) => [p.name, p.seat, p.alive, p.roleId])).toEqual([
      ["Vlad", 0, true, null],
      ["Ioana", 1, true, null],
      ["Dani", 2, true, null],
    ]);
    expect(new Set(ps.map((p) => p.id)).size).toBe(3);
  });

  it("moves a player and renumbers seats", () => {
    const ps = reorderSeats(createPlayers(["A", "B", "C", "D"]), 0, 2);
    expect(ps.map((p) => p.name)).toEqual(["B", "C", "A", "D"]);
    expect(ps.map((p) => p.seat)).toEqual([0, 1, 2, 3]);
  });
});

describe("dealRandom", () => {
  it("is deterministic for a seeded rng", () => {
    expect(dealRandom(9, mulberry32(42))).toEqual(dealRandom(9, mulberry32(42)));
  });

  it("deals a valid setup with no warnings for 5–15 players", () => {
    for (let n = 5; n <= 15; n++)
      for (const seed of SEEDS) {
        const players = dealt(n, seed);
        expect(players.filter((p) => p.roleId === "bau-bau")).toHaveLength(1);
        expect(validateSetup(game(players)), `n=${n} seed=${seed}`).toEqual([]);
      }
  });

  it("matches the count table for 16–20 players", () => {
    for (let n = 16; n <= 20; n++)
      for (const seed of SEEDS) {
        const roleIds = dealt(n, seed).map((p) => p.roleId);
        expect(countRoles(roleIds)).toEqual(targetCounts(roleIds, n));
      }
  });

  it("uses the Nobil counts when Nobil is dealt", () => {
    const seed = SEEDS.find((s) => dealRandom(7, mulberry32(s)).roleIds.includes("nobil"))!;
    expect(seed).toBeDefined();
    expect(countRoles(dealRandom(7, mulberry32(seed)).roleIds)).toEqual({
      cetateni: 3,
      straini: 2,
      impostori: 1,
      mafia: 1,
    });
  });

  it("gives the Amețit a Cetățean that is not in play", () => {
    let checked = 0;
    for (const seed of SEEDS) {
      const players = dealt(10, seed);
      const ametit = players.find((p) => p.roleId === "ametit");
      if (!ametit) continue;
      checked++;
      expect(ROLES_BY_ID[ametit.shownRoleId!].type).toBe("cetatean");
      expect(players.map((p) => p.roleId)).not.toContain(ametit.shownRoleId);
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("picks exactly one good Fals Mafiot when the Profet is in play", () => {
    let checked = 0;
    for (const seed of SEEDS) {
      const players = dealt(10, seed);
      const fals = players.filter(hasFalsMafiot);
      if (!players.some((p) => p.roleId === "profet")) {
        expect(fals).toHaveLength(0);
        continue;
      }
      checked++;
      expect(fals).toHaveLength(1);
      expect(ROLES_BY_ID[fals[0].roleId!].team).toBe("good");
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("setRole", () => {
  it("gives a manually picked Amețit a fake Cetățean", () => {
    const ps = withRoles(["bau-bau", "otravitor", "vecin", "chef", "soldat"]);
    const out = setRole(ps, ps[4].id, "ametit", mulberry32(1));
    expect(out[4].roleId).toBe("ametit");
    expect(ROLES_BY_ID[out[4].shownRoleId!].type).toBe("cetatean");
  });

  it("adds a Fals Mafiot with the Profet and removes it when the Profet leaves", () => {
    const ps = withRoles(["bau-bau", "otravitor", "vecin", "chef", "soldat"]);
    const withProfet = setRole(ps, ps[2].id, "profet", mulberry32(1));
    expect(withProfet.filter(hasFalsMafiot)).toHaveLength(1);
    const without = setRole(withProfet, ps[2].id, "vecin", mulberry32(1));
    expect(without.filter(hasFalsMafiot)).toHaveLength(0);
  });

  it("allows a duplicate role (the Narrator decides)", () => {
    const ps = withRoles(["bau-bau", "otravitor", "vecin", "chef", "soldat"]);
    expect(setRole(ps, ps[3].id, "vecin")[3].roleId).toBe("vecin");
  });
});

describe("validateSetup", () => {
  const ok = ["bau-bau", "otravitor", "vecin", "chef", "soldat"];

  it("accepts a correct 5-player setup", () => {
    expect(validateSetup(game(withRoles(ok)))).toEqual([]);
  });

  it("warns about wrong counts", () => {
    const w = validateSetup(game(withRoles(["bau-bau", "otravitor", "spion", "chef", "soldat"])));
    expect(w.some((s) => s.startsWith("Impostori: 2 dealt"))).toBe(true);
    expect(w.some((s) => s.startsWith("Cetățeni: 2 dealt"))).toBe(true);
  });

  it("warns about unassigned players and player counts outside the table", () => {
    expect(validateSetup(game(withRoles(["bau-bau", null, "vecin", "chef", "soldat"])))).toContain("No role yet: P2.");
    expect(validateSetup(game(withRoles(["bau-bau", "otravitor", "vecin"])))[0]).toMatch(/no role table for 3/);
  });

  it("warns about a duplicate role", () => {
    const w = validateSetup(game(withRoles(["bau-bau", "otravitor", "vecin", "vecin", "soldat"])));
    expect(w).toContain("Vecin is dealt 2 times.");
  });

  it("uses the Nobil counts when Nobil is in play", () => {
    // 7 players with Nobil: 3 Cetățeni, 2 Străini, 1 Impostor, 1 Mafia.
    const ps = withRoles(["bau-bau", "nobil", "vecin", "chef", "soldat", "mistic", "martir"]);
    expect(validateSetup(game(ps))).toEqual([]);
  });

  it("warns when the Amețit has no fake role, or its fake role is in play", () => {
    const ps = withRoles(["bau-bau", "otravitor", "vecin", "chef", "ametit", "soldat"]);
    expect(validateSetup(game(ps))).toContain("P5 (Amețit) has no fake role.");
    const inPlay = setShownRole(ps, ps[4].id, "vecin");
    expect(validateSetup(game(inPlay)).some((s) => s.includes("Vecin is in play"))).toBe(true);
    expect(validateSetup(game(setShownRole(ps, ps[4].id, "doctor")))).toEqual([]);
  });

  it("warns when the Profet has no Fals Mafiot, or it is evil", () => {
    const ps = withRoles(["bau-bau", "otravitor", "profet", "chef", "soldat"]);
    expect(validateSetup(game(ps))).toContain("The Profet has no Fals Mafiot.");
    expect(validateSetup(game(setFalsMafiot(ps, ps[1].id)))[0]).toMatch(/Fals Mafiot \(P2\) is one of the Răi/);
    expect(validateSetup(game(setFalsMafiot(ps, ps[3].id)))).toEqual([]);
  });
});

describe("startFirstNight", () => {
  it("moves to night 1, step 0 and logs it", () => {
    const g = startFirstNight(game(withRoles(["bau-bau"])), new Date("2026-01-01T20:00:00Z"));
    expect(g.phase).toEqual({ kind: "night", number: 1, step: 0 });
    expect(g.log).toEqual([{ at: "2026-01-01T20:00:00.000Z", phase: "Setup", text: "Night 1 started" }]);
  });
});

describe("parseNames", () => {
  it("splits a WhatsApp list by lines or commas, dropping numbering, bullets and emoji", async () => {
    const { parseNames } = await import("@/lib/game/setup");
    expect(parseNames("1. Ana 🎉\n2) Vlad\n- Ioana\n• Rebeca\n\n  Dani  \n10. Sara")).toEqual([
      "Ana",
      "Vlad",
      "Ioana",
      "Rebeca",
      "Dani",
      "Sara",
    ]);
    expect(parseNames("Ana, Vlad,Ioana , 👍🏽 Edi")).toEqual(["Ana", "Vlad", "Ioana", "Edi"]);
    expect(parseNames("Maria-Elena\nAna Maria")).toEqual(["Maria-Elena", "Ana Maria"]);
    expect(parseNames(" \n,\n")).toEqual([]);
  });
});

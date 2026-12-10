import { describe, expect, it } from "vitest";
import { addReminder, beginNight, execute, kill, nextPhase, type ActionResult } from "@/lib/game/actions";
import { endDay, vanatorShoot } from "@/lib/game/day";
import { buildNightSteps, nightPick, nightSuccessor } from "@/lib/game/night";
import { createPlayers } from "@/lib/game/setup";
import type { GameState, Phase } from "@/lib/game/types";
import { applyTakeover, checkWin, confirmWin, declareWinner, dismissTakeover, keepPlaying, reviewAfter } from "@/lib/game/win";

const NAMES = ["Vlad", "Ioana", "Dani", "Sara", "Emily", "Elias", "Rebeca", "Fineas"];

function game(roles: string[], phase: Phase = { kind: "day", number: 2 }): GameState {
  const players = createPlayers(NAMES.slice(0, roles.length)).map((p, i) => ({ ...p, id: `p${i}`, roleId: roles[i] }));
  const s: GameState = { version: 1, players, phase, nominations: [], executedToday: null, log: [] };
  return phase.kind === "night" ? { ...s, night: beginNight(s, phase.number) } : s;
}
const dead = (s: GameState, ...ids: string[]) => ({
  ...s,
  players: s.players.map((p) => (ids.includes(p.id) ? { ...p, alive: false } : p)),
});
const poison = (s: GameState, id: string) => addReminder(s, id, "otravit", "otravitor").state;
/** Run an action the way the store does: then review for wins. */
const step = (s: GameState, fn: (g: GameState) => ActionResult) => reviewAfter(s, fn(s).state);

// p0 Bau-bau, p1 Omul din umbră, p2 Martir, p3 Vânător, p4 Primar, p5 Vecin, p6 Chef, p7 Soldat
const ROLES = ["bau-bau", "omul-din-umbra", "martir", "vanator", "primar", "vecin", "chef", "soldat"];

describe("Bau-bau dead → Buni", () => {
  it("executed, with no Omul din umbră in play", () => {
    const s = step(game(["bau-bau", "otravitor", "vecin", "chef", "soldat", "doctor"]), (g) => execute(g, "p0"));
    expect(s.pendingWin).toEqual({ winner: "good", reason: "The Bau-bau is dead." });
    expect(s.winner).toBeUndefined(); // never ends the game by itself
  });

  it("Vânător kills the Bau-bau without a takeover (Omul din umbră dead)", () => {
    const s = step(dead(game(ROLES), "p1"), (g) => vanatorShoot(g, "p3", "p0"));
    expect(s.pendingWin?.winner).toBe("good");
    expect(s.pendingTakeover).toBeUndefined();
  });

  it("Vânător kills the Bau-bau with a takeover: no win, takeover pending", () => {
    const s = step(game(ROLES), (g) => vanatorShoot(g, "p3", "p0"));
    expect(s.pendingWin).toBeUndefined();
    expect(s.pendingTakeover).toBe("p1");
  });
});

describe("Omul din umbră takeover", () => {
  it("exactly 5 alive just before → takeover", () => {
    const s = dead(game(ROLES), "p5", "p6", "p7"); // 5 alive
    const r = step(s, (g) => execute(g, "p0"));
    expect(r.pendingTakeover).toBe("p1");
    expect(r.pendingWin).toBeUndefined();
  });

  it("4 alive just before → no takeover, Buni win", () => {
    const s = dead(game(ROLES), "p4", "p5", "p6", "p7"); // 4 alive
    const r = step(s, (g) => execute(g, "p0"));
    expect(r.pendingTakeover).toBeUndefined();
    expect(r.pendingWin?.winner).toBe("good");
  });

  it("Omul din umbră Otrăvit → no takeover (even though dusk clears the poison in the same step)", () => {
    const s = poison(game(ROLES), "p1");
    const r = step(s, (g) => endDay(g, "p0"));
    expect(r.phase.kind).toBe("night");
    expect(r.players[1].reminders).toEqual([]); // dusk removed Otrăvit
    expect(r.pendingTakeover).toBeUndefined();
    expect(r.pendingWin?.winner).toBe("good");
  });

  it("Omul din umbră dead → no takeover", () => {
    const r = step(dead(game(ROLES), "p1"), (g) => execute(g, "p0"));
    expect(r.pendingWin?.winner).toBe("good");
  });

  it("applying it makes them Bau-bau, woken at the next night", () => {
    let s = step(game(ROLES), (g) => execute(g, "p0"));
    s = reviewAfter(s, applyTakeover(s).state);
    expect(s.players[1].roleId).toBe("bau-bau");
    expect(s.pendingTakeover).toBeUndefined();
    expect(s.pendingWin).toBeUndefined();
    s = reviewAfter(s, nextPhase(s).state);
    expect(buildNightSteps(s).map((x) => x.id.split(":")[0])).toContain("new-mafiot");
    expect(buildNightSteps(s).find((x) => x.id.startsWith("new-mafiot"))!.instruction).toMatch(/You are/);
  });

  it("dismissing it means Buni win", () => {
    const s = step(game(ROLES), (g) => execute(g, "p0"));
    expect(dismissTakeover(s).pendingWin?.winner).toBe("good");
  });
});

describe("Bau-bau self-kill at night", () => {
  it("is not a win while an Impostor can take over, nor after they do", () => {
    let s = game(["bau-bau", "otravitor", "vecin", "chef", "soldat", "doctor", "martir"], { kind: "night", number: 2, step: 0 });
    const bauStep = buildNightSteps(s).find((x) => x.id.startsWith("bau-bau"))!.id;
    s = step(s, (g) => nightPick(g, bauStep, ["p0"]));
    expect(s.players[0].alive).toBe(false);
    expect(s.pendingWin).toBeUndefined();
    s = step(s, (g) => nightSuccessor(g, "p1"));
    expect(s.pendingWin).toBeUndefined();
  });
});

describe("Only 2 alive → Răii", () => {
  it("reached at night", () => {
    let s = dead(game(["bau-bau", "otravitor", "vecin", "chef", "soldat", "doctor"], { kind: "night", number: 3, step: 0 }), "p3", "p4", "p5");
    s = { ...s, night: beginNight(s, 3) };
    const bauStep = buildNightSteps(s).find((x) => x.id.startsWith("bau-bau"))!.id;
    s = step(s, (g) => nightPick(g, bauStep, ["p2"])); // 3 → 2 alive
    expect(s.pendingWin).toEqual({ winner: "evil", reason: "Only 2 players are alive." });
  });

  it("reached by an execution", () => {
    const s = step(dead(game(["bau-bau", "otravitor", "vecin", "chef", "soldat"]), "p3", "p4"), (g) => execute(g, "p2"));
    expect(s.pendingWin?.winner).toBe("evil");
  });
});

describe("Martir", () => {
  const roles = ["bau-bau", "otravitor", "martir", "chef", "soldat", "doctor"];

  it("executed → Răii", () => {
    const s = step(game(roles), (g) => endDay(g, "p2"));
    expect(s.pendingWin).toEqual({ winner: "evil", reason: "The Martir (Dani) was voted out." });
  });

  it("executed while Otrăvit → no win", () => {
    const s = step(poison(game(roles), "p2"), (g) => endDay(g, "p2"));
    expect(s.pendingWin).toBeUndefined();
  });

  it("killed at night → no win", () => {
    let s = game(roles, { kind: "night", number: 2, step: 0 });
    const bauStep = buildNightSteps(s).find((x) => x.id.startsWith("bau-bau"))!.id;
    s = step(s, (g) => nightPick(g, bauStep, ["p2"]));
    expect(s.players[2].alive).toBe(false);
    expect(s.pendingWin).toBeUndefined();
  });

  it("shot by the Vânător → no win", () => {
    const s = step(game(["bau-bau", "otravitor", "martir", "vanator", "soldat", "doctor"]), (g) => kill(g, "p2", "vânător"));
    expect(s.pendingWin).toBeUndefined();
  });
});

describe("Primar", () => {
  const three = (roles: string[]) => dead(game(roles), "p3", "p4");

  it("3 alive with the real Primar and no execution → Buni", () => {
    const s = step(three(["bau-bau", "primar", "vecin", "chef", "soldat"]), (g) => endDay(g, null));
    expect(s.pendingWin?.winner).toBe("good");
    expect(s.pendingWin?.reason).toMatch(/^Primar \(Ioana\)/);
  });

  it("the Amețit who thinks they're Primar doesn't count", () => {
    let s = three(["bau-bau", "ametit", "vecin", "chef", "soldat"]);
    s = { ...s, players: s.players.map((p) => (p.id === "p1" ? { ...p, shownRoleId: "primar" } : p)) };
    expect(step(s, (g) => endDay(g, null)).pendingWin).toBeUndefined();
  });

  it("a poisoned Primar doesn't count (checked before dusk clears it)", () => {
    const s = poison(three(["bau-bau", "primar", "vecin", "chef", "soldat"]), "p1");
    expect(step(s, (g) => endDay(g, null)).pendingWin).toBeUndefined();
  });

  it("not with an execution", () => {
    const s = dead(game(["bau-bau", "primar", "vecin", "chef", "soldat", "doctor"]), "p3", "p4");
    expect(step(s, (g) => endDay(g, "p5")).pendingWin).toBeUndefined(); // 4 → 3 alive, but someone was executed
  });
});

describe("confirm / keep playing / declare", () => {
  it("confirm sets the winner and logs it; keep playing clears it", () => {
    const s = step(game(["bau-bau", "otravitor", "vecin", "chef", "soldat"]), (g) => execute(g, "p0"));
    const won = confirmWin(s);
    expect(won.winner).toBe("good");
    expect(won.log.at(-1)!.text).toBe("Buni won: The Bau-bau is dead.");
    expect(keepPlaying(s).pendingWin).toBeUndefined();
    expect(reviewAfter(s, keepPlaying(s)).pendingWin).toBeUndefined(); // no re-detect without a new death
  });

  it("the Narrator can declare a winner", () => {
    const s = declareWinner(game(ROLES), "evil");
    expect(s.pendingWin).toEqual({ winner: "evil", reason: "Declared by the Narrator." });
    expect(checkWin(game(ROLES))).toBeNull();
  });
});

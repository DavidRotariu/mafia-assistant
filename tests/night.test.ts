import { describe, expect, it } from "vitest";
import { addReminder, beginNight, changeRole, execute, kill, nextPhase } from "@/lib/game/actions";
import {
  aliveNeighbours,
  bluffPool,
  buildNightSteps,
  chefCount,
  diedTonight,
  nightKill,
  nightPick,
  nightSuccessor,
  setBluffs,
  setNightStep,
  type NightStep,
} from "@/lib/game/night";
import { createPlayers } from "@/lib/game/setup";
import type { GameState } from "@/lib/game/types";

const NAMES = ["Vlad", "Ioana", "Dani", "Sara", "Emily", "Elias", "Rebeca", "Fineas", "Simona", "Edi"];

/** A game at the start of `night` with these roles in seat order. */
function game(roles: string[], night = 2): GameState {
  const players = createPlayers(NAMES.slice(0, roles.length)).map((p, i) => ({ ...p, id: `p${i}`, roleId: roles[i] }));
  const s: GameState = {
    version: 1,
    players,
    phase: { kind: "night", number: night, step: 0 },
    nominations: [],
    executedToday: null,
    log: [],
  };
  return { ...s, night: beginNight(s, night) };
}
const ids = (steps: NightStep[]) => steps.map((s) => s.id.split(":")[0]);
const step = (s: GameState, prefix: string) => buildNightSteps(s).find((x) => x.id.startsWith(prefix))!;
const pid = (s: GameState, name: string) => s.players.find((p) => p.name === name)!.id;
const get = (s: GameState, name: string) => s.players.find((p) => p.name === name)!;
const dead = (s: GameState, ...names: string[]) => ({
  ...s,
  players: s.players.map((p) => (names.includes(p.name) ? { ...p, alive: false } : p)),
});

// 10 players: Vlad Bau-bau, Ioana Otrăvitor, Dani Spion, Sara Doctor, Emily Vecin, Elias Profet,
// Rebeca Chef, Fineas Soldat, Simona Gropar, Edi Sclav
const TEN = ["bau-bau", "otravitor", "spion", "doctor", "vecin", "profet", "chef", "soldat", "gropar", "sclav"];

describe("step order", () => {
  it("first night, 7+ players: info steps, then the first-night order", () => {
    const s = game([...TEN.slice(0, 7), "ingrijitor", "bibliotecar", "detectiv"], 1);
    expect(ids(buildNightSteps(s))).toEqual([
      "info-impostori",
      "info-mafia",
      "otravitor",
      "spion",
      "ingrijitor",
      "bibliotecar",
      "detectiv",
      "chef",
      "vecin",
      "profet",
    ]);
  });

  it("first night under 7 players skips both info steps", () => {
    const s = game(["bau-bau", "otravitor", "vecin", "chef", "soldat", "doctor"], 1);
    expect(ids(buildNightSteps(s))).toEqual(["otravitor", "chef", "vecin"]);
  });

  it("other nights: order, no Gropar without an execution, dead players skipped", () => {
    let s = game(TEN);
    expect(ids(buildNightSteps(s))).toEqual(["otravitor", "doctor", "spion", "bau-bau", "vecin", "profet", "sclav"]);
    s = { ...s, executedToday: pid(s, "Fineas") };
    expect(ids(buildNightSteps(s))).toContain("gropar");
    s = dead(s, "Emily");
    expect(ids(buildNightSteps(s))).not.toContain("vecin");
  });

  it("the Amețit wakes as their fake role, with false info allowed", () => {
    const s = game(["bau-bau", "otravitor", "ametit", "chef", "soldat", "doctor", "martir"]);
    const withFake = { ...s, players: s.players.map((p) => (p.roleId === "ametit" ? { ...p, shownRoleId: "vecin" } : p)) };
    const v = step(withFake, "vecin");
    expect(v.playerIds).toEqual(["p2"]);
    expect(v.falseInfoAllowed).toBe(true);
  });
});

describe("step list stability", () => {
  it("a step already acted on stays when that player changes role (Otrăvitor becomes Bau-bau)", () => {
    let s = game(TEN);
    s = nightPick(s, step(s, "otravitor").id, [pid(s, "Emily")]).state;
    const before = ids(buildNightSteps(s));
    s = nightPick(s, step(s, "bau-bau").id, [pid(s, "Vlad")]).state; // self-kill
    s = nightSuccessor(s, pid(s, "Ioana")).state;
    const after = ids(buildNightSteps(s));
    expect(after.indexOf("bau-bau")).toBe(before.indexOf("bau-bau"));
    expect(after.slice(0, 1)).toEqual(["otravitor"]);
  });

  it("a passed step stays when that player dies later that night", () => {
    let s = game(TEN); // order: otravitor, doctor, spion, bau-bau, ...
    s = setNightStep(s, 1);
    s = setNightStep(s, 2);
    s = setNightStep(s, 3); // passed the Spion step
    s = nightPick(s, step(s, "bau-bau").id, [pid(s, "Dani")]).state; // kill the Spion
    expect(ids(buildNightSteps(s)).slice(0, 4)).toEqual(["otravitor", "doctor", "spion", "bau-bau"]);
  });

  it("a player killed before their step doesn't wake", () => {
    let s = game(TEN);
    s = nightPick(s, step(s, "bau-bau").id, [pid(s, "Emily")]).state; // the Vecin
    expect(ids(buildNightSteps(s))).not.toContain("vecin");
  });
});

describe("Otrăvitor", () => {
  it("poisons the target, replacing last night's, and it takes effect for later steps tonight", () => {
    let s = game(TEN);
    s = addReminder(s, pid(s, "Simona"), "otravit", "otravitor").state;
    expect(step(s, "vecin").falseInfoAllowed).toBe(false);
    s = nightPick(s, step(s, "otravitor").id, [pid(s, "Emily")]).state;
    expect(get(s, "Simona").reminders).toEqual([]);
    expect(get(s, "Emily").reminders.map((r) => r.id)).toEqual(["otravit"]);
    expect(step(s, "vecin").falseInfoAllowed).toBe(true);
  });

  it("a poisoned Doctor's protection doesn't stop the kill", () => {
    let s = game(TEN);
    s = nightPick(s, step(s, "otravitor").id, [pid(s, "Sara")]).state; // poison the Doctor
    s = nightPick(s, step(s, "doctor").id, [pid(s, "Emily")]).state;
    s = nightPick(s, step(s, "bau-bau").id, [pid(s, "Emily")]).state;
    expect(get(s, "Emily").alive).toBe(false);
  });
});

describe("Doctor / Sclav", () => {
  it("adds Protejat and warns on self", () => {
    let s = game(TEN);
    const r = nightPick(s, step(s, "doctor").id, [pid(s, "Sara")]);
    expect(r.warnings[0]).toMatch(/themself/);
    s = nightPick(s, step(s, "doctor").id, [pid(s, "Emily")]).state;
    expect(get(s, "Emily").reminders.map((x) => x.id)).toEqual(["protejat"]);
  });

  it("Sclav picks a Stăpân, warning on self", () => {
    const s = game(TEN);
    const r = nightPick(s, step(s, "sclav").id, [pid(s, "Edi")]);
    expect(r.warnings[0]).toMatch(/themself/);
    const ok = nightPick(s, step(s, "sclav").id, [pid(s, "Vlad")]).state;
    expect(get(ok, "Vlad").reminders.map((x) => x.id)).toEqual(["stapan"]);
  });
});

describe("Bau-bau", () => {
  it("kills a normal target", () => {
    let s = game(TEN);
    s = nightPick(s, step(s, "bau-bau").id, [pid(s, "Rebeca")]).state;
    expect(get(s, "Rebeca").alive).toBe(false);
    expect(step(s, "bau-bau").suggestion!.answer).toBe("Rebeca dies.");
    expect(diedTonight(s).map((p) => p.name)).toEqual(["Rebeca"]);
  });

  it("re-picking moves the kill", () => {
    let s = game(TEN);
    s = nightPick(s, step(s, "bau-bau").id, [pid(s, "Rebeca")]).state;
    s = nightPick(s, step(s, "bau-bau").id, [pid(s, "Emily")]).state;
    expect(get(s, "Rebeca").alive).toBe(true);
    expect(get(s, "Emily").alive).toBe(false);
  });

  it("Protejat: no one dies", () => {
    let s = game(TEN);
    s = nightPick(s, step(s, "doctor").id, [pid(s, "Emily")]).state;
    s = nightPick(s, step(s, "bau-bau").id, [pid(s, "Emily")]).state;
    expect(get(s, "Emily").alive).toBe(true);
    expect(step(s, "bau-bau").suggestion!.answer).toMatch(/^No one dies tonight/);
  });

  it("Soldat: no one dies, unless the Soldat is poisoned", () => {
    let s = game(TEN);
    const r = nightPick(s, step(s, "bau-bau").id, [pid(s, "Fineas")]);
    expect(get(r.state, "Fineas").alive).toBe(true);
    expect(step(r.state, "bau-bau").kill!.outcome).toBe("soldat");
    s = nightPick(s, step(s, "otravitor").id, [pid(s, "Fineas")]).state;
    s = nightPick(s, step(s, "bau-bau").id, [pid(s, "Fineas")]).state;
    expect(get(s, "Fineas").alive).toBe(false);
  });

  it("Primar: no automatic kill, the Narrator may kill someone else", () => {
    let s = game(["bau-bau", "otravitor", "primar", "chef", "vecin", "doctor", "martir"]);
    s = nightPick(s, step(s, "bau-bau").id, [pid(s, "Dani")]).state;
    expect(get(s, "Dani").alive).toBe(true);
    expect(step(s, "bau-bau").kill!.outcome).toBe("primar");
    s = nightKill(s, step(s, "bau-bau").id, pid(s, "Emily")).state;
    expect(get(s, "Emily").alive).toBe(false);
  });

  it("a poisoned Bau-bau's kill does nothing by default, with a warning", () => {
    let s = game(TEN);
    s = nightPick(s, step(s, "otravitor").id, [pid(s, "Vlad")]).state;
    expect(step(s, "bau-bau").warnings[0]).toMatch(/Otrăvit/);
    s = nightPick(s, step(s, "bau-bau").id, [pid(s, "Rebeca")]).state;
    expect(get(s, "Rebeca").alive).toBe(true);
    s = nightKill(s, step(s, "bau-bau").id, pid(s, "Rebeca")).state; // "Kill anyway"
    expect(get(s, "Rebeca").alive).toBe(false);
  });

  it("self-kill: the Bau-bau dies, an Impostor takes over and is woken right after", () => {
    let s = game(TEN);
    const bauStep = step(s, "bau-bau").id;
    s = nightPick(s, bauStep, [pid(s, "Vlad")]).state;
    expect(get(s, "Vlad").alive).toBe(false);
    expect(step(s, "bau-bau").kill!.outcome).toBe("self");
    s = nightSuccessor(s, pid(s, "Ioana")).state;
    expect(get(s, "Ioana").roleId).toBe("bau-bau");
    const order = ids(buildNightSteps(s));
    expect(order.slice(order.indexOf("bau-bau"), order.indexOf("bau-bau") + 2)).toEqual(["bau-bau", "new-mafiot"]);
    expect(order.filter((x) => x === "bau-bau")).toHaveLength(1); // the new one doesn't kill again
  });

  it("Omul din umbră who took over during the day is woken at step 4 next night", () => {
    let s = game(["bau-bau", "omul-din-umbra", "vecin", "chef", "soldat", "doctor", "martir"]);
    s = { ...s, phase: { kind: "day", number: 2 } };
    s = changeRole(execute(s, pid(s, "Vlad")).state, pid(s, "Ioana"), "bau-bau").state;
    s = nextPhase(s).state;
    expect(ids(buildNightSteps(s))).toEqual(["doctor", "new-mafiot", "bau-bau", "vecin"]);
  });
});

describe("Martor / Gropar", () => {
  it("Martor wakes only if they died tonight, and sees the real role", () => {
    let s = game([...TEN.slice(0, 9), "martor"]);
    expect(ids(buildNightSteps(s))).not.toContain("martor");
    s = nightPick(s, step(s, "bau-bau").id, [pid(s, "Edi")]).state;
    expect(ids(buildNightSteps(s))).toContain("martor");
    s = nightPick(s, step(s, "martor").id, [pid(s, "Dani")]).state;
    expect(step(s, "martor").suggestion!.answer).toBe("Show the Spion card.");
    expect(step(s, "martor").suggestion!.alternatives[0]).toMatch(/good role/);
  });

  it("Martor killed in an earlier night does not wake", () => {
    let s = game([...TEN.slice(0, 9), "martor"]);
    s = kill(s, pid(s, "Edi"), "night").state;
    s = { ...s, night: beginNight(s, 2) };
    expect(ids(buildNightSteps(s))).not.toContain("martor");
  });

  it("Gropar sees the executed player's real role; the Amețit shows as Amețit", () => {
    let s = game(["bau-bau", "otravitor", "ametit", "chef", "gropar", "doctor", "martir"]);
    s = { ...s, executedToday: pid(s, "Dani") };
    expect(step(s, "gropar").suggestion!.answer).toBe("Show the Amețit card.");
  });
});

describe("Îngrijitor / Bibliotecar / Detectiv", () => {
  const roles = ["bau-bau", "otravitor", "ingrijitor", "bibliotecar", "detectiv", "mistic", "spion", "vecin"];

  it("Îngrijitor: points at the holder of a Cetățean and one other player; Spion alternative", () => {
    const s = game(roles, 1);
    const st = step(s, "ingrijitor");
    expect(st.suggestion!.answer).toMatch(/^Show the (Bibliotecar|Detectiv|Vecin) card\./);
    expect(st.suggestion!.alternatives[0]).toMatch(/Spion \(Rebeca\)/);
    expect(step(s, "ingrijitor").suggestion).toEqual(st.suggestion); // stable between renders
  });

  it("Bibliotecar: the Mistic is the only Străin; 0 when there are none", () => {
    expect(step(game(roles, 1), "bibliotecar").suggestion!.answer).toMatch(/^Show the Mistic card/);
    const none = game(["bau-bau", "otravitor", "ingrijitor", "bibliotecar", "detectiv", "chef", "vecin"], 1);
    expect(step(none, "bibliotecar").suggestion!.answer).toBe("Show 0: there are no Străini in play.");
  });

  it("Bibliotecar: the Amețit counts as Amețit", () => {
    const s = game(["bau-bau", "otravitor", "ametit", "bibliotecar", "detectiv", "chef", "vecin"], 1);
    expect(step(s, "bibliotecar").suggestion!.answer).toMatch(/^Show the Amețit card\. Point at .*Dani/);
  });

  it("Detectiv: shows an Impostor; Mistic alternative", () => {
    const st = step(game(roles, 1), "detectiv");
    expect(st.suggestion!.answer).toMatch(/^Show the (Otrăvitor|Spion) card\./);
    expect(st.suggestion!.alternatives[0]).toMatch(/Mistic \(Elias\)/);
  });
});

describe("Chef", () => {
  it("counts adjacent evil pairs, alive or dead", () => {
    const s = dead(game(["bau-bau", "otravitor", "vecin", "chef", "soldat", "doctor", "martir"], 1), "Ioana");
    expect(chefCount(s.players)).toBe(1);
    expect(step(s, "chef").suggestion!.answer).toBe("Show 1 finger");
  });

  it("wraps from the last seat to the first", () => {
    const s = game(["bau-bau", "vecin", "chef", "soldat", "doctor", "martir", "otravitor"], 1);
    expect(chefCount(s.players)).toBe(1);
  });

  it("three evil in a row = 2 pairs; Spion and Mistic alternatives", () => {
    const s = game(["bau-bau", "otravitor", "spion", "chef", "mistic", "vecin", "doctor", "soldat", "martir", "ingrijitor"], 1);
    const st = step(s, "chef");
    expect(st.suggestion!.answer).toBe("Show 2 fingers");
    // The Mistic sits between two good players, so only the Spion changes the count.
    expect(st.suggestion!.alternatives).toEqual(["If the Spion (Dani) registers as good → 1"]);
  });
});

describe("Vecin", () => {
  it("counts evil among the nearest living neighbours, skipping the dead", () => {
    // Seats: Vlad(bau) Ioana(vecin) Dani(chef) Sara(otravitor) ...
    let s = game(["bau-bau", "vecin", "chef", "otravitor", "soldat", "doctor", "martir"]);
    expect(step(s, "vecin").suggestion!.answer).toBe("Show 1 finger");
    s = dead(s, "Dani");
    expect(aliveNeighbours(s.players, 1).map((p) => p.name)).toEqual(["Vlad", "Sara"]);
    expect(step(s, "vecin").suggestion!.answer).toBe("Show 2 fingers");
  });

  it("wraps around and offers Spion / Mistic alternatives", () => {
    const s = game(["vecin", "mistic", "chef", "soldat", "doctor", "otravitor", "spion"]);
    const st = step(s, "vecin");
    expect(st.suggestion!.answer).toBe("Show 1 finger");
    // Neighbours: Rebeca (Spion, seat 7, wrapping) and Ioana (Mistic). Both flipping gives 1 again, so it's not listed.
    expect(st.suggestion!.alternatives).toEqual([
      "If the Spion (Rebeca) registers as good → 0",
      "If the Mistic (Ioana) registers as evil → 2",
    ]);
  });
});

describe("Profet", () => {
  const roles = ["bau-bau", "otravitor", "profet", "chef", "mistic", "doctor", "martir"];
  const withFals = (s: GameState, name: string) => addReminder(s, pid(s, name), "fals-mafiot", "profet").state;

  it("yes for the Bau-bau (even dead), no otherwise", () => {
    const s = withFals(game(roles), "Sara");
    expect(step(nightPick(s, step(s, "profet").id, [pid(s, "Vlad"), pid(s, "Rebeca")]).state, "profet").suggestion!.answer).toBe("Yes");
    const d = dead(s, "Vlad");
    expect(step(nightPick(d, step(d, "profet").id, [pid(d, "Vlad"), pid(d, "Rebeca")]).state, "profet").suggestion!.answer).toBe("Yes");
    expect(step(nightPick(s, step(s, "profet").id, [pid(s, "Ioana"), pid(s, "Rebeca")]).state, "profet").suggestion!.answer).toBe("No");
  });

  it("yes for the Fals Mafiot", () => {
    const s = withFals(game(roles), "Sara");
    const st = step(nightPick(s, step(s, "profet").id, [pid(s, "Sara"), pid(s, "Rebeca")]).state, "profet");
    expect(st.suggestion!.answer).toBe("Yes");
    expect(st.notes).toContain("Sara is the Fals Mafiot.");
  });

  it("a Mistic allows yes", () => {
    const s = withFals(game(roles), "Sara");
    const st = step(nightPick(s, step(s, "profet").id, [pid(s, "Emily"), pid(s, "Rebeca")]).state, "profet");
    expect(st.suggestion!.answer).toBe("No");
    expect(st.suggestion!.alternatives[0]).toMatch(/"yes" is allowed/);
  });
});

describe("bluffs", () => {
  it("suggests 3 good roles not in play (nor the Amețit's fake), stable until saved", () => {
    const s = game(["bau-bau", "otravitor", "vecin", "chef", "soldat", "doctor", "martir"], 1);
    const pool = bluffPool(s);
    expect(pool).not.toContain("vecin");
    const st = step(s, "info-mafia");
    const names = st.suggestion!.answer.split(", ");
    expect(names).toHaveLength(3);
    expect(step(s, "info-mafia").suggestion!.answer).toBe(st.suggestion!.answer);
    const saved = setBluffs(s, ["profet", "gropar", "copil"]);
    expect(step(saved, "info-mafia").suggestion!.answer).toBe("Profet, Gropar, Copil");
  });
});

describe("Show info", () => {
  it("Chef and Vecin: the number", () => {
    const s = game(["bau-bau", "otravitor", "vecin", "chef", "soldat", "doctor", "martir"], 1);
    expect(step(s, "chef").show).toEqual({ kind: "number", n: 1 });
    expect(step(s, "vecin").show).toEqual({ kind: "number", n: 1 });
  });

  it("Profet: yes / no once both players are picked", () => {
    const s = game(["bau-bau", "otravitor", "profet", "chef", "mistic", "doctor", "martir"]);
    expect(step(s, "profet").show).toBeUndefined();
    const yes = nightPick(s, step(s, "profet").id, [pid(s, "Vlad"), pid(s, "Rebeca")]).state;
    expect(step(yes, "profet").show).toEqual({ kind: "yesno", yes: true });
    const no = nightPick(s, step(s, "profet").id, [pid(s, "Ioana"), pid(s, "Rebeca")]).state;
    expect(step(no, "profet").show).toEqual({ kind: "yesno", yes: false });
  });

  it("Îngrijitor: the role card and the two players, one of them its holder", () => {
    const s = game(["bau-bau", "otravitor", "ingrijitor", "bibliotecar", "detectiv", "mistic", "spion", "vecin"], 1);
    const show = step(s, "ingrijitor").show;
    if (show?.kind !== "role") throw new Error("expected a role");
    expect(show.playerIds).toHaveLength(2);
    expect(show.playerIds.map((id) => s.players.find((p) => p.id === id)!.roleId)).toContain(show.roleId);
  });

  it("Bibliotecar with no Străini: 0", () => {
    const s = game(["bau-bau", "otravitor", "ingrijitor", "bibliotecar", "detectiv", "chef", "vecin"], 1);
    expect(step(s, "bibliotecar").show).toEqual({ kind: "number", n: 0 });
  });

  it("Martor and Gropar: the real role card", () => {
    let s = game([...TEN.slice(0, 9), "martor"]);
    s = nightPick(s, step(s, "bau-bau").id, [pid(s, "Edi")]).state;
    s = nightPick(s, step(s, "martor").id, [pid(s, "Dani")]).state;
    expect(step(s, "martor").show).toEqual({ kind: "role", roleId: "spion", playerIds: [] });
    const g = { ...game(["bau-bau", "otravitor", "ametit", "chef", "gropar", "doctor", "martir"]), executedToday: "p2" };
    expect(step(g, "gropar").show).toEqual({ kind: "role", roleId: "ametit", playerIds: [] });
  });

  it("bluffs and the new Bau-bau", () => {
    const s = setBluffs(game(["bau-bau", "otravitor", "vecin", "chef", "soldat", "doctor", "martir"], 1), ["profet", "gropar", "copil"]);
    expect(step(s, "info-mafia").show).toEqual({ kind: "roles", roleIds: ["profet", "gropar", "copil"] });
    let t = game(["bau-bau", "otravitor", "vecin", "chef", "soldat", "doctor", "martir"]);
    t = nightPick(t, step(t, "bau-bau").id, [pid(t, "Vlad")]).state;
    t = nightSuccessor(t, pid(t, "Ioana")).state;
    expect(step(t, "new-mafiot").show).toEqual({ kind: "you-are", roleId: "bau-bau" });
  });
});

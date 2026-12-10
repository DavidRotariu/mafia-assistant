import { describe, expect, it } from "vitest";
import { addReminder, execute, kill } from "@/lib/game/actions";
import {
  blockInfo,
  copilTrigger,
  endDay,
  lockVote,
  nominate,
  primarWinsWithoutExecution,
  shotOutcome,
  toggleVoter,
  vanatorShoot,
  voteWarnings,
  votingOrder,
} from "@/lib/game/day";
import { createPlayers } from "@/lib/game/setup";
import type { GameState } from "@/lib/game/types";

const NAMES = ["Vlad", "Ioana", "Dani", "Sara", "Emily", "Elias", "Rebeca", "Fineas", "Simona", "Edi"];
// Vlad Bau-bau, Ioana Otrăvitor, Dani Spion, Sara Copil, Emily Vecin, Elias Vânător, Rebeca Mistic,
// Fineas Sclav, Simona Ametit, Edi Chef
const ROLES = ["bau-bau", "otravitor", "spion", "copil", "vecin", "vanator", "mistic", "sclav", "ametit", "chef"];

function game(roles = ROLES): GameState {
  const players = createPlayers(NAMES.slice(0, roles.length)).map((p, i) => ({ ...p, id: `p${i}`, roleId: roles[i] }));
  return { version: 1, players, phase: { kind: "day", number: 2 }, nominations: [], executedToday: null, log: [] };
}
const id = (s: GameState, name: string) => s.players.find((p) => p.name === name)!.id;
const get = (s: GameState, name: string) => s.players.find((p) => p.name === name)!;
const dead = (s: GameState, ...names: string[]) => ({
  ...s,
  players: s.players.map((p) => (names.includes(p.name) ? { ...p, alive: false } : p)),
});
/** Nominate `nominee` by `by`, raise `voters` hands, lock. */
function vote(s: GameState, by: string, nominee: string, voters: string[]): GameState {
  s = nominate(s, id(s, by), id(s, nominee)).state;
  const i = s.nominations.length - 1;
  for (const v of voters) s = toggleVoter(s, i, id(s, v)).state;
  return lockVote(s, i).state;
}

describe("votingOrder", () => {
  it("starts after the nominee, goes clockwise, wraps, ends with the nominee, and includes the dead", () => {
    const s = dead(game(), "Edi");
    expect(votingOrder(s, id(s, "Fineas")).map((p) => p.name)).toEqual([
      "Simona",
      "Edi",
      "Vlad",
      "Ioana",
      "Dani",
      "Sara",
      "Emily",
      "Elias",
      "Rebeca",
      "Fineas",
    ]);
  });
});

describe("nominate", () => {
  it("records the nomination", () => {
    const s = game();
    const r = nominate(s, id(s, "Vlad"), id(s, "Ioana"));
    expect(r.warnings).toEqual([]);
    expect(r.state.nominations[0]).toMatchObject({ nominator: "p0", nominee: "p1", voters: [], votes: 0, locked: false });
  });

  it("warns (but allows) a second nomination by the same player, the same nominee twice, and a dead nominator", () => {
    let s = nominate(game(), "p0", "p1").state;
    expect(nominate(s, "p0", "p2").warnings).toEqual(["Vlad already nominated today."]);
    expect(nominate(s, "p4", "p1").warnings).toEqual(["Ioana was already nominated today."]);
    s = dead(s, "Emily");
    const r = nominate(s, "p4", "p2");
    expect(r.warnings).toEqual(["Emily is dead; dead players can't nominate."]);
    expect(r.state.nominations).toHaveLength(2);
  });
});

describe("on the block", () => {
  // 10 alive → 5 votes needed.
  const five = ["Vlad", "Ioana", "Dani", "Sara", "Emily"];

  it("needs ceil(alive/2) votes", () => {
    let s = vote(game(), "Vlad", "Ioana", five.slice(0, 4));
    expect(blockInfo(s).onBlock).toBeNull();
    expect(blockInfo(s).statuses).toEqual(["not-enough"]);
    s = vote(s, "Dani", "Emily", five);
    expect(blockInfo(s).onBlock).toBe(id(s, "Emily"));
  });

  it("tie with the highest: nobody on the block, and the next nominee must beat it", () => {
    let s = vote(game(), "Vlad", "Ioana", five);
    expect(blockInfo(s)).toMatchObject({ onBlock: "p1", highest: 5, nextNeeds: 6 });
    s = vote(s, "Dani", "Emily", five);
    expect(blockInfo(s)).toMatchObject({ onBlock: null, highest: 5, nextNeeds: 6, statuses: ["tied", "tied"] });
    s = vote(s, "Sara", "Elias", five); // 5 again: still tied, nobody
    expect(blockInfo(s).onBlock).toBeNull();
    s = vote(s, "Edi", "Rebeca", [...five, "Elias"]);
    expect(blockInfo(s)).toMatchObject({ onBlock: id(s, "Rebeca"), highest: 6 });
    expect(blockInfo(s).statuses[3]).toBe("on-the-block");
  });

  it("a higher vote replaces the one on the block", () => {
    let s = vote(game(), "Vlad", "Ioana", five);
    s = vote(s, "Dani", "Emily", [...five, "Elias"]);
    expect(blockInfo(s).statuses).toEqual(["outvoted", "on-the-block"]);
  });

  it("counts alive at the time of the vote", () => {
    let s = vote(game(), "Vlad", "Ioana", ["Vlad", "Ioana", "Dani", "Sara"]); // 4 of 5: not enough
    s = dead(s, "Edi", "Fineas"); // 8 alive → 4 needed from now on
    s = vote(s, "Dani", "Emily", ["Vlad", "Ioana", "Dani", "Sara"]);
    expect(s.nominations.map((n) => n.needed)).toEqual([5, 4]);
    expect(blockInfo(s).onBlock).toBe(id(s, "Emily"));
  });
});

describe("dead votes", () => {
  it("ticking a dead voter uses their dead vote; un-ticking gives it back", () => {
    let s = dead(game(), "Edi");
    s = nominate(s, "p0", "p1").state;
    s = toggleVoter(s, 0, id(s, "Edi")).state;
    expect(get(s, "Edi").deadVoteUsed).toBe(true);
    expect(s.nominations[0].votes).toBe(1);
    s = toggleVoter(s, 0, id(s, "Edi")).state;
    expect(get(s, "Edi").deadVoteUsed).toBe(false);
    expect(s.nominations[0].votes).toBe(0);
  });

  it("warns when the dead vote was already used, and doesn't give it back on un-tick", () => {
    let s = dead(game(), "Edi");
    s = { ...s, players: s.players.map((p) => (p.name === "Edi" ? { ...p, deadVoteUsed: true } : p)) };
    s = nominate(s, "p0", "p1").state;
    const r = toggleVoter(s, 0, id(s, "Edi"));
    expect(r.warnings).toEqual(["Edi already used their dead vote."]);
    s = toggleVoter(r.state, 0, id(s, "Edi")).state;
    expect(get(s, "Edi").deadVoteUsed).toBe(true);
  });

  it("keeps voters in voting order", () => {
    let s = nominate(game(), "p0", "p4").state; // nominee Emily: order starts at Elias
    for (const n of ["Vlad", "Elias", "Emily"]) s = toggleVoter(s, 0, id(s, n)).state;
    expect(s.nominations[0].voters).toEqual(["p5", "p0", "p4"]);
  });
});

describe("Sclav", () => {
  it("warns when the Sclav votes without their Stăpân", () => {
    let s = addReminder(game(), "p0", "stapan", "sclav").state; // Vlad is Fineas's Stăpân
    s = nominate(s, "p1", "p2").state;
    s = toggleVoter(s, 0, id(s, "Fineas")).state;
    expect(voteWarnings(s, 0)).toEqual(["The Sclav may only vote if their Stăpân votes."]);
    s = toggleVoter(s, 0, id(s, "Vlad")).state;
    expect(voteWarnings(s, 0)).toEqual([]);
  });
});

describe("Copil", () => {
  it("a Cetățean nominator is executed and the day ends; the power is spent", () => {
    const s = game();
    const r = nominate(s, id(s, "Emily"), id(s, "Sara")); // Vecin nominates the Copil
    expect(get(r.state, "Emily").alive).toBe(false);
    expect(r.state.executedToday).toBe(id(s, "Emily"));
    expect(r.state.dayOver).toBe(true);
    expect(r.state.nominations[0].copil).toBe("executed");
    expect(get(r.state, "Sara").reminders.map((x) => x.id)).toEqual(["putere-folosita"]);
    expect(nominate(r.state, "p0", "p1").warnings[0]).toMatch(/day is over/);
  });

  it("a Străin nominator: nothing happens, the power is spent, and it never triggers again", () => {
    let s = game();
    s = nominate(s, id(s, "Fineas"), id(s, "Sara")).state; // Sclav (Străin)
    expect(get(s, "Fineas").alive).toBe(true);
    expect(s.nominations[0].copil).toBe("no-effect");
    s = nominate(s, id(s, "Emily"), id(s, "Sara")).state; // a Cetățean, second time
    expect(get(s, "Emily").alive).toBe(true);
    expect(s.nominations[1].copil).toBeUndefined();
  });

  it("the Amețit nominator is a Străin, so nothing happens", () => {
    const s = game();
    const r = nominate(s, id(s, "Simona"), id(s, "Sara"));
    expect(get(r.state, "Simona").alive).toBe(true);
    expect(r.state.nominations[0].copil).toBe("no-effect");
  });

  it("a Spion nominator: nothing automatic, 'Trigger anyway' executes them", () => {
    const s = game();
    let st = nominate(s, id(s, "Dani"), id(s, "Sara")).state;
    expect(st.nominations[0].copil).toBe("spion");
    expect(get(st, "Dani").alive).toBe(true);
    st = copilTrigger(st, 0).state;
    expect(get(st, "Dani").alive).toBe(false);
    expect(st.dayOver).toBe(true);
    expect(st.nominations[0].copil).toBe("executed");
  });

  it("a poisoned Copil (or the Amețit as Copil): nothing happens, but the power is spent", () => {
    let s = addReminder(game(), "p3", "otravit", "otravitor").state;
    s = nominate(s, id(s, "Emily"), id(s, "Sara")).state;
    expect(get(s, "Emily").alive).toBe(true);
    expect(s.nominations[0].copil).toBe("powerless");
    expect(get(s, "Sara").reminders.map((x) => x.id)).toContain("putere-folosita");

    let a = game();
    a = { ...a, players: a.players.map((p) => (p.name === "Simona" ? { ...p, shownRoleId: "copil" } : p)) };
    a = nominate(a, id(a, "Emily"), id(a, "Simona")).state;
    expect(get(a, "Emily").alive).toBe(true);
    expect(a.nominations[0].copil).toBe("powerless");
  });
});

describe("Vânător", () => {
  it("kills the Bau-bau, and the power is used", () => {
    const s = game();
    expect(shotOutcome(s, "p5", "p0")).toBe("kills");
    const r = vanatorShoot(s, id(s, "Elias"), id(s, "Vlad"));
    expect(get(r.state, "Vlad").alive).toBe(false);
    expect(get(r.state, "Elias").reminders.map((x) => x.id)).toEqual(["putere-folosita"]);
    expect(vanatorShoot(r.state, "p5", "p1").warnings).toContain("Elias already used their shot.");
  });

  it("a miss uses the power and kills nobody", () => {
    const r = vanatorShoot(game(), "p5", "p1");
    expect(r.state.players.every((p) => p.alive)).toBe(true);
    expect(get(r.state, "Elias").reminders.map((x) => x.id)).toEqual(["putere-folosita"]);
  });

  it("the Mistic: no automatic kill (the Narrator may kill anyway)", () => {
    const s = game();
    expect(shotOutcome(s, "p5", "p6")).toBe("mistic");
    const r = vanatorShoot(s, "p5", "p6");
    expect(get(r.state, "Rebeca").alive).toBe(true);
    expect(get(kill(r.state, "p6", "vânător").state, "Rebeca").alive).toBe(false);
  });

  it("a poisoned Vânător (or the Amețit) can't kill the Bau-bau, but the power is used", () => {
    const s = addReminder(game(), "p5", "otravit", "otravitor").state;
    expect(shotOutcome(s, "p5", "p0")).toBe("powerless");
    const r = vanatorShoot(s, "p5", "p0");
    expect(get(r.state, "Vlad").alive).toBe(true);
    expect(get(r.state, "Elias").reminders.map((x) => x.id)).toContain("putere-folosita");
    expect(shotOutcome(game(), "p8", "p0")).toBe("powerless"); // Amețit
  });
});

describe("end of day", () => {
  it("executes whoever is on the block and starts the night", () => {
    let s = vote(game(), "Vlad", "Ioana", ["Vlad", "Ioana", "Dani", "Sara", "Emily"]);
    s = endDay(s, blockInfo(s).onBlock).state;
    expect(get(s, "Ioana").alive).toBe(false);
    expect(s.phase).toEqual({ kind: "night", number: 3, step: 0 });
    expect(s.executedToday).toBe("p1"); // kept for the Gropar tonight
  });

  it("only one execution per day: a second one warns but happens", () => {
    let s = execute(game(), "p1").state;
    const r = endDay(s, "p2");
    expect(r.warnings).toContain("Ioana was already voted out today.");
    s = r.state;
    expect(get(s, "Dani").alive).toBe(false);
  });

  it("can end with no execution", () => {
    const r = endDay(game(), null);
    expect(r.state.players.every((p) => p.alive)).toBe(true);
    expect(r.state.log.some((l) => l.text === "Day 2 ended with no one voted out")).toBe(true);
  });

  it("Primar: 3 alive with the Primar and no execution → Buni win by the rules", () => {
    let s = game(["bau-bau", "primar", "vecin", "chef", "soldat"]);
    expect(primarWinsWithoutExecution(s)).toBe(false);
    s = dead(s, "Sara", "Emily");
    expect(primarWinsWithoutExecution(s)).toBe(true);
    expect(primarWinsWithoutExecution(addReminder(s, "p1", "otravit", "otravitor").state)).toBe(false);
  });
});

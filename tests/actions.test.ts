import { describe, expect, it } from "vitest";
import {
  addReminder,
  changeRole,
  execute,
  expiringOnNextPhase,
  kill,
  markerOptions,
  nextPhase,
  removeReminder,
  revive,
  setDeadVoteUsed,
  votesNeeded,
} from "@/lib/game/actions";
import { createPlayers } from "@/lib/game/setup";
import type { GameState, Phase } from "@/lib/game/types";

const ROLES = ["bau-bau", "otravitor", "doctor", "soldat", "martir", "vecin", "ametit"];
const NAMES = ["Vlad", "Simona", "Rebeca", "Elias", "Fineas", "Ioana", "Dani"];

// Fixed ids so separate game() calls share them.
const BASE = createPlayers(NAMES).map((p, i) => ({ ...p, roleId: ROLES[i] }));
function game(phase: Phase = { kind: "night", number: 2, step: 0 }): GameState {
  const players = BASE;
  return { version: 1, players, phase, nominations: [], executedToday: null, log: [] };
}
const id = (s: GameState, name: string) => s.players.find((p) => p.name === name)!.id;
const get = (s: GameState, name: string) => s.players.find((p) => p.name === name)!;
const lastLog = (s: GameState) => s.log.at(-1)!;
const day = (n = 2): Phase => ({ kind: "day", number: n });

describe("kill", () => {
  it("kills and logs with phase and role", () => {
    const s = game();
    const r = kill(s, id(s, "Rebeca"), "night");
    expect(get(r.state, "Rebeca").alive).toBe(false);
    expect(r.warnings).toEqual([]);
    expect(lastLog(r.state)).toMatchObject({ phase: "Night 2", text: "Rebeca (Doctor) was killed" });
    expect(get(s, "Rebeca").alive).toBe(true); // pure
  });

  it("warns (but still kills) when already dead", () => {
    const s = kill(game(), id(game(), "Rebeca"), "night").state;
    const r = kill(s, id(s, "Rebeca"), "other");
    expect(r.warnings).toEqual(["Rebeca is already dead."]);
    expect(r.state.log).toHaveLength(2);
  });

  it("warns for Soldat at night, Protejat at night and a Vânător miss", () => {
    const s = game();
    expect(kill(s, id(s, "Elias"), "night").warnings[0]).toMatch(/Soldat/);
    const prot = addReminder(s, id(s, "Ioana"), "protejat", "doctor").state;
    expect(kill(prot, id(s, "Ioana"), "night").warnings[0]).toMatch(/Protejat/);
    expect(kill(s, id(s, "Ioana"), "vânător").warnings[0]).toMatch(/isn't the Mafiot/);
    expect(kill(s, id(s, "Vlad"), "vânător").warnings).toEqual([]);
    expect(lastLog(kill(s, id(s, "Vlad"), "vânător").state).text).toBe("Vlad (Bau-bau) was shot by the Vânător");
  });
});

describe("execute", () => {
  it("marks dead and sets executedToday", () => {
    const s = game(day());
    const r = execute(s, id(s, "Ioana"));
    expect(get(r.state, "Ioana").alive).toBe(false);
    expect(r.state.executedToday).toBe(id(s, "Ioana"));
    expect(r.warnings).toEqual([]);
    expect(lastLog(r.state).text).toBe("Ioana (Vecin) was voted out");
  });

  it("warns about a second execution in a day, but allows it", () => {
    const s = execute(game(day()), id(game(day()), "Ioana")).state;
    const r = execute(s, id(s, "Rebeca"));
    expect(r.warnings).toEqual(["Ioana was already voted out today."]);
    expect(get(r.state, "Rebeca").alive).toBe(false);
  });

  it("warns that the Martir being executed means Răii win", () => {
    const s = game(day());
    expect(execute(s, id(s, "Fineas")).warnings).toContain("Martir voted out: Răii win (by the rules).");
  });

  it("warns when executing at night", () => {
    const s = game();
    expect(execute(s, id(s, "Ioana")).warnings).toEqual(["Players are voted out during the day."]);
  });
});

describe("revive / dead vote", () => {
  it("revives and resets the dead vote", () => {
    let s = kill(game(), id(game(), "Rebeca"), "night").state;
    s = setDeadVoteUsed(s, id(s, "Rebeca"), true).state;
    const r = revive(s, id(s, "Rebeca"));
    expect(get(r.state, "Rebeca")).toMatchObject({ alive: true, deadVoteUsed: false });
    expect(r.warnings).toEqual([]);
    expect(revive(game(), id(game(), "Rebeca")).warnings).toEqual(["Rebeca is already alive."]);
  });

  it("toggles the dead vote, warning for living players", () => {
    const s = kill(game(), id(game(), "Rebeca"), "night").state;
    const used = setDeadVoteUsed(s, id(s, "Rebeca"), true);
    expect(get(used.state, "Rebeca").deadVoteUsed).toBe(true);
    expect(used.warnings).toEqual([]);
    expect(get(setDeadVoteUsed(used.state, id(s, "Rebeca"), false).state, "Rebeca").deadVoteUsed).toBe(false);
    expect(setDeadVoteUsed(game(), id(game(), "Vlad"), true).warnings[0]).toMatch(/alive/);
  });
});

describe("markers", () => {
  it("adds and removes by index", () => {
    const s = game();
    let r = addReminder(s, id(s, "Ioana"), "otravit", "otravitor");
    expect(get(r.state, "Ioana").reminders).toEqual([{ id: "otravit", fromRoleId: "otravitor" }]);
    expect(lastLog(r.state).text).toBe("Ioana: Otrăvit added");
    r = addReminder(r.state, id(s, "Ioana"), "protejat", "doctor");
    r = removeReminder(r.state, id(s, "Ioana"), 0);
    expect(get(r.state, "Ioana").reminders).toEqual([{ id: "protejat", fromRoleId: "doctor" }]);
    expect(lastLog(r.state).text).toBe("Ioana: Otrăvit removed");
  });

  it("warns on a duplicate marker", () => {
    const s = addReminder(game(), id(game(), "Ioana"), "otravit", "otravitor").state;
    expect(addReminder(s, id(s, "Ioana"), "otravit", "otravitor").warnings).toHaveLength(1);
  });

  it("suggests markers for the roles in play first", () => {
    const { suggested, others } = markerOptions(game());
    expect(suggested.map((m) => m.id)).toEqual(["otravit", "protejat", "ametit", "mort-azi"]);
    expect(suggested.find((m) => m.id === "protejat")!.fromRoleId).toBe("doctor");
    expect(others.map((m) => m.id)).toContain("stapan");
    expect(suggested.length + others.length).toBe(8);
  });
});

describe("changeRole", () => {
  it("logs old and new role", () => {
    const s = game();
    const r = changeRole(s, id(s, "Simona"), "bau-bau");
    expect(get(r.state, "Simona").roleId).toBe("bau-bau");
    expect(lastLog(r.state).text).toBe("Simona: Otrăvitor → Bau-bau");
  });
});

describe("nextPhase", () => {
  const withMarkers = (phase: Phase) => {
    let s = game(phase);
    s = addReminder(s, id(s, "Rebeca"), "protejat", "doctor").state;
    s = addReminder(s, id(s, "Ioana"), "otravit", "otravitor").state;
    s = addReminder(s, id(s, "Dani"), "stapan", "sclav").state;
    s = addReminder(s, id(s, "Dani"), "ametit", "ametit").state;
    return s;
  };
  const markers = (s: GameState) => s.players.flatMap((p) => p.reminders.map((r) => r.id)).sort();

  it("night N → day N: Protejat expires at dawn, clears executedToday and nominations", () => {
    const s = { ...withMarkers({ kind: "night", number: 2, step: 3 }), executedToday: "x", nominations: [{ nominator: "a", nominee: "b", voters: [], votes: 3, locked: true, usedDeadVotes: [] }] };
    expect(expiringOnNextPhase(s).map((e) => e.reminderId)).toEqual(["protejat"]);
    const r = nextPhase(s);
    expect(r.state.phase).toEqual({ kind: "day", number: 2 });
    expect(r.state.executedToday).toBeNull();
    expect(r.state.nominations).toEqual([]);
    expect(markers(r.state)).toEqual(["ametit", "otravit", "stapan"]);
    expect(lastLog(r.state)).toMatchObject({ phase: "Day 2", text: "Day 2 started (removed: Protejat on Rebeca)" });
  });

  it("day N → night N+1: Otrăvit and Stăpân expire at dusk, executedToday is kept for the Gropar", () => {
    const s = { ...withMarkers(day(2)), executedToday: "x" };
    const r = nextPhase(s);
    expect(r.state.phase).toEqual({ kind: "night", number: 3, step: 0 });
    expect(r.state.executedToday).toBe("x");
    expect(markers(r.state)).toEqual(["ametit", "protejat"]);
  });

  it("setup → night 1 with a warning", () => {
    const r = nextPhase(game({ kind: "setup" }));
    expect(r.state.phase).toEqual({ kind: "night", number: 1, step: 0 });
    expect(r.warnings).toHaveLength(1);
  });
});

describe("votesNeeded", () => {
  it("is ceil(alive / 2)", () => {
    let s = game(); // 7 alive
    expect(votesNeeded(s)).toBe(4);
    s = kill(s, id(s, "Vlad"), "other").state; // 6 alive
    expect(votesNeeded(s)).toBe(3);
  });
});

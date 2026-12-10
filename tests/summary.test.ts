import { describe, expect, it } from "vitest";
import { beginNight, changeRole, execute, nextPhase } from "@/lib/game/actions";
import { buildNightSteps, nightPick } from "@/lib/game/night";
import { createPlayers } from "@/lib/game/setup";
import { sinceLastTime } from "@/lib/game/summary";
import type { GameState } from "@/lib/game/types";

const ROLES = ["bau-bau", "otravitor", "doctor", "vecin", "chef", "soldat", "omul-din-umbra"];
function day1(): GameState {
  const players = createPlayers(["Vlad", "Ioana", "Dani", "Sara", "Emily", "Elias", "Rebeca"]).map((p, i) => ({
    ...p,
    id: `p${i}`,
    roleId: ROLES[i],
  }));
  return { version: 1, players, phase: { kind: "day", number: 1 }, nominations: [], executedToday: null, log: [] };
}
const stepId = (s: GameState, role: string) => buildNightSteps(s).find((x) => x.id.startsWith(role))!.id;
const names = (ps: { name: string }[]) => ps.map((p) => p.name);

describe("sinceLastTime", () => {
  it("is null during setup", () => {
    expect(sinceLastTime({ ...day1(), phase: { kind: "setup" } })).toBeNull();
  });

  it("covers the night: deaths, Otrăvit, Protejat, yesterday's vote, and still holds once the day starts", () => {
    let s = execute(day1(), "p3", "5 votes").state; // Sara voted out on day 1
    s = nextPhase(s).state; // night 2
    expect(s.night).toEqual(beginNight(s, 2));
    s = nightPick(s, stepId(s, "otravitor"), ["p4"]).state;
    s = nightPick(s, stepId(s, "doctor"), ["p5"]).state;
    s = nightPick(s, stepId(s, "bau-bau"), ["p4"]).state; // Emily dies

    const dawn = sinceLastTime(s)!;
    expect(dawn.night).toBe(2);
    expect(names(dawn.died)).toEqual(["Emily"]);
    expect(names(dawn.poisoned)).toEqual(["Emily"]);
    expect(names(dawn.protected)).toEqual(["Elias"]);
    expect(dawn.votedOut).toEqual(["Sara (Vecin) was voted out (5 votes)"]);

    const day = sinceLastTime(nextPhase(s).state)!; // Protejat has expired, but the Doctor's pick is still known
    expect(names(day.died)).toEqual(["Emily"]);
    expect(names(day.protected)).toEqual(["Elias"]);
  });

  it("lists role changes such as a takeover", () => {
    let s = nextPhase(day1()).state;
    s = changeRole(s, "p6", "bau-bau").state;
    // Vote results also use an arrow ("… → on the block"); they aren't role changes.
    s = { ...s, log: [...s.log, { at: "", phase: "Day 1", text: "Vote on Sara: 5 of 5 needed (9 alive) → on the block" }] };
    expect(sinceLastTime(s)!.roleChanges).toEqual(["Rebeca: Omul din umbră → Bau-bau"]);
  });
});

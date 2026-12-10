import { ROLES_BY_ID } from "@/lib/data/roles";
import { aliveCount, execute, kill, nextPhase, votesNeeded, who, withLog, type ActionResult } from "./actions";
import type { GameState, Nomination, Player } from "./types";

// ---------- helpers ----------

const find = (s: GameState, id: string) => s.players.find((p) => p.id === id);
const has = (p: Player, id: string) => p.reminders.some((r) => r.id === id);
const poisoned = (p: Player) => has(p, "otravit");
/** The role whose power the player has; the Amețit "has" the Cetățean they think they are, but it doesn't work. */
const actsAs = (p: Player) => (p.roleId === "ametit" ? p.shownRoleId : p.roleId);
const spendPower = (p: Player): Player =>
  has(p, "putere-folosita") ? p : { ...p, reminders: [...p.reminders, { id: "putere-folosita", fromRoleId: actsAs(p) ?? "" }] };
const setPlayer = (s: GameState, p: Player): GameState => ({ ...s, players: s.players.map((x) => (x.id === p.id ? p : x)) });
const setNomination = (s: GameState, i: number, n: Nomination): GameState => ({
  ...s,
  nominations: s.nominations.map((x, j) => (j === i ? n : x)),
});

/** Clockwise from the player after the nominee, ending with the nominee. Dead players included (dead votes). */
export function votingOrder(s: GameState, nomineeId: string): Player[] {
  const n = s.players.length;
  const at = s.players.findIndex((p) => p.id === nomineeId);
  if (at < 0) return [];
  return Array.from({ length: n }, (_, k) => s.players[(at + 1 + k) % n]);
}

// ---------- the block ----------

export type NominationStatus = "open" | "on-the-block" | "tied" | "not-enough" | "outvoted";

export interface BlockInfo {
  /** Status of each nomination, same order as state.nominations. */
  statuses: NominationStatus[];
  /** Who would be executed if the day ended now. */
  onBlock: string | null;
  /** Highest qualifying count today (the number to beat), 0 if none. */
  highest: number;
  /** Votes the next nominee needs right now. */
  nextNeeds: number;
}

/**
 * On the block = votes ≥ ceil(alive / 2) at the time of the vote AND more than the highest count so far.
 * Tying the highest clears the block, but the tied count stays the number to beat.
 */
export function blockInfo(s: GameState): BlockInfo {
  let highest = 0;
  let block: number | null = null;
  const statuses: NominationStatus[] = s.nominations.map(() => "open");
  s.nominations.forEach((n, i) => {
    if (n.copil === "executed") return void (statuses[i] = "not-enough");
    if (!n.locked) return;
    const needed = n.needed ?? votesNeeded(s);
    if (n.votes >= needed && n.votes > highest) {
      if (block !== null) statuses[block] = "outvoted";
      highest = n.votes;
      block = i;
      statuses[i] = "on-the-block";
    } else if (n.votes >= needed && n.votes === highest) {
      if (block !== null) statuses[block] = "tied";
      block = null;
      statuses[i] = "tied";
    } else statuses[i] = "not-enough";
  });
  return {
    statuses,
    onBlock: block === null ? null : s.nominations[block].nominee,
    highest,
    nextNeeds: Math.max(votesNeeded(s), highest + 1),
  };
}

// ---------- nominations ----------

export function nominate(s: GameState, nominatorId: string, nomineeId: string): ActionResult {
  const by = find(s, nominatorId);
  const target = find(s, nomineeId);
  if (!by || !target) return { state: s, warnings: ["That player no longer exists."] };
  const w: string[] = [];
  if (s.phase.kind !== "day") w.push("Nominations happen during the day.");
  if (s.dayOver) w.push("The day is over (the Copil's power ended it).");
  if (!by.alive) w.push(`${by.name} is dead; dead players can't nominate.`);
  if (s.nominations.some((n) => n.nominator === nominatorId)) w.push(`${by.name} already nominated today.`);
  if (s.nominations.some((n) => n.nominee === nomineeId)) w.push(`${target.name} was already nominated today.`);

  const nomination: Nomination = { nominator: nominatorId, nominee: nomineeId, voters: [], votes: 0, locked: false, usedDeadVotes: [] };
  let st: GameState = withLog({ ...s, nominations: [...s.nominations, nomination] }, `${by.name} nominated ${target.name}`);

  // The Copil's power: the first time they're nominated, whoever nominates them.
  if (actsAs(target) === "copil" && !has(target, "putere-folosita")) {
    const i = st.nominations.length - 1;
    st = setPlayer(st, spendPower(target));
    const powerless = poisoned(target) || target.roleId === "ametit";
    const byRole = by.roleId ? ROLES_BY_ID[by.roleId] : undefined;
    let copil: Nomination["copil"];
    if (powerless) {
      copil = "powerless";
      st = withLog(st, `Copil (${target.name}) nominated, but their power doesn't work (${target.roleId === "ametit" ? "Amețit" : "Otrăvit"}); it's spent`);
    } else if (byRole?.type === "cetatean") {
      copil = "executed";
      const r = execute(st, nominatorId, "Copil");
      w.push(...r.warnings.filter((x) => !x.startsWith("Players are voted out during")));
      st = { ...withLog(r.state, `Copil: ${by.name} nominated the Copil and was voted out. The day ends.`), dayOver: true };
    } else if (by.roleId === "spion") {
      copil = "spion";
      st = withLog(st, `Copil (${target.name}) nominated by the Spion: the Spion may count as a Cetățean`);
    } else {
      copil = "no-effect";
      st = withLog(st, `Copil (${target.name}) nominated by ${who(by)}, not a Cetățean: nothing happens, the power is spent`);
    }
    st = setNomination(st, i, { ...st.nominations[i], copil });
  }
  return { state: st, warnings: w };
}

/** "Trigger anyway (Spion)": the Spion counts as a Cetățean, so the nominator is executed and the day ends. */
export function copilTrigger(s: GameState, index: number): ActionResult {
  const n = s.nominations[index];
  if (!n) return { state: s, warnings: [] };
  const r = execute(s, n.nominator, "Copil");
  const st = setNomination({ ...r.state, dayOver: true }, index, { ...n, copil: "executed" });
  return { state: withLog(st, "Copil: triggered on the Spion. The day ends."), warnings: r.warnings };
}

// ---------- voting ----------

/** Raise or lower a hand. A dead voter uses up their dead vote; lowering it gives it back. */
export function toggleVoter(s: GameState, index: number, playerId: string): ActionResult {
  const n = s.nominations[index];
  const p = find(s, playerId);
  if (!n || !p) return { state: s, warnings: [] };
  const w: string[] = [];
  let st = s;
  let next: Nomination;
  if (n.voters.includes(playerId)) {
    next = { ...n, voters: n.voters.filter((x) => x !== playerId), usedDeadVotes: n.usedDeadVotes.filter((x) => x !== playerId) };
    if (n.usedDeadVotes.includes(playerId)) st = setPlayer(st, { ...p, deadVoteUsed: false });
  } else {
    const order = votingOrder(s, n.nominee).map((x) => x.id);
    const voters = [...n.voters, playerId].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    next = { ...n, voters, usedDeadVotes: n.usedDeadVotes };
    if (!p.alive) {
      if (p.deadVoteUsed) w.push(`${p.name} already used their dead vote.`);
      else {
        st = setPlayer(st, { ...p, deadVoteUsed: true });
        next = { ...next, usedDeadVotes: [...n.usedDeadVotes, playerId] };
      }
    }
  }
  next = { ...next, votes: next.voters.length };
  return { state: setNomination(st, index, next), warnings: w };
}

/** Rule notes shown live in the vote counter (never blocking). */
export function voteWarnings(s: GameState, index: number): string[] {
  const n = s.nominations[index];
  if (!n) return [];
  const w: string[] = [];
  for (const id of n.voters) {
    const p = find(s, id);
    if (p?.roleId !== "sclav") continue;
    const master = s.players.find((x) => x.id !== p.id && has(x, "stapan"));
    if (!master || !n.voters.includes(master.id)) w.push("The Sclav may only vote if their Stăpân votes.");
  }
  return w;
}

/** "Lock vote": the count is final. Votes needed is taken now, with the players alive now. */
export function lockVote(s: GameState, index: number): ActionResult {
  const n = s.nominations[index];
  if (!n) return { state: s, warnings: [] };
  const locked: Nomination = { ...n, locked: true, votes: n.voters.length, needed: votesNeeded(s) };
  const st = setNomination(s, index, locked);
  const status = blockInfo(st).statuses[index];
  const label = { "on-the-block": "on the block", tied: "tied", "not-enough": "not enough", outvoted: "", open: "" }[status];
  const nominee = find(s, n.nominee)?.name ?? "?";
  return {
    state: withLog(st, `Vote on ${nominee}: ${locked.votes} of ${locked.needed} needed (${aliveCount(s)} alive) → ${label}`),
    warnings: voteWarnings(s, index),
  };
}

// ---------- Vânător ----------

export type ShotOutcome = "kills" | "mistic" | "nothing" | "powerless";

/** What the Vânător's shot does by the rules. */
export function shotOutcome(s: GameState, vanatorId: string, targetId: string): ShotOutcome {
  const v = find(s, vanatorId);
  const t = find(s, targetId);
  if (!v || !t) return "nothing";
  if (poisoned(v) || v.roleId === "ametit") return "powerless";
  if (t.roleId === "bau-bau") return "kills";
  if (t.roleId === "mistic") return "mistic";
  return "nothing";
}

/** One shot per game: "Power used" is added whatever happens. Kills only when the rules say so. */
export function vanatorShoot(s: GameState, vanatorId: string, targetId: string): ActionResult {
  const v = find(s, vanatorId);
  const t = find(s, targetId);
  if (!v || !t) return { state: s, warnings: ["That player no longer exists."] };
  const w: string[] = [];
  if (has(v, "putere-folosita")) w.push(`${v.name} already used their shot.`);
  if (!v.alive) w.push(`${v.name} is dead.`);
  if (s.phase.kind !== "day") w.push("The Vânător shoots during the day.");
  let st = setPlayer(s, spendPower(v));
  const outcome = shotOutcome(s, vanatorId, targetId);
  if (outcome === "kills") {
    const r = kill(st, targetId, "vânător");
    return { state: r.state, warnings: [...w, ...r.warnings] };
  }
  const why = {
    powerless: `nothing happens (${v.roleId === "ametit" ? "the Amețit has no power" : "the Vânător is Otrăvit"})`,
    mistic: "the Mistic may register as the Mafiot (your call)",
    nothing: "nothing happens",
    kills: "",
  }[outcome];
  st = withLog(st, `Vânător (${v.name}) shot ${t.name}: ${why}`);
  return { state: st, warnings: w };
}

// ---------- end of day ----------

/** Exactly 3 alive, the Primar among them (and not Otrăvit): with no execution, Buni win by the rules. */
export function primarWinsWithoutExecution(s: GameState): boolean {
  const alive = s.players.filter((p) => p.alive);
  return alive.length === 3 && alive.some((p) => p.roleId === "primar" && !poisoned(p));
}

/** End the day: execute `executeId` (normally whoever is on the block), or nobody, then start the night. */
export function endDay(s: GameState, executeId: string | null): ActionResult {
  const day = s.phase.kind === "day" ? s.phase.number : 0;
  let st = s;
  const w: string[] = [];
  if (executeId) {
    const voted = [...s.nominations].reverse().find((n) => n.nominee === executeId && n.locked);
    const r = execute(st, executeId, voted ? `${voted.votes} votes` : undefined);
    st = r.state;
    w.push(...r.warnings);
  } else st = withLog(st, `Day ${day} ended with no one voted out`);
  const r = nextPhase(st);
  return { state: r.state, warnings: [...w, ...r.warnings] };
}

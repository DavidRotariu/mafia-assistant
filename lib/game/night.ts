import { ROLES, ROLES_BY_ID, TYPE_SINGULAR } from "@/lib/data/roles";
import { addReminder, changeRole, kill, type ActionResult } from "./actions";
import type { Rng } from "./setup";
import type { GameState, Player, ReminderId, RoleType, StepInput } from "./types";

/** What the Narrator records on a step. */
export type NightInput = "none" | "pick1" | "pick2" | "bluffs";

export interface Suggestion {
  /** The answer by the rules, from the true game state. */
  answer: string;
  /** Other answers the rules allow (Spion/Mistic registering differently, false info). */
  alternatives: string[];
}

/** What the woken player should see, for "Show" mode: the answer by the rules (the Narrator may pick another). */
export type ShowInfo =
  | { kind: "number"; n: number }
  | { kind: "yesno"; yes: boolean }
  /** A role card, with the players pointed at (Îngrijitor / Bibliotecar / Detectiv), if any. */
  | { kind: "role"; roleId: string; playerIds: string[] }
  /** The Bau-bau's 3 bluffs. */
  | { kind: "roles"; roleIds: string[] }
  /** "You are" + role: someone became the Bau-bau. */
  | { kind: "you-are"; roleId: string };

export type KillOutcome = "kill" | "protected" | "soldat" | "primar" | "self";

export interface NightStep {
  id: string;
  roleId?: string;
  /** Who to wake. */
  playerIds: string[];
  title: string;
  instruction: string;
  input: NightInput;
  suggestion: Suggestion | null;
  /** The waking player is Otrăvit or the Amețit: the Narrator may give false info. */
  falseInfoAllowed: boolean;
  notes: string[];
  warnings: string[];
  /** Info steps: what to show the player. */
  show?: ShowInfo;
  /** Bau-bau step, once a target is picked. */
  kill?: { targetId: string; outcome: KillOutcome; bauBauPoisoned: boolean; killed: string | null };
}

// ---------- helpers ----------

const roleOf = (p: Player | undefined) => (p?.roleId ? ROLES_BY_ID[p.roleId] : undefined);
const isEvil = (p: Player) => roleOf(p)?.team === "evil";
const has = (p: Player, id: ReminderId) => p.reminders.some((r) => r.id === id);
export const isPoisoned = (p: Player) => has(p, "otravit");
/** The role the player wakes as. The Amețit wakes as the Cetățean they think they are. */
const actsAs = (p: Player) => (p.roleId === "ametit" ? p.shownRoleId : p.roleId) ?? null;
/** Real role name; the Amețit shows as "Amețit". */
const realRole = (p: Player) => roleOf(p)?.name ?? "no role";
const fingers = (n: number) => `Show ${n} finger${n === 1 ? "" : "s"}`;

const inputsOf = (s: GameState): Record<string, StepInput> =>
  s.phase.kind === "night" && s.night?.number === s.phase.number ? s.night.inputs : {};

/** Deterministic random from a string key, so suggestions stay put between renders until "Re-roll". */
function seeded(key: string): Rng {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T>(items: T[], rng: Rng) => items[Math.floor(rng() * items.length)];

/** Players who were alive at dusk and are dead now. */
export function diedTonight(s: GameState): Player[] {
  const start = s.night?.startAlive;
  return s.players.filter((p) => !p.alive && (start ? start.includes(p.id) : false));
}

// ---------- rule computations (exported for tests) ----------

/** Adjacent evil pairs around the whole circle (alive or dead), wrapping last seat → first. */
export function chefCount(players: Player[], evil: (p: Player) => boolean = isEvil): number {
  const n = players.length;
  let c = 0;
  for (let i = 0; i < n; i++) if (evil(players[i]) && evil(players[(i + 1) % n])) c++;
  return c;
}

/** Nearest alive player on each side, skipping the dead. */
export function aliveNeighbours(players: Player[], seat: number): Player[] {
  const n = players.length;
  const out: Player[] = [];
  for (const dir of [-1, 1])
    for (let k = 1; k < n; k++) {
      const p = players[(((seat + dir * k) % n) + n) % n];
      if (p.alive) {
        if (!out.includes(p)) out.push(p);
        break;
      }
    }
  return out;
}

/** Alternative counts when a Spion registers as good or a Mistic as evil. */
function misregisterVariants(players: Player[], count: (evil: (p: Player) => boolean) => number) {
  const truth = count(isEvil);
  const spions = players.filter((p) => p.roleId === "spion");
  const mistics = players.filter((p) => p.roleId === "mistic");
  const out: string[] = [];
  const add = (label: string, evil: (p: Player) => boolean) => {
    const v = count(evil);
    if (v !== truth && !out.some((o) => o.endsWith(`→ ${v}`))) out.push(`${label} → ${v}`);
  };
  for (const sp of spions) add(`If the Spion (${sp.name}) registers as good`, (p) => p.id !== sp.id && isEvil(p));
  for (const m of mistics) add(`If the Mistic (${m.name}) registers as evil`, (p) => p.id === m.id || isEvil(p));
  if (spions.length && mistics.length)
    add("If both do", (p) => (p.roleId === "mistic" ? true : p.roleId === "spion" ? false : isEvil(p)));
  return { truth, alternatives: out };
}

/** How the Bau-bau's attack resolves by the rules. */
export function killOutcome(s: GameState, bauBauId: string, targetId: string): { outcome: KillOutcome; bauBauPoisoned: boolean } {
  const bau = s.players.find((p) => p.id === bauBauId);
  const t = s.players.find((p) => p.id === targetId)!;
  const bauBauPoisoned = !!bau && isPoisoned(bau);
  if (targetId === bauBauId) return { outcome: "self", bauBauPoisoned };
  // Protejat only works if the Doctor isn't poisoned.
  const doctorOk = s.players.some((p) => p.roleId === "doctor" && !isPoisoned(p));
  if (has(t, "protejat") && doctorOk) return { outcome: "protected", bauBauPoisoned };
  if (t.roleId === "soldat" && !isPoisoned(t)) return { outcome: "soldat", bauBauPoisoned };
  if (t.roleId === "primar" && !isPoisoned(t)) return { outcome: "primar", bauBauPoisoned };
  return { outcome: "kill", bauBauPoisoned };
}

/** Good roles not in play (nor the Amețit's fake role), for the Bau-bau's bluffs. */
export function bluffPool(s: GameState): string[] {
  const used = new Set(s.players.flatMap((p) => [p.roleId, p.shownRoleId]));
  return ROLES.filter((r) => r.team === "good" && !used.has(r.id)).map((r) => r.id);
}

export function randomBluffs(s: GameState, rng: Rng = Math.random): string[] {
  const pool = [...bluffPool(s)];
  const out: string[] = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

// ---------- step builders ----------

type Ctx = { s: GameState; p: Player; id: string; input: StepInput; false: boolean };

function base(c: Ctx, roleId: string, instruction: string, input: NightInput = "none"): NightStep {
  const role = ROLES_BY_ID[roleId];
  const notes: string[] = [];
  if (c.p.roleId === "ametit") notes.push(`${c.p.name} is the Amețit and only thinks they are the ${role.name}.`);
  if (isPoisoned(c.p)) notes.push(`${c.p.name} is Otrăvit tonight.`);
  return {
    id: c.id,
    roleId,
    playerIds: [c.p.id],
    title: role.name,
    instruction,
    input,
    suggestion: null,
    falseInfoAllowed: c.false,
    notes,
    warnings: [],
  };
}

/** Îngrijitor / Bibliotecar / Detectiv: show a role of `type` and point at its holder + one other player. */
function pointInfo(c: Ctx, roleId: string, type: RoleType): NightStep {
  const step = base(c, roleId, "Show a role card and point at two players.");
  const others = c.s.players.filter((x) => x.id !== c.p.id);
  const holders = others.filter((x) => roleOf(x)?.type === type);
  const rng = seeded(`${c.id}:${c.s.night?.number ?? 0}:${c.input.reroll ?? 0}`);
  const alternatives: string[] = [];
  const misreg = type === "impostor" ? others.filter((x) => x.roleId === "mistic") : others.filter((x) => x.roleId === "spion");
  for (const m of misreg)
    alternatives.push(
      type === "impostor"
        ? `The Mistic (${m.name}) may be shown as any Impostor: point at ${m.name} and another player.`
        : `The Spion (${m.name}) may be shown as any ${TYPE_SINGULAR[type]}: point at ${m.name} and another player.`,
    );
  if (!holders.length) {
    if (type === "strain") step.show = { kind: "number", n: 0 };
    step.suggestion = {
      answer:
        type === "strain"
          ? "Show 0: there are no Străini in play."
          : `No ${TYPE_SINGULAR[type]} in play: show any ${TYPE_SINGULAR[type]} card and two players.`,
      alternatives,
    };
    return step;
  }
  const h = pick(holders, rng);
  const other = pick(
    others.filter((x) => x.id !== h.id),
    rng,
  );
  const [a, b] = rng() < 0.5 ? [h, other] : [other, h];
  step.suggestion = { answer: `Show the ${roleOf(h)!.name} card. Point at ${a.name} and ${b.name}.`, alternatives };
  step.show = { kind: "role", roleId: h.roleId!, playerIds: [a.id, b.id] };
  step.notes.push(`${h.name} is the ${roleOf(h)!.name}; ${other.name} is a random other player. Re-roll for another pick.`);
  return step;
}

/** Role card the Martor / Gropar is shown for `t`, with Spion/Mistic alternatives. */
function revealRole(t: Player): Suggestion {
  const alternatives: string[] = [];
  if (t.roleId === "spion") alternatives.push(`The Spion may be shown as any good role (Cetățean or Străin).`);
  if (t.roleId === "mistic") alternatives.push(`The Mistic may be shown as an evil role (Impostor or Bau-bau).`);
  return { answer: `Show the ${realRole(t)} card.`, alternatives };
}

function roleStep(c: Ctx, roleId: string): NightStep {
  const { s, p, input } = c;
  const targets = (input.targets ?? []).map((id) => s.players.find((x) => x.id === id)).filter(Boolean) as Player[];

  switch (roleId) {
    case "otravitor": {
      const step = base(c, roleId, "Let them point at a player to poison.", "pick1");
      if (targets[0])
        step.suggestion = { answer: `${targets[0].name} is Otrăvit tonight and tomorrow.`, alternatives: [] };
      return step;
    }
    case "doctor": {
      const step = base(c, roleId, "Let them point at a player to protect (not themself).", "pick1");
      if (isPoisoned(p)) step.notes.push("The Doctor is Otrăvit: the protection won't work tonight.");
      if (p.roleId === "ametit") step.notes.push("No marker is added: the Amețit has no power.");
      if (targets[0]) {
        step.suggestion = { answer: `${targets[0].name} is Protejat tonight.`, alternatives: [] };
        if (targets[0].id === p.id) step.warnings.push("The Doctor can't protect themself (by the rules).");
      }
      return step;
    }
    case "spion":
      return base(c, roleId, "Show them the Grimoire.");
    case "bau-bau":
      return bauBauStep(c);
    case "martor": {
      const step = base(c, roleId, "Wake them although they died. Let them point at a player; show that player's role.", "pick1");
      if (targets[0]) {
        step.suggestion = revealRole(targets[0]);
        if (targets[0].roleId) step.show = { kind: "role", roleId: targets[0].roleId, playerIds: [] };
      }
      return step;
    }
    case "gropar": {
      const step = base(c, roleId, "Show them the role of the player voted out today.");
      const t = s.players.find((x) => x.id === s.executedToday);
      if (t) {
        step.suggestion = revealRole(t);
        if (t.roleId) step.show = { kind: "role", roleId: t.roleId, playerIds: [] };
        step.notes.push(`${t.name} was voted out today.`);
      }
      return step;
    }
    case "ingrijitor":
      return pointInfo(c, roleId, "cetatean");
    case "bibliotecar":
      return pointInfo(c, roleId, "strain");
    case "detectiv":
      return pointInfo(c, roleId, "impostor");
    case "chef": {
      const step = base(c, roleId, "Show the number of evil pairs sitting next to each other.");
      const { truth, alternatives } = misregisterVariants(s.players, (evil) => chefCount(s.players, evil));
      step.instruction = fingers(truth);
      step.suggestion = { answer: fingers(truth), alternatives };
      step.show = { kind: "number", n: truth };
      return step;
    }
    case "vecin": {
      const step = base(c, roleId, "Show how many of their 2 living neighbours are evil.");
      const nb = aliveNeighbours(s.players, p.seat);
      const { truth, alternatives } = misregisterVariants(nb, (evil) => nb.filter(evil).length);
      step.instruction = fingers(truth);
      step.suggestion = { answer: fingers(truth), alternatives };
      step.show = { kind: "number", n: truth };
      step.notes.push(`Living neighbours: ${nb.map((x) => `${x.name} (${realRole(x)})`).join(" and ")}.`);
      return step;
    }
    case "profet": {
      const step = base(c, roleId, "Let them point at 2 players. Nod yes or shake your head.", "pick2");
      if (targets.length === 2) {
        const yes = targets.some((t) => t.roleId === "bau-bau" || has(t, "fals-mafiot"));
        const why = targets.filter((t) => t.roleId === "bau-bau" || has(t, "fals-mafiot"));
        step.instruction = yes ? "Nod: yes" : "Shake your head: no";
        step.suggestion = { answer: yes ? "Yes" : "No", alternatives: [] };
        step.show = { kind: "yesno", yes };
        for (const t of why)
          step.notes.push(t.roleId === "bau-bau" ? `${t.name} is the Bau-bau.` : `${t.name} is the Fals Mafiot.`);
        const m = targets.find((t) => t.roleId === "mistic");
        if (m && !yes) step.suggestion.alternatives.push(`The Mistic (${m.name}) is one of them: "yes" is allowed.`);
      }
      return step;
    }
    case "sclav": {
      const step = base(c, roleId, "Let them point at their Stăpân (not themself).", "pick1");
      if (targets[0]) {
        step.suggestion = { answer: `${targets[0].name} is their Stăpân tomorrow.`, alternatives: [] };
        if (targets[0].id === p.id) step.warnings.push("The Sclav can't choose themself (by the rules).");
      }
      return step;
    }
    default:
      return base(c, roleId, "Wake them.");
  }
}

function bauBauStep(c: Ctx): NightStep {
  const { s, p, input } = c;
  const step = base(c, "bau-bau", "Let them point at a player to kill.", "pick1");
  const targetId = input.targets?.[0];
  if (isPoisoned(p)) step.warnings.push("The Bau-bau is Otrăvit: by the rules their kill has no effect. You decide.");
  if (!targetId) return step;
  const t = s.players.find((x) => x.id === targetId);
  if (!t) return step;
  const { outcome, bauBauPoisoned } = killOutcome(s, p.id, targetId);
  step.kill = { targetId, outcome, bauBauPoisoned, killed: input.killed ?? null };
  const answer = bauBauPoisoned
    ? "No one dies tonight (the Bau-bau is Otrăvit)."
    : {
        kill: `${t.name} dies.`,
        protected: `No one dies tonight (${t.name} is Protejat).`,
        soldat: `No one dies tonight (${t.name} is the Soldat).`,
        primar: `The Primar was attacked. You may kill another player instead.`,
        self: "The Bau-bau kills themself and dies. Pick an Impostor to become the new Bau-bau.",
      }[outcome];
  step.suggestion = { answer, alternatives: [] };
  return step;
}

// ---------- the night ----------

export function buildNightSteps(s: GameState): NightStep[] {
  if (s.phase.kind !== "night") return [];
  const night = s.phase.number;
  const first = night === 1;
  const inputs = inputsOf(s);
  const steps: { order: number; seat: number; step: NightStep }[] = [];
  const bau = s.players.find((p) => p.roleId === "bau-bau" && p.alive) ?? s.players.find((p) => p.roleId === "bau-bau");

  // First night info steps (7+ players only).
  if (first && s.players.length >= 7 && bau) {
    const impostori = s.players.filter((p) => roleOf(p)?.type === "impostor" && p.alive);
    if (impostori.length)
      steps.push({
        order: -2,
        seat: 0,
        step: {
          id: "info-impostori",
          playerIds: impostori.map((p) => p.id),
          title: "Impostori",
          instruction: `Wake the Impostori. Point at the Mafiot: ${bau.name}.`,
          input: "none",
          suggestion: null,
          falseInfoAllowed: false,
          notes: [`Impostori: ${impostori.map((p) => `${p.name} (${realRole(p)})`).join(", ")}.`],
          warnings: [],
        },
      });
    const reroll = inputs["info-mafia"]?.reroll ?? 0;
    const bluffs = s.bluffs ?? randomBluffs(s, seeded(`bluffs:${s.players.map((p) => p.id).join()}:${reroll}`));
    steps.push({
      order: -1,
      seat: 0,
      step: {
        id: "info-mafia",
        roleId: "bau-bau",
        playerIds: [bau.id],
        title: "Mafia",
        instruction: impostori.length
          ? `Point at the Impostori: ${impostori.map((p) => p.name).join(", ")}. Then show the 3 bluffs.`
          : "Show the 3 bluffs (there are no Impostori).",
        input: "bluffs",
        suggestion: { answer: bluffs.map((id) => ROLES_BY_ID[id]?.name ?? id).join(", "), alternatives: [] },
        show: { kind: "roles", roleIds: bluffs },
        falseInfoAllowed: false,
        notes: s.bluffs ? [] : ["Suggested at random. Tap roles to change them, or re-roll."],
        warnings: bluffs.length < 3 ? ["Fewer than 3 good roles are out of play."] : [],
      },
    });
  }

  // Who wakes as what: current roles, plus steps already passed or recorded tonight (so they stay put even if
  // that player has since died or changed role, and the step numbering doesn't shift under the Narrator).
  const candidates = new Map<string, { p: Player; rid: string }>();
  for (const p of s.players) {
    const rid = actsAs(p);
    if (rid) candidates.set(`${rid}:${p.id}`, { p, rid });
  }
  for (const key of Object.keys(inputs)) {
    const [rid, pid] = key.split(":");
    const p = s.players.find((x) => x.id === pid);
    if (p && ROLES_BY_ID[rid] && !candidates.has(key)) candidates.set(key, { p, rid });
  }

  for (const { p, rid } of candidates.values()) {
    const role = ROLES_BY_ID[rid];
    if (!role) continue;
    const order = first ? role.firstNight : role.otherNights;
    if (order === undefined || rid === "omul-din-umbra") continue; // Omul din umbră wakes via the new-Mafiot step.
    const id = `${rid}:${p.id}`;
    const input = inputs[id] ?? {};
    if (rid === "martor") {
      if (!diedTonight(s).includes(p)) continue;
    } else if (!p.alive && !inputs[id]) continue; // dead players don't wake, unless they already acted tonight
    if (rid === "gropar" && !s.executedToday) continue;
    // Someone who became the Bau-bau during this night doesn't kill again tonight.
    if (rid === "bau-bau" && s.newMafiot?.playerId === p.id && s.newMafiot.night === night && s.newMafiot.duringNight)
      continue;
    const step = roleStep({ s, p, id, input, false: isPoisoned(p) || p.roleId === "ametit" }, rid);
    steps.push({ order, seat: p.seat, step });
  }

  const nm = s.newMafiot;
  const np = nm && nm.night === night ? s.players.find((p) => p.id === nm.playerId && p.alive) : undefined;
  if (nm && np)
    steps.push({
      order: nm.duringNight ? 5.5 : 4,
      seat: np.seat,
      step: {
        id: `new-mafiot:${np.id}`,
        roleId: "bau-bau",
        playerIds: [np.id],
        title: "New Bau-bau",
        instruction: `Wake ${np.name}. Show "You are" and the Bau-bau card.`,
        input: "none",
        suggestion: null,
        falseInfoAllowed: false,
        show: { kind: "you-are", roleId: "bau-bau" },
        notes: nm.duringNight ? ["They don't kill again tonight."] : ["They kill at the Bau-bau step tonight."],
        warnings: [],
      },
    });

  return steps.sort((a, b) => a.order - b.order || a.seat - b.seat).map((x) => x.step);
}

// ---------- recording what happened ----------

const findStep = (s: GameState, stepId: string) => buildNightSteps(s).find((x) => x.id === stepId);

function withInput(s: GameState, stepId: string, patch: Partial<StepInput>): GameState {
  const night = s.night && s.phase.kind === "night" && s.night.number === s.phase.number
    ? s.night
    : { number: s.phase.kind === "night" ? s.phase.number : 0, startAlive: s.players.filter((p) => p.alive).map((p) => p.id), inputs: {} };
  return { ...s, night: { ...night, inputs: { ...night.inputs, [stepId]: { ...night.inputs[stepId], ...patch } } } };
}

/** Remove marker `id` from everyone, then give it to `targetId` (Otrăvit / Protejat / Stăpân are one per night). */
function replaceMarker(s: GameState, id: ReminderId, fromRoleId: string, targetId: string, text: string): ActionResult {
  const cleared = { ...s, players: s.players.map((p) => (has(p, id) ? { ...p, reminders: p.reminders.filter((r) => r.id !== id) } : p)) };
  const r = addReminder(cleared, targetId, id, fromRoleId);
  // Replace addReminder's generic log line with what happened ("Ioana (Otrăvitor) poisoned Vlad").
  return { ...r, state: { ...r.state, log: [...r.state.log.slice(0, -1), { ...r.state.log.at(-1)!, text }] } };
}

/** Undo the kill this step made earlier (on a re-pick). */
function revertKill(s: GameState, stepId: string): GameState {
  const k = inputsOf(s)[stepId]?.killed;
  if (!k) return s;
  return {
    ...withInput(s, stepId, { killed: null }),
    players: s.players.map((p) =>
      p.id === k ? { ...p, alive: true, reminders: p.reminders.filter((r) => r.id !== "mort-azi") } : p,
    ),
  };
}

function applyKill(s: GameState, stepId: string, victimId: string): ActionResult {
  const r = kill(s, victimId, "night");
  const players = r.state.players.map((p) =>
    p.id === victimId && !has(p, "mort-azi") ? { ...p, reminders: [...p.reminders, { id: "mort-azi" as const, fromRoleId: "bau-bau" }] } : p,
  );
  return { state: withInput({ ...r.state, players }, stepId, { killed: victimId }), warnings: r.warnings };
}

/** The waking player pointed at `targetIds`. Records it and applies the step's effect. */
export function nightPick(s: GameState, stepId: string, targetIds: string[]): ActionResult {
  const step = findStep(s, stepId);
  if (!step) return { state: s, warnings: ["This step isn't part of tonight any more."] };
  const actor = s.players.find((p) => p.id === step.playerIds[0])!;
  const names = targetIds.map((id) => s.players.find((p) => p.id === id)?.name ?? "?");
  let st = withInput(s, stepId, { targets: targetIds });
  const warnings: string[] = [];
  const t = targetIds[0];
  const powerless = actor.roleId === "ametit";

  switch (step.roleId) {
    case "otravitor":
      return replaceMarker(st, "otravit", "otravitor", t, `${actor.name} (${step.title}) poisoned ${names[0]}`);
    case "doctor":
    case "sclav": {
      if (t === actor.id) warnings.push(`${actor.name} chose themself, which the rules don't allow.`);
      if (powerless) break;
      const r =
        step.roleId === "doctor"
          ? replaceMarker(st, "protejat", "doctor", t, `${actor.name} (Doctor) protected ${names[0]}`)
          : replaceMarker(st, "stapan", "sclav", t, `${actor.name} (Sclav) chose ${names[0]} as Stăpân`);
      return { state: r.state, warnings: [...warnings, ...r.warnings] };
    }
    case "bau-bau": {
      if (stepId.startsWith("info-")) break;
      st = revertKill(st, stepId);
      const { outcome, bauBauPoisoned } = killOutcome(st, actor.id, t);
      if (!bauBauPoisoned && (outcome === "kill" || outcome === "self")) {
        const r = applyKill(st, stepId, t);
        return { state: r.state, warnings: [...warnings, ...r.warnings] };
      }
      break;
    }
  }
  return {
    state: { ...st, log: [...st.log, logEntry(st, `${actor.name} (${step.title}) pointed at ${names.join(" and ")}`)] },
    warnings,
  };
}

/** The Narrator overrides the Bau-bau step's result: kill `victimId` instead, or no one (null). */
export function nightKill(s: GameState, stepId: string, victimId: string | null): ActionResult {
  const st = revertKill(s, stepId);
  if (victimId) return applyKill(st, stepId, victimId);
  return { state: { ...st, log: [...st.log, logEntry(st, "No one dies tonight")] }, warnings: [] };
}

/** After the Bau-bau kills themself: `playerId` becomes the new Bau-bau (woken right after). */
export const nightSuccessor = (s: GameState, playerId: string): ActionResult => changeRole(s, playerId, "bau-bau");

export const nightReroll = (s: GameState, stepId: string): ActionResult => ({
  state: withInput(s, stepId, { reroll: (inputsOf(s)[stepId]?.reroll ?? 0) + 1 }),
  warnings: [],
});

export const setBluffs = (s: GameState, bluffs: string[]): GameState => ({ ...s, bluffs });

/** Move to another step. The step being left is marked as visited, so it stays in the list for the rest of the night. */
export function setNightStep(s: GameState, step: number): GameState {
  if (s.phase.kind !== "night") return s;
  const current = buildNightSteps(s)[s.phase.step];
  const marked = current ? withInput(s, current.id, {}) : s;
  return { ...marked, phase: { ...s.phase, step: Math.max(0, step) } };
}

function logEntry(s: GameState, text: string) {
  return { at: new Date().toISOString(), phase: s.phase.kind === "night" ? `Night ${s.phase.number}` : "Night", text };
}

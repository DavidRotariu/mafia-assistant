import { REMINDER_LABELS, ROLES, ROLES_BY_ID } from "@/lib/data/roles";
import type { GameState, Phase, Player, ReminderId } from "./types";

/** Every action returns the new state plus rule warnings. Warnings never block (see Decisions in CLAUDE.md). */
export interface ActionResult {
  state: GameState;
  warnings: string[];
}

export type KillCause = "night" | "vânător" | "other";

export const phaseLabel = (p: Phase) =>
  p.kind === "setup" ? "Setup" : `${p.kind === "night" ? "Night" : "Day"} ${p.number}`;

export function nextPhaseOf(p: Phase): Phase {
  if (p.kind === "night") return { kind: "day", number: p.number };
  return { kind: "night", number: p.kind === "day" ? p.number + 1 : 1, step: 0 };
}

/** A fresh night record: remembers who was alive at dusk. */
export const beginNight = (s: GameState, number: number): GameState["night"] => ({
  number,
  startAlive: s.players.filter((p) => p.alive).map((p) => p.id),
  inputs: {},
});

export const aliveCount = (s: GameState) => s.players.filter((p) => p.alive).length;
export const votesNeeded = (s: GameState) => Math.ceil(aliveCount(s) / 2);

const roleName = (p: Player) => (p.roleId ? ROLES_BY_ID[p.roleId]?.name : undefined);
/** "Rebeca (Doctor)", or just the name if no role. */
export const who = (p: Player) => (roleName(p) ? `${p.name} (${roleName(p)})` : p.name);

export function withLog(s: GameState, text: string): GameState {
  return { ...s, log: [...s.log, { at: new Date().toISOString(), phase: phaseLabel(s.phase), text }] };
}

/** Find the player, apply the change, log it. Unknown id → unchanged state with a warning. */
function onPlayer(
  s: GameState,
  playerId: string,
  run: (p: Player) => { player: Player; text: string; warnings?: string[]; extra?: Partial<GameState> },
): ActionResult {
  const p = s.players.find((x) => x.id === playerId);
  if (!p) return { state: s, warnings: ["That player no longer exists."] };
  const r = run(p);
  const players = s.players.map((x) => (x.id === playerId ? r.player : x));
  return { state: withLog({ ...s, ...r.extra, players }, r.text), warnings: r.warnings ?? [] };
}

const hasReminder = (p: Player, id: ReminderId) => p.reminders.some((r) => r.id === id);

export function kill(s: GameState, playerId: string, cause: KillCause): ActionResult {
  return onPlayer(s, playerId, (p) => {
    const w: string[] = [];
    if (!p.alive) w.push(`${p.name} is already dead.`);
    if (cause === "night" && p.roleId === "soldat") w.push("The Soldat can't be killed by the Mafiot at night (by the rules).");
    if (cause === "night" && hasReminder(p, "protejat")) w.push(`${p.name} is Protejat tonight (by the rules they don't die).`);
    if (cause === "vânător" && ROLES_BY_ID[p.roleId ?? ""]?.type !== "mafia")
      w.push(`${p.name} isn't the Mafiot: by the rules the Vânător's shot does nothing.`);
    const how = { night: "was killed", vânător: "was shot by the Vânător", other: "died" }[cause];
    return { player: { ...p, alive: false }, text: `${who(p)} ${how}`, warnings: w };
  });
}

/** `detail` goes in brackets in the log, e.g. "5 votes" or "Copil". */
export function execute(s: GameState, playerId: string, detail?: string): ActionResult {
  return onPlayer(s, playerId, (p) => {
    const w: string[] = [];
    if (s.phase.kind !== "day") w.push("Players are voted out during the day.");
    if (!p.alive) w.push(`${p.name} is already dead.`);
    if (s.executedToday) {
      const prev = s.players.find((x) => x.id === s.executedToday);
      w.push(`${prev?.name ?? "Someone"} was already voted out today.`);
    }
    if (p.roleId === "martir") w.push("Martir voted out: Răii win (by the rules).");
    return { player: { ...p, alive: false }, text: `${who(p)} was voted out${detail ? ` (${detail})` : ""}`, warnings: w, extra: { executedToday: p.id } };
  });
}

export function revive(s: GameState, playerId: string): ActionResult {
  return onPlayer(s, playerId, (p) => ({
    player: { ...p, alive: true, deadVoteUsed: false },
    text: `${who(p)} was revived`,
    warnings: p.alive ? [`${p.name} is already alive.`] : [],
  }));
}

export function setDeadVoteUsed(s: GameState, playerId: string, used: boolean): ActionResult {
  return onPlayer(s, playerId, (p) => {
    const w: string[] = [];
    if (p.alive) w.push(`${p.name} is alive; the dead vote is for dead players.`);
    if (used && p.deadVoteUsed) w.push(`${p.name} already used their dead vote.`);
    return {
      player: { ...p, deadVoteUsed: used },
      text: used ? `${p.name} used their dead vote` : `${p.name} has their dead vote back`,
      warnings: w,
    };
  });
}

export function addReminder(s: GameState, playerId: string, reminderId: ReminderId, fromRoleId: string): ActionResult {
  return onPlayer(s, playerId, (p) => ({
    player: { ...p, reminders: [...p.reminders, { id: reminderId, fromRoleId }] },
    text: `${p.name}: ${REMINDER_LABELS[reminderId]} added`,
    warnings: hasReminder(p, reminderId) ? [`${p.name} already has ${REMINDER_LABELS[reminderId]}.`] : [],
  }));
}

export function removeReminder(s: GameState, playerId: string, index: number): ActionResult {
  return onPlayer(s, playerId, (p) => {
    const r = p.reminders[index];
    return {
      player: { ...p, reminders: p.reminders.filter((_, i) => i !== index) },
      text: r ? `${p.name}: ${REMINDER_LABELS[r.id]} removed` : `${p.name}: marker removed`,
    };
  });
}

/** E.g. Omul din umbră becomes Bau-bau, or an Impostor takes over after Bau-bau kills themself. */
export function changeRole(s: GameState, playerId: string, newRoleId: string): ActionResult {
  // Becoming the Bau-bau: the night script wakes them to tell them (tonight, or next night if it's day).
  const night = s.phase.kind === "night" ? s.phase.number : s.phase.kind === "day" ? s.phase.number + 1 : 1;
  const newMafiot =
    ROLES_BY_ID[newRoleId]?.type === "mafia" && s.players.find((p) => p.id === playerId)?.roleId !== newRoleId
      ? { newMafiot: { playerId, night, duringNight: s.phase.kind === "night" } }
      : {};
  return onPlayer(s, playerId, (p) => ({
    player: { ...p, roleId: newRoleId, shownRoleId: newRoleId === "ametit" ? p.shownRoleId : undefined },
    text: `${p.name}: ${roleName(p) ?? "no role"} → ${ROLES_BY_ID[newRoleId]?.name ?? newRoleId}`,
    warnings: p.roleId === newRoleId ? [`${p.name} already has that role.`] : [],
    extra: newMafiot,
  }));
}

// ---------- phases & marker expiry ----------

/**
 * When markers expire on their own. "dawn" = night → day, "dusk" = day → night. Others stay until removed by hand.
 * Protejat lasts one night. Otrăvit lasts the night and the following day. Stăpân is chosen again each night.
 * Executed today is kept through the night (the Gropar needs it). Killed tonight is kept through the day.
 */
export const REMINDER_EXPIRY: Partial<Record<ReminderId, "dawn" | "dusk">> = {
  protejat: "dawn",
  "executat-azi": "dawn",
  otravit: "dusk",
  stapan: "dusk",
  "mort-azi": "dusk",
};

export interface Expiring {
  player: Player;
  reminderId: ReminderId;
}

/** Markers that the next phase change will remove. */
export function expiringOnNextPhase(s: GameState): Expiring[] {
  const at = s.phase.kind === "night" ? "dawn" : "dusk";
  return s.players.flatMap((player) =>
    player.reminders.filter((r) => REMINDER_EXPIRY[r.id] === at).map((r) => ({ player, reminderId: r.id })),
  );
}

export function nextPhase(s: GameState): ActionResult {
  const next = nextPhaseOf(s.phase);
  const expiring = expiringOnNextPhase(s);
  const at = s.phase.kind === "night" ? "dawn" : "dusk";
  const players = s.players.map((p) =>
    p.reminders.some((r) => REMINDER_EXPIRY[r.id] === at)
      ? { ...p, reminders: p.reminders.filter((r) => REMINDER_EXPIRY[r.id] !== at) }
      : p,
  );
  const reset =
    next.kind === "day"
      ? { executedToday: null, nominations: [], dayOver: false }
      : next.kind === "night"
        ? { night: beginNight(s, next.number) }
        : {};
  const removed = expiring.length
    ? ` (removed: ${expiring.map((e) => `${REMINDER_LABELS[e.reminderId]} on ${e.player.name}`).join(", ")})`
    : "";
  return {
    state: withLog({ ...s, ...reset, players, phase: next }, `${phaseLabel(next)} started${removed}`),
    warnings: s.phase.kind === "setup" ? ["Setup wasn't finished."] : [],
  };
}

/** Markers relevant to the roles in play (first), then all the others. fromRoleId = the role that places it. */
export function markerOptions(s: GameState): { suggested: Reminder[]; others: Reminder[] } {
  const inPlay = new Set(s.players.flatMap((p) => (p.roleId ? [p.roleId] : [])));
  const all: Reminder[] = (Object.keys(REMINDER_LABELS) as ReminderId[]).map((id) => ({
    id,
    fromRoleId: ROLES.find((r) => inPlay.has(r.id) && r.reminders.includes(id))?.id ??
      ROLES.find((r) => r.reminders.includes(id))?.id ??
      "narrator",
  }));
  const suggested = all.filter((m) => inPlay.has(m.fromRoleId));
  return { suggested, others: all.filter((m) => !suggested.includes(m)) };
}
type Reminder = Player["reminders"][number];

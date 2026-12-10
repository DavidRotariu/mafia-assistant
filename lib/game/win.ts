import { ROLES_BY_ID } from "@/lib/data/roles";
import { changeRole, withLog, type ActionResult } from "./actions";
import type { GameState, Player, Team } from "./types";

export interface WinResult {
  winner: Team;
  reason: string;
}

/** What one state change did, as far as win checks care. */
export interface WinEvent {
  /** Players who died in this change. */
  deaths: string[];
  /** The player executed in this change (a death that set executedToday). */
  executed: string | null;
  /** Players alive just before this change. */
  aliveBefore: number;
  /** Players who were Otrăvit just before (dusk removes Otrăvit in the same change that ends the day). */
  poisoned: string[];
  /** This change ended a day (day → night). */
  dayEnded: boolean;
}

const has = (p: Player, id: string) => p.reminders.some((r) => r.id === id);
const isBauBau = (p: Player) => p.roleId === "bau-bau";

export function eventBetween(before: GameState, after: GameState): WinEvent | null {
  const deaths = after.players.filter((p) => !p.alive && before.players.find((b) => b.id === p.id)?.alive).map((p) => p.id);
  const dayEnded = before.phase.kind === "day" && after.phase.kind === "night";
  if (!deaths.length && !dayEnded) return null;
  return {
    deaths,
    executed: after.executedToday && after.executedToday !== before.executedToday && deaths.includes(after.executedToday)
      ? after.executedToday
      : null,
    aliveBefore: before.players.filter((p) => p.alive).length,
    poisoned: before.players.filter((p) => has(p, "otravit")).map((p) => p.id),
    dayEnded,
  };
}

/** The Omul din umbră who takes over right now, if the Bau-bau just died with ≥ 5 alive just before. */
export function takeoverCandidate(s: GameState, e: WinEvent): string | null {
  const bauDied = e.deaths.some((id) => s.players.find((p) => p.id === id)?.roleId === "bau-bau");
  if (!bauDied || s.players.some((p) => isBauBau(p) && p.alive)) return null;
  const omul = s.players.find((p) => p.roleId === "omul-din-umbra" && p.alive && !e.poisoned.includes(p.id));
  return omul && e.aliveBefore >= 5 ? omul.id : null;
}

/** Who wins now, by the rules, or null. `e` is the change being checked; without it, only state-based checks run. */
export function checkWin(s: GameState, e?: WinEvent | null): WinResult | null {
  const alive = s.players.filter((p) => p.alive);
  const poisoned = (p: Player) => (e ? e.poisoned.includes(p.id) : has(p, "otravit"));

  // Martir executed by vote (real role, not Otrăvit) → Răii.
  const executed = e?.executed ? s.players.find((p) => p.id === e.executed) : undefined;
  if (executed?.roleId === "martir" && !poisoned(executed))
    return { winner: "evil", reason: `The Martir (${executed.name}) was voted out.` };

  // Bau-bau dead and nobody takes over → Buni.
  if (!s.players.some((p) => isBauBau(p) && p.alive) && s.players.some(isBauBau)) {
    if (s.pendingTakeover) return null;
    if (e && takeoverCandidate(s, e)) return null;
    // The Bau-bau killed themself at night: an Impostor takes over in the night script.
    const self = s.players.find((p) => isBauBau(p) && s.night?.inputs[`bau-bau:${p.id}`]?.targets?.[0] === p.id);
    const impostorAlive = alive.some((p) => ROLES_BY_ID[p.roleId ?? ""]?.type === "impostor");
    if (self && s.phase.kind === "night" && impostorAlive) return null;
    return { winner: "good", reason: "The Bau-bau is dead." };
  }

  // Only 2 alive → Răii (checked after any death, day or night).
  if (alive.length <= 2 && (!e || e.deaths.length > 0))
    return { winner: "evil", reason: `Only ${alive.length} players are alive.` };

  // Day ended without an execution, 3 alive incl. the real Primar (not Otrăvit) → Buni.
  if (e?.dayEnded && !s.executedToday && alive.length === 3) {
    const primar = alive.find((p) => p.roleId === "primar");
    if (primar && !poisoned(primar))
      return { winner: "good", reason: `Primar (${primar.name}): 3 players alive and no one voted out.` };
  }
  return null;
}

/**
 * Runs after every state change (from the store): flags an Omul din umbră takeover or a win for the Narrator to
 * confirm. Never ends the game itself.
 */
export function reviewAfter(before: GameState, after: GameState): GameState {
  if (after.winner) return after;
  let s = after;
  // A pending takeover is done (or moot) once its player is no longer an alive Omul din umbră.
  const omul = s.pendingTakeover ? s.players.find((p) => p.id === s.pendingTakeover) : undefined;
  if (s.pendingTakeover && !(omul?.alive && omul.roleId === "omul-din-umbra")) s = { ...s, pendingTakeover: undefined };

  const e = eventBetween(before, s);
  if (!e) return s;
  const t = takeoverCandidate(s, e);
  if (t) s = { ...s, pendingTakeover: t };
  const win = checkWin(s, e);
  return win ? { ...s, pendingWin: win } : s;
}

/** Apply the pending takeover: the Omul din umbră becomes the Bau-bau (woken at the next night's step 4). */
export function applyTakeover(s: GameState): ActionResult {
  const id = s.pendingTakeover;
  if (!id) return { state: s, warnings: [] };
  const r = changeRole({ ...s, pendingTakeover: undefined }, id, "bau-bau");
  return { state: r.state, warnings: r.warnings };
}

/** The Narrator says no takeover happens: re-check the win without it. */
export function dismissTakeover(s: GameState): GameState {
  const st = withLog({ ...s, pendingTakeover: undefined }, "No Omul din umbră takeover");
  const win = checkWin(st);
  return win ? { ...st, pendingWin: win } : st;
}

export function confirmWin(s: GameState): GameState {
  if (!s.pendingWin) return s;
  const { winner, reason } = s.pendingWin;
  return withLog({ ...s, winner, pendingWin: undefined }, `${winner === "good" ? "Buni" : "Răii"} won: ${reason}`);
}

export const keepPlaying = (s: GameState): GameState =>
  withLog({ ...s, pendingWin: undefined }, "The Narrator kept playing");

/** "Declare winner" from the Grimoire menu: shown on the win screen for confirmation like a detected win. */
export const declareWinner = (s: GameState, winner: Team): GameState => ({
  ...s,
  pendingWin: { winner, reason: "Declared by the Narrator." },
});

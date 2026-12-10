import { diedTonight } from "./night";
import type { GameState, Player } from "./types";

/** What changed since the last day, for the dawn / day-start card. */
export interface SinceLastTime {
  /** The night it covers. */
  night: number;
  /** Died during that night: what the Narrator announces. */
  died: Player[];
  /** Otrăvit now (for the coming day). */
  poisoned: Player[];
  /** The Doctor's pick that night (only a real Doctor's pick counts). */
  protected: Player[];
  /** Role changes since the last day started, incl. a takeover ("Ioana: Omul din umbră → Bau-bau"). */
  roleChanges: string[];
  /** Who was voted out the day before that night (log lines). */
  votedOut: string[];
}

/** The summary at dawn of night N or during day N; null outside those (setup, game not started). */
export function sinceLastTime(s: GameState): SinceLastTime | null {
  if (s.phase.kind === "setup") return null;
  const night = s.phase.number;
  const record = s.night?.number === night ? s.night : undefined;
  const byId = (id: string | undefined) => s.players.find((p) => p.id === id);
  const protectedIds = Object.entries(record?.inputs ?? {})
    .filter(([step]) => step.startsWith("doctor:") && byId(step.split(":")[1])?.roleId === "doctor")
    .map(([, input]) => input.targets?.[0]);
  const since = (phase: string) => phase === `Day ${night - 1}` || phase === `Night ${night}` || phase === `Day ${night}`;
  return {
    night,
    died: record ? diedTonight(s) : [],
    poisoned: s.players.filter((p) => p.reminders.some((r) => r.id === "otravit")),
    protected: protectedIds.map(byId).filter((p): p is Player => !!p),
    roleChanges: s.log.filter((e) => since(e.phase) && !e.text.startsWith("Vote on ") && e.text.includes(" → ")).map((e) => e.text),
    votedOut: s.log.filter((e) => e.phase === `Day ${night - 1}` && e.text.includes(" was voted out")).map((e) => e.text),
  };
}

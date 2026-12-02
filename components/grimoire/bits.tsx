import { REMINDER_LABELS, ROLES_BY_ID } from "@/lib/data/roles";
import type { Player } from "@/lib/game/types";

/** True role, plus the fake role the Amețit believes they have. */
export function roleInfo(p: Player) {
  const role = p.roleId ? ROLES_BY_ID[p.roleId] : undefined;
  const thinks = p.roleId === "ametit" && p.shownRoleId ? ROLES_BY_ID[p.shownRoleId]?.name : undefined;
  return { role, thinks };
}

export const teamText = (p: Player) => (roleInfo(p).role?.team === "evil" ? "text-evil" : "text-good");
export const teamBorder = (p: Player) => (roleInfo(p).role?.team === "evil" ? "border-evil" : "border-good");

export function MarkerChips({ player, max = 99 }: { player: Player; max?: number }) {
  const shown = player.reminders.slice(0, max);
  const more = player.reminders.length - shown.length;
  return (
    <span className="flex max-w-full flex-wrap justify-center gap-0.5">
      {shown.map((r, i) => (
        <span key={i} className="rounded-sm bg-dark px-1 text-[0.75em] leading-snug whitespace-nowrap text-card">
          {REMINDER_LABELS[r.id]}
        </span>
      ))}
      {more > 0 && <span className="text-[0.75em] font-bold text-muted">+{more}</span>}
    </span>
  );
}

/** Dead players only: filled = dead vote available, hollow = used. */
export function DeadVoteDot({ player, className = "" }: { player: Player; className?: string }) {
  if (player.alive) return null;
  return (
    <span
      title={player.deadVoteUsed ? "Dead vote used" : "Dead vote available"}
      aria-label={player.deadVoteUsed ? "Dead vote used" : "Dead vote available"}
      className={`inline-block size-2.5 rounded-full border-2 border-ink ${player.deadVoteUsed ? "bg-transparent" : "bg-ink"} ${className}`}
    />
  );
}

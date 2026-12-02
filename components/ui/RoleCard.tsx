import type { Role } from "@/lib/game/types";
import { TeamBadge } from "./TeamBadge";

export function RoleCard({ role }: { role: Role }) {
  const good = role.team === "good";
  return (
    <article className={`rounded-lg border border-l-5 border-line bg-card p-4 ${good ? "border-l-good" : "border-l-evil"}`}>
      <header className="mb-2 flex items-center justify-between gap-2">
        <h3 className={`font-display text-xl font-bold ${good ? "text-good" : "text-evil"}`}>{role.name}</h3>
        <TeamBadge team={role.team} />
      </header>
      <p className="text-[15px] leading-snug">{role.power}</p>
      <p className={`mt-3 rounded-md px-3 py-2 text-sm leading-snug ${good ? "bg-good-tint" : "bg-evil-tint"}`}>
        <span className={`mr-1.5 text-[11px] font-black tracking-wider ${good ? "text-good" : "text-evil"}`}>EX.</span>
        {role.example}
      </p>
    </article>
  );
}

import { TYPE_SINGULAR } from "@/lib/data/roles";
import type { Role } from "@/lib/game/types";
import { RoleIcon } from "./RoleIcon";
import { TeamBadge } from "./TeamBadge";

export function RoleCard({ role, size = "normal" }: { role: Role; size?: "compact" | "normal" | "large" }) {
  const good = role.team === "good";
  const accent = good ? "text-good" : "text-evil";
  const frame = `rounded-lg border border-l-5 border-line bg-card ${good ? "border-l-good" : "border-l-evil"}`;

  if (size === "compact")
    return (
      <div className={`${frame} flex items-center gap-2 px-3 py-2`}>
        <RoleIcon roleId={role.id} />
        <span className={`font-display text-lg leading-tight font-bold ${accent}`}>{role.name}</span>
        <span className="text-xs text-muted">{TYPE_SINGULAR[role.type]}</span>
        <span className="ml-auto">
          <TeamBadge team={role.team} />
        </span>
      </div>
    );

  const lg = size === "large";
  return (
    <article className={`${frame} ${lg ? "p-6" : "p-4"}`}>
      <header className="mb-2 flex items-center justify-between gap-2">
        <h3 className={`flex items-center gap-2 font-display font-bold ${accent} ${lg ? "text-4xl" : "text-xl"}`}>
          <RoleIcon roleId={role.id} className={lg ? "size-9" : "size-5"} />
          {role.name}
        </h3>
        <TeamBadge team={role.team} />
      </header>
      <p className={lg ? "text-lg leading-snug" : "text-[15px] leading-snug"}>{role.power}</p>
      <p
        className={`mt-3 rounded-md px-3 py-2 leading-snug ${lg ? "text-base" : "text-sm"} ${good ? "bg-good-tint" : "bg-evil-tint"}`}
      >
        <span className={`mr-1.5 text-xs font-black tracking-wider ${accent}`}>EX.</span>
        {role.example}
      </p>
    </article>
  );
}

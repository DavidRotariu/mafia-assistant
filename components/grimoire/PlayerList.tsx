import { Skull } from "lucide-react";
import type { Player } from "@/lib/game/types";
import { RoleIcon } from "@/components/ui/RoleIcon";
import { DeadVoteDot, MarkerChips, roleInfo, teamText } from "./bits";

export function PlayerList({ players, blur, onTap }: { players: Player[]; blur: boolean; onTap: (id: string) => void }) {
  return (
    <ol className="space-y-1.5">
      {players.map((p) => {
        const { role, thinks } = roleInfo(p);
        const bar = blur || !role ? "border-l-line" : role.team === "evil" ? "border-l-evil" : "border-l-good";
        return (
          <li key={p.id}>
            <button
              onClick={() => onTap(p.id)}
              className={`flex min-h-14 w-full items-center gap-3 rounded-lg border border-l-5 border-line px-3 py-2 text-left ${bar} ${
                p.alive ? "bg-card" : "bg-[color-mix(in_oklab,var(--color-line)_40%,var(--color-card))]"
              }`}
            >
              <span className="w-5 shrink-0 text-center text-sm font-black text-muted">{p.seat + 1}</span>
              <span className="min-w-0 flex-1">
                <span className={`block truncate font-bold ${p.alive ? "" : "text-muted line-through"}`}>
                  {!p.alive && <Skull aria-label="Dead" className="mr-1 inline size-4 align-[-0.15em]" />}
                  {p.name}
                </span>
                {!blur && role && (
                  <span className={`flex items-center gap-1.5 truncate font-display font-bold ${teamText(p)}`}>
                    <RoleIcon roleId={role.id} className="size-4" />
                    {role.name}
                    {thinks && <span className="font-sans text-sm font-normal text-muted"> · thinks: {thinks}</span>}
                  </span>
                )}
              </span>
              {!blur && p.reminders.length > 0 && (
                <span className="max-w-[45%] text-[15px]">
                  <MarkerChips player={p} />
                </span>
              )}
              <DeadVoteDot player={p} className="shrink-0" />
            </button>
          </li>
        );
      })}
    </ol>
  );
}

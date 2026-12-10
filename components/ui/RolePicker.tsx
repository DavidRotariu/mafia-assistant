import { TriangleAlert } from "lucide-react";
import { ROLES, ROLE_TYPES, TYPE_LABELS } from "@/lib/data/roles";
import type { Player } from "@/lib/game/types";
import { RoleIcon } from "./RoleIcon";

/** All roles grouped by type. Roles held by other players are marked, but can still be picked. */
export function RolePicker({
  players,
  forPlayer,
  current: currentId,
  onPick,
}: {
  players: Player[];
  forPlayer: Player | undefined;
  /** Marked "Current" (default: the player's role). */
  current?: string;
  onPick: (roleId: string) => void;
}) {
  return (
    <div className="space-y-4">
      {ROLE_TYPES.map((t) => (
        <section key={t}>
          <h3 className="mb-1 text-xs font-black tracking-wider text-muted uppercase">{TYPE_LABELS[t]}</h3>
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
            {ROLES.filter((r) => r.type === t).map((r) => {
              const holders = players.filter((p) => p.roleId === r.id && p.id !== forPlayer?.id);
              const current = (currentId ?? forPlayer?.roleId) === r.id;
              return (
                <li key={r.id}>
                  <button
                    onClick={() => onPick(r.id)}
                    className={`flex min-h-12 w-full items-center justify-between gap-2 px-3 text-left ${current ? "bg-good-tint" : ""}`}
                  >
                    <span className={`flex items-center gap-2 font-display text-lg font-bold ${r.team === "good" ? "text-good" : "text-evil"}`}>
                      <RoleIcon roleId={r.id} />
                      {r.name}
                    </span>
                    {current ? (
                      <span className="text-xs font-bold text-good">Current</span>
                    ) : (
                      holders.length > 0 && (
                        <span className="text-right text-xs text-evil">
                          <TriangleAlert aria-hidden className="mr-1 inline size-4 shrink-0 align-[-0.15em]" />In play: {holders.map((h) => h.name).join(", ")}
                        </span>
                      )
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

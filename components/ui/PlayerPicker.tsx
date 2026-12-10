import { Moon } from "lucide-react";
import type { Player } from "@/lib/game/types";

/** Compact grid of players in seat order. Dead players stay tappable (the Narrator decides). */
export function PlayerPicker({
  players,
  selected,
  awake,
  onTap,
}: {
  players: Player[];
  selected: string[];
  awake: string[];
  onTap: (id: string) => void;
}) {
  return (
    <ol className="grid grid-cols-3 gap-1.5">
      {players.map((p) => {
        const on = selected.includes(p.id);
        return (
          <li key={p.id}>
            <button
              onClick={() => onTap(p.id)}
              aria-pressed={on}
              className={`flex min-h-12 w-full items-center gap-1.5 rounded-lg border px-2 text-left text-sm font-bold ${
                on ? "border-dark bg-dark text-card" : p.alive ? "border-line bg-card" : "border-dashed border-line bg-card text-muted"
              }`}
            >
              <span className={`text-xs ${on ? "text-card/70" : "text-muted"}`}>{p.seat + 1}</span>
              <span className={`min-w-0 flex-1 truncate ${p.alive ? "" : "line-through"}`}>{p.name}</span>
              {awake.includes(p.id) && <Moon aria-label="Awake now" className="size-4 shrink-0" />}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

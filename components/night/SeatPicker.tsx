import { Moon } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { circleLayout } from "@/components/grimoire/layout";
import { PlayerPicker } from "@/components/ui/PlayerPicker";
import type { Player } from "@/lib/game/types";

/** Up to this many players the picker is a circle by default; above it, the list (with a toggle either way). */
const CIRCLE_UP_TO = 12;

/** Pick players by tapping them where they sit: a compact circle mirroring the room, or the grid as a fallback. */
export function SeatPicker({
  players,
  selected,
  awake,
  prompt,
  onTap,
}: {
  players: Player[];
  selected: string[];
  awake: string[];
  prompt: string;
  onTap: (id: string) => void;
}) {
  const [list, setList] = useState(players.length > CIRCLE_UP_TO);
  return (
    <section>
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="text-xs font-black tracking-wider text-muted uppercase">{prompt}</p>
        <button onClick={() => setList(!list)} className="min-h-11 min-w-11 shrink-0 px-2 text-sm font-bold text-good">
          {list ? "Circle" : "List"}
        </button>
      </div>
      {list ? (
        <PlayerPicker players={players} selected={selected} awake={awake} onTap={onTap} />
      ) : (
        <SeatCircle players={players} selected={selected} awake={awake} onTap={onTap} />
      )}
    </section>
  );
}

function SeatCircle({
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
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  // A slightly flattened circle: tall enough for 12 players, short enough to keep the step text above it in view.
  const height = Math.round(width * 0.86);
  const { w, h, points } = circleLayout(players.length, width, height);

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 &&
        players.map((p, i) => {
          const on = selected.includes(p.id);
          return (
            <button
              key={p.id}
              onClick={() => onTap(p.id)}
              aria-pressed={on}
              style={{ left: points[i].x - w / 2, top: points[i].y - h / 2, width: w, height: h }}
              className={`absolute flex flex-col items-center justify-center rounded-xl border-2 px-1 text-sm leading-tight font-bold transition-colors duration-150 ${
                on
                  ? "border-dark bg-dark text-card"
                  : p.alive
                    ? "border-line bg-card"
                    : "border-dashed border-line bg-card text-muted"
              }`}
            >
              <span className={`text-xs ${on ? "text-card" : "text-muted"}`}>
                {p.seat + 1}
                {awake.includes(p.id) && <Moon aria-label="Awake now" className="ml-0.5 inline size-3 align-[-0.1em]" />}
              </span>
              <span className={`w-full truncate text-center ${p.alive ? "" : "line-through"}`}>{p.name}</span>
            </button>
          );
        })}
    </div>
  );
}

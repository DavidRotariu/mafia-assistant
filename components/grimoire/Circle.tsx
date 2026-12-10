import { Skull } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { RoleIcon } from "@/components/ui/RoleIcon";
import type { Player } from "@/lib/game/types";
import { TEXT_SCALE, useGameStore } from "@/store/game";
import { DeadVoteDot, MarkerChips, roleInfo, teamBorder, teamText } from "./bits";
import { circleLayout } from "./layout";

export function Circle({
  players,
  blur,
  onTap,
  center,
}: {
  players: Player[];
  blur: boolean;
  onTap: (id: string) => void;
  center: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const scale = useGameStore((s) => TEXT_SCALE[s.textSize]);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);

  const { w, h, points } = circleLayout(players.length, size.w, size.h);
  // Never under 12px. Small tokens (many players) only fit name + role, so markers become a "+n" badge.
  const fontSize = Math.max(12, Math.min(14, w / 7)) * scale;
  const compact = h < 64;
  // 15+ players: the icon replaces the role name (the name is in the player sheet).
  const iconOnly = players.length >= 15;

  return (
    <div ref={ref} className="relative h-full w-full">
      {size.w > 0 && (
        <>
          <div className="absolute inset-0 flex items-center justify-center">{center}</div>
          {players.map((p, i) => {
            const { role, thinks } = roleInfo(p);
            return (
              <button
                key={p.id}
                onClick={() => onTap(p.id)}
                style={{ left: points[i].x - w / 2, top: points[i].y - h / 2, width: w, height: h, fontSize }}
                className={`absolute flex flex-col items-center justify-center overflow-visible rounded-xl border-2 px-1 leading-tight shadow-sm ${
                  blur || !role ? "border-line" : teamBorder(p)
                } ${p.alive ? "bg-card" : "bg-[color-mix(in_oklab,var(--color-line)_40%,var(--color-card))]"}`}
              >
                <span className="absolute -top-2 -left-2 grid size-[20px] place-items-center rounded-full bg-paper text-[12px] font-black text-muted ring-1 ring-line">
                  {p.seat + 1}
                </span>
                {!p.alive && (
                  <span aria-label="Dead" className="absolute -top-2 -right-2 grid size-[20px] place-items-center rounded-full bg-dark text-card">
                    <Skull aria-hidden className="size-[13px]" strokeWidth={2.5} />
                  </span>
                )}
                <span className={`w-full truncate text-center font-bold ${p.alive ? "" : "text-muted line-through"}`}>
                  {p.name}
                </span>
                {!blur && role && iconOnly && <RoleIcon roleId={role.id} className="size-5" />}
                {!blur && role && !iconOnly && (
                  <span
                    // Small tokens: the role line uses the padding too, with tight letters, so similar names
                    // (Martor/Martir) still read in full.
                    className={`truncate text-center font-display font-bold ${teamText(p)} ${
                      compact ? "-mx-1 w-[calc(100%+0.5rem)] tracking-tight" : "w-full"
                    }`}
                  >
                    <RoleIcon roleId={role.id} className="mr-0.5 inline size-[1em] align-[-0.125em]" />
                    {role.name}
                  </span>
                )}
                {!blur && thinks && !compact && (
                  <span className="w-full truncate text-center text-xs text-muted">thinks: {thinks}</span>
                )}
                {!blur && compact && p.reminders.length > 0 && (
                  <span
                    aria-label={`${p.reminders.length} markers`}
                    className="absolute -right-2 -bottom-2 rounded-full bg-dark px-1.5 text-xs font-bold text-card"
                  >
                    +{p.reminders.length}
                  </span>
                )}
                {!blur && !compact && p.reminders.length > 0 && (
                  // Big tokens: up to 2 rows of chips. Small tokens: 1 chip + "+n".
                  <span className="mt-0.5 w-full overflow-hidden" style={{ maxHeight: w >= 96 ? "2.7em" : "1.35em" }}>
                    <MarkerChips player={p} max={w >= 96 ? 3 : 1} />
                  </span>
                )}
                <DeadVoteDot player={p} className="absolute -bottom-1.5 left-1/2 -translate-x-1/2" />
              </button>
            );
          })}
        </>
      )}
    </div>
  );
}

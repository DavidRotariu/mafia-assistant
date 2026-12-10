import type { Team } from "@/lib/game/types";

export function TeamBadge({ team }: { team: Team }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-black tracking-wider text-on-fill uppercase ${
        team === "good" ? "bg-good" : "bg-evil"
      }`}
    >
      {team === "good" ? "Buni" : "Răi"}
    </span>
  );
}

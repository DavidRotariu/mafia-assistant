"use client";

import { Skull, Undo2 } from "lucide-react";
import { RoleIcon } from "@/components/ui/RoleIcon";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { runAction, toast } from "@/components/ui/Toast";
import { ROLES_BY_ID } from "@/lib/data/roles";
import { applyTakeover, confirmWin, dismissTakeover, keepPlaying } from "@/lib/game/win";
import { useGameStore } from "@/store/game";
import { LogList } from "./LogList";

/**
 * Shown on every game screen: the Omul din umbră takeover banner, and the full-screen win screen when the app
 * detects a win (or the Narrator declares one), or after the game is over.
 */
export function GameAlerts() {
  const router = useRouter();
  const { game, apply, undo, newGame, setLastNames } = useGameStore();
  if (!game) return null;
  const name = (id: string) => game.players.find((p) => p.id === id)?.name ?? "?";

  const win = game.pendingWin ?? (game.winner ? { winner: game.winner, reason: "" } : null);
  if (win) {
    const good = win.winner === "good";
    const confirmed = !!game.winner;
    return (
      <div className="fixed inset-0 z-30 mx-auto flex max-w-md flex-col bg-paper text-ink">
        <div className={`shrink-0 px-5 pt-[max(env(safe-area-inset-top),1.25rem)] pb-5 text-on-fill ${good ? "bg-good" : "bg-evil"}`}>
          <p className="text-xs font-black tracking-widest uppercase opacity-80">
            {confirmed ? "Game over" : "By the rules"}
          </p>
          <h2 className="font-display text-5xl font-black">{good ? "Buni" : "Răii"} win</h2>
          {win.reason && <p className="mt-1 text-lg">{win.reason}</p>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <h3 className="mb-2 text-xs font-black tracking-wider text-muted uppercase">Roles</h3>
          <ol className="mb-5 divide-y divide-line rounded-lg border border-line bg-card">
            {game.players.map((p) => {
              const role = p.roleId ? ROLES_BY_ID[p.roleId] : undefined;
              return (
                <li key={p.id} className="flex min-h-11 items-center gap-2 px-3 py-1.5">
                  <span className="w-5 text-sm font-black text-muted">{p.seat + 1}</span>
                  <span className={`min-w-0 flex-1 truncate font-bold ${p.alive ? "" : "text-muted"}`}>
                    {!p.alive && <Skull aria-label="Dead" className="mr-1 inline size-4 align-[-0.15em]" />}
                    {p.name}
                  </span>
                  <span className={`font-display font-bold ${role?.team === "evil" ? "text-evil" : "text-good"}`}>
                    {role && <RoleIcon roleId={role.id} className="mr-1 inline size-4 align-[-0.1em]" />}
                    {role?.name ?? "—"}
                    {p.roleId === "ametit" && p.shownRoleId && (
                      <span className="font-sans text-xs font-normal text-muted"> (thought: {ROLES_BY_ID[p.shownRoleId]?.name})</span>
                    )}
                  </span>
                  {role && <TeamBadge team={role.team} />}
                </li>
              );
            })}
          </ol>
          <h3 className="mb-2 text-xs font-black tracking-wider text-muted uppercase">Log</h3>
          <LogList log={game.log} />
        </div>
        <div className="shrink-0 space-y-2 border-t border-line px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
          {confirmed ? (
            <>
              <Button
                onClick={() => {
                  const names = game.players.map((p) => p.name);
                  setLastNames(names);
                  newGame(names);
                  router.push("/setup/roles");
                }}
              >
                New game, same players
              </Button>
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={() => router.push("/")}>
                  Home
                </Button>
                <Button
                  variant="secondary"
                  className="flex-1"
                  onClick={() => {
                    const u = undo();
                    if (u) toast(`Undid: ${u}`);
                  }}
                >
                  <Undo2 aria-hidden className="mr-1 inline size-4 align-[-0.15em]" /> Undo
                </Button>
              </div>
            </>
          ) : (
            <>
              <Button variant={good ? "primary" : "evil"} onClick={() => apply(confirmWin)}>
                Confirm win
              </Button>
              <Button variant="secondary" onClick={() => apply(keepPlaying)}>
                Keep playing
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (game.pendingTakeover)
    return (
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <div className="rounded-xl bg-evil p-3 text-on-fill shadow-2xl">
          <p className="font-display text-xl font-bold">Omul din umbră becomes Bau-bau</p>
          <p className="mb-2 text-sm opacity-90">
            The Bau-bau died with 5 or more players alive. {name(game.pendingTakeover)} takes over; they&rsquo;re woken
            next night.
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => runAction(applyTakeover)}
              className="min-h-12 flex-[2] rounded-lg bg-white font-bold text-evil"
            >
              Apply
            </button>
            <button onClick={() => apply(dismissTakeover)} className="min-h-12 flex-1 rounded-lg border border-white/60 font-bold">
              No takeover
            </button>
          </div>
        </div>
      </div>
    );

  return null;
}

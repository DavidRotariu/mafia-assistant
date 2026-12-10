import { ChevronLeft, ChevronRight, Skull } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { RoleCard } from "@/components/ui/RoleCard";
import { RolePicker } from "@/components/ui/RolePicker";
import { Sheet } from "@/components/ui/Sheet";
import { runAction } from "@/components/ui/Toast";
import { REMINDER_LABELS, ROLES_BY_ID } from "@/lib/data/roles";
import {
  addReminder,
  changeRole,
  execute,
  kill,
  markerOptions,
  removeReminder,
  revive,
  setDeadVoteUsed,
  type ActionResult,
} from "@/lib/game/actions";
import type { GameState } from "@/lib/game/types";
import { useGameStore } from "@/store/game";
import { roleInfo } from "./bits";

type Mode = "main" | "role" | "marker";

export function PlayerSheet({ playerId, onClose }: { playerId: string | null; onClose: () => void }) {
  const { game } = useGameStore();
  const p = game?.players.find((x) => x.id === playerId);
  return (
    <Sheet
      open={!!p}
      onClose={onClose}
      title={
        p ? (
          <>
            <span className="text-muted">{p.seat + 1}.</span> {p.name}
            {!p.alive && (
              <span className="ml-2 inline-flex items-center gap-1 font-sans text-sm font-bold text-muted">
                <Skull aria-hidden className="size-4" /> dead
              </span>
            )}
          </>
        ) : (
          ""
        )
      }
    >
      {/* Keyed so the inner mode resets for each player. */}
      {p && game && <Body key={p.id} game={game} playerId={p.id} onClose={onClose} />}
    </Sheet>
  );
}

function Body({ game, playerId, onClose }: { game: GameState; playerId: string; onClose: () => void }) {
  const [mode, setMode] = useState<Mode>("main");
  const p = game.players.find((x) => x.id === playerId)!;
  const { role, thinks } = roleInfo(p);
  const night = game.phase.kind === "night";

  // Actions that close the sheet get an Undo toast; the others stay quiet (the sheet shows the change, and a toast
  // would sit over its buttons).
  const run = (fn: (g: GameState) => ActionResult, close = false) => {
    if (close) onClose();
    runAction(fn, !close);
  };

  if (mode === "role")
    return (
      <>
        <BackLink onClick={() => setMode("main")} />
        <RolePicker
          players={game.players}
          forPlayer={p}
          onPick={(roleId) => {
            run((g) => changeRole(g, p.id, roleId));
            setMode("main");
          }}
        />
      </>
    );

  if (mode === "marker") {
    const { suggested, others } = markerOptions(game);
    const list = (title: string, items: typeof suggested) => (
      <section className="mb-4">
        <h3 className="mb-1 text-xs font-black tracking-wider text-muted uppercase">{title}</h3>
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
          {items.map((m) => (
            <li key={m.id}>
              <button
                onClick={() => {
                  run((g) => addReminder(g, p.id, m.id, m.fromRoleId));
                  setMode("main");
                }}
                className="flex min-h-12 w-full items-center justify-between px-3 text-left"
              >
                <span className="font-bold">{REMINDER_LABELS[m.id]}</span>
                <span className="text-xs text-muted">{ROLES_BY_ID[m.fromRoleId]?.name ?? ""}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
    return (
      <>
        <BackLink onClick={() => setMode("main")} />
        {suggested.length > 0 && list("For the roles in play", suggested)}
        {list(suggested.length ? "All other markers" : "All markers", others)}
      </>
    );
  }

  return (
    <div className="space-y-4">
      {role ? (
        <div>
          <RoleCard role={role} size="compact" />
          {/* Actions come first; the full sheet text is one tap away. */}
          <details className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm font-bold text-muted [&::-webkit-details-marker]:hidden">
              <ChevronRight aria-hidden className="mr-1 size-4 transition-transform group-open:rotate-90" />
              Role text
            </summary>
            <p className="text-[15px] leading-snug">{role.power}</p>
          </details>
        </div>
      ) : (
        <p className="text-muted">No role assigned.</p>
      )}
      {thinks && (
        <p className="rounded-lg bg-good-tint px-3 py-2 text-sm">
          Thinks they are <b className="font-display text-good">{thinks}</b>
        </p>
      )}

      <section className="grid grid-cols-2 gap-2">
        {/* All actions are always available (rules are warnings); the likely ones are emphasised. */}
        <Button
          variant={p.alive ? "evil" : "secondary"}
          onClick={() => run((g) => kill(g, p.id, night ? "night" : "other"), true)}
        >
          Kill
        </Button>
        <Button variant={p.alive ? "danger" : "secondary"} onClick={() => run((g) => execute(g, p.id), true)}>
          Vote out
        </Button>
        <Button variant="secondary" onClick={() => run((g) => kill(g, p.id, "vânător"), true)}>
          Shot by Vânător
        </Button>
        <Button variant={p.alive ? "secondary" : "primary"} onClick={() => run((g) => revive(g, p.id), true)}>
          Revive
        </Button>
        <Button
          variant={p.alive ? "secondary" : "primary"}
          onClick={() => run((g) => setDeadVoteUsed(g, p.id, !p.deadVoteUsed))}
        >
          {p.deadVoteUsed ? "Dead vote back" : "Dead vote used"}
        </Button>
        <Button variant="secondary" onClick={() => setMode("role")}>
          Change role
        </Button>
      </section>
      {!p.alive && (
        <p className="-mt-2 text-sm text-muted">
          Dead vote: <b>{p.deadVoteUsed ? "used" : "still available"}</b>
        </p>
      )}

      <section>
        <h3 className="mb-2 text-xs font-black tracking-wider text-muted uppercase">Markers</h3>
        <div className="flex flex-wrap gap-2">
          {p.reminders.map((r, i) => (
            <button
              key={i}
              onClick={() => run((g) => removeReminder(g, p.id, i))}
              aria-label={`Remove ${REMINDER_LABELS[r.id]}`}
              className="flex min-h-11 items-center gap-2 rounded-full bg-dark pr-3 pl-4 text-sm font-bold text-card"
            >
              {REMINDER_LABELS[r.id]}
              <span className="text-lg leading-none opacity-70">×</span>
            </button>
          ))}
          <button
            onClick={() => setMode("marker")}
            className="min-h-11 rounded-full border border-dashed border-muted px-4 text-sm font-bold text-ink"
          >
            + Add marker
          </button>
        </div>
      </section>
    </div>
  );
}

function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="mb-3 min-h-11 font-bold text-good">
      <ChevronLeft aria-hidden className="mr-0.5 inline size-4 align-[-0.15em]" />
      Back
    </button>
  );
}

import { useState } from "react";
import { create } from "zustand";
import { Button } from "@/components/ui/Button";
import { RoleIcon } from "@/components/ui/RoleIcon";
import { RolePicker } from "@/components/ui/RolePicker";
import { Sheet } from "@/components/ui/Sheet";
import { ROLES_BY_ID, TYPE_SINGULAR } from "@/lib/data/roles";
import type { NightStep, ShowInfo } from "@/lib/game/night";
import type { GameState } from "@/lib/game/types";

/**
 * The answer the Narrator chose to show, per night step. UI only (not saved, not undoable). Each pick remembers the
 * rules' answer it replaced: if that changes (re-roll, new targets), the pick is dropped.
 */
const usePicks = create<Record<string, { base: string; value: ShowInfo }>>(() => ({}));
const keyOf = (game: GameState, step: NightStep) => `${game.phase.kind === "night" ? game.phase.number : 0}:${step.id}`;

/** What to show for this step: the Narrator's pick if still valid, else the rules' answer (bluffs: the saved ones). */
export function useShown(game: GameState, step: NightStep): [ShowInfo | undefined, (v: ShowInfo) => void] {
  const key = keyOf(game, step);
  const base = JSON.stringify(step.show);
  const pick = usePicks((s) => s[key]);
  let value = pick && pick.base === base ? pick.value : step.show;
  if (value?.kind === "roles" && game.bluffs) value = { kind: "roles", roleIds: game.bluffs };
  return [value, (v) => usePicks.setState({ [key]: { base, value: v } })];
}

const roleName = (id: string) => ROLES_BY_ID[id]?.name ?? "?";

/** The answer as one big value, with controls to change it, and the "Show" button. */
export function AnswerCard({ game, step }: { game: GameState; step: NightStep }) {
  const [shown, setShown] = useShown(game, step);
  const [open, setOpen] = useState(false);
  const [changing, setChanging] = useState(false);
  if (!shown) return null;
  const changed = JSON.stringify(shown) !== JSON.stringify(step.show) && shown.kind !== "roles";
  const name = (id: string) => game.players.find((p) => p.id === id)?.name ?? "?";
  const big = "font-display text-5xl leading-none font-black";

  return (
    <section className="rounded-xl border border-line bg-paper p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-black tracking-wider text-muted uppercase">{changed ? "Your answer" : "Answer"}</p>
        {changed && (
          <button className="min-h-11 px-2 text-sm font-bold text-good" onClick={() => setShown(step.show!)}>
            Reset to the rules
          </button>
        )}
      </div>

      {shown.kind === "number" && (
        <div className="flex items-center justify-center gap-4 py-1">
          <Stepper label="One less" onClick={() => setShown({ kind: "number", n: Math.max(0, shown.n - 1) })}>
            −
          </Stepper>
          <span className="w-20 text-center font-sans text-7xl leading-none font-black">{shown.n}</span>
          <Stepper label="One more" onClick={() => setShown({ kind: "number", n: shown.n + 1 })}>
            +
          </Stepper>
        </div>
      )}

      {shown.kind === "yesno" && (
        <div className="grid grid-cols-2 gap-2 py-1">
          {[true, false].map((yes) => (
            <button
              key={String(yes)}
              aria-pressed={shown.yes === yes}
              onClick={() => setShown({ kind: "yesno", yes })}
              className={`min-h-16 rounded-lg font-display text-4xl font-black ${
                shown.yes === yes ? "bg-dark text-card" : "border border-line bg-card text-muted"
              }`}
            >
              {yes ? "DA" : "NU"}
            </button>
          ))}
        </div>
      )}

      {(shown.kind === "role" || shown.kind === "you-are") && (
        <div className="flex items-center gap-2 py-1">
          <RoleIcon roleId={shown.roleId} className="size-10" />
          <div className="min-w-0 flex-1">
            <p className={`${big} truncate text-4xl ${ROLES_BY_ID[shown.roleId]?.team === "evil" ? "text-evil" : "text-good"}`}>
              {roleName(shown.roleId)}
            </p>
            {shown.kind === "role" && shown.playerIds.length > 0 && (
              <p className="mt-1 text-lg font-bold">{shown.playerIds.map(name).join(" · ")}</p>
            )}
          </div>
          {shown.kind === "role" && (
            <button className="min-h-11 shrink-0 rounded-lg border border-line px-3 text-sm font-bold" onClick={() => setChanging(true)}>
              Change
            </button>
          )}
        </div>
      )}

      {shown.kind === "roles" && (
        <p className="py-1 font-display text-3xl leading-tight font-black text-good">{shown.roleIds.map(roleName).join(" · ")}</p>
      )}

      <Button className="mt-2 min-h-14 text-lg" onClick={() => setOpen(true)}>
        Show
      </Button>

      {open && <ShowOverlay info={shown} game={game} onClose={() => setOpen(false)} />}
      <Sheet open={changing} onClose={() => setChanging(false)} title="Show which role?">
        {changing && shown.kind === "role" && (
          <RolePicker
            players={game.players}
            forPlayer={undefined}
            current={shown.roleId}
            onPick={(roleId) => {
              setShown({ ...shown, roleId });
              setChanging(false);
            }}
          />
        )}
      </Sheet>
    </section>
  );
}

function Stepper({ children, label, onClick }: { children: string; label: string; onClick: () => void }) {
  return (
    <button
      aria-label={label}
      onClick={onClick}
      className="grid size-14 place-items-center rounded-full border border-line bg-card text-3xl font-bold"
    >
      {children}
    </button>
  );
}

/**
 * Full screen, for the woken player to see: cream on black in both themes (never a white flash at night).
 * Under the Dim / red-tint overlays, so those still apply. Tap anywhere to close.
 */
export function ShowOverlay({ info, game, onClose }: { info: ShowInfo; game: GameState; onClose: () => void }) {
  const name = (id: string) => game.players.find((p) => p.id === id)?.name ?? "?";
  const team = (id: string) => (ROLES_BY_ID[id]?.team === "evil" ? "text-show-evil" : "text-show-good");
  return (
    <button
      autoFocus
      onClick={onClose}
      aria-label="Close"
      className="animate-fade-in fixed inset-0 z-[150] flex flex-col items-center justify-center gap-6 bg-show-bg px-6 text-center text-show-ink"
    >
      {info.kind === "number" && <span className="text-[14rem] leading-none font-black">{info.n}</span>}
      {info.kind === "yesno" && (
        <span className="font-display text-[9rem] leading-none font-black">{info.yes ? "DA" : "NU"}</span>
      )}
      {info.kind === "role" && (
        <>
          <RoleFace roleId={info.roleId} className={team(info.roleId)} />
          {info.playerIds.length > 0 && (
            <span className="font-display text-4xl leading-tight font-bold">{info.playerIds.map(name).join(" · ")}</span>
          )}
        </>
      )}
      {info.kind === "roles" &&
        info.roleIds.map((id) => <RoleFace key={id} roleId={id} className={team(id)} small />)}
      {info.kind === "you-are" && (
        <>
          <span className="font-display text-4xl font-bold">Tu ești</span>
          <RoleFace roleId={info.roleId} className={team(info.roleId)} />
        </>
      )}
      <span className="absolute inset-x-0 bottom-[max(env(safe-area-inset-bottom),1rem)] text-sm text-show-muted">
        Tap anywhere to close
      </span>
    </button>
  );
}

function RoleFace({ roleId, className, small }: { roleId: string; className: string; small?: boolean }) {
  const role = ROLES_BY_ID[roleId];
  return (
    <span className={`flex flex-col items-center ${className}`}>
      <RoleIcon roleId={roleId} color={className} className={small ? "mb-1 size-12" : "mb-3 size-24"} />
      <span className={`font-display leading-none font-black ${small ? "text-5xl" : "text-7xl"}`}>{role?.name ?? "?"}</span>
      {role && <span className="mt-2 text-lg font-bold text-show-muted">{TYPE_SINGULAR[role.type]}</span>}
    </span>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { GameAlerts } from "@/components/grimoire/GameAlerts";
import { AnswerCard } from "@/components/night/Show";
import { PlayerPicker } from "@/components/ui/PlayerPicker";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { ROLES_BY_ID } from "@/lib/data/roles";
import { nextPhase, type ActionResult } from "@/lib/game/actions";
import {
  bluffPool,
  buildNightSteps,
  diedTonight,
  nightKill,
  nightPick,
  nightReroll,
  nightSuccessor,
  randomBluffs,
  setBluffs,
  setNightStep,
  type NightStep,
} from "@/lib/game/night";
import type { GameState } from "@/lib/game/types";
import { useGameStore, useMounted } from "@/store/game";

export default function NightPage() {
  const router = useRouter();
  const mounted = useMounted();
  const { game, history, undo, apply, act, blur, toggleBlur, dim, redTint, setPrefs } = useGameStore();
  // Profet: the first of the two picks, before both are chosen.
  const [half, setHalf] = useState<string | null>(null);
  const [redirect, setRedirect] = useState(false);

  if (!mounted) return null;
  if (!game || game.phase.kind !== "night")
    return (
      <main className="mx-auto max-w-md p-6 text-center">
        <p className="mb-4">It isn&rsquo;t night right now.</p>
        <Link href="/game" className="font-bold text-good underline">
          Back to the Grimoire
        </Link>
      </main>
    );

  const night = game.phase.number;
  const steps = buildNightSteps(game);
  const index = Math.min(game.phase.step, steps.length);
  const step: NightStep | undefined = steps[index];
  const run = (fn: (g: GameState) => ActionResult) => act(fn).forEach((w) => toast(w, "warn"));
  const go = (to: number) => {
    // Leaving the bluffs step saves the shown suggestion if the Narrator didn't change it.
    if (step?.input === "bluffs" && !game.bluffs)
      apply((g) => setBluffs(g, randomBluffsFromAnswer(step)));
    setHalf(null);
    setRedirect(false);
    apply((g) => setNightStep(g, to));
  };
  const name = (id: string) => game.players.find((p) => p.id === id)?.name ?? "?";
  const wake = step ? step.playerIds.map(name).join(", ") : "";

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col bg-paper text-ink">
      <header className="flex shrink-0 items-center gap-1 px-1 pt-[env(safe-area-inset-top)]">
        <Link href="/game" className="min-h-11 rounded-lg px-3 py-2.5 text-sm font-bold">
          ‹ Grimoire
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-center font-display text-xl font-black">☾ Night {night}</h1>
        <button
          disabled={!history.length}
          onClick={() => {
            const u = undo();
            if (u) toast(`Undid: ${u}`);
          }}
          className="min-h-11 px-3 text-sm font-bold disabled:opacity-30"
        >
          ↶ Undo
        </button>
      </header>

      <div className="shrink-0 px-4 pb-2">
        <div className="mb-1 flex justify-between text-xs font-black tracking-wider text-muted uppercase">
          <span>{step ? `Step ${index + 1} of ${steps.length}` : "Dawn"}</span>
          {step && <span>Wake: {wake}</span>}
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-full bg-ink" style={{ width: `${(Math.min(index, steps.length) / Math.max(steps.length, 1)) * 100}%` }} />
        </div>
        {/* The phone's own brightness can't be set from a web page: Dim lays a black overlay over the screen. */}
        <div className="mt-2 flex items-center gap-3">
          <label htmlFor="dim" className="text-xs font-black tracking-wider text-muted uppercase">
            Dim
          </label>
          <input
            id="dim"
            type="range"
            min={0}
            max={70}
            step={5}
            value={Math.round(dim * 100)}
            onChange={(e) => setPrefs({ dim: Number(e.target.value) / 100 })}
            className="h-11 min-w-0 flex-1 accent-muted"
          />
          <button
            onClick={() => setPrefs({ redTint: !redTint })}
            aria-pressed={redTint}
            className={`min-h-11 rounded-lg px-3 text-sm font-bold ${redTint ? "bg-evil text-on-fill" : "border border-line"}`}
          >
            Red
          </button>
        </div>
      </div>

      <main className="min-h-0 flex-1 overflow-y-auto rounded-t-2xl border-t border-line bg-card px-4 pt-4 pb-6">
        {step ? (
          <StepBody
            key={step.id}
            game={game}
            step={step}
            half={half}
            setHalf={setHalf}
            redirect={redirect}
            setRedirect={setRedirect}
            run={run}
            onSpion={() => {
              if (blur) toggleBlur();
              router.push("/game");
            }}
          />
        ) : (
          <Dawn game={game} />
        )}
      </main>

      <footer className="shrink-0 border-t border-line bg-paper px-4 pt-2 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        {step && <p className="mb-2 text-center text-sm text-muted">Then put {wake} to sleep.</p>}
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" disabled={index === 0} onClick={() => go(index - 1)}>
            Back
          </Button>
          {step ? (
            <Button className="flex-[2]" onClick={() => go(index + 1)}>
              {index + 1 === steps.length ? "Dawn" : "Next"}
            </Button>
          ) : (
            <Button
              className="flex-[2]"
              onClick={() => {
                run(nextPhase);
                toast(`Day ${night} started`);
                router.push("/game");
              }}
            >
              Start day {night}
            </Button>
          )}
        </div>
      </footer>
      <GameAlerts />
    </div>
  );
}

/** The bluff role ids currently shown in the step's suggestion. */
function randomBluffsFromAnswer(step: NightStep): string[] {
  const names = step.suggestion?.answer.split(", ") ?? [];
  return Object.values(ROLES_BY_ID)
    .filter((r) => names.includes(r.name))
    .map((r) => r.id);
}

function StepBody({
  game,
  step,
  half,
  setHalf,
  redirect,
  setRedirect,
  run,
  onSpion,
}: {
  game: GameState;
  step: NightStep;
  half: string | null;
  setHalf: (id: string | null) => void;
  redirect: boolean;
  setRedirect: (v: boolean) => void;
  run: (fn: (g: GameState) => ActionResult) => void;
  onSpion: () => void;
}) {
  const apply = useGameStore((s) => s.apply);
  const role = step.roleId ? ROLES_BY_ID[step.roleId] : undefined;
  const players = game.players;
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? "?";
  const input = game.night?.inputs[step.id] ?? {};
  const targets = input.targets ?? [];
  const k = step.kill;

  const onTap = (id: string) => {
    if (redirect) {
      run((g) => nightKill(g, step.id, id));
      setRedirect(false);
      return;
    }
    if (step.input === "pick1") run((g) => nightPick(g, step.id, [id]));
    if (step.input === "pick2") {
      if (!half || half === id) return setHalf(half === id ? null : id);
      run((g) => nightPick(g, step.id, [half, id]));
      setHalf(null);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className={`font-display text-3xl leading-tight font-black ${role?.team === "evil" || step.id === "info-impostori" ? "text-evil" : "text-good"}`}>
          {step.title}
        </h2>
        <p className="text-lg font-bold">{step.playerIds.map(name).join(", ")}</p>
      </div>

      {step.falseInfoAllowed && (
        <p className="rounded-lg bg-evil px-3 py-2 font-bold text-on-fill">
          Otrăvit / Amețit: you may give false info.
        </p>
      )}

      <p className="text-xl leading-snug font-bold">{step.instruction}</p>

      {step.show && <AnswerCard game={game} step={step} />}

      {step.suggestion && (
        <section className="rounded-lg border border-l-5 border-line border-l-good bg-card p-3">
          <p className="text-xs font-black tracking-wider text-muted uppercase">By the rules</p>
          <p className="text-lg font-bold">{step.suggestion.answer}</p>
          {step.suggestion.alternatives.length > 0 && (
            <>
              <p className="mt-2 text-xs font-black tracking-wider text-muted uppercase">Also allowed</p>
              <ul className="list-disc pl-5 text-sm">
                {step.suggestion.alternatives.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {step.warnings.map((w) => (
        <p key={w} className="rounded-lg border border-evil/30 bg-evil-tint px-3 py-2 text-sm text-evil">
          ⚠ {w}
        </p>
      ))}
      {step.notes.length > 0 && (
        <ul className="space-y-1 text-sm text-muted">
          {step.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}

      {/* Step-specific controls */}
      {step.roleId === "spion" && (
        <Button variant="secondary" onClick={onSpion}>
          Open the Grimoire (roles visible)
        </Button>
      )}
      {(step.id.startsWith("ingrijitor") || step.id.startsWith("bibliotecar") || step.id.startsWith("detectiv")) && (
        <Button variant="secondary" onClick={() => run((g) => nightReroll(g, step.id))}>
          Re-roll suggestion
        </Button>
      )}
      {step.input === "bluffs" && <Bluffs game={game} step={step} apply={apply} />}

      {k && (
        <section className="space-y-2">
          <p className="text-sm">
            {k.killed ? (
              <>
                <b>{name(k.killed)}</b> is dead.
              </>
            ) : (
              <b>No one has died from this attack.</b>
            )}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {k.killed ? (
              <Button variant="secondary" onClick={() => run((g) => nightKill(g, step.id, null))}>
                No one dies
              </Button>
            ) : (
              <Button variant="evil" onClick={() => run((g) => nightKill(g, step.id, k.targetId))}>
                Kill {name(k.targetId)} anyway
              </Button>
            )}
            <Button variant={redirect ? "primary" : "secondary"} onClick={() => setRedirect(!redirect)}>
              {redirect ? "Tap who dies…" : "Kill someone else"}
            </Button>
          </div>
          {k.outcome === "self" && <Successor game={game} run={run} />}
        </section>
      )}

      {(step.input === "pick1" || step.input === "pick2" || redirect) && (
        <section>
          <p className="mb-2 text-xs font-black tracking-wider text-muted uppercase">
            {redirect
              ? "Who dies instead?"
              : step.input === "pick2"
                ? half
                  ? `Tap the second player (first: ${name(half)})`
                  : "Tap the 2 players they point at"
                : "Tap the player they point at"}
          </p>
          <PlayerPicker
            players={players}
            selected={redirect ? [] : half ? [half] : targets}
            awake={step.playerIds}
            onTap={onTap}
          />
        </section>
      )}
    </div>
  );
}

function Bluffs({
  game,
  step,
  apply,
}: {
  game: GameState;
  step: NightStep;
  apply: (fn: (g: GameState) => GameState) => void;
}) {
  const current = game.bluffs ?? randomBluffsFromAnswer(step);
  const toggle = (id: string) =>
    apply((g) =>
      setBluffs(g, current.includes(id) ? current.filter((x) => x !== id) : [...current, id]),
    );
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {bluffPool(game).map((id) => (
          <button
            key={id}
            onClick={() => toggle(id)}
            aria-pressed={current.includes(id)}
            className={`min-h-11 rounded-full border px-3 font-display font-bold ${
              current.includes(id) ? "border-good bg-good text-on-fill" : "border-line bg-card text-good"
            }`}
          >
            {ROLES_BY_ID[id].name}
          </button>
        ))}
      </div>
      {current.length !== 3 && <p className="text-sm text-evil">⚠ {current.length} selected; the rules say 3.</p>}
      <Button
        variant="secondary"
        onClick={() => apply((g) => setBluffs(g, randomBluffs(g)))}
      >
        Re-roll bluffs
      </Button>
    </section>
  );
}

function Successor({ game, run }: { game: GameState; run: (fn: (g: GameState) => ActionResult) => void }) {
  const impostori = game.players.filter((p) => p.alive && ROLES_BY_ID[p.roleId ?? ""]?.type === "impostor");
  const already = game.newMafiot && game.phase.kind === "night" && game.newMafiot.night === game.phase.number;
  return (
    <div className="rounded-lg border border-line bg-card p-3">
      <p className="mb-2 font-bold">Who becomes the new Bau-bau?</p>
      {already ? (
        <p className="text-sm">
          {game.players.find((p) => p.id === game.newMafiot!.playerId)?.name} is the new Bau-bau. They&rsquo;re woken next.
        </p>
      ) : impostori.length ? (
        <div className="flex flex-wrap gap-2">
          {impostori.map((p) => (
            <Pill key={p.id} onClick={() => run((g) => nightSuccessor(g, p.id))}>
              {p.name} ({ROLES_BY_ID[p.roleId!].name})
            </Pill>
          ))}
        </div>
      ) : (
        <p className="text-sm text-evil">No living Impostor: by the rules the good team wins.</p>
      )}
    </div>
  );
}

function Pill({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="min-h-11 rounded-full bg-evil px-4 font-bold text-on-fill">
      {children}
    </button>
  );
}

function Dawn({ game }: { game: GameState }) {
  const died = diedTonight(game);
  return (
    <div className="space-y-4 text-center">
      <h2 className="font-display text-4xl font-black">☀ Dawn</h2>
      <p className="rounded-lg bg-good-tint px-3 py-2 font-bold text-good">
        Announce deaths without saying how.
      </p>
      {died.length ? (
        <ul className="space-y-1">
          {died.map((p) => (
            <li key={p.id} className="font-display text-2xl font-bold">
              ☠ {p.name}
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-display text-2xl font-bold">No one died tonight.</p>
      )}
    </div>
  );
}

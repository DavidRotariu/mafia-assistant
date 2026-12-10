"use client";

import { ChevronLeft, Moon, SunDim, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { GameAlerts } from "@/components/grimoire/GameAlerts";
import { ActionBar, GameHeader, IconButton, PrimaryAction } from "@/components/grimoire/GameChrome";
import { SeatPicker } from "@/components/night/SeatPicker";
import { AnswerCard } from "@/components/night/Show";
import { SinceCard } from "@/components/grimoire/SinceCard";
import { RoleIcon } from "@/components/ui/RoleIcon";
import { Button } from "@/components/ui/Button";
import { actionToast, runAction, toast } from "@/components/ui/Toast";
import { ROLES_BY_ID } from "@/lib/data/roles";
import { nextPhase, type ActionResult } from "@/lib/game/actions";
import {
  bluffPool,
  buildNightSteps,
  nightKill,
  nightPick,
  nightReroll,
  nightSuccessor,
  randomBluffs,
  setBluffs,
  setNightStep,
  type NightStep,
} from "@/lib/game/night";
import { sinceLastTime } from "@/lib/game/summary";
import type { GameState, Player } from "@/lib/game/types";
import { useGameStore, useMounted } from "@/store/game";

export default function NightPage() {
  const router = useRouter();
  const mounted = useMounted();
  const { game, apply, act, blur, toggleBlur, dim, redTint, setPrefs } = useGameStore();
  // Dim / Red live behind a header button: set once per night, not worth a row on every step.
  const [light, setLight] = useState(false);
  // Profet: the first of the two picks, before both are chosen.
  const [half, setHalf] = useState<string | null>(null);
  const [redirect, setRedirect] = useState(false);
  // Pending auto-advance after a pick; cancelled by any other navigation or by the toast's Undo.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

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
  const run = (fn: (g: GameState) => ActionResult) => void runAction(fn);
  const go = (to: number) => {
    clearTimeout(timer.current);
    // Leaving the bluffs step saves the shown suggestion if the Narrator didn't change it.
    if (step?.input === "bluffs" && !game.bluffs)
      apply((g) => setBluffs(g, randomBluffsFromAnswer(step)));
    setHalf(null);
    setRedirect(false);
    apply((g) => setNightStep(g, to));
  };
  const name = (id: string) => game.players.find((p) => p.id === id)?.name ?? "?";
  const wake = step ? step.playerIds.map(name).join(", ") : "";

  /** Record a pick. A step that only needed it (no answer to show, nothing to decide) moves on by itself. */
  const pick = (stepId: string, targets: string[]) => {
    clearTimeout(timer.current);
    const mark = useGameStore.getState().history.length;
    const warnings = act((g) => nightPick(g, stepId, targets));
    warnings.forEach((w) => toast(w, "warn"));
    const after = buildNightSteps(useGameStore.getState().game!).find((x) => x.id === stepId);
    if (!after || warnings.length || !autoAdvances(after)) return;
    actionToast(pickSummary(after, targets, game.players), mark);
    timer.current = setTimeout(() => go(index + 1), 400);
  };

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col bg-paper text-ink">
      <GameHeader
        back={{ href: "/game", label: "Grimoire" }}
        title={
          <>
            <Moon aria-hidden className="size-5 shrink-0" />
            Night {night}
          </>
        }
      >
        <IconButton label="Screen light" pressed={light} onClick={() => setLight(!light)}>
          <SunDim aria-hidden className="size-6" />
        </IconButton>
      </GameHeader>

      <div className="shrink-0 px-4 pb-2">
        <div className="flex items-center gap-2">
          <button
            disabled={index === 0}
            onClick={() => go(index - 1)}
            className="-ml-2 flex min-h-11 items-center px-2 text-sm font-bold text-good disabled:opacity-30"
          >
            <ChevronLeft aria-hidden className="size-4" /> Back
          </button>
          <span className="flex-1 text-right text-xs font-black tracking-wider text-muted uppercase">
            {step ? `Step ${index + 1} of ${steps.length}` : "Dawn"}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-line">
          <div
            className="h-full bg-ink transition-[width] duration-200"
            style={{ width: `${(Math.min(index, steps.length) / Math.max(steps.length, 1)) * 100}%` }}
          />
        </div>
        {/* The phone's own brightness can't be set from a web page: Dim lays a black overlay over the screen. */}
        {light && (
          <div className="mt-2 flex animate-fade-in items-center gap-3 rounded-lg border border-line bg-card px-3">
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
        )}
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
            pick={pick}
            onSpion={() => {
              if (blur) toggleBlur();
              router.push("/game");
            }}
          />
        ) : (
          <Dawn game={game} />
        )}
      </main>

      <ActionBar above={step && <p className="mb-2 text-center text-sm text-muted">Then put {wake} to sleep.</p>}>
        {step ? (
          <PrimaryAction onClick={() => go(index + 1)}>{index + 1 === steps.length ? "Dawn" : "Next step"}</PrimaryAction>
        ) : (
          <PrimaryAction
            onClick={() => {
              runAction(nextPhase);
              router.push("/game");
            }}
          >
            Start day {night}
          </PrimaryAction>
        )}
      </ActionBar>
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

/** Nothing left to see or decide once the pick is made: no answer to show, no warning, a plain Bau-bau outcome. */
function autoAdvances(step: NightStep): boolean {
  if (step.show || step.warnings.length) return false;
  if (step.kill) return !step.kill.bauBauPoisoned && ["kill", "protected", "soldat"].includes(step.kill.outcome);
  return step.input === "pick1";
}

const PICK_LABEL: Record<string, string> = { otravitor: "Otrăvit", doctor: "Protejat", sclav: "Stăpân" };

/** "Otrăvit: Vlad", or the Bau-bau's outcome. */
function pickSummary(step: NightStep, targets: string[], players: Player[]): string {
  const names = targets.map((id) => players.find((p) => p.id === id)?.name ?? "?").join(", ");
  if (step.kill) return step.suggestion?.answer ?? names;
  return `${PICK_LABEL[step.roleId ?? ""] ?? step.title}: ${names}`;
}

function StepBody({
  game,
  step,
  half,
  setHalf,
  redirect,
  setRedirect,
  run,
  pick,
  onSpion,
}: {
  game: GameState;
  step: NightStep;
  half: string | null;
  setHalf: (id: string | null) => void;
  redirect: boolean;
  setRedirect: (v: boolean) => void;
  run: (fn: (g: GameState) => ActionResult) => void;
  pick: (stepId: string, targets: string[]) => void;
  onSpion: () => void;
}) {
  const apply = useGameStore((s) => s.apply);
  const role = step.roleId ? ROLES_BY_ID[step.roleId] : undefined;
  const players = game.players;
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? "?";
  const input = game.night?.inputs[step.id] ?? {};
  const targets = input.targets ?? [];
  const k = step.kill;
  const evil = role?.team === "evil" || step.id === "info-impostori";

  const onTap = (id: string) => {
    if (redirect) {
      run((g) => nightKill(g, step.id, id));
      setRedirect(false);
      return;
    }
    if (step.input === "pick1") pick(step.id, [id]);
    if (step.input === "pick2") {
      if (!half || half === id) return setHalf(half === id ? null : id);
      pick(step.id, [half, id]);
      setHalf(null);
    }
  };

  // The big answer for steps without a "Show" value: who was picked, or the Bau-bau's outcome.
  const result = k
    ? { label: k.killed ? "Dies tonight" : "Bau-bau", value: k.killed ? name(k.killed) : "No one dies" }
    : !step.show && step.input === "pick1" && targets.length
      ? { label: PICK_LABEL[step.roleId ?? ""] ?? "Picked", value: targets.map(name).join(", ") }
      : step.id === "info-impostori"
        ? { label: "Point at the Mafiot", value: step.instruction.split(": ").at(-1)!.replace(/\.$/, "") }
        : null;

  return (
    <div className="animate-rise space-y-4">
      <div>
        <h2 className={`flex items-center gap-2 font-display text-3xl leading-tight font-black ${evil ? "text-evil" : "text-good"}`}>
          <RoleIcon roleId={step.roleId} className="size-8" />
          {step.title}
        </h2>
        <p className="text-lg font-bold">{step.playerIds.map(name).join(", ")}</p>
      </div>

      {step.falseInfoAllowed && (
        <p className="rounded-lg bg-evil px-3 py-2 font-bold text-on-fill">Otrăvit / Amețit: you may give false info.</p>
      )}

      <p className="text-lg leading-snug">{step.instruction}</p>

      {step.show && <AnswerCard game={game} step={step} />}
      {result && (
        <section className="rounded-xl border border-line bg-paper p-3">
          <p className="text-xs font-black tracking-wider text-muted uppercase">{result.label}</p>
          <p className="font-display text-4xl leading-tight font-black break-words">{result.value}</p>
        </section>
      )}

      {k && (
        <section className="space-y-2">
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

      {step.input === "bluffs" && <Bluffs game={game} step={step} apply={apply} />}

      {(step.input === "pick1" || step.input === "pick2" || redirect) && (
        <SeatPicker
          players={players}
          selected={redirect ? [] : half ? [half] : targets}
          awake={step.playerIds}
          onTap={onTap}
          prompt={
            redirect
              ? "Who dies instead?"
              : step.input === "pick2"
                ? half
                  ? `Tap the second player (first: ${name(half)})`
                  : "Tap the 2 players they point at"
                : "Tap the player they point at"
          }
        />
      )}

      {step.roleId === "spion" && (
        <Button variant="secondary" onClick={onSpion}>
          Open the Grimoire (roles visible)
        </Button>
      )}

      {step.warnings.map((w) => (
        <p key={w} className="rounded-lg border border-evil/30 bg-evil-tint px-3 py-2 text-sm text-evil">
          <TriangleAlert aria-hidden className="mr-1 inline size-4 shrink-0 align-[-0.15em]" />{w}
        </p>
      ))}

      {/* The reasoning, small: the rules' answer in words (when it isn't the big value above), alternatives, notes. */}
      {(step.suggestion || step.notes.length > 0) && (
        <div className="space-y-1 text-sm text-muted">
          {step.suggestion && !step.show && !k && step.input !== "bluffs" && <p>{step.suggestion.answer}</p>}
          {k && step.suggestion && <p>By the rules: {step.suggestion.answer}</p>}
          {step.suggestion?.alternatives.map((a) => (
            <p key={a}>Also allowed: {a}</p>
          ))}
          {step.notes.map((n) => (
            <p key={n}>{n}</p>
          ))}
        </div>
      )}
      {(step.id.startsWith("ingrijitor") || step.id.startsWith("bibliotecar") || step.id.startsWith("detectiv")) && (
        <Button variant="secondary" onClick={() => run((g) => nightReroll(g, step.id))}>
          Re-roll suggestion
        </Button>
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
      {current.length !== 3 && <p className="text-sm text-evil"><TriangleAlert aria-hidden className="mr-1 inline size-4 shrink-0 align-[-0.15em]" />{current.length} selected; the rules say 3.</p>}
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
  const summary = sinceLastTime(game);
  return (
    <div className="animate-rise space-y-4">
      <h2 className="font-display text-3xl font-black">Dawn</h2>
      {summary && <SinceCard summary={summary} />}
    </div>
  );
}

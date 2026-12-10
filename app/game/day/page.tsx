"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { VoteCounter } from "@/components/day/VoteCounter";
import { GameAlerts } from "@/components/grimoire/GameAlerts";
import { Button } from "@/components/ui/Button";
import { PlayerPicker } from "@/components/ui/PlayerPicker";
import { Sheet } from "@/components/ui/Sheet";
import { toast } from "@/components/ui/Toast";
import { aliveCount, kill, votesNeeded, type ActionResult } from "@/lib/game/actions";
import {
  blockInfo,
  copilTrigger,
  endDay,
  lockVote,
  nominate,
  primarWinsWithoutExecution,
  shotOutcome,
  vanatorShoot,
  type NominationStatus,
  type ShotOutcome,
} from "@/lib/game/day";
import type { GameState, Nomination } from "@/lib/game/types";
import { useGameStore, useMounted } from "@/store/game";

type SheetState =
  | { kind: "nominate"; nominator: string | null }
  | { kind: "vote"; index: number }
  | { kind: "shoot"; result: { targetId: string; outcome: ShotOutcome } | null }
  | { kind: "end" }
  | null;

const STATUS: Record<NominationStatus, { label: string; cls: string }> = {
  open: { label: "Voting…", cls: "bg-good-tint text-good" },
  "on-the-block": { label: "On the block", cls: "bg-evil text-on-fill" },
  tied: { label: "Tied", cls: "bg-dark text-card" },
  "not-enough": { label: "Not enough", cls: "bg-line text-muted" },
  outvoted: { label: "Outvoted", cls: "bg-line text-muted" },
};

export default function DayPage() {
  const router = useRouter();
  const mounted = useMounted();
  const { game, history, undo, act } = useGameStore();
  const [sheet, setSheet] = useState<SheetState>(null);

  if (!mounted) return null;
  if (!game || game.phase.kind !== "day")
    return (
      <main className="mx-auto max-w-md p-6 text-center">
        <p className="mb-4">It isn&rsquo;t day right now.</p>
        <Link href="/game" className="font-bold text-good underline">
          Back to the Grimoire
        </Link>
      </main>
    );

  const day = game.phase.number;
  const { players, nominations } = game;
  const info = blockInfo(game);
  const name = (id: string | null) => players.find((p) => p.id === id)?.name ?? "?";
  const alive = aliveCount(game);
  const run = (fn: (g: GameState) => ActionResult) => {
    const w = act(fn);
    w.forEach((x) => toast(x, "warn"));
    return w;
  };
  // Vânători who still have their shot (the Amețit-as-Vânător too: their shot just does nothing).
  const shooters = players.filter(
    (p) =>
      (p.roleId === "vanator" || (p.roleId === "ametit" && p.shownRoleId === "vanator")) &&
      !p.reminders.some((r) => r.id === "putere-folosita"),
  );
  const shooter = shooters.find((p) => p.alive) ?? shooters[0];

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col">
      <header className="flex shrink-0 items-center gap-1 border-b border-line px-1 pt-[env(safe-area-inset-top)]">
        <Link href="/game" className="min-h-11 rounded-lg px-3 py-2.5 text-sm font-bold text-good">
          ‹ Grimoire
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-center font-display text-2xl font-black">☀ Day {day}</h1>
        <button
          disabled={!history.length}
          onClick={() => {
            const u = undo();
            if (u) toast(`Undid: ${u}`);
          }}
          className="min-h-11 px-3 text-sm font-bold text-good disabled:opacity-30"
        >
          ↶ Undo
        </button>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <section className="mb-3 grid grid-cols-4 gap-1 rounded-lg border border-line bg-card px-1 py-2 text-center">
          <Stat label="Alive">
            {alive}
            <span className="text-sm text-muted">/{players.length}</span>
          </Stat>
          <Stat label="Votes needed">{votesNeeded(game)}</Stat>
          <Stat label="Highest">{info.highest || "–"}</Stat>
          <Stat label="On the block">
            <span className={`block truncate text-base ${info.onBlock ? "text-evil" : "text-muted"}`}>
              {info.onBlock ? name(info.onBlock) : "nobody"}
            </span>
          </Stat>
        </section>
        {info.highest > 0 && (
          <p className="mb-3 text-center text-sm text-muted">
            The next nominee needs <b className="text-ink">{info.nextNeeds}</b> votes to go on the block.
          </p>
        )}

        {game.dayOver && (
          <p className="mb-3 rounded-lg bg-evil px-3 py-2 font-bold text-on-fill">
            The Copil&rsquo;s power ended the day. No more nominations; end the day.
          </p>
        )}

        {nominations.length === 0 ? (
          <p className="py-8 text-center text-muted">No nominations yet today.</p>
        ) : (
          <ol className="space-y-2">
            {nominations.map((n, i) => (
              <NominationCard
                key={i}
                n={n}
                status={info.statuses[i]}
                name={name}
                onOpen={() => setSheet({ kind: "vote", index: i })}
                onSpion={() => run((g) => copilTrigger(g, i))}
              />
            ))}
          </ol>
        )}
      </main>

      <footer className="shrink-0 space-y-2 border-t border-line bg-paper px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <Button className="min-h-14 text-lg" onClick={() => setSheet({ kind: "nominate", nominator: null })}>
          New nomination
        </Button>
        <div className="flex gap-2">
          {shooter && (
            <Button variant="secondary" className="flex-1" onClick={() => setSheet({ kind: "shoot", result: null })}>
              Vânător shoots
            </Button>
          )}
          <Button variant="secondary" className="flex-1" onClick={() => setSheet({ kind: "end" })}>
            End day
          </Button>
        </div>
      </footer>

      {/* New nomination: nominator, then nominee */}
      <Sheet
        open={sheet?.kind === "nominate"}
        onClose={() => setSheet(null)}
        title={sheet?.kind === "nominate" && sheet.nominator ? `${name(sheet.nominator)} nominates…` : "Who nominates?"}
      >
        {sheet?.kind === "nominate" && (
          <>
            {sheet.nominator && (
              <button className="mb-3 min-h-11 font-bold text-good" onClick={() => setSheet({ kind: "nominate", nominator: null })}>
                ‹ Change nominator
              </button>
            )}
            <PlayerPicker
              players={players}
              selected={sheet.nominator ? [sheet.nominator] : []}
              awake={[]}
              onTap={(id) => {
                if (!sheet.nominator) return setSheet({ kind: "nominate", nominator: id });
                const nominator = sheet.nominator;
                run((g) => nominate(g, nominator, id));
                const after = useGameStore.getState().game;
                const last = after?.nominations.at(-1);
                const index = (after?.nominations.length ?? 1) - 1;
                if (last?.copil === "executed") {
                  toast(`Copil: ${name(nominator)} is voted out. The day is over.`, "warn");
                  setSheet(null);
                } else setSheet({ kind: "vote", index });
              }}
            />
          </>
        )}
      </Sheet>

      {/* Vote counter */}
      <Sheet
        open={sheet?.kind === "vote"}
        onClose={() => setSheet(null)}
        title={sheet?.kind === "vote" ? `Vote on ${name(nominations[sheet.index]?.nominee ?? null)}` : ""}
      >
        {sheet?.kind === "vote" && (
          <VoteCounter
            key={sheet.index}
            game={game}
            index={sheet.index}
            run={run}
            onLock={() => {
              const i = sheet.index;
              run((g) => lockVote(g, i));
              const g = useGameStore.getState().game!;
              const st = blockInfo(g).statuses[i];
              toast(
                st === "on-the-block"
                  ? `${name(g.nominations[i].nominee)} is on the block`
                  : st === "tied"
                    ? "Tied: nobody is on the block"
                    : "Not enough votes",
              );
              setSheet(null);
            }}
          />
        )}
      </Sheet>

      {/* Vânător */}
      <Sheet
        open={sheet?.kind === "shoot"}
        onClose={() => setSheet(null)}
        title={`Vânător${shooter ? ` (${shooter.name})` : ""} shoots`}
      >
        {sheet?.kind === "shoot" &&
          (sheet.result ? (
            <ShotResult
              result={sheet.result}
              name={name}
              onKillAnyway={() => {
                const t = sheet.result!.targetId;
                run((g) => kill(g, t, "vânător"));
                setSheet(null);
              }}
              onClose={() => setSheet(null)}
            />
          ) : shooter ? (
            <>
              <p className="mb-3 text-sm text-muted">Tap the player they point at. Their one shot is used whatever happens.</p>
              <PlayerPicker
                players={players}
                selected={[]}
                awake={[]}
                onTap={(targetId) => {
                  const outcome = shotOutcome(game, shooter.id, targetId);
                  run((g) => vanatorShoot(g, shooter.id, targetId));
                  // A winning shot: close the sheet so the win screen isn't left under it (it gives the reason).
                  if (useGameStore.getState().game?.pendingWin) setSheet(null);
                  else setSheet({ kind: "shoot", result: { targetId, outcome } });
                }}
              />
            </>
          ) : null)}
      </Sheet>

      {/* End of day */}
      <Sheet open={sheet?.kind === "end"} onClose={() => setSheet(null)} title={`End day ${day}?`}>
        {sheet?.kind === "end" && (
          <EndDay
            game={game}
            onBlock={info.onBlock}
            name={name}
            onEnd={(executeId) => {
              run((g) => endDay(g, executeId));
              setSheet(null);
              toast(`Night ${day + 1} started`);
              router.push("/game/night");
            }}
          />
        )}
      </Sheet>

      <GameAlerts />
    </div>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs leading-tight font-black tracking-wide text-muted uppercase">{label}</p>
      <p className="font-display text-2xl leading-tight font-black">{children}</p>
    </div>
  );
}

const COPIL_NOTE: Record<NonNullable<Nomination["copil"]>, string> = {
  executed: "Copil: the nominator was a Cetățean and is voted out. The day is over.",
  spion: "Copil: nominated by the Spion, who may count as a Cetățean. Your call.",
  "no-effect": "Copil: the nominator isn't a Cetățean, so nothing happens. The power is spent.",
  powerless: "Copil: Otrăvit or Amețit, so nothing happens. The power is spent.",
};

function NominationCard({
  n,
  status,
  name,
  onOpen,
  onSpion,
}: {
  n: Nomination;
  status: NominationStatus;
  name: (id: string) => string;
  onOpen: () => void;
  onSpion: () => void;
}) {
  const s = n.copil === "executed" ? { label: "Copil", cls: "bg-evil text-on-fill" } : STATUS[status];
  return (
    <li className="rounded-lg border border-line bg-card">
      <button onClick={onOpen} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm text-muted">{name(n.nominator)} nominated</span>
          <span className="block truncate font-display text-xl font-bold">{name(n.nominee)}</span>
        </span>
        <span className="text-right">
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-black ${s.cls}`}>{s.label}</span>
          {n.copil !== "executed" && (
            <span className="block text-sm">
              <b>{n.votes}</b>
              {n.locked && <span className="text-muted"> / {n.needed}</span>}
              <span className="text-muted"> votes</span>
            </span>
          )}
        </span>
      </button>
      {n.copil && (
        <div className="border-t border-line px-3 py-2 text-sm">
          <p className={n.copil === "executed" || n.copil === "spion" ? "text-evil" : "text-muted"}>{COPIL_NOTE[n.copil]}</p>
          {n.copil === "spion" && (
            <Button variant="evil" className="mt-2" onClick={onSpion}>
              Trigger anyway (Spion): vote out {name(n.nominator)}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function ShotResult({
  result,
  name,
  onKillAnyway,
  onClose,
}: {
  result: { targetId: string; outcome: ShotOutcome };
  name: (id: string) => string;
  onKillAnyway: () => void;
  onClose: () => void;
}) {
  const t = name(result.targetId);
  const text = {
    kills: `${t} was the Bau-bau and dies.`,
    mistic: `${t} is the Mistic, who may register as the Mafiot. By default nothing happens.`,
    nothing: `${t} isn't the Mafiot. Nothing happens.`,
    powerless: `Nothing happens: the Vânător is Otrăvit or the Amețit.`,
  }[result.outcome];
  return (
    <div className="space-y-3">
      <p className="text-lg font-bold">{text}</p>
      <p className="text-sm text-muted">The Vânător&rsquo;s shot is used.</p>
      {result.outcome === "mistic" && (
        <Button variant="evil" onClick={onKillAnyway}>
          Kill anyway (Mistic may register as Mafiot)
        </Button>
      )}
      <Button variant="secondary" onClick={onClose}>
        Close
      </Button>
    </div>
  );
}

function EndDay({
  game,
  onBlock,
  name,
  onEnd,
}: {
  game: GameState;
  onBlock: string | null;
  name: (id: string | null) => string;
  onEnd: (executeId: string | null) => void;
}) {
  const night = game.phase.kind === "day" ? game.phase.number + 1 : 1;
  const already = game.executedToday;
  const primar = !already && primarWinsWithoutExecution(game);
  return (
    <div className="space-y-3">
      {already && (
        <p>
          Already voted out today: <b>{name(already)}</b>.
        </p>
      )}
      {onBlock ? (
        <p className="text-lg">
          On the block: <b className="font-display text-2xl text-evil">{name(onBlock)}</b>
        </p>
      ) : (
        <p className="text-lg">{already ? "Nobody else is on the block." : "Nobody is on the block: no one is voted out."}</p>
      )}
      {onBlock && already && (
        <p className="rounded-lg border border-evil/30 bg-evil-tint px-3 py-2 text-sm text-evil">
          ⚠ Only one player can be voted out per day by the rules. You can still vote out {name(onBlock)}.
        </p>
      )}
      {primar && (
        <p className="rounded-lg bg-good px-3 py-2 font-bold text-on-fill">
          {onBlock ? "If no one is voted out: " : ""}Primar: Buni win by the rules.
        </p>
      )}
      <div className="space-y-2 pt-1">
        {onBlock && (
          <Button variant="evil" onClick={() => onEnd(onBlock)}>
            Vote out {name(onBlock)} &amp; start night {night}
          </Button>
        )}
        <Button variant={onBlock ? "secondary" : "primary"} onClick={() => onEnd(null)}>
          {onBlock ? "No one voted out, start night " : "Start night "}
          {night}
        </Button>
      </div>
    </div>
  );
}

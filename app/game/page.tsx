"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Gavel, ListOrdered, Menu as MenuIcon, Moon, ScrollText, Sun } from "lucide-react";
import { Circle } from "@/components/grimoire/Circle";
import { GameAlerts } from "@/components/grimoire/GameAlerts";
import { ActionBar, GameHeader, IconButton, PrimaryAction } from "@/components/grimoire/GameChrome";
import { LogList } from "@/components/grimoire/LogList";
import { PlayerList } from "@/components/grimoire/PlayerList";
import { PlayerSheet } from "@/components/grimoire/PlayerSheet";
import { SinceCard } from "@/components/grimoire/SinceCard";
import { Button } from "@/components/ui/Button";
import { ConfirmSheet, Sheet } from "@/components/ui/Sheet";
import { runAction } from "@/components/ui/Toast";
import { REMINDER_LABELS } from "@/lib/data/roles";
import {
  aliveCount,
  expiringOnNextPhase,
  nextPhase,
  nextPhaseOf,
  phaseLabel,
  votesNeeded,
} from "@/lib/game/actions";
import { sinceLastTime } from "@/lib/game/summary";
import { declareWinner } from "@/lib/game/win";
import { useGameStore, useMounted } from "@/store/game";

const LIST_ABOVE = 12;

export default function GamePage() {
  const router = useRouter();
  const mounted = useMounted();
  const { game, blur, toggleBlur, apply, wakeLock, redTint, seenSummary, textSize, setPrefs } = useGameStore();
  const [view, setView] = useState<"circle" | "list" | null>(null);
  const [tapped, setTapped] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"menu" | "next" | "recap" | null>(null);

  if (!mounted) return null;
  if (!game)
    return (
      <main className="mx-auto max-w-md p-6 text-center">
        <p className="mb-4">There&rsquo;s no game in progress.</p>
        <Link href="/" className="font-bold text-good underline">
          Back to start
        </Link>
      </main>
    );

  const { players, phase } = game;
  const mode = view ?? (players.length > LIST_ABOVE ? "list" : "circle");
  const night = phase.kind === "night";
  const next = nextPhaseOf(phase);
  const nextLabel = phaseLabel(next);
  const expiring = expiringOnNextPhase(game);
  const executed = players.find((p) => p.id === game.executedToday);
  const alive = aliveCount(game);
  const summary = sinceLastTime(game);
  // The recap opens by itself once at the start of each day, and from the header any time.
  const recapOpen =
    !!summary &&
    (sheet === "recap" || (phase.kind === "day" && seenSummary !== phaseLabel(phase) && !game.winner && !game.pendingWin));
  const closeRecap = () => {
    setPrefs({ seenSummary: phaseLabel(phase) });
    setSheet(null);
  };

  const stats = (row: boolean) => (
    <div className={`pointer-events-none text-center ${row ? "flex w-full items-end justify-around" : ""}`}>
      <Stat label="Alive">
        {alive}
        <span className="text-lg text-muted">/{players.length}</span>
      </Stat>
      <Stat label="Votes needed">{votesNeeded(game)}</Stat>
      {executed && (
        <p className={row ? "mb-1 text-sm" : "mt-2 text-sm"}>
          <span className="text-muted">Voted out today:</span> <b>{executed.name}</b>
        </p>
      )}
    </div>
  );

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col">
      <GameHeader
        back={{ href: "/", label: "Home" }}
        title={
          <>
            {night ? <Moon aria-hidden className="size-5 shrink-0" /> : <Sun aria-hidden className="size-5 shrink-0" />}
            {phaseLabel(phase)}
          </>
        }
      >
        {summary && (
          <IconButton label="Since last time" onClick={() => setSheet("recap")}>
            <ScrollText aria-hidden className="size-5" />
          </IconButton>
        )}
        {night && (
          <IconButton label="Night script" onClick={() => router.push("/game/night")}>
            <ListOrdered aria-hidden className="size-5" />
          </IconButton>
        )}
        {phase.kind === "day" && (
          <IconButton label="Day tools" onClick={() => router.push("/game/day")}>
            <Gavel aria-hidden className="size-5" />
          </IconButton>
        )}
        <IconButton label="Menu" onClick={() => setSheet("menu")}>
          <MenuIcon aria-hidden className="size-5" />
        </IconButton>
      </GameHeader>

      <main className={`min-h-0 flex-1 ${mode === "circle" ? "p-3" : "overflow-y-auto px-4 py-3"}`}>
        {mode === "circle" ? (
          <Circle players={players} blur={blur} onTap={setTapped} center={stats(false)} />
        ) : (
          <>
            <div className="mb-3 rounded-lg border border-line bg-card px-2 py-2">{stats(true)}</div>
            <PlayerList players={players} blur={blur} onTap={setTapped} />
          </>
        )}
      </main>

      <ActionBar>
        <PrimaryAction onClick={() => setSheet("next")}>Start {nextLabel.toLowerCase()}</PrimaryAction>
      </ActionBar>

      <PlayerSheet playerId={tapped} onClose={() => setTapped(null)} />

      <ConfirmSheet
        open={sheet === "next"}
        onClose={() => setSheet(null)}
        title={`Start ${nextLabel.toLowerCase()}?`}
        confirmLabel={`Start ${nextLabel.toLowerCase()}`}
        onConfirm={() => {
          runAction(nextPhase);
          if (next.kind === "night") router.push("/game/night");
        }}
      >
        <ul className="list-disc space-y-1 pl-5">
          {expiring.map((e, i) => (
            <li key={i}>
              Remove <b>{REMINDER_LABELS[e.reminderId]}</b> from {e.player.name}
            </li>
          ))}
          {next.kind === "day" && game.nominations.length > 0 && <li>Clear {game.nominations.length} nominations</li>}
          {next.kind === "day" && executed && <li>Clear who was voted out ({executed.name})</li>}
        </ul>
        {expiring.length === 0 && !(next.kind === "day" && (executed || game.nominations.length)) && (
          <p className="text-muted">Nothing will be cleared.</p>
        )}
      </ConfirmSheet>

      <Sheet open={recapOpen} onClose={closeRecap} title={`Since last time · Night ${summary?.night ?? ""}`}>
        {summary && <SinceCard summary={summary} />}
        <Button className="mt-4" onClick={closeRecap}>
          Got it
        </Button>
      </Sheet>

      <Sheet open={sheet === "menu"} onClose={() => setSheet(null)} title="Game">
        <section className="mb-5 space-y-2">
          <Toggle label="Hide roles" hint="Names only on the Grimoire" on={blur} onChange={toggleBlur} />
          <div className="flex min-h-12 items-center gap-3 rounded-lg border border-line bg-card py-1 pr-1 pl-3">
            <span className="flex-1 font-bold">Text size</span>
            {(["normal", "large", "xl"] as const).map((t) => (
              <button
                key={t}
                aria-pressed={textSize === t}
                onClick={() => setPrefs({ textSize: t })}
                className={`min-h-11 rounded-md px-2.5 text-sm font-bold ${textSize === t ? "bg-dark text-card" : "text-muted"}`}
              >
                {{ normal: "Normal", large: "Large", xl: "Extra large" }[t]}
              </button>
            ))}
          </div>
          <Toggle
            label="Circle view"
            hint="Off: list (the default above 12 players)"
            on={mode === "circle"}
            onChange={(v) => setView(v ? "circle" : "list")}
          />
          <Toggle label="Keep screen on" hint="During the game" on={wakeLock} onChange={(v) => setPrefs({ wakeLock: v })} />
          <Toggle label="Red tint at night" hint="For very dark rooms" on={redTint} onChange={(v) => setPrefs({ redTint: v })} />
          <div className="flex gap-2 pt-1">
            <Link href="/roles" className="grid min-h-11 flex-1 place-items-center rounded-lg border border-line bg-card font-bold">
              Roles
            </Link>
            <Link href="/about" className="grid min-h-11 flex-1 place-items-center rounded-lg border border-line bg-card font-bold">
              Rules &amp; about
            </Link>
          </div>
        </section>
        <section className="mb-5">
          <h3 className="mb-2 text-xs font-black tracking-wider text-muted uppercase">Declare winner</h3>
          <p className="mb-2 text-sm text-muted">For a win the app can&rsquo;t detect. You&rsquo;ll confirm it on the next screen.</p>
          <div className="flex gap-2">
            {(["good", "evil"] as const).map((t) => (
              <Button
                key={t}
                variant={t === "good" ? "primary" : "evil"}
                className="flex-1"
                onClick={() => {
                  setSheet(null);
                  apply((g) => declareWinner(g, t));
                }}
              >
                {t === "good" ? "Buni win" : "Răii win"}
              </Button>
            ))}
          </div>
        </section>
        <h3 className="mb-2 text-xs font-black tracking-wider text-muted uppercase">Game log</h3>
        <LogList log={game.log} />
      </Sheet>

      <GameAlerts />
    </div>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-1">
      <p className="text-xs font-black tracking-wider text-muted uppercase">{label}</p>
      <p className="text-3xl leading-none font-black">{children}</p>
    </div>
  );
}

function Toggle({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex min-h-12 w-full items-center gap-3 rounded-lg border border-line bg-card px-3 text-left"
    >
      <span className="flex-1">
        <span className="block font-bold">{label}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      <span className={`flex h-7 w-12 items-center rounded-full p-1 ${on ? "justify-end bg-good" : "bg-line"}`}>
        <span className="size-5 rounded-full bg-card" />
      </span>
    </button>
  );
}

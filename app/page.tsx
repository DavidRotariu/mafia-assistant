"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmSheet } from "@/components/ui/Sheet";
import { useGameStore, useMounted } from "@/store/game";

export default function Home() {
  const router = useRouter();
  const mounted = useMounted();
  const { game, newGame, resetGame, setLastNames } = useGameStore();
  const hasGame = mounted && game !== null;
  const over = hasGame ? game.winner : undefined;
  const [confirm, setConfirm] = useState<"new" | "delete" | null>(null);

  const startNew = () => {
    newGame();
    router.push("/setup/players");
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-[max(env(safe-area-inset-top),1.5rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)]">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <h1 className="font-display text-6xl font-black text-evil">Mafia</h1>
        <p className="mt-1 text-sm font-black tracking-[0.35em] text-muted uppercase">Narator</p>
        {over && (
          <p className={`mt-8 rounded-full px-5 py-2 font-display text-xl font-bold text-white ${over === "good" ? "bg-good" : "bg-evil"}`}>
            Game over: {over === "good" ? "Buni" : "Răii"} won
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3">
        {over && game && (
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
            <Button variant="secondary" onClick={() => router.push("/game")}>
              Review last game
            </Button>
          </>
        )}
        {hasGame && !over && (
          <Button onClick={() => router.push(game.phase.kind === "setup" ? "/setup/players" : "/game")}>
            Continue game
          </Button>
        )}
        <Button variant={hasGame ? "secondary" : "primary"} onClick={() => (hasGame ? setConfirm("new") : startNew())}>
          New game
        </Button>
        {hasGame && (
          <Button variant="danger" onClick={() => setConfirm("delete")}>
            Delete game
          </Button>
        )}
      </div>

      <ConfirmSheet
        open={confirm === "new"}
        onClose={() => setConfirm(null)}
        title="Start a new game?"
        confirmLabel="Start new game"
        danger
        onConfirm={startNew}
      >
        <p>The saved game will be deleted. The player names are kept for &ldquo;Use last players&rdquo;.</p>
      </ConfirmSheet>
      <ConfirmSheet
        open={confirm === "delete"}
        onClose={() => setConfirm(null)}
        title="Delete the saved game?"
        confirmLabel="Delete game"
        danger
        onConfirm={resetGame}
      >
        <p>This can&rsquo;t be undone. The player names are kept for &ldquo;Use last players&rdquo;.</p>
      </ConfirmSheet>
    </main>
  );
}

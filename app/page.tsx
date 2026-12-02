"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import { useGameStore } from "@/store/game";

// True only on the client, so the saved game (localStorage) never causes a hydration mismatch.
const useMounted = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

export default function Home() {
  const router = useRouter();
  const mounted = useMounted();
  const { game, newGame, resetGame } = useGameStore();
  const hasGame = mounted && game !== null;

  const startNew = () => {
    if (hasGame && !confirm("Începi un joc nou? Jocul salvat va fi șters.")) return;
    newGame();
    router.push("/setup/players");
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-[max(env(safe-area-inset-top),1.5rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)]">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <h1 className="font-display text-6xl font-black text-evil">Mafia</h1>
        <p className="mt-1 text-sm font-black tracking-[0.35em] text-muted uppercase">Narator</p>
      </div>

      <div className="flex flex-col gap-3">
        {hasGame && <Button onClick={() => router.push("/game")}>Continuă jocul</Button>}
        <Button variant={hasGame ? "secondary" : "primary"} onClick={startNew}>
          Joc nou
        </Button>
        {hasGame && (
          <Button variant="danger" onClick={() => confirm("Ștergi jocul salvat? Nu se poate anula.") && resetGame()}>
            Șterge jocul
          </Button>
        )}
      </div>
    </main>
  );
}

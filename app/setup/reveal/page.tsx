"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SetupShell } from "@/components/setup/SetupShell";
import { Button } from "@/components/ui/Button";
import { RoleCard } from "@/components/ui/RoleCard";
import { ROLES_BY_ID } from "@/lib/data/roles";
import { startFirstNight } from "@/lib/game/setup";
import { useGameStore } from "@/store/game";

export default function RevealPage() {
  const router = useRouter();
  const { game, apply } = useGameStore();
  // Reveal progress is local on purpose: it isn't game state and shouldn't be undoable.
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);

  const players = game?.players ?? [];
  const player = players[index];
  const done = index >= players.length;
  const needsExtras = players.some((p) => p.roleId === "ametit" || p.roleId === "profet");
  // The Amețit sees their fake Cetățean card.
  const cardId = player?.roleId === "ametit" ? player.shownRoleId : player?.roleId;
  const role = cardId ? ROLES_BY_ID[cardId] : undefined;

  const start = () => {
    apply(startFirstNight);
    router.push("/game/night");
  };

  if (shown && player)
    return (
      <div className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col bg-paper px-4 pt-[max(env(safe-area-inset-top),1.5rem)] pb-[max(env(safe-area-inset-bottom),1rem)]">
        <p className="mb-3 text-center text-sm text-muted">{player.name}, your role is</p>
        <div className="flex flex-1 items-center overflow-y-auto">
          <div className="w-full">
            {role ? (
              <RoleCard role={role} size="large" />
            ) : (
              <p className="text-center">No role assigned. Ask the Narrator.</p>
            )}
          </div>
        </div>
        <Button
          className="mt-4 min-h-16 text-lg"
          onClick={() => {
            setShown(false);
            setIndex(index + 1);
          }}
        >
          Hide
        </Button>
      </div>
    );

  return (
    <SetupShell
      step={4}
      title="Show roles"
      back={needsExtras ? "/setup/extras" : "/setup/roles"}
      hideNav={!done}
      footer={
        done ? (
          <Button className="min-h-16 text-lg" onClick={start}>
            Start night 1
          </Button>
        ) : (
          <>
            <Button className="min-h-16 text-lg" onClick={() => setShown(true)}>
              Show my role
            </Button>
            <Button variant="secondary" onClick={() => setIndex(players.length)}>
              Skip reveal
            </Button>
          </>
        )
      }
    >
      <div className="flex min-h-[50dvh] flex-col items-center justify-center text-center">
        {done ? (
          <>
            <p className="font-display text-3xl font-bold">Everyone knows their role.</p>
            <p className="mt-2 text-muted">Take the phone back and start the first night.</p>
            {index > 0 && (
              <button className="mt-6 min-h-11 font-bold text-good underline" onClick={() => setIndex(0)}>
                Show roles again from the start
              </button>
            )}
          </>
        ) : (
          <>
            <p className="text-sm font-bold tracking-wider text-muted uppercase">
              Player {index + 1} of {players.length}
            </p>
            <p className="mt-3 text-lg">Pass the phone to</p>
            <p className="font-display text-5xl font-black break-words text-ink">{player?.name}</p>
          </>
        )}
      </div>
    </SetupShell>
  );
}

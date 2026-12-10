"use client";

import { useEffect } from "react";
import { useGameStore, useMounted } from "@/store/game";

/** Keep the screen awake while `on`; re-acquired when the app returns to the foreground. Ignored where unsupported. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    const acquire = async () => {
      try {
        const l = await navigator.wakeLock.request("screen");
        if (stopped) l.release();
        else lock = l;
      } catch {
        // Denied (e.g. battery saver): the screen just sleeps as usual.
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") acquire();
    };
    acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release();
    };
  }, [on]);
}

/**
 * Mounted once in the root layout, so it covers every page (Roles and About mid-game too): night theme on <html>
 * (so sheets switch as well), Dim and red-tint overlays at night, and the wake lock during a game.
 */
export function GameEnvironment() {
  const mounted = useMounted();
  const { game, wakeLock, dim, redTint } = useGameStore();
  const night = mounted && game?.phase.kind === "night" && !game.winner;
  useWakeLock(mounted && !!game && game.phase.kind !== "setup" && !game.winner && wakeLock);

  useEffect(() => {
    document.documentElement.classList.toggle("theme-night", night);
    return () => document.documentElement.classList.remove("theme-night");
  }, [night]);

  if (!night) return null;
  return (
    <>
      {redTint && <div aria-hidden className="pointer-events-none fixed inset-0 z-[200] bg-night-red mix-blend-multiply" />}
      {dim > 0 && (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-[201] bg-black" style={{ opacity: Math.min(dim, 0.7) }} />
      )}
    </>
  );
}

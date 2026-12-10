"use client";

import { EyeOff } from "lucide-react";
import { useEffect } from "react";
import { create } from "zustand";
import { TEXT_SCALE, useGameStore, useMounted } from "@/store/game";

/** Privacy veil over the whole app. UI only: not saved, not undoable. */
export const useVeil = create<{ on: boolean }>(() => ({ on: false }));
const LONG_PRESS_MS = 600;

/**
 * During a game: veil the screen when the app goes to the background (it stays until tapped), and toggle the veil
 * with a ~600 ms long press anywhere.
 */
function usePrivacy(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const onHide = () => {
      if (document.visibilityState === "hidden") useVeil.setState({ on: true });
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    let start: { x: number; y: number } | null = null;
    // After a long press, the click that ends it must not reach whatever is under the finger.
    let swallow = false;
    const cancel = () => {
      clearTimeout(timer);
      start = null;
      if (swallow) setTimeout(() => (swallow = false), 400);
    };
    const onClick = (e: MouseEvent) => {
      if (!swallow) return;
      swallow = false;
      e.stopPropagation();
      e.preventDefault();
    };
    const onDown = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      start = { x: e.clientX, y: e.clientY };
      timer = setTimeout(() => {
        start = null;
        useVeil.setState((v) => ({ on: !v.on }));
        try {
          navigator.vibrate?.(30);
        } catch {
          // unsupported
        }
        swallow = true;
      }, LONG_PRESS_MS);
    };
    const onMove = (e: PointerEvent) => {
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel();
    };
    // A long press would otherwise open the browser's context menu (links, images).
    const noMenu = (e: Event) => e.preventDefault();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", cancel, true);
    window.addEventListener("pointercancel", cancel, true);
    window.addEventListener("contextmenu", noMenu);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("click", onClick, true);
      cancel();
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", cancel, true);
      window.removeEventListener("pointercancel", cancel, true);
      window.removeEventListener("contextmenu", noMenu);
    };
  }, [active]);
}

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
  const { game, wakeLock, dim, redTint, textSize } = useGameStore();
  const veil = useVeil((v) => v.on);
  const night = mounted && game?.phase.kind === "night" && !game.winner;
  const playing = mounted && !!game && game.phase.kind !== "setup" && !game.winner;
  useWakeLock(playing && wakeLock);
  usePrivacy(playing);

  useEffect(() => {
    document.documentElement.style.fontSize = `${TEXT_SCALE[textSize] * 100}%`;
  }, [textSize]);
  useEffect(() => {
    // No text selection or iOS callout from long presses during a game.
    document.documentElement.classList.toggle("select-none", playing);
  }, [playing]);

  useEffect(() => {
    document.documentElement.classList.toggle("theme-night", night);
    return () => document.documentElement.classList.remove("theme-night");
  }, [night]);

  return (
    <>
      {playing && veil && (
        <button
          onClick={() => useVeil.setState({ on: false })}
          className="animate-fade-in fixed inset-0 z-[180] flex flex-col items-center justify-center gap-3 bg-paper/70 text-ink backdrop-blur-2xl"
        >
          <EyeOff aria-hidden className="size-10 text-muted" />
          <span className="font-display text-2xl font-black">Hidden</span>
          <span className="text-sm text-muted">Tap to show · long press anywhere to hide again</span>
        </button>
      )}
      {night && <NightOverlays redTint={redTint} dim={dim} />}
    </>
  );
}

function NightOverlays({ redTint, dim }: { redTint: boolean; dim: number }) {
  return (
    <>
      {redTint && <div aria-hidden className="pointer-events-none fixed inset-0 z-[200] bg-night-red mix-blend-multiply" />}
      {dim > 0 && (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-[201] bg-black" style={{ opacity: Math.min(dim, 0.7) }} />
      )}
    </>
  );
}

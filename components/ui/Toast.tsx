"use client";

import { TriangleAlert } from "lucide-react";
import { create } from "zustand";
import type { ActionResult } from "@/lib/game/actions";
import type { GameState } from "@/lib/game/types";
import { useGameStore } from "@/store/game";

type Tone = "info" | "warn";
type Item = { id: number; text: string; tone: Tone; undo?: () => void };

const useToasts = create<{ items: Item[] }>(() => ({ items: [] }));
let nextId = 0;

const dismiss = (id: number) => useToasts.setState((s) => ({ items: s.items.filter((t) => t.id !== id) }));

/**
 * Non-blocking message just above the bottom action bar (thumb reach for its Undo). Action toasts pass `undo` and get
 * an inline Undo button; they and warnings stay ~5 s, plain notes 2.5 s.
 */
export function toast(text: string, tone: Tone = "info", undo?: () => void) {
  const id = ++nextId;
  useToasts.setState((s) => ({ items: [...s.items.slice(-2), { id, text, tone, undo }] }));
  setTimeout(() => dismiss(id), tone === "warn" ? 6000 : undo ? 5000 : 2500);
}

export function Toaster() {
  const items = useToasts((s) => s.items);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] z-[100] mx-auto flex max-w-md flex-col gap-2 px-4"
    >
      {items.map((t) => (
        <div
          key={t.id}
          className={`animate-rise flex items-center gap-2 rounded-lg py-1 pl-4 text-sm font-bold shadow-lg ${t.undo ? "pr-1" : "pr-4"} ${
            t.tone === "warn" ? "border border-evil/40 bg-evil-tint text-evil" : "bg-dark text-card"
          }`}
        >
          <span className="min-w-0 flex-1 py-1.5">
            {t.tone === "warn" && <TriangleAlert aria-hidden className="mr-1 inline size-4 shrink-0 align-[-0.15em]" />}
            {t.text}
          </span>
          {t.undo && (
            <button
              onClick={() => {
                dismiss(t.id);
                t.undo!();
              }}
              className="pointer-events-auto min-h-11 shrink-0 rounded-md px-3 font-black tracking-wide uppercase underline-offset-4 hover:underline"
            >
              Undo
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/** Toast for a game action, with Undo back to before it. `mark` = the undo history length before the action. */
export function actionToast(text: string, mark: number) {
  toast(text, "info", () => {
    const undone = useGameStore.getState().undoTo(mark);
    if (undone) toast(`Undid: ${undone}`);
  });
}

/**
 * Run a game action: warnings as warning toasts, then the log line it wrote as an action toast with Undo
 * (`quiet`: no action toast, e.g. when a sheet opens right away and the toast would sit over its buttons).
 */
export function runAction(fn: (g: GameState) => ActionResult, quiet = false): string[] {
  const before = useGameStore.getState();
  const mark = before.history.length;
  const logLength = before.game?.log.length ?? 0;
  const warnings = before.act(fn);
  warnings.forEach((w) => toast(w, "warn"));
  const log = useGameStore.getState().game?.log ?? [];
  if (!quiet && log.length > logLength) actionToast(log.at(-1)!.text, mark);
  return warnings;
}

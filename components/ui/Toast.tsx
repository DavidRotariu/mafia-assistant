"use client";

import { create } from "zustand";

type Tone = "info" | "warn";
type Item = { id: number; text: string; tone: Tone };

const useToasts = create<{ items: Item[] }>(() => ({ items: [] }));
let nextId = 0;

/** Non-blocking message over the header (which only holds static info), so it never hides stats or seats. Warnings stay longer. */
export function toast(text: string, tone: Tone = "info") {
  const id = ++nextId;
  useToasts.setState((s) => ({ items: [...s.items.slice(-2), { id, text, tone }] }));
  setTimeout(
    () => useToasts.setState((s) => ({ items: s.items.filter((t) => t.id !== id) })),
    tone === "warn" ? 6000 : 2500,
  );
}

export function Toaster() {
  const items = useToasts((s) => s.items);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.25rem)] z-[100] mx-auto flex max-w-md flex-col gap-2 px-4"
    >
      {items.map((t) => (
        <div
          key={t.id}
          className={`rounded-lg px-4 py-2.5 text-sm font-bold shadow-lg ${
            t.tone === "warn" ? "border border-evil/40 bg-evil-tint text-evil" : "bg-dark text-card"
          }`}
        >
          {t.tone === "warn" && "⚠ "}
          {t.text}
        </div>
      ))}
    </div>
  );
}

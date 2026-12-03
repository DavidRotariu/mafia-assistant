"use client";

import { useState } from "react";
import { toast } from "@/components/ui/Toast";
import type { LogEntry } from "@/lib/game/types";

const FILTERS = {
  all: { label: "All", test: () => true },
  deaths: { label: "Deaths", test: (e: LogEntry) => /was killed|was executed|died|was shot|won:/.test(e.text) },
  votes: { label: "Votes", test: (e: LogEntry) => /nominated|^Vote on|Copil|was executed/.test(e.text) },
  night: { label: "Night", test: (e: LogEntry) => e.phase.startsWith("Night") },
} as const;
type Filter = keyof typeof FILTERS;

/** Plain text for sharing (WhatsApp): one "Phase: what happened" line per entry, oldest first. */
export const logText = (log: LogEntry[]) => log.map((e) => `${e.phase}: ${e.text}`).join("\n");

async function copy(text: string) {
  // navigator.clipboard needs a secure context; the phone may load the app over plain http on the LAN.
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  ta.remove();
}

/** The game log grouped by phase, newest first, with filters and "Copy log". */
export function LogList({ log }: { log: LogEntry[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const shown = log.filter(FILTERS[filter].test);
  // Group consecutive entries of the same phase, newest group first.
  const groups: { phase: string; entries: LogEntry[] }[] = [];
  for (const e of [...shown].reverse()) {
    const g = groups.at(-1);
    if (g && g.phase === e.phase) g.entries.push(e);
    else groups.push({ phase: e.phase, entries: [e] });
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {(Object.keys(FILTERS) as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={`min-h-9 rounded-full px-3 text-sm font-bold ${filter === f ? "bg-dark text-card" : "border border-line bg-card"}`}
          >
            {FILTERS[f].label}
          </button>
        ))}
        <button
          onClick={async () => {
            await copy(logText(log));
            toast("Log copied");
          }}
          className="ml-auto min-h-11 rounded-lg px-3 text-sm font-bold text-good"
        >
          Copy log
        </button>
      </div>
      {groups.length === 0 ? (
        <p className="text-muted">Nothing here yet.</p>
      ) : (
        groups.map((g, i) => (
          <section key={i} className="mb-3">
            <h4 className="mb-1 text-[11px] font-black tracking-wider text-muted uppercase">{g.phase}</h4>
            <ul className="divide-y divide-line rounded-lg border border-line bg-card">
              {g.entries.map((e, j) => (
                <li key={j} className="px-3 py-2 text-sm">
                  {e.text}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

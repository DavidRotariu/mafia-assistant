import { Skull } from "lucide-react";
import type { ReactNode } from "react";
import type { SinceLastTime } from "@/lib/game/summary";

/** Dawn / day-start recap: the deaths to announce, big; everything else small underneath. */
export function SinceCard({ summary }: { summary: SinceLastTime }) {
  const { died, poisoned, protected: prot, roleChanges, votedOut } = summary;
  const list = (ps: { name: string }[]) => ps.map((p) => p.name).join(", ");
  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-line bg-paper p-4 text-center">
        <p className="text-xs font-black tracking-wider text-muted uppercase">
          {died.length ? "Announce, without saying how" : `Night ${summary.night}`}
        </p>
        {died.length ? (
          <ul className="mt-1 space-y-1">
            {died.map((p) => (
              <li key={p.id} className="flex items-center justify-center gap-2 font-display text-4xl leading-tight font-black">
                <Skull aria-hidden className="size-8 shrink-0" strokeWidth={2.25} />
                {p.name}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 font-display text-3xl font-black">No one died</p>
        )}
      </section>
      <dl className="divide-y divide-line rounded-xl border border-line bg-card text-sm">
        <Row label="Otrăvit">{poisoned.length ? list(poisoned) : "—"}</Row>
        <Row label="Protejat">{prot.length ? list(prot) : "—"}</Row>
        {roleChanges.map((c) => (
          <Row key={c} label="Role change">
            {c}
          </Row>
        ))}
        {votedOut.map((v) => (
          <Row key={v} label="Voted out yesterday">
            {v}
          </Row>
        ))}
      </dl>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center gap-3 px-3 py-2">
      <dt className="w-24 shrink-0 text-xs font-black tracking-wider text-muted uppercase">{label}</dt>
      <dd className="min-w-0 flex-1 font-bold">{children}</dd>
    </div>
  );
}

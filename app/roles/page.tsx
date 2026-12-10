"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { RoleCard } from "@/components/ui/RoleCard";
import { ROLES, ROLE_TYPES, TYPE_LABELS } from "@/lib/data/roles";

/** Accent-insensitive: "ingrijitor" finds "Îngrijitor". */
const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Role reference: all 22 cards grouped by type, with search (useful mid-game). */
export default function RolesPage() {
  const [q, setQ] = useState("");
  const match = (text: string) => norm(text).includes(norm(q.trim()));
  const shown = ROLES.filter((r) => !q.trim() || match(`${r.name} ${r.power} ${r.example}`));

  return (
    <div className="mx-auto min-h-dvh max-w-md pb-[env(safe-area-inset-bottom)]">
      <PageHeader title="Roles">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search roles, powers…"
          aria-label="Search roles"
          className="min-h-11 w-full rounded-lg border border-line bg-card px-3 text-base outline-none focus:border-good"
        />
      </PageHeader>
      <main className="space-y-8 px-4 py-5">
        {shown.length === 0 && <p className="text-center text-muted">No role matches &ldquo;{q}&rdquo;.</p>}
        {ROLE_TYPES.map((type) => {
          const roles = shown.filter((r) => r.type === type);
          if (!roles.length) return null;
          return (
            <section key={type} className="space-y-3">
              <h2 className="font-display text-2xl font-black">{TYPE_LABELS[type]}</h2>
              {roles.map((r) => (
                <RoleCard key={r.id} role={r} />
              ))}
            </section>
          );
        })}
      </main>
    </div>
  );
}

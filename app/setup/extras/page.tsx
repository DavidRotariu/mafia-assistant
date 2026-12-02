"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { SetupShell } from "@/components/setup/SetupShell";
import { Button } from "@/components/ui/Button";
import { WarningList } from "@/components/ui/WarningList";
import { ROLES, ROLES_BY_ID } from "@/lib/data/roles";
import { hasFalsMafiot, setFalsMafiot, setShownRole } from "@/lib/game/setup";
import { useGameStore } from "@/store/game";

const SELECT = "min-h-12 w-full rounded-lg border border-line bg-card px-3 text-base";

export default function ExtrasPage() {
  const router = useRouter();
  const { game, apply } = useGameStore();
  const players = game?.players ?? [];
  const roleIds = players.map((p) => p.roleId);
  const ametits = players.filter((p) => p.roleId === "ametit");
  const profet = roleIds.includes("profet");
  const fals = players.find(hasFalsMafiot);
  const falsRole = fals?.roleId ? ROLES_BY_ID[fals.roleId] : undefined;
  const nothingToDo = !!game && !ametits.length && !profet;

  useEffect(() => {
    if (nothingToDo) router.replace("/setup/reveal");
  }, [nothingToDo, router]);

  return (
    <SetupShell
      step={3}
      title="Extras"
      back="/setup/roles"
      footer={<Button onClick={() => router.push("/setup/reveal")}>Continue</Button>}
    >
      <div className="space-y-4">
        {ametits.map((p) => {
          const shownInPlay = !!p.shownRoleId && roleIds.includes(p.shownRoleId);
          return (
            <section key={p.id} className="rounded-lg border border-l-5 border-line border-l-good bg-card p-4">
              <h2 className="mb-1 font-display text-xl font-bold text-good">Amețit</h2>
              <label htmlFor={`ametit-${p.id}`} className="mb-2 block">
                <b>{p.name}</b> is the Amețit. They will think they are:
              </label>
              <select
                id={`ametit-${p.id}`}
                className={SELECT}
                value={p.shownRoleId ?? ""}
                onChange={(e) => apply((g) => ({ ...g, players: setShownRole(g.players, p.id, e.target.value) }))}
              >
                <option value="" disabled>
                  Pick a Cetățean…
                </option>
                {ROLES.filter((r) => r.type === "cetatean").map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                    {roleIds.includes(r.id) ? " (in play)" : ""}
                  </option>
                ))}
              </select>
              {shownInPlay && (
                <div className="mt-2">
                  <WarningList
                    warnings={[`${ROLES_BY_ID[p.shownRoleId!].name} is in play, so the Amețit could be found out.`]}
                  />
                </div>
              )}
            </section>
          );
        })}

        {profet && (
          <section className="rounded-lg border border-l-5 border-line border-l-good bg-card p-4">
            <h2 className="mb-1 font-display text-xl font-bold text-good">Profet</h2>
            <label htmlFor="fals-mafiot" className="mb-2 block">
              Fals Mafiot (shows as Mafiot to the Profet):
            </label>
            <select
              id="fals-mafiot"
              className={SELECT}
              value={fals?.id ?? ""}
              onChange={(e) => apply((g) => ({ ...g, players: setFalsMafiot(g.players, e.target.value) }))}
            >
              <option value="" disabled>
                Pick a player…
              </option>
              {players.map((p) => {
                const r = p.roleId ? ROLES_BY_ID[p.roleId] : undefined;
                return (
                  <option key={p.id} value={p.id}>
                    {p.seat + 1}. {p.name} – {r ? `${r.name}${r.team === "evil" ? " (Răi)" : ""}` : "no role"}
                  </option>
                );
              })}
            </select>
            {falsRole?.team === "evil" && (
              <div className="mt-2">
                <WarningList warnings={[`${fals!.name} is one of the Răi. The Fals Mafiot should be a good player.`]} />
              </div>
            )}
          </section>
        )}
      </div>
    </SetupShell>
  );
}

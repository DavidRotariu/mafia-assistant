"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { SetupShell } from "@/components/setup/SetupShell";
import { Button } from "@/components/ui/Button";
import { RoleCard } from "@/components/ui/RoleCard";
import { RolePicker } from "@/components/ui/RolePicker";
import { ConfirmSheet, Sheet } from "@/components/ui/Sheet";
import { WarningList } from "@/components/ui/WarningList";
import { MAX_PLAYERS, MIN_PLAYERS } from "@/lib/data/counts";
import { ROLES_BY_ID, ROLE_TYPES, TYPE_LABELS } from "@/lib/data/roles";
import {
  applyDeal,
  COUNT_KEY,
  countRoles,
  dealRandom,
  hasFalsMafiot,
  setRole,
  targetCounts,
  validateSetup,
} from "@/lib/game/setup";
import { useGameStore } from "@/store/game";

export default function RolesPage() {
  const router = useRouter();
  const { game, apply } = useGameStore();
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const players = game?.players ?? [];
  const n = players.length;
  const inRange = n >= MIN_PLAYERS && n <= MAX_PLAYERS;
  const roleIds = players.map((p) => p.roleId);
  const anyDealt = roleIds.some(Boolean);
  const target = inRange ? targetCounts(roleIds, n) : null;
  const actual = countRoles(roleIds);
  const warnings = game ? validateSetup(game) : [];
  const picking = players.find((p) => p.id === pickingId);

  const deal = () => apply((g) => ({ ...g, players: applyDeal(g.players, dealRandom(g.players.length)) }));
  const pick = (roleId: string | null) => {
    apply((g) => ({ ...g, players: setRole(g.players, pickingId!, roleId) }));
    setPickingId(null);
  };
  const go = () =>
    router.push(roleIds.includes("ametit") || roleIds.includes("profet") ? "/setup/extras" : "/setup/reveal");

  return (
    <SetupShell
      step={2}
      title="Roles"
      back="/setup/players"
      footer={
        anyDealt ? (
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={deal} disabled={!inRange}>
              Re-deal
            </Button>
            <Button className="flex-[2]" onClick={() => (warnings.length ? setConfirming(true) : go())}>
              Continue
            </Button>
          </div>
        ) : (
          <>
            <Button className="min-h-16 text-lg" onClick={deal} disabled={!inRange}>
              Deal random
            </Button>
            <p className="text-center text-xs text-muted">Or tap a seat to pick roles by hand.</p>
          </>
        )
      }
    >
      {/* Counts summary */}
      <section className="mb-4 rounded-lg border border-line bg-card p-3">
        <p className="mb-2 text-sm">
          <b>{n} players</b>
          {roleIds.includes("nobil") && <span className="text-muted"> · Nobil: +2 Străini, −2 Cetățeni</span>}
        </p>
        <div className="grid grid-cols-4 gap-1 text-center">
          {ROLE_TYPES.map((t) => {
            const want = target?.[COUNT_KEY[t]];
            const have = actual[COUNT_KEY[t]];
            const bad = anyDealt && want !== undefined && want !== have;
            return (
              <div key={t} className={`rounded-md py-1.5 ${bad ? "bg-evil-tint text-evil" : ""}`}>
                <p className="text-[11px] font-black tracking-wide uppercase">{TYPE_LABELS[t]}</p>
                <p className="text-lg font-black">
                  {anyDealt ? have : "–"}
                  <span className="text-sm font-normal text-muted"> / {want ?? "?"}</span>
                </p>
              </div>
            );
          })}
        </div>
        <p className="mt-1 text-center text-[11px] text-muted">dealt / table</p>
      </section>

      {anyDealt && (
        <div className="mb-4">
          <WarningList warnings={warnings} />
        </div>
      )}

      <ol className="space-y-2">
        {players.map((p) => {
          const role = p.roleId ? ROLES_BY_ID[p.roleId] : null;
          return (
            <li key={p.id}>
              <button onClick={() => setPickingId(p.id)} className="w-full text-left">
                <p className="mb-1 text-sm font-bold">
                  <span className="mr-1.5 text-muted">{p.seat + 1}</span>
                  {p.name}
                  {hasFalsMafiot(p) && <Chip>Fals Mafiot</Chip>}
                  {p.roleId === "ametit" && p.shownRoleId && (
                    <Chip>thinks: {ROLES_BY_ID[p.shownRoleId]?.name}</Chip>
                  )}
                </p>
                {role ? (
                  <RoleCard role={role} size="compact" />
                ) : (
                  <div className="flex min-h-11 items-center rounded-lg border border-l-5 border-dashed border-line px-3 text-sm text-muted">
                    Tap to pick a role
                  </div>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      <Sheet open={!!picking} onClose={() => setPickingId(null)} title={`Role for ${picking?.name ?? ""}`}>
        <RolePicker players={players} forPlayer={picking} onPick={pick} />
        {picking?.roleId && (
          <Button variant="secondary" className="mt-4" onClick={() => pick(null)}>
            Clear role
          </Button>
        )}
      </Sheet>

      <ConfirmSheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title="This setup breaks the rules"
        confirmLabel="Continue anyway"
        onConfirm={go}
      >
        <WarningList warnings={warnings} />
      </ConfirmSheet>
    </SetupShell>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="ml-2 rounded-full bg-dark px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-card">
      {children}
    </span>
  );
}

// TEMPORARY design-check page: all role cards grouped by team. Remove once the design is signed off.
import { RoleCard } from "@/components/ui/RoleCard";
import { ROLES } from "@/lib/data/roles";
import type { RoleType } from "@/lib/game/types";

const GROUPS: { title: string; type: RoleType }[] = [
  { title: "Cetățeni", type: "cetatean" },
  { title: "Străini", type: "strain" },
  { title: "Impostori", type: "impostor" },
  { title: "Mafia", type: "mafia" },
];

export default function RolesPage() {
  return (
    <main className="mx-auto max-w-md space-y-8 px-4 py-6">
      {GROUPS.map(({ title, type }) => (
        <section key={type} className="space-y-3">
          <h2 className="font-display text-2xl font-black">{title}</h2>
          {ROLES.filter((r) => r.type === type).map((r) => (
            <RoleCard key={r.id} role={r} />
          ))}
        </section>
      ))}
    </main>
  );
}

// TEMPORARY design-check page: all role cards grouped by type. Remove once the design is signed off.
import { RoleCard } from "@/components/ui/RoleCard";
import { ROLES, ROLE_TYPES, TYPE_LABELS } from "@/lib/data/roles";

export default function RolesPage() {
  return (
    <main className="mx-auto max-w-md space-y-8 px-4 py-6">
      {ROLE_TYPES.map((type) => (
        <section key={type} className="space-y-3">
          <h2 className="font-display text-2xl font-black">{TYPE_LABELS[type]}</h2>
          {ROLES.filter((r) => r.type === type).map((r) => (
            <RoleCard key={r.id} role={r} />
          ))}
        </section>
      ))}
    </main>
  );
}

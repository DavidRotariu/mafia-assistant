import { ROLE_ICONS, ROLES_BY_ID } from "@/lib/data/roles";

/** The role's icon in its team colour (pass a text-* class to override). Decorative: the name is always nearby. */
export function RoleIcon({
  roleId,
  className = "size-5",
  color,
}: {
  roleId: string | null | undefined;
  className?: string;
  /** Text colour class instead of the team colour (e.g. Show mode's own palette). */
  color?: string;
}) {
  const Icon = roleId ? ROLE_ICONS[roleId] : undefined;
  if (!Icon) return null;
  const team = color ?? (ROLES_BY_ID[roleId!]?.team === "evil" ? "text-evil" : "text-good");
  return <Icon aria-hidden strokeWidth={2.25} className={`shrink-0 ${team} ${className}`} />;
}

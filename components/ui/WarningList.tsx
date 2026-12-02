export function WarningList({ warnings }: { warnings: string[] }) {
  if (!warnings.length) return null;
  return (
    <ul role="alert" className="space-y-1 rounded-lg border border-evil/30 bg-evil-tint p-3 text-sm text-evil">
      {warnings.map((w) => (
        <li key={w}>⚠ {w}</li>
      ))}
    </ul>
  );
}

import { DeadVoteDot } from "@/components/grimoire/bits";
import { Button } from "@/components/ui/Button";
import { votesNeeded, type ActionResult } from "@/lib/game/actions";
import { blockInfo, toggleVoter, voteWarnings, votingOrder } from "@/lib/game/day";
import type { GameState } from "@/lib/game/types";

/** Players in voting order with a big raise-hand toggle each, the live total, and "Lock vote". */
export function VoteCounter({
  game,
  index,
  run,
  onLock,
}: {
  game: GameState;
  index: number;
  run: (fn: (g: GameState) => ActionResult) => void;
  onLock: () => void;
}) {
  const n = game.nominations[index];
  if (!n) return null;
  const name = (id: string) => game.players.find((p) => p.id === id)?.name ?? "?";
  const needed = n.locked ? (n.needed ?? votesNeeded(game)) : votesNeeded(game);
  // What this vote must reach to go on the block, given the votes before it.
  const toBeat = Math.max(needed, blockInfo({ ...game, nominations: game.nominations.slice(0, index) }).highest + 1);
  const warnings = voteWarnings(game, index);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Nominated by <b className="text-ink">{name(n.nominator)}</b>. Counting clockwise from the player after{" "}
        {name(n.nominee)}.
      </p>

      <div className="sticky top-0 z-10 flex items-baseline justify-between rounded-lg bg-dark px-4 py-2 text-card">
        <span className="font-display text-4xl font-black">
          {n.voters.length}
          <span className="text-lg text-card/60"> votes</span>
        </span>
        <span className="text-right text-sm">
          needs <b>{needed}</b>
          {toBeat > needed && (
            <>
              <br />
              <b>{toBeat}</b> to beat today&rsquo;s highest
            </>
          )}
        </span>
      </div>

      {warnings.map((w) => (
        <p key={w} className="rounded-lg border border-evil/30 bg-evil-tint px-3 py-2 text-sm text-evil">
          ⚠ {w}
        </p>
      ))}

      <ol className="space-y-1.5">
        {votingOrder(game, n.nominee).map((p) => {
          const up = n.voters.includes(p.id);
          return (
            <li key={p.id}>
              <button
                onClick={() => run((g) => toggleVoter(g, index, p.id))}
                aria-pressed={up}
                className={`flex min-h-14 w-full items-center gap-3 rounded-lg border px-3 text-left ${
                  up ? "border-good bg-good-tint" : "border-line bg-card"
                }`}
              >
                <span className="w-5 text-sm font-black text-muted">{p.seat + 1}</span>
                <span className={`min-w-0 flex-1 truncate text-lg font-bold ${p.alive ? "" : "text-muted line-through"}`}>
                  {p.name}
                  {p.id === n.nominee && <span className="ml-2 text-xs font-normal text-muted no-underline">(nominee)</span>}
                </span>
                <DeadVoteDot player={p} />
                <span
                  className={`grid size-11 place-items-center rounded-full text-2xl ${up ? "bg-good text-on-fill" : "bg-line/60 grayscale"}`}
                  aria-hidden
                >
                  ✋
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Pinned to the sheet's bottom so it's reachable without scrolling past every voter. Sticky stops at the
          sheet's bottom padding, so the negative offset and margin move the bar over that padding (it then
          covers the safe area itself), keeping list rows from showing underneath. */}
      <div className="sticky -bottom-[max(env(safe-area-inset-bottom),1rem)] -mb-[max(env(safe-area-inset-bottom),1rem)] bg-paper pt-2 pb-[max(env(safe-area-inset-bottom),1rem)]">
        <Button onClick={onLock}>
          {n.locked ? `Lock again (${n.voters.length})` : `Lock vote (${n.voters.length})`}
        </Button>
      </div>
    </div>
  );
}

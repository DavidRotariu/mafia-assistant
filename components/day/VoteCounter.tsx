import { Hand, Skull, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { DeadVoteDot } from "@/components/grimoire/bits";
import { Button } from "@/components/ui/Button";
import { votesNeeded, type ActionResult } from "@/lib/game/actions";
import { blockInfo, toggleVoter, voteWarnings, votingOrder } from "@/lib/game/day";
import type { GameState } from "@/lib/game/types";

/** A short buzz on each vote where the phone supports it (not iOS Safari). */
const buzz = () => {
  try {
    navigator.vibrate?.(15);
  } catch {
    // unsupported: nothing to do
  }
};

/**
 * Counts one voter at a time in voting order: their name huge, "No" / "Up" filling the bottom, progress dots
 * (tap one to go back). "List" switches to every voter at once.
 */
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
  const order = n ? votingOrder(game, n.nominee) : [];
  // A locked vote opens on its result; an open one resumes after the last raised hand.
  const [at, setAt] = useState(() =>
    !n ? 0 : n.locked ? order.length : order.findLastIndex((p) => n.voters.includes(p.id)) + 1,
  );
  const [list, setList] = useState(false);
  if (!n) return null;

  const name = (id: string) => game.players.find((p) => p.id === id)?.name ?? "?";
  const needed = n.locked ? (n.needed ?? votesNeeded(game)) : votesNeeded(game);
  // What this vote must reach to go on the block, given the votes before it.
  const toBeat = Math.max(needed, blockInfo({ ...game, nominations: game.nominations.slice(0, index) }).highest + 1);
  const warnings = voteWarnings(game, index);
  const voter = order[at];
  const up = (id: string) => n.voters.includes(id);
  const enough = n.voters.length >= toBeat;

  const answer = (raise: boolean) => {
    buzz();
    if (up(voter.id) !== raise) run((g) => toggleVoter(g, index, voter.id));
    setAt(at + 1);
  };
  const lockLabel = n.locked ? `Lock again (${n.voters.length})` : `Lock vote (${n.voters.length})`;

  const total = (
    <div className="flex items-end justify-between gap-3">
      <p className="leading-none font-black">
        <span className={`text-6xl ${enough ? "text-evil" : ""}`}>{n.voters.length}</span>
        <span className="text-2xl text-muted"> / {toBeat}</span>
      </p>
      <p className="pb-1 text-right text-sm text-muted">
        {toBeat > needed ? (
          <>
            needs <b className="text-ink">{needed}</b>, <b className="text-ink">{toBeat}</b> to beat today&rsquo;s highest
          </>
        ) : (
          <>
            <b className="text-ink">{needed}</b> votes needed
          </>
        )}
      </p>
    </div>
  );
  const notes = warnings.map((w) => (
    <p key={w} className="rounded-lg border border-evil/30 bg-evil-tint px-3 py-2 text-sm text-evil">
      <TriangleAlert aria-hidden className="mr-1 inline size-4 shrink-0 align-[-0.15em]" />{w}
    </p>
  ));

  if (list)
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted">
            Nominated by <b className="text-ink">{name(n.nominator)}</b>
          </p>
          <button onClick={() => setList(false)} className="min-h-11 min-w-11 px-2 text-sm font-bold text-good">
            One by one
          </button>
        </div>
        <div className="sticky top-0 z-10 rounded-lg bg-paper py-1">{total}</div>
        {notes}
        <ol className="space-y-1.5">
          {order.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => {
                  buzz();
                  run((g) => toggleVoter(g, index, p.id));
                }}
                aria-pressed={up(p.id)}
                className={`flex min-h-14 w-full items-center gap-3 rounded-lg border px-3 text-left ${
                  up(p.id) ? "border-good bg-good-tint" : "border-line bg-card"
                }`}
              >
                <span className="w-5 text-sm font-black text-muted">{p.seat + 1}</span>
                <span className={`min-w-0 flex-1 truncate text-lg font-bold ${p.alive ? "" : "text-muted line-through"}`}>
                  {p.name}
                  {p.id === n.nominee && <span className="ml-2 text-xs font-normal text-muted">(nominee)</span>}
                </span>
                <DeadVoteDot player={p} />
                <span
                  aria-hidden
                  className={`grid h-11 min-w-16 place-items-center rounded-full px-3 text-sm font-black ${
                    up(p.id) ? "bg-good text-on-fill" : "border border-line text-muted"
                  }`}
                >
                  {up(p.id) ? (
                    <span className="flex items-center gap-1">
                      <Hand aria-hidden className="size-4" strokeWidth={2.5} /> Up
                    </span>
                  ) : (
                    "No"
                  )}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <div className="sticky -bottom-[max(env(safe-area-inset-bottom),1rem)] -mb-[max(env(safe-area-inset-bottom),1rem)] bg-paper pt-2 pb-[max(env(safe-area-inset-bottom),1rem)]">
          <Button onClick={onLock}>{lockLabel}</Button>
        </div>
      </div>
    );

  const sclavMaster =
    voter?.roleId === "sclav" ? game.players.find((p) => p.id !== voter.id && p.reminders.some((r) => r.id === "stapan")) : undefined;

  return (
    <div className="flex min-h-[70dvh] flex-col gap-3">
      {/* Progress: one dot per voter in voting order; tap to go back to them. */}
      <div className="flex flex-wrap justify-center">
        {order.map((p, i) => (
          <button
            key={p.id}
            onClick={() => setAt(i)}
            aria-label={`${p.name}: ${up(p.id) ? "up" : i < at ? "no" : "not yet"}`}
            className="grid size-11 place-items-center"
          >
            <span
              className={`grid size-7 place-items-center rounded-full text-xs font-black ${
                up(p.id)
                  ? "bg-good text-on-fill"
                  : i < at
                    ? "border-2 border-muted text-muted"
                    : "border border-dashed border-line text-muted"
              } ${i === at ? "ring-2 ring-ink ring-offset-2 ring-offset-paper" : ""}`}
            >
              {p.seat + 1}
            </span>
          </button>
        ))}
      </div>

      {total}

      {voter ? (
        <>
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <p className="text-xs font-black tracking-wider text-muted uppercase">
              Voter {at + 1} of {order.length}
              {voter.id === n.nominee && " · nominee"}
            </p>
            <p className={`font-display text-6xl leading-tight font-black break-words ${voter.alive ? "" : "text-muted"}`}>
              {voter.name}
            </p>
            {!voter.alive && (
              <p className={`text-sm font-bold ${voter.deadVoteUsed && !up(voter.id) ? "text-evil" : "text-muted"}`}>
                <Skull aria-hidden className="mr-1 inline size-4 align-[-0.15em]" />
                Dead: {voter.deadVoteUsed && !up(voter.id) ? "dead vote used" : "dead vote available"}
              </p>
            )}
            {sclavMaster && (
              <p className="mt-1 rounded-lg border border-evil/30 bg-evil-tint px-3 py-1 text-sm text-evil">
                Sclav: votes only if their Stăpân ({sclavMaster.name}) does —{" "}
                <b>{up(sclavMaster.id) ? "they did" : "they didn't"}</b>
              </p>
            )}
          </div>
          {notes}
          <div className="grid h-[32dvh] min-h-36 grid-cols-2 gap-2">
            <button
              onClick={() => answer(false)}
              className="rounded-2xl border-2 border-line bg-card font-display text-4xl font-black active:scale-[0.98]"
            >
              No
            </button>
            <button
              onClick={() => answer(true)}
              className="flex items-center justify-center gap-2 rounded-2xl bg-good font-display text-4xl font-black text-on-fill active:scale-[0.98]"
            >
              <Hand aria-hidden className="size-9" strokeWidth={2.5} /> Up
            </button>
          </div>
          <div className="flex justify-between">
            <button onClick={() => setList(true)} className="min-h-11 min-w-11 px-2 text-sm font-bold text-good">
              List
            </button>
            <button onClick={onLock} className="min-h-11 min-w-11 px-2 text-sm font-bold text-good">
              Lock now ({n.voters.length})
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-1 flex-col items-center justify-center gap-1 text-center">
            <p className="text-lg">Everyone has voted.</p>
            <p className={`font-display text-3xl font-black ${enough ? "text-evil" : "text-muted"}`}>
              {enough ? `${name(n.nominee)} goes on the block` : "Not enough to go on the block"}
            </p>
          </div>
          {notes}
          <Button className="min-h-16 text-lg" onClick={onLock}>
            {lockLabel}
          </Button>
          <div className="flex justify-between">
            <button onClick={() => setList(true)} className="min-h-11 min-w-11 px-2 text-sm font-bold text-good">
              List
            </button>
            <button onClick={() => setAt(0)} className="min-h-11 min-w-11 px-2 text-sm font-bold text-good">
              Count again from the start
            </button>
          </div>
        </>
      )}
    </div>
  );
}

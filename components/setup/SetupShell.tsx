"use client";

import { ChevronLeft, Undo2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { toast } from "@/components/ui/Toast";
import { useGameStore, useMounted } from "@/store/game";

/** Header (back, step, title, Undo) + scrolling content + sticky bottom action bar. */
export function SetupShell({
  step,
  title,
  back,
  children,
  footer,
  hideNav,
}: {
  step: number;
  title: string;
  back: string;
  /** Hide Back and Undo (while players hold the phone, so they can't reach other screens). */
  hideNav?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const mounted = useMounted();
  const { game, history, undo } = useGameStore();

  if (!mounted) return null;
  if (!game)
    return (
      <main className="mx-auto max-w-md p-6 text-center">
        <p className="mb-4">There&rsquo;s no game in progress.</p>
        <Link href="/" className="font-bold text-good underline">
          Back to start
        </Link>
      </main>
    );

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-1 border-b border-line bg-paper/95 px-1 pt-[env(safe-area-inset-top)] backdrop-blur">
        {hideNav ? (
          <span className="size-11" />
        ) : (
          <Link href={back} aria-label="Back" className="grid size-11 place-items-center text-muted">
            <ChevronLeft aria-hidden className="size-6" />
          </Link>
        )}
        <div className="min-w-0 flex-1 py-2">
          <p className="text-xs font-black tracking-wider text-muted uppercase">Setup · {step}/4</p>
          <h1 className="truncate font-display text-xl leading-tight font-bold">{title}</h1>
        </div>
        {!hideNav && (
          <button
            onClick={() => {
              const undone = undo();
              if (undone) toast(`Undid: ${undone}`);
            }}
            disabled={!history.length}
            className="min-h-11 px-3 font-bold text-good disabled:opacity-30"
          >
            <Undo2 aria-hidden className="mr-1 inline size-4 align-[-0.15em]" />
            Undo
          </button>
        )}
      </header>
      <main className="flex-1 px-4 py-4">{children}</main>
      {footer && (
        <footer className="sticky bottom-0 space-y-2 border-t border-line bg-paper/95 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur">
          {footer}
        </footer>
      )}
    </div>
  );
}

"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

/** Sticky header with Back (to wherever you came from, e.g. mid-game) and a title. */
export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-paper/95 px-1 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="flex items-center gap-1">
        <button
          onClick={() => (history.length > 1 ? router.back() : router.push("/"))}
          className="min-h-11 rounded-lg px-3 text-sm font-bold text-good"
        >
          <ChevronLeft aria-hidden className="mr-0.5 inline size-4 align-[-0.15em]" />
          Back
        </button>
        <h1 className="min-w-0 flex-1 truncate font-display text-2xl font-black">{title}</h1>
      </div>
      {children && <div className="px-3 pb-3">{children}</div>}
    </header>
  );
}

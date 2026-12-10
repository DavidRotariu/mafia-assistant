import { ChevronLeft, Undo2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { useGameStore } from "@/store/game";

/** Header icon button: 44px, labelled for screen readers. */
export function IconButton({
  label,
  onClick,
  pressed,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      // Fixed px (not rem): the header must still fit at the Large / Extra large text sizes.
      className={`grid size-[44px] shrink-0 place-items-center rounded-lg text-good transition-colors duration-150 disabled:opacity-30 ${
        pressed ? "bg-good-tint" : ""
      }`}
    >
      {children}
    </button>
  );
}

/** The same header on every game screen: back, title, the screen's secondary actions, Undo. */
export function GameHeader({ back, title, children }: { back: { href: string; label: string }; title: ReactNode; children?: ReactNode }) {
  const { history, undo } = useGameStore();
  return (
    <header className="flex h-[calc(3.25rem+env(safe-area-inset-top))] shrink-0 items-center gap-0.5 border-b border-line bg-paper px-1 pt-[env(safe-area-inset-top)]">
      <Link href={back.href} aria-label={back.label} title={back.label} className="grid size-[44px] shrink-0 place-items-center text-muted">
        <ChevronLeft aria-hidden className="size-6" />
      </Link>
      <h1 className="flex min-w-0 flex-1 items-center gap-1.5 truncate font-display text-xl font-black">{title}</h1>
      {children}
      <IconButton
        label="Undo"
        disabled={!history.length}
        onClick={() => {
          const undone = undo();
          if (undone) toast(`Undid: ${undone}`);
        }}
      >
        <Undo2 aria-hidden className="size-5" />
      </IconButton>
    </header>
  );
}

/** The one primary action of the screen, bottom-centre in thumb reach, clear of the home indicator. */
export function ActionBar({ children, above }: { children: ReactNode; above?: ReactNode }) {
  return (
    <footer className="shrink-0 border-t border-line bg-paper px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      {above}
      {children}
    </footer>
  );
}

export function PrimaryAction(props: Parameters<typeof Button>[0]) {
  return <Button {...props} className={`min-h-14 text-lg ${props.className ?? ""}`} />;
}

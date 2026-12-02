import type { ReactNode } from "react";
import { Drawer } from "vaul";
import { Button } from "./Button";

/** Bottom sheet (vaul): swipe down, tap outside or Esc to close. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Drawer.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] max-w-md flex-col rounded-t-2xl bg-paper text-ink outline-none"
        >
          <div className="mx-auto mt-3 mb-2 h-1.5 w-10 shrink-0 rounded-full bg-line" />
          <Drawer.Title className="px-4 pb-3 font-display text-xl font-bold">{title}</Drawer.Title>
          <div className="overflow-y-auto px-4 pb-[max(env(safe-area-inset-bottom),1rem)]">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

/** Confirmation in a bottom sheet (replaces window.confirm). */
export function ConfirmSheet({
  open,
  onClose,
  title,
  children,
  confirmLabel,
  danger,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {children}
      <div className="mt-4 space-y-2">
        <Button
          variant={danger ? "evil" : "primary"}
          onClick={() => {
            onClose();
            onConfirm();
          }}
        >
          {confirmLabel}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}

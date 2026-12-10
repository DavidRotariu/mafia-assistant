"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Registers /sw.js (production builds only) and shows "New version: Reload" when a deploy is waiting.
 * It never reloads on its own: only after the Narrator taps Reload.
 */
export function ServiceWorker() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const requested = useRef(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let reg: ServiceWorkerRegistration | undefined;
    const sw = navigator.serviceWorker;

    sw.register("/sw.js").then((r) => {
      reg = r;
      if (r.waiting && sw.controller) setWaiting(r.waiting);
      r.addEventListener("updatefound", () => {
        const next = r.installing;
        next?.addEventListener("statechange", () => {
          // Installed while an older version controls the page = an update is ready.
          if (next.state === "installed" && sw.controller) setWaiting(next);
        });
      });
    });

    // Reload only when the Narrator asked for it (the first install also fires controllerchange).
    const onController = () => {
      if (requested.current) location.reload();
    };
    // Look for a new version whenever the app comes back to the foreground.
    const onVisible = () => {
      if (document.visibilityState === "visible") reg?.update().catch(() => {});
    };
    sw.addEventListener("controllerchange", onController);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      sw.removeEventListener("controllerchange", onController);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (!waiting) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-[150] mx-auto max-w-md px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <div role="status" className="flex items-center gap-3 rounded-xl bg-dark py-2 pr-2 pl-4 text-card shadow-2xl">
        <p className="flex-1 font-bold">New version</p>
        <button
          onClick={() => {
            requested.current = true;
            waiting.postMessage("SKIP_WAITING");
          }}
          className="min-h-11 rounded-lg bg-card px-4 font-bold text-ink"
        >
          Reload
        </button>
        <button onClick={() => setWaiting(null)} aria-label="Later" className="min-h-11 min-w-11 text-xl text-card/70">
          ×
        </button>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function NavbarAccountDisclosure({
  trigger,
  children,
}: {
  trigger: ReactNode;
  children: ReactNode;
}) {
  const disclosureRef = useRef<HTMLDetailsElement>(null);
  const triggerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    function closeOnOutsidePress(event: PointerEvent) {
      const disclosure = disclosureRef.current;
      if (disclosure?.open && !disclosure.contains(event.target as Node)) {
        disclosure.open = false;
      }
    }

    document.addEventListener("pointerdown", closeOnOutsidePress);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePress);
  }, []);

  return (
    <details
      ref={disclosureRef}
      className="relative"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          event.currentTarget.open = false;
        }
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.preventDefault();
        event.currentTarget.open = false;
        triggerRef.current?.focus();
      }}
    >
      <summary
        ref={triggerRef}
        className="flex min-h-11 max-w-52 cursor-pointer list-none items-center gap-2 rounded-lg border border-border bg-card py-1 pr-3 pl-2 motion-safe:transition-colors hover:bg-info focus-visible:hh-keyboard-focus [&::-webkit-details-marker]:hidden"
      >
        {trigger}
      </summary>
      <div
        aria-label="Account actions"
        className="hh-dropdown-in absolute top-full right-0 z-50 mt-2 max-h-[calc(100dvh-5rem)] w-56 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-1.5 text-foreground shadow-lg shadow-brand-strong/10"
      >
        {children}
      </div>
    </details>
  );
}

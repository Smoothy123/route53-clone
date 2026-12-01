"use client";

import { useEffect, useRef } from "react";

/** Minimal anchored dropdown panel used by the console header (closes on outside click / Escape). */
export default function HeaderPopover({
  open,
  onClose,
  align = "right",
  width = 280,
  children,
}: {
  open: boolean;
  onClose: () => void;
  align?: "left" | "right";
  width?: number;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const anchor = ref.current?.parentElement;
      if (anchor && !anchor.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div ref={ref} className="r53-popover" style={{ width, [align]: 0 }} role="dialog">
      {children}
    </div>
  );
}

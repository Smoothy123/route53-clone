"use client";

import type { FlashbarProps } from "@cloudscape-design/components/flashbar";
import { createContext, useCallback, useContext, useMemo, useState } from "react";

type FlashInput = Omit<FlashbarProps.MessageDefinition, "id" | "onDismiss" | "dismissible"> & { id?: string };

interface FlashValue {
  items: FlashbarProps.MessageDefinition[];
  push: (item: FlashInput) => void;
  success: (content: React.ReactNode, header?: React.ReactNode) => void;
  error: (content: React.ReactNode, header?: React.ReactNode) => void;
  clear: () => void;
}

const FlashContext = createContext<FlashValue | null>(null);
let counter = 0;

/** Console-wide notifications (Cloudscape Flashbar), kept above the page so they survive navigation. */
export function FlashProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<FlashbarProps.MessageDefinition[]>([]);

  const dismiss = useCallback((id: string) => setItems((prev) => prev.filter((i) => i.id !== id)), []);

  const push = useCallback(
    (item: FlashInput) => {
      const id = item.id ?? `flash-${++counter}`;
      setItems((prev) => [
        { ...item, id, dismissible: true, dismissLabel: "Dismiss message", onDismiss: () => dismiss(id) },
        ...prev.filter((p) => p.id !== id),
      ].slice(0, 5));
      if (item.type === "success") setTimeout(() => dismiss(id), 10000);
    },
    [dismiss],
  );

  const value = useMemo<FlashValue>(
    () => ({
      items,
      push,
      success: (content, header) => push({ type: "success", content, header }),
      error: (content, header) => push({ type: "error", content, header }),
      clear: () => setItems([]),
    }),
    [items, push],
  );
  return <FlashContext.Provider value={value}>{children}</FlashContext.Provider>;
}

export function useFlash() {
  const ctx = useContext(FlashContext);
  if (!ctx) throw new Error("useFlash must be used inside FlashProvider");
  return ctx;
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ConsoleFooter from "@/components/ConsoleFooter";
import ConsoleHeader from "@/components/ConsoleHeader";
import ShortcutsModal from "@/components/ShortcutsModal";
import { AuthProvider } from "@/lib/auth";
import { FlashProvider } from "@/lib/flash";
import { useHotkeys } from "@/lib/hotkeys";

function GlobalShortcuts({ onHelp }: { onHelp: () => void }) {
  const router = useRouter();
  const pendingG = useRef(0);
  useHotkeys({
    "?": onHelp,
    g: () => {
      pendingG.current = Date.now();
    },
    d: () => {
      if (Date.now() - pendingG.current < 1200) router.push("/dashboard");
    },
    h: () => {
      if (Date.now() - pendingG.current < 1200) router.push("/hostedzones");
    },
  });
  return null;
}

export default function ConsoleShell({ children }: { children: React.ReactNode }) {
  const [shortcuts, setShortcuts] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <AuthProvider>
      <FlashProvider>
        <ConsoleHeader onShowShortcuts={() => setShortcuts(true)} />
        <GlobalShortcuts onHelp={() => setShortcuts(true)} />
        {mounted ? children : null}
        <ConsoleFooter />
        <ShortcutsModal visible={shortcuts} onDismiss={() => setShortcuts(false)} />
      </FlashProvider>
    </AuthProvider>
  );
}

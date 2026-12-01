"use client";

import { I18nProvider } from "@cloudscape-design/components/i18n";
import messages from "@cloudscape-design/components/i18n/messages/all.en";
import { PreferencesProvider } from "@/lib/preferences";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider locale="en" messages={[messages]}>
      <PreferencesProvider>{children}</PreferencesProvider>
    </I18nProvider>
  );
}

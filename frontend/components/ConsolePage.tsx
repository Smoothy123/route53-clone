"use client";

import AppLayoutToolbar from "@cloudscape-design/components/app-layout-toolbar";
import BreadcrumbGroup from "@cloudscape-design/components/breadcrumb-group";
import Flashbar from "@cloudscape-design/components/flashbar";
import HelpPanel from "@cloudscape-design/components/help-panel";
import Link from "@cloudscape-design/components/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState } from "react";
import { useFlash } from "@/lib/flash";
import Navigation from "./Navigation";

export interface Crumb {
  text: string;
  href: string;
}

interface HelpValue {
  openHelp: (content: React.ReactNode) => void;
}
const HelpContext = createContext<HelpValue>({ openHelp: () => undefined });

/** The blue "Info" link next to headers and form labels; opens the help panel on the right. */
export function InfoLink({ title, children }: { title: string; children?: React.ReactNode }) {
  const { openHelp } = useContext(HelpContext);
  return (
    <Link
      variant="info"
      onFollow={() =>
        openHelp(
          <HelpPanel header={<h2>{title}</h2>}>
            {children ?? <p>Learn more about {title.toLowerCase()} in the Amazon Route 53 Developer Guide.</p>}
          </HelpPanel>,
        )
      }
    >
      Info
    </Link>
  );
}

export default function ConsolePage({
  breadcrumbs,
  children,
  contentType = "default",
  navigationOpenDefault = true,
  splitPanel,
  splitPanelOpen,
  onSplitPanelToggle,
  maxContentWidth,
}: {
  breadcrumbs: Crumb[];
  children: React.ReactNode;
  contentType?: "default" | "table" | "form" | "dashboard" | "wizard" | "cards";
  navigationOpenDefault?: boolean;
  splitPanel?: React.ReactNode;
  splitPanelOpen?: boolean;
  onSplitPanelToggle?: (open: boolean) => void;
  maxContentWidth?: number;
}) {
  const router = useRouter();
  const flash = useFlash();
  const [navOpen, setNavOpen] = useState(navigationOpenDefault);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [splitSize, setSplitSize] = useState(330);
  const [splitPosition, setSplitPosition] = useState<"side" | "bottom">("side");
  const [help, setHelp] = useState<React.ReactNode>(
    <HelpPanel header={<h2>Route 53</h2>}>
      <p>Choose an Info link to see help for that part of the page.</p>
    </HelpPanel>,
  );

  return (
    <HelpContext.Provider
      value={{
        openHelp: (content) => {
          setHelp(content);
          setToolsOpen(true);
        },
      }}
    >
      <AppLayoutToolbar
        headerSelector="#console-header"
        footerSelector="#console-footer"
        contentType={contentType}
        maxContentWidth={maxContentWidth ?? (contentType === "form" ? 1100 : undefined)}
        navigation={<Navigation />}
        navigationOpen={navOpen}
        onNavigationChange={(e) => setNavOpen(e.detail.open)}
        tools={help}
        toolsOpen={toolsOpen}
        onToolsChange={(e) => setToolsOpen(e.detail.open)}
        notifications={flash.items.length ? <Flashbar items={flash.items} stackItems={flash.items.length > 2} /> : undefined}
        stickyNotifications
        breadcrumbs={
          <BreadcrumbGroup
            items={[{ text: "Route 53", href: "/dashboard" }, ...breadcrumbs]}
            onFollow={(e) => {
              e.preventDefault();
              router.push(e.detail.href);
            }}
          />
        }
        splitPanel={splitPanel}
        splitPanelOpen={splitPanelOpen ?? false}
        onSplitPanelToggle={(e) => onSplitPanelToggle?.(e.detail.open)}
        splitPanelPreferences={{ position: splitPosition }}
        onSplitPanelPreferencesChange={(e) => setSplitPosition(e.detail.position)}
        splitPanelSize={splitSize}
        onSplitPanelResize={(e) => setSplitSize(e.detail.size)}
        content={children}
        ariaLabels={{
          navigation: "Side navigation",
          navigationToggle: "Open side navigation",
          navigationClose: "Close side navigation",
          tools: "Help panel",
          toolsToggle: "Open help panel",
          toolsClose: "Close help panel",
        }}
      />
    </HelpContext.Provider>
  );
}

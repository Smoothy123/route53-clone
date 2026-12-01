"use client";

import SideNavigation, { type SideNavigationProps } from "@cloudscape-design/components/side-navigation";
import { usePathname, useRouter } from "next/navigation";
import { NAV_ITEMS } from "./navConfig";

function decorate(items: readonly SideNavigationProps.Item[]): SideNavigationProps.Item[] {
  return items.map((item) => {
    if (item.type === "section") return { ...item, items: decorate(item.items) };
    if (item.type === "link" && item.info === ("New" as unknown)) {
      return { ...item, info: <span className="r53-new-badge">New</span> };
    }
    return item;
  });
}

const ITEMS = decorate(NAV_ITEMS);

export default function Navigation() {
  const pathname = usePathname();
  const router = useRouter();
  const active = pathname.startsWith("/hostedzones") ? "/hostedzones" : pathname;

  return (
    <SideNavigation
      header={{ text: "Route 53", href: "/dashboard" }}
      activeHref={active}
      items={ITEMS}
      onFollow={(e) => {
        if (!e.detail.external || e.detail.href.startsWith("/")) {
          e.preventDefault();
          router.push(e.detail.href);
        }
      }}
    />
  );
}

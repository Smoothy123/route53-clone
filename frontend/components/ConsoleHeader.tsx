"use client";

import Icon from "@cloudscape-design/components/icon";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useFlash } from "@/lib/flash";
import { usePreferences, type VisualMode } from "@/lib/preferences";
import type { HostedZone, NotificationItem } from "@/lib/types";
import { relativeTime } from "@/lib/format";
import { NAV_ITEMS } from "./navConfig";
import HeaderPopover from "./Popover";
import { AwsLogo, AwsMark, GridIcon, SparkleIcon } from "./icons";

type Panel = "services" | "notifications" | "settings" | "region" | "account" | "help" | null;

interface SearchHit {
  label: string;
  detail: string;
  href: string;
}

function flatNav(): SearchHit[] {
  const out: SearchHit[] = [];
  for (const item of NAV_ITEMS) {
    if (item.type === "link") out.push({ label: item.text, detail: "Route 53 feature", href: item.href });
    if (item.type === "section")
      for (const sub of item.items)
        if (sub.type === "link") out.push({ label: sub.text, detail: `Route 53 › ${item.text}`, href: sub.href });
  }
  return out;
}
const NAV_HITS = flatNav();

export default function ConsoleHeader({ onShowShortcuts }: { onShowShortcuts: () => void }) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const flash = useFlash();
  const { mode, setMode, density, setDensity } = usePreferences();
  const [panel, setPanel] = useState<Panel>(null);
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [zoneHits, setZoneHits] = useState<HostedZone[]>([]);
  const [activeHit, setActiveHit] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifTab, setNotifTab] = useState<"recent" | "user" | "aws">("recent");
  const [sensitive, setSensitive] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const close = useCallback(() => setPanel(null), []);
  const toggle = (p: Panel) => setPanel((cur) => (cur === p ? null : p));

  useEffect(() => {
    api.notifications().then(setNotifications).catch(() => undefined);
  }, []);

  // Option+S / Alt+S focuses the unified search, like the console.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && (e.code === "KeyS" || e.key.toLowerCase() === "s")) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setZoneHits([]);
      return;
    }
    const t = setTimeout(() => {
      api
        .listZones({ search: q, page_size: 5 })
        .then((r) => setZoneHits(r.items))
        .catch(() => setZoneHits([]));
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  const hits: SearchHit[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const features = NAV_HITS.filter((h) => h.label.toLowerCase().includes(q) || "route 53 dns".includes(q)).slice(0, 6);
    const zones = zoneHits.map((z) => ({ label: z.name, detail: `Hosted zone · ${z.id}`, href: `/hostedzones/${z.id}` }));
    return [...features, ...zones];
  }, [query, zoneHits]);

  const go = (href: string) => {
    setQuery("");
    setSearchFocused(false);
    searchRef.current?.blur();
    router.push(href);
  };

  const unread = notifications.filter((n) => !n.read).length;
  const visibleNotifs = notifTab === "user" ? [] : notifications;

  const openNotifications = () => {
    toggle("notifications");
    if (unread) {
      api.markNotificationsRead().catch(() => undefined);
      setTimeout(() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true }))), 1500);
    }
  };

  return (
    <header id="console-header" className="r53-header">
      <div className="r53-header-left">
        <Link href="/dashboard" className="r53-logo" aria-label="AWS console home">
          <AwsLogo />
        </Link>
        <button className="r53-icon-btn" aria-label="Amazon Q" title="Amazon Q" onClick={() => flash.push({ type: "info", content: "Amazon Q isn't available in this clone." })}>
          <SparkleIcon />
        </button>
        <span className="r53-header-divider" />
        <div className="r53-anchor">
          <button className="r53-icon-btn" aria-label="Services" title="Services" onClick={() => toggle("services")}>
            <GridIcon />
          </button>
          <HeaderPopover open={panel === "services"} onClose={close} align="left" width={320}>
            <div className="r53-pop-title">Recently visited</div>
            <button className="r53-pop-item" onClick={() => { close(); router.push("/dashboard"); }}>
              <AwsMark /> <span><strong>Route 53</strong><br /><small>Scalable DNS and Domain Name Registration</small></span>
            </button>
            <div className="r53-pop-title">Route 53 features</div>
            {NAV_HITS.slice(0, 6).map((h) => (
              <button key={h.href} className="r53-pop-item" onClick={() => { close(); router.push(h.href); }}>
                {h.label}
              </button>
            ))}
          </HeaderPopover>
        </div>
        <div className={`r53-search ${searchFocused ? "focused" : ""}`}>
          <Icon name="search" size="small" />
          <input
            ref={searchRef}
            value={query}
            placeholder="Search"
            aria-label="Search"
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveHit(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") setActiveHit((i) => Math.min(i + 1, hits.length - 1));
              if (e.key === "ArrowUp") setActiveHit((i) => Math.max(i - 1, 0));
              if (e.key === "Enter" && hits[activeHit]) go(hits[activeHit].href);
              if (e.key === "Escape") searchRef.current?.blur();
            }}
          />
          <span className="r53-search-hint">[Option+S]</span>
          <SparkleIcon size={14} />
          {searchFocused && query.trim() && (
            <div className="r53-search-results">
              {hits.length === 0 ? (
                <div className="r53-search-empty">No results for “{query}”</div>
              ) : (
                hits.map((h, i) => (
                  <button
                    key={h.href + h.label}
                    className={`r53-search-hit ${i === activeHit ? "active" : ""}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => go(h.href)}
                  >
                    <span className="r53-search-hit-label">{h.label}</span>
                    <span className="r53-search-hit-detail">{h.detail}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <div className="r53-header-right">
        <button className="r53-icon-btn" aria-label="CloudShell" title="CloudShell" onClick={() => flash.push({ type: "info", content: "CloudShell is mocked in this clone." })}>
          <Icon name="command-prompt" />
        </button>
        <div className="r53-anchor">
          <button className="r53-icon-btn" aria-label="Notifications" title="Notifications" onClick={openNotifications}>
            <Icon name="notification" />
            {unread > 0 && <span className="r53-badge-count">{unread}</span>}
          </button>
          <HeaderPopover open={panel === "notifications"} onClose={close} width={460}>
            <div className="r53-pop-head">
              <strong>Notifications</strong>
              <span className="r53-pop-link">Notification centre</span>
            </div>
            <div className="r53-notif-tabs">
              {([
                ["recent", "Most recent", notifications.length, null],
                ["user", "User configured", null, "user-profile"],
                ["aws", "AWS managed", notifications.length, "group"],
              ] as const).map(([key, label, count, icon]) => (
                <button key={key} className={notifTab === key ? "active" : ""} onClick={() => setNotifTab(key)}>
                  {icon && <Icon name={icon} size="small" />} {label} {count !== null && <span className="r53-count-pill">{count}</span>}
                </button>
              ))}
            </div>
            <div className="r53-notif-list">
              {visibleNotifs.length === 0 && <div className="r53-search-empty">No notifications</div>}
              {visibleNotifs.map((n) => (
                <div key={n.id} className="r53-notif">
                  <span className={`r53-dot ${n.read ? "read" : ""}`} />
                  <div>
                    <div className="r53-notif-meta">
                      <span className="r53-notif-source"><Icon name="announcement" size="small" /> {n.source}</span>
                      <span>{relativeTime(n.created_at)}</span>
                    </div>
                    <div className="r53-notif-title">{n.title}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="r53-notif-footer">
              <button
                className={`r53-switch ${sensitive ? "on" : ""}`}
                role="switch"
                aria-checked={sensitive}
                aria-label="Include sensitive events"
                onClick={() => setSensitive((v) => !v)}
              />
              Include sensitive events <Icon name="status-info" size="small" />
            </div>
          </HeaderPopover>
        </div>
        <div className="r53-anchor">
          <button className="r53-icon-btn" aria-label="Support" title="Support" onClick={() => toggle("help")}>
            <Icon name="support" />
          </button>
          <HeaderPopover open={panel === "help"} onClose={close} width={240}>
            <button className="r53-pop-item" onClick={() => { close(); onShowShortcuts(); }}>Keyboard shortcuts</button>
            <a className="r53-pop-item" href="https://docs.aws.amazon.com/route53/" target="_blank" rel="noreferrer">Documentation <Icon name="external" size="small" /></a>
            <a className="r53-pop-item" href="/api/docs" target="_blank" rel="noreferrer">API reference (Swagger)</a>
          </HeaderPopover>
        </div>
        <div className="r53-anchor">
          <button className="r53-icon-btn" aria-label="Settings" title="Settings" onClick={() => toggle("settings")}>
            <Icon name="settings" />
          </button>
          <HeaderPopover open={panel === "settings"} onClose={close} width={260}>
            <div className="r53-pop-title">Visual mode</div>
            {(["light", "dark", "system"] as VisualMode[]).map((m) => (
              <button key={m} className={`r53-pop-item ${mode === m ? "selected" : ""}`} onClick={() => setMode(m)}>
                <span className="r53-check">{mode === m ? <Icon name="check" size="small" /> : null}</span>
                {m === "system" ? "Browser default" : m[0].toUpperCase() + m.slice(1)}
              </button>
            ))}
            <div className="r53-pop-title">Density</div>
            {(["comfortable", "compact"] as const).map((d) => (
              <button key={d} className={`r53-pop-item ${density === d ? "selected" : ""}`} onClick={() => setDensity(d)}>
                <span className="r53-check">{density === d ? <Icon name="check" size="small" /> : null}</span>
                {d[0].toUpperCase() + d.slice(1)}
              </button>
            ))}
          </HeaderPopover>
        </div>
        <div className="r53-anchor">
          <button className="r53-text-btn" onClick={() => toggle("region")}>
            Global <Icon name="caret-down-filled" size="small" />
          </button>
          <HeaderPopover open={panel === "region"} onClose={close} width={280}>
            <div className="r53-pop-note">
              Route 53 is a global service. You don&apos;t need to select a Region to work with hosted zones and records.
            </div>
          </HeaderPopover>
        </div>
        <div className="r53-anchor">
          <button className="r53-account" onClick={() => toggle("account")}>
            <span className="r53-account-top">
              {user ? `${user.account_name} (${user.account_id})` : "…"} <Icon name="caret-down-filled" size="small" />
            </span>
            <span className="r53-account-bottom">{user ? `${user.role}/${user.username}` : ""}</span>
          </button>
          <HeaderPopover open={panel === "account"} onClose={close} width={300}>
            {user && (
              <div className="r53-account-panel">
                <div className="r53-kv"><span>Account ID</span><strong>{user.account_id.replace(/(\d{4})(\d{4})(\d{4})/, "$1-$2-$3")}</strong></div>
                <div className="r53-kv"><span>Account alias</span><strong>{user.account_alias}</strong></div>
                <div className="r53-kv"><span>Federated user</span><strong>{user.role}/{user.username}</strong></div>
              </div>
            )}
            <button className="r53-pop-item" onClick={() => { close(); flash.push({ type: "info", content: "Account settings are mocked in this clone." }); }}>Account</button>
            <button className="r53-pop-item" onClick={() => { close(); flash.push({ type: "info", content: "Billing is mocked in this clone." }); }}>Billing and Cost Management</button>
            <div className="r53-pop-footer">
              <button className="r53-signout" onClick={logout}>Sign out</button>
            </div>
          </HeaderPopover>
        </div>
      </div>
    </header>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import * as Collapsible from "@radix-ui/react-collapsible";
import { ChevronDown, PanelLeftClose, PanelLeft } from "lucide-react";
import axios from "axios";
import { navigationFor, isActiveMatch, type NavNode, type LiveBadgeKey } from "@/lib/nav-config";
import { useSession, API_BASE_URL, authHeader } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useCompanyName } from "@/lib/company";

/**
 * The counts a nav badge can show, read from the API rather than typed into
 * nav-config. Zero and "not loaded yet" both render nothing -- a badge only
 * ever appears when there is genuinely something waiting.
 */
type LiveCounts = Partial<Record<LiveBadgeKey, number>>;

/* Resolve which match key is active based on current pathname */
function resolveActiveMatch(nodes: NavNode[], pathname: string): string {
  // Longest href wins, so /sales/orders beats /sales
  let best = "";
  let bestLength = 0;

  for (const node of nodes) {
    const candidates =
      node.type === "item"
        ? [node]
        : node.type === "group"
          ? node.children
          : [];

    for (const c of candidates) {
      if (pathname.startsWith(c.href) && c.href.length > bestLength) {
        best = c.match;
        bestLength = c.href.length;
      }
    }
  }
  return best;
}

export function Sidebar({
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();
  const { user, can } = useSession();
  /* The business's own name from the Company row, not the software's. */
  const companyName = useCompanyName();
  /* The shell does not mount this until the session has resolved, so user
     is set. An early `return null` here would sit above the hooks below
     and change the hook count between renders. */
  const me = user!;


  const navigation = React.useMemo(() => navigationFor(can, me.role), [can, me.role]);
  const activeMatch = resolveActiveMatch(navigation, pathname);

  const [counts, setCounts] = React.useState<LiveCounts>({});
  const canSeeHolds = can("limits.manage");
  /* The "new" badges on Orders and Customers go to the people new work
     arrives TO -- the API answers 0 for anybody else. */
  const getsNewBadges = me.role === "super-admin" || me.role === "accountant" || me.role === "order-dept";
  /* Bumped by a live notification (top-bar re-broadcasts it as a window
     event), so a new order shows its badge without waiting for a click. */
  const [liveTick, setLiveTick] = React.useState(0);
  React.useEffect(() => {
    const bump = () => setLiveTick((n) => n + 1);
    window.addEventListener("advpos:notification", bump);
    return () => window.removeEventListener("advpos:notification", bump);
  }, []);

  /* Refetched whenever the route changes, which is the cheapest honest signal
     that something might have moved: releasing a hold navigates, and the badge
     has to drop by one without a reload. Failure is silent -- a sidebar is not
     the place to report that a count could not be read. */
  React.useEffect(() => {
    if (!canSeeHolds) return;
    let live = true;
    axios
      .get<{ count: number }>(`${API_BASE_URL}/sales/credit-holds/count`, { headers: authHeader() })
      .then((r) => { if (live) setCounts((c) => ({ ...c, creditHolds: r.data.count })); })
      .catch(() => undefined);
    return () => { live = false; };
  }, [canSeeHolds, pathname, liveTick]);

  /* NEW ORDERS / NEW CUSTOMERS (the owner, 30 Sep). Opening the page is what
     clears it: on /sales/orders the orders marker is moved up to the newest
     order, on /parties/customers the customers marker -- per person, so one
     person looking does not clear it for another. */
  React.useEffect(() => {
    if (!getsNewBadges) return;
    let live = true;
    const area = pathname.startsWith("/sales/orders") ? "orders"
      : pathname.startsWith("/parties/customers") ? "customers" : null;
    void (async () => {
      try {
        if (area) await axios.post(`${API_BASE_URL}/badges/${area}/seen`, {}, { headers: authHeader() });
        const r = await axios.get<{ newOrders: number; newCustomers: number }>(
          `${API_BASE_URL}/badges`, { headers: authHeader() });
        if (live) setCounts((c) => ({ ...c, newOrders: r.data.newOrders, newCustomers: r.data.newCustomers }));
      } catch {
        /* silent, as above */
      }
    })();
    return () => { live = false; };
  }, [getsNewBadges, pathname, liveTick]);

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-navy-900/60 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
          aria-hidden
        />
      )}

      <aside
        className={cn(
          "fixed lg:sticky top-0 left-0 z-40 h-screen bg-white dark:bg-navy-950 border-r border-slate-200 dark:border-navy-800 flex flex-col transition-[width,transform] duration-200",
          collapsed ? "w-[72px]" : "w-64",
          "lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Brand */}
        <div className="h-16 flex items-center gap-3 px-4 border-b border-slate-200 dark:border-navy-800 flex-shrink-0">
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
            {/* The logo is a wide wordmark (368 x 182): it is fitted whole into
                a 2:1 box rather than cropped into a square (the owner, 8 Nov). */}
            <div className={cn("relative rounded-md overflow-hidden flex-shrink-0", collapsed ? "w-10 h-6" : "w-[88px] h-11")}>
              <Image
                src="/vizo-logo.png"
                alt={companyName || "Logo"}
                fill
                sizes="88px"
                className="object-contain dark:hidden"
                priority
              />
              <Image
                src="/vizo-logo-dark.jpg"
                alt={companyName || "Logo"}
                fill
                sizes="88px"
                className="object-contain hidden dark:block"
                priority
              />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-sm font-bold text-navy-900 dark:text-white leading-tight truncate min-h-[1.25em]">
                  {companyName}
                </div>
                <div className="text-2xs text-slate-500 dark:text-slate-400 leading-tight truncate">
                  {me.roleLabel}
                </div>
              </div>
            )}
          </Link>
        </div>

        {/* Nav tree */}
        <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 py-4 space-y-0.5">
          {navigation.map((node, idx) => (
            <NavRenderer
              key={idx}
              node={node}
              activeMatch={activeMatch}
              collapsed={collapsed}
              counts={counts}
            />
          ))}
        </nav>

        {/* Footer */}
        <div className="px-3 py-3 border-t border-slate-200 dark:border-navy-800 flex items-center justify-between flex-shrink-0">
          {!collapsed && (
            <div className="text-2xs text-slate-400 dark:text-slate-500">
              v2.0 · Build 2026.05
            </div>
          )}
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="hidden lg:inline-flex items-center justify-center size-8 rounded-md text-slate-500 hover:bg-slate-100 hover:text-navy-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-white transition-colors ml-auto"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeft className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        </div>
      </aside>
    </>
  );
}

/* ───────────── Single nav node renderer (item / group / section) ───────────── */
/** A badge for a nav entry: the live count if it has one, otherwise whatever
    nav-config declared. Renders nothing for a live count of zero. */
function badgeFor(
  entry: { badge?: { text: string; variant: "success" | "warning" | "danger" | "info" | "accent" | "muted" }; liveBadge?: LiveBadgeKey },
  counts: LiveCounts
) {
  if (entry.liveBadge) {
    const n = counts[entry.liveBadge];
    if (!n) return null;
    return <Badge variant="warning">{n}</Badge>;
  }
  return entry.badge ? <Badge variant={entry.badge.variant}>{entry.badge.text}</Badge> : null;
}

function NavRenderer({
  node,
  activeMatch,
  collapsed,
  counts,
}: {
  node: NavNode;
  activeMatch: string;
  collapsed: boolean;
  counts: LiveCounts;
}) {
  if (node.type === "section") {
    if (collapsed) {
      return <div className="my-2 mx-3 h-px bg-slate-200 dark:bg-navy-800" />;
    }
    return (
      <div className="text-2xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-3 pt-4 pb-1.5">
        {node.label}
      </div>
    );
  }

  if (node.type === "item") {
    const Icon = node.icon;
    const active = isActiveMatch(activeMatch, node.match);
    return (
      <Link
        href={node.href}
        className={cn(
          "relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
          collapsed && "justify-center px-2",
          active
            ? "bg-navy-900 text-brand-yellow dark:bg-navy-800 dark:text-brand-yellow"
            : "text-slate-600 hover:bg-slate-50 hover:text-navy-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-white"
        )}
        title={collapsed ? node.label : undefined}
      >
        {active && !collapsed && (
          <span
            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-3 w-0.5 h-1/2 bg-brand-yellow rounded-r"
            aria-hidden
          />
        )}
        <Icon className="size-[18px] flex-shrink-0" />
        {!collapsed && (
          <>
            <span className="flex-1 truncate">{node.label}</span>
            {badgeFor(node, counts)}
          </>
        )}
      </Link>
    );
  }

  // group
  const Icon = node.icon;
  const groupHasActive = node.children.some((c) => isActiveMatch(activeMatch, c.match));
  const groupTotal = node.children.reduce((s, c) => s + (c.liveBadge ? counts[c.liveBadge] ?? 0 : 0), 0);

  if (collapsed) {
    // In collapsed mode, render as a single icon (clicking goes to first child)
    return (
      <Link
        href={node.children[0]?.href ?? "#"}
        className={cn(
          "flex items-center justify-center size-10 mx-auto rounded-lg text-sm font-medium transition-colors",
          groupHasActive
            ? "bg-navy-900 text-brand-yellow dark:bg-navy-800 dark:text-brand-yellow"
            : "text-slate-600 hover:bg-slate-50 hover:text-navy-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-white"
        )}
        title={node.label}
      >
        <Icon className="size-[18px]" />
      </Link>
    );
  }

  return (
    <Collapsible.Root defaultOpen={groupHasActive}>
      <Collapsible.Trigger asChild>
        <button
          type="button"
          className={cn(
            "group/trigger w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
            groupHasActive
              ? "text-navy-900 dark:text-white"
              : "text-slate-600 hover:bg-slate-50 hover:text-navy-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-white"
          )}
        >
          <Icon className="size-[18px] flex-shrink-0" />
          <span className="flex-1 text-left truncate">{node.label}</span>
          {/* A closed group still shows that something inside is waiting. */}
          {groupTotal > 0 && (
            <span className="group-data-[state=open]/trigger:hidden"><Badge variant="warning">{groupTotal}</Badge></span>
          )}
          <ChevronDown className="size-3.5 transition-transform duration-200 group-data-[state=open]/trigger:rotate-180" />
        </button>
      </Collapsible.Trigger>
      <Collapsible.Content className="overflow-hidden data-[state=open]:animate-fade-in">
        <div className="mt-0.5 space-y-0.5">
          {node.children.map((child) => {
            const active = isActiveMatch(activeMatch, child.match);
            return (
              <Link
                key={child.match}
                href={child.href}
                className={cn(
                  "flex items-center gap-2 pl-11 pr-3 py-1.5 rounded-lg text-[13px] transition-colors",
                  active
                    ? "bg-brand-yellow-50 text-brand-yellow-700 font-semibold dark:bg-brand-yellow/10 dark:text-brand-yellow"
                    : "text-slate-600 hover:bg-slate-50 hover:text-navy-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-white"
                )}
              >
                <span className="flex-1 truncate">{child.label}</span>
                {badgeFor(child, counts)}
              </Link>
            );
          })}
        </div>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}

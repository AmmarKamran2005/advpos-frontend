"use client";

import * as React from "react";
import { Sidebar } from "./sidebar";
import { TopBar } from "./top-bar";
import { GlobalShortcuts } from "./global-shortcuts";
import { ShortcutSheet } from "./shortcut-sheet";
import { SessionProvider, useSession } from "@/components/providers/session-provider";
import { Toaster } from "@/components/ui/toaster";

const SIDEBAR_COLLAPSED_KEY = "vizo-sidebar-collapsed";

/* Read through useSyncExternalStore, not an effect, so the collapsed state is
   correct on the very first client render instead of flashing expanded. */
function subscribeToCollapsed(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}
function getCollapsedSnapshot() {
  return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
}
function getCollapsedServerSnapshot() {
  return false;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const storedCollapsed = React.useSyncExternalStore(
    subscribeToCollapsed,
    getCollapsedSnapshot,
    getCollapsedServerSnapshot
  );
  const [override, setOverride] = React.useState<boolean | null>(null);
  const collapsed = override ?? storedCollapsed;
  const [mobileOpen, setMobileOpen] = React.useState(false);

  /* Close mobile sidebar on route navigation */
  React.useEffect(() => {
    if (!mobileOpen) return;
    const close = () => setMobileOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [mobileOpen]);

  function toggleCollapsed() {
    const next = !collapsed;
    setOverride(next);
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
  }

  return (
    <SessionProvider>
      <ShellBody
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      >
        {children}
      </ShellBody>
    </SessionProvider>
  );
}

/**
 * Sits inside the provider so it can wait for the session before painting.
 * Without this every consumer would have to defend against a null user for
 * the few milliseconds before /auth/me answers.
 */
function ShellBody({
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  setMobileOpen,
  children,
}: {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const { user, status, mustChangePassword } = useSession();

  /* Bumped by the top bar's Refresh button when the page on screen has no
     reload of its own registered: a new key remounts the page, so all of its
     fetches run again. See lib/page-refresh.ts. Kept here, the nearest common
     parent of the button and the page, and it changes only on that click. */
  const [refreshKey, setRefreshKey] = React.useState(0);

  /* A temporary password is being replaced first (SessionProvider has already
     sent the router to /setup) -- do not paint the app behind it. */
  if (!user || mustChangePassword) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-navy-900 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 border-2 border-slate-300 dark:border-navy-700 border-t-brand-yellow rounded-full animate-spin" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {status === "unauthenticated"
              ? "Taking you to sign in…"
              : mustChangePassword
              ? "Taking you to choose your password…"
              : "Loading your workspace…"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-900 flex">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapsed={onToggleCollapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          onOpenSidebar={() => setMobileOpen(true)}
          onRemount={() => setRefreshKey((k) => k + 1)}
        />
        {/* A stock warning sticks under the top bar; inside an overflow box
            that never scrolls itself it would not. */}
        <main className="flex-1 overflow-y-auto has-[[data-stock-warning]]:overflow-visible">
          <div className="p-4 sm:p-6 max-w-[1600px] mx-auto w-full">
            <React.Fragment key={refreshKey}>{children}</React.Fragment>
          </div>
        </main>
      </div>
      <GlobalShortcuts />
      <ShortcutSheet />
      <Toaster />
    </div>
  );
}

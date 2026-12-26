"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, use, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import type { PanelRole } from "@/lib/admin-roles";
import { SignOutButton } from "./sign-out-button";
import { BrandMark } from "@/app/_components/logo";

/* Admin frame: collapsible sidebar on desktop (remembered per device), a
   drawer behind a menu button on phones and tablets. See "Sidebars open and
   close" in AGENTS.md. */

/** [label, href, icon path, open to billing staff] */
const nav: [string, string, string, boolean?][] = [
  ["ခြုံငုံကြည့်", "/admin", "M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 4v4h6V4z"],
  ["ဆိုင်များ", "/admin/shops", "M3 9l1.5-5h15L21 9M4 9h16v11H4zM9 20v-6h6v6"],
  ["ငွေကောက်ခံ", "/admin/billing", "M3 7h18v10H3zM3 11h18M7 15h3", true],
  ["ကြေညာချက်", "/admin/announcements", "M4 10v4a1 1 0 001 1h2l5 4V5L7 9H5a1 1 0 00-1 1zM16 9a4 4 0 010 6M19 6a8 8 0 010 12"],
  ["Admin များ", "/admin/admins", "M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6zM9 12l2 2 4-4"],
  ["မှတ်တမ်း", "/admin/activity", "M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z"],
];

// Desktop collapse state in localStorage, read without a setState-in-effect.
const KEY = "easypos.admin.sidebar";
const listeners = new Set<() => void>();
const collapsedStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  get: () => localStorage.getItem(KEY) === "collapsed",
  getServer: () => false,
  set(v: boolean) {
    localStorage.setItem(KEY, v ? "collapsed" : "open");
    listeners.forEach((fn) => fn());
  },
};

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <BrandMark size={36} />
      {compact ? null : (
        <span className="text-[19px] font-bold text-white">
          <span className="text-pink-400">easy</span>POS
        </span>
      )}
    </span>
  );
}

type NavProps = { collapsed: boolean; onNavigate?: () => void; role: Promise<PanelRole> };

/* usePathname suspends on routes with unknown dynamic params (e.g.
   /admin/shops/[id]) under cacheComponents, so the active link is resolved
   inside Suspense; the fallback is the same list with nothing highlighted. */
function NavLinks(props: NavProps) {
  return (
    <Suspense fallback={<NavList {...props} path={null} full={false} />}>
      <ActiveNavList {...props} />
    </Suspense>
  );
}

function ActiveNavList(props: NavProps) {
  const full = use(props.role) === "admin";
  return <NavList {...props} path={usePathname()} full={full} />;
}

/* Until the role is known only the links everyone may use are shown, so
   billing staff never see (or tap) admin-only pages. */
function NavList({ collapsed, onNavigate, path, full }: NavProps & { path: string | null; full: boolean }) {
  return (
    <nav className="space-y-1" aria-label="Admin">
      {nav.filter(([, , , billing]) => full || billing).map(([label, href, d]) => {
        const on = path !== null && (href === "/admin" ? path === "/admin" : path.startsWith(href));
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={on ? "page" : undefined}
            aria-label={collapsed ? label : undefined}
            title={collapsed ? label : undefined}
            className={`flex h-11 items-center gap-3 rounded-xl text-[14.5px] font-medium transition-colors ${collapsed ? "justify-center px-0" : "px-3"} ${
              on ? "bg-pink-500/15 text-white" : "text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 ${on ? "text-pink-300" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={d} />
            </svg>
            {collapsed ? null : <span className="truncate">{label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

const toggleIcon = "M4 5h16v14H4zM9 5v14";

export function AdminShell({ userCard, role, children }: { userCard: ReactNode; role: Promise<PanelRole>; children: ReactNode }) {
  const collapsed = useSyncExternalStore(collapsedStore.subscribe, collapsedStore.get, collapsedStore.getServer);
  const [drawer, setDrawer] = useState(false);

  // Drawer: Escape closes it; the page behind doesn't scroll while open.
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [drawer]);

  return (
    <div className="lp flex min-h-svh flex-1 bg-[#f6f4f5] text-pink-950">
      {/* desktop sidebar */}
      <aside
        id="admin-sidebar"
        className={`sticky top-0 hidden h-svh shrink-0 flex-col bg-[#141012] p-4 transition-[width] duration-200 ease-out motion-reduce:transition-none lg:flex ${collapsed ? "w-[76px]" : "w-64"}`}
      >
        <div className={`flex items-center ${collapsed ? "flex-col gap-3" : "justify-between"} px-1 py-1`}>
          <Link href="/admin" aria-label="EasyPOS admin">
            <Logo compact={collapsed} />
          </Link>
          <button
            type="button"
            onClick={() => collapsedStore.set(!collapsed)}
            aria-expanded={!collapsed}
            aria-controls="admin-sidebar"
            aria-label={collapsed ? "Sidebar ဖွင့်မယ်" : "Sidebar ပိတ်မယ်"}
            title={collapsed ? "Sidebar ဖွင့်မယ်" : "Sidebar ပိတ်မယ်"}
            className="grid h-11 w-11 place-items-center rounded-xl text-white/60 transition-colors hover:bg-white/10 hover:text-white"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={toggleIcon} />
              <path d={collapsed ? "M13 10l2 2-2 2" : "M16 10l-2 2 2 2"} />
            </svg>
          </button>
        </div>
        {collapsed ? null : <p className="mt-1 px-2 text-[12px] font-semibold uppercase tracking-[.14em] text-white/35">Admin</p>}
        <div className="mt-6">
          <NavLinks collapsed={collapsed} role={role} />
        </div>
        <div className={`mt-auto ${collapsed ? "hidden" : ""}`}>{userCard}</div>
        {collapsed ? (
          <div className="mt-auto grid place-items-center text-white/70">
            <SignOutButton compact />
          </div>
        ) : null}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* phone + tablet top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-black/[.06] bg-white/90 px-4 backdrop-blur sm:px-6 lg:hidden">
          <button
            type="button"
            onClick={() => setDrawer(true)}
            aria-expanded={drawer}
            aria-controls="admin-drawer"
            aria-label="Menu ဖွင့်မယ်"
            className="grid h-11 w-11 place-items-center rounded-xl ring-1 ring-black/10 hover:bg-[#f4f1f2]"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <span className="text-[18px] font-bold">
            <span className="text-pink-500">easy</span>POS <span className="text-[12px] font-semibold text-ink-dim">Admin</span>
          </span>
        </header>

        <main className="flex-1 p-5 sm:p-8">{children}</main>
      </div>

      {/* phone + tablet drawer */}
      {drawer ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button type="button" aria-label="Menu ပိတ်မယ်" onClick={() => setDrawer(false)} className="absolute inset-0 bg-[#141012]/55 backdrop-blur-[2px]" />
          <aside id="admin-drawer" className="drawer-in relative flex h-full w-[min(86vw,300px)] flex-col bg-[#141012] p-4">
            <div className="flex items-center justify-between px-1 py-1">
              <Logo />
              <button
                type="button"
                onClick={() => setDrawer(false)}
                aria-label="Menu ပိတ်မယ်"
                className="grid h-11 w-11 place-items-center rounded-xl text-white/70 hover:bg-white/10 hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <div className="mt-6">
              <NavLinks collapsed={false} role={role} onNavigate={() => setDrawer(false)} />
            </div>
            <div className="mt-auto">{userCard}</div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

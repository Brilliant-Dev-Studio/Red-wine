"use client";

import { ThemePicker } from "@/app/_components/theme-picker";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  Fragment,
  Suspense,
  use,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  Clock,
  HeaderSearch,
  Notifications,
  OnlineStatus,
} from "./header-widgets";
import { NAV_GROUPS, SHOP_NAV, type NavGate } from "./nav";
import { BrandMark } from "@/app/_components/logo";

/** What the signed-in person may open, resolved on the server; other links are hidden. */
const AccessCtx = createContext<Promise<NavGate[]> | null>(null);

/* Shop frame: brand-pink sidebar (collapsible to an icon rail on desktop, a drawer
   below lg) and a sticky header. See "Sidebars open and close" in AGENTS.md. */

const KEY = "easypos.shop.sidebar";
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

export function LogoMark() {
  return (
    <BrandMark size={40} className="shadow-[0_6px_16px_-6px_rgba(0,0,0,.45)]" />
  );
}

type NavProps = { collapsed: boolean; onNavigate?: () => void };

function NavLinks(props: NavProps) {
  return (
    <Suspense fallback={<NavSkeleton collapsed={props.collapsed} />}>
      <ActiveNavList {...props} />
    </Suspense>
  );
}

function NavSkeleton({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="space-y-0.5" aria-busy="true" aria-label="Menu ဖွင့်နေပါတယ်">
      {Array.from({ length: 8 }, (_, i) => (
        <div
          key={i}
          className={`flex h-11 items-center gap-3 ${collapsed ? "justify-center" : "px-3"}`}
        >
          <span className="h-5 w-5 shrink-0 animate-pulse rounded-md bg-white/15 motion-reduce:animate-none" />
          {collapsed ? null : (
            <span className="h-3.5 w-28 animate-pulse rounded bg-white/15 motion-reduce:animate-none" />
          )}
        </div>
      ))}
    </div>
  );
}

function ActiveNavList(props: NavProps) {
  const access = useContext(AccessCtx);
  const granted = access ? use(access) : null;
  return <NavList {...props} path={usePathname()} granted={granted} />;
}

function NavList({
  collapsed,
  onNavigate,
  path,
  granted,
}: NavProps & { path: string | null; granted: NavGate[] | null }) {
  return (
    <nav className="space-y-0.5" aria-label="ဆိုင် menu">
      {SHOP_NAV.filter((n) => !granted || granted.includes(n[3])).map(([label, href, d, , group], i, shown) => {
        const first = i === 0 || shown[i - 1][4] !== group;
        const hit = (h: string) => path !== null && (h === "/app" ? path === "/app" : path === h || path.startsWith(`${h}/`));
        // Only the most specific match lights up (/app/products/errors, not also /app/products).
        const on = hit(href) && !SHOP_NAV.some(([, h]) => h.length > href.length && h.startsWith(href) && hit(h));
        return (
          <Fragment key={href}>
          {first ? (
            collapsed ? (
              i ? <div className="mx-3 my-2 border-t border-white/15" role="presentation" /> : null
            ) : (
              <p className={`whitespace-nowrap px-3 pb-1 text-[12px] font-semibold leading-normal text-white/50 ${i ? "pt-3" : "pt-0"}`}>{NAV_GROUPS[group]}</p>
            )
          ) : null}
          <Link
            href={href}
            onClick={onNavigate}
            aria-current={on ? "page" : undefined}
            aria-label={collapsed ? label : undefined}
            title={collapsed ? label : undefined}
            className={`flex h-11 items-center gap-3 rounded-xl text-[14.5px] font-medium transition-colors ${collapsed ? "justify-center px-0" : "px-3"} ${
              on
                ? "bg-white font-semibold text-pink-700 shadow-[0_8px_20px_-10px_rgba(0,0,0,.5)]"
                : "text-white/85 hover:bg-white/10 hover:text-white"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d={d} />
            </svg>
            {collapsed ? null : (
              <span className="truncate whitespace-nowrap">{label}</span>
            )}
          </Link>
          </Fragment>
        );
      })}
    </nav>
  );
}

const iconBtn =
  "grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-dim transition-colors hover:bg-[#f6f4f5] hover:text-pink-950";

export function ShopShell({
  logo,
  brand,
  userCard,
  profile,
  shopSwitch,
  shopStrip,
  access,
  children,
}: {
  logo: ReactNode;
  brand: ReactNode;
  userCard: ReactNode;
  profile: ReactNode;
  /** Owner's shop switcher: a pill in the top bar (sm: up) and a strip under it on phones. */
  shopSwitch?: ReactNode;
  shopStrip?: ReactNode;
  access: Promise<NavGate[]>;
  children: ReactNode;
}) {
  const collapsed = useSyncExternalStore(
    collapsedStore.subscribe,
    collapsedStore.get,
    collapsedStore.getServer,
  );
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    // Switching shop from the drawer's brand switcher closes the drawer too.
    const onSwitch = () => setDrawer(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("ep:shop-switched", onSwitch);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("ep:shop-switched", onSwitch);
      document.body.style.overflow = prev;
    };
  }, [drawer]);

  // ⌘B / Ctrl+B toggles the desktop sidebar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "b" &&
        window.matchMedia("(min-width: 1024px)").matches
      ) {
        e.preventDefault();
        collapsedStore.set(!collapsedStore.get());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const label = collapsed ? "Sidebar ဖွင့်မယ် (⌘B)" : "Sidebar ပိတ်မယ် (⌘B)";

  return (
    <AccessCtx value={access}>
      <div className="ep-ui lp flex min-h-dvh flex-1 bg-[#f6f4f5] text-pink-950">
        {/* desktop sidebar */}
        <aside
          id="shop-sidebar"
          className={`side-skin sticky top-0 hidden h-dvh shrink-0 flex-col text-white transition-[width] duration-200 ease-out motion-reduce:transition-none lg:flex ${collapsed ? "w-[76px]" : "w-64"}`}
        >
          <div
            className={`flex h-[72px] shrink-0 items-center border-b border-white/10 ${collapsed ? "justify-center" : "gap-3 px-4"}`}
          >
            <Link href="/app" aria-label="ပင်မ" className="shrink-0">
              {logo}
            </Link>
            {collapsed ? null : <div className="min-w-0 flex-1">{brand}</div>}
          </div>
          <div className="side-scroll min-h-0 flex-1 overflow-y-auto px-3 pt-3 pb-8">
            <NavLinks collapsed={collapsed} />
          </div>
          {collapsed ? null : (
            <div className="shrink-0 border-t border-white/10 px-3 py-2.5">
              {userCard}
            </div>
          )}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-black/[.06] bg-white/90 px-3 backdrop-blur sm:gap-3 sm:px-5 lg:h-[72px] lg:px-8">
            <button
              type="button"
              onClick={() => setDrawer(true)}
              aria-expanded={drawer}
              aria-controls="shop-drawer"
              aria-label="Menu ဖွင့်မယ်"
              className={`${iconBtn} ring-1 ring-black/[.06] lg:hidden`}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => collapsedStore.set(!collapsed)}
              aria-expanded={!collapsed}
              aria-controls="shop-sidebar"
              aria-label={label}
              title={label}
              className={`${iconBtn} hidden ring-1 ring-black/[.06] lg:grid`}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
                <path d="M9 4.5v15" />
                <path d={collapsed ? "M13 10l2 2-2 2" : "M16 10l-2 2 2 2"} />
              </svg>
            </button>
            {shopSwitch ? <div className="hidden min-w-0 empty:hidden sm:block">{shopSwitch}</div> : null}
            <HeaderSearch />
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <Link
                href="/app/pos"
                aria-label="ရောင်းမယ်"
                className="btn-primary inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-3 text-[14px] font-semibold sm:px-4"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="M3 4h2l2.2 10.5a1.5 1.5 0 001.5 1.2h8.6a1.5 1.5 0 001.5-1.1L21 8H6.2M9 20h.01M17 20h.01" />
                </svg>
                <span className="hidden whitespace-nowrap sm:inline">
                  ရောင်းမယ်
                </span>
              </Link>
              <OnlineStatus />
              <Clock />
              <ThemePicker compact />
              <Notifications />
              {profile}
            </div>
          </header>
          {shopStrip ? <div className="relative z-20 border-b border-black/[.06] bg-white empty:hidden sm:hidden">{shopStrip}</div> : null}

          <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {children}
          </main>
        </div>

        {/* phone + tablet drawer */}
        {drawer ? (
          <div
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="ဆိုင် menu"
          >
            <button
              type="button"
              aria-label="Menu ပိတ်မယ်"
              onClick={() => setDrawer(false)}
              className="absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]"
            />
            <aside
              id="shop-drawer"
              className="drawer-in side-skin relative flex h-full w-[min(86vw,300px)] flex-col text-white"
            >
              <div className="flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-4">
                {logo}
                <div className="min-w-0 flex-1">{brand}</div>
                <button
                  type="button"
                  onClick={() => setDrawer(false)}
                  aria-label="Menu ပိတ်မယ်"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden
                  >
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
              <div className="side-scroll min-h-0 flex-1 overflow-y-auto px-3 pt-3 pb-8">
                <NavLinks
                  collapsed={false}
                  onNavigate={() => setDrawer(false)}
                />
              </div>
              <div className="shrink-0 border-t border-white/10 px-3 py-2.5">
                {userCard}
              </div>
            </aside>
          </div>
        ) : null}
      </div>
    </AccessCtx>
  );
}

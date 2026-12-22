"use client";

import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";

const storageKey = "easypos.dashboard.hidden";
const Hidden = createContext(true);
const Toggle = createContext(() => {});
let fallback = false;

function read() {
  try { return localStorage.getItem(storageKey) === "1"; }
  catch { return fallback; }
}
function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener("pageshow", refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener("pageshow", refresh);
  };
}

// Render masked on the server so a saved preference never flashes amounts on reload.
export function DashboardPrivacy({ children }: { children: ReactNode }) {
  const saved = useSyncExternalStore(subscribe, read, () => true);
  const [override, setOverride] = useState<boolean | null>(null);
  const hidden = override ?? saved;
  function toggle() {
    fallback = !hidden;
    try {
      localStorage.setItem(storageKey, fallback ? "1" : "0");
      window.dispatchEvent(new Event("storage"));
      setOverride(null);
    } catch { setOverride(fallback); }
  }
  return <Hidden.Provider value={hidden}><Toggle.Provider value={toggle}>{children}</Toggle.Provider></Hidden.Provider>;
}

export function BalanceToggle() {
  const hidden = useContext(Hidden);
  const toggle = useContext(Toggle);
  return (
    <button type="button" aria-pressed={hidden} aria-label="ငွေပမာဏ ဖျောက်မယ်" onClick={toggle}
      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-pink-800 ring-1 ring-pink-100 hover:bg-pink-50">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
        <path d="M2 12Q12 -4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>
        {hidden && <path d="M3 3L21 21" />}
      </svg>
      {hidden ? "ငွေပြမယ်" : "ငွေဖျောက်မယ်"}
    </button>
  );
}

export function Financial({ children, mask = null }: { children: ReactNode; mask?: ReactNode }) {
  return useContext(Hidden) ? mask : children;
}

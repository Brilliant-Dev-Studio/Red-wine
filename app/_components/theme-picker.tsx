"use client";

import { useEffect, useState } from "react";

const modes = {
  light: ["Light", "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0"],
  dark: ["Dark", "M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"],
  system: ["System", "M5 4h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM12 17v4m-4 0h8"],
};
type Mode = keyof typeof modes;
const key = "easypos.appearance";

function apply(mode: Mode) {
  const root = document.documentElement;
  root.dataset.appearance = mode;
  root.dataset.theme = mode === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : mode;
}

export function ThemePicker({ compact = false }: { compact?: boolean }) {
  const [mode, setMode] = useState<Mode>("system");
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      const value = document.documentElement.dataset.appearance;
      const mode = value === "light" || value === "dark" ? value : "system";
      setMode(mode);
      apply(mode);
    };
    function storage(e: StorageEvent) {
      if (e.key !== key && e.key !== null) return;
      const value = e.newValue;
      apply(value === "light" || value === "dark" ? value : "system");
      sync();
    }
    sync();
    media.addEventListener("change", sync);
    window.addEventListener("storage", storage);
    window.addEventListener("pageshow", sync);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("storage", storage);
      window.removeEventListener("pageshow", sync);
    };
  }, []);

  function choose(next: Mode) {
    apply(next);
    setMode(next);
    try { localStorage.setItem(key, next); } catch { /* Use this tab's setting when storage is unavailable. */ }
  }

  return (
    <label title={`Theme · ${modes[mode][0]}`} className={`relative inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white text-pink-800 ring-1 ring-black/10 hover:bg-pink-50 focus-within:ring-2 focus-within:ring-pink-400 ${compact ? "w-11" : "px-3"}`}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={modes[mode][1]} />
      </svg>
      {!compact && <span className="text-sm font-semibold">{modes[mode][0]}</span>}
      <select aria-label="Theme" value={mode} onChange={e => choose(e.target.value as Mode)}
        className="absolute inset-0 h-full w-full cursor-pointer text-base opacity-0">
        <option value="light">Light Mode</option>
        <option value="dark">Dark Mode</option>
        <option value="system">System</option>
      </select>
    </label>
  );
}

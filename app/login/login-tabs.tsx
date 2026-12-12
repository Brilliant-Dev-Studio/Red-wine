"use client";

import { useState, useSyncExternalStore } from "react";
import { LoginForm } from "./login-form";
import { StaffLogin, useRememberedShop } from "./staff-login";

type Tab = "owner" | "staff";

// ?as=staff (after a staff sign-out) opens the PIN pad.
const useAsStaff = () =>
  useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("as") === "staff",
    () => false,
  );

/** Owner (email + password) or staff (shop email + PIN). A device that has a shop remembered opens on the PIN pad. */
export function LoginTabs() {
  const remembered = useRememberedShop();
  const asStaff = useAsStaff();
  const [picked, setPicked] = useState<Tab | null>(null);
  const tab: Tab = picked ?? (asStaff || remembered ? "staff" : "owner");

  return (
    <>
      <h1 className="mt-10 text-[clamp(1.6rem,2.4vw,2rem)] short:mt-6 lg:mt-0 short:lg:mt-0">ဆိုင်ထဲ ဝင်မယ်</h1>
      <p className="mt-1 text-[15px] text-ink-dim">{tab === "owner" ? "စာရင်းသွင်းထားတဲ့ email နဲ့ ဝင်ပါ။" : "ဆိုင်ရှင် ပေးထားတဲ့ PIN နဲ့ ဝင်ပါ။"}</p>

      <div role="tablist" aria-label="ဘယ်သူ ဝင်မလဲ" className="mt-6 grid grid-cols-2 gap-1 rounded-2xl short:mt-4 bg-white p-1 ring-1 ring-black/[.07]">
        {(
          [
            ["owner", "ဆိုင်ရှင်"],
            ["staff", "ဝန်ထမ်း (PIN)"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => setPicked(id)}
            className="h-11 whitespace-nowrap rounded-xl text-[14.5px] font-semibold text-ink-dim transition-colors aria-selected:bg-[#141012] aria-selected:text-white"
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "owner" ? <LoginForm /> : <StaffLogin />}
      </div>
    </>
  );
}

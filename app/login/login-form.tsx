"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

/* UI only — no auth provider is wired up yet. Submitting is blocked on the
   client so the browser never falls back to a GET submit, which would put
   the email and password in the URL. Replace onSubmit with the real
   sign-in call when auth exists. */
export function LoginForm() {
  const [show, setShow] = useState(false);
  const [note, setNote] = useState("");

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNote("Login စနစ် မချိတ်ရသေးပါ — UI demo သာ ဖြစ်ပါတယ်။");
  }

  const field =
    "w-full rounded-2xl bg-white px-4 py-3.5 text-[15px] ring-1 ring-black/10 outline-none transition-shadow placeholder:text-ink-dim/50 focus:ring-2 focus:ring-pink-400";

  return (
    <form className="mt-8 space-y-5" onSubmit={onSubmit} noValidate>
      <div>
        <label htmlFor="email" className="mb-2 block text-[14px] font-semibold">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          className={field}
        />
      </div>

      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <label htmlFor="password" className="text-[14px] font-semibold">
            Password
          </label>
          <Link href="/login" className="text-[13px] font-semibold text-pink-600 hover:underline">
            မေ့သွားပြီလား?
          </Link>
        </div>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            className={`${field} pr-12`}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Password ဖျောက်မယ်" : "Password ပြမယ်"}
            aria-pressed={show}
            className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-xl text-ink-dim transition-colors hover:bg-pink-50 hover:text-pink-600"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              {show ? (
                <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A9.5 9.5 0 0112 5c5 0 9 5 9 7a11 11 0 01-2.4 3.4M6.6 6.6C4.4 8 3 10.4 3 12c0 2 4 7 9 7a9.3 9.3 0 004.4-1.1" />
              ) : (
                <path d="M3 12c0-2 4-7 9-7s9 5 9 7-4 7-9 7-9-5-9-7zM12 9a3 3 0 100 6 3 3 0 000-6z" />
              )}
            </svg>
          </button>
        </div>
      </div>

      <label className="flex items-center gap-2.5 text-[14px] text-ink-dim">
        <input type="checkbox" name="remember" defaultChecked className="h-4 w-4 accent-[var(--action)]" />
        ဒီ device မှာ login ဝင်ထားမယ်
      </label>

      <button type="submit" className="btn-primary w-full rounded-full py-3.5 text-[15px] font-semibold">
        Login ဝင်မယ်
      </button>

      {note ? (
        <p role="status" className="rounded-xl bg-amber-50 px-4 py-2.5 text-center text-[13px] text-amber-800">
          {note}
        </p>
      ) : null}
    </form>
  );
}

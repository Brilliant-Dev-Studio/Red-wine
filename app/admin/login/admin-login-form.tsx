"use client";

import { isPanelRole } from "@/lib/admin-roles";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { authClient } from "@/lib/auth-client";

export function AdminLoginForm({ forbidden = false }: { forbidden?: boolean }) {
  const router = useRouter();
  // The dashboard sends non-admins back here with ?error=forbidden.
  const [error, setError] = useState(forbidden ? "ဒီအကောင့်မှာ admin ခွင့် မရှိပါ။" : "");
  const [pending, setPending] = useState(false);
  const [show, setShow] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (!email || !password) {
      setError("Email နဲ့ password ထည့်ပါ။");
      return;
    }

    setPending(true);
    const { data, error: signInError } = await authClient.signIn.email({ email, password });
    if (signInError || !data) {
      setPending(false);
      setError(
        signInError?.status === 429
          ? "ကြိုးစားတာ များလွန်းလို့ ခဏနေမှ ပြန်ကြိုးစားပါ။"
          : "Email ဒါမှမဟုတ် password မှားနေပါတယ်။",
      );
      return;
    }

    // Only the EasyPOS team (admins and billing staff) may use this dashboard.
    if (!isPanelRole((data.user as { role?: string | null }).role)) {
      await authClient.signOut();
      setPending(false);
      setError("ဒီအကောင့်မှာ admin ခွင့် မရှိပါ။");
      return;
    }

    const next = new URLSearchParams(window.location.search).get("next");
    router.replace(next && next.startsWith("/admin") ? next : "/admin");
    router.refresh();
  }

  const field =
    "w-full rounded-2xl bg-[#faf8f9] py-3.5 pl-11 text-[16px] ring-1 ring-black/10 outline-none transition-[box-shadow,background-color] placeholder:text-ink-dim/45 focus:bg-white focus:ring-2 focus:ring-pink-400";
  const iconCls = "pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-dim/60 transition-colors peer-focus:text-pink-500";

  return (
    <form className="mt-7 space-y-5" onSubmit={onSubmit} noValidate>
      <div>
        <label htmlFor="email" className="mb-2 block text-[14px] font-semibold">
          Email
        </label>
        <div className="relative">
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            placeholder="admin@example.com"
            className={`peer ${field} pr-4`}
          />
          <svg viewBox="0 0 24 24" className={iconCls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 6h18v12H3zM3 7l9 6 9-6" />
          </svg>
        </div>
      </div>
      <div>
        <label htmlFor="password" className="mb-2 block text-[14px] font-semibold">
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Password ထည့်ပါ"
            className={`peer ${field} pr-12`}
          />
          <svg viewBox="0 0 24 24" className={iconCls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 11h14v10H5zM8 11V7a4 4 0 018 0v4M12 15v2" />
          </svg>
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Password ဖျောက်မယ်" : "Password ပြမယ်"}
            aria-pressed={show}
            className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-xl text-ink-dim hover:bg-pink-50 hover:text-pink-600"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={show ? "M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A9.5 9.5 0 0112 5c5 0 9 5 9 7a11 11 0 01-2.4 3.4M6.6 6.6C4.4 8 3 10.4 3 12c0 2 4 7 9 7a9.3 9.3 0 004.4-1.1" : "M3 12c0-2 4-7 9-7s9 5 9 7-4 7-9 7-9-5-9-7zM12 9a3 3 0 100 6 3 3 0 000-6z"} />
            </svg>
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-2.5 text-[13.5px] text-red-700">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className="btn-primary inline-flex w-full items-center justify-center gap-2.5 rounded-full py-3.5 text-[15px] font-semibold disabled:cursor-wait disabled:opacity-80"
      >
        {pending ? <Spinner className="h-[18px] w-[18px]" /> : null}
        {pending ? "ဝင်နေပါတယ်…" : "Dashboard ဝင်မယ်"}
      </button>
    </form>
  );
}

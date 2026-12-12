"use client";

import { isPanelRole } from "@/lib/admin-roles";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { authClient } from "@/lib/auth-client";

const URL_ERRORS: Record<string, string> = {
  admin: "ဒါက admin အကောင့်ပါ။ Admin dashboard ကနေ ဝင်ပါ။",
  "no-shop": "ဒီအကောင့်နဲ့ ချိတ်ထားတဲ့ ဆိုင် မရှိပါ။ EasyPOS ကို ဆက်သွယ်ပါ။",
};

// ?error= from a redirect (read without Suspense; empty on the server).
function useUrlError() {
  return useSyncExternalStore(
    () => () => {},
    () => URL_ERRORS[new URLSearchParams(window.location.search).get("error") ?? ""] ?? "",
    () => "",
  );
}

/* Shop owner sign-in. Accounts are made by EasyPOS admins only, so there is
   no sign-up and no self-service reset: a forgotten password is reset by an
   admin, and the owner must pick a new one on next sign-in. */
export function LoginForm() {
  const router = useRouter();
  const urlError = useUrlError();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [show, setShow] = useState(false);
  const [forgot, setForgot] = useState(false);
  const message = error ?? urlError;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setError(null);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (!email || !password) return setError("Email နဲ့ password ထည့်ပါ။");

    setPending(true);
    const { data, error: err } = await authClient.signIn.email({ email, password, rememberMe: form.get("remember") === "on" });
    if (err || !data) {
      setPending(false);
      const code = (err as { code?: string } | null)?.code;
      return setError(
        code === "BANNED_USER"
          ? "ဒီဆိုင်ကို ယာယီ ပိတ်ထားပါတယ်။ EasyPOS ကို ဆက်သွယ်ပါ။"
          : err?.status === 429
            ? "ကြိုးစားတာ များလွန်းလို့ ခဏနေမှ ပြန်ကြိုးစားပါ။"
            : "Email ဒါမှမဟုတ် password မှားနေပါတယ်။",
      );
    }

    // Admins have their own dashboard; keep the two apart.
    if (isPanelRole((data.user as { role?: string | null }).role)) {
      await authClient.signOut();
      setPending(false);
      return setError(URL_ERRORS.admin);
    }

    // /app sends owners who must change their password on to /app/password.
    const next = new URLSearchParams(window.location.search).get("next");
    router.replace(next && next.startsWith("/app") ? next : "/app");
    router.refresh();
  }

  const field =
    "w-full rounded-2xl bg-white px-4 py-3.5 text-[16px] ring-1 ring-black/10 outline-none transition-shadow placeholder:text-ink-dim/50 focus:ring-2 focus:ring-pink-400";

  return (
    <form className="mt-8 space-y-5" onSubmit={onSubmit} noValidate>
      <div>
        <label htmlFor="email" className="mb-2 block text-[14px] font-semibold">
          Email
        </label>
        <input id="email" name="email" type="email" inputMode="email" autoComplete="username" placeholder="you@example.com" required className={field} />
      </div>

      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <label htmlFor="password" className="text-[14px] font-semibold">
            Password
          </label>
          <button
            type="button"
            onClick={() => setForgot((v) => !v)}
            aria-expanded={forgot}
            aria-controls="forgot-help"
            className="-my-3 h-11 px-1 text-[13px] font-semibold text-pink-600 hover:underline"
          >
            မေ့သွားပြီလား?
          </button>
        </div>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            required
            className={`${field} pr-14`}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Password ဖျောက်မယ်" : "Password ပြမယ်"}
            aria-pressed={show}
            className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-xl text-ink-dim transition-colors hover:bg-pink-50 hover:text-pink-600"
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
        {forgot ? (
          <p id="forgot-help" className="mt-2 rounded-xl bg-[#f4f1f2] px-4 py-3 text-[13.5px] leading-relaxed text-ink-dim">
            EasyPOS ကို ဖုန်း / Viber နဲ့ ဆက်သွယ်ပါ။ ယာယီ password အသစ် ပေးပါမယ်၊ ဝင်ပြီးရင် ကိုယ်ပိုင် password ပြောင်းရပါမယ်။
          </p>
        ) : null}
      </div>

      <label className="flex min-h-11 items-center gap-2.5 text-[14px] text-ink-dim">
        <input type="checkbox" name="remember" defaultChecked className="h-5 w-5 accent-[var(--action)]" />
        ဒီ device မှာ login ဝင်ထားမယ်
      </label>

      {message ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[13.5px] text-red-700">
          {message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className="btn-primary inline-flex w-full items-center justify-center gap-2.5 rounded-full py-3.5 text-[15px] font-semibold disabled:cursor-wait disabled:opacity-80"
      >
        {pending ? <Spinner className="h-[18px] w-[18px]" /> : null}
        {pending ? "ဝင်နေပါတယ်…" : "Login ဝင်မယ်"}
      </button>
    </form>
  );
}

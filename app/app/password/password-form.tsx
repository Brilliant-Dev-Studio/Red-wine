"use client";

import { useActionState } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { changeOwnPassword, type PasswordState } from "./actions";

const field =
  "w-full rounded-2xl bg-white px-4 py-3.5 text-[16px] ring-1 ring-black/10 outline-none transition-shadow placeholder:text-ink-dim/50 focus:ring-2 focus:ring-pink-400 aria-[invalid=true]:ring-red-300";

/** `onSave` defaults to the shop owner's action; the admin area passes its own. */
export function PasswordForm({ forced, onSave = changeOwnPassword }: { forced: boolean; onSave?: (prev: PasswordState, form: FormData) => Promise<PasswordState> }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(onSave, null);
  const err = (f: "current" | "next" | "confirm") =>
    state?.field === f ? (
      <p id={`${f}-error`} role="alert" className="mt-1.5 text-[13px] text-red-600">
        {state.error}
      </p>
    ) : null;
  const invalid = (f: string) => (state?.field === f ? { "aria-invalid": true, "aria-describedby": `${f}-error` } : {});

  return (
    <form action={action} className="mt-7 space-y-5" noValidate>
      <div>
        <label htmlFor="current" className="mb-2 block text-[14px] font-semibold">
          {forced ? "ယာယီ password" : "လက်ရှိ password"}
        </label>
        <input id="current" name="current" type="password" autoComplete="current-password" required className={field} {...invalid("current")} />
        {err("current")}
      </div>
      <div>
        <label htmlFor="next" className="mb-2 block text-[14px] font-semibold">
          Password အသစ်
        </label>
        <input id="next" name="next" type="password" autoComplete="new-password" minLength={8} required placeholder="အနည်းဆုံး ၈ လုံး" className={field} {...invalid("next")} />
        {err("next")}
      </div>
      <div>
        <label htmlFor="confirm" className="mb-2 block text-[14px] font-semibold">
          Password အသစ် ထပ်ရိုက်ပါ
        </label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className={field} {...invalid("confirm")} />
        {err("confirm")}
      </div>
      {state && !state.field ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[13.5px] text-red-700">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className="btn-primary inline-flex w-full items-center justify-center gap-2.5 rounded-full py-3.5 text-[15px] font-semibold disabled:cursor-wait disabled:opacity-80"
      >
        {pending ? <Spinner className="h-[18px] w-[18px]" /> : null}
        {pending ? "သိမ်းနေပါတယ်…" : "Password သိမ်းမယ်"}
      </button>
    </form>
  );
}

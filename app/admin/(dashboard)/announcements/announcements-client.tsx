"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { AnnouncementCard } from "@/app/_components/announcement-card";
import { Spinner } from "@/app/_components/ui/spinner";
import type { AnnouncementRow } from "@/lib/announcements";
import type { AnnouncementTone } from "@/lib/db/admin-schema";
import { planName } from "@/lib/pricing";
import { btnGhost, btnPrimary, ConfirmSheet, ErrorText, input, Sheet } from "../shops/[id]/detail-client";
import { endAnnouncement, postAnnouncement, type PostState } from "./actions";

const DAYS: [number, string][] = [
  [1, "၁ ရက်"],
  [3, "၃ ရက်"],
  [7, "၇ ရက်"],
  [30, "၃၀ ရက်"],
  [0, "ကိုယ်တိုင် ပိတ်မှ"],
];
const TONES: [AnnouncementTone, string][] = [
  ["info", "သတင်း"],
  ["warning", "သတိပေးချက်"],
];
// Older announcements may name one of the retired plans.
const audienceLabel = (a: string) => (a === "all" ? "ဆိုင်အားလုံး" : `${planName(a)} ဆိုင်တွေ`);
const fmtDay = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Yangon", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

const chip = (on: boolean) => `h-12 rounded-2xl px-3 text-[14.5px] font-semibold ring-1 whitespace-nowrap ${on ? "bg-pink-50 ring-2 ring-pink-500" : "ring-black/10 hover:bg-[#fcf8fa]"}`;

function Chips<T extends string | number>({ label, value, options, onChange, cols }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; cols: string }) {
  return (
    <div>
      <p className="mb-2 text-[14px] font-semibold">{label}</p>
      <div role="radiogroup" aria-label={label} className={`grid gap-2 ${cols}`}>
        {options.map(([v, l]) => (
          <button key={String(v)} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={chip(value === v)}>
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- new ---------- */

export function NewAnnouncementButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${btnPrimary} h-12 w-full px-5 text-[15px] sm:w-auto`}>
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
        ကြေညာချက် တင်မယ်
      </button>
      {open ? <NewSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function NewSheet({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tone, setTone] = useState<AnnouncementTone>("info");
  const [days, setDays] = useState(7);
  const [state, action, pending] = useActionState<PostState, FormData>(async (prev, form) => {
    const r = await postAnnouncement(prev, form);
    if (r?.ok) {
      router.refresh();
      onClose();
    }
    return r;
  }, null);
  const err = state && !state.ok ? state : null;

  return (
    <Sheet title="ကြေညာချက် တင်မယ်" onClose={onClose} busy={pending}>
      <form action={action} className="space-y-5" noValidate>
        <input type="hidden" name="tone" value={tone} />
        <input type="hidden" name="days" value={days} />
        <div>
          <label htmlFor="ann-title" className="mb-1.5 block text-[14px] font-semibold">
            ခေါင်းစဉ်
          </label>
          <input
            id="ann-title"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            required
            autoComplete="off"
            placeholder="ဥပမာ – ဒီည ၁၁ နာရီ ၁၅ မိနစ် ပြင်ဆင်မှု လုပ်မယ်"
            className={input}
            aria-invalid={err?.field === "title" || undefined}
          />
          {err?.field === "title" ? <ErrorText>{err.error}</ErrorText> : null}
        </div>
        <div>
          <label htmlFor="ann-body" className="mb-1.5 block text-[14px] font-semibold">
            အသေးစိတ် <span className="font-normal text-ink-dim">(မထည့်လည်း ရ)</span>
          </label>
          <textarea
            id="ann-body"
            name="body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={400}
            rows={3}
            className={`${input} h-auto py-3 leading-relaxed`}
            aria-invalid={err?.field === "body" || undefined}
          />
          {err?.field === "body" ? <ErrorText>{err.error}</ErrorText> : null}
        </div>
        <Chips label="အမျိုးအစား" value={tone} options={TONES} onChange={setTone} cols="grid-cols-2" />
        <Chips label="ဘယ်လောက်ကြာ ပြမလဲ" value={days} options={DAYS} onChange={setDays} cols="grid-cols-2 sm:grid-cols-3" />

        <div>
          <p className="mb-2 text-[14px] font-semibold">ဆိုင်တွေ မြင်ရမယ့်ပုံ</p>
          <AnnouncementCard title={title.trim() || "ခေါင်းစဉ်"} body={body.trim() || null} tone={tone} />
        </div>

        {err && !err.field ? <ErrorText>{err.error}</ErrorText> : null}
        <button type="submit" disabled={pending} aria-busy={pending} className={`${btnPrimary} h-12 w-full text-[15px]`}>
          {pending ? <Spinner className="h-[18px] w-[18px]" /> : null}
          တင်မယ်
        </button>
      </form>
    </Sheet>
  );
}

/* ---------- list ---------- */

export function AnnouncementList({ rows }: { rows: AnnouncementRow[] }) {
  const [ending, setEnding] = useState<AnnouncementRow | null>(null);
  if (rows.length === 0) {
    return (
      <div className="rounded-3xl bg-white p-10 text-center ring-1 ring-black/[.06]">
        <h2 className="text-[17px]">ကြေညာချက် မရှိသေးပါ</h2>
        <p className="mt-1 text-[14px] leading-relaxed text-ink-dim">Feature အသစ်၊ ပြင်ဆင်ချိန်၊ ပိတ်ရက် စတာတွေကို ဆိုင်တွေဆီ ဒီကနေ ပြောပါ။</p>
      </div>
    );
  }
  return (
    <>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.id} className={`rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-5 ${r.live ? "" : "opacity-70"}`}>
            <AnnouncementCard title={r.title} body={r.body} tone={r.tone} />
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-relaxed text-ink-dim">
                {r.live ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden />
                    ပြနေတယ်
                  </span>
                ) : (
                  <span className="rounded-full bg-[#f4f1f2] px-2.5 py-0.5 font-semibold">ပြီးပြီ</span>
                )}
                <span>{audienceLabel(r.audience)}</span>
                <span aria-hidden>·</span>
                <span className="num whitespace-nowrap">
                  {r.endedAt ? `${fmtDay(r.endedAt)} ပိတ်ခဲ့` : r.endsAt ? `${fmtDay(r.endsAt)} အထိ` : "ကိုယ်တိုင် ပိတ်မှ"}
                </span>
                <span aria-hidden>·</span>
                <span className="whitespace-nowrap">
                  {r.createdByName} · <span className="num">{fmtDay(r.createdAt)}</span>
                </span>
              </p>
              {r.live ? (
                <button type="button" onClick={() => setEnding(r)} className={`${btnGhost} w-full text-red-700 sm:w-auto`}>
                  ပိတ်မယ်
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {ending ? (
        <ConfirmSheet
          title="ကြေညာချက် ပိတ်မယ်"
          confirmLabel="ပိတ်မယ်"
          danger
          run={() => endAnnouncement(ending.id)}
          onClose={() => setEnding(null)}
          body={<p>&ldquo;{ending.title}&rdquo; ကို ဆိုင်တွေမှာ ချက်ချင်း မပြတော့ပါ။</p>}
        />
      ) : null}
    </>
  );
}

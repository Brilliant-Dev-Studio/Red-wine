"use client";

import { useId, useState } from "react";

type Step = { title: string; body: string };

type Mode = {
  key: "shop" | "chair";
  label: string;
  tagline: string;
  steps: Step[];
  ticket: {
    heading: string;
    sub: string;
    lines: [string, string, string][];
    total: string;
    footnote: string;
  };
};

const modes: Mode[] = [
  {
    key: "shop",
    label: "ဆိုင်ကောင်တာ",
    tagline: "ကုန်စုံဆိုင်၊ ကော်ဖီဆိုင်၊ မုန့်ဆိုင်၊ ဖုန်းဆိုင်",
    steps: [
      {
        title: "ပစ္စည်းကို နှိပ်ပြီး ဘောက်ချာထဲ ထည့်",
        body: "ရှာ၊ barcode ဖတ် သို့မဟုတ် ကတ်ကို နှိပ်ပါ။ ထပ်နှိပ်တိုင်း အရေအတွက် တိုးသွားပါမယ်။",
      },
      {
        title: "ငွေသား၊ Wallet၊ ငွေလွှဲ — ကြိုက်တာနဲ့ ယူ",
        body: "ငွေသားဆိုရင် ပြန်အမ်းငွေ ပြပေးတယ်။ ငွေလွှဲဆိုရင် slip ပုံ တွဲထားပြီး အတည်ပြုတဲ့အထိ Pending နဲ့ ထားပါတယ်။",
      },
      {
        title: "ဘောက်ချာ ထုတ်ပေး",
        body: "Print ထုတ်၊ ပုံအဖြစ် share သို့မဟုတ် link ပို့။ ရောင်းပြီးတာနဲ့ stock အလိုအလျောက် လျော့သွားပါတယ်။",
      },
      {
        title: "တစ်နေ့တာ စာရင်းပိတ်",
        body: "ငွေပေးချေမှု အမျိုးအစားအလိုက် ဝင်ငွေ၊ အသုံးစရိတ်၊ ဗီရိုထဲ ရှိသင့်တဲ့ ငွေ — screen တစ်ခုတည်းမှာ။",
      },
    ],
    ticket: {
      heading: "Voucher #1088",
      sub: "11:04",
      lines: [
        ["ကော်ဖီမစ် (၃၀ ထုပ်)", "× 2", "12,400"],
        ["ရေသန့် 1L", "× 6", "4,800"],
        ["ပေါင်မုန့်", "× 1", "2,300"],
      ],
      total: "19,500",
      footnote: "ငွေလွှဲ · slip တွဲပြီး · Pending",
    },
  },
  {
    key: "chair",
    label: "ဆံပင်ညှပ် / အလှပြင်",
    tagline: "ဆံပင်ညှပ်ဆိုင်၊ အလှပြင်ဆိုင်၊ Nail & Spa",
    steps: [
      {
        title: "Walk-in ဖြစ်ဖြစ် ချိန်းထားတာဖြစ်ဖြစ် တန်းစီ",
        body: "စာရင်းတစ်ခုတည်းမှာ။ နောက်တစ်ယောက် ဘယ်သူလဲ၊ ဘယ်လောက် စောင့်ရမလဲ အားလုံး မြင်ရပါတယ်။",
      },
      {
        title: "ဆရာ ရွေး၊ ဝန်ဆောင်မှု ထည့်",
        body: "ညှပ်၊ မုတ်ဆိတ်၊ ဆေးဆိုး၊ add-on အားလုံး ticket တစ်ခုထဲမှာ။ ဖောက်သည်ရဲ့ နောက်ဆုံးလာတုန်းက မှတ်စုလည်း တွဲပြပါတယ်။",
      },
      {
        title: "ပြီးရင် ငွေယူ၊ ပြီးပြီ",
        body: "ကုလားထိုင် အားပြီလို့ မှတ်ပြီး ငွေယူပါ။ ဆရာတစ်ယောက်ချင်းစီရဲ့ commission ကို တစ်ခါတည်း တွက်ပေးပါတယ်။",
      },
      {
        title: "Shift ပိတ်",
        body: "ဆရာတစ်ယောက်ချင်းစီရဲ့ ticket နဲ့ commission ပေးဖို့ အဆင်သင့်။ မှတ်စုစာအုပ် မလို၊ လကုန် စကားများစရာ မရှိ။",
      },
    ],
    ticket: {
      heading: "Ticket #214",
      sub: "ကုလားထိုင် ၂ · 14:26",
      lines: [
        ["ဆံပင်ညှပ် — ယောက်ျား", "ကိုမြတ်", "5,000"],
        ["မုတ်ဆိတ် ရိတ်", "ကိုမြတ်", "2,500"],
        ["Hair wax 100g", "× 1", "8,500"],
      ],
      total: "16,000",
      footnote: "ကိုမြတ် commission 1,500 (ဝန်ဆောင်မှု၏ 20%)",
    },
  },
];

export function ModeSwitch() {
  const [active, setActive] = useState<Mode["key"]>("chair");
  const id = useId();
  const mode = modes.find((m) => m.key === active)!;

  return (
    <div>
      <div
        role="tablist"
        aria-label="လုပ်ငန်းအမျိုးအစား"
        className="inline-flex rounded-full bg-raised p-1 ring-1 ring-line"
      >
        {modes.map((m) => {
          const selected = m.key === active;
          return (
            <button
              key={m.key}
              role="tab"
              type="button"
              id={`${id}-tab-${m.key}`}
              aria-selected={selected}
              aria-controls={`${id}-panel`}
              onClick={() => setActive(m.key)}
              className={`mm-body rounded-full px-5 py-2 text-[14px] font-semibold transition-[background-color,color,box-shadow] duration-150 ease-out active:scale-[.97] ${
                selected
                  ? "btn-grad text-white"
                  : "text-ink-dim hover:text-ink"
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>
      <p className="mm-body mt-3 text-[13px] text-ink-dim">{mode.tagline}</p>

      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-tab-${mode.key}`}
        className="mt-10 grid gap-12 lg:grid-cols-[1fr_minmax(0,20rem)] lg:gap-16"
      >
        <ol key={mode.key} className="grid gap-x-10 gap-y-9 sm:grid-cols-2">
          {mode.steps.map((s, i) => (
            <li
              key={s.title}
              className="mode-step"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <span className="tnum grid h-9 w-9 place-items-center rounded-xl bg-pink-50 text-[14px] font-bold text-pink-text">
                {i + 1}
              </span>
              <h3 className="mm mt-4 text-[16.5px]">{s.title}</h3>
              <p className="mm-body mt-1.5 max-w-[42ch] text-[14px] text-ink-dim">
                {s.body}
              </p>
            </li>
          ))}
        </ol>

        {/* Mini voucher — paper grey, like the real receipt */}
        <div
          key={`${mode.key}-ticket`}
          className="mode-step perforate self-start bg-paper px-6 pt-7 text-paper-ink shadow-[0_40px_70px_-40px_rgba(28,4,16,.55)]"
        >
          <div className="flex items-start justify-between gap-3">
            <b className="display text-[15px]">{mode.ticket.heading}</b>
            <span className="mm-body text-[11px] text-paper-dim">
              {mode.ticket.sub}
            </span>
          </div>
          <hr className="my-4 border-t border-dashed border-paper-rule" />
          {mode.ticket.lines.map(([n, m, a]) => (
            <div key={n} className="flex justify-between gap-3 py-1 text-[13px]">
              <span className="mm-body">
                {n}
                <em className="block text-[11px] not-italic text-paper-dim">
                  {m}
                </em>
              </span>
              <span className="tnum font-semibold">{a}</span>
            </div>
          ))}
          <hr className="my-4 border-t border-dashed border-paper-rule" />
          <div className="flex items-baseline justify-between">
            <span className="mm-body text-[12px] text-paper-dim">ကောက်ရမည်</span>
            <span className="amount text-[28px]">
              {mode.ticket.total}
              <small className="ml-1 text-[11px] font-medium tracking-normal text-paper-dim">
                MMK
              </small>
            </span>
          </div>
          <p className="mm-body pb-7 pt-3 text-[12px] text-paper-dim">
            {mode.ticket.footnote}
          </p>
        </div>
      </div>
    </div>
  );
}

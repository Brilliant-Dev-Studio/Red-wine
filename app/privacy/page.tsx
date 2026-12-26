import { publicMetadata } from "@/lib/public-seo";
import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/app/_components/landing/site-chrome";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { TocLinks } from "./toc";

/*
 * Privacy policy. Plain Burmese for shop owners, written from what the app
 * actually stores (see lib/db/*-schema.ts) — update this page when that changes.
 *
 * TODO(legal): fill CONTACT before launch, and have the policy reviewed.
 * The retention periods below are the intended practice; confirm them.
 */

const BRAND = "EasyPOS";
const UPDATED = "၆ ဒီဇင်ဘာ ၂၀၂၆";
const CONTACT = {
  email: "privacy@example.com", // TODO(legal): real support / privacy address
  phone: "09 XXX XXX XXX", // TODO(legal): real support phone / Viber
};

export const metadata = publicMetadata(
  "/privacy",
  `ကိုယ်ရေး အချက်အလက် မူဝါဒ — ${BRAND}`,
  `${BRAND} က ဆိုင်ပိုင်ရှင်၊ ဝန်ထမ်းနဲ့ ဖောက်သည်တွေရဲ့ အချက်အလက်ကို ဘယ်လို သိမ်း၊ သုံး၊ ကာကွယ်လဲ။`,
);

const SECTIONS = [
  { id: "who", title: "ဒီမူဝါဒက ဘယ်သူ့အတွက်လဲ" },
  { id: "collect", title: "ဘာတွေ သိမ်းလဲ" },
  { id: "use", title: "ဘာအတွက် သုံးလဲ" },
  { id: "shop-data", title: "ဆိုင်ရဲ့ ဒေတာက ဆိုင်ပိုင်" },
  { id: "share", title: "ဘယ်သူနဲ့ မျှလဲ" },
  { id: "cookies", title: "Cookie နဲ့ စက်ထဲ မှတ်ထားတာ" },
  { id: "security", title: "ဘယ်လို ကာကွယ်လဲ" },
  { id: "retention", title: "ဘယ်လောက်ကြာ သိမ်းလဲ" },
  { id: "rights", title: "သင့်ရဲ့ အခွင့်အရေး" },
  { id: "children", title: "ကလေးငယ်များ" },
  { id: "changes", title: "မူဝါဒ ပြောင်းလဲခြင်း" },
  { id: "contact", title: "ဆက်သွယ်ရန်" },
] as const;

const SUMMARY: [Icon3DName, string, string][] = [
  ["money-bag", "ဒေတာ မရောင်းဘူး", "သင့်ဆိုင်ရဲ့ ဒေတာကို ဘယ်သူ့ကိုမှ မရောင်းဘူး၊ ကြော်ငြာအတွက် မသုံးဘူး။"],
  ["store", "ဆိုင်ဒေတာ ဆိုင်ပိုင်", "ပစ္စည်း၊ အရောင်း၊ ဖောက်သည် စာရင်းတွေက သင့်ဆိုင်ပိုင်ပါ။ ကျွန်တော်တို့က သိမ်းပေးရုံပဲ။"],
  ["locked", "Tracker မပါဘူး", "Google Analytics လို ခြေရာခံ script၊ ကြော်ငြာ cookie တွေ မသုံးဘူး။"],
  ["clipboard", "ထုတ်ယူ / ဖျက် လို့ရတယ်", "ဆိုင်ဒေတာ ထုတ်ပေးဖို့ ဒါမှမဟုတ် ဖျက်ပေးဖို့ အချိန်မရွေး တောင်းဆိုနိုင်တယ်။"],
];

export default function PrivacyPage() {
  return (
    <div className="lp flex flex-1 flex-col bg-[#faf8f6] text-[#1d1a1b]">
      <SiteHeader />


      <main className="flex-1 pb-20">
        {/* hero */}
        <div className="relative overflow-hidden bg-gradient-to-br from-pink-500 to-pink-700 text-white">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-pink-300/20 blur-3xl" />
          <div className="relative mx-auto flex max-w-6xl items-center gap-6 px-5 pb-20 pt-10 sm:px-8 sm:pb-24 sm:pt-14">
            <div className="min-w-0 flex-1">
              <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold ring-1 ring-white/20">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />
                </svg>
                မူဝါဒ
              </p>
              <h1 className="mt-3 text-[28px] font-bold leading-[1.5] sm:text-[40px]">ကိုယ်ရေး အချက်အလက် မူဝါဒ</h1>
              <p className="mt-2 max-w-2xl text-[15.5px] leading-[1.8] text-white/85">
                {BRAND} က သင့်ဆိုင်၊ ဝန်ထမ်းနဲ့ ဖောက်သည်တွေရဲ့ အချက်အလက်ကို ဘာသိမ်းလဲ၊ ဘာသုံးလဲ၊ ဘယ်လို ကာကွယ်လဲ — ရိုးရိုးရှင်းရှင်း ရှင်းပြထားပါတယ်။
              </p>
              <p className="mt-4 text-[13.5px] text-white/75">
                နောက်ဆုံး ပြင်ဆင်ချိန် — <span className="whitespace-nowrap font-semibold text-white">{UPDATED}</span>
              </p>
            </div>
            <Icon3D name="locked" size={96} className="hidden shrink-0 drop-shadow-[0_18px_30px_rgba(60,0,20,.35)] sm:block" />
          </div>
        </div>

        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          {/* summary, overlapping the hero */}
          <section aria-labelledby="tldr" className="relative -mt-12 rounded-3xl bg-white p-5 shadow-[0_24px_50px_-28px_rgba(80,10,40,.45)] ring-1 ring-black/[.05] sm:-mt-14 sm:p-7">
            <h2 id="tldr" className="text-[17px] font-bold leading-[1.6]">
              အတိုချုပ်
            </h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {SUMMARY.map(([icon, t, d]) => (
                <li key={t} className="rounded-2xl bg-gradient-to-b from-pink-50/70 to-white p-4 ring-1 ring-pink-100/70">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white ring-1 ring-pink-100">
                    <Icon3D name={icon} size={30} />
                  </span>
                  <span className="mt-3 block text-[15px] font-semibold leading-[1.6]">{t}</span>
                  <span className="mt-1 block text-[14px] leading-[1.75] text-[#5b5357]">{d}</span>
                </li>
              ))}
            </ul>
          </section>

        <div className="mt-10 grid gap-8 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-10">
          {/* contents: sticky card on desktop, fold-out on phones and tablets */}
          <nav aria-label="မာတိကာ" className="lg:sticky lg:top-28 lg:self-start">
            <details className="group rounded-2xl bg-white ring-1 ring-black/[.06] lg:hidden">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-[15px] font-semibold">
                မာတိကာ
                <svg viewBox="0 0 24 24" className="h-5 w-5 transition-transform group-open:rotate-180 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </summary>
              <TocLinks items={SECTIONS} className="border-t border-black/[.06] px-2 py-2 md:grid md:grid-cols-2" />
            </details>
            <div className="hidden rounded-3xl bg-white p-3 ring-1 ring-black/[.06] lg:block">
              <p className="px-3 pb-1 pt-1 text-[13px] font-semibold text-[#5b5357]">မာတိကာ</p>
              <TocLinks items={SECTIONS} spy />
            </div>
          </nav>

          {/* body */}
          <article className="min-w-0 space-y-5 text-[15.5px] leading-[1.85] text-[#2b2628]">
            <Section n={1} id="who">
              <p>
                {BRAND} က လက်လီဆိုင်၊ အွန်လိုင်းရှော့ပ်နဲ့ ဝန်ဆောင်မှု လုပ်ငန်းတွေ သုံးတဲ့ အရောင်းစနစ် (POS) ပါ။ ဒီမူဝါဒက ဒီလူတွေအတွက်ပါ။
              </p>
              <ul className="list">
                <li>
                  <b>ဆိုင်ပိုင်ရှင်</b> — {BRAND} အကောင့် ပိုင်တဲ့သူ
                </li>
                <li>
                  <b>ဝန်ထမ်း</b> — ဆိုင်ပိုင်ရှင်က ထည့်ပေးထားလို့ PIN နဲ့ ဝင်သုံးတဲ့ ငွေကိုင်၊ မန်နေဂျာ
                </li>
                <li>
                  <b>ဖောက်သည်</b> — ဆိုင်က ဖောက်သည် စာရင်းထဲ နာမည်၊ ဖုန်း ထည့်ထားတဲ့သူ
                </li>
                <li>
                  <b>Website လာကြည့်သူ</b>
                </li>
              </ul>
            </Section>

            <Section n={2} id="collect">
              <Sub>ဆိုင်ပိုင်ရှင် အကောင့်</Sub>
              <p>
                Email၊ password၊ ဆိုင်နာမည်၊ ဆိုင်ဖုန်း၊ ဆိုင်လိပ်စာ၊ ဆိုင် ဆက်တင်တွေ (ပြေစာ ပုံစံ၊ ငွေလက်ခံ အကောင့်နံပါတ် စတာ)။ အကောင့်ကို {BRAND} အဖွဲ့က ဖွင့်ပေးတာမို့ ဖွင့်တုန်းက ပေးထားတဲ့ ဆက်သွယ်ရေး အချက်အလက်လည်း ပါတယ်။
              </p>
              <Sub>ဝန်ထမ်း</Sub>
              <p>နာမည်၊ ရာထူး (ငွေကိုင် / မန်နေဂျာ)၊ ခွင့်ပြုချက်တွေ၊ PIN (hash လုပ်ပြီးမှ သိမ်း)၊ နောက်ဆုံး ဝင်ခဲ့ချိန်။</p>
              <Sub>ဆိုင်က ထည့်တဲ့ လုပ်ငန်း ဒေတာ</Sub>
              <p>
                ပစ္စည်း၊ ဈေးနှုန်း၊ အရင်း၊ stock အဝင်အထွက်၊ အရောင်းပြေစာ၊ ငွေပေးချေမှု (ငွေသား၊ KBZPay၊ WavePay စတာ ဘယ်နည်းနဲ့ ပေးလဲ မှတ်တာပဲ)၊ အကြွေး၊ ချိန်းဆိုမှု၊ တန်းစီ ticket၊ ဖောက်သည်ရဲ့ နာမည်၊ ဖုန်း၊ လိပ်စာ၊ မှတ်ချက်။
              </p>
              <Note>
                ငွေပေးချေမှုကို ကျွန်တော်တို့ ကိုယ်တိုင် မလုပ်ဘူး။ ဘဏ်ကတ် နံပါတ်၊ wallet password၊ PIN တွေ လုံးဝ မတောင်း၊ မသိမ်းဘူး။
              </Note>
              <Sub>အလိုလို မှတ်သွားတာ</Sub>
              <ul className="list">
                <li>Login session — ဝင်ထားတဲ့ စက်ရဲ့ IP address နဲ့ browser အမျိုးအစား (user agent)</li>
                <li>Login အကြိမ်ရေ — password / PIN မှားတာ များရင် ခဏ ပိတ်ဖို့ IP address နဲ့ အကြိမ်ရေ</li>
                <li>လုပ်ဆောင်ချက် မှတ်တမ်း (audit log) — ဆက်တင် ပြင်တာ၊ ဝန်ထမ်း ထည့်တာ စတဲ့ အရေးကြီး လုပ်ဆောင်ချက်ကို ဘယ်သူ ဘယ်တော့ လုပ်လဲ</li>
              </ul>
            </Section>

            <Section n={3} id="use">
              <ul className="list">
                <li>POS စနစ်ကို အလုပ်လုပ်စေဖို့ — ရောင်းတာ၊ ပြေစာ ထုတ်တာ၊ stock တွက်တာ၊ report ပြတာ</li>
                <li>ဝင်သူ တကယ် ဟုတ်မဟုတ် စစ်ဖို့၊ အကောင့် လုံခြုံဖို့</li>
                <li>သင် အကူအညီ တောင်းတဲ့အခါ ပြဿနာ ရှာပြီး ဖြေရှင်းပေးဖို့</li>
                <li>အကောင့်၊ package၊ ငွေတောင်းခံမှုနဲ့ ပတ်သက်ပြီး သင့်ကို ဆက်သွယ်ဖို့</li>
                <li>ဥပဒေအရ လိုအပ်တာ လုပ်ဖို့</li>
              </ul>
              <p>ကြော်ငြာ ပြဖို့၊ သင့်ဒေတာကို ရောင်းဖို့၊ AI model လေ့ကျင့်ဖို့ မသုံးဘူး။</p>
            </Section>

            <Section n={4} id="shop-data">
              <p>
                ဆိုင်က ထည့်တဲ့ ဖောက်သည်၊ ဝန်ထမ်း၊ အရောင်း ဒေတာတွေကို ဆိုင်ပိုင်ရှင်က ထိန်းချုပ်တယ်။ {BRAND} က ဆိုင်ပိုင်ရှင်ကိုယ်စား သိမ်းပေး၊ ပြပေးရုံပဲ။
              </p>
              <p>
                ဒါကြောင့် ဆိုင်ပိုင်ရှင်အနေနဲ့ ဖောက်သည် နာမည်၊ ဖုန်း၊ လိပ်စာ ထည့်တဲ့အခါ ဖောက်သည်ကို အသိပေးပြီး လိုသလောက်ပဲ ထည့်ပါ။ ဖောက်သည်တစ်ယောက်က သူ့အချက်အလက် ဖျက်ပေးဖို့ တောင်းရင် ဆိုင်ကနေ ဖောက်သည် စာရင်းထဲမှာ ကိုယ်တိုင် ပြင် / ဖျက် လို့ရတယ်။ ကျွန်တော်တို့ဆီ တိုက်ရိုက် တောင်းလာရင်လည်း ဆိုင်နဲ့ ညှိပြီး ကူပေးမယ်။
              </p>
            </Section>

            <Section n={5} id="share">
              <p>သင့်ဒေတာကို ဒီလူတွေကလွဲလို့ ဘယ်သူ့ကိုမှ မပေးဘူး။</p>
              <ul className="list">
                <li>
                  <b>Server နဲ့ database ဝန်ဆောင်မှု</b> — စနစ် run ဖို့ cloud hosting နဲ့ database (Neon Postgres) ကို သုံးတယ်။ သူတို့က ကျွန်တော်တို့ ခိုင်းတာထက် ပိုမသုံးရဘူး။
                </li>
                <li>
                  <b>{BRAND} အဖွဲ့</b> — အကောင့် ဖွင့်ပေးတာ၊ အကူအညီ ပေးတာ၊ ပြဿနာ ဖြေရှင်းတာအတွက် လိုမှ ကြည့်တယ်။ ကြည့်ခွင့် ရှိတဲ့သူ နည်းနည်းပဲ ရှိတယ်။
                </li>
                <li>
                  <b>ဥပဒေအရ</b> — မြန်မာနိုင်ငံ ဥပဒေအရ တရားဝင် တောင်းဆိုလာရင် လိုတာလောက်ပဲ ပေးမယ်။
                </li>
                <li>
                  <b>လုပ်ငန်း လွှဲပြောင်းရင်</b> — {BRAND} လုပ်ငန်း တခြားသူဆီ ရောင်း / ပေါင်းရင် ဒီမူဝါဒအတိုင်း ဆက်ကာကွယ်ရမယ်လို့ သဘောတူမှ လွှဲမယ်၊ ကြိုအသိပေးမယ်။
                </li>
              </ul>
            </Section>

            <Section n={6} id="cookies">
              <p>Login ဝင်ထားဖို့ လိုတဲ့ cookie နဲ့ စက်ထဲ မှတ်တာ အနည်းငယ်ပဲ သုံးတယ်။ ခြေရာခံ cookie၊ ကြော်ငြာ cookie မရှိဘူး။</p>
              <div className="overflow-hidden rounded-2xl ring-1 ring-black/[.08]">
                <dl className="divide-y divide-black/[.06] bg-white text-[14.5px] leading-[1.75]">
                  {[
                    ["ဆိုင်ပိုင်ရှင် login cookie", "Email နဲ့ ဝင်ထားကြောင်း မှတ်တယ်။ ထွက်ရင် ပျက်တယ်။"],
                    ["ep_staff", "ဝန်ထမ်း PIN နဲ့ ဝင်ထားကြောင်း မှတ်တယ်။ သတ်မှတ်ရက် ပြည့်ရင် ဒါမှမဟုတ် ထွက်ရင် ပျက်တယ်။"],
                    ["ep_staff_shop (စက်ထဲ)", "ဝန်ထမ်း login မှာ ဆိုင်ပိုင်ရှင် email ကို နောက်တစ်ခါ မရိုက်ရအောင် ဒီစက်မှာပဲ မှတ်တယ်။ “ဆိုင် ပြောင်းမယ်” နှိပ်ရင် ပျက်တယ်။"],
                    ["Sidebar အခြေအနေ (စက်ထဲ)", "Sidebar ချုံ့ထား / ဖွင့်ထား ကို မှတ်တယ်။"],
                  ].map(([k, v]) => (
                    <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)] sm:gap-4">
                      <dt className="break-words font-semibold">{k}</dt>
                      <dd className="text-[#5b5357]">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <p>Browser မှာ cookie ပိတ်ထားရင် login ဝင်လို့ မရဘူး။</p>
            </Section>

            <Section n={7} id="security">
              <ul className="list">
                <li>ဒေတာ ပို့တာ အားလုံး HTTPS နဲ့ encrypt လုပ်ထားတယ်။</li>
                <li>Password နဲ့ ဝန်ထမ်း PIN ကို မူရင်းအတိုင်း မသိမ်းဘဲ hash လုပ်ပြီးမှ သိမ်းတယ်။ ကျွန်တော်တို့အဖွဲ့ကိုယ်တိုင်လည်း မမြင်ရဘူး။</li>
                <li>Password / PIN မှားတာ များရင် ခဏ ပိတ်ထားတယ်။</li>
                <li>ဆိုင်တစ်ဆိုင်က တခြားဆိုင်ရဲ့ ဒေတာကို မမြင်ရအောင် ခွဲထားတယ်။</li>
                <li>ဝန်ထမ်းကို အရင်း၊ အမြတ် မမြင်ရအောင် ဆိုင်ပိုင်ရှင်က ပိတ်လို့ရတယ်။</li>
              </ul>
              <p>ဘယ်စနစ်မှ ၁၀၀% မလုံခြုံနိုင်ပါဘူး။ ဒေတာ ပေါက်ကြားမှု ဖြစ်ခဲ့ရင် ထိခိုက်တဲ့ ဆိုင်တွေကို အမြန်ဆုံး အသိပေးမယ်။ Password ကို တခြားနေရာနဲ့ မတူအောင် ထားပြီး ဝန်ထမ်း PIN ကို မမျှပါနဲ့။</p>
            </Section>

            <Section n={8} id="retention">
              <ul className="list">
                <li>အကောင့် သုံးနေသရွေ့ ဆိုင်ဒေတာကို သိမ်းထားတယ်။</li>
                <li>အကောင့် ပိတ် / ဖျက်ဖို့ တောင်းရင် ဒေတာ ထုတ်ယူချင်လား အရင် မေးပြီး ရက် ၃၀ အတွင်း ဖျက်မယ်။ Backup ထဲက မိတ္တူတွေက နောက်ထပ် ရက်အနည်းငယ်အတွင်း အလိုလို ပျက်သွားမယ်။</li>
                <li>သက်တမ်းကုန်တဲ့ login session တွေကို အလိုလို ရှင်းတယ်။</li>
                <li>လုပ်ဆောင်ချက် မှတ်တမ်း (audit log) ကို လုံခြုံရေးနဲ့ အငြင်းပွားမှု ဖြေရှင်းဖို့ ဆိုင်ဖျက်ပြီးနောက်လည်း ဆိုင်နာမည်နဲ့ လုပ်ဆောင်ချက် အတိုချုပ်လောက် ဆက်ထားနိုင်တယ်။</li>
              </ul>
            </Section>

            <Section n={9} id="rights">
              <p>သင့်အချက်အလက်နဲ့ ပတ်သက်ပြီး ဒါတွေ တောင်းဆိုနိုင်တယ်။</p>
              <ul className="list">
                <li>
                  <b>ကြည့်ခွင့်</b> — ကျွန်တော်တို့ ဘာသိမ်းထားလဲ
                </li>
                <li>
                  <b>ပြင်ခွင့်</b> — မှားနေတာ ပြင်ဖို့ (အများစုကို ဆက်တင်မှာ ကိုယ်တိုင် ပြင်လို့ရတယ်)
                </li>
                <li>
                  <b>ထုတ်ယူခွင့်</b> — ဆိုင်ဒေတာကို file အနေနဲ့ ထုတ်ပေးဖို့
                </li>
                <li>
                  <b>ဖျက်ခွင့်</b> — အကောင့်နဲ့ ဒေတာ ဖျက်ပေးဖို့
                </li>
              </ul>
              <p>အောက်က ဆက်သွယ်ရန် လိပ်စာကို ပို့ပါ။ သင် တကယ် အကောင့်ပိုင်ရှင် ဟုတ်မဟုတ် စစ်ပြီး ရက် ၃၀ အတွင်း ဖြေမယ်။</p>
            </Section>

            <Section n={10} id="children">
              <p>{BRAND} က လုပ်ငန်းသုံး စနစ်ပါ။ အသက် ၁၈ နှစ်အောက် ကလေးတွေအတွက် ရည်ရွယ်ထားတာ မဟုတ်လို့ သူတို့ဆီက အချက်အလက်ကို သိသိနဲ့ မစုဘူး။</p>
            </Section>

            <Section n={11} id="changes">
              <p>ဒီမူဝါဒကို လိုအပ်သလို ပြင်နိုင်တယ်။ အရေးကြီးတာ ပြောင်းရင် app ထဲမှာ ဒါမှမဟုတ် email နဲ့ ကြိုအသိပေးမယ်။ ထိပ်ဆုံးက “နောက်ဆုံး ပြင်ဆင်ချိန်” မှာ ကြည့်နိုင်တယ်။</p>
            </Section>

            <Section n={12} id="contact">
              <p>ဒီမူဝါဒ ဒါမှမဟုတ် သင့်ဒေတာနဲ့ ပတ်သက်ပြီး မေးချင်တာ ရှိရင် —</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <a href={`mailto:${CONTACT.email}`} className="flex min-h-14 items-center gap-3 rounded-2xl bg-pink-50/60 px-4 ring-1 ring-pink-100 transition-colors hover:bg-pink-50 hover:ring-pink-300">
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-pink-600" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M4 6h16v12H4zM4 7l8 6 8-6" />
                  </svg>
                  <span className="min-w-0 break-all font-semibold">{CONTACT.email}</span>
                </a>
                <a href={`tel:${CONTACT.phone.replace(/\s/g, "")}`} className="flex min-h-14 items-center gap-3 rounded-2xl bg-pink-50/60 px-4 ring-1 ring-pink-100 transition-colors hover:bg-pink-50 hover:ring-pink-300">
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-pink-600" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" />
                  </svg>
                  <span className="num font-semibold">{CONTACT.phone}</span>
                </a>
              </div>
            </Section>
          </article>
        </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

function Section({ n, id, children }: { n: number; id: (typeof SECTIONS)[number]["id"]; children: ReactNode }) {
  const title = SECTIONS.find((s) => s.id === id)!.title;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-h`}
      className="scroll-mt-28 space-y-3 rounded-3xl bg-white p-5 ring-1 ring-black/[.05] sm:p-8 [&_.list]:space-y-2 [&_.list>li]:relative [&_.list>li]:pl-5 [&_.list>li]:before:absolute [&_.list>li]:before:left-0 [&_.list>li]:before:top-[.8em] [&_.list>li]:before:h-1.5 [&_.list>li]:before:w-1.5 [&_.list>li]:before:rounded-full [&_.list>li]:before:bg-pink-400 [&_b]:font-semibold [&_b]:text-[#1d1a1b]"
    >
      <h2 id={`${id}-h`} className="flex items-center gap-3 text-[19px] font-bold leading-[1.6] text-[#1d1a1b] sm:text-[22px]">
        <span className="num grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-pink-50 text-[14px] font-bold text-pink-700">{n}</span>
        <span className="min-w-0">{title}</span>
      </h2>
      {children}
    </section>
  );
}

const Sub = ({ children }: { children: ReactNode }) => <h3 className="!mt-6 text-[16px] font-bold leading-[1.6] text-pink-800">{children}</h3>;

const Note = ({ children }: { children: ReactNode }) => (
  <p className="flex gap-3 rounded-2xl bg-emerald-50 px-4 py-3 text-[14.5px] leading-[1.75] text-emerald-900 ring-1 ring-emerald-100">
    <svg viewBox="0 0 24 24" className="mt-1 h-5 w-5 shrink-0 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM9 12l2 2 4-4" />
    </svg>
    <span>{children}</span>
  </p>
);

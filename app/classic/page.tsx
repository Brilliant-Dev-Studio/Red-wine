import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark, Wordmark } from "../_components/logo";
import { HeroDevices } from "../_components/hero-devices";
import { ModeSwitch } from "../_components/mode-switch";
import { PriceSlider } from "../_components/price-slider";

/* ---------- small pieces ---------- */

function Icon({ children, className = "h-6 w-6" }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

function Tick() {
  return (
    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-text">
      <Icon className="h-3 w-3">
        <path d="M5 12.5l4.5 4.5L19 7.5" strokeWidth="3" />
      </Icon>
    </span>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-[13px] font-bold uppercase tracking-[.16em] text-brand-text">
      {children}
    </p>
  );
}

function CTA({ children, href = "/login", className = "" }: { children: ReactNode; href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={`btn-grad mm-body inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-[15px] font-semibold ${className}`}
    >
      {children}
      <Icon className="h-4 w-4">
        <path d="M5 12h14M13 6l6 6-6 6" strokeWidth="2.2" />
      </Icon>
    </Link>
  );
}

const h2 = "mm text-[clamp(1.5rem,3.2vw,2.35rem)]";
const lead = "mm-body text-[clamp(.95rem,1.4vw,1.08rem)] text-ink-dim";

/* ---------- content ---------- */

const businesses = [
  { name: "ဆံပင်ညှပ်ဆိုင်", icon: <path d="M6 4a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM6 15a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM8 8l12 10M8 16L20 6" /> },
  { name: "အလှပြင်ဆိုင်", icon: <path d="M12 3c-3 4-5 6.5-5 9.5a5 5 0 0010 0C17 9.5 15 7 12 3zM9.5 13a2.5 2.5 0 002.5 2.5" /> },
  { name: "ကော်ဖီဆိုင်", icon: <path d="M4 9h13v5a5 5 0 01-5 5H9a5 5 0 01-5-5V9zM17 10h1.5a2.5 2.5 0 010 5H17M8 3v3M12 3v3" /> },
  { name: "ကုန်စုံဆိုင်", icon: <path d="M3 4h2l2.2 10.5a1.5 1.5 0 001.5 1.2h8.6a1.5 1.5 0 001.5-1.1L21 8H6.2M9 20h.01M17 20h.01" /> },
  { name: "မုန့်ဆိုင်", icon: <path d="M4 12a8 5 0 0116 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5zM4 13h16M9 8.5v2M15 8.5v2" /> },
  { name: "ဖုန်းဆိုင်", icon: <path d="M8 2.5h8a1.5 1.5 0 011.5 1.5v16a1.5 1.5 0 01-1.5 1.5H8A1.5 1.5 0 016.5 20V4A1.5 1.5 0 018 2.5zM11 18.5h2" /> },
];

const features = [
  { t: "အရောင်း Report", b: "နေ့စဉ်၊ လစဉ်၊ နှစ်စဉ် — အရောင်းရဆုံး ပစ္စည်းနဲ့ အလုပ်အများဆုံး အချိန်ပါ", icon: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /> },
  { t: "ဝန်ထမ်း Commission", b: "ဝန်ဆောင်မှုအလိုက်၊ ဆရာအလိုက် အလိုအလျောက် တွက်ပေး", icon: <path d="M9 11a3 3 0 100-6 3 3 0 000 6zM3 19a6 6 0 0112 0M16 5.5a3 3 0 010 5.5M18 19a6 6 0 00-2.5-4.8" /> },
  { t: "Stock စာရင်း", b: "ရောင်းတာနဲ့ လျော့၊ ကုန်ခါနီးရင် ရောင်းတဲ့ screen မှာတင် သတိပေး", icon: <path d="M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10" /> },
  { t: "ငွေပေးချေမှု Status", b: "ငွေသား၊ Wallet၊ ငွေလွှဲ — Paid / Pending ခွဲပြီး slip ပုံ တွဲထား", icon: <path d="M3 7h18v10H3zM3 11h18M7 15h3" /> },
  { t: "အသုံးစရိတ် စာရင်း", b: "ထွက်ငွေ မှတ်ထားလို့ တစ်နေ့တာ အမြတ်ကို အမှန်အတိုင်း မြင်ရ", icon: <path d="M12 3v18M17 7.5c0-1.9-2.2-3-5-3s-5 1.1-5 3 2.2 2.8 5 3.5 5 1.6 5 3.5-2.2 3-5 3-5-1.1-5-3" /> },
  { t: "ဖောက်သည် မှတ်တမ်း", b: "ဘာဝယ်သွားလဲ၊ နောက်ဆုံး ဘယ်တုန်းက လာလဲ၊ ပုံမှန်ဖောက်သည် လျှော့ဈေး", icon: <path d="M4 5h16v14H4zM8 10a2 2 0 104 0 2 2 0 00-4 0zM6.5 16a3.5 3.5 0 017 0M15 10h3M15 13h3" /> },
];

const staff = [
  { name: "ကိုမြတ်", ini: "မြ", tickets: 14, amount: "18,600", pct: 100 },
  { name: "မနှင်း", ini: "နှ", tickets: 11, amount: "15,200", pct: 82 },
  { name: "ကိုဇော်", ini: "ဇော်", tickets: 9, amount: "11,400", pct: 61 },
];

const payments = [
  { id: "#1086", method: "ငွေသား", paid: true, amount: "45,200" },
  { id: "#1087", method: "Mobile wallet", paid: true, amount: "16,000" },
  { id: "#1088", method: "ငွေလွှဲ", paid: false, amount: "19,500" },
];

const faqs = [
  {
    q: "စက်ပစ္စည်း အထူး ဝယ်ဖို့ လိုသလား?",
    a: "မလိုပါဘူး။ ဖုန်း၊ tablet၊ laptop ဘယ်ဟာမဆို browser ကနေ သုံးလို့ရပါတယ်။ Bluetooth printer ရှိရင် ပိုကောင်းပေမယ့် မရှိလည်း ဘောက်ချာကို ပုံအဖြစ် share လို့ရပါတယ်။",
  },
  {
    q: "ပစ္စည်းရော ဝန်ဆောင်မှုရော တစ်ဆိုင်တည်းမှာ ရောင်းလို့ရလား?",
    a: "ရပါတယ်။ ဆံပင်ညှပ်ဆိုင်က ဆံပင်ညှပ်ခနဲ့ wax ကို ticket တစ်ခုထဲမှာ ရောင်းလို့ရပါတယ်။ ပစ္စည်းအတွက် stock၊ ဝန်ဆောင်မှုအတွက် commission ကို သီးသန့် မှတ်ပေးပါတယ်။",
  },
  {
    q: "Commission ကို ဘယ်လို တွက်လဲ?",
    a: "ဝန်ဆောင်မှု တစ်ခုချင်းစီအတွက် ရာခိုင်နှုန်း ဒါမှမဟုတ် ပမာဏ သတ်မှတ်ထားလို့ရပြီး ဆရာတစ်ယောက်ချင်းစီအလိုက်လည်း ပြောင်းလို့ရပါတယ်။ Ticket ပြီးတိုင်း ဘယ်သူ လုပ်ခဲ့လဲ မှတ်ထားလို့ shift စုစုပေါင်းက အမြဲ မှန်နေပါတယ်။",
  },
  {
    q: "Wallet နဲ့ ငွေလွှဲတွေကို ဘယ်လို စီမံလဲ?",
    a: "ငွေရှင်းတဲ့အချိန် slip ပုံ တွဲထားလိုက်ပါ။ ငွေဝင်ကြောင်း အတည်ပြုတဲ့အထိ Pending နဲ့ ရှိနေပြီး အတည်ပြုမှ ဝင်ငွေထဲ ထည့်တွက်ပါတယ်။",
  },
  {
    q: "အင်တာနက် ပြတ်သွားရင် ဘာဖြစ်မလဲ?",
    a: "ဆက်ရောင်းလို့ရပါတယ်။ အင်တာနက် ပြန်ရတာနဲ့ အလိုအလျောက် sync လုပ်ပေးပါတယ်။",
  },
];

/* ---------- page ---------- */

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-white/85 backdrop-blur-md">
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label="easyPOS" className="flex items-center gap-2.5">
            <BrandMark size={34} />
            <Wordmark size={22} />
          </Link>
          <div className="hidden items-center gap-1 md:flex">
            {[
              ["လုပ်ဆောင်ချက်များ", "#features"],
              ["ဘယ်လိုသုံးလဲ", "#how"],
              ["ဈေးနှုန်း", "#pricing"],
              ["မေးခွန်းများ", "#faq"],
              ["ကိုယ်ရေး မူဝါဒ", "/privacy"],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="mm-body whitespace-nowrap rounded-full px-3.5 py-2 text-[14px] font-medium text-ink-dim transition-colors hover:text-ink"
              >
                {label}
              </a>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="mm-body hidden rounded-xl px-4 py-2 text-[14px] font-semibold transition-colors hover:bg-raised sm:inline-block"
            >
              ဝင်ရန်
            </Link>
            <Link
              href="/login"
              className="btn-grad mm-body rounded-xl px-4 py-2 text-[14px] font-semibold"
            >
              အခမဲ့ စမ်းမယ်
            </Link>
          </div>
        </nav>
      </header>

      <main className="flex-1 overflow-x-clip">
        {/* ===== HERO ===== */}
        <section className="relative">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-40 -top-40 h-[560px] w-[560px] rounded-full opacity-60 blur-[100px]"
            style={{ background: "radial-gradient(closest-side, var(--brand-200), transparent)" }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -left-40 top-60 h-[420px] w-[420px] rounded-full opacity-50 blur-[100px]"
            style={{ background: "radial-gradient(closest-side, var(--brand-100), transparent)" }}
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pb-24 pt-14 sm:pt-20 lg:grid-cols-[1fr_1.1fr] lg:gap-8">
            <div>
              <p className="mm-body text-[clamp(1.05rem,2vw,1.5rem)] text-ink-dim">
                ဆိုင်ကောင်တာ ဖြစ်ဖြစ်၊ ဆံပင်ညှပ်ကုလားထိုင် ဘေးမှာ ဖြစ်ဖြစ်
              </p>
              <h1 className="mm mt-3 text-[clamp(1.9rem,4.6vw,3.3rem)]">
                ရောင်းတာကနေ စာရင်းပိတ်တဲ့အထိ{" "}
                <span className="bg-gradient-to-r from-brand-600 to-brand-400 bg-clip-text text-transparent">
                  ဖုန်းတစ်လုံးနဲ့ ပြီးပြီ
                </span>
              </h1>
              <p className={`${lead} mt-5 max-w-[46ch]`}>
                ပစ္စည်း၊ ဝန်ဆောင်မှု၊ stock၊ ဝန်ထမ်း commission အားလုံး
                တစ်နေရာတည်းမှာ။ ဝန်ထမ်းအသစ်ကို ၅ မိနစ်နဲ့ သင်ပေးလို့ရပါတယ်။
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <CTA>၁၄ ရက် အခမဲ့ စမ်းမယ်</CTA>
                <a
                  href="#how"
                  className="mm-body rounded-xl px-5 py-3 text-[15px] font-semibold text-ink ring-1 ring-line-strong transition-colors hover:bg-raised"
                >
                  ဘယ်လို အလုပ်လုပ်လဲ
                </a>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2.5">
                {["ကတ် မလို", "ဖုန်းတိုင်းမှာ သုံးရ", "မြန်မာ / English"].map((t) => (
                  <li key={t} className="mm-body flex items-center gap-2 text-[13.5px] text-ink-dim">
                    <Tick />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <HeroDevices />
          </div>
        </section>

        {/* ===== BUSINESS TYPES — brand band ===== */}
        <section className="relative">
          <div className="absolute inset-x-0 top-0 h-[260px] rounded-br-[64px] bg-gradient-to-br from-brand-600 to-brand-400 sm:h-[280px] sm:rounded-br-[120px]" />
          <div className="relative mx-auto max-w-6xl px-5 pt-14 text-center sm:pt-16">
            <h2 className="mm text-[clamp(1.4rem,3vw,2.2rem)] text-white">
              လုပ်ငန်း အမျိုးအစား မရွေး သုံးလို့ရပါတယ်
            </h2>
            <p className="mm-body mx-auto mt-5 inline-block rounded-xl bg-white px-5 py-2.5 text-[15px] font-semibold text-brand-text">
              ပစ္စည်းရောင်းတဲ့ဆိုင်ရော ဝန်ဆောင်မှုဆိုင်ရော
            </p>
            <ul className="mt-10 grid grid-cols-3 gap-3 sm:grid-cols-6 sm:gap-4">
              {businesses.map((b) => (
                <li
                  key={b.name}
                  className="group flex flex-col items-center gap-3 rounded-2xl bg-white px-2 py-6 shadow-[0_24px_40px_-28px_rgba(28,4,16,.45)] ring-1 ring-line transition-transform duration-200 ease-out hover:-translate-y-1"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-text transition-colors duration-200 group-hover:bg-action group-hover:text-white">
                    <Icon>{b.icon}</Icon>
                  </span>
                  <span className="mm-body text-[13px] font-semibold">{b.name}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ===== FEATURES ===== */}
        <section id="features" className="scroll-mt-16 mx-auto max-w-6xl px-5 py-24 text-center">
          <Eyebrow>Features</Eyebrow>
          <h2 className={`${h2} mt-3`}>နေ့တိုင်း သုံးမယ့် လုပ်ဆောင်ချက်တွေပဲ ထည့်ထားတယ်</h2>
          <p className={`${lead} mx-auto mt-4 max-w-[52ch]`}>
            မသုံးဖြစ်မယ့် module တွေ မရှိ။ ရှုပ်ထွေးတာ မရှိဘဲ လိုတာ အကုန်ပါ။
          </p>
          <ul className="mt-14 grid gap-5 text-left sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <li
                key={f.t}
                className="group rounded-[20px] bg-white p-7 ring-1 ring-line transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-1 hover:shadow-[0_28px_50px_-30px_rgba(28,4,16,.4)]"
              >
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 to-brand-400 text-white shadow-[0_10px_20px_-10px_rgba(234,88,12,.8)]">
                  <Icon>{f.icon}</Icon>
                </span>
                <h3 className="mm mt-5 text-[17px]">{f.t}</h3>
                <p className="mm-body mt-1.5 text-[14px] text-ink-dim">{f.b}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* ===== TWO MODES ===== */}
        <section id="how" className="scroll-mt-16 bg-raised py-24">
          <div className="mx-auto max-w-6xl px-5">
            <div className="text-center">
              <Eyebrow>How it works</Eyebrow>
              <h2 className={`${h2} mt-3`}>App တစ်ခုတည်း၊ အလုပ်လုပ်ပုံ နှစ်မျိုး</h2>
              <p className={`${lead} mx-auto mt-4 max-w-[52ch]`}>
                စဖွင့်ချိန်မှာ ရွေးလိုက်ရုံပဲ။ ပစ္စည်းရော ဝန်ဆောင်မှုရော ရောင်းရင်
                အချိန်မရွေး ပြောင်းလို့ရပါတယ်။
              </p>
            </div>
            <div className="mt-12 rounded-[28px] bg-white p-6 ring-1 ring-line sm:p-10">
              <ModeSwitch />
            </div>
          </div>
        </section>

        {/* ===== ZIGZAG: commission ===== */}
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-24 lg:grid-cols-2 lg:gap-20">
          <div className="relative">
            <div aria-hidden className="absolute -inset-6 -z-10 rounded-[40px] bg-brand-50 sm:-inset-10" />
            <div className="rounded-[22px] bg-white p-6 shadow-[0_40px_70px_-40px_rgba(28,4,16,.4)] ring-1 ring-line">
              <div className="flex items-center justify-between">
                <p className="mm text-[15px]">ဒီနေ့ Commission</p>
                <span className="mm-body rounded-full bg-brand-50 px-2.5 py-1 text-[11.5px] font-semibold text-brand-text">
                  Shift ပိတ်ရန် အဆင်သင့်
                </span>
              </div>
              <ul className="mt-5 space-y-4">
                {staff.map((s, i) => (
                  <li key={s.name} className="flex items-center gap-3">
                    <span className="mm-body grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-600 to-brand-400 text-[13px] font-bold text-white">
                      {s.ini}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="mm-body text-[14px] font-semibold">
                          {s.name}
                          {i === 0 ? " 🏆" : ""}
                        </span>
                        <span className="tnum text-[14px] font-bold">{s.amount}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-brand-100">
                        <span className="block h-full rounded-full bg-action" style={{ width: `${s.pct}%` }} />
                      </div>
                      <span className="mm-body text-[11.5px] text-ink-dim">Ticket {s.tickets} ခု</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div>
            <Eyebrow>Commission</Eyebrow>
            <h2 className={`${h2} mt-3`}>ဝန်ထမ်း commission ကို စာအုပ်နဲ့ မှတ်စရာ မလိုတော့ဘူး</h2>
            <p className={`${lead} mt-4 max-w-[46ch]`}>
              Ticket တိုင်းမှာ ဘယ်သူ လုပ်ခဲ့လဲ မှတ်ထားလို့ shift ပိတ်တာနဲ့
              တစ်ယောက်ချင်းစီ ရရမယ့် ငွေ အသင့် ဖြစ်နေပါပြီ။
            </p>
            <ul className="mt-7 space-y-3">
              {["ဝန်ဆောင်မှုအလိုက် % ဒါမှမဟုတ် ပမာဏ", "ဆရာတစ်ယောက်ချင်းစီ သီးသန့် နှုန်း", "ဘယ်သူ ဘာမြင်ရမလဲ ခွင့်ပြုချက် သတ်မှတ်"].map((t) => (
                <li key={t} className="mm-body flex items-center gap-3 text-[15px]">
                  <Tick />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ===== ZIGZAG: payment status ===== */}
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-24 lg:grid-cols-2 lg:gap-20">
          <div className="lg:order-2">
            <div className="relative">
              <div aria-hidden className="absolute -inset-6 -z-10 rounded-[40px] bg-brand-50 sm:-inset-10" />
              <div className="overflow-hidden rounded-[22px] bg-white shadow-[0_40px_70px_-40px_rgba(28,4,16,.4)] ring-1 ring-line">
                <div className="flex items-center justify-between border-b border-line px-5 py-4">
                  <p className="mm text-[15px]">ဒီနေ့ ငွေပေးချေမှုများ</p>
                </div>
                <ul>
                  {payments.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 border-b border-line px-5 py-3.5 last:border-0">
                      <span className="tnum w-14 text-[14px] font-semibold">{p.id}</span>
                      <span className="mm-body flex-1 text-[13.5px] text-ink-dim">{p.method}</span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${
                          p.paid ? "bg-brand-950 text-white" : "bg-brand-50 text-brand-text ring-1 ring-line-strong"
                        }`}
                      >
                        {p.paid ? "Paid" : "Pending"}
                      </span>
                      <span className="tnum w-16 text-right text-[14px] font-semibold">{p.amount}</span>
                    </li>
                  ))}
                </ul>
                <dl className="grid grid-cols-2 bg-raised">
                  {[
                    ["ရပြီး", "61,200"],
                    ["စောင့်ဆဲ", "19,500"],
                  ].map(([k, v]) => (
                    <div key={k} className="px-5 py-4">
                      <dt className="mm-body text-[12px] text-ink-dim">{k}</dt>
                      <dd className="amount mt-1 text-[22px] leading-none">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
          <div className="lg:order-1">
            <Eyebrow>Payments</Eyebrow>
            <h2 className={`${h2} mt-3`}>ငွေတစ်ကျပ်ချင်းစီမှာ status ရှိတယ်</h2>
            <p className={`${lead} mt-4 max-w-[46ch]`}>
              ငွေလွှဲတွေကို ငွေဝင်တာ သေချာမှ တွက်ပါတယ်။ အဲဒီအထိ slip ပုံ
              တွဲပြီး Pending နဲ့ ထားလို့ ဗီရိုထဲက ငွေနဲ့ report အမြဲ ကိုက်ပါတယ်။
            </p>
            <ul className="mt-7 flex flex-wrap gap-2">
              {["ငွေသား", "Mobile wallet", "ဘဏ်ငွေလွှဲ", "အကြွေး"].map((t) => (
                <li key={t} className="mm-body rounded-full bg-white px-4 py-2 text-[13.5px] font-semibold ring-1 ring-line-strong">
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ===== DEVICES + PRINTER ===== */}
        <section className="bg-raised py-24">
          <div className="mx-auto grid max-w-6xl gap-6 px-5 lg:grid-cols-2">
            <article className="flex flex-col rounded-[28px] bg-white p-8 ring-1 ring-line sm:p-10">
              <Eyebrow>Devices</Eyebrow>
              <h2 className="mm mt-3 text-[clamp(1.3rem,2.4vw,1.75rem)]">ကွန်ပျူတာ၊ ဖုန်း ကြိုက်တာနဲ့ သုံး</h2>
              <p className="mm-body mt-3 text-[15px] text-ink-dim">
                ဆိုင်က tablet မှာ ရောင်း၊ အိမ်ကနေ ဖုန်းနဲ့ report ကြည့်။
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {["Android", "iOS", "Mac", "Windows"].map((t) => (
                  <span key={t} className="rounded-full bg-raised px-3.5 py-1.5 text-[13px] font-semibold">
                    {t}
                  </span>
                ))}
              </div>
              {/* laptop + phone silhouette */}
              <div className="relative mt-auto pt-10">
                <div className="mx-auto w-[82%]">
                  <div className="rounded-t-[14px] bg-brand-950 p-2">
                    <div className="grid aspect-[16/10] grid-cols-3 gap-1.5 rounded-[8px] bg-white p-2">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <span key={i} className={`rounded-[5px] ${i < 2 ? "bg-brand-100 ring-1 ring-action" : "bg-[#FBFAF9] ring-1 ring-black/5"}`} />
                      ))}
                    </div>
                  </div>
                  <div className="mx-[-6%] h-3 rounded-b-[10px] bg-brand-200" />
                </div>
                <div className="absolute bottom-0 right-[4%] w-[20%] rounded-[14px] bg-brand-950 p-1">
                  <div className="aspect-[9/17] rounded-[10px] bg-gradient-to-b from-brand-500 to-brand-400 p-2">
                    <span className="block h-1.5 w-3/4 rounded bg-white/70" />
                    <span className="mt-1 block h-3 w-full rounded bg-white" />
                  </div>
                </div>
              </div>
            </article>

            <article className="flex flex-col rounded-[28px] bg-white p-8 ring-1 ring-line sm:p-10">
              <Eyebrow>Printer</Eyebrow>
              <h2 className="mm mt-3 text-[clamp(1.3rem,2.4vw,1.75rem)]">Printer မရွေး၊ ဘောက်ချာ ပုံစံ ကိုယ်တိုင် ပြင်</h2>
              <p className="mm-body mt-3 text-[15px] text-ink-dim">
                Slip printer၊ Bluetooth printer၊ A4 — ဒါမှမဟုတ် ပုံအဖြစ် Viber၊
                Messenger ကို share ။
              </p>
              <div className="relative mt-auto flex items-end justify-center gap-4 pt-10">
                <div className="perforate w-[46%] bg-paper px-4 pt-5 text-paper-ink shadow-[0_30px_50px_-30px_rgba(28,4,16,.5)]">
                  <p className="display text-center text-[12px]">Myat Mon Barber</p>
                  <p className="mm-body text-center text-[9.5px] text-paper-dim">ဗဟန်း · 24.11.2026</p>
                  <hr className="my-2.5 border-t border-dashed border-paper-rule" />
                  {[
                    ["ဆံပင်ညှပ်", "5,000"],
                    ["မုတ်ဆိတ်ရိတ်", "2,500"],
                    ["Hair wax", "8,500"],
                  ].map(([n, a]) => (
                    <div key={n} className="flex justify-between py-0.5 text-[10.5px]">
                      <span className="mm-body">{n}</span>
                      <span className="tnum font-semibold">{a}</span>
                    </div>
                  ))}
                  <hr className="my-2.5 border-t border-dashed border-paper-rule" />
                  <div className="flex items-baseline justify-between pb-5">
                    <span className="mm-body text-[10px] text-paper-dim">စုစုပေါင်း</span>
                    <span className="amount text-[18px]">16,000</span>
                  </div>
                </div>
                <div className="mb-6 flex flex-col gap-2">
                  {["🖨️  Slip printer", "📶  Bluetooth", "📄  A4", "🖼️  ပုံအဖြစ် share"].map((t) => (
                    <span key={t} className="mm-body rounded-xl bg-raised px-3.5 py-2 text-[12.5px] font-semibold">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* ===== GOAL / STREAK ===== */}
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-24 lg:grid-cols-2 lg:gap-20">
          <div>
            <Eyebrow>Daily goal</Eyebrow>
            <h2 className={`${h2} mt-3`}>ဝန်ထမ်းတွေ လိုက်ချင်စိတ်ပေါ်လာမယ့် ပန်းတိုင်</h2>
            <p className={`${lead} mt-4 max-w-[46ch]`}>
              နေ့စဉ် ပန်းတိုင် သတ်မှတ်ပြီး ပြည့်လာတာ ကြည့်ပါ။ Shift ပိတ်ရင်
              Facebook မှာ တင်ချင်စရာ ကဒ်လေး ရပါမယ်။ ဈေးနှုန်း၊ လစာ၊
              ဖောက်သည်နာမည် ဘယ်တော့မှ မပါပါဘူး။
            </p>
            <dl className="mt-9 grid max-w-md grid-cols-2 gap-6">
              {[
                ["12", "ရက်ဆက် ဖွင့်ထား"],
                ["112%", "ဒီနေ့ ပန်းတိုင်"],
                ["34", "ဒီနေ့ ticket"],
                ["2–4 PM", "အလုပ်အများဆုံး"],
              ].map(([v, k]) => (
                <div key={k} className="rounded-2xl bg-raised p-4">
                  <dt className="amount text-[1.8rem] leading-none text-brand-text">{v}</dt>
                  <dd className="mm-body mt-2 text-[13px] text-ink-dim">{k}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="mx-auto w-full max-w-[380px]">
            <div className="aspect-square rounded-[28px] bg-gradient-to-br from-brand-600 to-brand-400 p-7 text-white shadow-[0_50px_80px_-40px_rgba(234,88,12,.7)]">
              <div className="flex items-start justify-between">
                <span>
                  <span className="display block text-[17px]">Myat Mon Barber</span>
                  <span className="mm-body mt-0.5 block text-[11.5px] text-white/80">24.11.2026 · ဗဟန်း</span>
                </span>
                <Wordmark size={15} invert />
              </div>
              <p className="mm-body mt-[14%] text-[12px] text-white/85">ဒီနေ့ ဝင်ငွေ</p>
              <p className="amount mt-1 text-[clamp(2rem,7vw,2.7rem)] leading-none">482,500</p>
              <p className="mm-body mt-2 text-[12.5px] font-semibold">ပန်းတိုင် 112% · ticket 34 · 🔥 ၁၂ ရက်ဆက်</p>
              <div className="mt-5 flex h-12 items-end gap-1.5">
                {[30, 48, 38, 62, 55, 74, 100].map((h, i) => (
                  <span key={i} style={{ height: `${h}%` }} className={`flex-1 rounded-t-[3px] ${h === 100 ? "bg-white" : "bg-white/35"}`} />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ===== LANGUAGE ===== */}
        <section className="mx-auto max-w-6xl px-5 pb-24">
          <div className="grid items-center gap-10 rounded-[28px] bg-raised p-8 ring-1 ring-line sm:p-12 lg:grid-cols-[1fr_auto]">
            <div>
              <h2 className="mm text-[clamp(1.3rem,2.6vw,1.9rem)]">မြန်မာလို၊ English လို ကြိုက်တာနဲ့</h2>
              <p className="mm-body mt-3 max-w-[48ch] text-[15px] text-ink-dim">
                Menu၊ ဘောက်ချာ၊ report အားလုံး ဘာသာနှစ်မျိုးလုံးနဲ့ ရပါတယ်။
                စက်တစ်လုံးချင်းစီမှာ သီးသန့် ပြောင်းလို့ရပါတယ်။
              </p>
            </div>
            <div className="flex gap-4">
              {[
                ["မင်္ဂလာပါ", "မြန်မာ"],
                ["Hello", "English"],
              ].map(([hi, lang], i) => (
                <div
                  key={lang}
                  className={`float w-36 rounded-[20px] bg-white p-5 text-center shadow-[0_24px_44px_-28px_rgba(28,4,16,.45)] ring-1 ring-line ${i ? "mt-8" : ""}`}
                  style={{ animationDelay: `${i * 0.8}s` }}
                >
                  <p className={`${i ? "display" : "mm"} text-[22px] text-brand-text`}>{hi}</p>
                  <p className="mm-body mt-1 text-[12px] text-ink-dim">{lang}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ===== PRICING ===== */}
        <section id="pricing" className="scroll-mt-16 bg-raised py-24">
          <div className="mx-auto max-w-6xl px-5">
            <div className="text-center">
              <Eyebrow>Pricing</Eyebrow>
              <h2 className={`${h2} mt-3`}>တတ်နိုင်တဲ့ ဈေးနဲ့ စလိုက်ပါ</h2>
              <p className={`${lead} mx-auto mt-4 max-w-[46ch]`}>
                ဝန်ထမ်း အရေအတွက် အကန့်အသတ်မရှိ။ ရောင်းတိုင်း ကော်မရှင် မဖြတ်ပါ။
              </p>
            </div>
            <div className="mx-auto mt-12 grid max-w-4xl overflow-hidden rounded-[28px] bg-white shadow-[0_40px_80px_-50px_rgba(28,4,16,.45)] ring-1 ring-line md:grid-cols-[1.2fr_1fr]">
              <div className="p-8 sm:p-10">
                <PriceSlider />
                <CTA className="mt-8 w-full">၁၄ ရက် အခမဲ့ စမ်းမယ်</CTA>
                <p className="mm-body mt-3 text-center text-[12.5px] text-ink-dim">ကတ် မလိုပါ · အချိန်မရွေး ရပ်လို့ရ</p>
              </div>
              <div className="border-t border-line bg-brand-50/60 p-8 sm:p-10 md:border-l md:border-t-0">
                <p className="mm text-[15px]">အားလုံး ပါဝင်ပြီး</p>
                <ul className="mt-5 space-y-3.5">
                  {[
                    "ဝန်ထမ်း၊ စက် အကန့်အသတ်မရှိ",
                    "ဆိုင် mode နဲ့ salon mode",
                    "Commission နဲ့ နေ့စဉ် စာရင်းပိတ်",
                    "Stock နဲ့ အသုံးစရိတ်",
                    "ဘောက်ချာ print / ပုံ / link",
                    "ဆိုင်ခွဲ စီမံခန့်ခွဲမှု",
                  ].map((t) => (
                    <li key={t} className="mm-body flex items-center gap-3 text-[14.5px]">
                      <Tick />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ===== FAQ ===== */}
        <section id="faq" className="scroll-mt-16 mx-auto max-w-3xl px-5 py-24">
          <div className="text-center">
            <Eyebrow>FAQ</Eyebrow>
            <h2 className={`${h2} mt-3`}>မေးလေ့ရှိတဲ့ မေးခွန်းများ</h2>
          </div>
          <div className="mt-12 space-y-3">
            {faqs.map((f) => (
              <details key={f.q} className="faq rounded-2xl bg-white px-6 ring-1 ring-line open:bg-raised">
                <summary className="mm-body flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[15.5px] font-semibold">
                  {f.q}
                  <span aria-hidden className="plus grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-[18px] leading-none text-brand-text">
                    +
                  </span>
                </summary>
                <p className="mm-body pb-6 text-[14.5px] text-ink-dim">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ===== CLOSING CTA ===== */}
        <section className="px-5 pb-24">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] rounded-tl-[80px] bg-gradient-to-br from-brand-600 to-brand-400 px-8 py-14 text-center text-white sm:px-14 sm:py-16">
            <div aria-hidden className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
            <div aria-hidden className="absolute -bottom-20 -left-10 h-64 w-64 rounded-full bg-white/10" />
            <h2 className="mm relative text-[clamp(1.4rem,3.2vw,2.3rem)]">ပထမဆုံး အရောင်းကို ၅ မိနစ်အတွင်း စလိုက်ပါ</h2>
            <p className="mm-body relative mx-auto mt-3 max-w-[44ch] text-[15px] text-white/85">
              ပစ္စည်း နည်းနည်း ထည့်၊ ဝန်ထမ်း ဖိတ်၊ ဆိုင်ဖွင့်လို့ရပြီ။
            </p>
            <Link
              href="/login"
              className="mm-body relative mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-[15px] font-bold text-brand-text shadow-[0_14px_30px_-14px_rgba(28,4,16,.5)] transition-transform duration-150 hover:-translate-y-0.5 active:scale-[.98]"
            >
              အခမဲ့ စမ်းမယ်
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <span className="flex items-center gap-2.5">
              <BrandMark size={30} />
              <Wordmark size={20} />
            </span>
            <p className="mm-body mt-3 max-w-[34ch] text-[13.5px] text-ink-dim">
              ဆိုင်ပိုင်ရှင်တွေအတွက် ရိုးရှင်းပြီး ယုံကြည်ရတဲ့ POS။
            </p>
          </div>
          <div>
            <p className="mm text-[14px]">Product</p>
            <ul className="mm-body mt-3 space-y-2 text-[13.5px] text-ink-dim">
              <li><a href="#features" className="hover:text-ink">လုပ်ဆောင်ချက်များ</a></li>
              <li><a href="#pricing" className="hover:text-ink">ဈေးနှုန်း</a></li>
              <li><a href="#faq" className="hover:text-ink">မေးခွန်းများ</a></li>
            </ul>
          </div>
          <div>
            <p className="mm text-[14px]">Account</p>
            <ul className="mm-body mt-3 space-y-2 text-[13.5px] text-ink-dim">
              <li><Link href="/login" className="hover:text-ink">ဝင်ရန်</Link></li>
              <li><Link href="/login" className="hover:text-ink">အခမဲ့ စမ်းမယ်</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-line">
          <p className="mx-auto max-w-6xl px-5 py-5 text-[12.5px] text-ink-dim">
            © 2026 Orange POS · Yangon ·{" "}
            <Link href="/privacy" className="underline-offset-4 hover:underline">
              ကိုယ်ရေး အချက်အလက် မူဝါဒ
            </Link>
          </p>
        </div>
      </footer>
    </>
  );
}

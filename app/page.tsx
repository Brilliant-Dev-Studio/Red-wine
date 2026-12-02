import { existsSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { DownloadButtons } from "./_components/landing/download-buttons";
import { MobileMenu } from "./_components/landing/mobile-menu";
import { DeviceCluster, DevicesArt, PrinterArt, SegmentPreview } from "./_components/landing/mocks";

// Temporary: show the reference device photo in the hero instead of the CSS
// drawing, but only where the file exists. It is a local-only placeholder
// (git-ignored: another company's marketing image), so a fresh clone falls
// back to <DeviceCluster /> automatically.
const SHOW_PLACEHOLDER_HERO = existsSync(join(process.cwd(), "public/placeholder/hero-devices.png"));

/* ---------- small pieces ---------- */

function Icon({ d, className = "h-6 w-6" }: { d: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={d} />
    </svg>
  );
}

function Check() {
  return (
    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-pink-100 text-pink-600">
      <Icon d="M5 12.5l4.5 4.5L19 7.5" className="h-3 w-3" />
    </span>
  );
}

function PrimaryButton({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <Link
      href="/login"
      className={`btn-primary inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 text-[15px] font-semibold ${className}`}
    >
      {children}
    </Link>
  );
}

function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="text-[22px] font-bold tracking-tight">
      <span className={light ? "text-white" : "text-pink-500"}>easy</span>
      <span className={light ? "text-pink-200" : "text-pink-950"}>POS</span>
    </span>
  );
}

const wrap = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const card =
  "group overflow-hidden rounded-[28px] bg-white ring-1 ring-black/[.06] shadow-[0_1px_0_rgba(28,4,16,.03)] transition-[transform,box-shadow] duration-300 ease-out";

function FeatureIcon({ d, tone }: { d: string; tone: string }) {
  return (
    <span className={`grid h-12 w-12 place-items-center rounded-2xl text-white shadow-[0_10px_20px_-10px_rgba(28,4,16,.5)] ${tone}`}>
      <Icon d={d} />
    </span>
  );
}

const navLinks: [string, string][] = [
  ["လုပ်ဆောင်ချက်", "#features"],
  ["ဈေးနှုန်း", "#pricing"],
  ["မေးခွန်း", "#faq"],
];
const eyebrow = "text-[13px] font-semibold uppercase tracking-[.14em] text-pink-600";
const h2 = "text-[clamp(1.6rem,3vw,2.25rem)] text-pink-950";
const lead = "text-[16px] text-ink-dim sm:text-[17px]";

/* ---------- content ---------- */

const segments = [
  {
    kind: "retail" as const,
    tone: { bg: "from-pink-100 to-pink-50", icon: "bg-pink-500", ring: "hover:ring-pink-300", link: "text-pink-600" },
    name: "လက်လီဆိုင်",
    line: "ကောင်တာမှာ မြန်မြန်ရောင်း၊ stock အလိုအလျောက် လျော့။",
    points: ["Barcode နဲ့ ရောင်း", "Stock နဲ့ ကုန်ခါနီး သတိပေး", "ဆိုင်ခွဲ အများကြီး"],
    examples: ["ကုန်စုံ", "ဖုန်းဆိုင်", "အဝတ်အထည်", "ဆေးဆိုင်"],
    d: "M3 4h2l2.2 10.5a1.5 1.5 0 001.5 1.2h8.6a1.5 1.5 0 001.5-1.1L21 8H6.2M9 20h.01M17 20h.01",
  },
  {
    kind: "online" as const,
    tone: { bg: "from-sky-100 to-sky-50", icon: "bg-sky-500", ring: "hover:ring-sky-300", link: "text-sky-700" },
    name: "အွန်လိုင်းရှော့ပ်",
    line: "Facebook၊ Viber၊ TikTok အော်ဒါတွေကို တစ်နေရာတည်းမှာ။",
    points: ["အော်ဒါနဲ့ ပို့ဆောင်မှု status", "COD နဲ့ ပို့ခ မှတ်တမ်း", "ဆိုင်နဲ့ stock တစ်ခုတည်း"],
    examples: ["Facebook page", "Live ရောင်း", "Delivery"],
    d: "M4 7h16l-1.5 11a2 2 0 01-2 1.7H7.5a2 2 0 01-2-1.7L4 7zM9 7V5a3 3 0 016 0v2",
  },
  {
    kind: "service" as const,
    tone: { bg: "from-emerald-100 to-emerald-50", icon: "bg-emerald-500", ring: "hover:ring-emerald-300", link: "text-emerald-700" },
    name: "ဝန်ဆောင်မှု လုပ်ငန်း",
    line: "Ticket ဖွင့်၊ ဝန်ထမ်းချိတ်၊ commission အလိုအလျောက်။",
    points: ["Walk-in နဲ့ ချိန်းဆို တန်းစီ", "ဝန်ထမ်းအလိုက် commission", "ဖောက်သည် မှတ်စု"],
    examples: ["Salon", "Spa", "ပြုပြင်ရေး", "ဆေးခန်း"],
    d: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 19a6 6 0 0112 0M16 5.5a3 3 0 010 5.5M18 19a6 6 0 00-2.5-4.8",
  },
];


const chip = "rounded-full px-3 py-1 text-[12.5px] font-semibold";

// Official app icons from each bank's App Store listing (public/payments).
const payApps: [string, string][] = [
  ["KBZPay", "kbzpay"],
  ["WavePay", "wavepay"],
  ["AYA Pay", "ayapay"],
  ["CB Pay", "cbpay"],
  ["UAB Pay", "uabpay"],
];

const features: { t: string; b: string; d: string; tone: string; tint: string; visual: ReactNode }[] = [
  {
    t: "အရောင်း report",
    b: "နေ့စဉ်၊ လစဉ် ဝင်ငွေနဲ့ အရောင်းရဆုံး ပစ္စည်းကို ဖုန်းကနေ ကြည့်။",
    d: "M4 20V10M10 20V4M16 20v-7M22 20H2",
    tone: "bg-pink-500",
    tint: "from-pink-50 to-white",
    visual: (
      <div>
        <div className="flex items-baseline justify-between">
          <span className="num text-[16px] font-bold">2,840,500</span>
          <span className="num text-[11.5px] font-semibold text-emerald-600">+18%</span>
        </div>
        <div className="mt-2 flex h-14 items-end gap-1.5">
          {[42, 58, 50, 66, 61, 80, 100].map((h, i) => (
            <span
              key={i}
              className={`flex-1 rounded-t-[5px] ${i === 6 ? "bg-gradient-to-t from-pink-600 to-pink-400" : "bg-pink-200"}`}
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>
    ),
  },
  {
    t: "Stock စာရင်း",
    b: "ဆိုင်ရော အွန်လိုင်းရော stock တစ်ခုတည်းကနေ လျော့တယ်။",
    d: "M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10",
    tone: "bg-amber-500",
    tint: "from-amber-50 to-white",
    visual: (
      <ul className="space-y-1.5">
        <li className="flex justify-between rounded-lg bg-white px-3 py-2 text-[12.5px] ring-1 ring-black/5">
          <span className="font-medium">Coca-Cola 1.25L</span>
          <span className="num font-semibold">23 ခု</span>
        </li>
        <li className="flex justify-between rounded-lg bg-white px-3 py-2 text-[12.5px] ring-1 ring-amber-200">
          <span className="font-medium">Hair wax 100g</span>
          <span className="num font-semibold text-amber-700">3 · ကုန်ခါနီး</span>
        </li>
      </ul>
    ),
  },
  {
    t: "အွန်လိုင်း အော်ဒါ",
    b: "Facebook၊ Viber အော်ဒါကို ပို့ဆောင်မှု status နဲ့ လိုက်ကြည့်။",
    d: "M4 7h16l-1.5 11a2 2 0 01-2 1.7H7.5a2 2 0 01-2-1.7L4 7zM9 7V5a3 3 0 016 0v2",
    tone: "bg-sky-500",
    tint: "from-sky-50 to-white",
    visual: (
      <div>
        <p className="text-[12.5px] font-semibold">
          အော်ဒါ <span className="num">#A-153</span> · <span className="text-ink-dim">COD 32,000</span>
        </p>
        <div className="mt-3 flex items-center gap-1.5">
          <span className={`${chip} bg-white text-ink-dim ring-1 ring-black/5`}>ထုပ်ပိုး</span>
          <span className="h-px w-3 bg-sky-300" />
          <span className={`${chip} bg-sky-500 text-white`}>ပို့နေ</span>
          <span className="h-px w-3 bg-black/10" />
          <span className={`${chip} bg-white text-ink-dim ring-1 ring-black/5`}>ရောက်ပြီ</span>
        </div>
      </div>
    ),
  },
  {
    t: "ငွေပေးချေမှု status",
    b: "ငွေလွှဲကို slip ပုံ တွဲထားပြီး ငွေဝင်မှ ဝင်ငွေထဲ တွက်တယ်။",
    d: "M3 7h18v10H3zM3 11h18M7 15h3",
    tone: "bg-emerald-500",
    tint: "from-emerald-50 to-white",
    visual: (
      <ul className="space-y-1.5">
        {[
          ["ငွေသား", "45,200", "ရပြီ", "bg-emerald-50 text-emerald-700"],
          ["ဘဏ်ငွေလွှဲ", "19,500", "စောင့်ဆဲ", "bg-amber-50 text-amber-700"],
        ].map(([m, a, st, cls]) => (
          <li key={m} className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-[12.5px] ring-1 ring-black/5">
            <span className="font-medium">{m}</span>
            <span className="flex items-center gap-2">
              <span className="num font-semibold">{a}</span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{st}</span>
            </span>
          </li>
        ))}
      </ul>
    ),
  },
  {
    t: "ဝန်ထမ်း commission",
    b: "Ticket ပြီးတိုင်း ဝန်ထမ်းအလိုက် commission အလိုအလျောက် တွက်တယ်။",
    d: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 19a6 6 0 0112 0M16 5.5a3 3 0 010 5.5M18 19a6 6 0 00-2.5-4.8",
    tone: "bg-violet-500",
    tint: "from-violet-50 to-white",
    visual: (
      <ul className="space-y-2">
        {[
          ["မြ", "ကိုမြတ်", "18,600", 100],
          ["နှ", "မနှင်း", "15,200", 82],
        ].map(([ini, n, a, w]) => (
          <li key={n as string} className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-100 text-[12px] font-bold text-violet-700">{ini}</span>
            <span className="flex-1">
              <span className="flex justify-between text-[12.5px]">
                <span className="font-medium">{n}</span>
                <span className="num font-semibold">{a}</span>
              </span>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-violet-100">
                <span className="block h-full rounded-full bg-violet-500" style={{ width: `${w}%` }} />
              </span>
            </span>
          </li>
        ))}
      </ul>
    ),
  },
  {
    t: "ဖောက်သည် မှတ်တမ်း",
    b: "ဘာဝယ်သွားလဲ၊ နောက်ဆုံး ဘယ်တုန်းက လာလဲ — ပုံမှန်ဖောက်သည်ကို မှတ်မိနေမယ်။",
    d: "M4 5h16v14H4zM8 10a2 2 0 104 0 2 2 0 00-4 0zM6.5 16a3.5 3.5 0 017 0M15 10h3M15 13h3",
    tone: "bg-rose-500",
    tint: "from-rose-50 to-white",
    visual: (
      <div className="flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-black/5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rose-100 text-[14px] font-bold text-rose-600">ခ</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold">ဒေါ်ခင်</span>
          <span className="block text-[11.5px] text-ink-dim">
            <span className="num">12</span> ကြိမ် · နောက်ဆုံး ၂ ရက်က
          </span>
        </span>
        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-600">ပုံမှန်</span>
      </div>
    ),
  },
];

const footerCols: { h: string; links: [string, string][] }[] = [
  { h: "Product", links: [["လုပ်ဆောင်ချက်", "#features"], ["ဈေးနှုန်း", "#pricing"], ["မေးခွန်း", "#faq"]] },
  { h: "လုပ်ငန်းအမျိုးအစား", links: [["လက်လီဆိုင်", "#business"], ["အွန်လိုင်းရှော့ပ်", "#business"], ["ဝန်ဆောင်မှု လုပ်ငန်း", "#business"]] },
  { h: "Account", links: [["ဝင်ရန်", "/login"], ["အကောင့်ဖွင့်", "/login"], ["၅ ရက် အခမဲ့ စမ်း", "/login"]] },
];

// TODO(pricing): placeholder names, prices and limits — confirm before launch.
const plans = [
  {
    name: "Starter",
    for: "စတင်ခါစ ဆိုင်ငယ်လေးတွေအတွက်",
    price: "15,000",
    featured: false,
    items: ["ဆိုင် ၁ ဆိုင်၊ ဝန်ထမ်း ၂ ယောက်", "အရောင်း၊ ဘောက်ချာ၊ stock", "QR pay wallet အလိုက် မှတ်တမ်း", "နေ့စဉ် report"],
  },
  {
    name: "Business",
    for: "ဝန်ထမ်းနဲ့ အွန်လိုင်းအရောင်း ရှိတဲ့ဆိုင်",
    price: "30,000",
    featured: true,
    items: ["ဆိုင် ၁ ဆိုင်၊ ဝန်ထမ်း မကန့်သတ်", "Starter ပါတာ အားလုံး", "အွန်လိုင်း အော်ဒါနဲ့ ပို့ဆောင်မှု", "ဝန်ထမ်း commission", "ဖောက်သည် မှတ်တမ်း"],
  },
  {
    name: "Pro",
    for: "ဆိုင်ခွဲ အများကြီးရှိတဲ့ လုပ်ငန်း",
    price: "60,000",
    featured: false,
    items: ["ဆိုင်ခွဲ ၅ ဆိုင်အထိ", "Business ပါတာ အားလုံး", "ဆိုင်ခွဲ အားလုံး report တစ်နေရာ", "ဝန်ထမ်း လုပ်ခွင့် အသေးစိတ်", "ဦးစားပေး support"],
  },
];

const faqs = [
  { q: "စက်ပစ္စည်း သီးသန့် ဝယ်ရမလား?", a: "မလိုပါဘူး။ ရှိပြီးသား ဖုန်း၊ tablet၊ laptop ရဲ့ browser မှာ အခုပဲ သုံးလို့ရပါတယ်။ iOS နဲ့ Android app လည်း မကြာခင် ထွက်ပါမယ်။ Printer မရှိရင် ဘောက်ချာကို ပုံအဖြစ် ပို့လို့ရပါတယ်။" },
  { q: "ဆိုင်နဲ့ အွန်လိုင်း နှစ်မျိုးလုံး ရောင်းရင် stock ဘယ်လို ကိုက်လဲ?", a: "Stock စာရင်း တစ်ခုတည်း သုံးပါတယ်။ ကောင်တာမှာ ရောင်းရော၊ Facebook အော်ဒါ ထည့်ရော အရေအတွက် ချက်ချင်း လျော့လို့ ရှိတာထက် ပိုမရောင်းမိပါဘူး။" },
  { q: "ပစ္စည်းရော ဝန်ဆောင်မှုရော တစ်ဆိုင်တည်းမှာ ရောင်းလို့ရလား?", a: "ရပါတယ်။ Salon မှာ ဆံပင်ညှပ်ခနဲ့ shampoo ကို ticket တစ်ခုထဲမှာ ရောင်းလို့ရပါတယ်။ ပစ္စည်းအတွက် stock၊ ဝန်ဆောင်မှုအတွက် commission ကို မှတ်ပေးပါတယ်။" },
  { q: "ငွေလွှဲတွေကို ဘယ်လို စီမံလဲ?", a: "ငွေရှင်းချိန်မှာ slip ပုံ တွဲထားလိုက်ပါ။ ငွေဝင်ကြောင်း အတည်ပြုတဲ့အထိ ‘စောင့်ဆဲ’ နဲ့ ရှိနေပြီး အတည်ပြုမှ ဝင်ငွေထဲ ထည့်တွက်ပါတယ်။" },
  { q: "ဝန်ထမ်းတိုင်း report ကို မြင်ရလား?", a: "မမြင်ရပါဘူး။ ဝန်ထမ်းတစ်ယောက်ချင်းစီ ဘာလုပ်ခွင့်ရှိလဲ ပိုင်ရှင်က သတ်မှတ်ပေးလို့ရပါတယ်။" },
  { q: "အချိန်မရွေး ရပ်လို့ရလား?", a: "ရပါတယ်။ ရပ်လိုက်ရင် နောက်လအတွက် ငွေ မကောက်တော့ပါဘူး။" },
];

/* ---------- page ---------- */

export default function Home() {
  return (
    <div className="lp flex flex-1 flex-col bg-[#faf8f6] text-pink-950">
      {/* NAV */}
      <header className="sticky top-0 z-40 border-b border-black/[.06] bg-[#faf8f6]/80 backdrop-blur-xl backdrop-saturate-150">
        <nav className={`${wrap} flex h-20 items-center gap-6`}>
          <Link href="/" aria-label="EasyPOS" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-pink-500 to-pink-600 text-white shadow-[0_8px_16px_-8px_rgba(194,22,79,.8)]">
              <Icon d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" className="h-[18px] w-[18px]" />
            </span>
            <Logo />
          </Link>

          <div className="ml-8 hidden items-center gap-1 lg:flex">
            {navLinks.map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="group relative rounded-full px-4 py-2 text-[15px] font-medium text-[#141012] transition-colors hover:text-pink-600"
              >
                {label}
                <span className="absolute inset-x-4 bottom-1 h-[2px] origin-left scale-x-0 rounded-full bg-pink-500 transition-transform duration-200 ease-out group-hover:scale-x-100" />
              </a>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/login"
              className="hidden items-center gap-2 rounded-full px-4 py-2.5 text-[15px] font-medium text-[#141012] transition-colors hover:bg-white hover:text-pink-600 sm:flex"
            >
              <Icon d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0" className="h-[18px] w-[18px]" />
              ဝင်ရန်
            </Link>
            <MobileMenu links={navLinks} />
          </div>
        </nav>
      </header>

      <main className="flex-1">
        {/* HERO — devices left, words right */}
        <section className="relative">
          <div className={`${wrap} grid items-center gap-12 py-16 sm:py-20 lg:min-h-[85svh] lg:grid-cols-[1.25fr_1fr] lg:gap-20 lg:py-20`}>
            <div className="relative order-2 lg:order-1">
              <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[80%] w-[90%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-pink-200/60 via-pink-100/50 to-transparent blur-3xl" />
              {/* TODO(before launch): this is StoreHub's marketing image, with their
                  logo on the devices — a local placeholder only. Replace it with an
                  EasyPOS product photo, or switch back to <DeviceCluster /> (the CSS
                  drawing in _components/landing/mocks.tsx). Never ship this file. */}
              {SHOW_PLACEHOLDER_HERO ? (
                <Image
                  src="/placeholder/hero-devices.png"
                  alt="EasyPOS ကို POS စက်၊ tablet၊ laptop နဲ့ ဖုန်းမှာ သုံးနေပုံ"
                  width={1024}
                  height={1024}
                  priority
                  className="rise relative mx-auto w-full max-w-[640px] mix-blend-multiply"
                />
              ) : (
                <DeviceCluster />
              )}

              {/* live cards floating over the devices */}
              <div className="float absolute left-0 top-[6%] hidden items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-[0_20px_40px_-20px_rgba(28,4,16,.35)] ring-1 ring-black/5 backdrop-blur sm:flex">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-pink-50 text-pink-600">
                  <Icon d="M4 20V10M10 20V4M16 20v-7M22 20H2" className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-[12px] text-ink-dim">ဒီနေ့ အရောင်း</span>
                  <span className="flex items-baseline gap-2">
                    <span className="num text-[17px] font-bold">482,500</span>
                    <span className="num text-[12px] font-semibold text-emerald-600">+12%</span>
                  </span>
                </span>
              </div>
              <div className="float float-delay absolute right-0 top-[38%] hidden items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-[0_20px_40px_-20px_rgba(28,4,16,.35)] ring-1 ring-black/5 backdrop-blur sm:flex">
                <span className="relative grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sky-600">
                  <Icon d="M4 7h16l-1.5 11a2 2 0 01-2 1.7H7.5a2 2 0 01-2-1.7L4 7zM9 7V5a3 3 0 016 0v2" className="h-5 w-5" />
                  <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-pink-500 ring-2 ring-white" />
                </span>
                <span>
                  <span className="block text-[12px] text-ink-dim">အွန်လိုင်း အော်ဒါ အသစ်</span>
                  <span className="block text-[14px] font-semibold">Facebook · <span className="num">#A-153</span></span>
                </span>
              </div>
              <div className="float float-delay-2 absolute bottom-[4%] left-[8%] hidden items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-[0_20px_40px_-20px_rgba(28,4,16,.35)] ring-1 ring-black/5 backdrop-blur sm:flex">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                  <Icon d="M5 12.5l4.5 4.5L19 7.5" className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-[12px] text-ink-dim">ငွေလွှဲ အတည်ပြုပြီး</span>
                  <span className="num block text-[15px] font-bold">19,500 <span className="text-[12px] font-medium text-ink-dim">ကျပ်</span></span>
                </span>
              </div>
            </div>

            <div className="order-1 lg:order-2">
              <p className="rise inline-flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-[14px] text-[#4a3d43] shadow-[0_6px_16px_-10px_rgba(28,4,16,.35)] ring-1 ring-black/5">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-pink-500 text-white">
                  <Icon d="M5 12.5l4.5 4.5L19 7.5" className="h-3.5 w-3.5" />
                </span>
                လက်လီ · အွန်လိုင်း · ဝန်ဆောင်မှု လုပ်ငန်းတွေအတွက်
              </p>
              <h1 className="rise rise-2 mt-5 text-[clamp(1.75rem,3.4vw,2.6rem)] !leading-[1.5] text-[#141012]">
                ကိုယ့်ဆိုင်ကို
                <br />
                လွယ်လွယ်ကူကူ စီမံမယ့်
                <br />
                <span className="relative inline-block text-pink-500">
                  All-in-One POS
                  <svg viewBox="0 0 300 16" preserveAspectRatio="none" className="absolute -bottom-1 left-0 h-3 w-full text-pink-300" aria-hidden>
                    <path d="M3 11c60-8 140-10 294-4" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                  </svg>
                </span>
              </h1>
              <p className="rise rise-3 mt-5 max-w-[34rem] text-[17px] text-[#4a3d43]">
                ကောင်တာက အရောင်း၊ Facebook အော်ဒါ၊ ဝန်ဆောင်မှု ticket အားလုံးကို
                stock တစ်ခု၊ စာရင်းတစ်ခုတည်းနဲ့ စီမံ။ <span className="whitespace-nowrap">ရှိပြီးသား ဖုန်း၊</span> tablet၊
                ကွန်ပျူတာနဲ့ <span className="whitespace-nowrap">ဒီနေ့ပဲ စလို့ရတယ်။</span>
              </p>
              <div className="rise rise-3 mt-8 flex flex-wrap gap-3">
                <PrimaryButton className="min-w-[11rem]">၅ ရက် အခမဲ့ စမ်းမယ်</PrimaryButton>
                <a
                  href="#pricing"
                  className="inline-flex min-w-[9rem] items-center justify-center rounded-full bg-[#141012] px-7 py-3.5 text-[15px] font-semibold text-white transition-transform duration-150 hover:-translate-y-0.5 active:scale-[.98]"
                >
                  ဈေးနှုန်း
                </a>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 border-t border-black/[.07] pt-6 text-[14px] text-[#4a3d43]">
                {["ကတ် မလို", "ဖုန်း၊ tablet၊ ကွန်ပျူတာ", "မြန်မာ / English"].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <Check />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* LOCAL QR PAY — real wallet/bank app icons (App Store artwork, public/payments) */}
        <section className={`${wrap} pb-16`}>
          <div className="flex flex-col items-center gap-5 rounded-[24px] bg-white px-6 py-5 shadow-[0_20px_50px_-36px_rgba(28,4,16,.4)] ring-1 ring-black/[.06] md:flex-row md:justify-between md:px-8">
            <div className="flex items-center gap-3 text-center md:text-left">
              <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-2xl bg-pink-50 text-pink-600 md:grid">
                <Icon d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2M18 14h2v2M14 18h2v2M18 18h2v2" className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-[16px] font-semibold">QR pay တိုင်းကို wallet အလိုက် ခွဲမှတ်</span>
                <span className="block text-[13.5px] text-ink-dim">စာရင်းပိတ်ရင် wallet တစ်ခုချင်း ဝင်ငွေ ခွဲပြတယ်</span>
              </span>
            </div>
            <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
              {payApps.map(([name, file]) => (
                <li key={name} className="group flex flex-col items-center gap-1.5">
                  <Image
                    src={`/payments/${file}.png`}
                    alt={name}
                    width={48}
                    height={48}
                    className="h-12 w-12 rounded-[14px] shadow-[0_6px_14px_-8px_rgba(28,4,16,.5)] ring-1 ring-black/5 transition-transform duration-200"
                  />
                  <span className="text-[12px] font-medium text-ink-dim">{name}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* WHO IT'S FOR — brand band with the three target businesses */}
        <section id="business" className="relative scroll-mt-20 pb-6">
          <div aria-hidden className="absolute inset-x-0 top-0 h-[260px] rounded-br-[80px] bg-gradient-to-br from-pink-500 to-pink-600 sm:rounded-br-[140px]" />
          <div className={`${wrap} relative pt-14`}>
            <div className="text-center">
              <h2 className="text-[clamp(1.4rem,2.6vw,2rem)] text-white">လုပ်ငန်း ၃ မျိုးအတွက် တစ်ခုတည်း</h2>
              <p className="mt-2 text-[15px] text-pink-100">ကိုယ့်လုပ်ငန်းနဲ့ ကိုက်တဲ့ mode ကို ရွေးပြီး စသုံးပါ</p>
            </div>
            <ul className="mt-10 grid gap-6 md:grid-cols-3">
              {segments.map((g) => (
                <li
                  key={g.name}
                  className={`group flex flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_28px_56px_-34px_rgba(28,4,16,.55)] ring-1 ring-black/5 transition-[transform,box-shadow] duration-300 ease-out hover:ring-2 ${g.tone.ring}`}
                >
                  {/* preview */}
                  <div className={`relative flex h-44 items-center justify-center bg-gradient-to-br px-6 ${g.tone.bg}`}>
                    <div aria-hidden className="dots absolute inset-0 opacity-40" />
                    <div className="relative w-full transition-transform duration-300 ease-out">
                      <SegmentPreview kind={g.kind} />
                    </div>
                    <span className={`absolute -bottom-6 left-7 grid h-12 w-12 place-items-center rounded-2xl text-white shadow-[0_10px_20px_-8px_rgba(28,4,16,.45)] ring-4 ring-white ${g.tone.icon}`}>
                      <Icon d={g.d} />
                    </span>
                  </div>

                  {/* body */}
                  <div className="flex flex-1 flex-col px-7 pb-7 pt-10">
                    <h3 className="text-[20px]">{g.name}</h3>
                    <p className="mt-1 text-[14.5px] text-ink-dim">{g.line}</p>
                    <ul className="mt-5 space-y-2.5">
                      {g.points.map((p) => (
                        <li key={p} className="flex items-center gap-2.5 text-[14.5px]">
                          <Check />
                          {p}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-6 flex flex-wrap gap-1.5">
                      {g.examples.map((x) => (
                        <span key={x} className="rounded-full bg-[#f4f1f2] px-3 py-0.5 text-[12.5px] text-ink-dim">
                          {x}
                        </span>
                      ))}
                    </div>
                    <a href="#features" className={`mt-auto inline-flex items-center gap-1.5 pt-6 text-[14.5px] font-semibold ${g.tone.link}`}>
                      လုပ်ဆောင်ချက်တွေ ကြည့်မယ်
                      <Icon d="M5 12h14M13 6l6 6-6 6" className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* FEATURES — bento */}
        <section id="features" className={`${wrap} scroll-mt-20 py-24`}>
          <div className="mx-auto max-w-2xl text-center">
            <p className={eyebrow}>Features</p>
            <h2 className={`${h2} mt-3`}>နေ့တိုင်း သုံးမယ့် လုပ်ဆောင်ချက်တွေပဲ ထည့်ထားတယ်</h2>
            <p className={`${lead} mt-3`}>မသုံးဖြစ်မယ့် module တွေ မရှိဘူး။ လိုတာ အကုန်ပါတယ်။</p>
          </div>

          <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <li key={f.t} className={`${card} flex flex-col`}>
                <div className="p-7 pb-5">
                  <FeatureIcon d={f.d} tone={f.tone} />
                  <h3 className="mt-5 text-[18px]">{f.t}</h3>
                  <p className="mt-1.5 text-[14.5px] text-ink-dim">{f.b}</p>
                </div>
                <div className={`mx-4 mb-4 mt-auto flex h-[132px] flex-col justify-center rounded-2xl bg-gradient-to-br px-4 ${f.tint}`}>
                  {f.visual}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* DEVICES + PRINTER */}
        <section className={`${wrap} grid gap-5 py-24 md:grid-cols-2`}>
          {[
            {
              e: "Devices",
              t: "ဖုန်း၊ tablet၊ ကွန်ပျူတာ ကြိုက်တာနဲ့ သုံး",
              b: "ဆိုင်မှာ tablet နဲ့ ရောင်း၊ အိမ်ကနေ ဖုန်းနဲ့ report ကြည့်။ အခု browser ကနေ သုံးလို့ရပြီး iOS နဲ့ Android app မကြာခင် ထွက်မယ်။",
              chips: ["Browser", "Windows", "Mac"],
              download: true,
              tint: "from-pink-100 via-pink-50 to-white",
              art: <DevicesArt />,
            },
            {
              e: "Printer",
              t: "Printer ရှိရှိ မရှိရှိ ဘောက်ချာ ထုတ်လို့ရတယ်",
              b: "Bluetooth slip printer နဲ့ print ထုတ်၊ ဒါမှမဟုတ် ပုံအဖြစ် Viber၊ Messenger ကို ပို့။",
              chips: ["Bluetooth printer", "A4", "ပုံအဖြစ် share", "Link"],
              download: false,
              tint: "from-amber-100 via-amber-50 to-white",
              art: <PrinterArt />,
            },
          ].map((c) => (
            <article key={c.e} className={`${card} flex flex-col`}>
              <div className={`relative overflow-hidden bg-gradient-to-br px-6 pt-3 sm:px-8 ${c.tint}`}>
                <div aria-hidden className="dots absolute inset-0 opacity-40" />
                <div className="relative mx-auto max-w-[480px]">
                  {c.art}
                </div>
              </div>
              <div className="px-7 pb-7 pt-6 sm:px-8">
                <h2 className="text-[clamp(1.2rem,2vw,1.4rem)]">{c.t}</h2>
                <p className="mt-1.5 text-[15px] text-ink-dim">{c.b}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {c.chips.map((x) => (
                    <span key={x} className="rounded-full bg-pink-50 px-3.5 py-1 text-[13px] font-medium">
                      {x}
                    </span>
                  ))}
                </div>
                {c.download ? (
                  <div className="mt-5">
                    <DownloadButtons />
                  </div>
                ) : null}
              </div>
            </article>
          ))}
        </section>

        {/* PRICING — three plans
            TODO: plan names, prices and limits are placeholders; confirm before launch. */}
        <section id="pricing" className="scroll-mt-20 bg-pink-50/60 py-24">
          <div className={wrap}>
            <div className="mx-auto max-w-2xl text-center">
              <p className={eyebrow}>Pricing</p>
              <h2 className={`${h2} mt-3`}>လုပ်ငန်းအရွယ်နဲ့ ကိုက်တဲ့ plan ရွေးပါ</h2>
              <p className={`${lead} mt-3`}>Plan တိုင်း ၅ ရက် အခမဲ့ စမ်းလို့ရတယ်။ ကတ် မလိုဘူး။</p>
            </div>

            <div className="mx-auto mt-12 grid max-w-5xl items-stretch gap-5 lg:grid-cols-3">
              {plans.map((pl) => (
                <article
                  key={pl.name}
                  className={`relative flex flex-col rounded-[28px] p-7 sm:p-8 ${
                    pl.featured
                      ? "bg-[#141012] text-white shadow-[0_40px_80px_-40px_rgba(28,4,16,.7)]"
                      : "bg-white ring-1 ring-black/[.06]"
                  }`}
                >
                  {pl.featured ? (
                    <span className="absolute right-6 top-6 rounded-full bg-pink-500 px-3 py-1 text-[12px] font-semibold text-white">
                      အကြံပြု
                    </span>
                  ) : null}
                  <p className={`text-[15px] font-semibold ${pl.featured ? "text-pink-300" : "text-pink-600"}`}>{pl.name}</p>
                  <p className={`mt-1 text-[14px] ${pl.featured ? "text-white/70" : "text-ink-dim"}`}>{pl.for}</p>
                  <p className="mt-5 flex items-baseline gap-1.5">
                    <span className="num text-[2.4rem] font-bold leading-none">{pl.price}</span>
                    <span className={`text-[14px] ${pl.featured ? "text-white/70" : "text-ink-dim"}`}>ကျပ် / လ</span>
                  </p>
                  <Link
                    href="/login"
                    className={`mt-6 inline-flex w-full items-center justify-center rounded-full px-6 py-3 text-[15px] font-semibold ${
                      pl.featured ? "btn-primary" : "bg-[#141012] text-white"
                    }`}
                  >
                    ၅ ရက် အခမဲ့ စမ်းမယ်
                  </Link>
                  <ul className={`mt-7 space-y-3 border-t pt-6 ${pl.featured ? "border-white/10" : "border-black/[.06]"}`}>
                    {pl.items.map((t) => (
                      <li key={t} className="flex items-start gap-3 text-[14.5px]">
                        <span className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full ${pl.featured ? "bg-pink-500 text-white" : "bg-pink-100 text-pink-600"}`}>
                          <Icon d="M5 12.5l4.5 4.5L19 7.5" className="h-3 w-3" />
                        </span>
                        {t}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
            <p className="mt-8 text-center text-[14px] text-ink-dim">တစ်နှစ်စာ ပေးရင် ၂ လ အခမဲ့ · အချိန်မရွေး plan ပြောင်း၊ ရပ်လို့ရ</p>
          </div>
        </section>

        {/* FAQ — compact: heading left, one list right */}
        <section id="faq" className={`${wrap} grid scroll-mt-20 gap-8 py-16 lg:grid-cols-[1fr_1.7fr] lg:gap-14`}>
          <div>
            <p className={eyebrow}>FAQ</p>
            <h2 className="mt-3 text-[clamp(1.5rem,2.6vw,2rem)] text-pink-950">မေးလေ့ရှိတဲ့ မေးခွန်းများ</h2>
            <p className="mt-2 text-[15px] text-ink-dim">မေးချင်တာ ကျန်သေးရင် စမ်းသုံးရင်း မေးလို့ရတယ်။</p>
          </div>
          <div className="divide-y divide-black/[.06] rounded-[24px] bg-white px-6 ring-1 ring-black/[.06]">
            {faqs.map((f) => (
              <details key={f.q} className="faq group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[15px] font-semibold">
                  {f.q}
                  <span aria-hidden className="plus grid h-7 w-7 shrink-0 place-items-center rounded-full bg-pink-50 text-[16px] leading-none text-pink-600">
                    +
                  </span>
                </summary>
                <p className="-mt-1 pb-4 pr-10 text-[14.5px] text-ink-dim">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* CLOSING CTA */}
        <section className="px-5 pb-24 sm:px-8">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-gradient-to-br from-pink-500 to-pink-600 px-8 py-14 text-center text-white sm:py-16">
            <div aria-hidden className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
            <div aria-hidden className="absolute -bottom-24 -left-10 h-64 w-64 rounded-full bg-white/10" />
            <h2 className="relative text-[clamp(1.4rem,3vw,2.1rem)]">ပထမဆုံး အရောင်းကို ဒီနေ့ပဲ စလိုက်ပါ</h2>
            <p className="relative mx-auto mt-2 max-w-[32rem] text-[15.5px] text-pink-100">
              ပစ္စည်း နည်းနည်း ထည့်၊ ဝန်ထမ်း ဖိတ်ပြီးရင် ဆိုင်ဖွင့်လို့ရပြီ။
            </p>
            <Link
              href="/login"
              className="relative mt-8 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-[15px] font-semibold text-pink-600 shadow-[0_14px_30px_-14px_rgba(28,4,16,.5)] transition-transform duration-150 hover:-translate-y-0.5"
            >
              ၅ ရက် အခမဲ့ စမ်းမယ်
              <Icon d="M5 12h14M13 6l6 6-6 6" className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="bg-[#141012] text-white/70">
        <div className={`${wrap} grid gap-12 pb-12 pt-16 lg:grid-cols-[1.3fr_2fr]`}>
          {/* brand */}
          <div>
            <Link href="/" aria-label="EasyPOS" className="inline-flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-pink-500 to-pink-600 text-white">
                <Icon d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" className="h-[18px] w-[18px]" />
              </span>
              <Logo light />
            </Link>
            <p className="mt-4 max-w-[22rem] text-[14.5px]">
              လက်လီဆိုင်၊ အွန်လိုင်းရှော့ပ်နဲ့ ဝန်ဆောင်မှု လုပ်ငန်းတွေအတွက် All-in-One POS။
            </p>
            <div className="mt-7">
              <DownloadButtons />
            </div>
          </div>

          {/* link columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {footerCols.map((col) => (
              <div key={col.h}>
                <p className="text-[14px] font-semibold text-white">{col.h}</p>
                <ul className="mt-4 space-y-3 text-[14.5px]">
                  {col.links.map(([label, href]) => (
                    <li key={label}>
                      <a href={href} className="transition-colors hover:text-pink-300">
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* QR pay row */}
        <div className={wrap}>
          <div className="flex flex-col gap-4 border-t border-white/10 py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13.5px]">QR pay တိုင်းကို wallet အလိုက် ခွဲမှတ်</p>
          <ul className="flex flex-wrap items-center gap-3">
            {payApps.map(([name, file]) => (
              <li key={name}>
                <Image src={`/payments/${file}.png`} alt={name} title={name} width={32} height={32} className="h-8 w-8 rounded-[9px]" />
              </li>
            ))}
          </ul>
          </div>
        </div>

        {/* bottom bar */}
        <div className="border-t border-white/10">
          <div className={`${wrap} flex flex-col gap-2 py-5 text-[13px] text-white/50 sm:flex-row sm:items-center sm:justify-between`}>
            <span>© 2026 EasyPOS · ရန်ကုန်</span>
            <span>Made in Myanmar 🇲🇲</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

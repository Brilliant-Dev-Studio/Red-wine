import { logo, origin, publicMetadata } from "@/lib/public-seo";
import { getPackagePrices } from "@/lib/package-price";
import { fmtMMK, PACKAGE_NAME, PERIODS, perMonth, periodLabel, STANDARD_PERIOD, STAFF_LIMITS } from "@/lib/pricing";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { DownloadButtons } from "./_components/landing/download-buttons";
import { payApps, SiteFooter, SiteHeader } from "./_components/landing/site-chrome";
import { DevicesArt, PrinterArt, SegmentPreview } from "./_components/landing/mocks";

const description = "EasyPOS နဲ့ ဆိုင်အရောင်း၊ Facebook အော်ဒါ၊ ကုန်လက်ကျန်နဲ့ အမြတ်အစွန်းကို တစ်နေရာတည်းမှာ စီမံပါ။ ဖုန်း၊ တက်ဘလက်နဲ့ ကွန်ပျူတာမှာ ၁၄ ရက် အခမဲ့ စမ်းသုံးနိုင်ပါတယ်။";

export const metadata = publicMetadata(
  "/",
  "EasyPOS Myanmar | လက်လီဆိုင်နဲ့ အွန်လိုင်းရှော့ပ်အတွက် POS စနစ်",
  description,
);

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": origin + "/#website", name: "EasyPOS", alternateName: "EasyPOS Myanmar", url: origin + "/", inLanguage: "my" },
    {
      "@type": "WebApplication",
      name: "EasyPOS",
      url: origin + "/",
      description,
      image: logo,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Android, iOS, Windows, macOS",
      installUrl: origin + "/download",
      inLanguage: "my",
    },
  ],
};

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
    points: ["Barcode နဲ့ ရောင်း", "Stock နဲ့ ကုန်ခါနီး သတိပေး", "ဆိုင်ခွဲ အများကြီး", "အကြွေး နဲ့ ဖောက်သည် စာရင်း"],
    examples: ["ကုန်စုံ", "ဖုန်းဆိုင်", "အဝတ်အထည်", "ဆေးဆိုင်"],
    d: "M3 4h2l2.2 10.5a1.5 1.5 0 001.5 1.2h8.6a1.5 1.5 0 001.5-1.1L21 8H6.2M9 20h.01M17 20h.01",
  },
  {
    kind: "online" as const,
    tone: { bg: "from-sky-100 to-sky-50", icon: "bg-sky-500", ring: "hover:ring-sky-300", link: "text-sky-700" },
    name: "အွန်လိုင်းရှော့ပ်",
    line: "Facebook၊ Viber၊ TikTok အော်ဒါတွေကို တစ်နေရာတည်းမှာ။",
    points: ["အော်ဒါနဲ့ ပို့ဆောင်မှု status", "COD နဲ့ ပို့ခ မှတ်တမ်း", "ဆိုင်နဲ့ stock တစ်ခုတည်း", "QR pay wallet အလိုက် စာရင်း"],
    examples: ["Facebook page", "Live ရောင်း", "Delivery"],
    d: "M4 7h16l-1.5 11a2 2 0 01-2 1.7H7.5a2 2 0 01-2-1.7L4 7zM9 7V5a3 3 0 016 0v2",
  },
];


const chip = "rounded-full px-3 py-1 text-[12.5px] font-semibold";

// Official app icons from each bank's App Store listing (public/payments).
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
    t: "ဝန်ထမ်းအလိုက် အရောင်း",
    b: "ဘယ်ဝန်ထမ်း ဘယ်လောက် ရောင်းလဲ သိရတယ်။ တစ်ယောက်ချင်း PIN နဲ့ ဝင်ပြီး လုပ်ခွင့် သီးသန့်။",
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

/** What every shop gets with the package. Accounts come from STAFF_LIMITS. */
const packageAccounts: [string, number, string][] = [
  ["ဆိုင်ရှင်", 1, "အကုန် ကြည့်၊ အကုန် ပြင်"],
  ["မန်နေဂျာ", STAFF_LIMITS.manager, "Report၊ stock နဲ့ ဈေးနှုန်း စီမံ"],
  ["ငွေကိုင်", STAFF_LIMITS.cashier, "PIN နဲ့ ဝင်ပြီး ရောင်းရုံ"],
];
const packageFeatures = [
  "အရောင်း၊ ဘောက်ချာ၊ stock",
  "QR pay wallet အလိုက် မှတ်တမ်း",
  "အွန်လိုင်း အော်ဒါနဲ့ ပို့ဆောင်မှု",
  "ဖောက်သည် နဲ့ အကြွေး မှတ်တမ်း",
  "နေ့စဉ် report",
  "ဝန်ထမ်း လုပ်ခွင့် အသေးစိတ်",
];

const faqs = [
  { q: "စက်ပစ္စည်း သီးသန့် ဝယ်ရမလား?", a: "မလိုပါဘူး။ ရှိပြီးသား ဖုန်း၊ tablet၊ laptop ရဲ့ browser မှာ အခုပဲ သုံးလို့ရပါတယ်။ Android နဲ့ iPhone အတွက် ထည့်သွင်းနည်းကို Download App မှာ ကြည့်နိုင်ပါတယ်။ Printer မရှိရင် ဘောက်ချာကို ပုံအဖြစ် ပို့လို့ရပါတယ်။" },
  { q: "ဆိုင်နဲ့ အွန်လိုင်း နှစ်မျိုးလုံး ရောင်းရင် stock ဘယ်လို ကိုက်လဲ?", a: "Stock စာရင်း တစ်ခုတည်း သုံးပါတယ်။ ကောင်တာမှာ ရောင်းရော၊ Facebook အော်ဒါ ထည့်ရော အရေအတွက် ချက်ချင်း လျော့လို့ ရှိတာထက် ပိုမရောင်းမိပါဘူး။" },
  { q: "ငွေလွှဲတွေကို ဘယ်လို စီမံလဲ?", a: "ငွေရှင်းချိန်မှာ slip ပုံ တွဲထားလိုက်ပါ။ ငွေဝင်ကြောင်း အတည်ပြုတဲ့အထိ ‘စောင့်ဆဲ’ နဲ့ ရှိနေပြီး အတည်ပြုမှ ဝင်ငွေထဲ ထည့်တွက်ပါတယ်။" },
  { q: "ဝန်ထမ်းတိုင်း report ကို မြင်ရလား?", a: "မမြင်ရပါဘူး။ ဝန်ထမ်းတစ်ယောက်ချင်းစီ ဘာလုပ်ခွင့်ရှိလဲ ပိုင်ရှင်က သတ်မှတ်ပေးလို့ရပါတယ်။" },
  { q: "အချိန်မရွေး ရပ်လို့ရလား?", a: "ရပါတယ်။ ၃ လ၊ ၆ လ ဒါမှမဟုတ် ၁ နှစ် ကြိုပေးထားတဲ့ ကာလ ကုန်တဲ့အခါ သက်တမ်း မတိုးရင် ငွေ ထပ် မကောက်ပါဘူး။" },
];

/* ---------- page ---------- */

export default async function Home() {
  const prices = await getPackagePrices();
  // Savings are measured against the shortest period's monthly rate.
  const baseMonthly = perMonth(prices[PERIODS[0]], PERIODS[0]);
  return (
    <div className="lp flex flex-1 flex-col bg-[#faf8f6] text-pink-950">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <SiteHeader />

      <main className="flex-1">
        {/* HERO — devices left, words right */}
        <section className="relative">
          <div className={`${wrap} grid items-center gap-3 pb-8 pt-8 sm:gap-12 sm:py-20 lg:min-h-[85svh] lg:grid-cols-[1.25fr_1fr] lg:gap-20 lg:py-20`}>
            <div className="relative order-2 max-sm:mx-auto max-sm:w-full max-sm:max-w-[440px] lg:order-1">
              <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[80%] w-[90%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-pink-200/60 via-pink-100/50 to-transparent blur-3xl" />
              {/* Device photo: StoreHub's marketing image, used with the owner's OK
                  (2026-12-12). Swap for our own device photo when we have one. */}
              <Image
                src="/hero/pos-devices.avif"
                alt="POS စက်၊ tablet၊ laptop နဲ့ ဖုန်းပေါ်က အရောင်းစနစ် နမူနာ"
                width={1024}
                height={1024}
                priority
                sizes="(min-width: 1024px) 640px, 100vw"
                className="rise relative mx-auto w-full max-w-[640px] mix-blend-multiply"
              />

              {/* live cards floating over the devices */}
              <div className="float absolute right-1 top-[11%] flex items-center gap-2 sm:left-0 sm:right-auto sm:top-[6%] sm:gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-[0_20px_40px_-20px_rgba(28,4,16,.35)] ring-1 ring-black/5 backdrop-blur max-sm:px-3 max-sm:py-1.5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-pink-50 text-pink-600 max-sm:size-8">
                  <Icon d="M4 20V10M10 20V4M16 20v-7M22 20H2" className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-[12px] text-ink-dim">ဒီနေ့ အရောင်း</span>
                  <span className="flex items-baseline gap-2">
                    <span className="num text-[17px] font-bold max-sm:text-sm">482,500</span>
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

            <div className="relative order-1 min-w-0 max-sm:contents lg:order-2">
              <div className="relative min-w-0 max-sm:text-center">
                <p className="rise inline-flex items-center gap-2 rounded-full max-sm:bg-pink-50 max-sm:px-3 max-sm:text-[12px] max-sm:text-pink-800 max-sm:shadow-none max-sm:ring-pink-100 bg-white py-1.5 pl-1.5 pr-4 text-[14px] text-[#4a3d43] shadow-[0_6px_16px_-10px_rgba(28,4,16,.35)] ring-1 ring-black/5">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-pink-500 max-sm:size-4 text-white">
                    <Icon d="M5 12.5l4.5 4.5L19 7.5" className="h-3.5 w-3.5" />
                  </span>
                  လက်လီဆိုင် နဲ့ အွန်လိုင်းရှော့ပ်တွေအတွက်
                </p>
                <h1 className="rise rise-2 mt-5 text-[clamp(1.75rem,3.4vw,2.6rem)] !leading-[1.5] text-[#141012]">
                  <span className="sm:hidden text-[clamp(22px,6.8vw,32px)]">ကိုယ့်ဆိုင်အတွက်</span>
                  <span className="hidden sm:inline">ကိုယ့်ဆိုင်ကို<br />လွယ်လွယ်ကူကူ စီမံမယ့်</span>
                  <br />
                  <span className="relative inline-block text-pink-500 max-sm:text-[clamp(32px,9.8vw,48px)]">
                    All-in-One POS
                    <svg viewBox="0 0 300 16" preserveAspectRatio="none" className="absolute -bottom-1 left-0 h-3 w-full text-pink-300" aria-hidden>
                      <path d="M3 11c60-8 140-10 294-4" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                    </svg>
                  </span>
                </h1>
                <div className="rise rise-3 mx-auto max-w-sm sm:hidden">
                  <p className="mt-5 text-[clamp(13px,3.8vw,16px)] leading-[1.95] text-[#594951]">
                    ဆိုင်အရောင်းနဲ့ Facebook အော်ဒါတွေကို<br />
                    ကုန်လက်ကျန်နဲ့အတူ တစ်နေရာတည်းမှာ စီမံပါ။
                  </p>
                  <PrimaryButton className="mt-5 w-full">
                    ၁၄ ရက် အခမဲ့ စမ်းမယ်
                    <Icon d="M4 12h16m-6-6 6 6-6 6" className="size-5" />
                  </PrimaryButton>
                  <div className="mt-2 flex items-center justify-center gap-4 text-sm font-semibold">
                    <a href="#pricing" className="inline-flex min-h-11 items-center gap-1.5 px-2">
                      ဈေးနှုန်း
                      <Icon d="m6 9 6 6 6-6" className="size-4" />
                    </a>
                    <span aria-hidden className="h-4 w-px bg-pink-950/15" />
                    <Link href="/download" className="inline-flex min-h-11 items-center gap-2 px-2">
                      <Icon d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" className="size-4" />
                      Download App
                    </Link>
                  </div>
                </div>
                <p className="rise rise-3 mt-5 hidden sm:block max-w-[34rem] text-[17px] text-[#4a3d43]">
                  ကောင်တာက အရောင်း၊ Facebook အော်ဒါ အားလုံးကို
                  stock တစ်ခု၊ စာရင်းတစ်ခုတည်းနဲ့ စီမံ။ <span className="whitespace-nowrap">ရှိပြီးသား ဖုန်း၊</span> tablet၊
                  ကွန်ပျူတာနဲ့ <span className="whitespace-nowrap">ဒီနေ့ပဲ စလို့ရတယ်။</span>
                </p>
                <div className="rise rise-3 mt-8 hidden flex-wrap gap-3 sm:flex">
                  <PrimaryButton className="min-w-[11rem]">၁၄ ရက် အခမဲ့ စမ်းမယ်</PrimaryButton>
                  <a
                    href="#pricing"
                    className="inline-flex min-w-[9rem] items-center justify-center rounded-full bg-[#141012] px-7 py-3.5 text-[15px] font-semibold text-white transition-transform duration-150 hover:-translate-y-0.5 active:scale-[.98]"
                  >
                    ဈေးနှုန်း
                  </a>
                </div>
                <div className="mt-5 hidden sm:block">
                  <DownloadButtons />
                </div>
              </div>
              <ul className="order-3 mt-8 flex flex-wrap max-sm:mt-0 max-sm:justify-center max-sm:gap-x-2 max-sm:pt-4 max-sm:text-xs gap-x-6 gap-y-3 border-t border-black/[.07] pt-6 text-[14px] text-[#4a3d43]">
                {["ကတ် မလို", "ဖုန်း၊ tablet၊ ကွန်ပျူတာ", "မြန်မာ / English"].map((t) => (
                  <li key={t} className="flex items-center gap-2 max-sm:gap-1">
                    <Check />
                    {t === "ဖုန်း၊ tablet၊ ကွန်ပျူတာ" ? (
                      <>
                        <span className="sm:hidden">စက်မျိုးစုံ</span>
                        <span className="hidden sm:inline">{t}</span>
                      </>
                    ) : t}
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

        {/* WHO IT'S FOR — brand band with the two target businesses, then what they share */}
        <section id="business" className="relative scroll-mt-20 pb-6">
          <div aria-hidden className="absolute inset-x-0 top-0 h-[260px] rounded-br-[80px] bg-gradient-to-br from-pink-500 to-pink-600 sm:rounded-br-[140px]" />
          <div className={`${wrap} relative pt-14`}>
            <div className="text-center">
              <h2 className="text-[clamp(1.4rem,2.6vw,2rem)] text-white">ဆိုင်ရော အွန်လိုင်းရော တစ်ခုတည်းနဲ့</h2>
              <p className="mt-2 text-[15px] text-pink-100">ကောင်တာမှာ ရောင်းရင်ဖြစ်ဖြစ်၊ Facebook က ရောင်းရင်ဖြစ်ဖြစ်</p>
            </div>
            <ul className="mx-auto mt-10 grid max-w-5xl gap-6 md:grid-cols-2">
              {segments.map((g) => (
                <li
                  key={g.name}
                  className={`group flex flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_28px_56px_-34px_rgba(28,4,16,.55)] ring-1 ring-black/5 transition-[transform,box-shadow] duration-300 ease-out hover:ring-2 ${g.tone.ring}`}
                >
                  {/* preview */}
                  <div className={`relative flex h-48 items-center justify-center bg-gradient-to-br px-6 ${g.tone.bg}`}>
                    <div aria-hidden className="dots absolute inset-0 opacity-40" />
                    <div className="relative flex w-full justify-center transition-transform duration-300 ease-out">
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
                    <ul className="mt-5 grid gap-x-4 gap-y-2.5 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
                      {g.points.map((p) => (
                        <li key={p} className="flex items-start gap-2.5 text-[14.5px] leading-[1.6]">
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
                    <a href="#features" className={`mt-auto inline-flex min-h-11 items-center gap-1.5 pt-6 text-[14.5px] font-semibold ${g.tone.link}`}>
                      လုပ်ဆောင်ချက်တွေ ကြည့်မယ်
                      <Icon d="M5 12h14M13 6l6 6-6 6" className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>

            {/* both at once: one stock for the counter and the page */}
            <div className="mx-auto mt-6 grid max-w-5xl items-center gap-6 rounded-[28px] bg-[#141012] p-6 text-white sm:p-8 md:grid-cols-[1.1fr_1fr] md:gap-10">
              <div>
                <p className="text-[13px] font-semibold uppercase tracking-[.12em] text-pink-300">ဆိုင် + အွန်လိုင်း</p>
                <h3 className="mt-2 text-[clamp(1.15rem,2vw,1.4rem)] leading-[1.6]">နှစ်မျိုးလုံး ရောင်းလား? Stock တစ်ခုတည်းပဲ</h3>
                <p className="mt-2 text-[14.5px] leading-[1.7] text-white/70">
                  ကောင်တာမှာ ရောင်းရော၊ Facebook အော်ဒါ ထည့်ရော လက်ကျန် ချက်ချင်း လျော့တယ်။ ရှိတာထက် ပိုမရောင်းမိဘူး၊ စာရင်း နှစ်ခု ကိုက်စရာ မလိုဘူး။
                </p>
              </div>
              <ol className="grid gap-2 text-[14px]" aria-label="Stock လျော့ပုံ ဥပမာ">
                {[
                  ["bg-pink-500", "ကောင်တာမှာ ရောင်း", "−1", "23 → 22"],
                  ["bg-sky-500", "Facebook အော်ဒါ", "−2", "22 → 20"],
                ].map(([dot, what, n, after]) => (
                  <li key={what} className="flex items-center gap-3 rounded-2xl bg-white/[.06] px-4 py-3 ring-1 ring-white/10">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
                    <span className="min-w-0 flex-1">{what}</span>
                    <span className="num font-semibold text-pink-200">{n}</span>
                    <span className="num whitespace-nowrap text-white/60">{after}</span>
                  </li>
                ))}
                <li className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-pink-950">
                  <span className="font-semibold">Coca-Cola 1.25L</span>
                  <span className="whitespace-nowrap">
                    <span className="num font-bold">20</span> ခု ကျန်
                  </span>
                </li>
              </ol>
            </div>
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
              b: "ဆိုင်မှာ tablet နဲ့ ရောင်း၊ အိမ်ကနေ ဖုန်းနဲ့ report ကြည့်။ Android မှာ APK ထည့်ပြီး iPhone နဲ့ iPad မှာ Home Screen ကနေ ဖွင့်သုံးပါ။ အသုံးပြုဖို့ အင်တာနက် လိုပါတယ်။",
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

        {/* PRICING — one package, paid for 3 / 6 / 12 months, each shown with its monthly rate */}
        <section id="pricing" className="scroll-mt-20 bg-pink-50/60 py-24">
          <div className={wrap}>
            <div className="mx-auto max-w-2xl text-center">
              <p className={eyebrow}>Pricing</p>
              <h2 className={`${h2} mt-3`}>Package တစ်ခုတည်း၊ အကုန်ပါ</h2>
              <p className={`${lead} mt-3`}>၁၄ ရက် အခမဲ့ စမ်းလို့ရတယ်။ ကတ် မလိုဘူး။</p>
            </div>

            <div className="mx-auto mt-12 grid max-w-5xl items-stretch gap-4 sm:gap-5 md:grid-cols-3">
              {PERIODS.map((m) => {
                const featured = m === STANDARD_PERIOD;
                const monthly = perMonth(prices[m], m);
                const save = (baseMonthly - monthly) * m;
                return (
                  <article
                    key={m}
                    className={`relative flex flex-col rounded-[28px] p-6 sm:p-7 ${
                      featured ? "bg-[#141012] text-white shadow-[0_40px_80px_-40px_rgba(28,4,16,.7)]" : "bg-white ring-1 ring-black/[.06]"
                    }`}
                  >
                    {featured ? (
                      <span className="absolute right-5 top-5 rounded-full bg-pink-500 px-3 py-1 text-[12px] font-semibold text-white">အကြံပြု</span>
                    ) : null}
                    <p className={`text-[16px] font-semibold ${featured ? "text-pink-300" : "text-pink-600"}`}>{periodLabel(m)}</p>
                    <p className="mt-4 flex flex-wrap items-baseline gap-x-1.5">
                      <span className="num text-[2.3rem] font-bold leading-none">{fmtMMK(prices[m])}</span>
                      <span className={`text-[14px] ${featured ? "text-white/70" : "text-ink-dim"}`}>ကျပ်</span>
                    </p>
                    <p className={`mt-2 text-[14.5px] leading-[1.7] ${featured ? "text-white/80" : "text-ink-dim"}`}>
                      <span className="whitespace-nowrap">တစ်လ</span> <span className={`num font-semibold ${featured ? "text-white" : "text-pink-950"}`}>{fmtMMK(monthly)}</span>{" "}
                      <span className="whitespace-nowrap">ကျပ်နှုန်း</span>
                    </p>
                    <p className={`mt-1 min-h-[1.7em] text-[13.5px] font-semibold leading-[1.7] ${featured ? "text-emerald-300" : "text-emerald-700"}`}>
                      {save > 0 ? (
                        <>
                          <span className="num">{fmtMMK(save)}</span> <span className="whitespace-nowrap">ကျပ် သက်သာ</span>
                        </>
                      ) : null}
                    </p>
                    <Link
                      href="/login"
                      className={`mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-full px-6 py-3 text-[15px] font-semibold ${featured ? "btn-primary" : "bg-[#141012] text-white"}`}
                    >
                      ၁၄ ရက် အခမဲ့ စမ်းမယ်
                    </Link>
                  </article>
                );
              })}
            </div>

            <div className="mx-auto mt-5 grid max-w-5xl gap-6 rounded-[28px] bg-white p-6 ring-1 ring-black/[.06] sm:p-8 md:grid-cols-2 md:gap-10">
              <div>
                <h3 className="text-[16px] font-semibold">ဘယ်ကာလ ရွေးရွေး ပါတဲ့ account</h3>
                <ul className="mt-3 divide-y divide-black/[.06]">
                  {packageAccounts.map(([role, n, hint]) => (
                    <li key={role} className="flex items-center gap-4 py-3">
                      <span className="num grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-pink-50 text-[1.25rem] font-bold">{n}</span>
                      <span className="min-w-0">
                        <span className="block text-[15px] font-semibold leading-[1.6]">{role}</span>
                        <span className="block text-[13.5px] leading-[1.6] text-ink-dim">{hint}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-[16px] font-semibold">{PACKAGE_NAME} မှာ ပါတာ</h3>
                <ul className="mt-4 space-y-3">
                  {packageFeatures.map((t) => (
                    <li key={t} className="flex items-start gap-2.5 text-[14.5px] leading-[1.6]">
                      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-pink-100 text-pink-600">
                        <Icon d="M5 12.5l4.5 4.5L19 7.5" className="h-3 w-3" />
                      </span>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="mx-auto mt-8 max-w-2xl text-center text-[14px] leading-[1.7] text-ink-dim">
              ဆိုင်ခွဲ ဖွင့်ရင် ဆိုင်ခွဲတိုင်းမှာ ကိုယ်ပိုင် stock၊ ဝန်ထမ်း နဲ့ package တစ်ခုစီ ပါပါတယ်။
            </p>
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
              ၁၄ ရက် အခမဲ့ စမ်းမယ်
              <Icon d="M5 12h14M13 6l6 6-6 6" className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

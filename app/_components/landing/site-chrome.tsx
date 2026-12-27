import Image from "next/image";
import Link from "next/link";
import { BrandMark } from "../logo";
import { DownloadButtons } from "./download-buttons";
import { MobileMenu } from "./mobile-menu";

/*
 * Public site header and footer, shared by the landing page and the other
 * public pages (privacy …). Section links point at "/#…" so they work from
 * any page, not only the home page.
 */

const wrap = "mx-auto w-full max-w-6xl px-5 sm:px-8";

function Icon({ d, className = "h-6 w-6" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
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

const navLinks: [string, string][] = [
  ["လုပ်ဆောင်ချက်", "/#features"],
  ["ဈေးနှုန်း", "/#pricing"],
  ["မေးခွန်း", "/#faq"],
  ["Download App", "/download"],
  ["ကိုယ်ရေး မူဝါဒ", "/privacy"],
];

const footerCols: { h: string; links: [string, string][] }[] = [
  { h: "Product", links: [["လုပ်ဆောင်ချက်", "/#features"], ["ဈေးနှုန်း", "/#pricing"], ["မေးခွန်း", "/#faq"]] },
  { h: "လုပ်ငန်းအမျိုးအစား", links: [["လက်လီဆိုင်", "/#business"], ["အွန်လိုင်းရှော့ပ်", "/#business"]] },
  { h: "Account", links: [["ဝင်ရန်", "/login"], ["အကောင့်ဖွင့်", "/login"], ["၁၄ ရက် အခမဲ့ စမ်း", "/login"]] },
];

export const payApps: [string, string][] = [
  ["KBZPay", "kbzpay"],
  ["WavePay", "wavepay"],
  ["AYA Pay", "ayapay"],
  ["CB Pay", "cbpay"],
  ["UAB Pay", "uabpay"],
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-black/[.06] bg-[#faf8f6]/80 backdrop-blur-xl backdrop-saturate-150">
      <nav className={`${wrap} flex h-16 items-center gap-2 max-sm:px-4 sm:h-20 sm:gap-6`}>
        <Link href="/" aria-label="EasyPOS" className="flex min-h-11 items-center gap-2 max-sm:[&>span]:text-[19px] sm:gap-2.5">
          <BrandMark size={38} className="max-sm:size-8 shadow-[0_8px_16px_-8px_rgba(194,22,79,.8)]" />
          <Logo />
        </Link>

        <div className="hidden items-center gap-1 lg:flex">
          {navLinks.map(([label, href]) => (
            <a
              key={href}
              href={href}
              className="group relative whitespace-nowrap rounded-full px-4 py-2 text-[15px] font-medium text-[#141012] transition-colors hover:text-pink-600"
            >
              {label}
              <span className="absolute inset-x-4 bottom-1 h-[2px] origin-left scale-x-0 rounded-full bg-pink-500 transition-transform duration-200 ease-out group-hover:scale-x-100" />
            </a>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/login"
            className="btn-primary inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[14px] font-semibold sm:px-5 sm:text-[15px]"
          >
            <Icon d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0" className="hidden h-[18px] w-[18px] sm:block" />
            ဝင်ရန်
          </Link>
          <MobileMenu links={navLinks} />
        </div>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-[#141012] text-white/70">
      <div className={`${wrap} grid gap-12 pb-12 pt-16 lg:grid-cols-[1.3fr_2fr]`}>
        {/* brand */}
        <div>
          <Link href="/" aria-label="EasyPOS" className="inline-flex items-center gap-2.5">
            <BrandMark size={38} />
            <Logo light />
          </Link>
          <p className="mt-4 max-w-[22rem] text-[14.5px]">
            လက်လီဆိုင် နဲ့ အွန်လိုင်းရှော့ပ်တွေအတွက် All-in-One POS။
          </p>
          <div className="mt-7">
            <DownloadButtons light />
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
          <span>
            © 2026 EasyPOS · ရန်ကုန် ·{" "}
            <Link href="/privacy" className="underline-offset-4 hover:text-white hover:underline">
              ကိုယ်ရေး အချက်အလက် မူဝါဒ
            </Link>
          </span>
          <span>Made in Myanmar 🇲🇲</span>
        </div>
      </div>
    </footer>
  );
}

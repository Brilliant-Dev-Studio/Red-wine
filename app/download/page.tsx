import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { PhoneMock } from "../_components/landing/mocks";
import { SiteHeader, SiteFooter } from "../_components/landing/site-chrome";

export const metadata: Metadata = {
  title: "Download EasyPOS · Android, iPhone & iPad",
  description: "Android APK ဒေါင်းလုဒ်လုပ်ပါ။ iPhone နဲ့ iPad မှာ EasyPOS ကို Home Screen ပေါ် ထည့်သုံးပါ။",
};

function Platform({ apple = false }: { apple?: boolean }) {
  return (
    <svg className="size-8 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      {apple ? (
        <path d="M17 1c0 2.7-2.2 5-4.9 5 .1-2.6 2.3-4.8 4.9-5Zm3.9 7.4a5 5 0 0 0 .6 9c-1.2 3-3 5.6-5 5.6-1.4 0-2.2-.9-4.1-.9-1.7 0-2.8.9-4.1.9-2.8 0-6.1-6-6.1-10.3C2.2 8.8 4.8 6 8 6c1.8 0 3.2 1.1 4.3 1.1S15 6 17 6c1.6 0 3 .8 3.9 2.4Z" />
      ) : (
        <g fillRule="evenodd">
          <path d="M1 18a11 11 0 0 1 22 0ZM6 13a1 1 0 1 0 2 0 1 1 0 0 0-2 0Zm10 0a1 1 0 1 0 2 0 1 1 0 0 0-2 0Z" />
          <path d="M7 9 4 4m13 5 3-5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

export default function DownloadPage() {
  return (
    <div className="lp bg-[#faf8f6] text-pink-950">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-9 sm:px-8 lg:py-16">
        <div className="grid items-center gap-9 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-pink-600">
              <Image src="/pwa/icon-192.png" width={34} height={34} alt="" className="rounded-xl" />
              EasyPOS Mobile
            </p>
            <h1 className="mt-5 text-[clamp(1.65rem,4vw,3rem)]">
              ကိုယ့်ဆိုင်ကို <br /><span className="text-pink-500">ဖုန်းထဲမှာ</span> ယူသွားပါ
            </h1>
            <p className="mt-3 text-[15px] leading-loose text-ink-dim sm:text-base">
              ကောင်တာမှာ ငွေရှင်း၊ အပြင်ရောက်နေချိန်မှာ အရောင်းနဲ့ ကုန်လက်ကျန်ကို ကိုယ့်ဖုန်းကနေ ကြည့်ပါ။
            </p>
            <a href="/downloads/EasyPOS-1.1.0.apk" download className="btn-primary mt-7 flex items-center gap-4 rounded-3xl px-5 py-4 text-white">
              <Platform />
              <span className="flex-1">
                <strong className="block text-base sm:text-lg">Download for Android</strong>
                <span className="block text-xs leading-6">APK v1.1.0 · 569 KB · Android 7.0+</span>
              </span>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
              </svg>
            </a>
            <details className="group mt-4 rounded-3xl bg-white shadow-sm ring-1 ring-black/10">
              <summary className="flex cursor-pointer list-none items-center gap-4 rounded-3xl px-5 py-4 [&::-webkit-details-marker]:hidden">
                <Platform apple />
                <span className="flex-1">
                  <strong className="block text-base sm:text-lg">iPhone &amp; iPad</strong>
                  <span className="block text-[13px] leading-6 text-ink-dim">Safari · Home Screen ထည့်နည်း</span>
                </span>
                <span aria-hidden className="text-2xl group-open:rotate-45">+</span>
              </summary>
              <ol className="mx-5 list-decimal space-y-3 border-t border-black/10 py-5 pl-5 text-sm leading-loose">
                <li>Safari မှာ ဒီစာမျက်နှာကို ဖွင့်ပါ။</li>
                <li>Share ကိုနှိပ်ပြီး <b>Add to Home Screen</b> ကို ရွေးပါ။ မတွေ့ရင် More (…) ထဲက Share ကို ဖွင့်ပါ။</li>
                <li><b>Open as Web App</b> ပေါ်ရင် ဖွင့်ထားပြီး <b>Add</b> နှိပ်ပါ။ Home Screen ပေါ်က EasyPOS ကို နှိပ်ပြီး ဝင်သုံးနိုင်ပါပြီ။</li>
              </ol>
            </details>
            <p className="mt-5 text-sm leading-loose text-ink-dim">
              အသုံးပြုဖို့ အင်တာနက် လိုပါတယ်။ <Link href="/app" className="inline-flex min-h-11 items-center font-semibold text-pink-600 underline underline-offset-4">Browser မှာ ဖွင့်မယ် ↗</Link>
            </p>
          </div>
          <div className="relative isolate hidden min-h-[590px] place-items-center overflow-hidden rounded-[48px] bg-linear-to-br from-[#ffe0eb] via-[#ffabc8] to-[#e53976] lg:grid">
            <div className="absolute size-[460px] rounded-full border border-white/60 bg-white/15 ring-[48px] ring-white/10" />
            <div aria-hidden className="relative -translate-y-4 rotate-[7deg]"><PhoneMock /></div>
            <Image src="/icons3d/cart.png" width={98} height={98} alt="" className="float absolute top-16 left-6 -rotate-12 drop-shadow-xl" />
            <Image src="/icons3d/receipt.png" width={98} height={98} alt="" className="float float-delay absolute right-3 bottom-28 rotate-12 drop-shadow-xl" />
            <div className="absolute bottom-7 left-7 flex items-center gap-2 rounded-3xl bg-white p-2 pr-5 shadow-xl">
              <Image src="/pwa/download.svg" alt="EasyPOS download QR code" width={100} height={100} unoptimized />
              <p className="text-sm leading-loose"><b>ဖုန်းနဲ့ Scan ဖတ်ပါ</b><br />ဒီစာမျက်နှာကို ဖွင့်ဖို့</p>
            </div>
          </div>
        </div>
        <section className="mt-10 rounded-[32px] bg-[#28101d] p-6 text-white sm:p-9 lg:mt-16">
          <h2 className="flex items-center gap-3 text-base leading-loose sm:text-xl"><Image alt="" src="/icons3d/printer.png" width={42} height={42} /><span>Android နဲ့ <span className="whitespace-nowrap">ဘောင်ချာထုတ်မယ်</span></span></h2>
          <ol className="mt-6 grid gap-6 text-sm leading-loose text-white/85 md:grid-cols-3">
            {[
              "ဒေါင်းလုဒ်လုပ်ထားတဲ့ APK ဖိုင်ကို ဖွင့်ပြီး Install သို့မဟုတ် Update နှိပ်ပါ။",
              "Bluetooth Settings မှာ ESC/POS (Classic SPP) printer ကို Pair လုပ်ပါ။ EasyPOS ရဲ့ Printer ထဲမှာ စက်ကို ရွေးပါ။",
              "Printing Settings မှာ EasyPOS Bluetooth ကို ဖွင့်ပါ။ Test Print နှိပ်ပြီး 58mm / 80mm အရွယ်ရွေးကာ စမ်းပါ။",
            ].map((step, i) => <li key={step}><span className="mb-2 block font-bold text-pink-300">0{i+1}</span>{step}</li>)}
          </ol>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

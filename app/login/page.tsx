import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Login — EasyPOS",
};

function LogoMark({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`grid h-9 w-9 place-items-center rounded-xl ${
          light ? "bg-white text-pink-600" : "bg-gradient-to-br from-pink-500 to-pink-600 text-white"
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" />
        </svg>
      </span>
      <span className="text-[22px] font-bold tracking-tight">
        <span className={light ? "text-white" : "text-pink-500"}>easy</span>
        <span className={light ? "text-pink-100" : "text-pink-950"}>POS</span>
      </span>
    </span>
  );
}

const wallets: [string, string, string][] = [
  ["KBZPay", "kbzpay", "98,500"],
  ["WavePay", "wavepay", "64,200"],
  ["AYA Pay", "ayapay", "31,000"],
];

export default function LoginPage() {
  return (
    <main className="lp flex flex-1 flex-col bg-[#faf8f6] text-pink-950 lg:grid lg:grid-cols-[1fr_1.05fr]">
      {/* brand panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-pink-500 to-pink-700 p-10 text-white lg:flex xl:p-14">
        <div aria-hidden className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10" />
        <div aria-hidden className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-white/10" />

        <Link href="/" className="relative w-fit">
          <LogoMark light />
        </Link>

        <div className="relative">
          <h2 className="max-w-[18ch] text-[clamp(1.8rem,2.6vw,2.4rem)]">ပြန်လာတာ ကြိုဆိုပါတယ်</h2>
          <p className="mt-2 max-w-[34ch] text-[15.5px] text-pink-100">
            Login ဝင်တာနဲ့ ဒီနေ့ ဝင်ငွေ၊ အော်ဒါ၊ ကုန်ခါနီး stock ကို တန်းမြင်ရမယ်။
          </p>

          {/* today card */}
          <div className="mt-8 max-w-[380px] rounded-3xl bg-white p-6 text-pink-950 shadow-[0_40px_80px_-40px_rgba(28,4,16,.6)]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-ink-dim">ဒီနေ့ ဝင်ငွေ</span>
              <span className="num rounded-full bg-emerald-50 px-2 py-0.5 text-[12px] font-semibold text-emerald-700">+12%</span>
            </div>
            <p className="num mt-1 text-[30px] font-bold leading-tight">482,500</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-pink-100">
              <span className="block h-full w-[78%] rounded-full bg-gradient-to-r from-pink-500 to-pink-400" />
            </div>
            <p className="mt-1.5 text-[12px] text-ink-dim">
              ပန်းတိုင်ရဲ့ <span className="num">78%</span>
            </p>
            <ul className="mt-5 space-y-2.5 border-t border-black/[.06] pt-4">
              {wallets.map(([name, file, amt]) => (
                <li key={name} className="flex items-center gap-3 text-[14px]">
                  <Image src={`/payments/${file}.png`} alt="" width={28} height={28} className="h-7 w-7 rounded-lg" />
                  <span className="flex-1 font-medium">{name}</span>
                  <span className="num font-semibold">{amt}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="relative text-[13px] text-pink-100">© 2026 EasyPOS · ရန်ကုန်</p>
      </aside>

      {/* form */}
      <div className="flex flex-1 items-center justify-center px-5 py-12">
        <div className="w-full max-w-[400px]">
          <Link href="/" className="lg:hidden">
            <LogoMark />
          </Link>

          <h1 className="mt-10 text-[clamp(1.6rem,2.4vw,2rem)] lg:mt-0">ဆိုင်ထဲ ဝင်မယ်</h1>
          <p className="mt-1 text-[15px] text-ink-dim">စာရင်းသွင်းထားတဲ့ email နဲ့ ဝင်ပါ။</p>

          <LoginForm />

          <div className="mt-8 rounded-2xl bg-white p-4 text-center text-[14px] ring-1 ring-black/[.06]">
            အကောင့် မရှိသေးဘူးလား?{" "}
            <Link href="/login" className="font-semibold text-pink-600 hover:underline">
              ၅ ရက် အခမဲ့ စမ်းမယ်
            </Link>
          </div>

          <p className="mt-8 text-center text-[13px]">
            <Link href="/" className="text-ink-dim hover:text-pink-600">
              ← ပင်မစာမျက်နှာ
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

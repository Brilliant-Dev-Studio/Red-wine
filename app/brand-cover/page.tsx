
/*
 * TEMPORARY: Facebook cover artwork, rendered at 820×312 CSS px and captured
 * at 2× (1640×624) with headless Chrome. Delete after exporting.
 * Facebook crops the sides on phones (only the middle ~554px stays) and the
 * profile picture covers the bottom-left on desktop, so the words sit in the
 * centre-right and the devices fill the left.
 */

function Bag({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="cg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0336f" />
          <stop offset="1" stopColor="#c2164f" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#cg)" />
      <path d="M24.5 25v-3.5a7.5 7.5 0 0 1 15 0V25" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <rect x="15" y="24" width="34" height="27" rx="6" fill="#fff" />
      <path d="M25 35.5q7 7 14 0" fill="none" stroke="#e81f63" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export default function Cover() {
  return (
    <div className="lp relative h-[312px] w-[820px] overflow-hidden bg-[#faf8f6] text-[#141012]">
      <style>{`html,body{margin:0;width:820px;height:312px;overflow:hidden;background:#faf8f6}
nextjs-portal{display:none!important}
.lp *{animation:none!important;transition:none!important}`}</style>

      {/* soft colour washes */}
      <div aria-hidden className="absolute -left-24 -top-28 h-[360px] w-[520px] rounded-full bg-gradient-to-br from-pink-200/70 via-pink-100/50 to-transparent blur-3xl" />
      <div aria-hidden className="absolute -bottom-40 right-[-80px] h-[320px] w-[420px] rounded-full bg-gradient-to-tl from-pink-200/60 to-transparent blur-3xl" />
      <div aria-hidden className="dots absolute right-5 top-5 h-20 w-20 opacity-60" />
      <div aria-hidden className="dots absolute bottom-5 left-5 h-16 w-16 opacity-50" />

      {/* devices — bottom left (the phone layout puts the profile picture bottom-centre) */}
      {/* eslint-disable-next-line @next/next/no-img-element -- one-off export page */}
      <img src="/placeholder/hero-devices.png" alt="" className="absolute left-[18px] top-[96px] w-[268px] mix-blend-multiply" />

      {/* words — top centre, clear of the profile picture */}
      <div className="absolute inset-x-0 top-[18px] flex flex-col items-center text-center">
        <div className="flex items-center gap-2">
          <Bag size={30} />
          <span className="text-[24px] font-bold leading-none tracking-tight">
            <span className="text-pink-500">easy</span>
            <span className="text-pink-950">POS</span>
          </span>
        </div>
        <h1 className="mt-2.5 text-[25px] !leading-[1.5]">
          ကိုယ့်ဆိုင်ကို လွယ်လွယ်ကူကူ စီမံမယ့်
          <br />
          <span className="relative inline-block text-pink-500">
            All-in-One POS
            <svg viewBox="0 0 300 16" preserveAspectRatio="none" className="absolute -bottom-0.5 left-0 h-2 w-full text-pink-300" aria-hidden>
              <path d="M3 11c60-8 140-10 294-4" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            </svg>
          </span>
        </h1>
      </div>

      {/* cards — bottom right */}
      <div className="absolute left-[504px] top-[182px] flex items-center gap-2 rounded-2xl bg-white px-2.5 py-2 shadow-[0_14px_28px_-16px_rgba(28,4,16,.4)] ring-1 ring-black/5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-pink-50 text-pink-600">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
          </svg>
        </span>
        <span>
          <span className="block text-[10.5px] leading-[1.5] text-[#6b6265]">ဒီနေ့ အရောင်း</span>
          <span className="flex items-baseline gap-1.5">
            <span className="num text-[15px] font-bold leading-[1.3]">482,500</span>
            <span className="num text-[10px] font-semibold text-emerald-600">+12%</span>
          </span>
        </span>
      </div>
      <div className="absolute left-[156px] top-[140px] flex items-center gap-2 rounded-2xl bg-white px-2.5 py-2 shadow-[0_14px_28px_-16px_rgba(28,4,16,.4)] ring-1 ring-black/5">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-50 text-emerald-600">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
        <span>
          <span className="block text-[10.5px] leading-[1.5] text-[#6b6265]">ငွေလွှဲ အတည်ပြုပြီး</span>
          <span className="num block text-[15px] font-bold leading-[1.3]">
            19,500 <span className="text-[10px] font-medium text-[#6b6265]">ကျပ်</span>
          </span>
        </span>
      </div>
    </div>
  );
}

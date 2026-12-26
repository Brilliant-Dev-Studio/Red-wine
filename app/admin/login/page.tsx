import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminLoginForm } from "./admin-login-form";
import { BrandMark } from "@/app/_components/logo";

export const metadata: Metadata = {
  title: "Admin login — EasyPOS",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <main className="lp flex flex-1 flex-col bg-[#faf8f6] text-pink-950 lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* LEFT — admin brand panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#141012] p-10 text-white lg:flex xl:p-14">
        <div aria-hidden className="pointer-events-none absolute -left-32 -top-40 h-[560px] w-[560px] rounded-full bg-pink-600/35 blur-[120px]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 right-[-20%] h-[420px] w-[420px] rounded-full bg-pink-500/20 blur-[110px]" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[.06] [mask-image:radial-gradient(70%_70%_at_30%_40%,black,transparent)]"
          style={{ backgroundImage: "linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)", backgroundSize: "44px 44px" }}
        />

        <div className="relative flex items-center gap-2.5">
          <Mark />
          <span className="text-[22px] font-bold tracking-tight">
            <span className="text-pink-400">easy</span>POS
          </span>
          <span className="ml-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[12px] font-semibold text-pink-200 ring-1 ring-white/10">Admin</span>
        </div>

        <div className="relative">
          <h2 className="max-w-[20ch] text-[clamp(1.8rem,2.6vw,2.4rem)]">EasyPOS platform ကို <span className="whitespace-nowrap">တစ်နေရာတည်းက စီမံ</span></h2>
          <ul className="mt-6 space-y-3 text-[15px] text-white/75">
            {[
              "ဆိုင်အကောင့် ဖွင့်ပေးပြီး login ပို့ပေး",
              "Package နဲ့ demo ကာလ စီမံ",
              "ဆိုင်ကို ယာယီ ပိတ် / ပြန်ဖွင့်",
            ].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-pink-500/20 text-pink-300">
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
                {t}
              </li>
            ))}
          </ul>

          {/* illustrative preview of the shops list */}
          <div aria-hidden className="mt-9 max-w-[420px] rounded-3xl bg-white/[.06] p-5 ring-1 ring-white/10 backdrop-blur">
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-semibold">ဆိုင်အကောင့်များ</span>
              <span className="rounded-full bg-pink-500 px-2.5 py-0.5 text-[11.5px] font-semibold">+ ဆိုင်အသစ်</span>
            </div>
            <ul className="mt-4 space-y-2">
              {[
                ["မ", "Myat Mon Barber", "ဝန်ဆောင်မှု", "bg-emerald-400/15 text-emerald-300", "ဖွင့်ထား"],
                ["ရ", "ရွှေ ကုန်စုံ", "လက်လီဆိုင်", "bg-amber-400/15 text-amber-300", "Demo · ၃ ရက်"],
                ["ဖ", "Phone Zone", "လက်လီဆိုင် · ဆိုင်ခွဲ ၂", "bg-emerald-400/15 text-emerald-300", "ဖွင့်ထား"],
              ].map(([ini, name, sub, tone, st]) => (
                <li key={name} className="flex items-center gap-3 rounded-2xl bg-white/[.05] px-3 py-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-pink-500/20 text-[13px] font-bold text-pink-200">{ini}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold">{name}</span>
                    <span className="block text-[12px] text-white/50">{sub}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${tone}`}>{st}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="relative text-[13px] text-white/40">© 2026 EasyPOS · ရန်ကုန်</p>
      </aside>

      {/* RIGHT — form. Phones and tablets get a brand band on top with the
          form card lifted over it; desktop shows the form on its own beside
          the brand panel. */}
      <div className="flex flex-1 flex-col lg:items-center lg:justify-center lg:px-8 lg:py-12">
        <header className="relative overflow-hidden bg-[#141012] px-5 pb-24 pt-8 text-white sm:px-10 md:pb-36 md:pt-16 lg:hidden">
          <div aria-hidden className="pointer-events-none absolute -left-24 -top-32 h-[420px] w-[420px] rounded-full bg-pink-600/35 blur-[100px]" />
          <div aria-hidden className="pointer-events-none absolute -right-24 bottom-[-40%] h-[340px] w-[340px] rounded-full bg-pink-500/20 blur-[100px]" />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[.06] [mask-image:radial-gradient(70%_80%_at_30%_30%,black,transparent)]"
            style={{ backgroundImage: "linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)", backgroundSize: "40px 40px" }}
          />
          <div className="relative mx-auto max-w-[480px] sm:px-0">
            <div className="flex items-center gap-2.5">
              <Mark />
              <span className="text-[22px] font-bold tracking-tight">
                <span className="text-pink-400">easy</span>POS
              </span>
              <span className="ml-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[12px] font-semibold text-pink-200 ring-1 ring-white/10">Admin</span>
            </div>
            <h2 className="mt-7 text-[clamp(1.4rem,4vw,2.1rem)] md:mt-10">
              EasyPOS platform ကို <span className="whitespace-nowrap">တစ်နေရာတည်းက စီမံ</span>
            </h2>
            {/* tablet: the three admin jobs as chips */}
            <ul className="mt-5 hidden flex-wrap gap-2 md:flex">
              {["ဆိုင်အကောင့် ဖွင့်", "Package နဲ့ demo စီမံ", "ပိတ် / ပြန်ဖွင့်"].map((t) => (
                <li key={t} className="flex items-center gap-2 rounded-full bg-white/[.08] px-3.5 py-1.5 text-[13.5px] text-white/80 ring-1 ring-white/10">
                  <span className="grid h-4 w-4 place-items-center rounded-full bg-pink-500/30 text-pink-200">
                    <svg viewBox="0 0 24 24" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </header>

        <div className="relative z-10 mx-auto -mt-16 w-full max-w-[520px] px-5 pb-12 sm:px-5 md:-mt-24 lg:mt-0 lg:max-w-[400px] lg:px-0 lg:pb-0">
          <div className="rounded-[28px] bg-white p-6 shadow-[0_30px_70px_-35px_rgba(28,4,16,.45)] ring-1 ring-black/[.05] sm:p-9 lg:bg-transparent lg:p-0 lg:shadow-none lg:ring-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pink-50 px-3 py-1 text-[12.5px] font-semibold text-pink-600 lg:bg-white lg:ring-1 lg:ring-black/[.06]">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6zM9 12l2 2 4-4" />
              </svg>
              EasyPOS team သာ
            </span>
            <h1 className="mt-4 text-[clamp(1.5rem,2.4vw,2rem)]">ပြန်လာတာ ကြိုဆိုပါတယ်</h1>
            <p className="mt-1 text-[15px] text-ink-dim">Admin အကောင့်နဲ့ dashboard ကို ဝင်ပါ။</p>

            <Suspense fallback={<AdminLoginForm />}>
              <FormWithParams searchParams={searchParams} />
            </Suspense>
          </div>

          <p className="mt-6 text-center text-[13.5px] text-ink-dim lg:mt-8 lg:border-t lg:border-black/[.06] lg:pt-6">
            ဆိုင်အကောင့်နဲ့ ဝင်ချင်ရင်{" "}
            <a href="/login" className="font-semibold text-pink-600 hover:underline">
              ဒီမှာ ဝင်ပါ
            </a>
          </p>
        </div>
      </div>
    </main>
  );
}

function Mark() {
  return (
    <BrandMark size={40} className="shadow-[0_12px_30px_-10px_rgba(232,31,99,.7)]" />
  );
}

// searchParams is request data, so it is read behind <Suspense>.
async function FormWithParams({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  const { error } = await searchParams;
  return <AdminLoginForm forbidden={error === "forbidden"} />;
}

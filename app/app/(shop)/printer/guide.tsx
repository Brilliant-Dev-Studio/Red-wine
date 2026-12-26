"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Icon3D } from "@/app/_components/ui/icon-3d";

const setupUrl = "intent://setup#Intent;scheme=easyposprinter;package=com.brilliantdevstudio.easypos.pwa;end";
const statusText = {
  paired: "တွဲထားပြီး",
  off: "Bluetooth ပိတ်ထားပါတယ်",
  permission: "Bluetooth ခွင့်ပြုချက် လိုပါတယ်",
  unpaired: "စက်ကို ပြန်တွဲပေးပါ",
};

type Printer = { name: string; suffix: string; state: keyof typeof statusText };
type PrinterBridge = {
  postMessage(message: string): void;
  onmessage: ((event: MessageEvent<string>) => void) | null;
};

function useSelectedPrinter() {
  const [printer, setPrinter] = useState<Printer | null>(null);
  useEffect(() => {
    // Older Android releases expose only the print/export bridge.
    const bridge = (window as Window & { EasyPOSPrinter?: PrinterBridge }).EasyPOSPrinter;
    if (!bridge) return;
    bridge.onmessage = ({ data }) => {
      const value = JSON.parse(data) as Partial<Printer>;
      setPrinter(value.state && Object.hasOwn(statusText, value.state) && value.name && value.suffix
        ? { state: value.state, name: value.name, suffix: value.suffix }
        : null);
    };
    const refresh = () => bridge.postMessage("status");
    refresh();
    window.addEventListener("easypos-printer-refresh", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("easypos-printer-refresh", refresh);
      window.removeEventListener("focus", refresh);
      bridge.onmessage = null;
    };
  }, []);
  return printer;
}

function SelectedPrinter({ printer }: { printer: Printer }) {
  const paired = printer.state === "paired";
  return (
    <section aria-label="ရွေးထားတဲ့ ဘောင်ချာစက်" className="mt-5 overflow-hidden rounded-3xl bg-gradient-to-br from-[#421029] via-[#741139] to-[#b4154f] p-4 text-left text-white shadow-md sm:p-5">
      <div className="flex items-center gap-3">
        <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[#fff5fa] shadow-sm">
          <Icon3D name="printer" size={48} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium leading-6 text-white/85">ရွေးထားတဲ့ ဘောင်ချာစက်</p>
          <h2 dir="auto" className="text-lg font-bold leading-relaxed [overflow-wrap:anywhere]">{printer.name}</h2>
          <p className="text-xs leading-6 text-white/85">Bluetooth · ••:{printer.suffix}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/20 pt-3">
        <span role="status" className="inline-flex items-center gap-2 text-sm font-medium leading-loose">
          <span className={`size-2 shrink-0 rounded-full ring-4 ring-white/10 ${paired ? "bg-emerald-300" : "bg-amber-300"}`} />
          {statusText[printer.state]}
        </span>
        <a href={setupUrl} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#fff5fa] px-4 py-2 text-sm font-semibold leading-loose text-[#85103d]">
          {paired ? "စက်ပြောင်းမယ်" : "ပြန်ချိတ်မယ်"}
          <span aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  );
}

type TestPaper = "58" | "80" | "a4";

const PAPERS: { id: TestPaper; label: string }[] = [
  { id: "80", label: "80mm" },
  { id: "58", label: "58mm" },
  { id: "a4", label: "A4" },
];

/** Plain-language problems a shop owner actually sees, each with one fix. */
const FIXES: { q: string; a: ReactNode }[] = [
  {
    q: "ဘာမှ မထွက်ဘူး",
    a: "Printer မီးပွင့်လား၊ စက္ကူ ရှိလား၊ ကြိုး ချိတ်ထားလား စစ်ပါ။ ပြီးရင် Printer ကို ပိတ်ပြီး ပြန်ဖွင့်ပါ။",
  },
  {
    q: "Print ပုံးထဲမှာ ကိုယ့် printer မပါဘူး",
    a: "Printer ကို ကွန်ပျူတာမှာ မထည့်ရသေးဘူး။ Printer ဘူးထဲက CD (ဒါမှမဟုတ် ဝယ်ခဲ့တဲ့ဆိုင်) နဲ့ ထည့်ခိုင်းပါ။",
  },
  {
    q: "မြန်မာစာ ကျိုးနေတယ် / လေးထောင့်ကွက်တွေ ထွက်တယ်",
    a: "Print ပုံးမှာ “Generic / Text Only” ကို ရွေးမိနေတာ။ Printer နာမည်အစစ် (ဥပမာ POS-80) ကို ရွေးပါ။",
  },
  {
    q: "စာ သေးလွန်းတယ် / ဘေးမှာ ပြတ်နေတယ်",
    a: "Print ပုံးမှာ “More settings” နှိပ် → Paper size ကို printer အရွယ် (80mm / 58mm) ရွေး → Margins ကို None ထားပါ။",
  },
  {
    q: "အပေါ်အောက်မှာ ရက်စွဲ၊ link တွေ ပါလာတယ်",
    a: "Print ပုံးမှာ “More settings” နှိပ် → “Headers and footers” ကို အမှန်ခြစ် ဖြုတ်ပါ။",
  },
  {
    q: "စာရွက် အလွတ် အရှည်ကြီး ထွက်တယ်",
    a: "Print ပုံးမှာ Paper size ကို အတိုဆုံး အရွယ် ရွေးပါ။",
  },
  {
    q: "စာ မှိန်နေတယ်",
    a: "စက္ကူ ပြောင်းပြန် ထည့်မိတာ ဖြစ်နိုင်တယ်။ လက်သည်းနဲ့ ခြစ်ကြည့်ပါ — မည်းသွားတဲ့ ဖက်က အပေါ်ကို ထားပါ။",
  },
];

/**
 * Printer page: one big Test Print button. It either works, or the owner
 * picks what went wrong in their own words and gets one fix.
 */
export function PrinterGuide({ paper: shopPaper }: { paper: TestPaper }) {
  const printer = useSelectedPrinter();
  const android = useSyncExternalStore(
    () => () => {},
    () => /Android/i.test(navigator.userAgent),
    () => false,
  );
  const [paper, setPaper] = useState<TestPaper>(shopPaper);
  const [result, setResult] = useState<"ok" | "bad" | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div className="mx-auto max-w-xl space-y-4 pb-8">
      <section className="rounded-3xl bg-white p-5 text-center ring-1 ring-black/[.06] sm:p-7">
        {!printer && <Icon3D name="printer" size={64} className="mx-auto" />}
        <h1 className="mt-2 text-[clamp(1.3rem,2.4vw,1.6rem)] leading-normal">Printer စမ်းမယ်</h1>
        <p className="mt-0.5 text-[14px] leading-[1.6] text-ink-dim">ခလုတ် နှိပ်ပြီး စာရွက် ထွက်လား ကြည့်ပါ</p>

        {printer ? <SelectedPrinter printer={printer} /> : android && (
          <section className="mt-5 rounded-2xl bg-pink-50 p-4 text-left text-sm leading-loose text-pink-950">
            <h2 className="text-base font-semibold leading-loose">Bluetooth ဘောင်ချာစက် ချိတ်မယ်</h2>
            <ol className="mt-2 space-y-2">
              {[
                "စက်ကို မီးဖွင့်ပြီး စက္ကူထည့်ပါ။",
                "အောက်က ခလုတ်ကို နှိပ်ပြီး ဖုန်းနဲ့ ချိတ်ထားတဲ့ စက်ကို ရွေးပါ။",
                "EasyPOS Bluetooth ကို ဖွင့်ပြီး ဒီနေရာကို ပြန်လာပါ။",
              ].map((step, index) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white font-semibold text-pink-800">{index + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <a
              className="btn-primary mt-4 flex min-h-12 items-center justify-center rounded-xl px-3 py-2 text-center"
              href={setupUrl}
            >
              Bluetooth စက် ရွေးမယ်
            </a>
            <p className="mt-3">စမ်းထုတ်တဲ့အခါ ဒီမှာနဲ့ Print စာမျက်နှာမှာ စက္ကူအရွယ် 58mm သို့မဟုတ် 80mm တူအောင် ရွေးပါ။</p>
          </section>
        )}

        <div role="radiogroup" aria-label="စက္ကူ အရွယ်" className="mx-auto mt-5 grid max-w-xs grid-cols-3 gap-1 rounded-2xl bg-[#f4f1f2] p-1">
          {PAPERS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={paper === p.id}
              onClick={() => setPaper(p.id)}
              className={`h-11 rounded-xl text-[14px] font-semibold ${paper === p.id ? "bg-white shadow-sm" : "text-ink-dim"}`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <a
          href={`/app/print/test?paper=${paper}&auto=1`}
          target="_blank"
          rel="noopener"
          onClick={() => setResult(null)}
          className="btn-primary mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-2xl px-5 text-[16px] font-semibold"
        >
          <PrintIcon />
          Test Print ထုတ်မယ်
        </a>

        <div className="mt-6 border-t border-black/[.06] pt-5">
          <p className="text-[14.5px] font-semibold">စာရွက် ကောင်းကောင်း ထွက်လား</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setResult("ok")}
              aria-pressed={result === "ok"}
              className={`h-12 rounded-2xl text-[15px] font-semibold ring-1 ${result === "ok" ? "bg-emerald-600 text-white ring-emerald-600" : "ring-black/10 hover:bg-[#f4f1f2]"}`}
            >
              ✓ ထွက်တယ်
            </button>
            <button
              type="button"
              onClick={() => setResult("bad")}
              aria-pressed={result === "bad"}
              aria-controls="fixes"
              className={`h-12 rounded-2xl text-[15px] font-semibold ring-1 ${result === "bad" ? "bg-[#141012] text-white ring-[#141012]" : "ring-black/10 hover:bg-[#f4f1f2]"}`}
            >
              မထွက်ဘူး
            </button>
          </div>
        </div>
      </section>

      {result === "ok" ? (
        <section role="status" className="flex items-center gap-3 rounded-3xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
          <Icon3D name="check" size={40} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold leading-[1.5]">အဆင်သင့်ပါပြီ</p>
            <p className="text-[13.5px] leading-[1.6] text-emerald-900/80">ငွေရှင်းပြီး Print နှိပ်ရင် ထွက်ပါမယ်။</p>
          </div>
          <Link href="/app/pos" className="btn-primary flex h-11 shrink-0 items-center rounded-full px-5 text-[14px] font-semibold">
            ရောင်းမယ်
          </Link>
        </section>
      ) : null}

      {result === "bad" ? (
        <section id="fixes" aria-labelledby="fix-h" className="rounded-3xl bg-white p-5 ring-1 ring-black/[.06]">
          <h2 id="fix-h" className="mb-3 text-[16px] leading-[1.5]">
            ဘာဖြစ်နေလဲ
          </h2>
          <ul className="space-y-2">
            {FIXES.map((f, i) => (
              <li key={f.q}>
                <button
                  type="button"
                  onClick={() => setOpen(open === i ? null : i)}
                  aria-expanded={open === i}
                  className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left text-[14.5px] font-semibold leading-[1.5] ring-1 ${open === i ? "bg-pink-50 ring-pink-300" : "ring-black/10 hover:bg-[#fcf8fa]"}`}
                >
                  <span className="min-w-0 flex-1">{f.q}</span>
                  <Chevron up={open === i} />
                </button>
                {open === i ? <p className="px-4 pb-1 pt-2.5 text-[14.5px] leading-[1.75]">{f.a}</p> : null}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[13.5px] leading-[1.6] text-ink-dim">ပြင်ပြီးရင် အပေါ်က Test Print ကို ပြန်နှိပ်ကြည့်ပါ။</p>
        </section>
      ) : null}

      <QuickPrint />
    </div>
  );
}

/** Optional: skip the print box (Chrome kiosk printing). Tucked away; most shops never need it. */
function QuickPrint() {
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const cmd = `"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --kiosk-printing --app=${origin || "https://…"}/app/pos`;
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };
  return (
    <details className="group rounded-3xl bg-white px-5 ring-1 ring-black/[.06]">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 text-[14.5px] font-semibold leading-[1.5] [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">Print ပုံး မပေါ်ဘဲ တန်းထွက်ချင်ရင်</span>
        <Chevron />
      </summary>
      <div className="pb-5 text-[14px] leading-[1.7]">
        <p>Desktop ပေါ်မှာ shortcut အသစ် လုပ်ပြီး ဒီစာကို ထည့်ပါ။ နောက်ဆို အဲဒီ shortcut နဲ့ပဲ ဖွင့်ပါ။</p>
        <div className="mt-3 rounded-2xl bg-[#141012] p-3 text-white">
          <code className="block break-all font-mono text-[12.5px] leading-[1.6]">{cmd}</code>
          <button type="button" onClick={copy} disabled={!origin} className="mt-2 h-11 w-full rounded-xl bg-white/10 text-[14px] font-semibold hover:bg-white/20 disabled:opacity-50">
            {copied ? "✓ ကူးပြီး" : "Copy ကူးမယ်"}
          </button>
        </div>
      </div>
    </details>
  );
}

function Chevron({ up }: { up?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-4 w-4 shrink-0 text-ink-dim transition-transform motion-reduce:transition-none ${up ? "rotate-180" : "group-open:rotate-180"}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function PrintIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M7 8V3h10v5M7 17H5a2 2 0 01-2-2v-5a2 2 0 012-2h14a2 2 0 012 2v5a2 2 0 01-2 2h-2M7 14h10v7H7z" />
    </svg>
  );
}

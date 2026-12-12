import Image from "next/image";
import type { PaymentMethod } from "@/lib/db/schema";

/* Wallet marks are the providers' official app icons (public/payments), shown
   only to say which payment was taken. Cash and bank are our own drawn tiles. */
export const METHODS: { id: PaymentMethod; label: string; logo?: string; icon?: string }[] = [
  { id: "cash", label: "ငွေသား", logo: "/payments/cash.svg" },
  { id: "kbzpay", label: "KBZPay", logo: "/payments/kbzpay.jpg" },
  { id: "wavepay", label: "WavePay", logo: "/payments/wavepay.jpg" },
  { id: "ayapay", label: "AYA Pay", logo: "/payments/ayapay.jpg" },
  { id: "bank", label: "ဘဏ်လွှဲ", logo: "/payments/bank.svg" },
];

export const methodLabel = (id: string) => METHODS.find((m) => m.id === id)?.label ?? id;

export function MethodMark({ id, size = 32 }: { id: PaymentMethod; size?: number }) {
  const m = METHODS.find((x) => x.id === id);
  if (!m) return null;
  const radius = Math.round(size * 0.28);
  return m.logo ? (
    <Image src={m.logo} alt="" width={size} height={size} unoptimized={m.logo.endsWith(".svg")} className="shrink-0 ring-1 ring-black/[.06]" style={{ width: size, height: size, borderRadius: radius }} />
  ) : (
    <span className="grid shrink-0 place-items-center bg-[#f4f1f2] text-ink-dim" style={{ width: size, height: size, borderRadius: radius }} aria-hidden>
      <svg viewBox="0 0 24 24" className="h-[60%] w-[60%]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={m.icon} />
      </svg>
    </span>
  );
}

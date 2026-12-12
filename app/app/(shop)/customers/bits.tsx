const TINTS = ["bg-brand-100 text-brand-800", "bg-sky-100 text-sky-800", "bg-amber-100 text-amber-900", "bg-violet-100 text-violet-800", "bg-emerald-100 text-emerald-800"];

/** Round initial badge, tinted from the name. Decorative — the name sits beside it. */
export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const tint = TINTS[Array.from(name).reduce((t, c) => t + c.charCodeAt(0), 0) % TINTS.length];
  // Keep a Myanmar consonant together with its marks (e.g. "မ" + "ြ").
  const first = name.trim().match(/^[က-အဣ-ဪဿ၌-၏][ါ-ှၖ-ၙ]*|^./u)?.[0] ?? "?";
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-bold leading-none ${tint}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}>
      {first.toUpperCase()}
    </span>
  );
}

/** "ဒီနေ့" / "မနေ့က" / "ပြီးခဲ့ 5 ရက်" / "2 လ အရင်". */
export function ago(days: number | null) {
  if (days === null) return "မဝယ်ရသေး";
  if (days <= 0) return "ဒီနေ့";
  if (days === 1) return "မနေ့က";
  if (days < 30) return `${days} ရက် အရင်`;
  if (days < 365) return `${Math.floor(days / 30)} လ အရင်`;
  return `${Math.floor(days / 365)} နှစ် အရင်`;
}

export function Svg({ d, className = "h-[18px] w-[18px]" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export const PHONE_ICON = "M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2";
export const EDIT_ICON = "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4";
export const TRASH_ICON = "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3";

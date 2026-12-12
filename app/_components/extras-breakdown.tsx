import { Icon3D } from "@/app/_components/ui/icon-3d";
import type { ExtraByLabel } from "@/lib/extras-data";
import type { Money } from "@/lib/currency";

/** Extra charges by name: word labels → horizontal bars with the amount and how many bills. */
export function ExtrasBreakdown({ rows, limit, m }: { rows: ExtraByLabel[]; limit?: number; m: Money }) {
  if (!rows.length)
    return (
      <div className="grid place-items-center gap-2 py-8 text-center">
        <Icon3D name="receipt" size={56} />
        <p className="text-[14px] leading-[1.6] text-ink-dim">ဒီကာလ အပိုကုန်ကျစရိတ် မရှိသေးပါ</p>
      </div>
    );
  const shown = limit && rows.length > limit ? [...rows.slice(0, limit - 1), { label: "အခြား", amount: rows.slice(limit - 1).reduce((s, r) => s + r.amount, 0), n: rows.slice(limit - 1).reduce((s, r) => s + r.n, 0) }] : rows;
  const max = Math.max(1, ...shown.map((r) => r.amount));
  return (
    <ul className="space-y-3" aria-label={shown.map((r) => `${r.label} ${m.amt(r.amount)}`).join("၊ ")}>
      {shown.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-[14px] font-semibold leading-[1.6]">{r.label}</span>
            <span className="num shrink-0 text-[14px] font-bold">{m.fmt(r.amount)}</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#f4f1f2]">
              <span className="block h-full rounded-full bg-pink-500" style={{ width: `${Math.max(3, (r.amount / max) * 100)}%` }} />
            </span>
            <span className="num shrink-0 whitespace-nowrap text-[12px] text-ink-dim">{r.n} ဘေလ်</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

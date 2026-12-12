import { planName } from "./pricing";
import { invoiceNo } from "./invoice-format";
import { isPanelRole, panelRoleLabel } from "./admin-roles";

/* How an audit entry reads: one short detail line and a dot colour.
   Shared by the shop history and the platform activity log. */

type Entry = { action: string; detail: Record<string, string | number | null> | null };

const fmtDay = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Yangon", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

const SETTINGS_PART: Record<string, string> = {
  info: "ဆိုင်အချက်အလက်",
  receipt: "ပြေစာ",
  payments: "ငွေပေးချေမှု",
  currency: "ငွေကြေး",
  fx: "ပေါက်ဈေး",
  extras: "အပိုကုန်ကျစရိတ်",
};

export function describeAudit(h: Entry): string {
  const d = h.detail ?? {};
  // Older entries name the retired plans; new ones say "package".
  const plan = (p: unknown) => planName(String(p));
  switch (h.action) {
    case "shop.plan_changed":
      return `${plan(d.from)} → ${plan(d.to)}`;
    case "shop.demo_extended":
      return `+${d.days} ရက် (${d.until ? fmtDay(String(d.until)) : ""} အထိ)`;
    case "shop.created":
      return [d.plan ? plan(d.plan) : null, d.status === "demo" ? "Demo" : d.plan ? null : "တန်းဖွင့်", d.branchOf ? `${d.branchOf} ရဲ့ ဆိုင်ခွဲ` : null].filter(Boolean).join(" · ");
    case "shop.branch_added":
      return `${d.name ?? ""}${d.copied ? ` · ပစ္စည်း ${d.copied} မျိုး copy` : ""}`;
    case "shop.updated":
      return d.fields ? String(d.fields) : "";
    case "billing.paid":
    case "billing.voided": {
      const amt = typeof d.amount === "number" ? `${new Intl.NumberFormat("en-US").format(d.amount)} ကျပ်` : "";
      const until = d.until ? ` · ${fmtDay(String(d.until))} အထိ` : "";
      return `${d.months ?? ""} လ · ${amt}${until}`;
    }
    case "announcement.posted":
    case "announcement.ended":
      return d.title ? `“${d.title}”${d.audience && d.audience !== "all" ? ` · ${plan(d.audience)}` : ""}` : "";
    case "pricing.updated":
      return d.changes
        ? String(d.changes)
            .split(", ")
            .map((c) => {
              const [p, v] = c.split(" ");
              const [a, b] = (v ?? "").split("→").map((x) => new Intl.NumberFormat("en-US").format(Number(x)));
              // New entries name a period ("6m"); older ones a plan.
              const what = /^\d+m$/.test(p) ? (p === "12m" ? "၁ နှစ်" : `${p.slice(0, -1)} လ`) : plan(p);
              return `${what} ${a} → ${b}`;
            })
            .join(" · ")
        : "";
    case "admin.created":
      return `${d.admin ?? ""}${d.role === "billing" ? ` · ${panelRoleLabel.billing}` : ""}`;
    case "admin.role_changed": {
      const r = (x: unknown) => (isPanelRole(x) ? panelRoleLabel[x] : String(x));
      return `${d.admin ?? ""} · ${r(d.from)} → ${r(d.to)}`;
    }
    case "invoice.issued":
    case "invoice.voided":
      return `${typeof d.number === "number" ? invoiceNo(d.number) : ""}${typeof d.amount === "number" ? ` · ${new Intl.NumberFormat("en-US").format(d.amount)} ကျပ်` : ""}`;
    case "shop.deleted":
      return d.name ? String(d.name) : "";
    case "shop.settings_updated": {
      const part = d.part ? (SETTINGS_PART[String(d.part)] ?? String(d.part)) : "";
      return d.part === "currency" && d.from && d.to ? `${part} ${d.from} → ${d.to}` : part;
    }
    default:
      return d.admin ? String(d.admin) : d.staff ? String(d.staff) : "";
  }
}

export function auditTone(action: string) {
  if (action === "shop.suspended" || action === "shop.deleted" || action === "staff.disabled" || action === "admin.blocked" || action === "billing.voided") return "bg-red-500 ring-red-200";
  if (action.includes("password") || action.includes("pin") || action.includes("revoked") || action.startsWith("shop.impersonat")) return "bg-amber-500 ring-amber-200";
  if (action === "shop.activated" || action === "shop.created" || action === "shop.branch_added" || action === "staff.enabled" || action === "admin.created" || action === "admin.unblocked" || action === "billing.paid") return "bg-emerald-500 ring-emerald-200";
  return "bg-pink-400 ring-pink-200";
}

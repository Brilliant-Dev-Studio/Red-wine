import "server-only";
import { operationReport, periodTotals, emptyTotals, afterReturns, netFlow, invoiceNo, type ReportAccess } from "./operations-report";
import { previousRange } from "./date-range";
import ExcelJS from "exceljs";
import { methodLabel } from "@/app/_components/payment-method";
import type { Money } from "./currency";
import type { Reports, ShopTotals } from "./reports-data";

/*
 * The reports page as one Excel workbook: a summary sheet, then one sheet per
 * table (days, items, categories, money in, customers). Money is written in
 * whole currency units as real numbers so Excel can sum and chart them; totals
 * are formulas. Cost and profit columns only exist when the reader may see them.
 */

export type XlsxMeta = {
  shopId: string;
  access: ReportAccess;
  shop: string;
  period: string;
  from: string;
  to: string;
  by: string;
  showCost: boolean;
  branches?: ShopTotals[];
};

const PINK = "FFFCE7F3";
const GREY = "FFF4F1F2";
const LINE = "FFD4D4D8";
const YANGON_MS = 6.5 * 3_600_000;

type Col = { head: string; width: number; kind?: "money" | "int" | "pct" | "date" | "datetime" | "text" };
type Cell = string | number | Date | null;

export async function reportsWorkbook(data: Reports, m: Money, meta: XlsxMeta) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "EasyPOS";
  wb.created = new Date();
  const moneyFmt = m.dec === 2 ? "#,##0.00" : "#,##0";
  const w = (minor: number) => minor / m.scale;
  const day = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
  const at = (iso: string) => new Date(new Date(iso).getTime() + YANGON_MS); // Yangon wall time, written as-is
  const pct = (a: number, b: number) => (b ? a / b : 0);
  const c = meta.showCost;
  const range = { from: meta.from, to: meta.to, preset: "custom" as const };
  const [ops, prior, branchTotals] = await Promise.all([
    operationReport(meta.shopId, range, meta.access),
    periodTotals([meta.shopId], previousRange(range)),
    periodTotals(meta.branches?.map((b) => b.id) ?? [], range),
  ]);
  const a = ops.total,
    b = prior.get(meta.shopId) ?? emptyTotals();
  const amount = (head: string): Col => ({ head, width: 21, kind: "money" });
  const text = (head: string, width = 26): Col => ({ head, width, kind: "text" });
  const time = (head: string): Col => ({ head, width: 22, kind: "datetime" });
  const date = (d: Date) => at(d.toISOString());
  const optional = (n: number | null) => (n === null ? null : w(n));

  /** One table sheet: title lines, bold tinted header, frozen + filterable, optional SUM row. */
  function table(name: string, cols: Col[], rows: Cell[][], sums: number[] = []) {
    const ws = wb.addWorksheet(name, {
      views: [{ state: "frozen", ySplit: 4 }],
      pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });
    ws.columns = cols.map((col) => ({ width: col.width }));
    title(ws, name, cols.length);

    const head = ws.getRow(4);
    cols.forEach((col, i) => {
      const cell = head.getCell(i + 1);
      cell.value = col.head;
      cell.font = { bold: true };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PINK } };
      cell.alignment = { vertical: "middle", horizontal: col.kind && col.kind !== "text" ? "right" : "left", wrapText: true };
      cell.border = { bottom: { style: "thin", color: { argb: LINE } } };
    });
    head.height = 44;

    rows.forEach((r, ri) => {
      const row = ws.getRow(5 + ri);
      row.height = 24;
      r.forEach((v, i) => {
        const cell = row.getCell(i + 1);
        cell.value = v;
        cell.numFmt = fmtOf(cols[i].kind);
      });
    });

    const last = 4 + rows.length;
    if (rows.length) ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: last, column: cols.length } };
    if (rows.length && sums.length) {
      const row = ws.getRow(last + 1);
      row.getCell(1).value = "စုစုပေါင်း";
      for (let i = 0; i < cols.length; i++) {
        const cell = row.getCell(i + 1);
        cell.font = { bold: true };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREY } };
        cell.border = { top: { style: "thin", color: { argb: "FF71717A" } } };
        if (!sums.includes(i)) continue;
        const col = letter(i + 1);
        const result = rows.reduce((t, r) => t + (typeof r[i] === "number" ? (r[i] as number) : 0), 0);
        cell.value = { formula: `SUM(${col}5:${col}${last})`, result };
        cell.numFmt = fmtOf(cols[i].kind);
      }
    }
    return ws;
  }

  function fmtOf(kind: Col["kind"]) {
    if (kind === "money") return moneyFmt;
    if (kind === "int") return "#,##0";
    if (kind === "pct") return "0%";
    if (kind === "date") return "yyyy-mm-dd";
    if (kind === "datetime") return "yyyy-mm-dd hh:mm";
    return "@";
  }

  function title(ws: ExcelJS.Worksheet, name: string, span: number) {
    ws.getCell("A1").value = `${meta.shop} — ${name}`;
    ws.getCell("A1").font = { bold: true, size: 14 };
    ws.getCell("A2").value = `${meta.from} – ${meta.to} (${meta.period}) · ငွေ: ${m.unit} · ထုတ်သူ ${meta.by}`;
    ws.getCell("A2").font = { color: { argb: "FF52525B" } };
    if (span > 1) {
      ws.mergeCells(1, 1, 1, span);
      ws.mergeCells(2, 1, 2, span);
    }
    ws.getRow(1).height = 24;
  }

  /* --- 1. summary --- */
  const s = data.summary;
  const p = data.previous;
  const sum = wb.addWorksheet("အကျဉ်းချုပ်", { pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  sum.columns = [{ width: 42 }, { width: 18 }, { width: 18 }, { width: 12 }];
  title(sum, "အကျဉ်းချုပ်", 4);
  const head = sum.getRow(4);
  ["", "ဒီကာလ", "အရင် ကာလ", "ပြောင်းလဲ"].forEach((v, i) => {
    const cell = head.getCell(i + 1);
    cell.value = v;
    cell.font = { bold: true };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PINK } };
    cell.alignment = { horizontal: i ? "right" : "left" };
  });
  type SumLine = [string, number, number, "money" | "int" | "pct", boolean?];
  const lines: SumLine[] = [
    ["အော်ဒါ", s.orders, p.orders, "int"],
    ["ပစ္စည်း တန်ဖိုး", w(s.gross), w(p.gross), "money"],
    ["လျှော့စျေး", w(s.discount), w(p.discount), "money"],
    ["အပို ကြေး (ပို့ခ စသည်)", w(s.extras), w(p.extras), "money"],
    ["မူရင်းရောင်းရငွေ", w(s.revenue), w(p.revenue), "money", true],
    ...(c
      ? ([
          ["ဝယ်ရင်း", w(s.cost), w(p.cost), "money"],
          ["အကြမ်းအမြတ်", w(s.profit), w(p.profit), "money", true],
          ["Margin", pct(s.profit, s.revenue), pct(p.profit, p.revenue), "pct"],
        ] satisfies SumLine[])
      : []),
    ["ပျမ်းမျှ အော်ဒါ တန်ဖိုး", s.orders ? w(s.revenue) / s.orders : 0, p.orders ? w(p.revenue) / p.orders : 0, "money"],
    ["ငွေ ရပြီး", w(s.revenue - s.due), w(p.revenue - p.due), "money"],
    ["အကြွေး ပေးထား", w(s.due), w(p.due), "money"],
    ["Tip (ဝန်ထမ်းအတွက်)", w(s.tip), w(p.tip), "money"],
  ];
  const compare = (name: string, current: number, previous: number, strong = false) => lines.push([name, w(current), w(previous), "money", strong]);
  compare("ပြန်အမ်းငွေ", a.refunds, b.refunds);
  compare("လဲလှယ် ထပ်ရငွေ", a.extra, b.extra);
  compare("အသားတင် ရောင်းရငွေ", afterReturns(s.revenue, a), afterReturns(p.revenue, b), true);
  if (c) {
    compare("ပြန်အပ် / လဲလှယ် အမြတ်ပြောင်းလဲမှု", a.profit + a.expenses, b.profit + b.expenses);
    compare("ဆိုင်အသုံးစရိတ်", a.expenses, b.expenses);
    compare("အသားတင်အမြတ်", s.profit + a.profit, p.profit + b.profit, true);
  }
  if (ops.owner) {
    compare("အဝယ်ဖိုး", a.purchases, b.purchases);
    compare("ဝယ်စဉ်ပေးငွေ", a.paid, b.paid);
    compare("ကုန်သည်ထံ ထပ်ဆပ်ငွေ", a.settlements, b.settlements);
  }
  lines.forEach(([k, a, b, kind, strong], i) => {
    const row = sum.getRow(5 + i);
    row.getCell(1).value = k;
    row.getCell(2).value = a;
    row.getCell(3).value = b;
    row.getCell(2).numFmt = row.getCell(3).numFmt = fmtOf(kind);
    if (kind !== "pct" && b) {
      row.getCell(4).value = (a - b) / Math.abs(b);
      row.getCell(4).numFmt = "+0%;-0%;0%";
    }
    if (strong) row.font = { bold: true };
  });

  /* --- 2. days (oldest first, like a ledger) --- */
  table(
    "နေ့စဉ်",
    [
      { head: "ရက်", width: 13, kind: "date" },
      { head: "အော်ဒါ", width: 10, kind: "int" },
      { head: "ရောင်းရငွေ", width: 15, kind: "money" },
      { head: "လျှော့စျေး", width: 13, kind: "money" },
      { head: "အပိုကုန်ကျစရိတ်", width: 13, kind: "money" },
      ...(c
        ? [
            { head: "ဝယ်ရင်း", width: 14, kind: "money" as const },
            { head: "အမြတ်", width: 14, kind: "money" as const },
          ]
        : []),
      amount("အကြွေး"),
      amount("ပြန်အမ်းငွေ"),
      amount("လဲလှယ် ထပ်ရငွေ"),
      amount("အသားတင် ရောင်းရငွေ"),
      ...(c ? [amount("ဆိုင်အသုံးစရိတ်"), amount("အသားတင်အမြတ်")] : []),
      ...(ops.owner ? [amount("အဝယ်ဖိုး"), amount("ဝယ်စဉ်ပေးငွေ"), amount("အကြွေးဆပ်ငွေ")] : []),
    ],
    data.days.map((d) => {
      const t = ops.days.get(d.day) ?? emptyTotals();
      return [
        day(d.day),
        d.orders,
        w(d.revenue),
        w(d.discount),
        w(d.extras),
        ...(c ? [w(d.cost), w(d.profit)] : []),
        w(d.due),
        w(t.refunds),
        w(t.extra),
        w(afterReturns(d.revenue, t)),
        ...(c ? [w(t.expenses), w(d.profit + t.profit)] : []),
        ...(ops.owner ? [w(t.purchases), w(t.paid), w(t.settlements)] : []),
      ];
    }),
    Array.from({ length: 8 + (c ? 4 : 0) + (ops.owner ? 3 : 0) }, (_, i) => i + 1)
  );

  /* --- 3. items --- */
  table(
    "ပစ္စည်း",
    [
      { head: "#", width: 6, kind: "int" },
      { head: "အမည်", width: 34, kind: "text" },
      { head: "အမျိုး", width: 14, kind: "text" },
      { head: "အမျိုးအစား", width: 20, kind: "text" },
      { head: "အရေအတွက်", width: 12, kind: "int" },
      { head: "ရောင်းရငွေ", width: 15, kind: "money" },
      ...(c
        ? [
            { head: "ဝယ်ရင်း", width: 14, kind: "money" as const },
            { head: "အမြတ်", width: 14, kind: "money" as const },
            { head: "Margin", width: 10, kind: "pct" as const },
          ]
        : []),
    ],
    data.items.map((it, i) => [
      i + 1,
      it.name,
      it.kind === "service" ? "ဝန်ဆောင်မှု" : it.kind === "product" ? "ပစ္စည်း" : "—",
      it.category,
      it.qty,
      w(it.revenue),
      ...(c ? [w(it.cost), w(it.profit), pct(it.profit, it.revenue)] : []),
    ]),
    c ? [4, 5, 6, 7] : [4, 5]
  );

  /* --- 4. categories --- */
  const catTotal = data.categories.reduce((t, x) => t + x.revenue, 0);
  table(
    "အမျိုးအစား",
    [
      { head: "အမျိုးအစား", width: 26, kind: "text" },
      { head: "ပစ္စည်း မျိုး", width: 13, kind: "int" },
      { head: "အရေအတွက်", width: 12, kind: "int" },
      { head: "ရောင်းရငွေ", width: 15, kind: "money" },
      { head: "ဝေစု", width: 10, kind: "pct" },
      ...(c ? [{ head: "အမြတ်", width: 14, kind: "money" as const }] : []),
    ],
    data.categories.map((x) => [x.name, x.items, x.qty, w(x.revenue), pct(x.revenue, catTotal), ...(c ? [w(x.profit)] : [])]),
    c ? [1, 2, 3, 5] : [1, 2, 3]
  );

  /* --- 5. money in --- */
  table(
    "ငွေဝင်",
    [
      { head: "ငွေပေးနည်း", width: 20, kind: "text" },
      { head: "ရောင်းရ", width: 15, kind: "money" },
      { head: "အကြွေး ပြန်ဆပ်", width: 16, kind: "money" },
      { head: "စုစုပေါင်း", width: 15, kind: "money" },
      { head: "အကြိမ်", width: 10, kind: "int" },
    ],
    data.payments.map((x) => [methodLabel(x.method), w(x.sale), w(x.repay), w(x.amount), x.n]),
    [1, 2, 3, 4]
  );

  const audit = [text("ငွေပေးနည်း"), text("မှတ်သူ"), text("မှတ်ချက်", 42)];
  if (ops.owner) {
    table(
      "ငွေအဝင်အထွက်",
      [
        text("နည်းလမ်း"),
        amount("မူရင်းငွေဝင်"),
        amount("ပြန်အမ်း"),
        amount("လဲလှယ် ထပ်ရ"),
        amount("ဝယ်စဉ်ပေး"),
        amount("ထပ်ဆပ်"),
        amount("ဆိုင်အသုံးစရိတ်"),
        amount("အသားတင်ငွေဝင်"),
      ],
      data.payments.map((p) => {
        const t = ops.methods.get(p.method) ?? emptyTotals();
        return [methodLabel(p.method), w(p.amount), w(t.refunds), w(t.extra), w(t.paid), w(t.settlements), w(t.expenses), w(netFlow(p.amount, t))];
      }),
      [1, 2, 3, 4, 5, 6, 7]
    );
    table(
      "ကုန်ပေးသွင်းသူများ",
      [
        text("အမည်"),
        text("ဖုန်း"),
        text("လိပ်စာ", 38),
        amount("အဖွင့်အကြွေး"),
        amount("အဝယ်ဖိုး"),
        amount("ဝယ်စဉ်ပေးငွေ"),
        amount("ထပ်ဆပ်ငွေ"),
        amount("ပိတ်လက်ကျန်"),
        { head: "အနီးဆုံး ပေးရန်ရက်", width: 20, kind: "date" },
        amount("ရက်ကျော်ငွေ"),
      ],
      ops.suppliers.map((v) => [
        v.name,
        v.phone,
        v.address,
        w(v.balance - v.purchased + v.paid + v.settled),
        w(v.purchased),
        w(v.paid),
        w(v.settled),
        w(v.balance),
        v.due ? day(v.due) : null,
        w(v.overdue),
      ]),
      [3, 4, 5, 6, 7, 9]
    );
    const history = [time("မှတ်တမ်းချိန်"), text("ကုန်ပေးသွင်းသူ"), text("ဘောင်ချာအမှတ်")];

    table(
      "အဝယ်နှင့် အကြွေးဆပ်",
      [
        ...history,
        text("အမျိုးအစား"),
        amount("အဝယ်ဖိုး"),
        amount("ဝယ်စဉ်ပေး"),
        amount("ထပ်ဆပ်ငွေ"),
        amount("ဘောင်ချာ ပိတ်လက်ကျန်"),
        { head: "ပေးရန်ရက်", width: 17, kind: "date" },
        ...audit,
      ],
      ops.purchases.map((e) => {
        const sale = e.kind === "purchase";
        return [
          date(e.createdAt),
          e.vendor,
          invoiceNo(e),
          sale ? "အဝယ်" : "အကြွေးဆပ်",
          sale ? w(e.amount) : null,
          sale ? w(e.paid) : null,
          sale ? null : w(e.paid),
          sale ? w(e.balance) : null,
          e.dueOn ? day(e.dueOn) : null,
          methodLabel(e.method),
          e.by,
          e.note,
        ];
      }),
      [4, 5, 6]
    );
    table(
      "အဝယ်ပစ္စည်း",
      [...history, text("ပစ္စည်း", 38), text("ယူနစ်", 14), { head: "အရေအတွက်", width: 16, kind: "int" }, amount("တစ်ခုဝယ်ဈေး"), amount("စုစုပေါင်း")],
      ops.purchases.flatMap((e) => e.lines.map((l) => [date(e.createdAt), e.vendor, invoiceNo(e), l.name, l.unit, l.qty, w(l.cost), w(l.qty * l.cost)])),
      [5, 7]
    );
    table(
      "ဆိုင်အသုံးစရိတ်",
      [time("ရက်စွဲ"), text("အမျိုးအစား"), amount("အသုံးစရိတ်"), ...audit],
      ops.expenses.map((e) => [date(e.createdAt), e.category, w(e.amount), methodLabel(e.method), e.by, e.note]),
      [2]
    );
  }
  if (ops.canRefund) {
    table(
      "ပြန်အပ် လဲလှယ်",
      [
        time("ရက်စွဲ"),
        text("ဘောင်ချာ"),
        text("ပြန်အပ်ပစ္စည်း", 36),
        text("လဲယူပစ္စည်း", 36),
        amount("ပြန်အမ်းငွေ"),
        amount("ထပ်ရငွေ"),
        ...(c ? [amount("အမြတ်ပြောင်းလဲမှု")] : []),
        ...audit,
      ],
      ops.returns.map((e) => {
        const items = e.lines.map((l) => l.name + " × " + l.qty + " " + l.unit + (l.restock === false ? " (Stock မထည့်)" : ""));
        const incoming = e.lines.filter(l => l.sourceLineId).length || 1;
        return [
          date(e.createdAt),
          e.reference,
          items.slice(0, incoming).join("၊ "),
          items.slice(incoming).join("၊ "),
          w(Math.max(0, e.amount)),
          w(Math.max(0, -e.amount)),
          ...(c ? [w(e.profitDelta)] : []),
          methodLabel(e.method),
          e.by,
          e.note,
        ];
      }),
      c ? [4, 5, 6] : [4, 5]
    );
  }
  table(
    "ငွေစာရင်း အဖွင့်အပိတ်",
    [
      time("ဖွင့်ချိန်"),
      text("ဖွင့်သူ"),
      time("ပိတ်ချိန်"),
      text("ပိတ်သူ"),
      amount("အဖွင့်ငွေ"),
      amount("ရောင်းရငွေ"),
      amount("အကြွေးရငွေ"),
      amount("ပြန်အပ် / လဲလှယ် ±"),
      amount("အဝယ် / ဆပ်ငွေ ±"),
      amount("အသုံးစရိတ် ±"),
      amount("ရှိရမည့်ငွေ"),
      amount("လက်တွေ့ရှိငွေ"),
      amount("ပို / လို"),
      text("မှတ်ချက်", 38),
    ],
    ops.shifts.map((s) => [
      date(s.opened),
      s.by,
      s.closed ? date(s.closed) : null,
      s.closer ?? "မပိတ်ရသေး",
      w(s.opening),
      ...(["sales", "repay", "refunds", "purchases", "expenses"] as const).map((k) => (s.totals ? w(s.totals[k]) : null)),
      optional(s.target),
      optional(s.counted),
      optional(s.difference),
      s.note,
    ]),
    [12]
  );

  /* --- 5b. cashiers --- */
  const methodHeads = (data.staff[0]?.methods ?? []).map((x) => ({ head: methodLabel(x.method), width: 13, kind: "money" as const }));
  const staffBase = c ? 5 : 4; // columns before the payment methods
  table(
    "ငွေကိုင်",
    [
      { head: "ငွေကိုင်", width: 22, kind: "text" },
      { head: "အော်ဒါ", width: 10, kind: "int" },
      { head: "ရောင်းရငွေ", width: 15, kind: "money" },
      ...(c ? [{ head: "အမြတ်", width: 14, kind: "money" as const }] : []),
      { head: "အကြွေး ပေး", width: 13, kind: "money" },
      ...methodHeads,
      { head: "အများဆုံး ရောင်းတာ", width: 44, kind: "text" },
    ],
    data.staff.map((x) => [
      x.name,
      x.orders,
      w(x.revenue),
      ...(c ? [w(x.profit)] : []),
      w(x.due),
      ...x.methods.map((y) => w(y.amount)),
      x.top.map((t) => `${t.name} ×${t.qty}`).join("၊ "),
    ]),
    Array.from({ length: staffBase - 1 + methodHeads.length }, (_, i) => i + 1)
  );

  /* --- 6. customers (walk-ins as the last line) --- */
  const cust = table(
    "ဖောက်သည်",
    [
      { head: "#", width: 6, kind: "int" },
      { head: "အမည်", width: 26, kind: "text" },
      { head: "ဖုန်း", width: 16, kind: "text" },
      { head: "အော်ဒါ", width: 10, kind: "int" },
      { head: "ဝယ်ငွေ", width: 15, kind: "money" },
      ...(c ? [{ head: "အမြတ်", width: 14, kind: "money" as const }] : []),
      { head: "အကြွေး", width: 13, kind: "money" },
      { head: "နောက်ဆုံး ဝယ်", width: 17, kind: "datetime" },
    ],
    data.customers.map((x, i) => [i + 1, x.name, x.phone ?? "", x.orders, w(x.amount), ...(c ? [w(x.profit)] : []), w(x.due), at(x.last)]),
    c ? [3, 4, 5, 6] : [3, 4, 5]
  );
  if (data.walkIn.orders) {
    const r = cust.getRow(cust.rowCount + 2);
    r.getCell(2).value = "အမည်မဲ့ ဖောက်သည် (walk-in)";
    r.getCell(4).value = data.walkIn.orders;
    r.getCell(5).value = w(data.walkIn.amount);
    r.getCell(4).numFmt = "#,##0";
    r.getCell(5).numFmt = moneyFmt;
    r.font = { italic: true, color: { argb: "FF52525B" } };
  }

  /* --- 7. owner with branches: every shop side by side --- */
  if (meta.branches?.length) {
    table(
      "ဆိုင်ခွဲ အားလုံး",
      [
        { head: "ဆိုင်", width: 30, kind: "text" },
        { head: "အမျိုး", width: 10, kind: "text" },
        { head: "အော်ဒါ", width: 10, kind: "int" },
        { head: "ရောင်းရငွေ", width: 15, kind: "money" },
        ...(c ? [{ head: "အမြတ်", width: 14, kind: "money" as const }] : []),
        { head: "လျှော့စျေး", width: 13, kind: "money" },
        { head: "ဒီကာလ အကြွေး ပေး", width: 16, kind: "money" },
        { head: "ကျန်အကြွေး (ယနေ့)", width: 17, kind: "money" },
        amount("အသားတင်ရောင်းရငွေ"),
        ...(c ? [amount("ဆိုင်အသုံးစရိတ်"), amount("အသားတင်အမြတ်")] : []),
        ...(meta.branches[0]?.methods ?? []).map((x) => ({ head: `ငွေဝင် ${methodLabel(x.method)}`, width: 15, kind: "money" as const })),
      ],
      meta.branches.map((b) => [
        b.name,
        b.main ? "ပင်မ" : "ဆိုင်ခွဲ",
        b.orders,
        w(b.revenue),
        ...(c ? [w(b.profit)] : []),
        w(b.discount),
        w(b.due),
        w(b.owing),
        w(afterReturns(b.revenue, branchTotals.get(b.id) ?? emptyTotals())),
        ...(c ? [w(branchTotals.get(b.id)?.expenses ?? 0), w(b.profit + (branchTotals.get(b.id)?.profit ?? 0))] : []),
        ...b.methods.map((x) => w(x.amount)),
      ]),
      Array.from({ length: (c ? 9 : 6) + (meta.branches[0]?.methods.length ?? 0) }, (_, i) => i + 2)
    );
  }

  return Buffer.from(await wb.xlsx.writeBuffer());
}

function letter(n: number) {
  let s = "";
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

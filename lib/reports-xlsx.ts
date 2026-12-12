import "server-only";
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

export type XlsxMeta = { shop: string; period: string; from: string; to: string; by: string; showCost: boolean; branches?: ShopTotals[] };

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

  /** One table sheet: title lines, bold tinted header, frozen + filterable, optional SUM row. */
  function table(name: string, cols: Col[], rows: Cell[][], sums: number[] = []) {
    const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 4 }], pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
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
    head.height = 24;

    rows.forEach((r, ri) => {
      const row = ws.getRow(5 + ri);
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
  sum.columns = [{ width: 34 }, { width: 18 }, { width: 18 }, { width: 12 }];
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
    ["ရောင်းရငွေ", w(s.revenue), w(p.revenue), "money", true],
    ...(c
      ? ([
          ["ဝယ်ရင်း", w(s.cost), w(p.cost), "money"],
          ["အမြတ်", w(s.profit), w(p.profit), "money", true],
          ["Margin", pct(s.profit, s.revenue), pct(p.profit, p.revenue), "pct"],
        ] satisfies SumLine[])
      : []),
    ["ပျမ်းမျှ အော်ဒါ တန်ဖိုး", s.orders ? w(s.revenue) / s.orders : 0, p.orders ? w(p.revenue) / p.orders : 0, "money"],
    ["ငွေ ရပြီး", w(s.revenue - s.due), w(p.revenue - p.due), "money"],
    ["အကြွေး ပေးထား", w(s.due), w(p.due), "money"],
    ["Tip (ဝန်ထမ်းအတွက်)", w(s.tip), w(p.tip), "money"],
  ];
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
      ...(c ? [{ head: "ဝယ်ရင်း", width: 14, kind: "money" as const }, { head: "အမြတ်", width: 14, kind: "money" as const }] : []),
      { head: "အကြွေး", width: 13, kind: "money" },
    ],
    data.days.map((d) => [day(d.day), d.orders, w(d.revenue), w(d.discount), w(d.extras), ...(c ? [w(d.cost), w(d.profit)] : []), w(d.due)]),
    c ? [1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 4, 5],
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
    c ? [4, 5, 6, 7] : [4, 5],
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
    c ? [1, 2, 3, 5] : [1, 2, 3],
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
    [1, 2, 3, 4],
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
    data.staff.map((x) => [x.name, x.orders, w(x.revenue), ...(c ? [w(x.profit)] : []), w(x.due), ...x.methods.map((y) => w(y.amount)), x.top.map((t) => `${t.name} ×${t.qty}`).join("၊ ")]),
    Array.from({ length: staffBase - 1 + methodHeads.length }, (_, i) => i + 1),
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
    c ? [3, 4, 5, 6] : [3, 4, 5],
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
        ...(meta.branches[0]?.methods ?? []).map((x) => ({ head: `ငွေဝင် ${methodLabel(x.method)}`, width: 15, kind: "money" as const })),
      ],
      meta.branches.map((b) => [b.name, b.main ? "ပင်မ" : "ဆိုင်ခွဲ", b.orders, w(b.revenue), ...(c ? [w(b.profit)] : []), w(b.discount), w(b.due), w(b.owing), ...b.methods.map((x) => w(x.amount))]),
      Array.from({ length: (c ? 6 : 5) + (meta.branches[0]?.methods.length ?? 0) }, (_, i) => i + 2),
    );
  }

  return Buffer.from(await wb.xlsx.writeBuffer());
}

function letter(n: number) {
  let s = "";
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

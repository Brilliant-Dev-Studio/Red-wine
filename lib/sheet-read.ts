import "server-only";
import ExcelJS from "exceljs";

/*
 * Reading an uploaded table (Excel .xlsx or .csv) into plain text cells, and
 * matching its header row to the fields an import wants. Used by the Excel
 * import on the products, services and customers pages.
 */

export const MAX_FILE_BYTES = 900 * 1024; // server actions accept ~1MB
export const MAX_ROWS = 2000;

export type Sheet = { head: string[]; rows: { line: number; cells: string[] }[] };
export type ReadResult = { ok: true; sheet: Sheet } | { ok: false; error: string };

/** The first sheet of an .xlsx, or a .csv, as text. Blank rows are dropped; `line` is the spreadsheet row number. */
export async function readSheet(file: unknown): Promise<ReadResult> {
  if (!(file instanceof File) || !file.size) return { ok: false, error: "ဖိုင် ရွေးပါ။" };
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: "ဖိုင် ကြီးလွန်းပါတယ် (900KB အောက်)။ နှစ်ဖိုင် ခွဲတင်ပါ။" };
  const name = file.name.toLowerCase();
  let grid: string[][];
  try {
    if (name.endsWith(".csv")) grid = parseCsv(await file.text());
    else if (name.endsWith(".xlsx")) grid = await parseXlsx(await file.arrayBuffer());
    else return { ok: false, error: "Excel (.xlsx) ဒါမှမဟုတ် .csv ဖိုင်ပဲ ရပါတယ်။ (.xls အဟောင်းဆိုရင် .xlsx နဲ့ Save as လုပ်ပါ)" };
  } catch {
    return { ok: false, error: "ဖိုင်ကို ဖတ်လို့ မရပါ။ Template နဲ့ ပြန်ဖြည့်ကြည့်ပါ။" };
  }
  const rows = grid.map((cells, i) => ({ line: i + 1, cells: cells.map((c) => c.trim()) })).filter((r) => r.cells.some(Boolean));
  if (!rows.length) return { ok: false, error: "ဖိုင်ထဲမှာ ဘာမှ မရှိပါ။" };
  const [head, ...body] = rows;
  if (body.length > MAX_ROWS) return { ok: false, error: `တစ်ခါမှာ ${MAX_ROWS} ကြောင်းအထိပဲ ရပါတယ် (${body.length} ကြောင်း ပါနေ)။` };
  return { ok: true, sheet: { head: head.cells, rows: body } };
}

async function parseXlsx(buf: ArrayBuffer): Promise<string[][]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const ws = wb.worksheets.find((w) => w.state === "visible") ?? wb.worksheets[0];
  if (!ws) return [];
  const out: string[][] = [];
  ws.eachRow({ includeEmpty: true }, (row, n) => {
    const cells: string[] = [];
    for (let c = 1; c <= Math.max(row.cellCount, ws.columnCount); c++) cells.push(cellText(row.getCell(c).value));
    out[n - 1] = cells;
  });
  return Array.from(out, (r) => r ?? []);
}

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") return v;
  if (typeof v === "boolean") return v ? "1" : "0";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("result" in v) return cellText(v.result as ExcelJS.CellValue);
    if ("text" in v) return String(v.text);
    if ("hyperlink" in v) return String(v.hyperlink);
  }
  return "";
}

/** RFC 4180-ish CSV (quotes, doubled quotes, commas and newlines inside quotes), BOM stripped. */
function parseCsv(text: string): string[][] {
  const s = text.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const norm = (s: string) => s.toLowerCase().replace(/[\s*:()_\-./]+/g, "");

/**
 * Which column holds each field. `aliases` lists accepted header names per
 * field (Myanmar and English, matched ignoring case, spaces and "*").
 */
export function mapColumns<F extends string>(head: string[], aliases: Record<F, string[]>): Partial<Record<F, number>> {
  const out: Partial<Record<F, number>> = {};
  const heads = head.map(norm);
  for (const field of Object.keys(aliases) as F[]) {
    const names = aliases[field].map(norm);
    const i = heads.findIndex((h) => h && names.includes(h));
    if (i >= 0) out[field] = i;
  }
  return out;
}

/** "12,500", "၁၂၅၀၀", "12500 ကျပ်" → 12500. Empty → null; not a number → NaN. */
export function readNumber(s: string | undefined): number | null {
  if (!s) return null;
  const t = s.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).replace(/[,\s]/g, "").replace(/[^\d.+-]+$/u, "");
  if (!t) return s.trim() ? NaN : null; // "abc" is a bad number, not a blank
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

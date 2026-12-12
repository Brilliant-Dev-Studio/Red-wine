import "server-only";
import ExcelJS from "exceljs";

/*
 * Blank Excel files to fill in for the imports: the first sheet is the table
 * (header row + example rows to overwrite), the second explains each column.
 * Header names are the ones lib/import-*.ts look for.
 */

export type TemplateKind = "product" | "service" | "customer";

type Col = { head: string; width: number; note: string; money?: boolean };

const COLS: Record<TemplateKind, Col[]> = {
  product: [
    { head: "နာမည် *", width: 30, note: "မဖြစ်မနေ။ ရှိပြီးသား နာမည်ဆိုရင် အဲ့ပစ္စည်းကို update လုပ်မယ်။" },
    { head: "အုပ်စု", width: 18, note: "မရှိသေးရင် အသစ် ဖွင့်ပေးမယ်။" },
    { head: "ယူနစ်", width: 10, note: "ခု၊ ဘူး၊ ပုလင်း … (မထည့်ရင် ခု)" },
    { head: "Barcode", width: 18, note: "ရှိပြီးသား barcode ဆိုရင် အဲ့ပစ္စည်းကို update လုပ်မယ် (နာမည် ပြောင်းလို့လည်း ရ)။" },
    { head: "Live code", width: 11, note: "Live ရောင်းရင် comment မှာ ရိုက်တဲ့ code (ဥပမာ A12)။" },
    { head: "လက်ကျန်", width: 10, note: "ဂဏန်း။ ရှိပြီးသား ပစ္စည်းဆိုရင် stock စာရင်းမှာ “ရေတွက်” အဖြစ် မှတ်မယ်။" },
    { head: "ဝယ်ဈေး", width: 12, note: "တစ်ခုချင်း ဝယ်ရင်း။", money: true },
    { head: "ရောင်းဈေး *", width: 12, note: "ပစ္စည်းအသစ်အတွက် မဖြစ်မနေ။", money: true },
    { head: "လက်ကားဈေး", width: 12, note: "ရှိမှ ထည့်။", money: true },
    { head: "သတိပေး လက်ကျန်", width: 15, note: "ဒီအရေအတွက် ရောက်ရင် “နည်းနေ” လို့ ပြမယ် (မထည့်ရင် 5)။" },
  ],
  service: [
    { head: "နာမည် *", width: 30, note: "မဖြစ်မနေ။ ရှိပြီးသား နာမည်ဆိုရင် update လုပ်မယ်။" },
    { head: "အုပ်စု", width: 18, note: "မရှိသေးရင် အသစ် ဖွင့်ပေးမယ်။" },
    { head: "ရောင်းဈေး *", width: 12, note: "ဝန်ဆောင်မှုအသစ်အတွက် မဖြစ်မနေ။", money: true },
    { head: "ဝယ်ရင်း", width: 12, note: "ပစ္စည်း ကုန်ကျစရိတ် (မရှိရင် ချန်ထား)။", money: true },
    { head: "ကြာချိန် (မိနစ်)", width: 16, note: "ဂဏန်း၊ မိနစ်။" },
    { head: "Commission %", width: 14, note: "ဝန်ထမ်း ကော်မရှင် ရာခိုင်နှုန်း (0–100)။" },
  ],
  customer: [
    { head: "နာမည် *", width: 26, note: "မဖြစ်မနေ။" },
    { head: "ဖုန်း", width: 16, note: "ရှိပြီးသား ဖုန်းနံပါတ်ဆိုရင် အဲ့ဖောက်သည်ကို update လုပ်မယ်။" },
    { head: "လိပ်စာ", width: 36, note: "ပို့ဆောင်ဖို့ လိပ်စာ။" },
    { head: "မှတ်ချက်", width: 26, note: "" },
  ],
};

const EXAMPLES: Record<TemplateKind, (string | number)[][]> = {
  product: [
    ["Coca-Cola 1.25L", "အချိုရည်", "ပုလင်း", "8850999220017", "", 48, 1400, 1800, 1650, 6],
    ["ခေါက်ဆွဲ", "စားသောက်ကုန်", "ထုပ်", "", "", 120, 500, 700, "", ""],
  ],
  service: [
    ["ဆံပင်ညှပ်", "ဆံပင်", 5000, 0, 30, 20],
    ["Facial", "အလှ", 15000, 2000, 60, 15],
  ],
  customer: [
    ["ဦးအောင်မြင့်", "09 7xx xxx xxx", "ရန်ကုန်၊ လှိုင်", "လက်ကား ဖောက်သည်"],
    ["မခိုင်ခိုင်", "", "", ""],
  ],
};

const TITLE: Record<TemplateKind, string> = { product: "ကုန်ပစ္စည်း", service: "ဝန်ဆောင်မှု", customer: "ဖောက်သည်" };

export async function importTemplate(kind: TemplateKind, unit: string) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "EasyPOS";
  const cols = COLS[kind];

  const ws = wb.addWorksheet(TITLE[kind], { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = cols.map((c) => ({ width: c.width }));
  const head = ws.getRow(1);
  cols.forEach((c, i) => {
    const cell = head.getCell(i + 1);
    cell.value = c.head;
    cell.font = { bold: true };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: c.head.includes("*") ? "FFFBCFE8" : "FFFCE7F3" } };
    cell.alignment = { vertical: "middle" };
    if (c.note) cell.note = c.note;
  });
  head.height = 22;
  EXAMPLES[kind].forEach((r, i) => {
    const row = ws.getRow(2 + i);
    r.forEach((v, j) => {
      const cell = row.getCell(j + 1);
      cell.value = v;
      cell.font = { color: { argb: "FF71717A" }, italic: true };
      // Barcodes and phone numbers stay text so Excel doesn't turn them into 8.85E+12.
      if (typeof v === "string" && /^[\d\s+]+$/.test(v)) cell.numFmt = "@";
    });
  });
  // Text format down the barcode / phone column so typed numbers keep their digits.
  const textCol = kind === "product" ? 4 : kind === "customer" ? 2 : 0;
  if (textCol) ws.getColumn(textCol).numFmt = "@";

  const help = wb.addWorksheet("ညွှန်ကြား");
  help.columns = [{ width: 22 }, { width: 80 }];
  const lines: [string, string][] = [
    [`${TITLE[kind]} Excel ထည့်နည်း`, ""],
    ["၁", `“${TITLE[kind]}” sheet မှာ တစ်ကြောင်း တစ်ခု ဖြည့်ပါ။ နမူနာ (မီးခိုးရောင်) ကြောင်းတွေကို ဖျက် ဒါမှမဟုတ် ပြန်ရေးပါ။`],
    ["၂", "ပထမ အကြောင်း (ခေါင်းစဉ်) ကို မပြောင်းပါနဲ့။ * ပါတဲ့ ကော်လံ မဖြစ်မနေ။"],
    ["၃", "EasyPOS မှာ “Excel ထည့်မယ်” → ဒီဖိုင်ကို ရွေး → စစ်ပြီး “ထည့်မယ်”။"],
    ["", ""],
    ["ကော်လံ", "ရှင်းလင်းချက်"],
    ...cols.map((c): [string, string] => [c.head, `${c.note}${c.money ? ` (${unit}၊ ဂဏန်းပဲ)` : ""}`]),
  ];
  lines.forEach(([a, b], i) => {
    const row = help.getRow(i + 1);
    row.getCell(1).value = a;
    row.getCell(2).value = b;
    row.getCell(2).alignment = { wrapText: true, vertical: "top" };
    if (i === 0) row.font = { bold: true, size: 14 };
    if (a === "ကော်လံ") row.font = { bold: true };
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}

export const templateName: Record<TemplateKind, string> = { product: "products", service: "services", customer: "customers" };

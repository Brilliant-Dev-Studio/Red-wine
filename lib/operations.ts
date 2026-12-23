import type { DrawerTotals } from "./db/operations-schema";

export const sections = {
  suppliers: "ကုန်ပေးသွင်းသူများ",
  purchases: "အဝယ်စာရင်း",
  returns: "ပြန်အပ် / လဲလှယ်",
  shifts: "ငွေစာရင်း အဖွင့်အပိတ်",
  expenses: "ဆိုင်အသုံးစရိတ်",
};
export type Section = keyof typeof sections;
export const categories = ["ဆိုင်ခန်းငှားခ", "လစာ", "မီး / ရေ", "သယ်ယူပို့ဆောင်ခ", "ကြော်ငြာ", "အထွေထွေ"];
export const expected = (opening: number, t: DrawerTotals) => opening + t.sales + t.repay + t.refunds + t.expenses + t.purchases;
export type Choice = {
  stock?: number;
  itemId: string;
  variantId: string | null;
  name: string;
  unit: string;
  price: number;
  barcode: string | null;
};
export type ReturnSelection = {lineId: string; qty: number; previous: number; restock: boolean};
export type Replacement = Pick<Choice,"itemId"|"variantId"|"price"> & {qty: number};
export type Operation =
  | { kind: "refund"; saleId: string; returns: ReturnSelection[]; replacements: Replacement[]; difference: number; version: string }
  | { kind: "supplier"; name: string; phone: string; address: string; supplierId?: string }
  | {
      kind: "purchase";
      supplierId: string;
      reference: string;
      dueOn: string;
      paid: number;
      lines: { itemId: string; variantId: string | null; qty: number; cost: number }[];
    }
  | { kind: "settlement"; invoiceId: string; amount: number }
  | { kind: "expense"; category: string; amount: number }
  | { kind: "refund"; saleId: string; lineId: string; qty: number; previous: number; exchange: Choice | null; difference: number }
  | { kind: "open"; opening: number }
  | { kind: "close"; shiftId: string; counted: number; expected: number };
export type RequestData = { id: string; shopId: string; note: string; method: string; op: Operation };
// Allocate the order discount across lines in stable order. Cumulative rounding
// makes a series of partial returns add up to exactly the original net price.
export function refundable(
  lines: { id: string; price: number; qty: number }[],
  discount: number,
  lineId: string,
  prior: number,
  count: number
) {
  const gross = lines.reduce((n, l) => n + l.price * l.qty, 0);
  if (!gross) return 0;
  const net = (n: number) => Number((BigInt(n) * BigInt(gross - discount) + BigInt(Math.floor(gross / 2))) / BigInt(gross));
  let offset = 0;
  for (const line of lines) {
    if (line.id === lineId) return net(offset + (prior + count) * line.price) - net(offset + prior * line.price);
    offset += line.price * line.qty;
  }
  throw Error("Unknown line");
}
export const methodLabels: Record<string, string> = {
  cash: "ငွေသား",
  kbzpay: "KBZPay",
  wavepay: "WavePay",
  ayapay: "AYA Pay",
  bank: "ဘဏ်",
};
export type Vendor = { id: string; name: string; phone: string; address: string };
export type Bill = {
  id: string;
  discount: number;
  lines: {
    id: string;
    qty: number;
    name: string;
    unitName: string | null;
    price: number;
    previous: number;
    itemId: string | null;
  }[];
};
export type FormSpec =
  | { kind: "supplier"; vendor?: Vendor }
  | { kind: "settlement"; invoiceId: string; left: number }
  | { kind: "purchase"; vendors: { id: string; name: string }[]; choices: Choice[]; selected: string }
  | { kind: "expense" | "open" }
  | { kind: "close"; shiftId: string; expected: number };

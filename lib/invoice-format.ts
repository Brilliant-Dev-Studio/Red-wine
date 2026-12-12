/* Client-safe invoice helpers. */
export const invoiceNo = (n: number) => `INV-${String(n).padStart(5, "0")}`;

export const invoiceStatusLabel = { unpaid: "မပေးရသေး", paid: "ငွေရပြီ", void: "ပယ်ဖျက်ပြီး" } as const;

/** Days a new invoice gives the shop to pay. */
export const INVOICE_DUE_DAYS = [3, 7, 14] as const;

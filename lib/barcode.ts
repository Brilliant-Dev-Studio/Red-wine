/*
 * Barcode encoders for printed price labels: EAN-13 when the code is 13
 * digits with a valid check digit, otherwise Code 128 (subset C for an even
 * run of digits, subset B for any printable ASCII). Pure functions, shared by
 * server and client. Output is a list of bar runs in module units, quiet
 * zones included, so the SVG can be drawn at any physical size.
 */

export type Barcode = { kind: "ean13" | "code128"; text: string; bars: { x: number; w: number }[]; width: number };

/* Code 128 symbol widths (bar, space, bar, space, bar, space), values 0–106. */
const C128 = (
  "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 " +
  "221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 " +
  "231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 " +
  "314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 " +
  "111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 " +
  "114131 311141 411131 211412 211214 211232 2331112"
).split(" ");
export const CODE128_PATTERNS = C128;

const START_B = 104;
const START_C = 105;
const STOP = 106;
const QUIET128 = 10;

/** Myanmar digits (၀–၉) → ASCII, trimmed. */
export const normalizeCode = (s: string) => s.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).trim();

/** Code 128 symbol values for `text` (start, data, checksum, stop), or null when a character can't be encoded. */
export function code128Values(text: string): number[] | null {
  if (!text || text.length > 48) return null;
  let vals: number[];
  if (/^\d+$/.test(text) && text.length % 2 === 0) {
    vals = [START_C];
    for (let i = 0; i < text.length; i += 2) vals.push(Number(text.slice(i, i + 2)));
  } else {
    vals = [START_B];
    for (const ch of text) {
      const c = ch.charCodeAt(0);
      if (ch.length !== 1 || c < 32 || c > 126) return null;
      vals.push(c - 32);
    }
  }
  const sum = vals.reduce((t, v, i) => t + v * (i === 0 ? 1 : i), 0);
  vals.push(sum % 103, STOP);
  return vals;
}

function code128(text: string): Barcode | null {
  const vals = code128Values(text);
  if (!vals) return null;
  const bars: Barcode["bars"] = [];
  let x = QUIET128;
  for (const v of vals) {
    const p = C128[v];
    for (let i = 0; i < p.length; i++) {
      const w = Number(p[i]);
      if (i % 2 === 0) bars.push({ x, w });
      x += w;
    }
  }
  return { kind: "code128", text, bars, width: x + QUIET128 };
}

/* EAN-13 */
const EAN_L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const EAN_R = EAN_L.map((p) => [...p].map((b) => (b === "1" ? "0" : "1")).join(""));
const EAN_G = EAN_R.map((p) => [...p].reverse().join(""));
const EAN_PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];

/** True for 13 digits whose last digit is the correct EAN check digit. */
export function isEan13(s: string) {
  if (!/^\d{13}$/.test(s)) return false;
  const d = [...s].map(Number);
  const sum = d.slice(0, 12).reduce((t, n, i) => t + n * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === d[12];
}

function ean13(text: string): Barcode {
  const d = [...text].map(Number);
  const par = EAN_PARITY[d[0]];
  let bits = "101";
  for (let i = 1; i <= 6; i++) bits += (par[i - 1] === "L" ? EAN_L : EAN_G)[d[i]];
  bits += "01010";
  for (let i = 7; i <= 12; i++) bits += EAN_R[d[i]];
  bits += "101";
  const left = 11;
  const bars: Barcode["bars"] = [];
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] !== "1") continue;
    const last = bars[bars.length - 1];
    if (last && last.x + last.w === left + i) last.w++;
    else bars.push({ x: left + i, w: 1 });
  }
  return { kind: "ean13", text, bars, width: left + bits.length + 7 };
}

/** The best barcode for a product code, or null when it can't be printed. */
export function encodeBarcode(raw: string | null | undefined): Barcode | null {
  const text = normalizeCode(raw ?? "");
  if (!text) return null;
  return isEan13(text) ? ean13(text) : code128(text);
}

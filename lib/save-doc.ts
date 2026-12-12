/*
 * Save a printable page (the element marked [data-shot] by <PaperFrame />)
 * as a PNG picture or a one-page PDF, in the browser. The PDF is built by
 * hand around a JPEG of the paper, so no PDF library is needed; it keeps
 * the paper's real size (1 CSS px = 0.75 pt), so it prints at 80mm / A4.
 */

async function capture(node: HTMLElement, scale: number) {
  const { domToCanvas } = await import("modern-screenshot");
  const root = document.documentElement;
  root.classList.add("shooting");
  try {
    await document.fonts.ready;
    const opts = { scale, backgroundColor: "#ffffff" };
    await domToCanvas(node, opts); // first pass warms fonts and images (Safari)
    return await domToCanvas(node, opts);
  } finally {
    root.classList.remove("shooting");
  }
}

/** Share on phones (Save to Photos / Viber), download elsewhere. */
async function deliver(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error("capture failed"))), type, q));

export function findPaper(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-shot]");
}

export async function savePng(node: HTMLElement, name: string) {
  const canvas = await capture(node, 3);
  await deliver(await toBlob(canvas, "image/png"), `${name}.png`);
}

export async function savePdf(node: HTMLElement, name: string) {
  const w = node.offsetWidth * 0.75;
  const h = node.offsetHeight * 0.75;
  const canvas = await capture(node, 2.5);
  const jpeg = new Uint8Array(await (await toBlob(canvas, "image/jpeg", 0.92)).arrayBuffer());
  await deliver(buildPdf(jpeg, canvas.width, canvas.height, w, h), `${name}.pdf`);
}

/** A one-page PDF showing one JPEG across the whole page (w × h points). */
function buildPdf(jpeg: Uint8Array, px: number, py: number, w: number, h: number): Blob {
  const enc = new TextEncoder();
  const W = w.toFixed(2);
  const H = h.toFixed(2);
  const content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let size = 0;
  const push = (b: Uint8Array | string) => {
    const bytes = typeof b === "string" ? enc.encode(b) : b;
    parts.push(bytes);
    size += bytes.length;
  };
  const obj = (n: number, body: string) => {
    offsets[n] = size;
    push(`${n} 0 obj\n${body}\nendobj\n`);
  };

  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4] = size;
  push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${px} /Height ${py} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
  push(jpeg);
  push("\nendstream\nendobj\n");
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);

  const xref = size;
  let table = "xref\n0 6\n0000000000 65535 f \n";
  for (let i = 1; i <= 5; i++) table += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  push(`${table}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}

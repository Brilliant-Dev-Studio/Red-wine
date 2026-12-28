"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { saveIdentityPhoto } from "./settings/actions";

// Keep the server action payload below the request limit, even for camera photos.
async function prepare(file: File) {
  if (file.size > 15 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error();
  const url = URL.createObjectURL(file);
  try {
    const source = new window.Image();
    source.src = url;
    await source.decode();
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1024 / Math.max(source.width, source.height));
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error();
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.84));
    if (!blob || blob.size > 800_000) throw new Error();
    return new File([blob], "photo", { type: blob.type });
  } finally {
    URL.revokeObjectURL(url);
  }
}

type Props = { initial?: string | null } & (
  | { kind: "products"; onChange: (value: File | null) => void; onBusy: (busy: boolean) => void; disabled: boolean }
  | { kind: "profiles" | "logos" }
);

export function PhotoPicker(props: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const src = preview === undefined ? props.initial : preview;
  const disabled = busy || (props.kind === "products" && props.disabled);
  const title = { products: "ကုန်ပစ္စည်းပုံ", logos: "ဆိုင် Logo", profiles: "ပရိုဖိုင်ပုံ" }[props.kind];
  async function change(file: File | null) {
    setBusy(true);
    setError("");
    if (props.kind === "products") props.onBusy(true);
    try {
      const photo = file && await prepare(file);
      if (props.kind === "products") {
        props.onChange(photo);
        setPreview(photo ? await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(photo);
        }) : null);
      } else {
        const result = await saveIdentityPhoto(props.kind, photo);
        if (!result.ok) return setError(result.error);
        setPreview(result.url);
      }
    } catch {
      setError("ပုံတင်မရပါ။ JPG၊ PNG သို့မဟုတ် WebP ပုံငယ်နဲ့ ပြန်စမ်းပါ။");
    } finally {
      setBusy(false);
      if (props.kind === "products") props.onBusy(false);
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-black/10 bg-white p-4" aria-busy={busy}>
      <div className={`grid size-16 shrink-0 place-items-center overflow-hidden bg-pink-50 text-pink-600 ${props.kind === "profiles" ? "rounded-full" : "rounded-xl"}`}>
        {src ? <Image unoptimized src={src} alt={title} width={64} height={64} className="size-full object-contain" /> :
          <svg aria-hidden className="size-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m4 18 5-5 3 3 4-5 5 6"/></svg>}
      </div>
      <div className="min-w-0 flex-1 basis-40">
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-ink-dim">JPG · PNG · WebP · 15 MB</p>
        <input hidden ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void change(file);
        }} />
        <div className="mt-2 flex flex-wrap gap-2 text-sm font-semibold">
          <button type="button" disabled={disabled} className="min-h-11 rounded-full bg-pink-50 px-4 text-pink-700" onClick={() => input.current?.click()}>{busy ? "လုပ်ဆောင်နေသည်…" : src ? "ပုံပြောင်းမယ်" : "ပုံရွေးမယ်"}</button>
          {src && <button type="button" disabled={disabled} className="min-h-11 px-2 text-ink-dim" onClick={() => void change(null)}>ဖယ်မယ်</button>}
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
    </div>
  );
}

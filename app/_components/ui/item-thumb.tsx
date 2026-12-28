import Image from "next/image";

const TINTS = ["bg-brand-50 text-brand-700", "bg-sky-50 text-sky-700", "bg-amber-50 text-amber-800", "bg-violet-50 text-violet-700", "bg-emerald-50 text-emerald-700"];
const tint = (s: string) => TINTS[Array.from(s).reduce((t, c) => t + c.charCodeAt(0), 0) % TINTS.length];

/** Emoji-style pictures sit inside the tile; real photos fill it. */
export const isPhoto = (src: string | null) => !!src && !src.startsWith("/products/demo/");

/**
 * A product's picture on a soft tinted tile, or its first letter when it has
 * none. Decorative: the item name next to it carries the meaning.
 */
export function ItemThumb({ src, name, size = 40, className = "" }: { src: string | null; name: string; size?: number; className?: string }) {
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-xl font-bold ${tint(name)} ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
      aria-hidden
    >
      {src ? (
        isPhoto(src) ? (
          <Image unoptimized={src.startsWith("/api/media/")} src={src} alt="" width={size * 2} height={size * 2} className="h-full w-full object-cover" draggable={false} />
        ) : (
          <Image src={src} alt="" width={size} height={size} className="h-[82%] w-[82%] object-contain" draggable={false} />
        )
      ) : (
        Array.from(name)[0]?.toUpperCase()
      )}
    </span>
  );
}

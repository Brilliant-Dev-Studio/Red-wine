import Image from "next/image";

/* Wordmark only — no symbol. The brand is carried by the colour split. */
export function Wordmark({
  size = 22,
  invert = false,
}: {
  size?: number;
  invert?: boolean;
}) {
  return (
    <span
      className="inline-block leading-none"
      style={{ fontSize: size, letterSpacing: "-0.03em" }}
    >
      <span
        style={{
          fontVariationSettings: '"wdth" 112, "wght" 700',
          color: invert ? "#fff" : "var(--action)",
        }}
      >
        easy
      </span>
      <span
        style={{
          fontVariationSettings: '"wdth" 112, "wght" 700',
          color: invert ? "var(--brand-300)" : "var(--brand-950)",
        }}
      >
        POS
      </span>
    </span>
  );
}

/** Decorative monogram paired with a wordmark or an accessible name. */
export function BrandMark({ size = 36, className = "" }: { size?: number; className?: string }) {
  return (
    <Image
      src="/icon.svg"
      alt=""
      width={size}
      height={size}
      unoptimized
      className={`shrink-0 rounded-[25%] ${className}`}
    />
  );
}

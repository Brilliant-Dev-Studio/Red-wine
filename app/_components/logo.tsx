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

/*
 * The easyPOS mark: a shopping bag with a smile on a pink tile.
 * tone="brand" — pink tile, white bag (default, on light or dark backgrounds).
 * tone="white" — white tile, pink bag (on pink backgrounds such as the shop sidebar).
 * Decorative: put the brand name in text or aria-label next to it.
 */
export function BagMark({ size = 36, tone = "brand", className = "" }: { size?: number; tone?: "brand" | "white"; className?: string }) {
  const white = tone === "white";
  const bag = white ? "#e81f63" : "#fff";
  const smile = white ? "#fff" : "#e81f63";
  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 place-items-center ${white ? "bg-white" : "bg-gradient-to-br from-[#f0336f] to-[#c2164f]"} ${className}`}
      style={{ width: size, height: size, borderRadius: size / 4 }}
    >
      <svg viewBox="0 0 64 64" width={size} height={size}>
        <path d="M24.5 25v-3.5a7.5 7.5 0 0 1 15 0V25" fill="none" stroke={bag} strokeWidth="4" strokeLinecap="round" />
        <rect x="15" y="24" width="34" height="27" rx="6" fill={bag} />
        <path d="M25 35.5q7 7 14 0" fill="none" stroke={smile} strokeWidth="4" strokeLinecap="round" />
      </svg>
    </span>
  );
}

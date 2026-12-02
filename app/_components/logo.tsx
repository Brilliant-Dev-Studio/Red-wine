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
          color: invert ? "var(--pink-300)" : "var(--pink-950)",
        }}
      >
        POS
      </span>
    </span>
  );
}

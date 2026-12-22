/*
 * Chart colours — see "Charts" in AGENTS.md before changing anything here.
 *
 * Categorical (identity): fixed order, never cycled, max 3 series per chart.
 * Validated with the dataviz validator on the #ffffff chart surface:
 *   pink #e81f63 · blue #257de0 · aqua #00b894
 *   all-pairs CVD ΔE 8.9 (≥8 target), normal-vision ΔE 23.0 (≥15 floor).
 *   Aqua is 2.54:1 on white, so every chart that uses it shows a legend with
 *   values (the "relief" rule). Darker aqua steps fail CVD against pink.
 *
 * Status (state): reserved, never a series colour; always with icon + label.
 */
export const CATEGORICAL = ["#e81f63", "#257de0", "#00b894"] as const;

/** Single-series charts (one measure over time) use the brand pink. */
export const SERIES_SINGLE = "#e81f63";

export const STATUS = {
  good: "#0aac23",
  warning: "#fbb315",
  critical: "#dc3c3d",
} as const;

/** Chart chrome: text never wears a series colour. */
export const CHART_INK = {
  primary: "var(--chart-primary, #1c0410)",
  secondary: "var(--chart-secondary, #6b5a62)",
  grid: "var(--chart-grid, #efe9ec)",
  axis: "var(--chart-axis, #d9d0d4)",
  surface: "var(--chart-surface, #ffffff)",
} as const;

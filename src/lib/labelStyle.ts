import type { CSSProperties } from "react";

type RGB = [number, number, number];

/** GitHub labels ship a hex tuned for a white page. Parse it defensively. */
function parseHex(hex: string): RGB | null {
  const raw = hex.replace(/^#/, "").trim();
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

/** WCAG relative luminance (0 = black, 1 = white). */
function luminance([r, g, b]: RGB): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function mix([r, g, b]: RGB, target: RGB, amount: number): RGB {
  const at = Math.min(Math.max(amount, 0), 1);
  return [
    Math.round(r + (target[0] - r) * at),
    Math.round(g + (target[1] - g) * at),
    Math.round(b + (target[2] - b) * at),
  ];
}

function rgb(c: RGB, alpha = 1): string {
  return alpha >= 1 ? `rgb(${c[0]}, ${c[1]}, ${c[2]})` : `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`;
}

const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [0, 0, 0];

/**
 * Nudge a label color until its text is legible on the current theme's chip.
 *
 * GitHub's palette assumes a white canvas: `#ededed` reads fine there but turns
 * into near-white-on-near-white inside a dark chip, and the reverse happens for
 * saturated colors in light mode. Walk the color toward white (dark theme) or
 * black (light theme) until it clears a minimum contrast against the chip.
 */
function readableText(base: RGB, theme: "dark" | "light"): RGB {
  const target = theme === "dark" ? WHITE : BLACK;
  const minLuminance = 0.42; // dark theme: keep text light
  const maxLuminance = 0.22; // light theme: keep text dark

  let current = base;
  for (let step = 1; step <= 8; step++) {
    const lum = luminance(current);
    if (theme === "dark" ? lum >= minLuminance : lum <= maxLuminance) break;
    current = mix(base, target, step / 8);
  }
  return current;
}

/**
 * Style for a GitHub label chip. `background`/`borderColor` stay a wash of the
 * original hue so labels remain recognisable; only the text is adjusted.
 */
export function labelChipStyle(hex: string, theme: "dark" | "light"): CSSProperties {
  const base = parseHex(hex);
  if (!base) {
    return {
      color: "var(--muted-foreground)",
      borderColor: "var(--border)",
      background: "var(--secondary)",
    };
  }

  return {
    color: rgb(readableText(base, theme)),
    borderColor: rgb(base, theme === "dark" ? 0.38 : 0.32),
    background: rgb(base, theme === "dark" ? 0.16 : 0.12),
  };
}

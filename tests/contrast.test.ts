import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Reads the day (@theme) and night (.theme-night) tokens from globals.css and checks every text/background pair the
// UI uses against WCAG AA for normal text (4.5:1).
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const tokens = (block: string) =>
  Object.fromEntries([...block.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const day = tokens(css.match(/@theme \{([\s\S]*?)\n\}/)![1]);
const night = { ...day, ...tokens(css.match(/\.theme-night \{([\s\S]*?)\n\}/)![1]) };

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// [text, background] pairs used in the components.
const PAIRS = [
  ["ink", "paper"],
  ["ink", "card"],
  ["muted", "paper"],
  ["muted", "card"],
  ["muted", "good-tint"],
  ["good", "paper"],
  ["good", "card"],
  ["good", "good-tint"],
  ["evil", "paper"],
  ["evil", "card"],
  ["evil", "evil-tint"],
  ["ink", "good-tint"],
  ["ink", "evil-tint"],
  ["card", "dark"],
  ["on-fill", "good"],
  ["on-fill", "evil"],
  ["show-ink", "show-bg"],
  ["show-muted", "show-bg"],
  ["show-good", "show-bg"],
  ["show-evil", "show-bg"],
];

describe.each([
  ["day", day],
  ["night", night],
])("%s tokens", (_, t) => {
  it.each(PAIRS)("%s on %s is at least 4.5:1", (fg, bg) => {
    expect(ratio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
  });
});

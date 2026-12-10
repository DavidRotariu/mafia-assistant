// Renders the app icons (red "M" in Playfair Display on paper) into public/icons/.
// Run once after changing the design: `node scripts/make-icons.mjs`. The PNGs are committed.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createElement as h } from "react";
import { ImageResponse } from "next/og.js";

const PAPER = "#F4EFE4";
const EVIL = "#8B1E24";
const font = await readFile(
  new URL("../node_modules/@fontsource/playfair-display/files/playfair-display-latin-900-normal.woff", import.meta.url),
);

/** `scale` = letter height relative to the icon; maskable icons keep the letter inside the 80% safe zone. */
async function icon(size, file, scale = 0.78) {
  const el = h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: PAPER,
        color: EVIL,
        fontFamily: "Playfair",
        fontWeight: 900,
        fontSize: size * scale,
        lineHeight: 1,
        paddingBottom: size * 0.06,
      },
    },
    "M",
  );
  const res = new ImageResponse(el, {
    width: size,
    height: size,
    fonts: [{ name: "Playfair", data: font, weight: 900, style: "normal" }],
  });
  await writeFile(new URL(`../public/icons/${file}`, import.meta.url), Buffer.from(await res.arrayBuffer()));
  console.log("wrote", file);
}

await mkdir(new URL("../public/icons/", import.meta.url), { recursive: true });
await icon(192, "icon-192.png");
await icon(512, "icon-512.png");
await icon(512, "icon-maskable-512.png", 0.55);
await icon(180, "apple-touch-icon.png");

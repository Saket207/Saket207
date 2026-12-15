import { readFile } from "node:fs/promises";
import subsetFont from "subset-font";

const FONTS = {
  r: new URL("../fonts/JetBrainsMono-Regular.ttf", import.meta.url),
  b: new URL("../fonts/JetBrainsMono-Bold.ttf", import.meta.url),
};
const cache = {};
async function load(k) { return (cache[k] ??= await readFile(FONTS[k])); }

const decode = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

// Collect every character used in <text> nodes, subset JetBrains Mono to them, and embed as base64 woff2.
export async function embedFonts(svg) {
  const chars = new Set(" ");
  for (const m of svg.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)) {
    for (const ch of decode(m[1].replace(/<[^>]+>/g, ""))) chars.add(ch);
  }
  const text = [...chars].join("");
  const faces = [];
  for (const [k, w] of [["r", 400], ["b", 700]]) {
    const buf = await subsetFont(await load(k), text, { targetFormat: "woff2" });
    faces.push(`@font-face{font-family:'JBM';font-weight:${w};src:url(data:font/woff2;base64,${buf.toString("base64")}) format('woff2')}`);
  }
  return svg.replace("/*FONTS*/", faces.join(""));
}

import sharp from "sharp";
// Photo -> N x N grid of levels 0..6 (or -1 for background), using the alpha channel as the mask.
export async function faceGrid(path, n = 40) {
  const { data } = await sharp(path).ensureAlpha().resize(n, n, { fit: "cover", position: "top", kernel: "mitchell" })
    .raw().toBuffer({ resolveWithObject: true });
  const L = [], cells = [];
  for (let i = 0; i < n * n; i++) {
    const [r, g, b, a] = data.slice(i * 4, i * 4 + 4);
    L.push(a < 110 ? null : 0.299 * r + 0.587 * g + 0.114 * b);
  }
  const v = L.filter((x) => x != null).sort((a, b) => a - b);
  const q = (p) => v[Math.min(v.length - 1, Math.floor(v.length * p))];
  // Hair (darkest ~third) gets the bottom level, the brightest tenth (teeth, shirt) the top,
  // and the skin tones in between are spread over the five middle levels so features show.
  const lo = q(0.32), hi = q(0.9);
  const cuts = [lo, ...[0.2, 0.4, 0.6, 0.8].map((p) => lo + (hi - lo) * p), hi];
  for (let i = 0; i < n * n; i++) {
    const l = L[i];
    cells.push({ x: i % n, y: Math.floor(i / n), lvl: l == null ? -1 : cuts.filter((c) => l > c).length });
  }
  return cells;
}

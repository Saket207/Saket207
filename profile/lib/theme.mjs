// Colour themes. Each has a light and a dark variant.
// sq: contribution-square shades from empty (0) to full (4). hi: highlight colour (streak, HEAD).
export const THEMES = {
  teal: {
    dark: {
      bg: "#0b1214", border: "#1b2a2d", text: "#eef6f4", sub: "#86a09b",
      sq: ["#12201f", "#0b4a42", "#00806f", "#00c2a8", "#62f2dc"], hi: "#ffb020", hiSoft: "#5a3d06",
    },
    light: {
      bg: "#f7f5ee", border: "#e2dccb", text: "#0d0f14", sub: "#6b6f78",
      sq: ["#e9e4d6", "#a8eadf", "#4fd6c2", "#00a892", "#006b5d"], hi: "#d98a00", hiSoft: "#ffe3a8",
    },
  },
  red: {
    dark: {
      bg: "#140A0B", border: "#2E1A1C", text: "#FBF3EC", sub: "#A98F8B",
      sq: ["#24100F", "#5A0D12", "#9A1218", "#E1141A", "#FF5A5E"], hi: "#FFD2CE", hiSoft: "#3A1416",
    },
    light: {
      bg: "#FBF3EC", border: "#EAD3CC", text: "#1E0B0C", sub: "#7A5E5A",
      sq: ["#F1E2DD", "#F7C6BF", "#F08A80", "#E1141A", "#9A0B10"], hi: "#1E0B0C", hiSoft: "#F7C6BF",
    },
  },
};

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (a) => "#" + a.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
export const mix = (a, b, t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));
export const lum = (h) => { const [r, g, b] = hex(h).map((v) => v / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

// n shades for the face, from background-ish to brightest, interpolated along the square ramp.
export function faceRamp(t, n = 7) {
  const s = t.sq, out = [];
  for (let i = 0; i < n; i++) {
    const p = (i / (n - 1)) * (s.length - 1), k = Math.floor(p), f = p - k;
    out.push(k >= s.length - 1 ? s[s.length - 1] : mix(s[k], s[k + 1], f));
  }
  return out;
}

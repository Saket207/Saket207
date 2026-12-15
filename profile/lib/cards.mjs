// Every card is a self-contained SVG: no scripts, no external files, CSS keyframes only.
// Each card loops: build, hold, clear, build again. Its resting (no-animation) state is the finished card.
import * as simpleIcons from "simple-icons";
import { faceRamp, mix, lum } from "./theme.mjs";
import { word } from "./pixelfont.mjs";

export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const r1 = (n) => Math.round(n * 10) / 10;

// Seeded random so renders are stable between runs (no noisy daily diffs).
export function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
export function hash7(str) {
  let h = 0x811c9dc5;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  let h2 = Math.imul(h ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  return (h.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0")).slice(0, 7);
}

function wrap(text, max) {
  const out = [];
  let line = "";
  for (const w of text.split(" ")) {
    if ((line + " " + w).trim().length > max) { out.push(line.trim()); line = w; } else line += " " + w;
  }
  if (line.trim()) out.push(line.trim());
  return out;
}

const BASE_CSS = (t, T = 12) => `
text{font-family:JBM,ui-monospace,SFMono-Regular,Menlo,monospace;fill:${t.text}}
.sub{fill:${t.sub}} .b{font-weight:700} .hi{fill:${t.hi}}
.q{transform-box:fill-box;transform-origin:center;animation:q ${T}s cubic-bezier(.3,1.6,.5,1) infinite both}
@keyframes q{0%{opacity:0;transform:scale(.2)}5%,88%{opacity:1;transform:none}94%,100%{opacity:0;transform:scale(.2)}}
.fi{animation:fi ${T}s ease-out infinite both}
@keyframes fi{0%{opacity:0;transform:translateX(-14px)}4%,88%{opacity:1;transform:none}94%,100%{opacity:0}}
.fl{transform-box:fill-box;transform-origin:center;animation:fl ${T}s cubic-bezier(.3,1.4,.5,1) infinite both}
@keyframes fl{0%{transform:scaleX(0);opacity:0}5%,88%{transform:none;opacity:1}94%,100%{transform:scaleX(0);opacity:0}}
.dr{animation:dr ${T}s cubic-bezier(.3,1.5,.5,1) infinite both}
@keyframes dr{0%{transform:translateY(-70px);opacity:0}5%,88%{transform:none;opacity:1}94%,100%{transform:translateY(-70px);opacity:0}}
.blink{animation:blink 1s steps(1) infinite} @keyframes blink{50%{opacity:0}}
.dn{animation:dn ${T}s cubic-bezier(.2,1.3,.4,1) infinite both}
@keyframes dn{0%{opacity:0;transform:translateY(-26px)}5%,88%{opacity:1;transform:none}94%,100%{opacity:0;transform:translateY(10px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

const D = (ms) => ` style="animation-delay:${Math.round(ms)}ms"`;

// A "walking hover": the highlight visits each item in turn, as if a cursor moved down the card.
// Returns css plus a function giving, for item k, the highlight's delay attribute.
function walk(name, n, slot = 1.4) {
  const dur = n * slot, f = 100 / n;
  const css = `.${name}{opacity:0;animation:${name} ${dur}s ease-in-out infinite both}
@keyframes ${name}{0%{opacity:0}${r1(f * 0.12)}%,${r1(f * 0.88)}%{opacity:1}${r1(f)}%,100%{opacity:0}}
.${name}n{animation:${name}n ${dur}s ease-in-out infinite both}
@keyframes ${name}n{0%{transform:none}${r1(f * 0.12)}%,${r1(f * 0.88)}%{transform:translateX(8px)}${r1(f)}%,100%{transform:none}}
.${name}u{animation:${name}u ${dur}s cubic-bezier(.3,1.4,.5,1) infinite both}
@keyframes ${name}u{0%{transform:none}${r1(f * 0.15)}%,${r1(f * 0.85)}%{transform:translateY(-7px)}${r1(f)}%,100%{transform:none}}`;
  const at = (k) => ` style="animation-delay:${r1(2.2 + k * slot)}s"`;
  return { css, at };
}

function shell(t, w, h, { label, cmd = "", extra = "", css = "", sample = false, T = 12, alt = "" }, body) {
  const head = label
    ? `<rect x="36" y="34" width="12" height="12" rx="2" fill="${t.sq[3]}"/>
<text x="58" y="45" font-size="17" class="b">${esc(label)}</text>
<text x="${58 + label.length * 10.3 + 14}" y="45" font-size="14" class="sub">${esc(cmd)}</text>${extra}`
    : "";
  const tag = sample
    ? `<g><rect x="${w - 150}" y="26" width="120" height="26" rx="13" fill="none" stroke="${t.border}" stroke-width="2"/><text x="${w - 90}" y="44" font-size="12" text-anchor="middle" class="sub">sample data</text></g>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(alt || label)}">
<style>/*FONTS*/${BASE_CSS(t, T)}${css}</style>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${t.bg}" stroke="${t.border}" stroke-width="2"/>
${head}${tag}
${body}
</svg>`;
}

// ───────────────────────── 1. Header ─────────────────────────
export function header(t, mode, cfg, face) {
  const W = 1280, H = 420, T = 14;
  const ramp = faceRamp(t, 8).slice(1); // 7 shades, skip the empty one
  const R = rng(207);
  // face: n x n squares filling a 360px box
  let faceSvg = `<g>`;
  const n = Math.round(Math.sqrt(face.length)), FX = 44, FY = 30, P = 360 / n, Q = r1(P * 0.86), RX = r1(P * 0.18);
  for (const c of face) {
    const x = r1(FX + c.x * P), y = r1(FY + c.y * P);
    if (c.lvl < 0) { faceSvg += `<rect x="${x}" y="${y}" width="${Q}" height="${Q}" rx="${RX}" fill="${t.sq[0]}"/>`; continue; }
    const lvl = mode === "dark" ? c.lvl : 6 - c.lvl;
    faceSvg += `<rect class="q" x="${x}" y="${y}" width="${Q}" height="${Q}" rx="${RX}" fill="${ramp[lvl]}"${D(c.y * (1040 / n) + R() * 160)}/>`;
  }
  faceSvg += `</g>`;

  // name grid
  const NX = 486, NY = 58, NP = 17, NS = 14;
  const words = cfg.names.slice(0, 2).map(word);
  const cols = Math.max(...words.map((w) => w.width)) + 2, rows = 9;
  let grid = "", rnd = "", names = ["", ""];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const X = NX + x * NP, Y = NY + y * NP;
    grid += `<rect x="${X}" y="${Y}" width="${NS}" height="${NS}" rx="3" fill="${t.sq[0]}"/>`;
    const v = R();
    if (v < 0.55) rnd += `<rect class="rnd" x="${X}" y="${Y}" width="${NS}" height="${NS}" rx="3" fill="${t.sq[1 + Math.floor(R() * 4)]}"${D(x * 14)}/>`;
  }
  const lit = mode === "dark" ? t.sq[4] : t.sq[3];
  words.forEach((w, i) => {
    const ox = Math.floor((cols - w.width) / 2);
    for (const c of w.cells) {
      const X = NX + (c.x + ox) * NP, Y = NY + (c.y + 1) * NP;
      names[i] += `<rect class="${i ? "nb" : "na"}" x="${X}" y="${Y}" width="${NS}" height="${NS}" rx="3" fill="${lit}"${D((c.x + ox) * 22)}/>`;
    }
  });
  const gw = cols * NP, gh = rows * NP;
  const css = `
.rnd{opacity:0;animation:rnd ${T}s linear infinite both}
@keyframes rnd{0%,6%{opacity:1}11%,45%{opacity:0}50%,56%{opacity:1}61%,95%{opacity:0}100%{opacity:1}}
.na{transform-box:fill-box;transform-origin:center;animation:na ${T}s cubic-bezier(.3,1.6,.5,1) infinite both}
@keyframes na{0%,7%{opacity:0;transform:scale(.3)}11%,44%{opacity:1;transform:none}48%,100%{opacity:0;transform:scale(.3)}}
.nb{opacity:0;transform-box:fill-box;transform-origin:center;animation:nb ${T}s cubic-bezier(.3,1.6,.5,1) infinite both}
@keyframes nb{0%,57%{opacity:0;transform:scale(.3)}61%,94%{opacity:1;transform:none}98%,100%{opacity:0;transform:scale(.3)}}
.sw{opacity:0;animation:sw ${T}s ease-in-out infinite}
@keyframes sw{0%,12%{opacity:1;transform:translateX(-260px)}24%{opacity:1;transform:translateX(${gw + 60}px)}25%,61%{opacity:0;transform:translateX(-260px)}62%{opacity:1;transform:translateX(-260px)}74%{opacity:1;transform:translateX(${gw + 60}px)}75%,100%{opacity:0}}`;
  const leg = t.sq.map((c, i) => `<rect x="${1094 + i * 19}" y="376" width="14" height="14" rx="3" fill="${c}"/>`).join("");
  const body = `
<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity="${mode === "dark" ? 0.35 : 0.55}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<filter id="glow" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="${mode === "dark" ? 3.2 : 1.6}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<clipPath id="nc"><rect x="${NX}" y="${NY}" width="${gw}" height="${gh}"/></clipPath></defs>
${faceSvg}
<g>${grid}</g><g>${rnd}</g><g filter="url(#glow)">${names[0]}</g><g filter="url(#glow)">${names[1]}</g>
<g clip-path="url(#nc)"><rect class="sw" x="${NX}" y="${NY - 10}" width="220" height="${gh + 20}" fill="url(#g)"/></g>
<text x="${NX}" y="${NY + gh + 46}" font-size="18" class="b">${esc(cfg.role)}</text>
<rect x="${NX}" y="${NY + gh + 69}" width="11" height="11" rx="2" fill="${t.hi}"/>
<text x="${NX + 20}" y="${NY + gh + 80}" font-size="15" class="sub">${esc(cfg.location)}  ·  a.k.a. ${esc(cfg.names[1] || "")}  ·  @${esc(cfg.username)}</text>
${cfg.tagline ? `<text x="${NX}" y="${NY + gh + 112}" font-size="14" class="sub">${esc(cfg.tagline)}</text>` : ""}
<text x="1086" y="388" font-size="12" class="sub" text-anchor="end">less</text>${leg}<text x="1194" y="388" font-size="12" class="sub">more</text>`;
  return shell(t, W, H, { T, css, alt: `${cfg.fullName}: ${cfg.role}. ${cfg.location}.` }, body);
}

// ───────────────────────── 2. About (git log --graph) ─────────────────────────
export function about(t, cfg) {
  const rows = cfg.about, W = 1280, top = 92, gap = 46, H = top + gap * (rows.length - 1) + 60;
  const len = gap * (rows.length - 1);
  const wk = walk("hv", rows.length, 1.6);
  let body = `<line class="br" x1="62" y1="${top - 6}" x2="62" y2="${top + len - 6}" stroke="${t.sq[2]}" stroke-width="3" pathLength="1" stroke-dasharray="1"/>
<circle class="ride" cx="62" cy="${top - 6}" r="5" fill="${t.sq[4]}"/>`;
  rows.forEach((r, i) => {
    const y = top + i * gap, h = hash7(r.msg + r.when);
    const node = i === 0
      ? `<rect class="pulse" x="54" y="${y - 14}" width="16" height="16" rx="4" fill="none" stroke="${t.sq[3]}" stroke-width="2"/><rect x="54" y="${y - 14}" width="16" height="16" rx="4" fill="${t.bg}" stroke="${t.hi}" stroke-width="3"/>`
      : `<rect x="55" y="${y - 13}" width="14" height="14" rx="3" fill="${t.sq[3]}"/>`;
    const headTag = i === 0 ? `<tspan class="hi b">(HEAD -&gt; main) </tspan>` : "";
    body += `<g class="dn"${D(200 + i * 260)}>
<g class="hv"${wk.at(i)}><rect x="80" y="${y - 27}" width="${W - 104}" height="38" rx="8" fill="${mix(t.bg, t.sq[1], 0.45)}"/><rect x="80" y="${y - 27}" width="4" height="38" rx="2" fill="${t.sq[3]}"/></g>
${node}
<g class="hvn"${wk.at(i)}><text x="92" y="${y}" font-size="16"><tspan class="sub">${h}</tspan>  ${headTag}${esc(r.msg)}</text></g>
<text x="${W - 40}" y="${y}" font-size="14" class="sub" text-anchor="end">${esc(r.when)}</text></g>`;
  });
  const css = `.br{animation:br 12s ease-out infinite both}@keyframes br{0%,2%{stroke-dashoffset:1}14%,88%{stroke-dashoffset:0}94%,100%{stroke-dashoffset:1}}
.pulse{transform-box:fill-box;transform-origin:center;animation:pulse 2s ease-out infinite}@keyframes pulse{0%{transform:scale(1);opacity:.9}100%{transform:scale(2.4);opacity:0}}
.ride{opacity:0;animation:ride 3.2s cubic-bezier(.5,0,.5,1) 1.6s infinite}@keyframes ride{0%{opacity:0;transform:translateY(0)}10%{opacity:1}90%{opacity:1}100%{opacity:0;transform:translateY(${len}px)}}
${wk.css}`;
  return shell(t, W, H, { label: "about", cmd: "git log --graph --oneline", css, alt: "About me as a git log: " + rows.map((r) => r.msg).join("; ") }, body);
}

// ───────────────────────── 3. Stack ─────────────────────────
const SI = (name) => {
  const key = "si" + name.replace(/\+/g, "plus").replace(/\./g, "dot").replace(/[^a-z0-9]/gi, "").toLowerCase().replace(/^./, (c) => c.toUpperCase());
  return simpleIcons[key];
};
export function iconSvg(t, name, x, y, size) {
  const ic = SI(name);
  if (ic) {
    let c = "#" + ic.hex;
    if (lum(c) < 0.3 && lum(t.bg) < 0.3) c = t.text;
    if (lum(c) > 0.8 && lum(t.bg) > 0.8) c = t.text;
    return `<g transform="translate(${x} ${y}) scale(${size / 24})"><path d="${ic.path}" fill="${c}"/></g>`;
  }
  return lineIcon(t, name, x, y, size);
}
export function lineIcon(t, name, x, y, s) {
  const k = s / 24, st = `fill="none" stroke="${t.text}" stroke-width="${2 / k}" stroke-linecap="round" stroke-linejoin="round"`;
  const paths = {
    globe: `<circle cx="12" cy="12" r="10" ${st}/><path d="M2 12h20M12 2c3 3 4.5 6.5 4.5 10S15 19 12 22c-3-3-4.5-6.5-4.5-10S9 5 12 2z" ${st}/>`,
    mail: `<rect x="2" y="4.5" width="20" height="15" rx="2.5" ${st}/><path d="M3 6.5l9 6.5 9-6.5" ${st}/>`,
    linkedin: `<rect x="2" y="2" width="20" height="20" rx="4" ${st}/><path d="M7 10.5v6.5M7 7v.01M11 17v-6.5M11 13.5c0-2 1.5-3 3-3s3 1 3 3V17" ${st}/>`,
  };
  return `<g transform="translate(${x} ${y}) scale(${k})">${paths[name] || `<rect x="3" y="3" width="18" height="18" rx="4" ${st}/>`}</g>`;
}

export function stack(t, cfg) {
  const items = cfg.stack.slice(0, 16), W = 1280, tw = 136, th = 118, g = 14, cols = 8;
  const x0 = (W - (cols * tw + (cols - 1) * g)) / 2, y0 = 74;
  const rowsN = Math.ceil(items.length / cols), H = y0 + rowsN * (th + g) + 22;
  const tile = mix(t.bg, t.sq[0], 0.7);
  const wk = walk("hs", items.length, 0.75);
  let body = "";
  items.forEach((name, i) => {
    const x = x0 + (i % cols) * (tw + g), y = y0 + Math.floor(i / cols) * (th + g);
    body += `<g class="fl"${D(150 + i * 90)}><g class="hsu"${wk.at(i)}><rect x="${x}" y="${y}" width="${tw}" height="${th}" rx="12" fill="${tile}" stroke="${t.border}" stroke-width="2"/>
<rect class="hs"${wk.at(i)} x="${x}" y="${y}" width="${tw}" height="${th}" rx="12" fill="${mix(t.bg, t.sq[1], 0.35)}" stroke="${t.sq[3]}" stroke-width="2.5"/>
${iconSvg(t, name, x + tw / 2 - 20, y + 22, 40)}
<text x="${x + tw / 2}" y="${y + 92}" font-size="14" class="b" text-anchor="middle">${esc(name)}</text></g></g>`;
  });
  body = `<defs><linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity="${lum(t.bg) < 0.3 ? 0.08 : 0.35}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>` + body +
    `<rect class="shine" x="-300" y="${y0 - 10}" width="240" height="${rowsN * (th + g) + 10}" fill="url(#sh)"/>`;
  const css = `.shine{animation:shine 12s ease-in-out infinite}@keyframes shine{0%,22%{transform:translateX(0)}40%,100%{transform:translateX(1900px)}}${wk.css}`;
  return shell(t, W, H, { css, label: "stack", cmd: `ls ~/stack | wc -l   ${items.length}`, alt: "Tech stack: " + items.join(", ") }, body);
}

// ───────────────────────── 4. Stats towers (half) ─────────────────────────
export function stats(t, data) {
  const W = 630, H = 400, base = 328;
  const s = data.totals;
  const items = [["commits", s.commits], ["PRs", s.prs], ["issues", s.issues], ["stars", s.stars], ["repos", s.repos]];
  let body = "";
  items.forEach(([k, v], i) => {
    const n = Math.max(1, Math.min(11, Math.round(Math.log10(v + 1) * 3.6)));
    const cx = 74 + i * 116;
    for (let b = 0; b < n; b++) {
      const shade = t.sq[1 + Math.min(3, Math.floor((b / Math.max(1, n - 1)) * 3.99))];
      body += `<g class="dr"${D(i * 180 + b * 70)}><rect x="${cx - 26}" y="${base - (b + 1) * 19}" width="24" height="16" rx="3" fill="${shade}"/><rect x="${cx + 2}" y="${base - (b + 1) * 19}" width="24" height="16" rx="3" fill="${shade}"/></g>`;
    }
    body += `<g class="fi"${D(i * 180 + n * 70 + 120)}><text x="${cx}" y="${base - n * 19 - 14}" font-size="22" class="b" text-anchor="middle">${v.toLocaleString("en-US")}</text></g>
<text x="${cx}" y="${base + 30}" font-size="14" class="sub" text-anchor="middle">${k}</text>`;
  });
  body += `<line x1="36" y1="${base + 4}" x2="${W - 36}" y2="${base + 4}" stroke="${t.border}" stroke-width="2"/>`;
  return shell(t, W, H, { label: "stats", cmd: "git shortlog -s", sample: data.sample, alt: "GitHub stats: " + items.map(([k, v]) => `${v} ${k}`).join(", ") }, body);
}

// ───────────────────────── 5. Languages (half) ─────────────────────────
export function languages(t, data) {
  const W = 630, H = 400;
  const langs = data.languages.slice(0, 6);
  const total = langs.reduce((a, l) => a + l.size, 0) || 1;
  // largest-remainder rounding to exactly 100 squares
  const raw = langs.map((l) => (l.size / total) * 100);
  const pct = raw.map(Math.floor);
  let left = 100 - pct.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { pct[i]++; left--; } });
  const cols = [t.sq[4], t.sq[3], t.hi, t.sq[2], mix(t.hi, t.bg, 0.45), t.sq[1]];
  const seq = pct.flatMap((p, i) => Array(p).fill(i));
  let body = "";
  for (let k = 0; k < 100; k++) {
    const x = 40 + (k % 10) * 26, y = 78 + Math.floor(k / 10) * 26;
    body += `<rect x="${x}" y="${y}" width="22" height="22" rx="4" fill="${t.sq[0]}"/>`;
    if (seq[k] != null) body += `<rect class="q" x="${x}" y="${y}" width="22" height="22" rx="4" fill="${cols[seq[k]]}"${D(100 + k * 22)}/>`;
  }
  langs.forEach((l, i) => {
    const y = 96 + i * 42;
    body += `<g class="fi"${D(300 + i * 200)}><rect x="334" y="${y - 13}" width="16" height="16" rx="4" fill="${cols[i]}"/>
<text x="362" y="${y}" font-size="16" class="b">${esc(l.name)}</text><text x="${W - 40}" y="${y}" font-size="15" class="sub" text-anchor="end">${pct[i]}%</text></g>`;
  });
  body += `<text x="40" y="${H - 28}" font-size="13" class="sub">1 square = 1% of code across public repos</text>`;
  return shell(t, W, H, { label: "languages", cmd: "du -sh *", sample: data.sample, alt: "Languages: " + langs.map((l, i) => `${l.name} ${pct[i]}%`).join(", ") }, body);
}

// ───────────────────────── 6. Streak ─────────────────────────
export function streakInfo(cal) {
  let best = { len: 0, s: -1, e: -1 }, cur = 0, curStart = 0;
  cal.forEach((d, i) => {
    if (d.count > 0) { if (!cur) curStart = i; cur++; if (cur > best.len) best = { len: cur, s: curStart, e: i }; } else cur = 0;
  });
  // current streak: allow today to be empty
  let end = cal.length - 1;
  if (cal[end] && cal[end].count === 0) end--;
  let cs = end; while (cs >= 0 && cal[cs].count > 0) cs--;
  const current = { len: end - cs, s: cs + 1, e: end };
  return { best, current, total: cal.reduce((a, d) => a + d.count, 0) };
}
const fmt = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fmtY = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export function streak(t, data) {
  const W = 1280, H = 330, cal = data.calendar;
  const nz = cal.map((d) => d.count).filter((c) => c > 0).sort((a, b) => a - b);
  const q = (p) => nz[Math.min(nz.length - 1, Math.floor(nz.length * p))] ?? 1;
  const cut = [q(0.25), q(0.5), q(0.75)];
  const lvl = (c) => (c === 0 ? 0 : c <= cut[0] ? 1 : c <= cut[1] ? 2 : c <= cut[2] ? 3 : 4);
  const info = streakInfo(cal);
  const first = new Date(cal[0].date + "T00:00:00Z").getUTCDay();
  const GX = 40, GY = 96, P = 16, S = 13;
  let body = "", months = "", lastM = -1;
  const step = Math.min(70, 2600 / Math.max(1, info.best.len));
  cal.forEach((d, i) => {
    const k = i + first, x = GX + Math.floor(k / 7) * P, y = GY + (k % 7) * P;
    body += `<rect x="${x}" y="${y}" width="${S}" height="${S}" rx="3" fill="${t.sq[lvl(d.count)]}"/>`;
    if (i >= info.best.s && i <= info.best.e)
      body += `<rect class="st" x="${x}" y="${y}" width="${S}" height="${S}" rx="3" fill="${t.hi}"${D(900 + (i - info.best.s) * step)}/>`;
    const m = new Date(d.date + "T00:00:00Z").getUTCMonth();
    if (m !== lastM && k % 7 === 0) { months += `<text x="${x}" y="${GY - 12}" font-size="12" class="sub">${new Date(d.date + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</text>`; lastM = m; }
  });
  const css = `.st{transform-box:fill-box;transform-origin:center;animation:st 12s cubic-bezier(.3,1.8,.5,1) infinite both}
@keyframes st{0%{opacity:0;transform:scale(.2)}3%,86%{opacity:1;transform:none}92%,100%{opacity:0}}`;
  const b = info.best, c = info.current, cd = (r) => (r.len ? `${fmt(cal[r.s].date)} – ${fmt(cal[r.e].date)}` : "start one today");
  const stat = (y, big, label, sub, hi, i) => `<g class="fi"${D(400 + i * 220)}><text x="960" y="${y}" font-size="26" class="b${hi ? " hi" : ""}">${big}</text>
<text x="960" y="${y + 20}" font-size="13" class="b">${label}</text><text x="960" y="${y + 37}" font-size="12" class="sub">${sub}</text></g>`;
  body = `${months}${body}
<rect x="930" y="84" width="2" height="${7 * P + 90}" fill="${t.border}"/>
${stat(120, info.total.toLocaleString("en-US"), "contributions", `${fmtY(cal[0].date)} – ${fmtY(cal[cal.length - 1].date)}`, false, 0)}
${stat(190, `${c.len} day${c.len === 1 ? "" : "s"}`, "current streak", cd(c), false, 1)}
${stat(260, `${b.len} day${b.len === 1 ? "" : "s"}`, "longest streak", cd(b), true, 2)}
<rect x="${GX}" y="${GY + 7 * P + 14}" width="12" height="12" rx="3" fill="${t.hi}"/><text x="${GX + 20}" y="${GY + 7 * P + 25}" font-size="13" class="sub">longest streak, lighting up one day at a time</text>`;
  return shell(t, W, H, { label: "streak", cmd: "git log --since='1 year ago'", css, sample: data.sample,
    alt: `${info.total} contributions in the last year. Current streak ${c.len} day${c.len === 1 ? "" : "s"}, longest streak ${b.len} day${b.len === 1 ? "" : "s"}.` }, body);
}

// ───────────────────────── 7. Releases (achievements) ─────────────────────────
export function releases(t, cfg) {
  const rows = cfg.releases, W = 1280, top = 96, gap = 62, H = top + gap * rows.length + 4;
  let body = "";
  rows.forEach((r, i) => {
    const y = top + i * gap, tw = r.tag.length * 9 + 44;
    body += `<g class="fi"${D(200 + i * 300)}>
<rect x="40" y="${y - 22}" width="${tw}" height="32" rx="16" fill="none" stroke="${t.hi}" stroke-width="2"/>
<rect x="54" y="${y - 12}" width="12" height="12" rx="3" fill="${t.hi}"/>
<text x="74" y="${y - 1}" font-size="15" class="b hi">${esc(r.tag)}</text>
<text x="${40 + tw + 22}" y="${y - 6}" font-size="17" class="b">${esc(r.title)}</text>
<text x="${40 + tw + 22}" y="${y + 15}" font-size="13" class="sub">${esc(r.note)}</text></g>`;
    if (i === 0) body += `<g class="q"${D(500)}><rect x="${W - 150}" y="${y - 26}" width="104" height="30" rx="6" fill="${t.hiSoft}"/><text x="${W - 98}" y="${y - 6}" font-size="13" class="b hi" text-anchor="middle">latest</text></g>`;
  });
  return shell(t, W, H, { label: "releases", cmd: "git tag -l --sort=-creatordate", alt: "Achievements: " + rows.map((r) => r.title).join("; ") }, body);
}

// ───────────────────────── 8. Projects ─────────────────────────
export function projectsHead(t, cfg) {
  const n = cfg.projects.length, f = cfg.featured;
  const body = `<text x="${1280 - 40}" y="45" font-size="14" class="sub" text-anchor="end">${n} repos · ${f} pinned · ${n - f} more below</text>`;
  return shell(t, 1280, 80, { label: "projects", cmd: `ls ~/repos | head -${f}`, alt: `${n} projects` }, body);
}
export function project(t, p, i, data) {
  const W = 630, H = 250, R = rng(i * 97 + 13);
  const info = Object.entries(data.repos || {}).find(([k]) => k.toLowerCase() === p.repo.toLowerCase())?.[1] || {};
  const lang = info.lang || p.lang;
  const lc = info.color || t.sq[3];
  const stars = info.stars;
  let motif = "";
  for (let k = 0; k < 15; k++) {
    const x = W - 118 + (k % 5) * 16, y = 30 + Math.floor(k / 5) * 16;
    motif += `<rect class="q" x="${x}" y="${y}" width="12" height="12" rx="3" fill="${t.sq[Math.floor(R() * 5)]}"${D(k * 50)}/>`;
  }
  const lines = wrap(p.desc, 62).slice(0, 3);
  let tx = 32 + lang.length * 8.4 + 44;
  const tags = (p.tags || []).map((tg) => {
    const w = tg.length * 8 + 20, s = `<rect x="${tx}" y="${H - 48}" width="${w}" height="26" rx="13" fill="none" stroke="${t.border}" stroke-width="2"/><text x="${tx + w / 2}" y="${H - 30}" font-size="12" class="sub" text-anchor="middle">${esc(tg)}</text>`;
    tx += w + 8; return s;
  }).join("");
  const num = String(i + 1).padStart(2, "0");
  const body = `${motif}
<text x="32" y="56" font-size="24" class="b">${esc(p.name)}</text>
<text x="32" y="80" font-size="13" class="sub">#${num}  ${esc(p.repo)}${stars ? `  ★ ${stars}` : ""}  ↗</text>
${lines.map((l, k) => `<text x="32" y="${110 + k * 20}" font-size="13.5">${esc(l)}</text>`).join("")}
${p.hl ? `<g class="fi"${D(400)}><rect x="32" y="${H - 84}" width="10" height="10" rx="2" fill="${t.sq[3]}"/><text x="50" y="${H - 75}" font-size="12.5" class="b" fill="${t.sq[3]}" style="fill:${t.sq[3]}">${esc(p.hl)}</text></g>` : ""}
<circle cx="40" cy="${H - 35}" r="7" fill="${lc}"/><text x="54" y="${H - 30}" font-size="13" class="sub">${esc(lang)}</text>${tags}`;
  return shell(t, W, H, { alt: `${p.name}: ${p.desc} ${p.hl || ""}` }, body);
}

// ───────────────────────── 9. Links ─────────────────────────
export function link(t, l, i) {
  const W = 300, H = 96;
  const icon = l.icon === "leetcode" ? iconSvg(t, "LeetCode", 24, 30, 36) : lineIcon(t, l.icon, 24, 30, 36);
  const body = `<g class="fl"${D(i * 160)}>${icon}</g>
<text x="76" y="46" font-size="18" class="b">${esc(l.label)}</text>
<text x="76" y="68" font-size="12" class="sub">${esc(l.sub)}</text>
<rect x="${W - 34}" y="${H / 2 - 6}" width="12" height="12" rx="3" fill="${t.sq[3]}" class="q"${D(400 + i * 160)}/>`;
  return shell(t, W, H, { alt: `${l.label}: ${l.sub}` }, body);
}

// ───────────────────────── 10. Footer ─────────────────────────
export function footer(t) {
  const W = 1280, H = 230, N = 40, cmd = "git push origin main";
  let bar = "";
  for (let k = 0; k < N; k++) {
    bar += `<rect x="${40 + k * 22}" y="130" width="18" height="18" rx="4" fill="${t.sq[0]}"/>`;
    bar += `<rect class="pb" x="${40 + k * 22}" y="130" width="18" height="18" rx="4" fill="${t.sq[1 + Math.floor((k / N) * 4)]}"${D(1900 + k * 55)}/>`;
  }
  const cw = cmd.length * 10.8;
  const css = `
.ty{animation:ty 12s steps(${cmd.length}) infinite both}@keyframes ty{0%,2%{width:0}14%,92%{width:${cw}px}96%,100%{width:0}}
.cur{animation:cur 12s steps(${cmd.length}) infinite both}@keyframes cur{0%,2%{transform:translateX(-${cw}px)}14%,92%{transform:none}96%,100%{transform:translateX(-${cw}px)}}
.l2{animation:l2 12s infinite both}@keyframes l2{0%,15%{opacity:0}16%,92%{opacity:1}95%,100%{opacity:0}}
.pb{animation:pb 12s infinite both}@keyframes pb{0%{opacity:0}1%,92%{opacity:1}95%,100%{opacity:0}}
.ok{animation:ok 12s infinite both}@keyframes ok{0%,36%{opacity:0;transform:translateY(8px)}39%,92%{opacity:1;transform:none}95%,100%{opacity:0}}`;
  const body = `
<defs><clipPath id="tc"><rect class="ty" x="64" y="50" width="${cw}" height="30"/></clipPath></defs>
<text x="40" y="72" font-size="18" class="b hi">$</text>
<text x="64" y="72" font-size="18" class="b" clip-path="url(#tc)">${cmd}</text>
<rect class="cur" x="${66 + cw}" y="56" width="10" height="20" fill="${t.sq[3]}"/>
<g class="l2"><text x="40" y="112" font-size="14" class="sub">Enumerating objects: 207, done. Writing objects:</text></g>
${bar}
<g class="l2"><text x="${40 + N * 22 + 14}" y="145" font-size="15" class="b">100%</text></g>
<g class="ok"><text x="40" y="190" font-size="18" class="b" fill="${t.sq[3]}" style="fill:${t.sq[3]}">Everything up-to-date</text><rect class="blink" x="${40 + 21 * 10.8 + 8}" y="174" width="10" height="20" fill="${t.text}"/></g>`;
  return shell(t, W, H, { css, alt: "git push origin main: Everything up-to-date" }, body);
}

// ───────────────────────── whoami (summary + facts) ─────────────────────────
export function whoami(t, cfg) {
  const W = 1280, lines = wrap(cfg.summary, 118), top = 84;
  const fy = top + lines.length * 26 + 26, H = fy + 118;
  let body = lines.map((l, i) => `<g class="fi"${D(100 + i * 160)}><text x="40" y="${top + i * 26}" font-size="16">${esc(l)}</text></g>`).join("");
  body += `<rect class="blink" x="${40 + lines[lines.length - 1].length * 9.6 + 6}" y="${top + (lines.length - 1) * 26 - 14}" width="9" height="18" fill="${t.sq[3]}"/>`;
  const n = cfg.facts.length, gw = (W - 80 - (n - 1) * 16) / n;
  cfg.facts.forEach((f, i) => {
    const x = 40 + i * (gw + 16);
    let sq = "";
    for (let k = 0; k < 10; k++) sq += `<rect class="q" x="${r1(x + 18 + k * 15)}" y="${fy + 78}" width="11" height="11" rx="2.5" fill="${t.sq[1 + Math.min(3, Math.floor((k + i) / 3.5))]}"${D(500 + i * 160 + k * 40)}/>`;
    body += `<g class="fl"${D(300 + i * 160)}><rect x="${r1(x)}" y="${fy}" width="${r1(gw)}" height="104" rx="12" fill="${mix(t.bg, t.sq[0], 0.7)}" stroke="${t.border}" stroke-width="2"/>
<text x="${r1(x + 18)}" y="${fy + 44}" font-size="30" class="b">${esc(f.v)}</text>
<text x="${r1(x + 18)}" y="${fy + 66}" font-size="13" class="sub">${esc(f.k)}</text></g>${sq}`;
  });
  return shell(t, W, H, { label: "whoami", cmd: "cat README.md", alt: cfg.summary }, body);
}

// ───────────────────────── experience ─────────────────────────
export function experience(t, cfg) {
  const W = 1280, wx = walk("hx", Math.max(...cfg.experience.map((e) => e.points.length)), 1.8);
  let y = 92, body = "";
  cfg.experience.forEach((e, i) => {
    body += `<g class="fi"${D(150 + i * 300)}>
<rect x="40" y="${y - 20}" width="14" height="14" rx="3" fill="${t.sq[3]}"/>
<text x="66" y="${y - 7}" font-size="20" class="b">${esc(e.role)}</text>
<text x="${W - 40}" y="${y - 7}" font-size="14" class="sub" text-anchor="end">${esc(e.when)}</text>
<text x="66" y="${y + 17}" font-size="15"><tspan class="hi b">@ ${esc(e.company)}</tspan><tspan class="sub">  ·  ${esc(e.where)}</tspan></text></g>`;
    y += 52;
    e.points.forEach((p, k) => {
      const ls = wrap(p, 120);
      body += `<g class="dn"${D(450 + k * 220)}><g class="hx"${wx.at(k)}><rect x="58" y="${y - 22}" width="${W - 90}" height="${ls.length * 22 + 12}" rx="8" fill="${mix(t.bg, t.sq[1], 0.45)}"/><rect x="58" y="${y - 22}" width="4" height="${ls.length * 22 + 12}" rx="2" fill="${t.sq[3]}"/></g><g class="hxn"${wx.at(k)}><text x="70" y="${y}" font-size="15" fill="${t.sq[3]}" style="fill:${t.sq[3]}">+</text>${ls.map((l, j) => `<text x="88" y="${y + j * 22}" font-size="15">${esc(l)}</text>`).join("")}</g></g>`;
      y += ls.length * 22 + 12;
    });
    y += 20;
  });
  body = `<line class="br" x1="47" y1="82" x2="47" y2="${y - 40}" stroke="${t.border}" stroke-width="2" pathLength="1" stroke-dasharray="1"/>` + body;
  const css = `.br{animation:br 12s ease-out infinite both}@keyframes br{0%,2%{stroke-dashoffset:1}14%,88%{stroke-dashoffset:0}94%,100%{stroke-dashoffset:1}}`;
  return shell(t, W, y - 6, { label: "experience", cmd: "git show --stat HEAD~experience", css: css + wx.css, alt: cfg.experience.map((e) => `${e.role} at ${e.company}, ${e.when}`).join("; ") }, body);
}

// ───────────────────────── education (half) ─────────────────────────
export function education(t, cfg) {
  const W = 630, H = 420, e = cfg.education;
  const lit = Math.round(e.cgpa * 2);
  let bar = "";
  for (let k = 0; k < 20; k++) {
    bar += `<rect x="${40 + k * 27}" y="196" width="22" height="22" rx="4" fill="${t.sq[0]}"/>`;
    if (k < lit) bar += `<rect class="q" x="${40 + k * 27}" y="196" width="22" height="22" rx="4" fill="${t.sq[1 + Math.min(3, Math.floor(k / 5))]}"${D(300 + k * 60)}/>`;
  }
  let cx = 40;
  const core = e.core.map((c) => { const w = c.length * 7.8 + 18, s = `<rect x="${r1(cx)}" y="248" width="${r1(w)}" height="24" rx="12" fill="none" stroke="${t.border}" stroke-width="2"/><text x="${r1(cx + w / 2)}" y="264" font-size="11.5" class="sub" text-anchor="middle">${esc(c)}</text>`; cx += w + 7; return s; });
  // wrap core chips onto two rows if needed
  let row2 = "";
  if (cx > W - 30) {
    cx = 40; const half = Math.ceil(e.core.length / 2);
    core.length = 0;
    e.core.forEach((c, i) => {
      if (i === half) cx = 40;
      const yy = i < half ? 248 : 280, w = c.length * 7.8 + 18;
      core.push(`<rect x="${r1(cx)}" y="${yy}" width="${r1(w)}" height="24" rx="12" fill="none" stroke="${t.border}" stroke-width="2"/><text x="${r1(cx + w / 2)}" y="${yy + 16}" font-size="11.5" class="sub" text-anchor="middle">${esc(c)}</text>`);
      cx += w + 7;
    });
  }
  const body = `<g class="fi"${D(100)}><text x="40" y="92" font-size="18" class="b">${esc(e.school)}</text>
<text x="40" y="116" font-size="14">${esc(e.degree)}</text>
<text x="40" y="138" font-size="13" class="sub">${esc(e.place)}  ·  ${esc(e.when)}</text></g>
<text x="40" y="182" font-size="13" class="sub">CGPA</text><text x="88" y="183" font-size="20" class="b hi">${e.cgpa}</text><text x="${W - 40}" y="182" font-size="12" class="sub" text-anchor="end">1 square = 0.5</text>
${bar}${core.join("")}${row2}
${e.earlier.map((x, i) => `<g class="fi"${D(900 + i * 200)}><rect x="40" y="${328 + i * 34}" width="10" height="10" rx="2" fill="${t.sq[2]}"/><text x="60" y="${338 + i * 34}" font-size="13"><tspan class="b">${esc(x.school)}</tspan><tspan class="sub">  ${esc(x.what)}</tspan></text><text x="${W - 40}" y="${338 + i * 34}" font-size="12" class="sub" text-anchor="end">${esc(x.when)}</text></g>`).join("")}`;
  return shell(t, W, H, { label: "education", cmd: "cat ~/edu", alt: `${e.degree}, ${e.school}, CGPA ${e.cgpa}` }, body);
}

// ───────────────────────── community (half) ─────────────────────────
export function community(t, cfg) {
  const W = 630, H = 420, wc = walk("hc", cfg.community.length, 1.8);
  let body = "";
  cfg.community.forEach((c, i) => {
    const y = 96 + i * 104, ls = wrap(c.note, 62);
    body += `<g class="dn"${D(150 + i * 260)}><g class="hcu"${wc.at(i)}>
<rect x="40" y="${y - 22}" width="${W - 80}" height="88" rx="12" fill="${mix(t.bg, t.sq[0], 0.7)}" stroke="${t.border}" stroke-width="2"/>
<rect class="hc"${wc.at(i)} x="40" y="${y - 22}" width="${W - 80}" height="88" rx="12" fill="${mix(t.bg, t.sq[1], 0.35)}" stroke="${t.sq[3]}" stroke-width="2.5"/>
<rect x="56" y="${y - 8}" width="12" height="12" rx="3" fill="${t.sq[3]}"/>
<text x="78" y="${y + 3}" font-size="15" class="b">${esc(c.club)}</text>
<text x="${W - 56}" y="${y + 3}" font-size="12" class="hi b" text-anchor="end">${esc(c.role)}</text>
${ls.map((l, j) => `<text x="78" y="${y + 26 + j * 18}" font-size="12.5" class="sub">${esc(l)}</text>`).join("")}</g></g>`;
  });
  return shell(t, W, H, { css: wc.css, label: "community", cmd: "ls ~/clubs", alt: cfg.community.map((c) => `${c.role}, ${c.club}`).join("; ") }, body);
}

// ───────────────────────── skills (full list) ─────────────────────────
export function skills(t, cfg) {
  const W = 1280, X0 = 250, maxX = W - 40, wk = walk("hk", cfg.skills.length, 1.3);
  let y = 90, body = "";
  cfg.skills.forEach((g, i) => {
    let cx = X0, row = y, chips = "";
    g.items.forEach((it) => {
      const w = it.length * 8 + 22;
      if (cx + w > maxX) { cx = X0; row += 34; }
      chips += `<rect x="${r1(cx)}" y="${row - 18}" width="${r1(w)}" height="26" rx="6" fill="${mix(t.bg, t.sq[0], 0.7)}" stroke="${t.border}" stroke-width="2"/><text x="${r1(cx + w / 2)}" y="${row}" font-size="12.5" text-anchor="middle">${esc(it)}</text>`;
      cx += w + 8;
    });
    body += `<g class="dn"${D(120 + i * 140)}><g class="hk"${wk.at(i)}><rect x="30" y="${y - 26}" width="${W - 56}" height="${row - y + 38}" rx="8" fill="${mix(t.bg, t.sq[1], 0.4)}"/><rect x="30" y="${y - 26}" width="4" height="${row - y + 38}" rx="2" fill="${t.sq[3]}"/></g><rect x="40" y="${y - 13}" width="12" height="12" rx="3" fill="${t.sq[1 + (i % 4)]}"/>
<text x="62" y="${y}" font-size="14" class="b">${esc(g.g)}</text>${chips}</g>`;
    y = row + 44;
  });
  return shell(t, W, y - 10, { css: wk.css, label: "skills", cmd: "tree ~/skills -L 1", alt: cfg.skills.map((g) => `${g.g}: ${g.items.join(", ")}`).join(". ") }, body);
}

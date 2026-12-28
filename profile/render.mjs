// Draws every card twice (light + dark) into profile/cards/ and writes README.md.
import { readFile, writeFile, mkdir, readdir, unlink } from "node:fs/promises";
import { existsSync } from "node:fs";
import { THEMES } from "./lib/theme.mjs";
import { embedFonts } from "./lib/font.mjs";
import { faceGrid } from "./lib/face.mjs";
import * as C from "./lib/cards.mjs";

const here = (p) => new URL(p, import.meta.url);
const cfg = JSON.parse(await readFile(here("config.json"), "utf8"));
const dataPath = here("data/github.json");
const data = existsSync(dataPath) ? JSON.parse(await readFile(dataPath, "utf8")) : sampleData();
const face = await faceGrid(here("avatar.png").pathname, cfg.faceGrid || 40);
await mkdir(here("cards/"), { recursive: true });

// ─── Projects: curated ones from config, plus any new public repo picked up automatically ───
const norm = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, "");
const auto = cfg.autoProjects || {};
const lc = (x) => String(x).toLowerCase();
const known = new Set(cfg.projects.map((p) => lc(p.repo)));
const excluded = new Set((auto.exclude || []).map(norm));
const prettify = (n) => n.replace(/[-_]+/g, " ").replace(/\s+$/, "").replace(/\b([a-z])/g, (m) => m.toUpperCase());
const month = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const added = [];
if (auto.enabled && !data.sample) {
  for (const [full, r] of Object.entries(data.repos || {})) {
    if (known.has(lc(full)) || r.archived || !r.desc) continue;
    if (excluded.has(norm(r.name)) || excluded.has(norm(full))) continue;
    added.push({
      name: prettify(r.name), repo: full, desc: r.desc, lang: r.lang || "Code",
      tags: (r.topics || []).slice(0, 3), hl: `new · last updated ${month(r.pushedAt)}`, auto: true,
    });
  }
}
cfg.projects = [...cfg.projects, ...added];
if (auto.sort === "updated" && !data.sample) {
  const ts = (p) => Date.parse(data.repos?.[p.repo]?.pushedAt || Object.entries(data.repos || {}).find(([k]) => lc(k) === lc(p.repo))?.[1]?.pushedAt || 0) || 0;
  cfg.projects.sort((a, b) => ts(b) - ts(a));
}
// Repos listed in config.pinned always come first, in that order. The rest keep the order above.
const pinned = (cfg.pinned || []).map(lc);
const rank = (p) => { const i = pinned.indexOf(lc(p.repo)); return i < 0 ? pinned.length : i; };
cfg.projects.sort((a, b) => rank(a) - rank(b));
for (const f of cfg.facts || []) if (f.v === "auto:projects") f.v = String(cfg.projects.length);
if (added.length) console.log("auto-added projects: " + added.map((p) => p.repo).join(", "));

const cards = {
  header: (t, m) => C.header(t, m, cfg, face),
  whoami: (t) => C.whoami(t, cfg),
  about: (t) => C.about(t, cfg),
  experience: (t) => C.experience(t, cfg),
  education: (t) => C.education(t, cfg),
  community: (t) => C.community(t, cfg),
  skills: (t) => C.skills(t, cfg),
  stack: (t) => C.stack(t, cfg),
  stats: (t) => C.stats(t, data),
  languages: (t) => C.languages(t, data),
  streak: (t) => C.streak(t, data),
  releases: (t) => C.releases(t, cfg),
  "projects-head": (t) => C.projectsHead(t, cfg),
  footer: (t) => C.footer(t),
};
cfg.projects.forEach((p, i) => (cards[`project-${i + 1}`] = (t) => C.project(t, p, i, data)));
cfg.links.forEach((l, i) => (cards[`link-${i + 1}`] = (t) => C.link(t, l, i)));

const theme = THEMES[cfg.theme] || THEMES.teal;
const written = new Set();
for (const [name, fn] of Object.entries(cards)) {
  for (const mode of ["dark", "light"]) {
    const svg = await embedFonts(fn(theme[mode], mode));
    await writeFile(here(`cards/${name}-${mode}.svg`), svg);
    written.add(`${name}-${mode}.svg`);
  }
}
// remove cards left over from projects or links that no longer exist
for (const f of await readdir(here("cards/"))) if (f.endsWith(".svg") && !written.has(f)) await unlink(here(`cards/${f}`));

// ─── README ───
const pic = (name, alt, width) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg"><img src="profile/cards/${name}-dark.svg" alt="${C.esc(alt)}" width="${width}"></picture>`;
// Wrap a card in a link when config.cardLinks has one for it.
const linked = (name, alt, width) => {
  const url = cfg.cardLinks?.[name];
  return url ? `<a href="${url}">${pic(name, alt, width)}</a>` : pic(name, alt, width);
};
const pair = (items) => items.map(([n, a, url]) => (url ? `<a href="${url}">${pic(n, a, "49%")}</a>` : linked(n, a, "49%"))).join("\n");
const proj = cfg.projects.map((p, i) => [`project-${i + 1}`, `${p.name}: ${p.desc}`, `https://github.com/${p.repo}`]);
const rows = (list) => { const out = []; for (let i = 0; i < list.length; i += 2) out.push(pair(list.slice(i, i + 2))); return out.join("\n\n"); };
const f = cfg.featured;
const live = (cfg.live ?? []).map((g) => `<b>${g.label}:</b> ${g.sites.map((s) => `<a href="${s.url}">${s.name}</a>`).join(" &nbsp;·&nbsp; ")}`).join("<br>\n");
const readme = `<!-- Generated by profile/render.mjs. Edit profile/config.json instead, then push. -->
<div align="center">

${linked("header", `${cfg.fullName}: ${cfg.role}`, "100%")}

${linked("whoami", cfg.summary, "100%")}

${linked("about", "About me, as a git log", "100%")}

${linked("experience", "Experience: " + cfg.experience.map((e) => `${e.role} at ${e.company}`).join("; "), "100%")}

${pair([["education", `Education: ${cfg.education.degree}, ${cfg.education.school}, CGPA ${cfg.education.cgpa}`], ["community", "Clubs and leadership"]])}

${linked("skills", "Skills: " + cfg.skills.map((g) => g.items.join(", ")).join("; "), "100%")}

${linked("stack", "Tech stack: " + cfg.stack.join(", "), "100%")}

${pair([["stats", "GitHub stats"], ["languages", "Languages I write"]])}

${linked("streak", "Contribution streak", "100%")}

${linked("releases", "Achievements", "100%")}

${linked("projects-head", "Projects", "100%")}

${live}

${rows(proj.slice(0, f))}

<details>
<summary><b>ls ~/repos --all</b> &nbsp;·&nbsp; ${cfg.projects.length - f} more projects</summary>
<br>

${rows(proj.slice(f))}

</details>

${cfg.links.map((l, i) => `<a href="${l.url}">${pic(`link-${i + 1}`, l.label, "23%")}</a>`).join("\n")}

${linked("footer", "git push origin main: Everything up-to-date", "100%")}

<sub>Click any card to open that part of my live portfolio, where everything reacts to your mouse.<br>Every card is an animated SVG drawn by <code>profile/render.mjs</code> and refreshed daily by GitHub Actions.<br>Cards follow your GitHub theme: switch light / dark in <a href="https://github.com/settings/appearance">Settings → Appearance</a>. &nbsp;·&nbsp; <a href="${cfg.resume}">Résumé (PDF)</a> &nbsp;·&nbsp; <a href="https://madebysaket.xyz">madebysaket.xyz</a></sub>

</div>
`;
await writeFile(here("../README.md"), readme);
console.log(`rendered ${Object.keys(cards).length * 2} cards${data.sample ? " (sample data)" : ""}`);

function sampleData() {
  const R = C.rng(2026), cal = [], today = new Date();
  for (let i = 364; i >= 0; i--) {
    const d = new Date(today); d.setUTCDate(d.getUTCDate() - i);
    const wk = Math.floor((364 - i) / 7), busy = 0.5 + 0.5 * Math.sin(wk / 6);
    const c = R() < 0.3 + 0.5 * busy ? Math.floor(R() * 9 * busy) + 1 : 0;
    cal.push({ date: d.toISOString().slice(0, 10), count: c });
  }
  for (let i = 250; i < 271; i++) cal[i].count ||= 2; // one visible long streak
  return {
    sample: true, calendar: cal,
    totals: { commits: 1240, prs: 38, issues: 12, stars: 46, repos: 27 },
    languages: [
      { name: "TypeScript", size: 38 }, { name: "Python", size: 29 }, { name: "JavaScript", size: 17 },
      { name: "Solidity", size: 9 }, { name: "CSS", size: 5 }, { name: "Other", size: 2 },
    ],
    repos: {},
  };
}

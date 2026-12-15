// Writes profile/preview.html: README.md inside GitHub-like chrome, for checking cards locally in light and dark.
import { readFile, writeFile } from "node:fs/promises";
const here = (p) => new URL(p, import.meta.url);
const readme = (await readFile(here("../README.md"), "utf8")).replace(/profile\/cards\//g, "cards/");
await writeFile(here("preview.html"), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<style>
:root{color-scheme:light dark}
body{margin:0;font:14px/1.5 -apple-system,"Segoe UI",sans-serif;background:#fff;color:#1f2328}
@media (prefers-color-scheme:dark){body{background:#0d1117;color:#e6edf3}.box{border-color:#30363d!important}}
.wrap{max-width:1280px;margin:0 auto;padding:24px 32px;display:flex;gap:24px}
.side{width:296px;flex:none}.av{width:296px;height:296px;border-radius:50%;object-fit:cover;object-position:50% 20%;background:#d0d7de}
.side h1{margin:14px 0 0;font-size:24px}.side div{font-size:20px;opacity:.6}
.main{flex:1;min-width:0}.box{border:1px solid #d1d9e0;border-radius:6px;padding:24px}.box>.t{font:12px ui-monospace,monospace;opacity:.7;margin-bottom:12px}
img{max-width:100%}summary{cursor:pointer;margin:12px 0}a{color:#4493f8}
@media (max-width:760px){.wrap{display:block;padding:12px}.side{display:flex;gap:12px;align-items:center;width:auto;margin-bottom:12px}.av{width:64px;height:64px}.side h1{margin:0;font-size:18px}.box{padding:10px}}
</style>
<div class="wrap"><div class="side"><img class="av" src="avatar.png"><div><h1>Saket Kumar</h1><div>Saket207</div></div></div>
<div class="main"><div class="box"><div class="t">Saket207 / README.md</div>
${readme}
</div></div></div>`);
console.log("wrote profile/preview.html");

// Writes profile/preview.html: every card in light and dark at GitHub's README width.
// Open it in a browser. Use "node profile/preview.mjs --embed out.html" for a single self-contained file.
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const readme = await readFile(new URL('README.md', root), 'utf8');
const embedIdx = process.argv.indexOf('--embed');
const embedOut = embedIdx > -1 ? process.argv[embedIdx + 1] : null;

// Pull the cards out of README.md in order, so the preview matches it.
const blocks = [...readme.matchAll(/<p align="center">([\s\S]*?)<\/p>/g)].map((m) => m[1]);
async function section(theme) {
  let html = '';
  for (const b of blocks) {
    let inner = b;
    for (const m of [...b.matchAll(/<source[^>]*srcset="([^"]+)"[^>]*>/g)]) inner = inner.replace(m[0], '');
    const imgs = [...inner.matchAll(/<img src="profile\/cards\/([^"]+)-light\.svg"/g)];
    for (const [, id] of imgs) {
      const file = `${id}-${theme}.svg`;
      let src = `cards/${file}`;
      if (embedOut) src = 'data:image/svg+xml;base64,' + (await readFile(new URL(`profile/cards/${file}`, root))).toString('base64');
      inner = inner.replace(new RegExp(`profile/cards/${id}-light\\.svg`), src);
    }
    inner = inner.replace(/<\/?picture>/g, '').replace(/<a href="[^"]*">/g, '<span>').replace(/<\/a>/g, '</span>');
    html += `<p>${inner}</p>`;
  }
  return html;
}

const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Profile README preview</title>
<style>
body{margin:0;font:14px/1.4 system-ui,sans-serif;background:#eaeef2}
h2{margin:0 0 12px;font-size:15px;font-weight:600}
.pane{padding:24px 0 8px}
.page{box-sizing:border-box;width:100%;max-width:896px;margin:0 auto;padding:24px 32px;border-radius:10px}
.light{background:#fff;color:#1f2328;border:1px solid #d0d7de}
.dark{background:#0d1117;color:#e6edf3;border:1px solid #30363d}
.page p{margin:0 0 8px;text-align:center;font-size:0;line-height:0}
.page img{vertical-align:top;margin:0 .5%}
.page p img[width="100%"]{margin:0}
.wrap{max-width:896px;margin:0 auto;padding:0 16px}
</style></head><body>
<div class="wrap"><div class="pane"><h2>Light mode (GitHub README width)</h2><div class="page light">${await section('light')}</div></div>
<div class="pane"><h2>Dark mode (GitHub README width)</h2><div class="page dark">${await section('dark')}</div></div></div>
</body></html>
`;
const target = embedOut ? new URL(embedOut, `file://${process.cwd()}/`) : new URL('profile/preview.html', root);
await writeFile(target, page);
console.log('Wrote ' + (embedOut || 'profile/preview.html'));

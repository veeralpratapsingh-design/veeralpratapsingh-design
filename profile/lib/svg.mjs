import { readFile } from 'node:fs/promises';
import subsetFont from 'subset-font';
import { esc, r2 } from './util.mjs';

const fontUrl = (w) =>
  new URL(`../../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`, import.meta.url);

const sources = {};
const cache = new Map();

async function subset(weight, chars) {
  sources[weight] ??= await readFile(fontUrl(weight));
  const text = [...chars].sort().join('');
  const key = weight + ':' + text;
  if (!cache.has(key)) cache.set(key, (await subsetFont(sources[weight], text, { targetFormat: 'woff2' })).toString('base64'));
  return cache.get(key);
}

// Every animation is one loop: build (ripple in), hold, clear. Each element only
// sets its own animation-delay, so the build ripples across the card.
const KEYFRAMES = `
@keyframes pop{0%{opacity:0;transform:scale(.2)}2.2%{opacity:1;transform:scale(1.15)}3.6%{opacity:1;transform:scale(1)}88%{opacity:1;transform:scale(1)}92%,100%{opacity:0;transform:scale(.2)}}
@keyframes drop{0%{opacity:0;transform:translateY(-46px)}3.4%{opacity:1;transform:translateY(2px)}4.4%{opacity:1;transform:translateY(0)}88%{opacity:1;transform:translateY(0)}92%,100%{opacity:0;transform:translateY(0)}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}3%{opacity:1;transform:scaleX(1.06)}4.4%{opacity:1;transform:scaleX(1)}88%{opacity:1;transform:scaleX(1)}92%,100%{opacity:0;transform:scaleX(0)}}
@keyframes grow{0%{transform:scaleY(0)}4.5%{transform:scaleY(1)}88%{transform:scaleY(1)}92%,100%{transform:scaleY(0)}}
@keyframes lit{0%{opacity:0}2%{opacity:1}88%{opacity:1}92%,100%{opacity:0}}
@keyframes sheen{0%{opacity:0}2.5%{opacity:.6}5.5%{opacity:0}100%{opacity:0}}`;

export class Svg {
  constructor({ w, h, theme, T = 13, title, desc = '' }) {
    Object.assign(this, { w, h, theme, T, title, desc });
    this.body = [];
    this.defs = [];
    this.chars = { 400: new Set(), 700: new Set() };
  }

  add(s) {
    this.body.push(s);
    return this;
  }

  // Animation attributes. type: pop | drop | flip | grow | lit | sheen
  an(type, delay = 0) {
    return `class="a ${type} o" style="animation-delay:${r2(delay)}s"`;
  }

  rect(x, y, w, h, { rx = 0, fill, cls = '', stroke, sw = 1, anim, delay = 0, extra = '' } = {}) {
    const a = anim ? this.an(anim, delay) : '';
    const c = anim ? '' : cls ? ` class="${cls}"` : '';
    const attrs = anim ? a.replace('class="', `class="${cls} `) : c;
    return this.add(
      `<rect${attrs ? ' ' + attrs.trim() : ''} x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}"` +
        `${rx ? ` rx="${rx}"` : ''}${fill ? ` fill="${fill}"` : ''}${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}${extra ? ' ' + extra : ''}/>`
    );
  }

  txt(str, x, y, { size = 16, weight = 400, fill, anchor = 'start', anim, delay = 0 } = {}) {
    for (const ch of String(str)) this.chars[weight].add(ch);
    const a = anim ? ' ' + this.an(anim, delay) : '';
    return this.add(
      `<text${a} x="${r2(x)}" y="${r2(y)}" font-size="${size}"${weight === 700 ? ' font-weight="700"' : ''}` +
        `${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''} fill="${fill ?? this.theme.text}">${esc(str)}</text>`
    );
  }

  async finish() {
    const t = this.theme;
    const faces = [];
    for (const w of [400, 700]) {
      if (!this.chars[w].size) continue;
      faces.push(
        `@font-face{font-family:'JetBrains Mono';font-weight:${w};src:url(data:font/woff2;base64,${await subset(w, this.chars[w])}) format('woff2')}`
      );
    }
    const lv = t.sq.map((c, i) => `.l${i}{fill:${c}}`).join('');
    const fv = t.face.map((c, i) => `.f${i + 1}{fill:${c}}`).join('');
    const css =
      faces.join('') +
      `text{font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}` +
      lv +
      fv +
      `.o{transform-box:fill-box;transform-origin:center}.top{transform-origin:50% 0}.sh{opacity:0}` +
      `.a{animation-duration:${this.T}s;animation-iteration-count:infinite;animation-timing-function:linear;animation-fill-mode:both}` +
      `.pop{animation-name:pop}.drop{animation-name:drop}.flip{animation-name:flip}.grow{animation-name:grow}.lit{animation-name:lit}.sheen{animation-name:sheen}` +
      KEYFRAMES +
      `@media (prefers-reduced-motion:reduce){.a{animation:none!important}}`;
    const { w, h } = this;
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t d">` +
      `<title id="t">${esc(this.title)}</title><desc id="d">${esc(this.desc)}</desc>` +
      `<defs><style>${css}</style>${this.defs.join('')}</defs>` +
      `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="18" fill="${t.card}" stroke="${t.border}"/>` +
      this.body.join('') +
      `</svg>\n`
    );
  }
}

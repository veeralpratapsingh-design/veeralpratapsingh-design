import { createHash } from 'node:crypto';

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const r2 = (n) => Math.round(n * 100) / 100;

export function seedFrom(str) {
  let h = 2166136261;
  for (const c of String(str)) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Small deterministic random generator, so the same input always draws the same cards.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const shortHash = (...parts) => createHash('sha1').update(parts.join('\n')).digest('hex').slice(0, 7);

export function fmtNum(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (n >= 1e4) return Math.round(n / 1e3) + 'k';
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
  return String(n);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (iso) => MONTHS[Number(iso.slice(5, 7)) - 1];
export const fmtDay = (iso) => `${monthName(iso)} ${Number(iso.slice(8, 10))}`;
export const fmtFull = (iso) => `${fmtDay(iso)}, ${iso.slice(0, 4)}`;

export function fit(str, maxChars) {
  return str.length <= maxChars ? str : str.slice(0, Math.max(1, maxChars - 3)).trimEnd() + '...';
}

export function wrap(str, maxChars, maxLines) {
  const words = String(str).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = fit(lines[maxLines - 1] + ' ...', maxChars);
  }
  return lines;
}

// JetBrains Mono: every glyph is 0.6 em wide.
export const textWidth = (str, size) => str.length * size * 0.6;
export const fitSize = (str, maxW, size) => Math.min(size, Math.floor(maxW / (Math.max(1, str.length) * 0.6)));

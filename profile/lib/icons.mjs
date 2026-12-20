import * as si from 'simple-icons';

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const index = new Map();
for (const v of Object.values(si)) if (v && typeof v === 'object' && v.title && v.path) index.set(norm(v.title), v);

const ALIAS = { html: 'html5', js: 'javascript', node: 'nodejs', postgres: 'postgresql', tailwind: 'tailwindcss', ts: 'typescript', mongo: 'mongodb', vscode: 'visualstudiocode' };

// Simple line icons (24x24 grid) for logos that simple-icons does not have.
const LINE = {
  sql: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 11v5M8 8v.01M12 16v-5M12 13.5a2.5 2.5 0 0 1 5 0V16"/>',
  email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
};
const BRAND_HEX = { css: '1572B6' }; // official CSS3 blue
const LINE_COLOR = { sql: '4479A1' };
const LINE_ALIAS = { mail: 'email', gmail: 'email', 'e-mail': 'email' };

export function iconFor(name) {
  const k = norm(name);
  const lk = LINE_ALIAS[name.toLowerCase()] ?? name.toLowerCase();
  if (LINE[lk]) return { kind: 'line', inner: LINE[lk], color: LINE_COLOR[lk] };
  const hit = index.get(ALIAS[k] ?? k);
  if (hit) return { kind: 'brand', d: hit.path, color: BRAND_HEX[ALIAS[k] ?? k] ?? hit.hex };
  return null;
}

export function drawIcon(icon, x, y, size, color) {
  const s = size / 24;
  if (icon.kind === 'brand') return `<path transform="translate(${x} ${y}) scale(${s})" d="${icon.d}" fill="${color}"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icon.inner}</g>`;
}

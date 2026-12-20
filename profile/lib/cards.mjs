import { Svg } from './svg.mjs';
import { rng, seedFrom, r2, fit, wrap, shortHash, fmtNum, fmtDay, fmtFull, monthName, textWidth, fitSize } from './util.mjs';
import { textCells } from './pixfont.mjs';
import { iconFor, drawIcon } from './icons.mjs';
import { streaks } from './data.mjs';

// Official brand colour for a logo. In dark mode very dark brand colours are lightened so they stay visible.
function brandColor(theme, icon) {
  if (!icon?.color) return theme.sq[4];
  const n = parseInt(icon.color, 16);
  let [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  if (theme.name === 'dark' && 0.2126 * r + 0.7152 * g + 0.0722 * b < 90) [r, g, b] = [r, g, b].map((v) => Math.round(v + (255 - v) * 0.55));
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}
const sampleTag = (s, x, y) => s.txt('Sample data', x, y, { size: 12, anchor: 'end', fill: s.theme.muted });
const heading = (s, str, sub) => {
  s.rect(30, 30, 12, 12, { rx: 3, cls: 'l3' });
  s.txt(str, 52, 42, { size: 18, weight: 700 });
  if (sub) s.txt(sub, 52 + textWidth(str, 18) + 14, 42, { size: 13, fill: s.theme.muted });
};

// 1. Header ---------------------------------------------------------------
export function header({ theme, cfg, face }) {
  const W = 1280;
  const H = 420;
  const s = new Svg({
    w: W, h: H, theme, T: 14,
    title: `${cfg.shortName}: ${cfg.role}`,
    desc: `Profile header for ${cfg.username}. ${cfg.role}. ${cfg.location}.`,
  });
  const rand = rng(seedFrom('header:' + cfg.shortName));

  // Photo as a 40x40 grid of small rounded squares.
  const n = 40, pitch = 9, cell = 8, fx = 40, fy = 30;
  s.defs.push(`<pattern id="pe" x="${fx}" y="${fy}" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse"><rect width="${cell}" height="${cell}" rx="2" class="l0"/></pattern>`);
  s.add(`<rect x="${fx}" y="${fy}" width="${n * pitch}" height="${n * pitch}" fill="url(#pe)"/>`);
  const grid = face[theme.name];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const v = grid[y * n + x];
      if (!v) continue;
      s.rect(fx + x * pitch, fy + y * pitch, cell, cell, { rx: 2, cls: `f${v}`, anim: 'pop', delay: ((x + y) / (2 * n)) * 1.7 + rand() * 0.25 });
    }

  // Name on a contribution-style grid.
  const name = textCells(cfg.shortName);
  const pad = 3, rows = 9;
  const cols = name.cols + pad * 2;
  const gp = Math.min(22, Math.floor(800 / cols));
  const gap = Math.max(2, Math.round(gp * 0.2));
  const gc = gp - gap;
  const gridW = cols * gp - gap;
  const gx = 440 + Math.round((800 - gridW) / 2);
  const gy = Math.round((H - (rows * gp + 130)) / 2);
  s.defs.push(`<pattern id="pn" x="${gx}" y="${gy}" width="${gp}" height="${gp}" patternUnits="userSpaceOnUse"><rect width="${gc}" height="${gc}" rx="3" class="l0"/></pattern>`);
  s.add(`<rect x="${gx}" y="${gy}" width="${cols * gp}" height="${rows * gp}" fill="url(#pn)"/>`);

  const lit = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const isName = r >= 1 && r <= 7 && c >= pad && c < pad + name.cols && name.on.has(`${c - pad},${r - 1}`);
      const p = rand();
      const lvl = p < 0.5 ? 0 : p < 0.86 ? 1 : p < 0.97 ? 2 : 0;
      const x = gx + c * gp, y = gy + r * gp;
      if (lvl) s.rect(x, y, gc, gc, { rx: 3, cls: `l${lvl}`, anim: 'pop', delay: (c / cols) * 1.3 + rand() * 0.3 });
      if (isName) lit.push({ x, y, k: (c - pad) / name.cols });
    }
  // The name lights up left to right, then a soft light sweeps across it.
  for (const q of lit) s.rect(q.x, q.y, gc, gc, { rx: 3, cls: 'l4', anim: 'pop', delay: 0.8 + q.k * 1.2 });
  for (const q of lit) s.rect(q.x, q.y, gc, gc, { rx: 3, fill: '#ffffff', cls: 'sh', anim: 'sheen', delay: 2.3 + q.k * 1.1 });

  const tx = gx + pad * gp;
  const avail = W - 40 - tx;
  const roleY = gy + rows * gp + 56;
  s.txt(cfg.role, tx, roleY, { size: fitSize(cfg.role, avail, 30), weight: 700, anim: 'lit', delay: 1.0 });
  s.txt(cfg.location, tx, roleY + 38, { size: fitSize(cfg.location, avail, 20), fill: theme.muted, anim: 'lit', delay: 1.3 });
  return s;
}

// 2. About: git log --graph ------------------------------------------------
export function about({ theme, cfg }) {
  const items = cfg.about;
  const rowH = 62;
  const W = 1280;
  const H = 96 + items.length * rowH + 14;
  const s = new Svg({
    w: W, h: H, theme, T: 13,
    title: 'About me as a git log',
    desc: items.map((i) => `${i.date}: ${i.message}`).join('. '),
  });
  s.txt('$', 40, 46, { size: 18, weight: 700, fill: theme.sq[4] });
  s.txt('git log --graph --oneline', 40 + 2 * 10.8, 46, { size: 18, fill: theme.muted });
  const nx = 64;
  const y0 = 100;
  items.forEach((it, i) => {
    const y = y0 + i * rowH;
    const d = 0.5 + i * 0.5;
    if (i < items.length - 1) s.rect(nx - 2, y + 8, 4, rowH - 16, { cls: 'l2 top', anim: 'grow', delay: d + 0.25 });
    s.rect(nx - 8, y - 8, 16, 16, { rx: 4, cls: i === 0 ? 'l4' : 'l3', anim: 'pop', delay: d });
    const hash = shortHash(it.message, it.date);
    s.txt(hash, 100, y + 6, { size: 18, weight: 700, fill: theme.sq[4], anim: 'lit', delay: d + 0.1 });
    let mx = 100 + 7 * 10.8 + 18;
    if (i === 0) {
      s.txt('(HEAD -> main)', mx, y + 6, { size: 16, weight: 700, fill: theme.sq[3], anim: 'lit', delay: d + 0.15 });
      mx += 14 * 9.6 + 14;
    }
    s.txt(fit(it.message, Math.floor((1130 - mx) / 10.8)), mx, y + 6, { size: 18, anim: 'lit', delay: d + 0.2 });
    s.txt(it.date, W - 40, y + 5, { size: 15, anchor: 'end', fill: theme.muted, anim: 'lit', delay: d + 0.2 });
  });
  return s;
}

// 3. Stack ------------------------------------------------------------------
export function stack({ theme, cfg }) {
  const items = cfg.stack.slice(0, 16);
  const rows = Math.max(1, Math.ceil(items.length / 8));
  const W = 1280;
  const H = 80 + rows * 150 + 6;
  const s = new Svg({ w: W, h: H, theme, T: 13, title: 'Stack', desc: 'Tools I use: ' + items.join(', ') });
  heading(s, 'Stack');
  const x0 = Math.round((W - (8 * 150 - 22)) / 2);
  for (let i = 0; i < rows * 8; i++) {
    const x = x0 + (i % 8) * 150;
    const y = 70 + Math.floor(i / 8) * 150;
    if (i >= items.length) {
      s.rect(x, y, 128, 128, { rx: 14, fill: theme.sq[0], extra: 'opacity=".55"' });
      continue;
    }
    const name = items[i];
    const icon = iconFor(name);
    s.add(`<g ${s.an('flip', 0.3 + i * 0.16)}>`);
    s.rect(x, y, 128, 128, { rx: 14, fill: theme.sq[0], stroke: theme.border });
    if (icon) s.add(drawIcon(icon, x + 40, y + 24, 48, brandColor(theme, icon)));
    else s.txt(name.slice(0, 2).toUpperCase(), x + 64, y + 62, { size: 30, weight: 700, anchor: 'middle', fill: theme.sq[4] });
    s.txt(fit(name, 12), x + 64, y + 108, { size: 15, anchor: 'middle' });
    s.add('</g>');
  }
  return s;
}

// 4. Stats ------------------------------------------------------------------
export function stats({ theme, data }) {
  const W = 630, H = 330;
  const s = new Svg({
    w: W, h: H, theme, T: 12,
    title: 'GitHub stats',
    desc: Object.entries(data.totals).filter(([k]) => k !== 'followers').map(([k, v]) => `${v} ${k}`).join(', '),
  });
  heading(s, 'Stats');
  if (data.sample) sampleTag(s, W - 30, 42);
  const cols = [['commits', 'Commits'], ['prs', 'PRs'], ['issues', 'Issues'], ['stars', 'Stars'], ['repos', 'Repos']];
  const max = Math.max(...cols.map(([k]) => data.totals[k]), 1);
  const MAXB = 6, size = 24, step = 28, base = 270;
  cols.forEach(([k, label], c) => {
    const v = data.totals[k];
    // Log scale, so small numbers still show at least one block.
    const blocks = v > 0 ? Math.max(1, Math.round((Math.log(v + 1) / Math.log(max + 1)) * MAXB)) : 0;
    const cx = 30 + 114 * (c + 0.5);
    for (let i = 0; i < MAXB; i++) s.rect(cx - size / 2, base - size - i * step, size, size, { rx: 4, cls: 'l0' });
    for (let i = 0; i < blocks; i++) {
      const f = blocks > 1 ? i / (blocks - 1) : 1;
      const lvl = i === blocks - 1 && blocks > 1 ? 4 : f < 0.34 ? 1 : f < 0.67 ? 2 : 3;
      s.rect(cx - size / 2, base - size - i * step, size, size, { rx: 4, cls: `l${lvl}`, anim: 'drop', delay: 0.3 + c * 0.18 + i * 0.07 });
    }
    const top = base - Math.max(blocks, 0) * step;
    s.txt(fmtNum(v), cx, top - 6, { size: 18, weight: 700, anchor: 'middle', anim: 'lit', delay: 0.5 + c * 0.18 + blocks * 0.07 });
    s.txt(label, cx, base + 28, { size: 13, anchor: 'middle', fill: theme.muted });
  });
  return s;
}

// 5. Languages ----------------------------------------------------------------
export function languages({ theme, data }) {
  const W = 630, H = 330;
  const total = data.languages.reduce((a, l) => a + l.size, 0);
  // Round to whole percent with the largest-remainder method so the grid has exactly 100 squares.
  let list = data.languages.slice(0, 4).map((l) => ({ name: l.name, exact: total ? (l.size / total) * 100 : 0 }));
  const rest = total ? 100 - list.reduce((a, l) => a + l.exact, 0) : 0;
  if (rest > 0.5) list.push({ name: 'Other', exact: rest, other: true });
  list.forEach((l) => (l.n = Math.floor(l.exact)));
  let left = (total ? 100 : 0) - list.reduce((a, l) => a + l.n, 0);
  [...list].sort((a, b) => (b.exact % 1) - (a.exact % 1)).slice(0, Math.max(0, left)).forEach((l) => l.n++);
  const shade = [3, 4, 2, 1];
  const s = new Svg({
    w: W, h: H, theme, T: 12,
    title: 'Languages',
    desc: list.length ? list.map((l) => `${l.name} ${l.n}%`).join(', ') : 'No language data yet',
  });
  heading(s, 'Languages');
  if (data.sample) sampleTag(s, W - 30, 42);
  const p = 24, c = 20, gx = 34, gy = 66;
  s.defs.push(`<pattern id="pl" x="${gx}" y="${gy}" width="${p}" height="${p}" patternUnits="userSpaceOnUse"><rect width="${c}" height="${c}" rx="4" class="l0"/></pattern>`);
  s.add(`<rect x="${gx}" y="${gy}" width="${10 * p}" height="${10 * p}" fill="url(#pl)"/>`);
  let k = 0;
  list.forEach((l, li) => {
    const cls = l.other ? null : `l${shade[li] ?? 1}`;
    for (let i = 0; i < l.n; i++, k++) {
      const x = gx + (k % 10) * p, y = gy + Math.floor(k / 10) * p;
      if (cls) s.rect(x, y, c, c, { rx: 4, cls, anim: 'pop', delay: 0.2 + k * 0.018 });
      else s.rect(x, y, c, c, { rx: 4, fill: theme.border, anim: 'pop', delay: 0.2 + k * 0.018 });
    }
  });
  if (!list.length) s.txt('No language data yet', 330, 130, { size: 15, fill: theme.muted });
  list.forEach((l, i) => {
    const y = 100 + i * 42;
    const delay = 0.4 + i * 0.25;
    if (l.other) s.rect(330, y - 12, 14, 14, { rx: 3, fill: theme.border, anim: 'pop', delay });
    else s.rect(330, y - 12, 14, 14, { rx: 3, cls: `l${shade[i] ?? 1}`, anim: 'pop', delay });
    s.txt(fit(l.name, 14), 354, y, { size: 16, weight: 700, anim: 'lit', delay });
    s.txt(`${l.n}%`, W - 30, y, { size: 16, anchor: 'end', fill: theme.muted, anim: 'lit', delay });
  });
  return s;
}

// 6. Streak ---------------------------------------------------------------------
export function streak({ theme, data }) {
  const W = 1280, H = 300;
  const weeks = data.calendar.weeks;
  const days = weeks.flat();
  const st = streaks(days);
  const s = new Svg({
    w: W, h: H, theme, T: 14,
    title: 'Contribution graph and streaks',
    desc: `${data.calendar.total} contributions in the past year. Current streak ${st.current.len} days. Longest streak ${st.longest.len} days.`,
  });
  heading(s, 'Contributions', 'past year');
  if (data.sample) sampleTag(s, 860, 42);

  const p = 15, c = 12, gx = 36, gy = 96;
  const longest = new Set();
  if (st.longest.len) days.forEach((d) => d.date >= st.longest.start && d.date <= st.longest.end && longest.add(d.date));

  const marks = [];
  weeks.forEach((w, wi) => {
    const m = monthName(w[0].date);
    if (m !== marks.at(-1)?.m && wi < weeks.length - 2) marks.push({ m, wi });
  });
  if (marks.length > 1 && marks[1].wi < 3) marks.shift();
  marks.forEach(({ m, wi }) => s.txt(m, gx + wi * p, gy - 12, { size: 11, fill: theme.muted }));
  weeks.forEach((w, wi) => {
    w.forEach((d) => {
      const di = new Date(d.date + 'T00:00:00Z').getUTCDay();
      const x = gx + wi * p, y = gy + di * p;
      if (d.level === 0) s.rect(x, y, c, c, { rx: 3, cls: 'l0' });
      else s.rect(x, y, c, c, { rx: 3, cls: `l${d.level}`, anim: 'pop', delay: wi * 0.02 });
    });
  });
  // The longest streak lights up one day at a time.
  const stepT = Math.min(0.05, 1.8 / Math.max(1, longest.size));
  let k = 0;
  weeks.forEach((w, wi) =>
    w.forEach((d) => {
      if (!longest.has(d.date)) return;
      const di = new Date(d.date + 'T00:00:00Z').getUTCDay();
      s.rect(gx + wi * p - 0.5, gy + di * p - 0.5, c + 1, c + 1, { rx: 3, cls: 'l4', stroke: theme.text, sw: 1.4, anim: 'pop', delay: 1.4 + k++ * stepT });
    })
  );

  // Legend.
  const ly = gy + 7 * p + 30;
  s.txt('Less', gx, ly + 10, { size: 12, fill: theme.muted });
  for (let i = 0; i < 5; i++) s.rect(gx + 40 + i * 17, ly, 12, 12, { rx: 3, cls: `l${i}` });
  s.txt('More', gx + 40 + 5 * 17 + 6, ly + 10, { size: 12, fill: theme.muted });
  s.rect(gx + 250, ly, 12, 12, { rx: 3, cls: 'l4', stroke: theme.text, sw: 1.4 });
  s.txt('Longest streak', gx + 270, ly + 10, { size: 12, fill: theme.muted });

  // Numbers beside the graph.
  s.add(`<rect x="880" y="40" width="1" height="220" fill="${theme.border}"/>`);
  const range = (a, b) => (a && b ? (a === b ? fmtFull(a) : `${fmtDay(a)} - ${fmtFull(b)}`) : 'No streak yet');
  const first = days[0]?.date, last = days[days.length - 1]?.date;
  const blocks = [
    ['Total contributions', fmtNum(data.calendar.total), first && last ? `${fmtFull(first)} - ${fmtFull(last)}` : ''],
    ['Current streak', `${st.current.len} ${st.current.len === 1 ? 'day' : 'days'}`, range(st.current.start, st.current.end)],
    ['Longest streak', `${st.longest.len} ${st.longest.len === 1 ? 'day' : 'days'}`, range(st.longest.start, st.longest.end)],
  ];
  blocks.forEach(([label, big, date], i) => {
    const y = 62 + i * 76;
    const d = 0.4 + i * 0.35;
    s.txt(label, 912, y, { size: 13, fill: theme.muted, anim: 'lit', delay: d });
    s.txt(big, 912, y + 32, { size: 32, weight: 700, fill: theme.sq[4], anim: 'lit', delay: d + 0.1 });
    s.txt(fit(date, 40), 912, y + 54, { size: 12, fill: theme.muted, anim: 'lit', delay: d + 0.2 });
  });
  return s;
}

// 7. Projects ---------------------------------------------------------------------
export function projectsHeading({ theme, cfg }) {
  const W = 1280, H = 96;
  const s = new Svg({ w: W, h: H, theme, T: 12, title: 'Projects', desc: 'Things I have built.' });
  s.rect(40, 34, 18, 18, { rx: 4, cls: 'l3', anim: 'pop', delay: 0.1 });
  s.txt('Projects', 72, 52, { size: 28, weight: 700, anim: 'lit', delay: 0.2 });
  s.txt(`${cfg.projects.length} ${cfg.projects.length === 1 ? 'app' : 'apps'} I have built`, 72, 76, { size: 14, fill: theme.muted, anim: 'lit', delay: 0.3 });
  const rand = rng(seedFrom('projects'));
  for (let i = 0; i < 18; i++) {
    const h = 1 + Math.floor(rand() * 4);
    for (let j = 0; j < h; j++)
      s.rect(W - 40 - 18 * 17 + i * 17, 70 - j * 17, 14, 14, { rx: 3, cls: `l${Math.min(4, j + 1)}`, anim: 'pop', delay: 0.2 + i * 0.07 + j * 0.05 });
  }
  return s;
}

export function projectCard({ theme, cfg }, idx) {
  const p = cfg.projects[idx];
  const W = 630, H = 214;
  const s = new Svg({ w: W, h: H, theme, T: 12 + (idx % 2), title: p.name, desc: `${p.name}: ${p.description} Language: ${p.language}. Tags: ${p.tags.join(', ')}.` });
  // A small unique square pattern per repo.
  const rand = rng(seedFrom(p.name));
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) {
      const v = rand();
      const l = v < 0.3 ? 0 : v < 0.55 ? 1 : v < 0.8 ? 2 : 3;
      const x = W - 30 - 4 * 13 + c * 13, y = 28 + r * 13;
      if (l) s.rect(x, y, 10, 10, { rx: 2, cls: `l${l}`, anim: 'pop', delay: 0.3 + (r + c) * 0.08 });
      else s.rect(x, y, 10, 10, { rx: 2, cls: 'l0' });
    }
  s.txt(fit(p.name, 28), 30, 56, { size: 24, weight: 700, anim: 'lit', delay: 0.2 });
  wrap(p.description, 62, 3).forEach((line, i) => s.txt(line, 30, 92 + i * 22, { size: 14, fill: theme.muted, anim: 'lit', delay: 0.4 + i * 0.15 }));
  const by = H - 56;
  s.rect(30, by + 7, 12, 12, { rx: 3, cls: 'l3', anim: 'pop', delay: 0.9 });
  s.txt(p.language, 50, by + 18, { size: 13, weight: 700, anim: 'lit', delay: 0.9 });
  let x = 50 + textWidth(p.language, 13) + 22;
  p.tags.slice(0, 3).forEach((t, i) => {
    const w = textWidth(t, 12) + 20;
    if (x + w > W - 24) return;
    s.add(`<g ${s.an('pop', 1.1 + i * 0.15)}>`);
    s.rect(x, by, w, 26, { rx: 5, fill: theme.sq[0], stroke: theme.border });
    s.txt(t, x + w / 2, by + 17.5, { size: 12, anchor: 'middle' });
    s.add('</g>');
    x += w + 8;
  });
  return s;
}

// 8. Links ------------------------------------------------------------------------
export function linkCard({ theme, cfg }, idx) {
  const l = cfg.links[idx];
  const wide = cfg.links.length <= 2;
  const W = wide ? 630 : 300, H = 112;
  const s = new Svg({ w: W, h: H, theme, T: 12, title: l.label, desc: `${l.label}: ${l.handle ?? l.url}` });
  const icon = iconFor(l.label);
  s.add(`<g ${s.an('flip', 0.15 + idx * 0.15)}>`);
  s.rect(26, 28, 56, 56, { rx: 12, fill: theme.sq[0], stroke: theme.border });
  if (icon) s.add(drawIcon(icon, 40, 42, 28, theme.sq[4]));
  else s.txt(l.label.slice(0, 2).toUpperCase(), 54, 64, { size: 20, weight: 700, anchor: 'middle', fill: theme.sq[4] });
  s.add('</g>');
  const maxChars = Math.floor((W - 106 - 40) / 7.8);
  s.txt(fit(l.label, 16), 102, 54, { size: 20, weight: 700, anim: 'lit', delay: 0.3 + idx * 0.15 });
  if (l.handle) s.txt(fit(l.handle, maxChars), 102, 78, { size: 13, fill: theme.muted, anim: 'lit', delay: 0.4 + idx * 0.15 });
  [0, 1, 2].forEach((i) => s.rect(W - 26 - (i + 1) * 12, H - 28, 9, 9, { rx: 2, cls: `l${i + 1}`, anim: 'pop', delay: 0.5 + idx * 0.15 + i * 0.1 }));
  return s;
}

// 9. Footer -----------------------------------------------------------------------
export function footer({ theme }) {
  const W = 1280, H = 160;
  const s = new Svg({ w: W, h: H, theme, T: 10, title: 'git push origin main', desc: 'Everything up-to-date.' });
  const cmd = '$ git push origin main';
  [...cmd].forEach((ch, i) => {
    if (ch === ' ') return;
    s.txt(ch, 40 + i * 13.2, 52, { size: 22, weight: i === 0 ? 700 : 400, fill: i === 0 ? theme.sq[4] : theme.text, anim: 'lit', delay: 0.2 + i * 0.035 });
  });
  const N = 48;
  for (let i = 0; i < N; i++) {
    const x = 40 + i * 22;
    s.rect(x, 78, 18, 18, { rx: 4, cls: 'l0' });
    s.rect(x, 78, 18, 18, { rx: 4, cls: i > N - 6 ? 'l4' : i > N * 0.5 ? 'l3' : 'l2', anim: 'pop', delay: 1.1 + i * 0.02 });
  }
  s.txt('100%', 40 + N * 22 + 14, 94, { size: 18, weight: 700, fill: theme.sq[4], anim: 'lit', delay: 2.1 });
  s.rect(40, 118, 12, 12, { rx: 3, cls: 'l3', anim: 'pop', delay: 2.2 });
  s.txt('Everything up-to-date', 62, 130, { size: 20, anim: 'lit', delay: 2.3 });
  return s;
}

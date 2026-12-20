import { readFile } from 'node:fs/promises';
import { rng, seedFrom } from './util.mjs';

const iso = (d) => d.toISOString().slice(0, 10);

// Longest and current streak from a flat list of { date, count } days.
export function streaks(days) {
  let best = { len: 0, start: null, end: null };
  let run = { len: 0, start: null };
  const list = days.filter((d) => d.date <= iso(new Date()));
  for (const d of list) {
    if (d.count > 0) {
      if (!run.len) run.start = d.date;
      run.len++;
      if (run.len > best.len) best = { len: run.len, start: run.start, end: d.date };
    } else run = { len: 0, start: null };
  }
  // Current streak: walk back from the last day (today may still be empty).
  let i = list.length - 1;
  if (i >= 0 && list[i].count === 0) i--;
  let cur = { len: 0, start: null, end: null };
  while (i >= 0 && list[i].count > 0) {
    cur = { len: cur.len + 1, start: list[i].date, end: cur.end ?? list[i].date };
    i--;
  }
  return { longest: best, current: cur };
}

function sampleData(login) {
  const rand = rng(seedFrom('sample:' + login));
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 364 - end.getUTCDay());
  const weeks = [];
  let total = 0;
  for (let d = new Date(start), w = []; d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const active = rand() < 0.45;
    const count = active ? 1 + Math.floor(rand() ** 2 * 9) : 0;
    total += count;
    const level = count === 0 ? 0 : count < 3 ? 1 : count < 5 ? 2 : count < 8 ? 3 : 4;
    w.push({ date: iso(d), count, level });
    if (d.getUTCDay() === 6 || iso(d) === iso(end)) {
      weeks.push(w);
      w = [];
    }
  }
  return {
    sample: true,
    totals: { commits: 312, prs: 18, issues: 7, stars: 2, repos: 6, followers: 3 },
    calendar: { total, weeks },
    languages: [
      { name: 'JavaScript', size: 62 },
      { name: 'Python', size: 24 },
      { name: 'HTML', size: 9 },
      { name: 'CSS', size: 5 },
    ],
  };
}

export async function loadData(root, login) {
  try {
    const j = JSON.parse(await readFile(new URL('profile/data/github.json', root), 'utf8'));
    if (!j.calendar?.weeks?.length) throw new Error('empty');
    return { ...j, sample: false };
  } catch {
    return sampleData(login);
  }
}

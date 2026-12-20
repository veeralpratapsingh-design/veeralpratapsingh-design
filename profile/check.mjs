// Checks every card: valid XML, GitHub-safe (no scripts or outside files), and drawable.
import { readdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';

const dir = new URL('./cards/', import.meta.url);
const files = (await readdir(dir)).filter((f) => f.endsWith('.svg')).sort();
const banned = [
  [/<script/i, 'contains <script>'],
  [/<foreignObject/i, 'contains <foreignObject>'],
  [/\son[a-z]+\s*=/i, 'contains an event handler'],
  [/(href|src)\s*=\s*["'](?!data:|#)/i, 'links to an outside file'],
  [/url\(\s*["']?(?!data:|#)/i, 'uses url() to an outside file'],
  [/@import/i, 'uses @import'],
];
let bad = 0;
for (const f of files) {
  const svg = await readFile(new URL(f, dir), 'utf8');
  const problems = banned.filter(([re]) => re.test(svg)).map(([, msg]) => msg);
  if (!/^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(svg)) problems.push('does not start with an <svg> element');
  if (!/<title id="t">.+<\/title>/.test(svg)) problems.push('has no title (alt text)');
  if (!/@media \(prefers-reduced-motion:reduce\)/.test(svg)) problems.push('has no reduced-motion rule');
  if (!/font-family:'JetBrains Mono'/.test(svg)) problems.push('is missing the embedded font');
  try {
    const m = await sharp(Buffer.from(svg)).metadata(); // fails if the XML is malformed
    const w = Number(svg.match(/ width="(\d+)"/)[1]);
    if (m.width !== w) problems.push(`size mismatch (${m.width} vs ${w})`);
  } catch (e) {
    problems.push('could not be parsed: ' + e.message);
  }
  if (Buffer.byteLength(svg) > 900_000) problems.push('is larger than 900 KB');
  if (problems.length) {
    bad++;
    console.log(`FAIL ${f}: ${problems.join('; ')}`);
  }
}
console.log(bad ? `${bad} of ${files.length} cards have problems.` : `All ${files.length} cards are valid.`);
process.exit(bad ? 1 : 0);

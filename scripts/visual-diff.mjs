// Compares two folders of rendered pages (before and after a change) and shows
// only the pages that moved: before, after and the changed pixels side by side.
//
//   node scripts/visual-diff.mjs <before-dir> <after-dir> <out-dir>
//
// Writes <out-dir>/<page>.png for each changed page and <out-dir>/report.md.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const [before, after, out] = process.argv.slice(2);
if (!before || !after || !out) { console.error('usage: visual-diff.mjs <before-dir> <after-dir> <out-dir>'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const pngs = (d) => new Set(fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.png')) : []);
const a = pngs(before), b = pngs(after);
const read = (f) => PNG.sync.read(fs.readFileSync(f));
const changed = [], added = [...b].filter((f) => !a.has(f)).sort(), removed = [...a].filter((f) => !b.has(f)).sort();

// Pad an image onto a canvas of the given size, white elsewhere.
function pad(img, w, h) {
  if (img.width === w && img.height === h) return img;
  const p = new PNG({ width: w, height: h }); p.data.fill(255);
  PNG.bitblt(img, p, 0, 0, img.width, img.height, 0, 0);
  return p;
}

for (const f of [...a].filter((x) => b.has(x)).sort()) {
  const x = read(path.join(before, f)), y = read(path.join(after, f));
  const w = Math.max(x.width, y.width), h = Math.max(x.height, y.height);
  const px = pad(x, w, h), py = pad(y, w, h), diff = new PNG({ width: w, height: h });
  const n = pixelmatch(px.data, py.data, diff.data, w, h, { threshold: 0.1, alpha: 0.2 });
  const share = n / (w * h);
  if (n === 0 && x.width === y.width && x.height === y.height) continue;
  if (share < 0.0001 && x.width === y.width && x.height === y.height) continue; // anti-aliasing noise
  const gap = 24, sheet = new PNG({ width: w * 3 + gap * 2, height: h }); sheet.data.fill(255);
  PNG.bitblt(px, sheet, 0, 0, w, h, 0, 0);
  PNG.bitblt(py, sheet, 0, 0, w, h, w + gap, 0);
  PNG.bitblt(diff, sheet, 0, 0, w, h, (w + gap) * 2, 0);
  fs.writeFileSync(path.join(out, f), PNG.sync.write(sheet));
  changed.push({ f, pct: (share * 100).toFixed(2), size: x.width !== y.width || x.height !== y.height });
}

const lines = ['## Visual changes', ''];
if (!changed.length && !added.length && !removed.length) lines.push('No page changed.');
else {
  lines.push(`${changed.length} page(s) changed, ${added.length} new, ${removed.length} removed. Each changed page is saved as before | after | changed pixels.`, '');
  for (const c of changed) lines.push(`- ${c.f.replace(/\.png$/, '')}: ${c.pct}% of the page${c.size ? ', page size changed' : ''}`);
  for (const f of added) lines.push(`- ${f.replace(/\.png$/, '')}: new page`);
  for (const f of removed) lines.push(`- ${f.replace(/\.png$/, '')}: removed`);
}
fs.writeFileSync(path.join(out, 'report.md'), lines.join('\n') + '\n');
console.log(lines.join('\n'));

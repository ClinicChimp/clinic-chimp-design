#!/usr/bin/env node
// Render one document to PDF, plus the HTML it was built from and a PNG of each page.
//   node scripts/render.mjs <content.json> [--crop] [--out dir]
// content.json: { "template": "a4", "brand": "mypod", "slug": "...", "data": { ... } }
// Exit code 1 when a layout check fails: fix the content (shorter text, another page), never the styles.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
import Mustache from 'mustache';
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire('/opt/node-tools/')('playwright')); }

const args = process.argv.slice(2); const file = args.find(a => !a.startsWith('--') && a.endsWith('.json'));
if (!file) { console.error('usage: render.mjs <content.json> [--crop] [--out dir]'); process.exit(2); }
const crop = args.includes('--crop'); const outDir = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(root, 'out');
const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
const formats = JSON.parse(fs.readFileSync(path.join(root, 'system/formats.json'), 'utf8'));
const tpl = fs.readFileSync(path.join(root, 'templates', doc.template + '.html'), 'utf8');
const fmtKey = doc.format || (tpl.match(/<!-- format: ([a-z0-9-]+)/) || [])[1];
const fmt = formats[fmtKey]; if (!fmt) throw new Error('Unknown format: ' + fmtKey);
const brandDir = path.join(root, 'brands', doc.brand);
const brand = JSON.parse(fs.readFileSync(path.join(brandDir, 'brand.json'), 'utf8'));

const mime = p => ({ '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' })[path.extname(p).toLowerCase()];
const dataUri = p => `data:${mime(p)};base64,${fs.readFileSync(p).toString('base64')}`;
const findImage = (v, sub) => { for (const p of [path.resolve(path.dirname(file), v), path.join(brandDir, 'images', sub, v), path.join(brandDir, 'images', v)]) if (fs.existsSync(p)) return p; throw new Error(`Image not found: ${v}`); };
brand.logoUri = brand.logo ? dataUri(path.join(brandDir, brand.logo)) : null;
brand.logoReverseUri = brand.logoReverse ? dataUri(path.join(brandDir, brand.logoReverse)) : null;
for (const r of brand.regions || []) r.clinics.forEach((c, i) => { c.last = i === r.clinics.length - 1; });

// Keys a block partial may read. Missing ones are set to null so Mustache never borrows a value from the page or document.
const KEYS = ['heading', 'eyebrow', 'label', 'title', 'subtitle', 'text', 'note', 'value', 'caption', 'image', 'icon', 'alt', 'height', 'items', 'paragraphs',
  'columns', 'lead', 'kind', 'sub', 'total', 'rows', 'groups', 'tag', 'code', 'name', 'price', 'source', 'vertical', 'ruled', 'stack', 'do', 'dont', 'call',
  'left', 'right', 'divided', 'blocks', 'bottom', 'hasBottom', 'cols', 'count'];
const TYPES = ['prose', 'hero', 'facts', 'chips', 'split', 'callout', 'features', 'steps', 'timeline', 'actions', 'stat', 'list', 'defs', 'pricing', 'medicare', 'pair', 'clinics', 'cta'];
const prep = (o, inBlock) => {
  if (Array.isArray(o)) return o.forEach(x => prep(x, inBlock));
  if (!o || typeof o !== 'object') return;
  if (typeof o.type === 'string') {
    if (!TYPES.includes(o.type)) throw new Error(`Unknown block type "${o.type}". Use one of: ${TYPES.join(', ')}`);
    for (const t of TYPES) o['is_' + t] = o.type === t;
    o.count ??= o.type === 'actions' ? ['do', 'dont', 'call'].filter(k => o[k]).length : (o.items || []).length;
    o.cols ??= 2; inBlock = true;
  }
  if (Array.isArray(o.blocks) || Array.isArray(o.bottom)) inBlock = true; // pages and DL panels
  for (const [k, v] of Object.entries(o)) {
    if ((k === 'image' || k === 'icon') && typeof v === 'string' && !v.startsWith('data:')) o[k] = dataUri(findImage(v, k === 'icon' ? 'icons' : ''));
    if (Array.isArray(v)) o['has' + k[0].toUpperCase() + k.slice(1)] = v.length > 0;
    prep(v, inBlock);
  }
  if (inBlock) for (const k of KEYS) if (!(k in o)) o[k] = null;
};
const data = structuredClone(doc.data);
if (data.pages) data.pages.forEach((p, i) => { p.first = i === 0; p.last = i === data.pages.length - 1; });
prep(data, false);

const partials = {}; const bdir = path.join(root, 'templates/blocks');
for (const f of fs.readdirSync(bdir)) partials[path.basename(f, '.html')] = fs.readFileSync(path.join(bdir, f), 'utf8');
const body = Mustache.render(tpl.replace(/<!--[\s\S]*?-->/, ''), { ...data, brand }, partials);

const fontDir = path.dirname(require.resolve(brand.font.package + '/package.json')) + '/files';
const fonts = brand.font.weights.map(w => `@font-face{font-family:"${brand.font.family}";font-weight:${w};src:url(${dataUri(`${fontDir}/${brand.font.file}-latin-${w}-normal.woff2`)}) format("woff2")}`).join('\n');
const W = fmt.width + 2 * fmt.bleed, H = fmt.height + 2 * fmt.bleed;
const html = `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><title>${doc.slug}</title><style>
${fonts}
@page{size:${W}mm ${H}mm;margin:0}
:root{--trim-w:${fmt.width}mm;--trim-h:${fmt.height}mm;--bleed:${fmt.bleed}mm;--margin:${fmt.margin}mm}
${fs.readFileSync(path.join(root, 'system/core.css'), 'utf8')}
${fs.readFileSync(path.join(brandDir, 'brand.css'), 'utf8')}
</style></head><body>${body}</body></html>`;

fs.mkdirSync(outDir, { recursive: true });
const base = path.join(outDir, doc.slug);
fs.writeFileSync(base + '.html', html);
const browser = await chromium.launch(); const page = await browser.newPage({ deviceScaleFactor: 2 });
await page.setContent(html, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready);
if (crop && fmt.bleed) await page.evaluate(b => { for (const s of document.querySelectorAll('.cc-sheet')) for (const [x, y] of [[0,0],[1,0],[0,1],[1,1]]) for (const h of [true, false]) { const m = document.createElement('i'); m.className = 'cc-crop'; Object.assign(m.style, h ? { width: (b - 1) + 'mm', height: '0.25pt', [x ? 'right' : 'left']: 0, [y ? 'bottom' : 'top']: b + 'mm' } : { height: (b - 1) + 'mm', width: '0.25pt', [y ? 'bottom' : 'top']: 0, [x ? 'right' : 'left']: b + 'mm' }); s.appendChild(m); } }, fmt.bleed);

// Layout checks.
const problems = await page.evaluate(() => {
  const out = [];
  document.querySelectorAll('.cc-sheet').forEach((s, i) => {
    for (const box of s.querySelectorAll('.cc-safe, .cc-panel-col')) {
      const r = box.getBoundingClientRect(); const pad = parseFloat(getComputedStyle(box).paddingBottom);
      for (const el of box.querySelectorAll('*')) { const e = el.getBoundingClientRect();
        if (e.width && e.height && (e.bottom > r.bottom - pad + 1 || e.right > r.right + 1)) { out.push(`page ${i + 1}: content runs past the bottom or edge (${(el.innerText || el.tagName).trim().slice(0, 60)}...)`); break; } }
    }
    for (const el of s.querySelectorAll('*')) if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow === 'hidden' && !el.classList.contains('cc-sheet')) out.push(`page ${i + 1}: text is cut off`);
  });
  const t = document.body.innerText;
  if (/\[\[|\{\{|lorem ipsum|\bTODO\b|\bTBC\b/i.test(t)) out.push('placeholder text left in the document');
  if (/—|–/.test(t)) out.push('em or en dash found (house style uses a hyphen)');
  if (/\bpodiatrist|\bpodiatry/.test(t.replace(/myPod/g, ''))) out.push('"Podiatrist" or "Podiatry" not capitalised');
  if (/!/.test(t)) out.push('exclamation mark found (not used in house style)');
  return [...new Set(out)].slice(0, 20);
});
await page.pdf({ path: base + '.pdf', width: W + 'mm', height: H + 'mm', printBackground: true, preferCSSPageSize: true });
let n = 0; for (const s of await page.locator('.cc-sheet').all()) await s.screenshot({ path: `${base}-p${++n}.png` });
await browser.close();
console.log(`${doc.slug}: ${n} page(s), ${fmt.label} -> ${base}.pdf`);
if (problems.length) { console.error('CHECK FAILED:\n - ' + problems.join('\n - ')); process.exit(1); }
console.log('checks passed');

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

const mime = p => ({ '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf' })[path.extname(p).toLowerCase()];
const dataUri = p => `data:${mime(p)};base64,${fs.readFileSync(p).toString('base64')}`;
const findImage = (v, sub) => { for (const p of [path.resolve(path.dirname(file), v), path.join(brandDir, 'images', sub, v), path.join(brandDir, 'images', v)]) if (fs.existsSync(p)) return p; throw new Error(`Image not found: ${v}`); };
brand.logoUri = brand.logo ? dataUri(path.join(brandDir, brand.logo)) : null;
brand.logoReverseUri = brand.logoReverse ? dataUri(path.join(brandDir, brand.logoReverse)) : null;
for (const r of brand.regions || []) r.clinics.forEach((c, i) => { c.last = i === r.clinics.length - 1; });

// Keys a block partial may read. Missing ones are set to null so Mustache never borrows a value from the page or document.
const KEYS = ['num', 'heading', 'eyebrow', 'label', 'title', 'subtitle', 'text', 'note', 'value', 'caption', 'image', 'icon', 'alt', 'height', 'items', 'paragraphs',
  'columns', 'lead', 'kind', 'sub', 'total', 'rows', 'groups', 'tag', 'code', 'name', 'price', 'source', 'vertical', 'ruled', 'stack', 'do', 'dont', 'call',
  'left', 'right', 'divided', 'blocks', 'bottom', 'hasBottom', 'cols', 'count'];
const TYPES = ['prose', 'hero', 'facts', 'chips', 'split', 'callout', 'features', 'steps', 'timeline', 'actions', 'stat', 'list', 'defs', 'pricing', 'medicare', 'pair', 'clinics', 'cta', 'swatches', 'specimen'];
const prep = (o, inBlock) => {
  if (Array.isArray(o)) return o.forEach(x => prep(x, inBlock));
  if (!o || typeof o !== 'object') return;
  if (typeof o.type === 'string') {
    if (!TYPES.includes(o.type)) throw new Error(`Unknown block type "${o.type}". Use one of: ${TYPES.join(', ')}`);
    for (const t of TYPES) o['is_' + t] = o.type === t;
    o.count ??= o.type === 'actions' ? ['do', 'dont', 'call'].filter(k => o[k]).length : (o.items || []).length;
    o.cols ??= 2; inBlock = true;
  }
  if ((Array.isArray(o.blocks) || Array.isArray(o.bottom)) && !('first' in o)) inBlock = true; // DL panels (not A4 pages, which read the document's title)
  for (const [k, v] of Object.entries(o)) {
    if ((k === 'image' || k === 'icon') && typeof v === 'string' && !v.startsWith('data:')) o[k] = dataUri(findImage(v, k === 'icon' ? 'icons' : ''));
    if (Array.isArray(v)) o['has' + k[0].toUpperCase() + k.slice(1)] = v.length > 0;
    prep(v, inBlock);
  }
  if (inBlock) for (const k of KEYS) if (!(k in o)) o[k] = null;
};
const data = structuredClone(doc.data);
if (data.pages) data.pages.forEach((p, i) => { p.first = i === 0; p.last = i === data.pages.length - 1; p.number = i + 1; p.pageCount = data.pages.length; });
// *word* in a title becomes the accent (italic serif in the editorial style).
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
data.titleHtml = esc(data.title || '').replace(/\*([^*]+)\*/g, '<em>$1</em>'); data.docTitle = (data.title || '').replace(/\*/g, '');
// Number the headed sections in reading order (shown as 01, 02 in the editorial style).
let sec = 0; const number = o => { if (Array.isArray(o)) return o.forEach(number); if (!o || typeof o !== 'object') return; if (o.type && o.heading) o.num ??= String(++sec).padStart(2, '0'); for (const v of Object.values(o)) number(v); };
number(data.pages || [data.inside, data.outside]);
prep(data, false);

const partials = {}; const bdir = path.join(root, 'templates/blocks');
for (const f of fs.readdirSync(bdir)) partials[path.basename(f, '.html')] = fs.readFileSync(path.join(bdir, f), 'utf8');
const body = Mustache.render(tpl.replace(/<!--[\s\S]*?-->/, ''), { ...data, brand }, partials);

const faces = [brand.font, ...(brand.displayFont ? [brand.displayFont] : [])];
// A font is either a @fontsource package, or the clinic's own files in brands/<brand>/fonts ({ "files": { "400": "Name-Regular.woff2", "400italic": ... } }).
const fonts = faces.flatMap(f => {
  if (f.files) return Object.entries(f.files).map(([k, file]) => `@font-face{font-family:"${f.family}";font-weight:${parseInt(k)};font-style:${k.includes('italic') ? 'italic' : 'normal'};src:url(${dataUri(path.join(brandDir, 'fonts', file))})}`);
  const dir = path.dirname(require.resolve(f.package + '/package.json')) + '/files';
  return f.weights.flatMap(w => (f.italic ? ['normal', 'italic'] : ['normal']).map(st => `@font-face{font-family:"${f.family}";font-weight:${w};font-style:${st};src:url(${dataUri(`${dir}/${f.file}-latin-${w}-${st}.woff2`)}) format("woff2")}`)); }).join('\n');
// Colours: shared base, then the brand's swatch set (or the document's own choice), then the brand's own overrides.
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const swatchName = doc.swatch || brand.swatch || 'clinic-chimp-teal';
const swatch = swatchName === 'custom' ? {} : readJson(path.join(root, 'system/swatches', swatchName + '.json')).colours;
const { _note, ...baseColours } = readJson(path.join(root, 'system/swatches/_base.json'));
const vars = { ...baseColours, ...swatch, ...(doc.swatch ? {} : brand.colours || {}) };
vars['cta-bg'] ??= vars.brand;
const brandCss = `:root{--font:"${brand.font.family}";--font-display:"${(brand.displayFont || brand.font).family}";${Object.entries(vars).map(([k, v]) => `--${k}:${v}`).join(';')}}`;
const W = fmt.width + 2 * fmt.bleed, H = fmt.height + 2 * fmt.bleed;
const html = `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><title>${doc.slug}</title><style>
${fonts}
@page{size:${W}mm ${H}mm;margin:0}
:root{--trim-w:${fmt.width}mm;--trim-h:${fmt.height}mm;--bleed:${fmt.bleed}mm;--margin:${fmt.margin}mm}
${fs.readFileSync(path.join(root, 'system/core.css'), 'utf8')}
${brand.style ? fs.readFileSync(path.join(root, 'system', brand.style + '.css'), 'utf8') : ''}
${brandCss}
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
      for (const el of box.querySelectorAll('*')) { if (el.closest('.cc-folio')) continue; const e = el.getBoundingClientRect();
        if (e.width && e.height && (e.bottom > r.bottom - pad + 1 || e.right > r.right + 1)) { out.push(`page ${i + 1}: content runs ${Math.max(0, Math.round((e.bottom - r.bottom + pad) / 3.78))} mm past the bottom or edge (${(el.innerText || el.tagName).trim().slice(0, 60)}...)`); break; } }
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

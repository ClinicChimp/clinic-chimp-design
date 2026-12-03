#!/usr/bin/env node
// Render one document: node scripts/render.mjs <content.json> [--crop] [--out dir]
// content.json: { "template": "patient-handout", "brand": "mypod", "format": "a4" (optional), "slug": "...", "data": {...} }
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
import Mustache from 'mustache';
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire('/opt/node-tools/')('playwright')); }
const args = process.argv.slice(2); const file = args.find(a => !a.startsWith('--'));
if (!file) { console.error('usage: render.mjs <content.json> [--crop] [--out dir]'); process.exit(2); }
const crop = args.includes('--crop'); const outDir = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(root, 'out');
const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
const formats = JSON.parse(fs.readFileSync(path.join(root, 'system/formats.json'), 'utf8'));
const tplPath = path.join(root, 'templates', doc.template + '.html');
const tpl = fs.readFileSync(tplPath, 'utf8');
const fmtKey = doc.format || (tpl.match(/<!-- format: ([a-z0-9-]+)/) || [])[1];
const fmt = formats[fmtKey]; if (!fmt) throw new Error('Unknown format: ' + fmtKey);
const brandDir = path.join(root, 'brands', doc.brand);
const brand = JSON.parse(fs.readFileSync(path.join(brandDir, 'brand.json'), 'utf8'));
const dataUri = (p, mime) => `data:${mime};base64,${fs.readFileSync(p).toString('base64')}`;
brand.logoUri = brand.logo ? dataUri(path.join(brandDir, brand.logo), 'image/png') : null;
brand.logoReverseUri = brand.logoReverse ? dataUri(path.join(brandDir, brand.logoReverse), 'image/png') : null;
brand.hasLocations = brand.locations.length > 0;
brand.locations = brand.locations.map(l => ({ ...l, phone: l.detail[l.detail.length - 1] }));
const fontDir = path.dirname(require.resolve(brand.font.package + '/package.json')) + '/files';
const fonts = brand.font.weights.map(w => `@font-face{font-family:"${brand.font.family}";font-weight:${w};font-style:normal;src:url(${dataUri(`${fontDir}/${brand.font.file}-latin-${w}-normal.woff2`, 'font/woff2')}) format("woff2")}`).join('\n');
// convenience flags so templates stay logic-free
const flag = o => { if (Array.isArray(o)) o.forEach(flag); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (Array.isArray(v)) o['has' + k[0].toUpperCase() + k.slice(1)] = v.length > 0; flag(v); } };
const data = structuredClone(doc.data); flag(data);
const partials = JSON.parse(fs.readFileSync(path.join(root, 'templates/_partials.json'), 'utf8'));
const body = Mustache.render(tpl, { ...data, brand }, partials);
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
const browser = await chromium.launch(); const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready);
if (crop && fmt.bleed) await page.evaluate(b => { for (const s of document.querySelectorAll('.cc-sheet')) for (const [x, y] of [[0,0],[1,0],[0,1],[1,1]]) { for (const horiz of [true, false]) { const m = document.createElement('i'); m.className = 'cc-crop'; const len = (b - 1) + 'mm'; Object.assign(m.style, horiz ? { width: len, height: '0.25pt', [x ? 'right' : 'left']: '0', [y ? 'bottom' : 'top']: b + 'mm' } : { height: len, width: '0.25pt', [y ? 'bottom' : 'top']: '0', [x ? 'right' : 'left']: b + 'mm' }); s.appendChild(m); } } }, fmt.bleed);
// checks: nothing may overflow its safe area or the sheet; no placeholders left
const problems = await page.evaluate(() => { const out = []; document.querySelectorAll('.cc-sheet').forEach((s, i) => { const safe = s.querySelector('.cc-safe'); if (!safe) return; const r = safe.getBoundingClientRect(); safe.querySelectorAll('*').forEach(el => { const e = el.getBoundingClientRect(); if (e.width && (e.bottom > r.bottom + 1 || e.right > r.right + 1 || e.top < r.top - 1 || e.left < r.left - 1)) out.push(`page ${i + 1}: <${el.tagName.toLowerCase()} class="${el.className}"> runs outside the safe area`); }); }); if (/\[\[|\{\{|lorem ipsum|TODO/i.test(document.body.innerText)) out.push('placeholder text left in the document'); if (/—/.test(document.body.innerText)) out.push('em dash found (house style uses a hyphen)'); return [...new Set(out)].slice(0, 20); });
await page.pdf({ path: base + '.pdf', width: W + 'mm', height: H + 'mm', printBackground: true, preferCSSPageSize: true });
const sheets = await page.locator('.cc-sheet').all(); let n = 0;
for (const s of sheets) await s.screenshot({ path: `${base}-p${++n}.png` });
await browser.close();
console.log(`${doc.slug}: ${n} page(s), ${fmt.label}, bleed ${fmt.bleed} mm -> ${base}.pdf`);
if (problems.length) { console.error('CHECK FAILED:\n - ' + problems.join('\n - ')); process.exit(1); }
console.log('checks passed');

#!/usr/bin/env node
// Set up a brand pack for a newly onboarded clinic and generate its style guide.
//   node scripts/new-brand.mjs <slug> --name "Clinic name" --logo path/to/logo.png
//        [--logo-reverse path] [--website www.example.com.au]
//        [--colour "#1F5F99" | --swatch harbour-blue]
//        [--font-family "Inter" --font-package @fontsource/inter] | [--font-family "Brand Sans" --font-dir path/with/woff2]
// Without --colour or --swatch, the brand colour is taken from the logo: the most common
// strong colour in it, darkened if needed so text in it passes WCAG AA on white.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire('/opt/node-tools/')('playwright')); }
const argv = process.argv.slice(2); const slug = argv[0];
const opt = k => { const i = argv.indexOf('--' + k); return i > 0 ? argv[i + 1] : undefined; };
if (!slug || !/^[a-z0-9-]+$/.test(slug) || !opt('name') || !opt('logo')) { console.error('usage: new-brand.mjs <slug> --name "Clinic name" --logo file [options]'); process.exit(2); }
const dir = path.join(root, 'brands', slug);
if (fs.existsSync(dir)) { console.error(`brands/${slug} already exists. Edit its brand.json instead.`); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });

// colour maths
const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const rgb2hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
const rgb2hsl = ([r, g, b]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, s, l]; };
const hsl2rgb = ([h, s, l]) => { if (!s) return [l, l, l]; const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return [f(h + 1 / 3), f(h), f(h - 1 / 3)]; };
const lum = c => { const [r, g, b] = c.map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const palette = brandHex => {
  let [h, s, l] = rgb2hsl(hex2rgb(brandHex)); const notes = [];
  while (contrast(hsl2rgb([h, s, l]), [1, 1, 1]) < 4.5 && l > .05) l -= .01;
  const brand = rgb2hex(hsl2rgb([h, s, l]));
  if (brand !== brandHex.toUpperCase()) notes.push(`Darkened ${brandHex} to ${brand} so text in the brand colour passes WCAG AA (4.5:1) on white.`);
  const f = (L, S = s) => rgb2hex(hsl2rgb([h, S, L]));
  return { colours: { brand, 'brand-deep': f(Math.max(l * .72, .12)), 'brand-mid': f(Math.min(l + .25, .75), s * .6), tint: f(.965, Math.min(s, .35)), 'tint-deep': f(.9, Math.min(s, .35)), 'line-strong': f(.82, Math.min(s, .15)), 'cta-bg': brand }, notes };
};

// logo
const logoExt = path.extname(opt('logo')).toLowerCase();
// An SVG logo cropped tight to its ink gets a sliver cut off wherever it is drawn small,
// so every SVG is given clear space inside its own frame (Konrad, 2026-12-04: logos are
// never cut off). render.mjs fails any document whose SVG logo still touches its edge.
function copyLogo(src, dst) {
  if (path.extname(src).toLowerCase() !== '.svg') return fs.copyFileSync(src, dst);
  let svg = fs.readFileSync(src, 'utf8');
  const vb = svg.match(/viewBox="\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/);
  if (vb) {
    const [x, y, w, h] = vb.slice(1).map(Number), p = Math.max(w, h) * 0.03;
    svg = svg.replace(vb[0], `viewBox="${x - p} ${y - p} ${w + 2 * p} ${h + 2 * p}"`)
      .replace(/(<svg\b[^>]*?)\s(width|height)="[^"]*"/g, '$1').replace(/(<svg\b[^>]*?)\s(width|height)="[^"]*"/g, '$1');
  } else console.warn('The SVG logo has no viewBox, so no clear space could be added; check it is not cut off.');
  fs.writeFileSync(dst, svg);
}
copyLogo(opt('logo'), path.join(dir, 'logo' + logoExt));
if (opt('logo-reverse')) copyLogo(opt('logo-reverse'), path.join(dir, 'logo-reverse' + path.extname(opt('logo-reverse')).toLowerCase()));

let colours, notes = [], source;
if (opt('swatch')) { colours = JSON.parse(fs.readFileSync(path.join(root, 'system/swatches', opt('swatch') + '.json'), 'utf8')).colours; source = `swatch set "${opt('swatch')}"`; }
else {
  let brandHex = opt('colour');
  if (!brandHex) {
    const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' }[logoExt];
    const uri = `data:${mime};base64,${fs.readFileSync(opt('logo')).toString('base64')}`;
    const browser = await chromium.launch(); const page = await browser.newPage();
    brandHex = await page.evaluate(async uri => {
      const img = new Image(); img.src = uri; await img.decode();
      const w = 300, h = Math.max(1, Math.round(300 * img.height / img.width)); const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; const counts = new Map();
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; const [r, g, b] = [d[i], d[i + 1], d[i + 2]]; const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        if (mx - mn < 40 || mx < 40 || mn > 215) continue; const k = [r, g, b].map(v => Math.round(v / 16) * 16).join(','); counts.set(k, (counts.get(k) || 0) + 1); }
      const top = [...counts].sort((a, b) => b[1] - a[1])[0]; if (!top) return null;
      return '#' + top[0].split(',').map(v => Math.min(255, +v).toString(16).padStart(2, '0')).join('');
    }, uri);
    await browser.close();
    if (!brandHex) { brandHex = '#2F3B45'; notes.push('The logo has no strong colour, so the graphite swatch set is used. Pass --colour to choose one.'); }
    source = `the logo (${brandHex})`;
  } else source = `--colour ${brandHex}`;
  const p = palette(brandHex); colours = p.colours; notes.push(...p.notes);
}

// fonts
let font = { package: '@fontsource/geist', family: 'Geist', file: 'geist', weights: [400, 500, 600, 700] };
if (opt('font-dir')) {
  fs.mkdirSync(path.join(dir, 'fonts')); const files = {};
  for (const f of fs.readdirSync(opt('font-dir')).filter(f => /\.(woff2?|ttf|otf)$/i.test(f))) {
    fs.copyFileSync(path.join(opt('font-dir'), f), path.join(dir, 'fonts', f));
    const n = f.toLowerCase(); const w = /black|heavy/.test(n) ? 900 : /extrabold/.test(n) ? 800 : /semibold|demibold/.test(n) ? 600 : /bold/.test(n) ? 700 : /medium/.test(n) ? 500 : /light/.test(n) ? 300 : 400;
    files[w + (/italic|oblique/.test(n) ? 'italic' : '')] = f;
  }
  font = { family: opt('font-family') || 'Brand Sans', files };
  notes.push('Check the clinic holds a licence to embed its fonts in PDFs.');
} else if (opt('font-package')) {
  const pkg = opt('font-package'); execFileSync('npm', ['install', pkg], { cwd: root, stdio: 'inherit' });
  font = { package: pkg, family: opt('font-family') || pkg.split('/')[1], file: pkg.split('/')[1], weights: [400, 500, 600, 700] };
}

const brand = { name: opt('name'), style: 'graphic', swatch: 'custom', colours, _colourSource: source, font,
  displayFont: { package: '@fontsource/newsreader', family: 'Newsreader', file: 'newsreader', weights: [400, 500], italic: true },
  logo: 'logo' + logoExt, logoReverse: opt('logo-reverse') ? 'logo-reverse' + path.extname(opt('logo-reverse')).toLowerCase() : null,
  website: opt('website') || '', clinicCountWords: '', regionsLine: '', regions: [] };
fs.writeFileSync(path.join(dir, 'brand.json'), JSON.stringify(brand, null, 2) + '\n');

// style guide
const sw = (t, k, n) => ({ title: t, value: colours[k], note: n });
const guide = { template: 'a4', brand: slug, slug: `${slug}-style-guide`, data: {
  eyebrow: 'Style guide', title: `${opt('name')} *style guide*`, subtitle: 'Colours, type and parts for every printed document',
  cta: { text: 'Every document is built from these parts. Nothing is styled by hand.' }, showLocations: false,
  pages: [ { blocks: [
    { type: 'prose', lead: true, paragraphs: [`These are the colours, type and layout parts Clinic Chimp uses for ${opt('name')}'s handouts, flyers, price lists and stationery. The brand colour comes from ${source}.`] },
    { type: 'swatches', heading: 'Colour', items: [sw('Brand', 'brand', 'Headings, accents, links, call to action'), sw('Brand deep', 'brand-deep', 'Small text on tints'), sw('Brand mid', 'brand-mid', 'Rules and timeline lines'), sw('Tint', 'tint', 'Panels and callouts')] },
    { type: 'specimen', heading: 'Type', display: `${opt('name').split(' ')[0]} <em>in print</em>`, displayNote: `Display: ${font.family}, with one word in the brand colour`,
      headingSample: 'Section heading', bodySample: 'Body text is set at 9 point with generous line spacing, so it stays easy to read for every patient.', bodyNote: `Body: ${font.family}` },
  ] }, { blocks: [
    { type: 'facts', heading: 'Parts', items: [{ value: '3 to 6 months', note: 'fact tiles' }, { value: 'Once a week', note: 'for key numbers' }, { value: 'Two visits', note: 'at a glance' }] },
    { type: 'steps', items: [{ title: 'Numbered steps', text: 'For anything a patient does in order.' }, { title: 'Short and specific', text: 'One action per step, with the reason.' }] },
    { type: 'callout', kind: 'alert', label: 'Safety', paragraphs: ['Alert callouts are kept for what a patient must act on.'] } ] } ] } };
const guidePath = path.join(dir, 'style-guide.json'); fs.writeFileSync(guidePath, JSON.stringify(guide, null, 2) + '\n');
execFileSync('node', [path.join(root, 'scripts/render.mjs'), guidePath, '--out', dir], { stdio: 'inherit' });
for (const f of fs.readdirSync(dir)) if (/^.*-style-guide(-p\d+\.png|\.html)$/.test(f)) fs.rmSync(path.join(dir, f));
console.log(`\nbrands/${slug} created. Colour from ${source}: ${colours.brand}`); for (const n of notes) console.log('note: ' + n);
console.log(`Style guide: brands/${slug}/${slug}-style-guide.pdf. Fill in "regions" in brand.json for the clinic list.`);

#!/usr/bin/env node
// Render one document to PDF, plus the HTML it was built from and a PNG of each page.
//   node scripts/render.mjs <content.json> [--crop] [--proof] [--final] [--out dir]
// --final (automatic for files under content/): fail if a made-up default from system/placeholders.json reaches the page.
// content.json: { "template": "a4", "brand": "mypod", "slug": "...", "data": { ... } }
// Exit code 1 when a layout check fails: fix the content (shorter text, another page), never the styles.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
import Mustache from 'mustache';
import { resolveEvidence, compareDisclaimer } from './lib/evidence.mjs';
import { resolveCitations, supHtml, OPEN } from './lib/citations.mjs';
import { checkOrigins } from './lib/origins.mjs';
import { checkPromotion, PURPOSES } from './lib/promotion.mjs';
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire('/opt/node-tools/')('playwright')); }

const args = process.argv.slice(2); const file = args.find(a => !a.startsWith('--') && a.endsWith('.json'));
if (!file) { console.error('usage: render.mjs <content.json> [--crop] [--proof] [--final] [--out dir]'); process.exit(2); }
const crop = args.includes('--crop'); const proof = args.includes('--proof'); const outDir = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(root, 'out');
const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
const formats = JSON.parse(fs.readFileSync(path.join(root, 'system/formats.json'), 'utf8'));
const tpl = fs.readFileSync(path.join(root, 'templates', doc.template + '.html'), 'utf8');
const fmtKey = doc.format || (tpl.match(/<!-- format: ([a-z0-9-]+)/) || [])[1];
const fmt = formats[fmtKey]; if (!fmt) throw new Error('Unknown format: ' + fmtKey);
const brandDir = path.join(root, 'brands', doc.brand || 'clinic-chimp');
const brand = JSON.parse(fs.readFileSync(path.join(brandDir, 'brand.json'), 'utf8'));

const mime = p => ({ '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf' })[path.extname(p).toLowerCase()];
const dataUri = p => `data:${mime(p)};base64,${fs.readFileSync(p).toString('base64')}`;
const findImage = (v, sub) => { for (const p of [path.resolve(path.dirname(file), v), path.join(brandDir, 'images', sub, v), path.join(brandDir, 'images', v), path.join(root, 'images', sub, v), path.join(root, 'images', v)]) if (fs.existsSync(p)) return p; throw new Error(`Image not found: ${v}`); };
brand.logoUri = brand.logo ? dataUri(path.join(brandDir, brand.logo)) : null;
brand.logoReverseUri = brand.logoReverse ? dataUri(path.join(brandDir, brand.logoReverse)) : null;
for (const r of brand.regions || []) r.clinics.forEach((c, i) => { c.last = i === r.clinics.length - 1; });

// Keys a block partial may read. Missing ones are set to null so Mustache never borrows a value from the page or document.
const KEYS = ['num', 'heading', 'eyebrow', 'label', 'title', 'subtitle', 'text', 'note', 'value', 'caption', 'image', 'icon', 'alt', 'height', 'items', 'paragraphs',
  'columns', 'lead', 'kind', 'sub', 'total', 'rows', 'groups', 'tag', 'code', 'name', 'price', 'source', 'vertical', 'ruled', 'stack', 'do', 'dont', 'call',
  'left', 'right', 'divided', 'blocks', 'bottom', 'hasBottom', 'cols', 'count', 'kicker', 'unit', 'tone', 'wide', 'slot', 'safety', 'alerts', 'alertCount', 'hasAlerts',
  'statement', 'level', 'grade', 'certainty', 'refs', 'authors', 'year', 'journal', 'doi', 'pmid', 'link', 'linkText', 'n',
  'grid', 'outcome', 'of', 'dots', 'emergency', 'head', 'cell', 'on', 'originKind', 'originMark', 'disclaimer'];
const TYPES = ['statement', 'prose', 'hero', 'facts', 'chips', 'split', 'callout', 'features', 'steps', 'timeline', 'actions', 'stat', 'list', 'defs', 'pricing', 'medicare', 'pair', 'clinics', 'cta', 'swatches', 'specimen', 'evidence', 'references', 'plan', 'options', 'factbox'];
const prep = (o, inBlock) => {
  if (Array.isArray(o)) return o.forEach(x => prep(x, inBlock));
  if (!o || typeof o !== 'object') return;
  if (typeof o.type === 'string') {
    if (!TYPES.includes(o.type)) throw new Error(`Unknown block type "${o.type}". Use one of: ${TYPES.join(', ')}`);
    for (const t of TYPES) o['is_' + t] = o.type === t;
    o.count ??= o.type === 'actions' ? ['do', 'dont'].filter(k => o[k]).length : (o.items || []).length;
    if (o.type === 'actions') { o.alertCount = ['call', 'safety'].filter(k => o[k]).length + (o.alerts || []).length; o.hasAlerts = o.alertCount > 0; }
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
// Where each block's words came from (proposal 18, scripts/lib/origins.mjs): reviewed text prints exactly, and a
// clinician's edit or the clinic's own words are named in the render report and marked in --proof.
const origins = checkOrigins(data);
// Advice block kinds (system/block-kinds.json): an advice group, {"advice": [{"kind": "do", ...}, ...]}, in any list of
// blocks (or as one side of a pair) becomes the fixed part for each kind, so the same advice always looks the same.
// do and avoid next to each other share one actions row; get-help in a group with them joins that row's alerts.
const blockKinds = JSON.parse(fs.readFileSync(path.join(root, 'system/block-kinds.json'), 'utf8'));
const planLines = [];
const marks = e => e.originKind ? { originKind: e.originKind, originMark: e.originMark } : {};
const adviceBlocks = (group, where) => {
  if (!Array.isArray(group.advice) || !group.advice.length) throw new Error(`${where}: "advice" must be a list of entries, each with a "kind"`);
  const extra = Object.keys(group).filter(k => k !== 'advice' && k[0] !== '_'); if (extra.length) throw new Error(`${where}: an advice group takes only "advice"; put ${extra.join(', ')} on an entry`);
  const out = []; let actions = null; const kinds = Object.keys(blockKinds.kinds);
  const hasActions = group.advice.some(e => e && ['do', 'avoid'].includes(e.kind));
  // Fixed reading order (idea 42): entries are set by kind in blockKinds.order, get-help most urgent first (idea 45),
  // whatever order they were picked in. The sort is stable, so entries of one kind keep their given order.
  const levels = Object.keys(blockKinds.urgency);
  const rankOf = e => blockKinds.order.indexOf(e && e.kind) * 10 + (e && e.kind === 'get-help' && e.urgency ? levels.indexOf(e.urgency) : levels.length);
  const entries = group.advice.map((e, i) => ({ e, i })).sort((a, b) => rankOf(a.e) - rankOf(b.e));
  entries.forEach(({ e, i }) => {
    const at = `${where}, advice entry ${i + 1}`; const def = blockKinds.kinds[e && e.kind];
    if (!def) throw new Error(`${at}: unknown advice kind "${e && e.kind}". Use one of: ${kinds.join(', ')} (system/block-kinds.json)`);
    if ('key' in e) { if (typeof e.key !== 'string' || !e.key.trim()) throw new Error(`${at}: "key" is the short line for the Your plan box, a non-empty string`); planLines.push({ text: e.key.trim(), at }); }
    if ('urgency' in e && !levels.includes(e.urgency)) throw new Error(`${at}: unknown urgency "${e.urgency}". Use one of: ${levels.join(', ')}`);
    if (e.urgency && 'label' in e) throw new Error(`${at}: an entry with an urgency takes its fixed heading ("${blockKinds.urgency[e.urgency]}"), so leave out "label"`);
    const allowed = ['kind', 'key', 'originKind', 'originMark', ...blockKinds.section, ...def.fields];
    const bad = Object.keys(e).filter(k => !allowed.includes(k) && k[0] !== '_'); if (bad.length) throw new Error(`${at}: a ${e.kind} entry does not take ${bad.join(', ')}. It takes ${[...def.fields, ...blockKinds.section].join(', ')}`);
    const section = Object.fromEntries(blockKinds.section.filter(k => k in e && !(e.kind === 'get-help' && k === 'label')).map(k => [k, e[k]]));
    if (def.part === 'actions') {
      if (!actions || actions[def.slot] || actions.alerts) { actions = { type: 'actions' }; out.push(actions); }
      for (const [k, v] of Object.entries(section)) actions[k] ??= v;
      if (e.originKind && e.originKind !== 'reviewed') { actions.originKind = e.originKind; actions.originMark = e.originMark; }
      actions[def.slot] = Object.fromEntries(def.fields.filter(k => k in e).map(k => [k, e[k]]));
    } else if (e.kind === 'get-help') {
      const alert = { label: e.urgency ? blockKinds.urgency[e.urgency] : e.label || def.defaultLabel, paragraphs: e.paragraphs || [], level: e.urgency || null, emergency: e.urgency === 'emergency' };
      if (!alert.paragraphs.length) throw new Error(`${at}: a get-help entry needs "paragraphs" saying exactly what to look for`);
      if (hasActions && actions) (actions.alerts ||= []).push(alert);
      else if (hasActions) throw new Error(`${at}: list get-help after the do and avoid entries it belongs with`);
      else { actions = null; out.push({ type: def.part, kind: alert.emergency ? 'emergency' : def.callout, ...section, label: alert.label, paragraphs: alert.paragraphs, ...marks(e) }); }
    } else { actions = null; out.push({ type: def.part, ...section, ...Object.fromEntries(def.fields.filter(k => k in e).map(k => [k, e[k]])), ...marks(e) }); }
  });
  return out;
};
const expandAdvice = (o, where) => {
  if (Array.isArray(o)) { for (let i = o.length - 1; i >= 0; i--) { const x = o[i]; if (x && typeof x === 'object' && !Array.isArray(x) && 'advice' in x && !x.type) o.splice(i, 1, ...adviceBlocks(x, `${where}[${i}]`)); else expandAdvice(x, `${where}[${i}]`); } return; }
  if (!o || typeof o !== 'object') return;
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && 'advice' in v && !v.type) { const b = adviceBlocks(v, `${where}.${k}`); if (b.length !== 1) throw new Error(`${where}.${k}: an advice group here must make exactly one block, not ${b.length}`); o[k] = b[0]; }
    else expandAdvice(v, `${where}.${k}`);
  }
};
expandAdvice(data, 'data');
// Your plan (idea 43): up to three entries marked "key" give one short line each, in reading order, in a box at the
// top of page 1, so the actions come first for readers with low health literacy.
if (planLines.length) {
  if (!Array.isArray(data.pages) || !data.pages.length || !Array.isArray(data.pages[0].blocks)) throw new Error(`${planLines[0].at}: "key" (the Your plan box) is for A4 handouts with pages`);
  if (planLines.length > 3) throw new Error(`${planLines.length} entries are marked "key"; the Your plan box takes at most three (${planLines.slice(3).map(l => l.at).join('; ')})`);
  data.pages[0].blocks.unshift({ type: 'plan', items: planLines.map(l => l.text) });
}
// Who reads it (Konrad, 2026-12-06). Patient material says evidence plainly; clinician material names each claim's
// NHMRC level and grade and links its source. Handouts and DLs are for patients unless they say otherwise.
const AUDIENCES = ['patient', 'clinician'];
const audience = doc.audience || (['a4', 'dl', 'dl-trifold'].includes(doc.template) ? 'patient' : null);
if (doc.audience && !AUDIENCES.includes(doc.audience)) throw new Error(`Unknown audience "${doc.audience}". Use one of: ${AUDIENCES.join(', ')}`);
data.audience = audience; data.forClinicians = audience === 'clinician';
// What it is for (proposal 40, scripts/lib/promotion.mjs): information, the default, or promotion of a service.
const purpose = doc.purpose || 'information';
if (!PURPOSES.includes(purpose)) throw new Error(`Unknown purpose "${doc.purpose}". Use one of: ${PURPOSES.join(', ')}`);
// The standard disclaimer (proposal 46, system/disclaimer.json) closes every patient document, placed by the template.
const disclaimer = JSON.parse(fs.readFileSync(path.join(root, 'system/disclaimer.json'), 'utf8'));
if ('disclaimer' in doc.data) throw new Error('The standard disclaimer is placed by the template (system/disclaimer.json): a document can\'t change it or leave it out, so remove "disclaimer"');
// References: numbered in order, each linked to its DOI, or else PubMed, so a clinician can open the paper from the PDF.
const refLink = r => r.doi ? 'https://doi.org/' + r.doi : r.pmid ? 'https://pubmed.ncbi.nlm.nih.gov/' + r.pmid + '/' : (typeof r.link === 'string' && /^https:\/\//.test(r.link) ? r.link : null);
const eachBlock = (o, fn) => { if (Array.isArray(o)) return o.forEach(x => eachBlock(x, fn)); if (o && typeof o === 'object') { if (typeof o.type === 'string') fn(o); for (const v of Object.values(o)) eachBlock(v, fn); } };
// Evidence records: {"from": "<recommendation id>"} items, read from --evidence <path> or EVIDENCE_REPO (scripts/lib/evidence.mjs).
const evidenceRepo = args.includes('--evidence') ? args[args.indexOf('--evidence') + 1] : process.env.EVIDENCE_REPO;
if (audience === 'clinician') resolveEvidence(data.pages || [], { repo: evidenceRepo, final: args.includes('--final') || path.relative(root, path.resolve(file)).split(path.sep)[0] === 'content' });
// Numbered citations (patient documents): {ref:<source id>} markers in any text, with the reference list placed by the
// template, A4 at the foot of the last page and a DL on its back panel (scripts/lib/citations.mjs).
data.citations = resolveCitations(data, { local: doc.sources, repo: evidenceRepo, audience, template: doc.template });
if (data.citations && doc.template === 'dl') { if (!data.back) throw new Error('A DL with citations needs a back panel for its references'); data.back.cites = data.citations; }
const promotionProblems = purpose === 'promotion' ? checkPromotion(data) : [];
if (audience === 'patient') { if (doc.template === 'dl') { if (!data.back) throw new Error('A patient DL needs a back panel, where the standard disclaimer goes'); data.back.disclaimer = disclaimer.text; for (const p of [data.flap, ...(data.inside || [])]) if (p) p.disclaimer = null; } else data.disclaimer = disclaimer.text; }
eachBlock(data.pages || [], b => {
  // Options grid (idea 29): two or three options as columns, the same questions as rows, so the trade-offs sit side by
  // side (IPDAS: options described in a balanced way). One CSS grid, so a row is as tall as its tallest cell in every column.
  if (b.type === 'options') {
    const rows = b.rows, items = b.items;
    if (!Array.isArray(rows) || !rows.length || !rows.every(r => typeof r === 'string' && r.trim())) throw new Error('An options block needs "rows": the questions every option answers, such as "What it is" or "Downsides"');
    if (!Array.isArray(items) || items.length < 2 || items.length > 3) throw new Error('An options block compares two or three options ("items")');
    items.forEach((o, k) => { if (!o || !o.title || !Array.isArray(o.cells) || o.cells.length !== rows.length) throw new Error(`Option ${k + 1} ("${o && o.title}") needs a title and one cell for each of the ${rows.length} rows`);
      if (o.cells.some(c => typeof c !== 'string' || !c.trim())) throw new Error(`Option ${k + 1} ("${o.title}") has an empty cell; every option answers every row, the same questions for each (IPDAS)`); });
    b.cols = items.length;
    b.grid = [...items.map(o => ({ head: true, text: o.title })),
      ...rows.flatMap((r, ri) => [{ label: true, text: r }, ...items.map(o => ({ cell: true, text: o.cells[ri] }))])];
  }
  // Fact box (idea 30): one outcome as "n in N" with a row of N marks. The numbers are typed from a finding that
  // states them, never worked out here, and patient material must cite where they came from. Patient material shows the
  // treatment's figure alone (Konrad, 2026-12-07: no "compared with a dummy" line for patients); clinician material
  // may add the comparison group beside it.
  if (b.type === 'factbox') {
    if (!b.outcome || typeof b.outcome !== 'string') throw new Error('A factbox needs "outcome": the one result it shows, such as "Clear at 6 weeks"');
    const most = audience === 'clinician' ? 2 : 1;
    if (!Array.isArray(b.groups) || b.groups.length < 1 || b.groups.length > most) throw new Error(audience === 'clinician' ? 'A clinician factbox shows one group, or two to compare (such as the treatment and placebo)' : 'A patient factbox shows the treatment\'s figure alone ("groups" with one entry). Leave the placebo or dummy comparison to clinician material');
    b.groups.forEach((g, k) => { const at = `factbox group ${k + 1} ("${g && g.label}")`;
      if (!g || !g.label) throw new Error(`${at} needs a label`);
      if (!Number.isInteger(g.n) || !Number.isInteger(g.of) || g.n < 0 || g.of < 1 || g.n > g.of || g.of > 20) throw new Error(`${at}: "n" and "of" are whole numbers as the finding states them (n of up to 20 people), with n no more than of; the renderer never works them out`);
      g.value = `${g.n} in ${g.of}`; g.dots = Array.from({ length: g.of }, (_, d) => ({ on: d < g.n })); });
    if (audience === 'patient' && !JSON.stringify(b).includes(OPEN)) throw new Error(`The factbox "${b.outcome}" gives numbers without a reference: cite the source they come from with {ref:<source id>}`);
  }
  if (b.type === 'plan' && b.items.some(t => t.length > 70)) throw new Error(`A Your plan line is over 70 characters ("${b.items.find(t => t.length > 70)}"); keep each to one short line`);
  if ((b.type === 'evidence' || b.type === 'references') && audience !== 'clinician') throw new Error(`The ${b.type} block is for clinician documents. Set "audience": "clinician", or say the evidence plainly for patients (docs/writing-guide.md).`);
  if (b.type === 'references') (b.items || []).forEach((r, i) => { r.n = i + 1; r.link = refLink(r); r.linkText = r.doi ? 'doi.org/' + r.doi : r.pmid ? 'PubMed ' + r.pmid : r.link; if (!r.link) throw new Error(`Reference ${i + 1} has no doi, pmid or https link`); });
});
// The sign-up profile: clinic.* and user.* come from the platform (brand.json "clinic", the
// document's "user"), over the made-up defaults in system/placeholders.json.
const placeholders = JSON.parse(fs.readFileSync(path.join(root, 'system', 'placeholders.json'), 'utf8'));
const clinic0 = { ...placeholders.clinic, name: brand.name, website: brand.website || placeholders.clinic.website, ...(brand.clinic || {}) };
const clinic = { ...clinic0, ...(doc.clinic || {}) };
const user = { ...placeholders.user, ...(doc.user || {}) };
// A final render (--final, or any file under content/) is a document for a real clinic, so it must
// not print a made-up default. These are the details a clinic or user enters on sign-up; generic
// labels (profession, role, discipline) and the brand's own name are not checked.
const finalRender = args.includes('--final') || path.relative(root, path.resolve(file)).split(path.sep)[0] === 'content';
// A final patient document prints only an approved disclaimer that matches its record in the evidence repository (issue 27).
// Proofs and samples still render a draft one; the report shows its status and whether the record was checked.
const disclaimerDiff = audience === 'patient' ? compareDisclaimer(disclaimer, evidenceRepo) : null;
if (finalRender && audience === 'patient') {
  const why = [...(disclaimer.status === 'approved' ? [] : [`it is ${disclaimer.status || 'not approved'} in system/disclaimer.json`]), ...(disclaimerDiff || [])];
  if (why.length) throw new Error(`A final patient render needs the approved standard disclaimer "${disclaimer.id}", but ${why.join('; ')}. Konrad approves the wording in the evidence repository and the same copy goes in system/disclaimer.json; the renderer never writes it.`);
}
const given = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const defaulted = [];
for (const k of ['address', 'address2', 'phone', 'fax', 'email', 'website', 'abn', 'tagline'])
  if (!given(brand.clinic, k) && !given(doc.clinic, k) && !(k === 'website' && brand.website)) defaulted.push(['clinic.' + k, placeholders.clinic[k]]);
for (const k of ['name', 'qualifications', 'email', 'phone'])
  if (!given(doc.user, k)) defaulted.push(['user.' + k, placeholders.user[k]]);
// The clinic's profession: content writes {profession}, {professions} and {discipline}, never a named one,
// because a physiotherapy or chiropractic clinic uses the same documents.
clinic.professionPlural ||= clinic.profession ? clinic.profession + 's' : '';
const tokens = { profession: clinic.profession, professions: clinic.professionPlural, discipline: clinic.discipline };
const fillTokens = o => { if (Array.isArray(o)) return o.forEach((x, i) => typeof x === 'string' ? (o[i] = fill(x)) : fillTokens(x)); if (o && typeof o === 'object') for (const k of Object.keys(o)) typeof o[k] === 'string' ? (o[k] = fill(o[k])) : fillTokens(o[k]); };
const fill = s => s.replace(/\{(profession|professions|discipline)\}/g, (m, k) => { if (!tokens[k]) throw new Error(`The profile has no ${k} for ${m}`); return tokens[k]; });
fillTokens(data);
if (!(brand.clinic && brand.clinic.profession) && /Podiatr|Physiotherap|Chiropract/.test(JSON.stringify(doc.data))) throw new Error('This content names a profession. Write {profession}, {professions} or {discipline} so any clinic can use it.');
// Any profile field may be missing. Build the lines each template prints from what is present only,
// so nothing leaves a stray label, separator or gap.
const has = v => v !== null && v !== undefined && String(v).trim() !== '';
for (const o of [clinic, user]) for (const k of Object.keys(o)) if (typeof o[k] === 'string') o[k] = o[k].trim();
clinic.addressLines = [clinic.address, clinic.address2].filter(has);
clinic.addressOneLine = clinic.addressLines.join(', ') || null;
clinic.abnLine = has(clinic.abn) ? `ABN ${clinic.abn}` : null;
const kv = pairs => pairs.filter(([, v]) => has(v)).map(([k, v]) => ({ k, v }));
clinic.contactLines = kv([['T', clinic.phone], ['F', clinic.fax], ['E', clinic.email], ['W', clinic.website]]);
clinic.hasContact = clinic.contactLines.length > 0;
user.cardLines = kv([['M', user.phone], ['T', clinic.phone], ['F', clinic.fax], ['E', user.email || clinic.email], ['W', clinic.website]]);
user.roleLine = [user.role, user.qualifications].filter(has).join(', ') || null;
// The line under a call to action: the website, else the phone number, else nothing.
clinic.reachLine = has(clinic.website) ? clinic.website : has(clinic.phone) ? clinic.phone : null;
user.photoUri = user.photo ? dataUri(path.resolve(path.dirname(file), user.photo)) : null;
user.initials = (user.name || '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
if (data.pages) data.pages.forEach((p, i) => { p.first = i === 0; p.last = i === data.pages.length - 1; p.number = i + 1; p.pageCount = data.pages.length; });
// *word* in a title becomes the accent: the same type in the accent colour (never italic).
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
data.titleHtml = esc(data.title || '').replace(/\*([^*]+)\*/g, '<em>$1</em>'); data.docTitle = (data.title || '').replace(/\*/g, '');
// Number the headed sections in reading order (shown as 01, 02 in the editorial style).
let sec = 0; const number = o => { if (Array.isArray(o)) return o.forEach(number); if (!o || typeof o !== 'object') return; if (o.type && o.heading) o.num ??= String(++sec).padStart(2, '0'); for (const v of Object.values(o)) number(v); };
number(data.pages || [data.inside, data.outside]);
// DL panels: the blocks, then the closing blocks, as sections spread down the panel. A lead paragraph keeps the paragraphs that follow it.
if (doc.template === 'dl') for (const panel of [data.flap, data.back, ...(data.inside || [])].filter(Boolean)) { const all = [...(panel.blocks || []), ...(panel.bottom || [])]; panel.sections = [];
  for (const b of all) { const prev = panel.sections[panel.sections.length - 1]; if (prev && b.type === 'prose' && !b.lead && prev.group.every(x => x.type === 'prose') && prev.group[0].lead) prev.group.push(b); else panel.sections.push({ group: [b] }); } }
prep(data, false);

// Colours: shared base, then the brand's swatch set (or the document's own choice), then the brand's own overrides.
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const swatchName = doc.swatch || brand.swatch || 'clinic-chimp-teal';
const swatch = swatchName === 'custom' ? {} : readJson(path.join(root, 'system/swatches', swatchName + '.json')).colours;
const { _note, ...baseColours } = readJson(path.join(root, 'system/swatches/_base.json'));
const vars = { ...baseColours, ...swatch, ...(doc.swatch ? {} : brand.colours || {}) };
vars['cta-bg'] ??= vars.brand;

// Derived colours. deep: a near-black version of the brand for full-bleed fields. accent: one vivid colour used sparingly.
const hex2rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const rgb2hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const mix = (a, b, t) => rgb2hex(hex2rgb(a).map((v, i) => v + (hex2rgb(b)[i] - v) * t));
const rgb2hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s2 = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s2 = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s2, l]; };
const hsl2hex = (h, s2, l) => { const f = n => { const k = (n + h / 30) % 12; const a = s2 * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return rgb2hex([f(0) * 255, f(8) * 255, f(4) * 255]); };
vars.deep ??= mix(vars['brand-deep'] || vars.brand, '#000000', .45);
if (!vars.accent) { const [h] = rgb2hsl(hex2rgb(vars.brand)); vars.accent = hsl2hex(h, .75, .72); }
const cmyk = h => { const [r, g, b] = hex2rgb(h).map(v => v / 255); const k = 1 - Math.max(r, g, b); if (k >= 1) return 'C0 M0 Y0 K100'; return ['C', 'M', 'Y'].map((n, i) => n + Math.round((1 - [r, g, b][i] - k) / (1 - k) * 100)).join(' ') + ' K' + Math.round(k * 100); };
const lum = h => { const c = hex2rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const swatchInfo = (name, h) => ({ name, hex: h.toUpperCase(), rgb: 'R' + hex2rgb(h).join(' G').replace(/ G(\d+) G/, ' G$1 B'), cmyk: cmyk(h), light: lum(h) > .4 });
brand.ramp = [['Deep', vars.deep], ['Brand deep', vars['brand-deep'] || mix(vars.brand, '#000000', .25)], ['Brand', vars.brand], ['Brand mid', vars['brand-mid'] || mix(vars.brand, '#FFFFFF', .45)], ['Tint deep', vars['tint-deep'] || mix(vars.brand, '#FFFFFF', .82)], ['Tint', vars.tint || mix(vars.brand, '#FFFFFF', .94)]].map(([n, h]) => swatchInfo(n, h));
brand.accentInfo = swatchInfo('Accent', vars.accent);
brand.inkInfo = swatchInfo('Ink', vars.ink || '#182D2D');
// The brand's graphic device: its mark (a white-on-transparent SVG or PNG). Without one there is no device.
brand.markUri = brand.mark ? dataUri(path.join(brandDir, brand.mark)) : null;
const WEIGHT_NAMES = { 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'Extrabold' };
const grainUri = dataUri(path.join(root, 'system/grain.png'));

// Style: the document's own choice, else the brand's. A style may bring its own fonts (system/styles.json), unless the brand sets fontsByStyle.<style>.
const styles = JSON.parse(fs.readFileSync(path.join(root, 'system/styles.json'), 'utf8'));
// A template may fix its style (the DL is always graphic, in Instrument Sans: Konrad, 2026-12-04).
const tplStyle = (tpl.match(/<!-- format: [a-z0-9-]+ style: ([a-z]+)/) || [])[1];
const styleName = tplStyle || doc.style || brand.style || 'graphic';
if (!styles[styleName]) throw new Error(`Unknown style "${styleName}". Use one of: ${Object.keys(styles).filter(k => k[0] !== '_').join(', ')}`);
const styleFonts = brand.fontsByStyle?.[styleName] || styles[styleName];
if (styleFonts.font) { brand.font = styleFonts.font; brand.displayFont = styleFonts.displayFont || null; }
// Typography is fixed (Instrument Sans): a style or brand with no font of its own, such as the editorial style for an onboarded clinic, uses the graphic style's.
if (!brand.font) { brand.font = styles.graphic.font; brand.displayFont = null; }
brand.fontFamily = brand.font.family; brand.displayFamily = (brand.displayFont || brand.font).family;
brand.weightList = (brand.font.weights || [400, 700]).map(w => ({ weight: w, name: WEIGHT_NAMES[w] || String(w) }));
const partials = {}; const bdir = path.join(root, 'templates/blocks');
for (const f of fs.readdirSync(bdir)) partials[path.basename(f, '.html')] = fs.readFileSync(path.join(bdir, f), 'utf8');
const renderBody = () => supHtml(Mustache.render(tpl.replace(/<!--[\s\S]*?-->/, ''), { ...data, brand, clinic, user }, partials));

const faces = [brand.font, ...(brand.displayFont ? [brand.displayFont] : [])];
// A font is either a @fontsource package, or the clinic's own files in brands/<brand>/fonts ({ "files": { "400": "Name-Regular.woff2", "400italic": ... } }).
const fonts = faces.flatMap(f => {
  if (f.files) return Object.entries(f.files).map(([k, file]) => `@font-face{font-family:"${f.family}";font-weight:${parseInt(k)};font-style:${k.includes('italic') ? 'italic' : 'normal'};src:url(${dataUri(path.join(brandDir, 'fonts', file))})}`);
  const dir = path.dirname(require.resolve(f.package + '/package.json')) + '/files';
  return f.weights.flatMap(w => (f.italic ? ['normal', 'italic'] : ['normal']).map(st => `@font-face{font-family:"${f.family}";font-weight:${w};font-style:${st};src:url(${dataUri(`${dir}/${f.file}-latin-${w}-${st}.woff2`)}) format("woff2")}`)); }).join('\n');
const brandCss = `:root{--grain:url(${grainUri});${brand.markUri ? `--mark:url(${brand.markUri});` : ''}--font:"${brand.font.family}";--font-display:"${(brand.displayFont || brand.font).family}";${Object.entries(vars).map(([k, v]) => `--${k}:${v}`).join(';')}}`;
// Duotone for photographs: luminance mapped from the brand's deep colour, through the brand colour, to a pale tint.
const duo = [vars.deep, vars['brand-deep'] || vars.brand, mix(vars.brand, '#FFFFFF', .9)].map(hex2rgb);
const table = ch => duo.map(c => (c[ch] / 255).toFixed(3)).join(' ');
const duotoneSvg = `<svg width="0" height="0" aria-hidden="true" style="position:absolute"><filter id="cc-duotone" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="linear" slope="1.12" intercept="-.04"/><feFuncG type="linear" slope="1.12" intercept="-.04"/><feFuncB type="linear" slope="1.12" intercept="-.04"/></feComponentTransfer><feComponentTransfer><feFuncR type="table" tableValues="${table(0)}"/><feFuncG type="table" tableValues="${table(1)}"/><feFuncB type="table" tableValues="${table(2)}"/></feComponentTransfer></filter></svg>`;
const W = fmt.width + 2 * fmt.bleed, H = fmt.height + 2 * fmt.bleed;
// Large print (idea 44): a format with "textBody" sets body text at that size and scales every other text size with it,
// from the same content. Text up to 12 pt is scaled to match the body and never below it; display type grows by a third.
const styleCss = [path.join(root, 'system/core.css'), path.join(root, 'system', styleName + '.css'), path.join(root, 'system', doc.template + '.css')].filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, 'utf8')).join('\n');
const bodyPt = parseFloat([...styleCss.matchAll(/--t-body:\s*([\d.]+)pt/g)].pop()?.[1] || '9.4');
const scalePt = v => { const n = parseFloat(v); return n <= 12 ? Math.max(fmt.textBody, n * fmt.textBody / bodyPt) : n * 4 / 3; };
const sizedCss = fmt.textBody ? styleCss.replace(/(font-size:\s*|--t-[a-z0-9-]+:\s*)([\d.]+)pt/g, (m, k, v) => k + scalePt(v).toFixed(2) + 'pt') : styleCss;
const makeHtml = () => `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><title>${data.docTitle || doc.slug}</title><style>
${fonts}
@page{size:${W}mm ${H}mm;margin:0}
:root{--trim-w:${fmt.width}mm;--trim-h:${fmt.height}mm;--bleed:${fmt.bleed}mm;--margin:${fmt.margin}mm}
${sizedCss}
${brandCss}
</style></head><body class="cc-style-${styleName}${fmt.textBody ? ' cc-large' : ''}${proof ? ' cc-proof' : ''}">${duotoneSvg}${renderBody()}</body></html>`;
let html = makeHtml();

fs.mkdirSync(outDir, { recursive: true });
const base = path.join(outDir, doc.slug);
const browser = await chromium.launch(); const page = await browser.newPage({ deviceScaleFactor: 2 });
await page.setContent(html, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready);
// How full each A4 page is, and how tall each block (idea 28): the renderer never shrinks type or squeezes margins, so
// the builder shows this and the clinician chooses what to leave out. fill = space used / space available (over 1 overflows).
// Parts are measured at their natural height: in an overfull page the flex column would squeeze the masthead instead.
const measure = () => page.evaluate(() => { const st = document.createElement('style'); st.textContent = '.cc-safe>*{flex-shrink:0!important}.cc-safe>.cc-end,.cc-safe>.cc-cites,.cc-safe>.cc-block--statement{margin-top:0!important}'; document.head.appendChild(st);
  const out = [...document.querySelectorAll('.cc-sheet:not(.cc-cover)')].map(s => {
  const safe = s.querySelector('.cc-safe'); if (!safe) return null; const r = safe.getBoundingClientRect(); const cs = getComputedStyle(safe);
  const top = r.top + parseFloat(cs.paddingTop), bottom = r.bottom - parseFloat(cs.paddingBottom);
  const kids = [...safe.children].filter(k => !k.matches('.cc-folio, .cc-device') && getComputedStyle(k).position !== 'absolute' && k.getBoundingClientRect().height);
  // Where the content would end with nothing pushed to the foot (the closing field and references lose margin-top: auto
  // while measuring). A part that bleeds past the margin on purpose (the closing field) counts only down to the margin.
  const used = kids.length ? Math.max(...kids.map(k => k.getBoundingClientRect().bottom - Math.max(0, -parseFloat(getComputedStyle(k).marginBottom)))) - top : 0;
  const mm = px => Math.round(px / 3.7795 * 10) / 10;
  return { fill: Math.round(used / (bottom - top) * 100) / 100, available_mm: mm(bottom - top), used_mm: mm(used),
    blocks: [...safe.querySelectorAll(':scope > .cc-block')].map(b => ({ type: [...b.classList].find(c => /^cc-block--(?!headed|divided|wide)/.test(c))?.slice(10) || null, heading: (b.querySelector(':scope > .cc-block__head .cc-h2')?.innerText || '').replace(/^\d+\s*/, '').trim() || null, origin: b.dataset.origin || null, height_mm: mm(b.getBoundingClientRect().height) })) };
}).filter(Boolean); st.remove(); return out; });
// Reflow (a format with "reflow", such as large print): a page that overflows hands its last block to the next page,
// a new one if needed, until every page fits. A single block taller than a page stays, and the layout check reports it.
if (fmt.reflow && Array.isArray(data.pages)) for (let pass = 0; pass < 40; pass++) {
  const fills = await measure(); const over = fills.findIndex((f, k) => f.fill > 1 && (data.pages[k]?.blocks || []).length > 1);
  if (over < 0) break;
  const moved = data.pages[over].blocks.pop(); if (!data.pages[over + 1]) data.pages.push({ blocks: [], hasBlocks: true });
  data.pages[over + 1].blocks.unshift(moved);
  data.pages.forEach((pg, k) => { pg.first = k === 0; pg.last = k === data.pages.length - 1; pg.number = k + 1; pg.pageCount = data.pages.length; });
  html = makeHtml(); await page.setContent(html, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready);
}
fs.writeFileSync(base + '.html', html);
const pageFill = await measure();
const overfull = pageFill.map((f, k) => [k + 1, f.fill]).filter(([, f]) => f > 1.05);
// The DL cover title is set as large as its panel allows (each line on one line, at most 72 pt).
await page.evaluate(() => { for (const h of document.querySelectorAll('.dl-panel--cover .cc-cover-title')) { let pt = 72;
  const fits = () => [h, ...h.querySelectorAll('em')].every(e => e.scrollWidth <= e.clientWidth + .5);
  while (pt > 30) { h.style.setProperty('--cover-size', pt + 'pt'); if (fits()) break; pt -= 1; } } });
if (crop && fmt.bleed) await page.evaluate(b => { for (const s of document.querySelectorAll('.cc-sheet')) for (const [x, y] of [[0,0],[1,0],[0,1],[1,1]]) for (const h of [true, false]) { const m = document.createElement('i'); m.className = 'cc-crop'; Object.assign(m.style, h ? { width: (b - 1) + 'mm', height: '0.25pt', [x ? 'right' : 'left']: 0, [y ? 'bottom' : 'top']: b + 'mm' } : { height: (b - 1) + 'mm', width: '0.25pt', [y ? 'bottom' : 'top']: 0, [x ? 'right' : 'left']: b + 'mm' }); s.appendChild(m); } }, fmt.bleed);

// Layout checks.
const problems = await page.evaluate((sparse) => {
  const out = [];
  document.querySelectorAll('.cc-sheet').forEach((s, i) => {
    for (const box of s.querySelectorAll('.cc-safe, .cc-panel-col')) {
      const r = box.getBoundingClientRect(); const pad = parseFloat(getComputedStyle(box).paddingBottom);
      for (const el of box.querySelectorAll('*')) { if (el.closest('.cc-folio, .cc-masthead, .cc-device, .cc-letter__foot') || el.matches('.cc-sheet--last .cc-end, .cc-sheet--last .cc-end .cc-disclaimer')) continue; const e = el.getBoundingClientRect();
        if (e.width && e.height && (e.bottom > r.bottom - pad + 1 || (e.right > r.right + 1 && !el.closest('.cc-hero-fig')))) { out.push(`page ${i + 1}: content runs ${Math.max(0, Math.round((e.bottom - r.bottom + pad) / 3.78))} mm past the bottom or edge (${(el.innerText || el.tagName).trim().slice(0, 60)}...)`); break; } }
    }
    const isCol = c => c && c !== 'transparent' && !/rgba\(.*, 0\)$/.test(c);
    // DL panels (Konrad, 2026-12-04). Nothing may run into a panel's foot margin (a photo or an alert field bled off the foot is meant to; its text is not).
    for (const panel of s.querySelectorAll('.dl-panel')) { const r = panel.getBoundingClientRect(); const pad = parseFloat(getComputedStyle(panel).paddingBottom);
      for (const el of panel.querySelectorAll('.dl-flow :is(p, h2, h3, li, span, img), .dl-cover__foot :is(p, h1)')) { const e = el.getBoundingClientRect();
        if (e.width && e.height && e.bottom > r.bottom - pad + 1) { out.push(`page ${i + 1}: a DL panel's content runs ${Math.round((e.bottom - r.bottom + pad) / 3.78)} mm into its foot margin (${(el.innerText || el.tagName).trim().slice(0, 60)}...); shorten the panel`); break; } } }
    const visibleBorder = (cs, side) => parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== 'none' && isCol(cs[`border${side}Color`]);
    for (const panel of s.querySelectorAll('.dl-panel')) { const r = panel.getBoundingClientRect(); const pad = parseFloat(getComputedStyle(panel).paddingBottom);
      // No lines at all inside a DL panel: no section rules, no rules above list items or facts, no boxes (space separates).
      for (const el of panel.querySelectorAll('*')) { const cs = getComputedStyle(el); const e = el.getBoundingClientRect(); if (!e.width) continue;
        if (['Top', 'Bottom', 'Left', 'Right'].some(sd => visibleBorder(cs, sd))) { out.push(`page ${i + 1}: a line inside a DL panel (${(el.innerText || el.className || el.tagName).trim().slice(0, 40)}...); panels use space, never rules or outlines`); break; }
        for (const ps of ['::before', '::after']) { const p = getComputedStyle(el, ps); if (p.content === 'none' || p.content === 'normal') continue; const w = parseFloat(p.width), h = parseFloat(p.height);
          if (w > 8 * 3.78 && h > 0 && h < 1.2 * 3.78 && isCol(p.backgroundColor)) { out.push(`page ${i + 1}: a rule drawn above or beside "${(el.innerText || '').trim().slice(0, 30)}..." in a DL panel; use space`); break; } } }
      // Composed panels: the blocks spread from the head line to the foot line with even gaps; no hole in the middle or at the foot.
      const flow = panel.querySelector('.dl-flow'); if (!flow || sparse) continue; // "sparse": true only in tests/profiles, which test missing details, not composition
      const kids = [...flow.children].filter(c => c.getBoundingClientRect().height > 0); if (!kids.length) continue;
      const fr = flow.getBoundingClientRect(); const ph = r.height - parseFloat(getComputedStyle(panel).paddingTop) - pad;
      const gaps = []; for (let k = 1; k < kids.length; k++) gaps.push(kids[k].getBoundingClientRect().top - kids[k - 1].getBoundingClientRect().bottom);
      const name = (panel.querySelector('.dl-h')?.innerText || '').trim();
      if (gaps.length > 1 && Math.max(...gaps) - Math.min(...gaps) > 4) out.push(`page ${i + 1}: the gaps between blocks in the "${name}" panel are uneven (${gaps.map(g => Math.round(g / 3.78)).join(', ')} mm)`);
      const big = Math.max(0, ...gaps); if (big > ph * 0.2) out.push(`page ${i + 1}: a ${Math.round(big / 3.78)} mm empty gap in the "${name}" panel (over a fifth of the panel); give it more to say, a photo, or move a block to it`);
      if (!panel.querySelector(':scope > .dl-photo')) { const left = fr.bottom - kids[kids.length - 1].getBoundingClientRect().bottom; if (left > ph * 0.08) out.push(`page ${i + 1}: the "${name}" panel ends ${Math.round(left / 3.78)} mm above the shared foot line; its last block should close the panel`); }
    }
    // No rule may sit just under a coloured panel (Konrad, 2026-12-03: looks too busy).
    const bg = c => c && c !== 'transparent' && !/rgba\(.*, 0\)$/.test(c);
    const paper = getComputedStyle(s).backgroundColor;
    const filled0 = [...s.querySelectorAll('*')].filter(el => { const c = getComputedStyle(el).backgroundColor; return bg(c) && c !== paper && c !== 'rgb(255, 255, 255)' && el.getBoundingClientRect().height > 20; });
    const filled = filled0;
    // Boxes must have even spacing: the same space above and below, and a label sitting closer to its text than to the box edge.
    // Boxes side by side in a row are the same height (Konrad, 2026-12-03).
    for (const row of s.querySelectorAll('.cc-actions, .cc-facts, .cc-features')) { const tops = {};
      for (const c of row.children) { const r = c.getBoundingClientRect(); if (!r.height) continue; const k = Math.round(r.top / 4); (tops[k] ||= []).push(r.height); }
      for (const hs of Object.values(tops)) if (hs.length > 1 && Math.max(...hs) - Math.min(...hs) > 1.5) { out.push(`page ${i + 1}: boxes side by side are different heights (${(row.innerText || '').trim().slice(0, 30)}...)`); break; } }
    // In a row, only the tallest box sets the spacing; the others share its height.
    const contentH = b => { const k = [...b.children].filter(c => c.getBoundingClientRect().height); return k.length ? k[k.length - 1].getBoundingClientRect().bottom - k[0].getBoundingClientRect().top : 0; };
    const shorterInRow = b => { const row = b.parentElement; if (!row || !row.matches('.cc-actions')) return false; return [...row.children].some(o => o !== b && contentH(o) > contentH(b) + 1); };
    for (const box of s.querySelectorAll('.cc-callout, .cc-action, .cc-cta, .cc-medicare')) { if (shorterInRow(box) || getComputedStyle(box).backgroundColor === 'rgba(0, 0, 0, 0)') continue; const b = box.getBoundingClientRect(); const k = [...box.children].filter(c => c.getBoundingClientRect().height); if (!k.length) continue;
      const f = k[0].getBoundingClientRect(), l = k[k.length - 1].getBoundingClientRect(); const top = f.top - b.top, bottom = b.bottom - l.bottom;
      const name = (box.innerText || '').trim().slice(0, 30);
      if (Math.abs(top - bottom) > 4) out.push(`page ${i + 1}: uneven space above and below the text in a box (${name}...)`);
      if (k[1] && k[0].classList.contains('cc-eyebrow') && k[1].getBoundingClientRect().top - f.bottom > top) out.push(`page ${i + 1}: the label in a box is further from its text than from the box edge (${name}...)`); }
    for (const el of s.querySelectorAll('*')) { const cs = getComputedStyle(el); if (filled0.includes(el) || (parseFloat(cs.borderLeftWidth) > 0 && parseFloat(cs.borderRightWidth) > 0)) continue; if (!(parseFloat(cs.borderTopWidth) > 0) || !bg(cs.borderTopColor) || cs.borderTopStyle === 'none') continue;
      const e = el.getBoundingClientRect(); if (!e.width) continue;
      for (const f of filled) { if (f.contains(el) || el.contains(f)) continue; const r = f.getBoundingClientRect(); const gap = e.top - r.bottom; const overlap = Math.min(e.right, r.right) - Math.max(e.left, r.left);
        if (gap >= -1 && gap < 38 && overlap > e.width * 0.5) { out.push(`page ${i + 1}: a rule sits just under a coloured panel (${(f.innerText || '').trim().slice(0, 40)}...); leave white space instead`); break; } } }
    // Never two rules stacked close together (a double line).
    const rules = [];
    for (const el of s.querySelectorAll('*')) { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); if (!r.width || el.closest('.cc-swatch__chip')) continue;
      const boxed = parseFloat(cs.borderLeftWidth) > 0 && parseFloat(cs.borderRightWidth) > 0;
      if (boxed) continue;
      if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none' && bg(cs.borderTopColor)) rules.push({ y: r.top, l: r.left, r: r.right, el });
      if (parseFloat(cs.borderBottomWidth) > 0 && cs.borderBottomStyle !== 'none' && bg(cs.borderBottomColor)) rules.push({ y: r.bottom, l: r.left, r: r.right, el }); }
    let dbl = false;
    for (const a of rules) for (const b of rules) if (!dbl && a !== b && b.y > a.y + 1 && b.y - a.y < (document.body.classList.contains('cc-style-graphic') ? 80 : 30) && Math.min(a.r, b.r) - Math.max(a.l, b.l) > Math.min(a.r - a.l, b.r - b.l) * 0.6) {
      const between = document.elementsFromPoint ? [...s.querySelectorAll('p,h1,h2,h3,li,img,span')].some(t => { const q = t.getBoundingClientRect(); return q.height && q.top >= a.y - 1 && q.bottom <= b.y + 1 && q.top < b.y - 2; }) : false;
      if (!between) { out.push(`page ${i + 1}: two rules sit ${Math.round((b.y - a.y) / 3.78)} mm apart with nothing between them (a double line); remove one`); dbl = true; } }
    // Numbered blocks and feature lists: every item has the same number of heading lines and of text lines.
    const lh = el => { const cs = getComputedStyle(el); let v = parseFloat(cs.lineHeight); if (isNaN(v)) v = parseFloat(cs.fontSize) * 1.4; else if (v < 4) v *= parseFloat(cs.fontSize); return v; };
    const lines = el => el ? Math.round(el.getBoundingClientRect().height / lh(el)) : 0;
    // Compared within each row only: items stacked in one column (large print) need not match.
    for (const set0 of s.querySelectorAll('.cc-steps, .cc-features')) { const rows = {}; for (const it of set0.querySelectorAll(':scope > li, :scope > .cc-feature')) (rows[Math.round(it.getBoundingClientRect().top / 4)] ||= []).push(it);
      for (const items of Object.values(rows)) { if (items.length < 2) continue; const set = set0;
      const h = new Set(items.map(it => lines(it.querySelector('.cc-h3')))), b = new Set(items.map(it => lines(it.querySelector('p'))));
      const name = (set.querySelector('.cc-h3')?.innerText || '').trim().slice(0, 30);
      if (h.size > 1) out.push(`page ${i + 1}: headings in "${name}..." run to different numbers of lines (${[...h].join(', ')}); make them match`);
      if (b.size > 1) out.push(`page ${i + 1}: text under "${name}..." runs to different numbers of lines (${[...b].join(', ')}); make every item the same length`); } }
    for (const set of s.querySelectorAll('.cc-facts')) { const items = [...set.querySelectorAll('.cc-fact')]; if (items.length < 2) continue;
      const v = new Set(items.map(it => lines(it.querySelector('.cc-fact__value')))), n = new Set(items.map(it => lines(it.querySelector('.cc-fact__note'))));
      if (v.size > 1 || n.size > 1) out.push(`page ${i + 1}: the facts row "${(items[0].innerText || '').trim().slice(0, 25)}..." has values or notes of different lengths; make them match`); }
    // Graphic style: lines only between sections. No rule inside a section's body (Konrad, 2026-12-03: too many lines reads as AI-made).
    if (document.body.classList.contains('cc-style-graphic')) for (const el of s.querySelectorAll('.cc-block__body *')) { const cs = getComputedStyle(el); if (parseFloat(cs.borderLeftWidth) > 0 && parseFloat(cs.borderRightWidth) > 0) continue;
      if ((parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none' && bg(cs.borderTopColor)) || (parseFloat(cs.borderBottomWidth) > 0 && cs.borderBottomStyle !== 'none' && bg(cs.borderBottomColor))) { out.push(`page ${i + 1}: a rule inside a section (${(el.innerText || '').trim().slice(0, 30)}...); use space, not lines`); break; } }
    // Graphic style: sections are separated by space alone (Konrad, 2026-12-03: "this line isnt necessary"), and the space between sections on a page is even.
    if (document.body.classList.contains('cc-style-graphic')) {
      for (const b of s.querySelectorAll('.cc-block')) { const cs = getComputedStyle(b); if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none') { out.push(`page ${i + 1}: a line above "${(b.innerText || '').trim().slice(0, 30)}..."; separate sections with space, not lines`); break; } }
      const kids = [...s.querySelectorAll('.cc-safe > .cc-block')].filter(b => b.getBoundingClientRect().height > 0);
      const gaps = []; for (let k = 1; k < kids.length; k++) { if (kids[k - 1].nextElementSibling !== kids[k] || getComputedStyle(kids[k]).marginTop !== getComputedStyle(kids[1]).marginTop) continue; gaps.push(kids[k].getBoundingClientRect().top - kids[k - 1].getBoundingClientRect().bottom); }
      if (gaps.length > 1 && Math.max(...gaps) - Math.min(...gaps) > 4) out.push(`page ${i + 1}: the space between sections varies (${gaps.map(g => Math.round(g / 3.78)).join(', ')} mm); keep it even`);
    }
    // A list set in columns fills every column equally (Konrad, 2026-12-03: a 3 + 2 list is not consistent).
    for (const l of s.querySelectorAll('.cc-chips')) { const cols = getComputedStyle(l).gridTemplateColumns.split(' ').filter(Boolean).length; const n = l.querySelectorAll('.cc-chip').length;
      if (getComputedStyle(l).display === 'grid' && cols > 1 && n % cols) out.push(`page ${i + 1}: a list in ${cols} columns has ${n} items, so its columns are uneven; use a multiple of ${cols}`); }
    // Lists side by side (do and do not): the same number of items, every item on one line, so the rows line up (Konrad, 2026-12-03).
    for (const row of s.querySelectorAll('.cc-actions')) { const lists = [...row.querySelectorAll(':scope > .cc-action > ul')]; if (lists.length < 2 || new Set(lists.map(l => Math.round(l.parentElement.getBoundingClientRect().top))).size > 1) continue;
      const n = new Set(lists.map(l => l.children.length)); if (n.size > 1) out.push(`page ${i + 1}: lists side by side have different numbers of items (${[...n].join(', ')}); make them match`);
      for (const li of lists.flatMap(l => [...l.children])) if (lines(li) > 1) { out.push(`page ${i + 1}: "${li.innerText.trim().slice(0, 30)}" runs to ${lines(li)} lines; keep each item in a row of lists to one line`); break; }
      const tops = lists.map(l => [...l.children].map(li => Math.round(li.getBoundingClientRect().top)));
      if (tops[0].some((t, k) => tops.some(tt => tt[k] !== undefined && Math.abs(tt[k] - t) > 2))) out.push(`page ${i + 1}: rows in lists side by side don't line up`); }
    // Text set in columns: the columns end on the same line.
    for (const c of s.querySelectorAll('.cc-cols-2')) { const ps = [...c.children]; const cols = {}; for (const q of ps) { const r = q.getBoundingClientRect(); const k = Math.round(r.left); cols[k] = Math.max(cols[k] || 0, r.bottom); }
      const ends = Object.values(cols); if (ends.length > 1 && Math.max(...ends) - Math.min(...ends) > lh(ps[0]) * 0.5) out.push(`page ${i + 1}: the two columns of "${(ps[0].innerText || '').slice(0, 30)}..." end ${Math.round((Math.max(...ends) - Math.min(...ends)) / lh(ps[0]))} line(s) apart; balance them`); }
    for (const el of s.querySelectorAll('*')) if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow === 'hidden' && !el.classList.contains('cc-sheet') && !el.querySelector(':scope > .cc-device')) out.push(`page ${i + 1}: text is cut off`);
  });
  const t = document.body.innerText;
  if (/\[\[|\{\{|lorem ipsum|\bTODO\b|\bTBC\b/i.test(t)) out.push('placeholder text left in the document');
  // Section headings: every hanging heading sits on one line, and either every section has a subheading line or none does (Konrad, 2026-12-03).
  const heads = [...document.querySelectorAll('.cc-block--headed:not(.cc-block--wide) > .cc-block__head .cc-h2')].filter(h => getComputedStyle(h.closest('.cc-block')).display === 'grid');
  for (const h of heads) { const n = Math.round(h.getBoundingClientRect().height / (parseFloat(getComputedStyle(h).lineHeight) || parseFloat(getComputedStyle(h).fontSize) * 1.1)); if (n > 1) out.push(`heading "${h.innerText.trim()}" runs to ${n} lines; section headings stay on one line (shorten it)`); }
  const kick = [...document.querySelectorAll('.cc-block--headed > .cc-block__head')].filter(hd => !hd.closest('.cc-panel-col')).map(hd => !!hd.querySelector('.cc-block__kicker'));
  const lay = [...document.querySelectorAll('.cc-block--headed')].filter(b => !b.closest('.cc-panel-col, .cc-pair')).map(b => getComputedStyle(b).display);
  if (new Set(lay).size > 1) out.push('some section headings hang in the left column and others sit above their text; place every heading the same way (drop "wide")');
  if (new Set(kick).size > 1) out.push(`${kick.filter(Boolean).length} of ${kick.length} sections have a subheading line; give every section one, or none`);
  if (/—|–/.test(t)) out.push('em or en dash found (house style uses a hyphen)');
  if (/\bpodiatrist|\bpodiatry/.test(t.replace(/myPod/g, ''))) out.push('"Podiatrist" or "Podiatry" not capitalised');
  if (/!/.test(t)) out.push('exclamation mark found (not used in house style)');
  // Missing profile details must leave nothing behind: no empty labelled line, no stray separator, no "undefined".
  if (/\b(undefined|null|NaN)\b/.test(t)) out.push('a missing detail printed as "undefined" or "null"');
  for (const kv of document.querySelectorAll('.cc-kv')) if (!(kv.querySelector('span')?.innerText || '').trim()) out.push(`a labelled line with no value ("${kv.innerText.trim()}")`);
  for (const line of t.split('\n').map(l => l.trim()).filter(Boolean)) if (/^[·,|/]|[·|/]$|· ·|, ,|^ABN$/.test(line)) out.push(`a stray separator or label: "${line.slice(0, 40)}"`);
  for (const el of document.querySelectorAll('p, span, li, div')) if (!el.children.length && el.getBoundingClientRect().height && !el.innerText.trim() && !el.closest('.cc-device, .cc-card-mark, .cc-card-photo, .cc-swatch, .cc-bs__band') && getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)' && getComputedStyle(el).backgroundImage === 'none' && getComputedStyle(el).position !== 'absolute' && getComputedStyle(el).borderTopWidth === '0px' && !el.matches('.cc-timeline *, .cc-crop, [class*="dot"], [class*="rule"], [class*="stripe"], [class*="band"]')) { out.push(`an empty line takes up space (${el.className || el.tagName})`); break; }
  return [...new Set(out)].slice(0, 20);
}, !!doc.sparse);
// Logos are never cut off (Konrad, 2026-12-04). Every logo and mark file must
// leave clear space inside its own frame (ink touching the edge gets clipped
// when it is drawn small), and no logo on the page may be clipped by its box.
problems.push(...await page.evaluate(async (markUri) => {
  const out = [];
  const files = new Map();
  for (const img of document.querySelectorAll('img[src^="data:image/svg"]')) if (!img.closest('.cc-device')) files.set(img.src, img.alt || img.className || 'logo');
  if (markUri && markUri.startsWith('data:image/svg')) files.set(markUri, 'mark');
  for (const [src, name] of files) {
    const im = new Image(); im.src = src; try { await im.decode(); } catch { continue; }
    const w = 400, h = Math.max(1, Math.round(400 * (im.naturalHeight || 1) / (im.naturalWidth || 1)));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data; const a = (x, y) => d[(y * w + x) * 4 + 3];
    let edge = false; for (let x = 0; x < w && !edge; x++) edge = a(x, 0) > 8 || a(x, h - 1) > 8; for (let y = 0; y < h && !edge; y++) edge = a(0, y) > 8 || a(w - 1, y) > 8;
    if (edge) out.push(`the ${name} file has ink touching the edge of its frame, so it gets cut off; give it clear space in its viewBox`);
  }
  for (const img of document.querySelectorAll('img.cc-logo')) { const r = img.getBoundingClientRect(); if (!r.width) continue;
    for (let el = img.parentElement; el && !el.matches('.cc-sheet'); el = el.parentElement) { const cs = getComputedStyle(el); if (cs.overflow === 'visible' && cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const b = el.getBoundingClientRect(); if (r.top < b.top - .5 || r.bottom > b.bottom + .5 || r.left < b.left - .5 || r.right > b.right + .5) { out.push(`a logo is cut off by its box (${el.className || el.tagName})`); break; } } }
  return [...new Set(out)];
}, brand.markUri));
// One typeface (Konrad, 2026-12-04: no serif anywhere in the graphic style). Every piece of text is set in the style's font,
// no callout is a rounded box, and in the graphic style no filled box or photo on any page is rounded.
problems.push(...await page.evaluate(({ family, graphic }) => {
  const out = [];
  if (graphic) { if (!document.fonts.check(`12px "${family}"`)) out.push(`${family} did not load`);
    for (const el of document.querySelectorAll('.cc-sheet *')) { if (!el.getBoundingClientRect().width || el.closest('.cc-specimen, .cc-bs__type')) continue;
      if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      const first = getComputedStyle(el).fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
      if (first !== family) { out.push(`"${el.innerText.trim().slice(0, 30)}" is set in ${first}; the graphic style uses ${family} only`); break; } }
    // Square corners (Konrad, 2026-12-04: no rounded tinted boxes). Every filled box (a colour or gradient fill) and every photo
    // on every page has square corners. Dots, chips and round photos (a radius of half the box or more) stay round.
    const filledBox = (el, cs) => el.tagName === 'IMG' || cs.backgroundImage !== 'none' || (cs.backgroundColor && cs.backgroundColor !== 'transparent' && !/rgba\(.*, 0\)$/.test(cs.backgroundColor));
    document.querySelectorAll('.cc-sheet').forEach((s, i) => { for (const el of s.querySelectorAll('*')) { const r = el.getBoundingClientRect(); if (r.height <= 12) continue;
      const cs = getComputedStyle(el); const rad = cs.borderTopLeftRadius; if (!(parseFloat(rad) > 0) || !filledBox(el, cs)) continue;
      if (rad.endsWith('%') ? parseFloat(rad) >= 50 : parseFloat(rad) >= Math.min(r.width, r.height) / 2 - .5) continue;
      out.push(`page ${i + 1}: a rounded box (${(el.innerText || el.className || el.tagName).trim().slice(0, 30)}...); the graphic style has square corners`); break; } }); }
  for (const c of document.querySelectorAll('.cc-callout')) if (parseFloat(getComputedStyle(c).borderTopLeftRadius) > 0) { out.push(`a callout has rounded corners ("${c.innerText.trim().slice(0, 30)}..."); callouts are square`); break; }
  return out;
}, { family: brand.font.family, graphic: styleName === 'graphic' }));
if (finalRender) { const text = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
  for (const [field, value] of defaulted) if (typeof value === 'string' && value.trim() && text.includes(value.trim()))
    problems.push(`${field} is still the made-up default ("${value.trim()}"); add it to the clinic's profile or leave it out`); }
// Patient material never shows how the evidence was graded (Konrad, 2026-12-06): it may say research supports
// the advice, in plain words, but a level, a grade or a DOI means nothing to a patient. docs/writing-guide.md.
// Citations: every superscript number has a reference in the list, and every reference is cited at least once.
{ const { cited, listed } = await page.evaluate(() => ({ cited: [...document.querySelectorAll('.cc-cite')].map(e => e.textContent.trim()), listed: [...document.querySelectorAll('.cc-cites > li')].map(e => e.dataset.n) }));
  const noRef = [...new Set(cited)].filter(n => !listed.includes(n)); const noMark = listed.filter(n => !cited.includes(n));
  if (noRef.length) problems.push(`citation ${noRef.join(', ')} has no reference in the list on the page`);
  if (noMark.length) problems.push(`reference ${noMark.join(', ')} is listed but no claim on the page cites it`);
  if (/\{ref:/.test(await page.evaluate(() => document.body.innerText))) problems.push('a citation marker {ref:...} was left unresolved on the page'); }
// The patient reference list is the one place a journal and a paper's own title may appear; the rest is checked.
if (audience === 'patient') { const text = (await page.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('.cc-cites').forEach(e => e.remove()); document.documentElement.appendChild(c); const t = c.innerText; c.remove(); return t; })).replace(/\s+/g, ' ');
  const JARGON = [[/\bNHMRC\b/, 'NHMRC'], [/\bGRADE\b/, 'GRADE'], [/\bLevel (I{1,3}|IV)(-[123])?\b/i, 'an evidence level'], [/\bgrade [A-D]\b/i, 'an evidence grade'],
    [/\b(very low|low|moderate|high) certainty\b/i, 'a GRADE certainty'], [/doi\.org|\bdoi:/i, 'a DOI'], [/\bPMID\b|PubMed/i, 'a PubMed id'], [/\bet al\b/i, '"et al."'],
    [/\bRCTs?\b|randomi[sz]ed controlled/i, 'a study design'], [/meta-analys[ie]s|systematic review/i, 'a study design']];
  for (const [re, what] of JARGON) { const m = text.match(re); if (m) problems.push(`patient material names ${what} ("${m[0]}"). Patients are never told how strong the research is: reference the claim with a {ref:<source id>} marker instead, or set "audience": "clinician" (docs/writing-guide.md)`); } }
problems.push(...promotionProblems);
// The standard disclaimer (proposal 46): exactly once, word for word, on every patient document.
// In the closing field it sits in the field's own padding, so it is checked against the trim instead: at least 4 mm inside it.
problems.push(...await page.evaluate(bleed => [...document.querySelectorAll('.cc-sheet--last .cc-end .cc-disclaimer')].flatMap(d => { const s = d.closest('.cc-sheet').getBoundingClientRect(); const gap = (s.bottom - d.getBoundingClientRect().bottom) / 3.7795 - bleed;
  return gap < 4 ? [`the disclaimer is ${Math.max(0, gap).toFixed(1)} mm from the trim; text stays 4 mm inside it`] : []; }), fmt.bleed));
if (audience === 'patient') { const want = fill(disclaimer.text); const got = await page.evaluate(() => [...document.querySelectorAll('.cc-disclaimer')].filter(e => e.getBoundingClientRect().height).map(e => e.innerText.replace(/\s+/g, ' ').trim()));
  if (got.length !== 1 || got[0] !== want) problems.push(`patient material must close with the standard disclaimer, once and word for word (system/disclaimer.json); found ${got.length ? got.map(t => `"${t.slice(0, 40)}..."`).join(', ') : 'none'}`); }
for (const [pg, f] of overfull) problems.push(`page ${pg} is ${Math.round(f * 100)}% full, so its parts are squeezed; leave out an optional block or move one to another page (the report lists each block's height)`);
// Tagged PDF with an outline (idea 44), so screen readers get headings, lists and reading order from the same render.
await page.pdf({ path: base + '.pdf', width: W + 'mm', height: H + 'mm', printBackground: true, preferCSSPageSize: true, tagged: true, outline: true });
if (!/\/StructTreeRoot/.test(fs.readFileSync(base + '.pdf', 'latin1'))) problems.push('the PDF has no tags (StructTreeRoot), so a screen reader cannot read it in order');
// Clinician references must stay clickable in the PDF: count the link annotations against the references.
const refCount = await page.locator('.cc-refs a[href]').count();
if (refCount) { const pdf = fs.readFileSync(base + '.pdf', 'latin1'); const links = (pdf.match(/\/URI\s*\(https:\/\/(doi\.org|pubmed\.ncbi\.nlm\.nih\.gov)/g) || []).length;
  if (links < refCount) problems.push(`only ${links} of ${refCount} reference links survived into the PDF`); }
let n = 0; for (const s of await page.locator('.cc-sheet').all()) { const b = await s.boundingBox(); const y = Math.ceil(b.y);
  await page.screenshot({ path: `${base}-p${++n}.png`, clip: { x: Math.round(b.x), y, width: Math.floor(b.width), height: Math.floor(b.y + b.height) - y }, fullPage: true }); }
await browser.close();
// The render report (idea 28): page fill, block heights and the problems, as JSON beside the PDF for the builder.
fs.writeFileSync(base + '.report.json', JSON.stringify({ slug: doc.slug, template: doc.template, format: fmtKey, audience, purpose, pages: pageFill.map((f, k) => ({ page: k + 1, ...f })), plan: planLines.map(l => l.text), origins, disclaimer: audience === 'patient' ? { id: disclaimer.id, version: disclaimer.version, status: disclaimer.status, evidenceRecord: disclaimerDiff === null ? 'not checked' : disclaimerDiff.length ? disclaimerDiff : 'matches' } : null, problems }, null, 2) + '\n');
console.log(`${doc.slug}: ${n} page(s), ${fmt.label} -> ${base}.pdf`);
const own = origins.filter(o => o.kind !== 'reviewed'); if (own.length) console.log(`not reviewed: ${own.map(o => `${o.heading} (${o.kind === 'clinic' ? 'clinic' : o.changed ? 'edited' : 'marked edited, same words'})`).join(', ')}`);
if (pageFill.length) console.log(`page fill: ${pageFill.map((x, k) => `p${k + 1} ${Math.round(x.fill * 100)}%`).join(', ')}`);
if (problems.length) { console.error('CHECK FAILED:\n - ' + problems.join('\n - ')); process.exit(1); }
console.log('checks passed');

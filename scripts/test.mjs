#!/usr/bin/env node
// npm test: render every sparse test profile, example and brand style guide, and fail if any
// document fails to render or fails a layout check. Each file in tests/must-fail must be refused
// by a normal render. Each file in tests/final must instead be
// refused by a --final render, because it would print a made-up default or an unapproved disclaimer. Output goes to the system temp folder.
//   node scripts/test.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { root, jsonIn, brandStyleGuides, render, renderCapture } from './lib/render-each.mjs';
import { resolveCitations } from './lib/citations.mjs';

const outDir = path.join(os.tmpdir(), 'cc-test-out');
// Documents built from evidence records read the snapshot in tests/evidence/repo, so the tests never need the
// private evidence repository and always see the same records (including the made-up must-fail ones).
const evidence = ['--evidence', path.join('tests', 'evidence', 'repo')];
const files = [...jsonIn(path.join('tests', 'profiles')), ...jsonIn('examples'), ...brandStyleGuides()];
const failed = [];
for (const f of files) {
  const ok = render(f, ['--out', outDir, ...evidence]);
  console.log(`${ok ? 'pass' : 'FAIL'}  ${f}`);
  if (!ok) failed.push(f);
}
// Final renders must refuse a made-up default or an unapproved disclaimer: each of these is expected to FAIL with --final.
// "_evidence" names the evidence repository to render with, and "_expect" text the refusal must contain.
for (const f of jsonIn(path.join('tests', 'final'))) {
  const d = JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
  const r = renderCapture(f, ['--out', outDir, '--final', ...(d._evidence ? ['--evidence', path.join(...d._evidence.split('/'))] : [])]);
  const refused = !r.ok && (!d._expect || r.stderr.includes(d._expect));
  console.log(`${refused ? 'pass' : 'FAIL'}  ${f} (final render refuses it${d._expect ? `: ${d._expect}` : ''})`);
  if (!refused) { if (!r.ok) console.log(r.stderr.trim().split('\n').filter(l => l.startsWith('Error')).join('\n')); failed.push(f); }
}
// Must-fail documents (tests/must-fail): each breaks a rule the renderer enforces, such as evidence
// jargon on patient material, and must be refused by a normal render.
for (const f of jsonIn(path.join('tests', 'must-fail'))) {
  // "_expect" names text the refusal must contain, so a document refused for some other reason does not pass.
  const expect = JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'))._expect;
  const r = renderCapture(f, ['--out', outDir, ...evidence]);
  const refused = !r.ok && (!expect || r.stderr.includes(expect));
  console.log(`${refused ? 'pass' : 'FAIL'}  ${f} (render refuses it${expect ? `: ${expect}` : ''})`);
  if (!refused) { if (!r.ok) console.log(r.stderr.trim().split('\n').filter(l => l.startsWith('Error')).join('\n')); failed.push(f); }
}
// A document built from evidence records renders exactly as the same document typed by hand (issue 19).
{
  const a = path.join(outDir, 'from-records'), b = path.join(outDir, 'typed');
  const rec = path.join('examples', 'clinic-chimp-clinical-reference-records.json'), twin = path.join('tests', 'evidence', 'typed-twin.json');
  const same = render(rec, ['--out', a, ...evidence]) && render(twin, ['--out', b]) &&
    fs.readFileSync(path.join(a, 'clinic-chimp-clinical-reference-records.html'), 'utf8') === fs.readFileSync(path.join(b, 'clinic-chimp-clinical-reference-records.html'), 'utf8');
  console.log(`${same ? 'pass' : 'FAIL'}  ${twin} (records render the same as typed values)`);
  if (!same) failed.push(twin);
}
// One reference per claim, the strongest (Konrad, 2026-12-07): a marker listing several sources cites only the one
// with the highest NHMRC level, then the newest. Made-up sources, so no clinical claim is made.
{
  const src = (level, year, title) => ({ authors: ['Test A'], year, title, journal: 'Test', nhmrc_level: level });
  const local = { low: src('IV', 2026, 'Case series'), rct: src('II', 2020, 'Trial'), old: src('I', 2001, 'Old review'), sr: src('I', 2024, 'New review') };
  const data = { a: 'Claim one.{ref:low|rct|old|sr}', b: 'Claim two.{ref:low}', c: 'Claim three.{ref:rct|low}' };
  const r = resolveCitations(data, { local, audience: 'patient', template: 'a4' });
  const texts = r.items.map(i => i.text);
  const ok = texts.length === 3 && texts[0].includes('New review') && texts[1].includes('Case series') && texts[2].includes('Trial');
  console.log(`${ok ? 'pass' : 'FAIL'}  citations cite only the strongest source a marker lists`);
  if (!ok) failed.push('citations: strongest source');
}
// The render report (idea 28): every A4 example writes <slug>.report.json beside its PDF with a fill for each page. Up to 105% is a tight page whose parts give a little; past that a page is squeezed.
for (const f of jsonIn('examples')) { const d = JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')); if (d.template !== 'a4') continue;
  let r = null; try { r = JSON.parse(fs.readFileSync(path.join(outDir, d.slug + '.report.json'), 'utf8')); } catch {}
  const ok = !!r && r.pages.length > 0 && r.pages.every(pg => typeof pg.fill === 'number' && pg.fill > 0 && pg.fill <= 1.05 && Array.isArray(pg.blocks));
  console.log(`${ok ? 'pass' : 'FAIL'}  ${f} (page fill reported, no page over 105%)`);
  if (!ok) failed.push(f + ' (report)'); }
// Where the words came from (proposal 18): the report lists each block's origin, the reviewed one unchanged and the
// clinician's edit and the clinic's own words named. Every patient document reports the standard disclaimer (proposal 46).
{ let r = null; try { r = JSON.parse(fs.readFileSync(path.join(outDir, 'test-origins.report.json'), 'utf8')); } catch {}
  const kinds = r ? r.origins.map(o => `${o.kind}:${o.changed}`).join(',') : '';
  const ok = kinds === 'reviewed:false,edited:true,clinic:null' && r.disclaimer?.id === 'standard-disclaimer' && r.pages[0].blocks.filter(b => b.origin && b.origin !== 'reviewed').length === 2;
  console.log(`${ok ? 'pass' : 'FAIL'}  tests/profiles/origins.json (report names each block's origin and the disclaimer)`);
  if (!ok) failed.push('origins report'); }
console.log('');
if (failed.length) {
  console.log(`${failed.length} of ${files.length} documents FAILED:`);
  for (const f of failed) console.log(`  FAILED: ${f}`);
  process.exit(1);
}
console.log(`all documents pass (${files.length} rendered, output in ${outDir})`);

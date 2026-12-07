#!/usr/bin/env node
// npm test: render every sparse test profile, example and brand style guide, and fail if any
// document fails to render or fails a layout check. Each file in tests/must-fail must be refused
// by a normal render. Each file in tests/final must instead be
// refused by a --final render, because it would print a made-up default. Output goes to the system temp folder.
//   node scripts/test.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { root, jsonIn, brandStyleGuides, render, renderCapture } from './lib/render-each.mjs';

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
// Final renders must refuse a made-up default: each of these is expected to FAIL with --final.
for (const f of jsonIn(path.join('tests', 'final'))) {
  const refused = !render(f, ['--out', outDir, '--final'], true);
  console.log(`${refused ? 'pass' : 'FAIL'}  ${f} (final render refuses made-up defaults)`);
  if (!refused) failed.push(f);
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
console.log('');
if (failed.length) {
  console.log(`${failed.length} of ${files.length} documents FAILED:`);
  for (const f of failed) console.log(`  FAILED: ${f}`);
  process.exit(1);
}
console.log(`all documents pass (${files.length} rendered, output in ${outDir})`);

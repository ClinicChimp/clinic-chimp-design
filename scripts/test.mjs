#!/usr/bin/env node
// npm test: render every sparse test profile, example and brand style guide, and fail if any
// document fails to render or fails a layout check. Each file in tests/must-fail must be refused
// by a normal render. Each file in tests/final must instead be
// refused by a --final render, because it would print a made-up default. Output goes to the system temp folder.
//   node scripts/test.mjs
import os from 'node:os'; import path from 'node:path';
import { jsonIn, brandStyleGuides, render } from './lib/render-each.mjs';

const outDir = path.join(os.tmpdir(), 'cc-test-out');
const files = [...jsonIn(path.join('tests', 'profiles')), ...jsonIn('examples'), ...brandStyleGuides()];
const failed = [];
for (const f of files) {
  const ok = render(f, ['--out', outDir]);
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
  const refused = !render(f, ['--out', outDir], true);
  console.log(`${refused ? 'pass' : 'FAIL'}  ${f} (render refuses it)`);
  if (!refused) failed.push(f);
}
console.log('');
if (failed.length) {
  console.log(`${failed.length} of ${files.length} documents FAILED:`);
  for (const f of failed) console.log(`  FAILED: ${f}`);
  process.exit(1);
}
console.log(`all documents pass (${files.length} rendered, output in ${outDir})`);

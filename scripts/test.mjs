#!/usr/bin/env node
// npm test: render every sparse test profile, example and brand style guide, and fail if any
// document fails to render or fails a layout check. Output goes to the system temp folder.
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
console.log('');
if (failed.length) {
  console.log(`${failed.length} of ${files.length} documents FAILED:`);
  for (const f of failed) console.log(`  FAILED: ${f}`);
  process.exit(1);
}
console.log(`all documents pass (${files.length} rendered, output in ${outDir})`);

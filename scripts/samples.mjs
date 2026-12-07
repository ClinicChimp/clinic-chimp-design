#!/usr/bin/env node
// npm run samples: render every example, cropped, into samples-out/ in the repository.
// Stops at the first document that fails, and names it.
//   node scripts/samples.mjs
import path from 'node:path';
import { root, jsonIn, render } from './lib/render-each.mjs';

const outDir = path.join(root, 'samples-out');
const files = jsonIn('examples');
for (const f of files) {
  if (!render(f, ['--crop', '--out', outDir, '--evidence', process.env.EVIDENCE_REPO || path.join(root, 'tests', 'evidence', 'repo')])) { console.error(`FAILED: ${f}`); process.exit(1); }
  console.log(`done  ${f}`);
}
console.log(`\n${files.length} samples rendered into ${outDir}`);

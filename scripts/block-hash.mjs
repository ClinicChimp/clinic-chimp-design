#!/usr/bin/env node
// Prints the hash of every block and advice entry in a content file, for the "hash" of a reviewed block's origin
// (scripts/lib/origins.mjs). Run it on the reviewed words, and copy the hash into the block's origin when it is approved.
//   node scripts/block-hash.mjs <content.json>
import fs from 'node:fs';
import { blockHash, eachPart } from './lib/origins.mjs';
const file = process.argv[2];
if (!file) { console.error('usage: block-hash.mjs <content.json>'); process.exit(2); }
const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
eachPart(doc.data, (o, at) => {
  const r = o.origin; const mark = r && r.hash ? (blockHash(o) === r.hash ? ' (matches its origin)' : ` (origin says ${r.hash})`) : '';
  console.log(`${blockHash(o)}  ${at}  ${o.heading || o.label || o.type || o.kind}${mark}`);
});

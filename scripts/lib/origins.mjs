// Where each block's words came from (proposal handouts 18, Konrad 2026-12-07). Clinic Chimp's own Podiatrists review
// the template blocks; a clinician may then edit one for a patient, or add the clinic's own. A block or advice entry
// says which with "origin":
//   {"kind": "reviewed", "id": "<block id>", "version": 3, "hash": "sha256-..."}  the reviewed words, printed exactly
//   {"kind": "edited",   "id": "<block id>", "version": 3, "hash": "sha256-..."}  a clinician's edit of that block
//   {"kind": "clinic"}                                                           the clinic's own words, never reviewed
// The hash is taken over the block's words and settings (every field but "origin" and "_" notes, at any depth), so a
// reviewed block whose words changed by even one character no longer matches, and the render refuses it unless it is
// marked "edited". Print the hash for a block with: node scripts/block-hash.mjs <content.json>
import crypto from 'node:crypto';

export const ORIGIN_KINDS = ['reviewed', 'edited', 'clinic'];
export const ORIGIN_MARKS = { edited: 'Edited by the clinician', clinic: "The clinic's own words" };
const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']'
  : v && typeof v === 'object' ? '{' + Object.keys(v).filter(k => k !== 'origin' && k[0] !== '_').sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}'
  : JSON.stringify(v);
export const blockHash = b => 'sha256-' + crypto.createHash('sha256').update(canon(b)).digest('hex').slice(0, 16);
const isPart = o => typeof o.type === 'string' || typeof o.kind === 'string';
const label = o => o.heading || o.label || o.title || o.type || o.kind;

// Every block or advice entry in the content, with a path, for the hash tool.
export function eachPart(data, fn) {
  const walk = (o, at) => { if (Array.isArray(o)) return o.forEach((x, i) => walk(x, `${at}[${i}]`)); if (!o || typeof o !== 'object') return;
    if (isPart(o)) fn(o, at); for (const [k, v] of Object.entries(o)) if (k !== 'origin') walk(v, `${at}.${k}`); };
  walk(data, 'data');
}

// Checks every origin against the words as written in the content file (before references and profile details are
// filled in), then replaces it with the marks the templates and the render report read. Returns the list for the report.
export function checkOrigins(data) {
  const found = [];
  const walk = (o, at) => {
    if (Array.isArray(o)) return o.forEach((x, i) => walk(x, `${at}[${i}]`)); if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) if (k !== 'origin') walk(v, `${at}.${k}`);
    if (!('origin' in o)) return;
    const r = o.origin;
    if (!isPart(o)) throw new Error(`${at}: "origin" goes on a block or an advice entry`);
    if (!r || typeof r !== 'object' || !ORIGIN_KINDS.includes(r.kind)) throw new Error(`${at}: "origin" needs a kind, one of: ${ORIGIN_KINDS.join(', ')}`);
    if (r.kind !== 'clinic' && (typeof r.id !== 'string' || !r.id.trim() || !Number.isInteger(r.version) || r.version < 1 || !/^sha256-[0-9a-f]{16}$/.test(r.hash || '')))
      throw new Error(`${at}: a ${r.kind} origin names the reviewed block: "id", "version" (a whole number) and its "hash" (node scripts/block-hash.mjs)`);
    const now = blockHash(o);
    if (r.kind === 'reviewed' && now !== r.hash)
      throw new Error(`${at} ("${label(o)}") is marked as reviewed text (${r.id} version ${r.version}), but its words differ from the reviewed version. Print reviewed text exactly, or mark the origin "edited" so it shows as the clinician's own edit`);
    found.push({ at, heading: label(o), kind: r.kind, id: r.id || null, version: r.version ?? null, changed: r.kind === 'edited' ? now !== r.hash : r.kind === 'reviewed' ? false : null });
    delete o.origin; o.originKind = r.kind; o.originMark = ORIGIN_MARKS[r.kind] || null;
  };
  walk(data, 'data');
  return found;
}

// Evidence records (issue 19): build clinician `evidence` and `references` blocks from a local checkout of the
// evidence repository (ClinicChimp/clinic-chimp-evidence) instead of typing levels, grades and DOIs by hand.
//   evidence item   {"from": "<recommendation id>"}  -> statement, NHMRC levels, NHMRC grade, GRADE certainty, refs
//   references      {"type": "references", "from": "evidence"} -> every source behind those items, numbered in order of first use
// The repository is given by --evidence <path> or the EVIDENCE_REPO environment variable. A missing or superseded
// record, or a retracted source, fails the render. A final render also refuses a record that is not approved yet.
// Hand-typed evidence and references blocks keep working unchanged.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const LEVELS = ['I', 'II', 'III-1', 'III-2', 'III-3', 'IV'];
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
// Vancouver style for clinicians: up to six authors, then "et al.".
const authorLine = list => { const names = (list || []).filter(a => !/^et al\.?$/i.test(a.trim())); const more = names.length > 6 || names.length < (list || []).length;
  return names.slice(0, 6).join(', ') + (more ? ', et al.' : ''); };

const walk = (o, fn) => { if (Array.isArray(o)) return o.forEach(x => walk(x, fn)); if (o && typeof o === 'object') { if (typeof o.type === 'string') fn(o); for (const v of Object.values(o)) walk(v, fn); } };

export function resolveEvidence(pages, { repo, final }) {
  const evidence = []; const refBlocks = [];
  walk(pages, b => { if (b.type === 'evidence') evidence.push(b); if (b.type === 'references') refBlocks.push(b); });
  const fromItems = evidence.flatMap(b => (b.items || []).filter(i => i && i.from));
  const fromRefs = refBlocks.filter(b => b.from !== undefined);
  if (!fromItems.length && !fromRefs.length) return;
  if (fromRefs.some(b => b.from !== 'evidence')) throw new Error('A references block takes "from": "evidence" (every source behind the evidence items), or hand-typed items');
  if (fromRefs.some(b => b.items)) throw new Error('A references block "from": "evidence" builds its own items; remove the hand-typed ones');
  const typedItems = evidence.flatMap(b => (b.items || []).filter(i => i && !i.from));
  if (fromItems.length && typedItems.length) throw new Error('Evidence items here mix {"from": ...} records with hand-typed ones, so their reference numbers would clash. Use records for every item, or type them all.');
  if (fromItems.length && fromRefs.length !== 1) throw new Error(`Evidence items built from records need exactly one references block with "from": "evidence" to number their sources (found ${fromRefs.length})`);
  if (!fromItems.length) throw new Error('A references block "from": "evidence" needs evidence items built from records ({"from": "<recommendation id>"})');

  if (!repo) throw new Error('Evidence items use {"from": ...} records: give the evidence repository with --evidence <path> or EVIDENCE_REPO (a local checkout of ClinicChimp/clinic-chimp-evidence)');
  const dir = path.resolve(repo, 'data');
  if (!fs.existsSync(path.join(dir, 'recommendations'))) throw new Error(`No evidence repository at ${path.resolve(repo)} (data/recommendations is missing)`);
  let YAML; try { YAML = require('yaml'); } catch { throw new Error('Reading evidence records needs the yaml package: run npm install'); }
  const read = (kind, id) => { const p = path.join(dir, kind, id + '.yaml'); if (!/^[a-z0-9][a-z0-9.-]*$/i.test(id) || !fs.existsSync(p)) return null; return YAML.parse(fs.readFileSync(p, 'utf8')); };
  // A record is superseded when its own approval says so, or another recommendation names it in "supersedes".
  const supersededBy = {};
  for (const f of fs.readdirSync(path.join(dir, 'recommendations')).filter(f => f.endsWith('.yaml'))) {
    const r = YAML.parse(fs.readFileSync(path.join(dir, 'recommendations', f), 'utf8')) || {};
    for (const old of [].concat(r.supersedes || [])) supersededBy[old] = r.id;
  }

  const order = []; const sources = {};
  for (const item of fromItems) {
    const id = item.from; const at = `Evidence record "${id}"`;
    const extra = Object.keys(item).filter(k => k !== 'from'); if (extra.length) throw new Error(`${at}: an item built from a record takes only "from" (remove ${extra.join(', ')})`);
    const rec = read('recommendations', id);
    if (!rec) throw new Error(`${at} is missing from the evidence repository (${path.join(dir, 'recommendations', id + '.yaml')})`);
    const status = rec.approval && rec.approval.status;
    if (status === 'superseded' || supersededBy[id]) throw new Error(`${at} is superseded${supersededBy[id] ? ` by "${supersededBy[id]}"` : ''}; cite the current recommendation`);
    if (final && status !== 'approved') throw new Error(`${at} is ${status || 'not approved'}; a final render uses approved recommendations only`);
    const refs = [];
    for (const fid of rec.findings || []) {
      const finding = read('source_findings', fid); if (!finding) throw new Error(`${at}: its finding "${fid}" is missing`);
      const sid = finding.source; const src = sources[sid] || read('sources', sid);
      if (!src) throw new Error(`${at}: the source "${sid}" behind finding "${fid}" is missing`);
      if (src.status === 'retracted') throw new Error(`${at}: its source "${sid}" (${src.title}) is retracted; the recommendation must be reviewed before it is printed`);
      if (!sources[sid]) { sources[sid] = src; order.push(sid); }
      const n = order.indexOf(sid) + 1; if (!refs.includes(n)) refs.push(n);
    }
    if (!refs.length) throw new Error(`${at} has no findings, so nothing supports it`);
    const counts = (rec.evidence_levels && rec.evidence_levels.counts) || {};
    const levels = LEVELS.filter(l => counts[l]);
    delete item.from;
    Object.assign(item, { statement: rec.statement, level: levels.join(', ') || null, grade: rec.nhmrc_grade || null, certainty: cap(rec.certainty) || null, refs: refs.sort((a, b) => a - b).join(', ') });
  }
  const refBlock = fromRefs[0]; delete refBlock.from;
  refBlock.items = order.map(sid => { const s = sources[sid]; const title = String(s.title || '').trim();
    return { authors: authorLine(s.authors), year: s.year ? String(s.year) : null, title: /[.?!]$/.test(title) ? title : title + '.', journal: s.journal || null, doi: s.doi || null, pmid: s.pmid ? String(s.pmid) : null }; });
}

// The standard disclaimer (issue 27): system/disclaimer.json must match its record in the evidence repository,
// data/disclaimers/<id>.yaml. Returns what differs (an empty list when they match), or null without a repository.
export function compareDisclaimer(disclaimer, repo) {
  if (!repo) return null;
  const p = path.resolve(repo, 'data', 'disclaimers', disclaimer.id + '.yaml');
  if (!/^[a-z0-9][a-z0-9.-]*$/i.test(disclaimer.id) || !fs.existsSync(p)) return [`its record is missing from the evidence repository (${p})`];
  let YAML; try { YAML = require('yaml'); } catch { throw new Error('Reading evidence records needs the yaml package: run npm install'); }
  const rec = YAML.parse(fs.readFileSync(p, 'utf8')) || {};
  const diff = ['id', 'version', 'text'].filter(k => String(rec[k]) !== String(disclaimer[k])).map(k => `its ${k} differs from the record in the evidence repository`);
  const status = rec.approval && rec.approval.status;
  if (status !== 'approved') diff.push(`its record in the evidence repository is ${status || 'not approved'}`);
  return diff;
}

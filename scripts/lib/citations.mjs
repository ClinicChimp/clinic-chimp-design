// Numbered citations for patient documents (idea 03, Konrad, 2026-12-07). Any text may carry a marker,
// {ref:<source id>}, right after the claim it supports. Markers become small superscript numbers, numbered in order
// of first use, and the document gets a numbered Harvard-style reference list (authors, year, title, journal,
// volume, pages; never a DOI, PubMed id, level or grade). The source is looked up in the content file's own
// "sources" map, then in the evidence repository (--evidence <path> or EVIDENCE_REPO, data/sources/<id>.yaml).
// A4 prints the list at the foot of the last page, before the closing field; a DL prints it on the back panel.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

export const MARKER = /\{ref:([^}\s]*)\}/g;
// Placeholders that survive Mustache's escaping; the renderer turns them into <sup> after rendering.
export const OPEN = '', CLOSE = '';
export const supHtml = html => html.replace(/(\d+)/g, '<sup class="cc-cite">$1</sup>');

// Harvard: "Surname, I.I." for each author; up to three named, four or more as the first author "et al.".
const harvardName = a => { const m = String(a).trim().match(/^(.*?)\s+([A-Z]{1,4})$/); return m ? `${m[1]}, ${[...m[2]].map(c => c + '.').join('')}` : String(a).trim(); };
const harvardAuthors = list => { const names = (list || []).filter(a => !/^et al\.?$/i.test(String(a).trim())).map(harvardName);
  if (!names.length) return '';
  if (names.length > 3 || names.length < (list || []).length) return `${names[0]} et al.`;
  return names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]; };
export const harvard = s => {
  const title = String(s.title || '').trim().replace(/\.$/, '');
  const vol = s.volume ? String(s.volume) + (s.issue ? `(${s.issue})` : '') : '';
  const head = `${harvardAuthors(s.authors)}${s.year ? ` (${s.year})` : ''}`.trim();
  const rest = [`'${title}'`, s.journal, vol, s.pages ? `pp. ${String(s.pages).replace(/[\u2013\u2014]/g, '-')}` : ''].filter(Boolean);
  return `${head} ${rest.join(', ')}.`;
};

export function resolveCitations(data, { local, repo, audience, template }) {
  const order = []; const where = {};
  const visit = (o, at) => {
    if (Array.isArray(o)) return o.forEach((x, i) => typeof x === 'string' ? (o[i] = mark(x, `${at}[${i}]`)) : visit(x, `${at}[${i}]`));
    if (o && typeof o === 'object') for (const k of Object.keys(o)) typeof o[k] === 'string' ? (o[k] = mark(o[k], `${at}.${k}`)) : visit(o[k], `${at}.${k}`);
  };
  const mark = (s, at) => s.replace(MARKER, (m, id) => {
    if (!id) throw new Error(`${at}: an empty citation marker ${m}; write {ref:<source id>}`);
    if (!order.includes(id)) { order.push(id); where[id] = at; }
    return OPEN + (order.indexOf(id) + 1) + CLOSE;
  });
  visit(data, 'data');
  const listed = Object.keys(local || {});
  if (!order.length) { if (listed.length) throw new Error(`The content lists sources (${listed.join(', ')}) but no text cites them; add a {ref:<id>} marker beside each claim or remove the source`); return null; }
  if (audience !== 'patient') throw new Error(`Citation markers ({ref:...}) are for patient documents; a clinician document uses the evidence and references blocks (${where[order[0]]})`);
  if (!['a4', 'dl'].includes(template)) throw new Error(`Citation markers print on A4 and DL documents only, not on a ${template}`);
  const unused = listed.filter(id => !order.includes(id));
  if (unused.length) throw new Error(`The content lists sources that no text cites: ${unused.join(', ')}. Every reference needs a marker, and every marker a reference`);
  let YAML = null;
  const fromRepo = id => {
    if (!repo || !/^[a-z0-9][a-z0-9.-]*$/i.test(id)) return null;
    const p = path.resolve(repo, 'data', 'sources', id + '.yaml'); if (!fs.existsSync(p)) return null;
    YAML ||= require('yaml'); return YAML.parse(fs.readFileSync(p, 'utf8'));
  };
  const items = order.map((id, i) => {
    const s = (local && local[id]) || fromRepo(id);
    if (!s) throw new Error(`The marker {ref:${id}} at ${where[id]} has no reference: add it to the content's "sources", or give the evidence repository with --evidence <path> or EVIDENCE_REPO`);
    if (s.status === 'retracted') throw new Error(`The source "${id}" cited at ${where[id]} is retracted; remove the claim or cite a current source`);
    if (!s.title || !s.year || !(s.authors || []).length) throw new Error(`The source "${id}" needs authors, a year and a title for its reference`);
    return { n: i + 1, text: harvard(s) };
  });
  return { items };
}

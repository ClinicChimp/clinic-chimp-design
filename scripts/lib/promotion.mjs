// What a document is for (proposal handouts 40, Konrad 2026-12-07): "purpose": "information" (the default) or
// "promotion". A promotion advertises a service, so it follows the rules for advertising a regulated health service
// (the National Law, section 133, and Ahpra's advertising guidelines): no testimonials, nothing that promises an
// outcome or creates an unreasonable expectation of benefit, and every claim of benefit backed by acceptable evidence.
// The renderer reads every piece of text and, in a promotion:
//   - refuses a testimonial or a review (quoted praise, star ratings, "what our patients say");
//   - refuses an outcome promise (guaranteed, cure, permanent, pain-free, 100%, "will fix");
//   - refuses a sentence that claims a benefit (relieves, reduces, improves, heals, effective, proven, faster...)
//     without a reference marker, {ref:<source id>}, or an https link to its source.
// The word lists catch the common shapes, not every one: a Clinic Chimp Podiatrist still reviews a promotion.
import { OPEN, CLOSE } from './citations.mjs';

export const PURPOSES = ['information', 'promotion'];
const TESTIMONIAL = [/testimonial/i, /what (our|my) (patients|clients|customers) (say|said|think)/i, /\b(google|patient|customer|client) reviews?\b/i,
  /[★⭐]/, /\b([1-5](\.\d)?|five|four)[- ]stars?\b/i, /[“"][^”"]{12,}[”"]\s*[-–]\s*\S/, /\b(happy|satisfied|delighted) (patient|client|customer)s?\b/i];
const PROMISE = [/\bguarantee\w*/i, /\bcure[sd]?\b/i, /\bpermanent(ly)?\b/i, /\bpain[- ]free\b/i, /\b100 ?(%|per ?cent)/i, /\bno more (pain|heel pain|foot pain)\b/i,
  /\bwill (fix|cure|stop|end|heal|get rid of|resolve)\b/i, /\bmiracle\b/i, /\bfor good\b/i, /\bnever (come|comes) back\b/i, /\bevery (patient|client)\b/i];
const BENEFIT = /\b(reliev\w*|reduc\w*|improv\w*|heal\w*|effective\w*|proven|faster|quicker|speeds? up|success(ful)?|recover\w*|eas(e|es|ing)|results?|works?)\b/i;

const strings = (o, at, out = []) => {
  if (typeof o === 'string') out.push({ at, text: o });
  else if (Array.isArray(o)) o.forEach((x, i) => strings(x, `${at}[${i}]`, out));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (k[0] !== '_' && !['image', 'icon', 'slot', 'citations', 'origin', 'type', 'kind', 'tone'].includes(k)) strings(v, `${at}.${k}`, out);
  return out;
};
const sentences = t => t.split(/(?<=[.!?])\s+/).filter(s => s.trim());
const show = s => s.replace(new RegExp(OPEN + '\\d+' + CLOSE, 'g'), '').trim().slice(0, 90);

// Run after the reference markers are resolved (a cited sentence then holds OPEN). Returns the problems found.
export function checkPromotion(data) {
  const out = [];
  for (const { at, text } of strings(data, 'data')) for (const s of sentences(text)) {
    const t = TESTIMONIAL.find(re => re.test(s)); if (t) { out.push(`${at}: a promotion may not carry a testimonial or review ("${show(s)}")`); continue; }
    const p = PROMISE.find(re => re.test(s)); if (p) { out.push(`${at}: a promotion may not promise an outcome ("${s.match(p)[0]}" in "${show(s)}"); say what the treatment aims to do and who it may help`); continue; }
    if (BENEFIT.test(s) && !s.includes(OPEN) && !/https:\/\//.test(s)) out.push(`${at}: a benefit claim in a promotion needs a reference ("${show(s)}"); add {ref:<source id>} after it, or take the claim out`);
  }
  return out;
}

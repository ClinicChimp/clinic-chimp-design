# Design brief

Konrad's standing brief (3 December 2026) for every website, document, PDF and media asset:

> Design as a principal product designer and award-winning creative developer would, to Awwwards Site of the Day standard: exceptional art direction, typography, motion and interaction. Use GSAP, shaders and Three.js on websites where they genuinely enhance the experience. A light overall aesthetic with Clinic Chimp colours: modern, with a clear editorial layout that is still clear for patients and practitioners, and strong typographic treatments.

## What that means in print

- **No italics for emphasis (Konrad, 2026-12-03).** An italic accent word reads as AI-made. Emphasis comes from colour and scale in the same face. Clinic Chimp in the graphic style is the default; `system/editorial.css` is kept for comparison.
- **No raster or fuzzy logo in backgrounds.** The device is the brand's mark as a crisp vector, cropped off the edge. Grain inside colour fields is wanted.
- **Type does the work.** One face, Instrument Sans, for display and reading alike (Konrad, 2026-12-04: no serif anywhere; the render fails any text in another face in the graphic style). No decoration that a patient has to read around: no gradients behind text, no icons standing in for words.
- **Light.** White page, warm paper tints, one brand colour used sparingly for accents and the call to action.
- **Patient clarity wins.** Body text at 9 point or more, strong contrast (brand colours are checked against WCAG AA), one idea per block, safety advice always in an alert box.
- **Uniform.** Every document is built from the same blocks. Clinics change colours and logo, never type or layout.

## Layout rules (Konrad, 2026-12-03)

These are checked by `scripts/render.mjs` on every render, and a render that breaks one fails.

1. **Never a line under a coloured panel.** White space separates a filled box (call to action, callout, price box) from what follows. The page folio has no rule.
2. **Never two lines together.** A divided section straight after the top bar or a ruled block drops its own rule.
3. **Even spacing inside boxes.** The same space above and below the content, and a box's label sits closer to its text than to the box edge. Boxes side by side in a row are always the same height (Konrad, 2026-12-03); the content sits at the top and any extra space falls at the bottom of the shorter boxes.
4. **Numbered and listed items match.** In a set of steps or features, every heading runs to the same number of lines, and every item's text does too. Rewrite the words to fit; never pad or shrink.
5. **Columns end together.** Text set in two columns ends on the same line in each column.
6. **A small meta style for reference details.** Codes, hex values, item numbers and similar details sit in `cc-meta` (small tracked capitals), below the item's heading and clearly separated from any description.
7. **Lists in columns fill every column equally (Konrad, 2026-12-03).** A two-column list has an even number of items; reword or merge items to fit, never leave a 3 + 2 list.
8. **Section headings sit on a subtle shaded panel** that fades down the section, so sections read as units without lines.
9. **Alerts keep the brand's own red tint** on every background; move an alert to a white panel rather than recolour it.
10. **Logos are never cut off (Konrad, 2026-12-04).** Every SVG logo and mark leaves clear space inside its own frame (ink touching the edge loses a sliver when drawn small), no logo is clipped by its box, and a logo is capped in height so a tall or square clinic logo still fits. `new-brand.mjs` adds the clear space to an uploaded SVG; the render fails otherwise.

## The page system (Konrad, 2026-12-03: "you are an Awwwards-winning designer", not loyal to the old myPod flyers)

These templates are the parts every future brochure, flyer and catalogue is built from, so the parts themselves must look finished.

- **Swiss editorial grid.** A section hangs its heading in a 44 mm left column and sets its body on the right, under one fine rule. Every section in a document places its heading the same way: don't mix hanging headings with `"wide": true` ones.
- **Display type does the work.** The first page after a cover is white with the title at 78 pt. Statements run at 32 to 40 pt; a statement that ends a page sits on the page's foot.
- **Numbers, not boxes.** Facts are large light numerals with a small unit in the brand colour (`value`, `unit`, `note`) with no rule of their own. Steps carry large light numerals, no rule.
- **Index lists.** Lists of terms (chips) are set in two columns with a small brand dot, not as pills or ruled lines.
- **Duotone photography.** `"tone": "brand"` turns a photograph into the brand's deep colour and a pale tint, bled across the full page width; `"tone": "paper"` sets a diagram on the tint. Every photograph then belongs to the same family whatever its source.
- **A closing field.** The last page ends in deep colour bled to three edges, carrying the call to action at display size and the clinic's details on the same grid as the sections.
- **Tinted cards** only where content is a set of equal parts (how it works, do and do not, safety), always the same height in a row.
- **Advice has fixed parts (Konrad, 2026-12-07).** Patient advice is written by kind (`system/block-kinds.json`), and each kind always takes the same part: do and avoid share the actions row, self-care is steps, treatment is equal-height cards, get-help is the alert (in the actions row's alert row beside do and avoid, otherwise an alert callout), what-to-expect is the timeline and about is prose. A reader learns the look once: the same advice looks the same in every document. An unknown kind fails the render. See the README, "Advice kinds".
- **One reading order (idea 42, 2026-12-07).** Inside an advice group the renderer sets the parts in a fixed order of kind: what it is, what to do, the treatment, what to expect, do and do not, then when to get help, most urgent first. Your plan, the two or three key actions, opens page 1. Whatever order a clinician picks blocks in, the handout reads the same way.
- **The page budget.** A page that is too full is never fixed by smaller type or tighter margins: the render report gives each page's fill and each block's height, so the clinician leaves out an optional block instead.
- **Large print from the same blocks.** The `a4-large` format sets body text at 16 pt and reflows onto more pages; layout rules still apply.
- **Compact documents** (`"compact": true`, one-page handouts) stack the headings and tighten the scale; the language is the same.
- **Lines are rationed (Konrad, 2026-12-03: too many lines is a hallmark of AI design).** One fine rule above each section and nothing else: no lines inside a section, and never a line straight under another line or under a coloured panel. The render check fails both.
- **Headings are consistent.** A section heading fits on one line (shorten it, e.g. "Conditions", not "Conditions we treat"), and either every section has a `kicker` line or none does. The render check fails a two-line heading, mixed kickers and mixed heading placement.
- **Image slots, never filler.** Where a picture may come later, write `{"type": "hero", "slot": "Treatment photo"}` (or a `split` with no image). Nothing prints until an image is added; `--proof` shows a dashed frame so the space can be judged. Never put a placeholder diagram or stock picture in its place.
- **Profession is a placeholder.** Any clinic may be Podiatry, Physiotherapy, Chiropractic or another discipline, so content writes `{profession}`, `{professions}` and `{discipline}` (from `clinic.profession`, `professionPlural`, `discipline`; defaults Podiatrist, Podiatrists, Podiatry). The render refuses content that names a profession literally unless the brand fixes one.
- **The DL is composed, panel by panel (Konrad, 2026-12-04: "the horizontal lines, spacing, and everything looks really bad").** The render enforces each of these:
  - The DL is always the graphic style in Instrument Sans, whatever the brand's style (`templates/dl.html` fixes it).
  - No lines anywhere in a panel: no rules between sections, above list items or around facts, and no outlines.
  - No rounded boxes. A note ("Worth knowing") is typographic: the subheading and its text. An alert ("Safety", "Call us if") is a square field in the alert tint bled across the panel's width, and off its foot when it closes the panel; on a tinted panel the alert tint is deeper.
  - Every heading sits on one head line and every panel's last element on one foot line. The blocks between spread down the panel with even gaps (a lead paragraph keeps the paragraphs after it), so there are no holes: a gap over a fifth of the panel, or a panel ending well above the foot line, fails. Give a short panel more to say, a photo, or another block; never pad it.
  - A photo is duotoned in the brand (deep colour, brand colour, pale tint) and bled off the panel's foot and sides, growing to fill whatever the panel's blocks leave.
  - One subheading style for every label (conditions, the course, worth knowing, safety, call us if); one numeral treatment for every numbered list (small tabular 01, hanging in its own column on the baseline of the item's first line).
  - Term lists in a panel are one column with a small brand dot, at the body text's rhythm. Facts are large numerals with a small unit, never ruled; `"stack": true` sets them as an index of numbers, one per row.
  - The cover: logo on the head line, the brand's mark cropped off the right edge as a tonal device, and the title anchored on the foot line, set as large as the panel allows (up to 72 pt). A `*word*` accent in the title takes its own line in the accent colour.
- **Callouts are square everywhere (Konrad, 2026-12-04).** No rounded tinted callout boxes and no accent stripes; the render fails a callout with rounded corners. In the graphic style every filled box (cards, facts, stats, definitions, actions, the call to action) and every photo is square too, and the render fails any rounded one on any page; dots and chips stay round.

## The Clinic Chimp mark (Konrad, 2026-12-03)

A geometric chimp face: a round head, two ears, a face window cut from two brow circles and a wide muzzle, and two round eyes. Konrad tried C-shaped eyes and several sharper reworks and preferred this first version, so it stays, with subtle refinements only: smaller ears so it fits a square, a slightly fuller muzzle, and eyes a touch larger and lower. The name is set as a light "Clinic" (Regular) beside a heavy "Chimp" (SemiBold) with tight tracking (Konrad's pick, `--word contrast`). Built by `scripts/clinic-chimp-logo.py` into `logo.svg`, `logo-reverse.svg`, `mark.svg` and `icon.svg`; always vector, never a raster or a blurred copy.

## Patient and clinician documents (Konrad, 2026-12-06)

Every document is for patients or for clinicians, and the two look like the same studio made them: the same grid, type and colour. Patient documents never say how strong the research is and never show a level, a grade or a DOI; each claim carries a small superscript number instead, and a quiet numbered Harvard reference list sits at the foot of the last A4 page (above the closing field) or on a DL's back panel, in the smallest type style (docs/writing-guide.md, idea 03, 2026-12-07). Clinician references may be denser: each statement is followed by its level, grade, certainty and reference numbers as a quiet meta line in the brand's deep colour, never a coloured badge, and the document ends with numbered references whose DOI or PubMed links stay live in the PDF. The renderer enforces both.

The standard disclaimer (proposal 46) closes every patient document in the smallest type style: inside the closing field of an A4, at least 4 mm from the trim, and under the clinic's details on a DL's back panel. It is part of the template, never typed into content. A final patient render (`--final`) refuses it unless it is approved in `system/disclaimer.json` and, when the evidence repository is given, its id, version and text match the approved record there (`data/disclaimers/<id>.yaml`); proofs and samples still render a draft, and the render report shows its status and whether the record was checked (issue 27). Blocks a clinician edited, or the clinic wrote, look exactly like reviewed ones in print; only `--proof` frames and labels them (proposal 18).

## Colour

Clinic Chimp teal is the default swatch set. A clinic can choose another set (`system/swatches/`) or have one made from its logo with `scripts/new-brand.mjs`. Swatches only set colours.

## Websites and motion

For web work the same art direction applies, with motion (GSAP), shaders or Three.js where they add meaning, for example revealing a process step by step. Motion respects `prefers-reduced-motion`, and nothing a patient needs is hidden behind an animation.

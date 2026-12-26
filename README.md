# Clinic Chimp design

The single source for every printed or PDF document made for Clinic Chimp and the clinics that use it: patient handouts, flyers, DL brochures, business cards, price lists and posters.

Documents look the same because they are all built the same way:

1. **One design system** (`system/core.css`, `system/formats.json`), rebuilt from the printed myPod flyers so new documents match what the clinics already hand out: page sizes, one type scale, one spacing scale and a fixed set of blocks.
2. **Swatch sets and brand packs.** `system/swatches/` holds ready-made colour sets, with Clinic Chimp teal as the default. `brands/<brand>/brand.json` names a set (or its own colours), the logo and the clinic locations. Type comes from the style (Instrument Sans in the graphic style). A pack only sets values. It never adds layout.
3. **Page templates** (`templates/a4.html`, `dl.html`, `business-card.html`, `letterhead.html`, `envelope.html`, `brand-sheets.html`) and **blocks** (`templates/blocks/`). A document is a list of blocks placed on pages or DL panels.
4. **Content** (a JSON file per document): the words, written to [`docs/writing-guide.md`](docs/writing-guide.md).
5. **One renderer** (`scripts/render.mjs`): builds the PDF and a preview image per page, and fails if anything runs outside the safe area, a placeholder is left behind, or an em dash is used.

## Screens (apps and websites)

The PMS (`clinic-chimp-clinical-support`, folder `clinical/`) sets the look for every Clinic Chimp app, and this is that look written down: Geist, plain greys on a pale canvas, deep teal bands on card and table heads, near-black main buttons, yellow for what needs someone, solid status colours, line icons and a light floating sidebar. It is light only. `web/tokens.css` holds the values and `web/components.css` the parts drawn with them; an app copies the tokens in and maps its own variables onto them. Screens don't use the print swatch sets or Instrument Sans. Rules, and how to move an app over: [`docs/web-guidelines.md`](docs/web-guidelines.md); see it as a screen in [`web/preview.html`](web/preview.html). The values live in `scripts/web-tokens.mjs`: rebuild with `npm run web-tokens` after changing one; `npm test` fails if the CSS is out of date, any text fails WCAG AA, or the parts type a colour of their own.

## Style and defaults

**Clinic Chimp in the graphic style is the default for everything** (Konrad, 2026-12-03). A content file with no `brand` uses `clinic-chimp`, and a brand with no `style` uses `graphic`.

- **Graphic** (`system/graphic.css`): the brand-studio look from the reference board in [`docs/visual-references.md`](docs/visual-references.md). One modern sans (Instrument Sans) with big regular-weight headlines, a deep brand field with a soft gradient and film grain, and the brand's mark, a crisp vector, enlarged and cropped off the edge as a tonal device. Plain section headings (no section numbers, no captions under figures), square-cornered tint cards for sets of equal parts (every filled box and photo is square; only dots and chips are round), square callouts and large step numerals. Boxes side by side in a row are always the same height. **Emphasis is colour and scale only, never italics**: `*word*` in a title sets that word in the accent colour, in the same face and weight.
- **Editorial** (`system/editorial.css`): serif display type, hairlines and white space. Kept for comparison.

**Typography is fixed.** A clinic changes only its colours, by choosing a swatch set (`system/swatches/`) for the brand or per document with `"swatch"`. That is the one setting the platform will offer when generating documents.

## The sign-up profile

Every document reads the details a clinic and its users enter when signing up to Clinic Chimp. Nothing in a template is typed by hand:

- `clinic.*`: name, address, address2, phone, fax, email, website, abn. From `brand.json` `"clinic"`.
- `user.*`: name, role, qualifications, email, phone, photo. From the content file's `"user"`.
- **Logo:** the clinic uploads an SVG. A white version is made automatically when no reverse logo is given.
- **Any field may be missing.** Templates print only what is there: no empty labelled line, no stray separator, and each group of details keeps its own column, so a missing fax or email never shifts the address. `npm test` renders every example plus `tests/profiles/` (clinics with details missing) and fails on any leftover label, separator, empty line or "undefined".
- `clinic.tagline` is the clinic's slogan, printed on the envelope flap when present.
- `system/placeholders.json` holds made-up defaults for every field (phone numbers from ACMA's range reserved for fiction), so a template always renders. Never print the defaults on a real document. A final render (`--final`, and every file under `content/`) fails if one of them reaches the page, naming the field, for example "user.name is still the made-up default". Examples and test profiles keep rendering with the defaults.

The Clinic Chimp logo (`brands/clinic-chimp/logo.svg`, `logo-reverse.svg`, `mark.svg`) is a placeholder: a geometric chimp face drawn by `scripts/clinic-chimp-logo.py`. Its clinic locations in `brand.json` are made up too.

## Onboarding a clinic

```
node scripts/new-brand.mjs harbourside --name "Harbourside Foot Clinic" --logo ~/logo.png --website www.example.com.au
```

This makes `brands/harbourside/`, takes the brand colour from the logo (darkened if needed so text in it passes WCAG AA on white), builds the full palette, and renders `harbourside-style-guide.pdf`. Typography is fixed: every brand is set in the graphic style's Instrument Sans, with no italics, so `brand.json` has no font fields and a clinic changes its swatches only. Options: `--colour "#1F5F99"` or `--swatch eucalyptus` to choose colours instead, `--logo-reverse` for a white logo. Then add the clinic's locations to `regions` in `brand.json`. `brands/example-clinic` is a made-up clinic created this way.

A single document can try another swatch set with `"swatch": "plum"` at the top of its content file.

## Blocks

Any block may take `heading` (one line) and `kicker` (a short line under it, on every section or none). A hero or split with `slot` instead of an image reserves room for a later picture (shown with `--proof`). Content writes `{profession}`, `{professions}` and `{discipline}`, never a profession by name. Facts take `value`, `unit` and `note`. Hero and split images take `tone`: `brand` (duotone, full bleed) or `paper` (a diagram on the tint). A document takes `compact: true` for a one-page handout. See docs/design-brief.md, "The page system".


| Block | Use | From the flyers |
|---|---|---|
| `prose` | Paragraphs; `lead: true` for the opening, `columns: true` for two columns | Shockwave "What it is" |
| `hero` | A wide photo, square-cornered in the graphic style | Shockwave applicator photo |
| `facts` | Three or four large numerals with a unit and note; `stack: true` puts one per row | "Approx 10 minutes / One session a week / Three then review" |
| `chips` | Labelled tags | "Conditions we treat with shockwave" |
| `split` | Text beside a figure with a caption | "Is it right for you?" with the leg diagram |
| `callout` | A note, square-cornered: `kind` alert, info, ok or plain. On a DL panel an info note is type only and an alert is a bled field | Safety, Worth knowing, Standard protocol |
| `features` | Cards with a round icon, two columns (`cols: 1` on DL) | "How it works" |
| `steps` | Numbered steps, two columns (`ruled: true` for a single ruled column) | "What a session is like" |
| `timeline` | A course or review schedule, across or `vertical: true` | "The course", "Your reviews" |
| `actions` | Do / Do not / Call us if cards | "For the next 48 to 72 hours" |
| `stat` | A large figure with a tick list and a source | Swift "83%" |
| `list` | Dash bullets, `columns: true` for two | "Preventing reinfection" |
| `defs` | Labelled rows in a tinted panel | PACT "Treatment schedule" |
| `pricing` | Price rows with item codes and totals | PACT "Private price list" |
| `medicare` | The green Medicare price panel | PACT Medicare panel |
| `pair` | Two columns of blocks side by side | PACT pricing beside Medicare |
| `clinics` | Every clinic with host and phone (DL panel) | PACT DL "Fourteen clinics" |
| `cta` | The call to action band | Every flyer |
| `statement` | Two to four short lines set large, the last in the brand colour (`lines`) | |
| `swatches`, `specimen` | Colour chips and type samples, for style guides | |
| `evidence` | Clinician documents only: each statement with its NHMRC level, grade, certainty and reference numbers as a quiet meta line (`items[{statement, level, grade, certainty, refs}]`, or `items[{from: "<recommendation id>"}]` to build each item from the evidence repository; see Evidence records) | Clinical reference "First-line care" |
| `plan` | Your plan: up to three one-line key actions in a box at the top of page 1. Made by the renderer from advice entries marked `key`, never written by hand | |
| `options` | An options grid for a real choice: two or three options as columns (`items[{title, cells[]}]`), the same questions as rows (`rows[]`, such as What it is, Visits, Downsides). One grid, so each row is as tall as its tallest cell. Every option answers every row | |
| `factbox` | One outcome as "n in N" with a row of N marks (`outcome`, `groups[{label, n, of, note}]`). Whole numbers typed as the finding states them, never worked out. Patient material shows the treatment's figure alone and must cite its source; clinician material may add a comparison group | |
| `references` | Clinician documents only: numbered references, each linked to its DOI or PubMed record in the PDF (`items[{authors, year, title, journal, doi or pmid}]`, or `"from": "evidence"` to list every source behind the record-built evidence items, numbered in order of first use) | Clinical reference "References" |

Any block can take `heading` (a section heading), `eyebrow`, and `divided: true` (a hairline above it). The A4 template ends the last page with the call to action and, when `showLocations` is true, the clinic strip and a `badge` (private or concession).

### Advice kinds

Patient advice is written by kind, not by layout, so the same advice always looks the same in every document. `system/block-kinds.json` maps each kind to one fixed part. The kinds match the evidence repository's planned `patient_blocks` kinds.

| Kind | Part | Fields |
|---|---|---|
| `do` | `actions` (the Do card) | `items` |
| `avoid` | `actions` (the Do not card) | `items`, `note` (the reason) |
| `get-help` | the alert: a `callout` with `kind: alert`, or the alert row of an `actions` part | `paragraphs`, and either `urgency` (`emergency`, `today` or `this-week`, with a fixed heading) or `label` (default "Call us if") |
| `self-care` | `steps` | `items[{title, text}]`, `cols`, `ruled` |
| `treatment` | `features` (equal-height cards) | `items[{title, text, icon}]`, `cols` |
| `what-to-expect` | `timeline` | `items[{value, note}]`, `vertical` |
| `about` | `prose` | `paragraphs`, `lead`, `columns` |

A content file lists advice in an advice group, which may stand anywhere a block can (in a page's or DL panel's `blocks` or `bottom`, or as one side of a `pair`):

```json
{ "advice": [
  { "kind": "do", "heading": "Do and do not", "items": ["Keep moving, guided by pain"] },
  { "kind": "avoid", "items": ["Ice on the area"], "note": "Both calm inflammation, and shockwave works by starting it." },
  { "kind": "get-help", "paragraphs": ["Pain much worse than described, or numbness in the foot."] },
  { "kind": "get-help", "label": "Safety", "paragraphs": ["We cannot treat you if you are pregnant."] }
] }
```

- `do` and `avoid` next to each other in a group share one actions row, so the two cards are always the same height.
- `get-help` in a group with `do` or `avoid` joins that actions part's alert row, after them. On its own (its own group, or a group without do or avoid) it is an alert callout, which on a DL panel is the bled alert field.
- **Fixed reading order.** Inside a group the renderer sets entries by kind in this order, whatever order they were picked in: about, self-care, treatment, what-to-expect, do, avoid, get-help. Entries of one kind keep their order. A builder puts a handout's picked blocks in one group, so every handout reads the same way.
- **Urgency.** A `get-help` entry may carry `urgency`, which gives it a fixed heading: "Call 000 now if" (`emergency`, in a deeper alert tint), "See a GP or go to urgent care today if" (`today`) or "Contact us this week if" (`this-week`). Urgent entries are set most urgent first. An entry with an urgency takes no `label`.
- **Your plan.** Any entry may carry `key`: one short line (70 characters at most) for the Your plan box the renderer puts at the top of page 1. At most three in a document, A4 only.
- Every other kind makes its own block, in the order above. Each entry also takes the section fields (`heading`, `kicker`, `eyebrow`, `label`, `divided`, `wide`); for a do and avoid pair the first entry's apply.
- An unknown kind, or a field a kind does not take, fails the render and names the entry and the kinds allowed. `tests/must-fail/advice-unknown-kind.json` checks it.
- Anything that is not advice (facts, chips, a split, an info note, the steps of a session) stays a plain block.

### Evidence records

Clinician `evidence` and `references` blocks can be built from the evidence repository (ClinicChimp/clinic-chimp-evidence) instead of typed by hand:

```json
{ "type": "evidence", "heading": "Orthoses", "items": [ { "from": "hallux-rigidus-foot-orthoses" } ] },
{ "type": "references", "heading": "References", "from": "evidence" }
```

Each item takes the recommendation's statement, its NHMRC levels (from the sources behind it), its NHMRC grade and its GRADE certainty. The references block lists every source behind those findings (authors, year, title, journal and a DOI or PubMed link), numbered in order of first use, and each item's `refs` point at those numbers. Give the repository with `--evidence <path>` or `EVIDENCE_REPO` (a local checkout):

```
node scripts/render.mjs examples/clinic-chimp-clinical-reference-records.json --evidence ../clinic-chimp-evidence
```

- The render fails when a record is missing, superseded (its approval says so, or another recommendation `supersedes` it), or rests on a source whose `status` is `retracted`. A final render also refuses a recommendation that is not approved yet.
- A document uses records for every evidence item or types them all, never a mix, so reference numbers cannot clash. Hand-typed documents work as before.
- `npm test` reads the snapshot in `tests/evidence/repo` (real records copied from the evidence repository, plus made-up `test-*` records for the must-fail tests), and checks that `examples/clinic-chimp-clinical-reference-records.json` renders exactly as `tests/evidence/typed-twin.json`, the same document typed by hand.

### Citations on patient documents

Patient material references each claim with a small superscript number and ends with a numbered reference list in Harvard style (authors, year, title, journal, volume, pages), never with a DOI, PubMed id, level or grade (idea 03; docs/writing-guide.md). Write the marker straight after the claim:

```json
"paragraphs": ["Arch contouring on its own was no better than a flat insole in one trial.{ref:pmid-35272050}"]
```

- The id is a source in the evidence repository (`data/sources/<id>.yaml`, read with `--evidence <path>` or `EVIDENCE_REPO`) or in the content file's own `"sources"` map (`{"<id>": {authors[], year, title, journal, volume, issue, pages}}`). The evidence repository does not record volume and pages yet, so those print only from a content file's own sources.
- One reference per claim (Konrad, 2026-12-07): a claim carries one marker, and two markers side by side fail the render. When several sources support the claim, list them in that marker, `{ref:<id>|<id>}`; the renderer cites only the one with the highest NHMRC level (`nhmrc_level`: I, II, III-1, III-2, III-3, IV, EO), then the newest, then the first listed. Only the cited source goes in the list.
- Sources are numbered in order of first use; citing one again reuses its number. A4 prints the list at the foot of the last page, just above the closing field; a DL prints it on the back panel. Business documents take no citations.
- The render fails when a marker has no reference, a listed source is never cited, a cited source is retracted, or a number on the page and the list disagree. `tests/profiles/handout-citations.json` and `dl-citations.json` show both placements.
- Clinician documents use the `evidence` and `references` blocks instead.

### Where the words came from, what it is for, and the disclaimer

**Origins (proposal 18).** Clinic Chimp's own Podiatrists review the template blocks. Any block or advice entry may say where its words came from with `"origin"`:

```json
"origin": {"kind": "reviewed", "id": "heel-pain-what-it-is", "version": 2, "hash": "sha256-3f1c0a9e5b7d2e64"}
```

- `reviewed`: the reviewed words, printed exactly. The hash is taken over every field of the block except `origin` and `_` notes, so if even one character changes the render fails, unless the origin is marked `edited`.
- `edited`: a clinician's edit of the reviewed block named by `id`, `version` and `hash`.
- `clinic`: the clinic's own words, never reviewed by Clinic Chimp.
- `node scripts/block-hash.mjs <content.json>` prints the hash of every block, for stamping a block when it is approved.
- The render report lists every origin (`origins`, with `changed` for an edit) and each measured block's `origin`. Edited and clinic blocks are marked with a dashed frame and a label in `--proof` only, so the printed page never changes. `tests/profiles/origins.json` shows all three.

**Purpose (proposal 40).** `"purpose": "information"` (the default) or `"promotion"`. A promotion follows the rules for advertising a regulated health service (National Law section 133 and Ahpra's advertising guidelines), so the render refuses:

- a testimonial or review (quoted praise, star ratings, "what our patients say");
- an outcome promise (guaranteed, cure, permanent, pain-free, 100%, "will fix");
- a sentence that claims a benefit (relieves, reduces, improves, heals, effective, proven, faster...) without a `{ref:<source id>}` marker or an https link to its source.

The word lists catch the common shapes, not every one, so a Clinic Chimp Podiatrist still reviews every promotion. `tests/must-fail/promotion-shockwave-unreferenced.json` is the shockwave A4 sent as a promotion, which fails.

**The standard disclaimer (proposal 46).** Every patient document closes with the same short disclaimer from `system/disclaimer.json`. The template places it: in the closing field of an A4, under the clinic's details on a DL's back panel. A content file can't change it or leave it out, and the render fails a patient document that doesn't show it once, word for word. Its wording is held in the evidence repository with its own approval and review date, and this copy must match the approved version there.

Images and icons are looked up next to the content file, then in `brands/<brand>/images/`, then in the shared library `images/` (icons in `icons/`).

## Templates

| Template | Format | Fields |
|---|---|---|
| `a4` | A4 handout, brochure or clinician reference (`"audience": "clinician"`, see `examples/clinic-chimp-clinical-reference.json`) | `pages[]`; optional `cover: {statement[], sub}` adds a full-colour cover sheet (the last statement line takes the accent colour) |
| `dl` | DL tri-fold, two sides, art-directed panels, always in the graphic style | eyebrow, title, subtitle, `cover{lead}`, `flap`, `back`, `inside[3]`; each panel takes tone (paper, tint, deep), eyebrow, a one-line heading, `blocks`, `bottom` (closing blocks), an optional duotone photo bled off its foot (`image`, `imageHeight` as its minimum), and `contact: true` for the clinic's details. Blocks spread down the panel with even gaps; see docs/design-brief.md |
| `business-card` | 90 x 55 mm, front and back | showPhoto; person and clinic from the profile |
| `letterhead` | A4 letter | date, `to[]`, subject, salutation, `paragraphs[]`, signoff; clinic details and signature from the profile |
| `envelope` | DL envelope, front and flap | flapLine; return address from the profile |
| `brand-sheets` | A4 landscape, three sheets | title, sample, logoNote: typeface, colour (hex, RGB, CMYK) and logo |

## Make a document

```
npm install
node scripts/render.mjs examples/mypod-shockwave-a4.json          # office printing
node scripts/render.mjs content/mypod/some-flyer.json --crop      # print shop format, with crop marks (files in content/ are final renders)
```

Output goes to `out/`: the PDF, the HTML it was made from, and a PNG of each page. The renderer fails when anything runs past a page or panel, a placeholder is left, a dash, exclamation mark or lower-case "podiatrist" appears. Fix those by changing the words, never the styles.

## Brands

| Pack | Used for |
|---|---|
| `mypod` | myPod Podiatry patient documents, flyers, price lists and stationery. Fourteen clinics, from the PACT DL brochure (Sep 2026) |
| `clinic-chimp` | The default brand: teal swatch set, placeholder vector logo and mark, made-up locations |
| `example-clinic` | A made-up clinic, made with `new-brand.mjs` from a test logo |

Add a clinic by copying a pack folder and changing its values.

## Formats

| Key | Size | Notes |
|---|---|---|
| `a4` | 210 x 297 mm | office printing, no bleed (how the current flyers are printed) |
| `a4-large` | 210 x 297 mm | large print: body text at 16 pt and every other size scaled with it, headings above their text, one column. Set `"format": "a4-large"` on any A4 handout; the renderer moves blocks onto new pages until each fits |
| `a4-press` | 210 x 297 mm | print shop, 3 mm bleed, use `--crop` |
| `dl` | A4 landscape | double-sided, folded in three; outside reads flap, back, cover |
| `business-card` | 90 x 55 mm | 3 mm bleed |
| `a3-poster` | 297 x 420 mm | 3 mm bleed |

PDFs are RGB. A CMYK conversion step can be added if a print shop insists. Every PDF is tagged, with an outline, so a screen reader reads its headings, lists and text in order; the render fails a PDF without tags.

### The render report

Beside each PDF the renderer writes `<slug>.report.json`: for each page its `fill` (space used over space available), the space in mm, and every block's type, heading and height; the Your plan lines; and the problems found. Type is never shrunk and margins never squeezed, so when a page is too full the builder shows this and the clinician chooses which optional block to leave out. A page over 105% full fails the render.

## Checks on every pull request

GitHub runs `npm test` on every push: each example, brand style guide and sparse test profile must render and pass the layout checks. On a pull request it also renders every example before and after the change and keeps only the pages that moved, each as before | after | changed pixels. The run's summary lists them, and the images are under "changed-pages" on the run's page. To compare locally:

```
node scripts/visual-diff.mjs <before-dir> <after-dir> <out-dir>
```

Each pull request carries a `risk: low`, `risk: clinical` or `risk: structural` label (see the template).

## Rules

- Never add styles to a template or to content. If a layout needs something new, add a block to `system/core.css` and `templates/blocks/` in its own PR so every document can use it.
- Every document is written to `docs/writing-guide.md` and gets its editing pass.
- Every handout, flyer and DL says who reads it: `"audience": "patient"` (the default for `a4` and `dl`) or `"clinician"`. Patient material never says how strong the evidence is; it cites each claim with a numbered reference instead (see Citations on patient documents). Outside its reference list the renderer fails one that names NHMRC, GRADE, a level or grade, a certainty, a DOI or PubMed id, "et al." or a study design. `tests/must-fail/` holds documents that must be refused.
- Every document meets the layout rules in `docs/design-brief.md` (no line under a coloured panel, no double lines, even box spacing, matching item and column lengths). The renderer checks them.
- No patient details in this repository, ever. Photos of a patient need their consent and are kept out of the repository.
- "myPod Podiatry" appears on clinic documents. "Clinic Chimp" is the platform.

`samples/` holds a rendered PDF of each example so changes can be compared by eye. The Shockwave samples rebuild the printed Shockwave flyer and DL in this system, as a check that new documents will match it.

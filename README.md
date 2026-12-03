# Clinic Chimp design

The single source for every printed or PDF document made for Clinic Chimp and the clinics that use it: patient handouts, flyers, DL brochures, business cards, price lists and posters.

Documents look the same because they are all built the same way:

1. **One design system** (`system/core.css`, `system/formats.json`), rebuilt from the printed myPod flyers so new documents match what the clinics already hand out: page sizes, one type scale, one spacing scale and a fixed set of blocks.
2. **Swatch sets and brand packs.** `system/swatches/` holds ready-made colour sets, with Clinic Chimp teal as the default. `brands/<brand>/brand.json` names a set (or its own colours), the fonts, the logo and the clinic locations. A pack only sets values. It never adds layout.
3. **Page templates** (`templates/a4.html`, `dl-trifold.html`, `business-card.html`, `letterhead.html`, `envelope.html`, `brand-sheets.html`) and **blocks** (`templates/blocks/`). A document is a list of blocks placed on pages or DL panels.
4. **Content** (a JSON file per document): the words, written to [`docs/writing-guide.md`](docs/writing-guide.md).
5. **One renderer** (`scripts/render.mjs`): builds the PDF and a preview image per page, and fails if anything runs outside the safe area, a placeholder is left behind, or an em dash is used.

## Style

Every brand uses the editorial style (`system/editorial.css`, see [`docs/design-brief.md`](docs/design-brief.md)): an oversized serif title with an italic accent (write `*word*` in the title), numbered sections, hairline structure and large serif numerals. `system/core.css` holds the shared structure underneath it.

## Two styles

Every block works in both, so the same content file can be printed either way. A brand sets its default with `"style"`, and a document can override it with its own `"style"`.

- **Editorial** (`system/editorial.css`): serif display type, hairlines and white space. The Clinic Chimp website look.
- **Graphic** (`system/graphic.css`): the brand-studio look from the reference board in [`docs/visual-references.md`](docs/visual-references.md). One modern sans (Instrument Sans) with big regular-weight headlines, Instrument Serif italic in the accent colour for one word, a deep brand field with a soft gradient and film grain, the brand's own mark enlarged and cropped as a tonal device, `(01)` section numbers, rounded tint cards and large numerals. It brings its own fonts; a clinic can set its own with `fontsByStyle.graphic` in `brand.json`.

The graphic style uses three extra brand values: `accent` (one vivid colour, from the swatch set if not given), `mark` (a white-on-transparent PNG of the logo's symbol, used as the device; without one the brand's initial is set huge) and the derived `deep` colour (the brand colour mixed toward black).

Styles and their fonts are listed in `system/styles.json`.

## Onboarding a clinic

```
node scripts/new-brand.mjs harbourside --name "Harbourside Foot Clinic" --logo ~/logo.png --website www.example.com.au
```

This makes `brands/harbourside/`, takes the brand colour from the logo (darkened if needed so text in it passes WCAG AA on white), builds the full palette, and renders `harbourside-style-guide.pdf`. Options: `--colour "#1F5F99"` or `--swatch eucalyptus` to choose colours instead, `--font-package @fontsource/inter --font-family Inter` or `--font-dir <folder of .woff2>` for the clinic's own fonts, `--logo-reverse` for a white logo. Then add the clinic's locations to `regions` in `brand.json`. `brands/example-clinic` is a made-up clinic created this way.

A single document can try another swatch set with `"swatch": "plum"` at the top of its content file.

## Blocks

| Block | Use | From the flyers |
|---|---|---|
| `prose` | Paragraphs; `lead: true` for the opening, `columns: true` for two columns | Shockwave "What it is" |
| `hero` | A wide photo with rounded corners | Shockwave applicator photo |
| `facts` | Three or four tinted fact tiles | "Approx 10 minutes / One session a week / Three then review" |
| `chips` | Labelled tags | "Conditions we treat with shockwave" |
| `split` | Text beside a figure with a caption | "Is it right for you?" with the leg diagram |
| `callout` | Boxed note: `kind` alert, info, ok or plain | Safety, Worth knowing, Standard protocol |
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
| `swatches`, `specimen` | Colour chips and type samples, for style guides | |

Any block can take `heading` (a section heading), `eyebrow`, and `divided: true` (a hairline above it). The A4 template ends the last page with the call to action and, when `showLocations` is true, the clinic strip and a `badge` (private or concession).

Images and icons are looked up in `brands/<brand>/images/` (icons in `images/icons/`) or next to the content file.

## Templates

| Template | Format | Fields |
|---|---|---|
| `a4` | A4 handout or brochure | `pages[]`; optional `cover: {statement[], sub}` adds a full-colour cover sheet (the last statement line takes the accent) |
| `dl-trifold` | DL tri-fold, two sides | `panels` |
| `business-card` | 90 x 55 mm, front and back | name, role, quals, phone, email, website, line |
| `letterhead` | A4 letter | `from{clinic, address, phone, email}`, date, `to[]`, subject, salutation, `paragraphs[]`, signoff, `signature{name, role}` |
| `envelope` | DL envelope, front and flap | `returnAddress[]`, flapLine |
| `brand-sheets` | A4 landscape, three sheets | title, sample, logoNote: typeface, colour (hex, RGB, CMYK) and logo |

## Make a document

```
npm install
node scripts/render.mjs examples/mypod-shockwave-a4.json          # office printing
node scripts/render.mjs content/mypod/some-flyer.json --crop      # print shop format, with crop marks
```

Output goes to `out/`: the PDF, the HTML it was made from, and a PNG of each page. The renderer fails when anything runs past a page or panel, a placeholder is left, a dash, exclamation mark or lower-case "podiatrist" appears. Fix those by changing the words, never the styles.

## Brands

| Pack | Used for |
|---|---|
| `mypod` | myPod Podiatry patient documents, flyers, price lists and stationery. Fourteen clinics, from the PACT DL brochure (Sep 2026) |
| `clinic-chimp` | Clinic Chimp platform material, teal swatch set. No logo file yet, so the name is set as a wordmark |
| `example-clinic` | A made-up clinic, made with `new-brand.mjs` from a test logo |

Add a clinic by copying a pack folder and changing its values.

## Formats

| Key | Size | Notes |
|---|---|---|
| `a4` | 210 x 297 mm | office printing, no bleed (how the current flyers are printed) |
| `a4-press` | 210 x 297 mm | print shop, 3 mm bleed, use `--crop` |
| `dl-trifold` | A4 landscape | double-sided, folded in three; outside reads flap, back, cover |
| `business-card` | 90 x 55 mm | 3 mm bleed |
| `a3-poster` | 297 x 420 mm | 3 mm bleed |

PDFs are RGB. A CMYK conversion step can be added if a print shop insists.

## Rules

- Never add styles to a template or to content. If a layout needs something new, add a block to `system/core.css` and `templates/blocks/` in its own PR so every document can use it.
- Every document is written to `docs/writing-guide.md` and gets its editing pass.
- Every document meets the layout rules in `docs/design-brief.md` (no line under a coloured panel, no double lines, even box spacing, matching item and column lengths). The renderer checks them.
- No patient details in this repository, ever. Photos of a patient need their consent and are kept out of the repository.
- "myPod Podiatry" appears on clinic documents. "Clinic Chimp" is the platform.

`samples/` holds a rendered PDF of each example so changes can be compared by eye. The Shockwave samples rebuild the printed Shockwave flyer and DL in this system, as a check that new documents will match it.

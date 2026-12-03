# Clinic Chimp design

The single source for every printed or PDF document made for Clinic Chimp and the clinics that use it: patient handouts, flyers, DL brochures, business cards, price lists and posters.

Documents look the same because they are all built the same way:

1. **One design system** (`system/core.css`, `system/formats.json`): page sizes with bleed, one type scale, one spacing scale and a fixed set of parts (masthead, footer, callout, steps, table, panel, button).
2. **Brand packs** (`brands/<brand>/`): colours, font, logo, clinic locations. A pack only sets values. It never adds layout.
3. **Templates** (`templates/*.html`): one per kind of document. A template arranges parts from the design system and has no styles of its own.
4. **Content** (a small JSON file per document): the words only.
5. **One renderer** (`scripts/render.mjs`): builds the PDF and a preview image per page, and fails if anything runs outside the safe area, a placeholder is left behind, or an em dash is used.

## Make a document

```
npm install
node scripts/render.mjs examples/mypod-handout-plantar-heel-pain.json          # office printing
node scripts/render.mjs examples/mypod-a4-flyer.json --crop                    # for a print shop, with crop marks
```

Output goes to `out/` (PDF, the HTML it was made from, and a PNG of each page).

## Brands

| Pack | Used for |
|---|---|
| `mypod` | myPod Podiatry patient documents, letters, flyers and stationery |
| `clinic-chimp` | Clinic Chimp platform material. No logo file yet, so the name is set as a wordmark |

Add a clinic by copying a pack folder and changing its values.

## Formats

| Key | Trim size | Bleed |
|---|---|---|
| `a4` | 210 x 297 mm | none (office printer) |
| `a4-press` | 210 x 297 mm | 3 mm |
| `a5` | 148 x 210 mm | 3 mm |
| `dl` | 99 x 210 mm | 3 mm |
| `business-card` | 90 x 55 mm | 3 mm |
| `a3-poster` | 297 x 420 mm | 3 mm |
| `social-square` | 1080 px square | none |

PDFs are RGB. Most print shops accept RGB with bleed; a CMYK conversion step can be added if one insists.

## Rules

- Never add styles to a template or to content. If a layout needs something new, add it to `system/core.css` in its own PR so every document gets it.
- A new kind of document is a new template plus an example, reviewed as a PR.
- No patient details in this repository, ever. Examples use made-up names and placeholder prices.
- Writing style: no em dashes (use a hyphen), "Podiatrist" and "Podiatry" capitalised, Australian English.
- "myPod Podiatry" appears on clinic documents. "Clinic Chimp" is the platform.

`samples/` holds a rendered PDF of each example so changes can be compared by eye.

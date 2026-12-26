# Web guidelines

How every Clinic Chimp screen should look: the PMS, Analytics, Tasks, Training, Patient Comms, Inventory, Roster, Maintenance, Scribe, Prepay and any app still to come. **The PMS sets the look** (Willow, 26 December 2026): `ClinicChimp/clinic-chimp-clinical-support`, folder `clinical/`. This page is that look written down, so the other apps can match it. Until then this page described Analytics and Tasks, which now move to it too. Print has its own rules in [design-brief.md](design-brief.md): handouts and flyers keep Instrument Sans, square corners and the swatch sets.

## The files

- **`web/tokens.css` is the one source** for colour, type, space, shape, depth and motion on screen. It is built by `node scripts/web-tokens.mjs` (`npm run web-tokens`), where the values live. Never edit the CSS by hand.
- **`web/components.css` is the parts**: sidebar, page head, buttons, tabs, cards, tables, counts, status cells, the solid header card and dialogs, in plain CSS that names tokens only. A plain-CSS app can copy it in after the tokens. An app with its own components matches it instead.
- **[`web/preview.html`](../web/preview.html) shows it as a screen.** Open it in a browser after a change.
- `npm test` fails if the tokens are out of date, if any text pair fails WCAG AA, or if the parts type a colour of their own.

**An app copies the tokens in and never types a colour, font, radius or shadow of its own.** If it needs something that isn't there, add it here first, then copy it across. When the PMS changes its look, change it here so the rest can follow.

**Every app looks the same.** There is no per-clinic colour on screen. The one exception is a product that has its own colour on purpose (Prepay is money green).

## The idea

Quiet greys and white for almost everything, one deep teal to say "this is a section", and strong colour only where it means something: a kind of thing, or a state. Nothing glows, lifts or fades.

## Colour

| Use | Token | Rule |
|---|---|---|
| Behind everything | `--cc-canvas` | Cards are `--cc-surface`, white on it |
| Text | `--cc-ink`, `--cc-ink-body`, `--cc-text` | Plain greys. `--cc-text` is for the quiet lines |
| Head of a main card, table, dialog or side panel | `--cc-band` with `--cc-on-band` | The one place teal is a large area |
| Head of a small or side-column card | `--cc-band-quiet` with ink | So a page isn't all dark bands |
| Selected, current, a row under the pointer | `--cc-selected`, `--cc-rail-current` | With `--cc-brand-deep` text |
| Main button | `--cc-action` | Near-black. **Teal is never a button** |
| Someone needs to act | `--cc-attention` (pill, count), `--cc-attention-strip`, `--cc-attention-pale` (a figure's card) | Yellow. Not a decoration, and not "warning" |
| A kind of thing | `--cc-kind-*` | Appointment types, notes, courses. Solid, with white text. `blocked` is for time nobody can book |
| A state in a grid | `--cc-cell-*` | Solid: done, to do, late or short, wrong or expired, to check |
| A state in a sentence | `--cc-ok`, `--cc-watch`, `--cc-alert`, `--cc-info` on their `-tint` | Red is rare, so that it is noticed |

**A state always has its word**, in the cell or beside it, and a grid has a key above it. Colour is never the only sign. A rating that isn't a state (how bad something could be) stays in greys so it doesn't read as one.

Links are ink with an underline, not teal.

## Type

Geist for everything, Geist Mono for codes, both bundled with the app (never fetched from a font service at run time). Figures use tabular numbers.

| | Token | Weight |
|---|---|---|
| Page title | `--cc-text-title` 24px, tracking `--cc-tracking-title` | strong |
| Heading on the canvas, dialog title | `--cc-text-section` 17px | strong |
| Card head | `--cc-text-card` 16px | strong |
| Big number | `--cc-text-figure` 26px | strong |
| Text, buttons, nav | `--cc-text-body` 14px | regular or medium |
| Quiet lines, tabs, table heads | `--cc-text-small` 13px | |
| Pills, counts, cells | `--cc-text-count` 12px | medium or strong |
| Group labels | `--cc-text-meta` 11px, capitals, tracking `--cc-tracking-meta` | |

No italics for emphasis: use weight or colour.

## Shape and depth

- `--cc-radius-md` (8px) for fields, nav items and cells; `--cc-radius` (10px) for buttons, tabs and strips; `--cc-radius-lg` (14px) for cards, dialogs and the sidebar. Only pills, counts, dots, initials and switches are fully round.
- A card has a hairline ring (`--cc-edge`) and no shadow. Only what floats (menus, dialogs, toasts, something being dragged) takes `--cc-shadow-float`.
- **Never:** a coloured bar down the edge of a card, a gradient, a glow, or a card that lifts under the pointer.

## The page

1. **Sidebar.** A light floating panel, 240px wide and 12px in from the edge. The app's mark and name at the top; pages with 16px line icons; the current page in a teal tint, never a stripe; a yellow count where something waits. At the foot, the suite's apps, then who is signed in. On phones it becomes a top bar with a menu button that opens a drawer.
2. **Page head.** The title straight on the canvas, with one short fact in a grey chip beside it if it helps. Tabs and buttons on the same line at the right, one main button at most. A page inside another has a way back above its title. **No icon and no sentence of explanation under the title.**
3. **The solid header card.** A person, a course or a file opens with one: initials or picture, name, facts with small icon tiles, progress in white segments. Its colour is the brand's deep teal, or the kind's. Buttons on it are white or see-through white.
4. **Figures.** A row of white cards, the number first. One that needs someone turns pale yellow, and only when it isn't zero.
5. **Cards and tables**, with a band for a head. Buttons on a band are see-through white. Cards side by side line up.

Spacing sits on the 4px grid (`--cc-space-*`), with 14px between cards.

## Buttons, fields and tabs

- **Main:** near-black, one per screen or dialog. **Second:** white with a hairline. **Ghost:** no border. **Delete:** solid red.
- 36px high, 30px in a row or a card's head, 44px on touch screens. Field text is 16px on touch so phones don't zoom.
- **Tabs** are a grey track with the current one lifted out in white.
- **Focus is always visible:** a grey ring with a gap (`--cc-focus`), white on a band.

## Icons

Line icons from Lucide, 16px. Emojis are for the apps' own marks in the Apps list, and for pictures people choose for their own things. Never an emoji for a button, a state or a page title.

## Charts

Series take `--cc-chart-1` (teal) first, then 2 to 5 in order. Grid lines are `--cc-chart-grid`. Label values in ink or quiet text, never in a series colour.

## Motion

Short and calm: `--cc-duration-fast` for hovers, `--cc-duration` for menus, drawers and dialogs, both on `--cc-ease`. Off when a person asks for reduced motion. Marketing websites may use more (see design-brief.md, "Websites and motion"); apps stay quiet.

## Light only

The PMS has no dark theme, so the standard has none. An app that has one drops it when it moves over. If the suite wants dark again, it is designed here for every app at once.

## Words

The writing guide applies on screen too ([writing-guide.md](writing-guide.md)): plain English, no em dashes, and "Podiatrist" and "Podiatry" capitalised. Buttons say what they do ("Add task", not "Submit").

## Moving an app over

1. Copy `web/tokens.css` in (the PMS: `pnpm design:sync`) and point the app's own variables at it. For a shadcn app: `--background` to `--cc-canvas`, `--card` and `--popover` to `--cc-surface`, `--primary` to `--cc-action` (**not** the brand), `--accent` to `--cc-selected`, `--accent-foreground` to `--cc-brand-deep`, `--muted` to `--cc-surface-sunk`, `--muted-foreground` to `--cc-text`, `--border` to `--cc-border`, `--destructive` to `--cc-cell-wrong`, `--sidebar` to `--cc-rail`, `--radius` to `--cc-radius`.
2. Remove the dark theme and its switch.
3. Main buttons to near-black. Look for every other use of the brand colour as a fill.
4. Page heads: title on the canvas, no icon, no sentence under it, a way back above, buttons at the right.
5. Bands on the heads of cards, tables and dialogs; the quiet band in side columns.
6. States: solid cells with a word and a key; yellow for what needs someone.
7. Emojis in buttons, states and titles to Lucide icons.
8. Take out gradients, side bars, hover lifts and shadows at rest.
9. Look at every page on a desktop and on a phone, beside the PMS.

The names the PMS and Patient Comms already use (`--cc-tint-deep`, `--cc-brand-strong`, `--cc-muted` and so on) still work: they point at the same values.

**Where the standard differs from the PMS today**, on purpose, so that everything passes WCAG AA: quiet text is `#6B6B6B` (the PMS has `#737373`, which is just too pale on the canvas) and the focus ring is `#7C7C7C` (the PMS's `#A1A1A1` is hard to see on white).

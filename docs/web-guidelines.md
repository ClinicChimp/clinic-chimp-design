# Web guidelines

For **signed-in apps** follow the [app standard](app-sidebar.md). It overrides the website rail, typography, radii and canvas with the Tasks and Analytics look. Load web/app.css after web/tokens.css.

The following rules describe websites and base tokens. Print has its own rules in [design-brief.md](design-brief.md). These follow the same brief, so a page on screen and a printed handout look like the same studio made them.

## The contract

- **`web/tokens.css` is the one source** for colour, type, space, shape, depth and motion on screen. It is built from `system/swatches/` by `node scripts/web-tokens.mjs`, so paper and screen share every colour. Never edit it by hand. `npm test` fails if it is out of date or if any swatch set fails WCAG AA.
- **An app copies the file in** and maps its own variables onto the `--cc-*` roles. It never writes a colour, font, radius or shadow of its own in a component. If a component needs something the tokens don't have, add it here first, then copy it across.
- **Apps use the role names** (`--cc-canvas`, `--cc-surface`, `--cc-action`, `--cc-rail`, `--cc-selected` and so on), not the raw swatch names, so a change of role is made once, here.
- **Clinics change colours only.** `data-swatch="<name>"` on `<html>` picks one of the sets in `system/swatches/`. Type, spacing and shape never change per clinic.
- The grain for colour fields is `system/grain.png`. Copy it next to `tokens.css`.

## The look

1. **Light and warm.** The canvas is the warm paper tint. Cards, panels, menus and dialogs are white on top of it. The brand colour is used sparingly: the main button, the current item, links and small markers.
2. **A deep brand rail.** The side navigation is the brand's deep colour with a fine grain (`--cc-rail`, grain at about 30% opacity in overlay). Its text is white, and muted text is white at 72%. The current page is a lighter band with a short lime marker (`--cc-highlight`) at its leading edge, never a coloured stripe down a card.
3. **One typeface.** Instrument Sans for everything, bundled with the app (never fetched from a font service). Page titles and headlines are large and **regular weight**, with slightly tight tracking. Labels and buttons use medium. Bold is for short emphasis only. **No italics** anywhere: emphasis is colour or size.
4. **Square corners.** Buttons, fields, cards, panels, menus, dialogs, tabs and images are square. Only dots, chips, avatars and switches are round.
5. **Hairlines, not shadows.** Things at rest sit on a 1px border. Only things that float above the page (menus, dialogs, toasts) take `--cc-shadow-float`.
6. **No glow, no gradient behind content.** No radial colour glows, no gradient panels, no coloured side stripes. A colour field (the rail, a call to action) is flat colour with grain.
7. **Hovers darken.** A hover makes a fill one step deeper (`--cc-action-hover`, `--cc-surface-sunk`). It never adds a glow or lifts a card.
8. **Focus is always visible:** `--cc-focus`, a white gap and a brand ring.

## Layout

- **Rows line up.** Cards side by side in a row are the same height, their headings run to the same number of lines and their descriptions do too. Rewrite the words to fit. Never leave a one-word last line.
- **Even spacing** on the 4px grid (`--cc-space-*`). A label sits closer to its own text than to the box edge.
- **One page title** per screen (`--cc-text-title`), with an optional meta line above it in small tracked capitals (`--cc-text-meta`, `--cc-tracking-meta`, `--cc-text` colour).
- **Text stays readable:** body text at `--cc-text-body` or larger, and lines no longer than about 75 characters.

## States

- **Alert** (`--cc-alert`, `--cc-alert-tint`, `--cc-alert-line`): something is wrong or unsafe. Safety advice always sits in an alert.
- **Watch** (`--cc-watch` and its tint): something to check.
- **OK** (`--cc-ok` and its tint): done or healthy.
- A state is never shown by colour alone. Pair it with a word or an icon.

## Motion

Short and calm (`--cc-duration-fast` for hovers, `--cc-duration` for panels opening). The tokens turn motion off when a person asks for reduced motion. Nothing a person needs is hidden behind an animation. On websites, GSAP, shaders or Three.js may be used where they add meaning (see design-brief.md, "Websites and motion"). Apps stay quiet.

## Words

The writing guide applies on screen too ([writing-guide.md](writing-guide.md)): plain English, no em dashes, and "Podiatrist" and "Podiatry" capitalised. Buttons say what they do ("Print handout", not "Submit").

## Accessibility

Every swatch set is checked for WCAG AA (4.5:1) on the pairs apps use: white on the main button and on the rail, brand text on white, the current item, and body and muted text on the canvas. Targets are at least 40px tall on touch screens, and fields are 16px text on touch so phones don't zoom.

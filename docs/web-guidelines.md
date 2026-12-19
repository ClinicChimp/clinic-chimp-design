# Web guidelines

How every Clinic Chimp screen should look: the main platform (clinic-analytics), Tasks, Clinical Support, Scribe, Patient Comms, Prepay and any app still to come. The standard is the look the analytics and tasks apps already ship, written down here so each app matches it and so new ones start from it. Print has its own rules in [design-brief.md](design-brief.md): handouts and flyers keep Instrument Sans, square corners and the swatch sets.

## The contract

- **`web/tokens.css` is the one source** for colour, type, space, shape, depth and motion on screen. It is built by `node scripts/web-tokens.mjs` (`npm run web-tokens`), where the values live. Never edit the CSS by hand. `npm test` fails if it is out of date or if any text pair fails WCAG AA, in light or dark.
- **An app copies the file in** and maps its own variables onto the `--cc-*` names. A shadcn app maps `--primary` to `--cc-brand`, `--muted` to `--cc-surface-sunk`, `--muted-foreground` to `--cc-muted`, `--border` to `--cc-border`, `--sidebar` to `--cc-rail`, `--radius` to `--cc-radius` and so on. A component never writes a colour, font, radius or shadow of its own. If it needs something the tokens don't have, add it here first, then copy it across.
- **Every app looks the same.** There is no per-clinic colour on screen. The one exception is a product that has its own colour on purpose (Prepay is money green); it overrides `--cc-brand` and `--cc-brand-strong` only, and must still pass the contrast check.

## The look

1. **Light and neutral.** The canvas is a pale cool grey (`--cc-canvas`). Cards, panels, menus and dialogs are white on top of it (`--cc-surface`). Clinic Chimp teal (`--cc-brand`) is used sparingly: the main button, links, the current item, chart series and small markers.
2. **A light floating sidebar.** The side navigation is a near-white panel (`--cc-rail`) set `--cc-rail-inset` (12px) in from the window edge, `--cc-rail-width` (240px) wide, with `--cc-radius-lg` corners and a 1px edge (`--cc-edge`), not a shadow. At the top, a `--cc-bar-height` (64px) brand bar over a hairline. Nav items are `--cc-text-body`, muted until hovered (`--cc-rail-hover`). The current page is a teal tint (`--cc-rail-current`) with teal-strong medium text (`--cc-on-rail-current`), never a coloured stripe. Group labels are `--cc-text-meta` capitals, tracked `--cc-tracking-meta`. The signed-in person and sign out sit in a footer over a hairline. On phones the sidebar becomes a `--cc-bar-height-mobile` top bar with a menu button that opens it as a drawer. The suite's app switcher (an "Apps" list) sits in the sidebar of every app.
3. **One typeface.** Geist for everything, Geist Mono for codes and figures that must line up. Bundle it with the app (`next/font` self-hosts it at build), never fetch it from a font service at run time. Body text is `--cc-text-body` (14px). The page title is `--cc-text-title` (24px), weight strong, tracking `--cc-tracking-title`. Card titles, labels, buttons and the current nav item use medium. No italics for emphasis: use weight or colour.
4. **Rounded corners, from one scale.** `--cc-radius-md` (8px) for buttons, fields, nav and menu items; `--cc-radius` (10px) for small cards such as a task on a board; `--cc-radius-lg` (14px) for page cards, panels, dialogs and the sidebar; `--cc-radius-round` for chips, badges, avatars and switches.
5. **Edges, not shadows, at rest.** A card sits on a 1px edge (`--cc-edge`, or `--cc-hairline` as a border) with at most `--cc-shadow-rest`. Only things that float above the page (menus, popovers, dialogs, toasts, a card being dragged) take `--cc-shadow-float`. A dialog sits over `--cc-overlay`.
6. **No glow, no gradient behind content.** No radial colour glows, gradient panels or coloured side stripes on cards.
7. **Hovers fill, they don't lift.** A hover gives a quiet fill (`--cc-hover`), and the main button darkens to `--cc-brand-strong`. Nothing glows or rises.
8. **Focus is always visible:** `--cc-focus`, a gap and a teal ring (or a 2px teal outline 2px out).
9. **Dark theme.** Every app offers one. It follows the device unless the person picks Light or Dark in Settings, which sets `data-theme` on `<html>`. The tokens switch on their own; an app never writes dark colours of its own.

## Buttons and fields

- **Main button:** teal fill, `--cc-on-brand` text, medium weight, `--cc-control-height` (32px) tall, `--cc-radius-md`. One per screen or dialog.
- **Secondary:** white with a hairline border, ink text. **Ghost:** no border or fill, muted text, the hover fill on hover. **Destructive:** alert text on the alert tint.
- **Fields:** white, hairline border, `--cc-radius-md`, `--cc-control-height` tall.
- On touch screens, targets are at least 40px tall and field text is 16px so phones don't zoom.

## Layout

- **Rows line up.** Cards side by side in a row are the same height, and their headings and descriptions run to the same number of lines. Rewrite the words to fit.
- **Even spacing** on the 4px grid (`--cc-space-*`). A label sits closer to its own text than to the box edge.
- **One page title** per screen, at the top of the content, with any page actions on the same line at the right.
- **Text stays readable:** body text at `--cc-text-body` or larger, and lines no longer than about 75 characters. Muted text (`--cc-muted`) goes on white surfaces; on the canvas or a sunk fill use ink.

## States

- **Alert** (`--cc-alert`, `--cc-alert-soft`): something is wrong or unsafe, or a count of overdue items.
- **Watch** (`--cc-watch` and its soft tint): something to check.
- **OK** (`--cc-ok` and its soft tint): done or healthy.
- **Info** (`--cc-info` and its soft tint): a neutral note.
- State text sits on its own soft tint. A state is never shown by colour alone: pair it with a word or an icon.

## Charts

Series take `--cc-chart-1` (teal) first, then 2 to 5 in order, for locations, people or any other set. Grid lines are `--cc-chart-grid`. Label values in ink or muted text, never in a series colour.

## Motion

Short and calm: `--cc-duration-fast` for hovers and colour, `--cc-duration` for menus, drawers and dialogs opening, both on `--cc-ease`. Motion is off when a person asks for reduced motion. Nothing a person needs is hidden behind an animation. Marketing websites may use more (see design-brief.md, "Websites and motion"); apps stay quiet.

## Words

The writing guide applies on screen too ([writing-guide.md](writing-guide.md)): plain English, no em dashes, and "Podiatrist" and "Podiatry" capitalised. Buttons say what they do ("Add task", not "Submit").

## Accessibility

`npm test` checks every pair apps set text in for WCAG AA (4.5:1), in both themes: ink on the canvas, surfaces and sunk fills, muted text on surfaces, the main button's text, links, each state's text on its tint, and the sidebar's text and current item.

## Seeing it

[`web/preview.html`](../web/preview.html) shows the tokens as an app screen: the sidebar, a page title, buttons, cards, states and chart colours, with a light and dark switch. Open it in a browser after changing a token.

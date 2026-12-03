# Design brief

Konrad's standing brief (3 December 2026) for every website, document, PDF and media asset:

> Design as a principal product designer and award-winning creative developer would, to Awwwards Site of the Day standard: exceptional art direction, typography, motion and interaction. Use GSAP, shaders and Three.js on websites where they genuinely enhance the experience. A light overall aesthetic with Clinic Chimp colours: modern, with a clear editorial layout that is still clear for patients and practitioners, and strong typographic treatments.

## What that means in print

- **No italics for emphasis (Konrad, 2026-12-03).** An italic accent word reads as AI-made. Emphasis comes from colour and scale in the same face. Clinic Chimp in the graphic style is the default; `system/editorial.css` is kept for comparison.
- **No raster or fuzzy logo in backgrounds.** The device is the brand's mark as a crisp vector, cropped off the edge. Grain inside colour fields is wanted.
- **Type does the work.** Newsreader for display, the brand's sans for reading. No decoration that a patient has to read around: no gradients behind text, no icons standing in for words.
- **Light.** White page, warm paper tints, one brand colour used sparingly for accents and the call to action.
- **Patient clarity wins.** Body text at 9 point or more, strong contrast (brand colours are checked against WCAG AA), one idea per block, safety advice always in an alert box.
- **Uniform.** Every document is built from the same blocks. Clinics change colours, logo and fonts, never layout.

## Layout rules (Konrad, 2026-12-03)

These are checked by `scripts/render.mjs` on every render, and a render that breaks one fails.

1. **Never a line under a coloured panel.** White space separates a filled box (call to action, callout, price box) from what follows. The page folio has no rule.
2. **Never two lines together.** A divided section straight after the top bar or a ruled block drops its own rule.
3. **Even spacing inside boxes.** The same space above and below the content, and a box's label sits closer to its text than to the box edge. Boxes side by side in a row are always the same height (Konrad, 2026-12-03); the content sits at the top and any extra space falls at the bottom of the shorter boxes.
4. **Numbered and listed items match.** In a set of steps or features, every heading runs to the same number of lines, and every item's text does too. Rewrite the words to fit; never pad or shrink.
5. **Columns end together.** Text set in two columns ends on the same line in each column.
6. **A small meta style for reference details.** Codes, hex values, item numbers and similar details sit in `cc-meta` (small tracked capitals), below the item's heading and clearly separated from any description.

## Colour

Clinic Chimp teal is the default swatch set. A clinic can choose another set (`system/swatches/`) or have one made from its logo with `scripts/new-brand.mjs`. Swatches only set colours.

## Websites and motion

For web work the same art direction applies, with motion (GSAP), shaders or Three.js where they add meaning, for example revealing a process step by step. Motion respects `prefers-reduced-motion`, and nothing a patient needs is hidden behind an animation.

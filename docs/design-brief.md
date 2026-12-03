# Design brief

Konrad's standing brief (3 December 2026) for every website, document, PDF and media asset:

> Design as a principal product designer and award-winning creative developer would, to Awwwards Site of the Day standard: exceptional art direction, typography, motion and interaction. Use GSAP, shaders and Three.js on websites where they genuinely enhance the experience. A light overall aesthetic with Clinic Chimp colours: modern, with a clear editorial layout that is still clear for patients and practitioners, and strong typographic treatments.

## What that means in print

- **Editorial, not template.** An oversized serif display title with one italic accent word, a quiet top bar, numbered sections, hairline structure, large serif numerals for facts and steps, generous white space. This is `system/editorial.css`, which every brand uses.
- **Type does the work.** Newsreader for display, the brand's sans for reading. No decoration that a patient has to read around: no gradients behind text, no icons standing in for words.
- **Light.** White page, warm paper tints, one brand colour used sparingly for accents and the call to action.
- **Patient clarity wins.** Body text at 9 point or more, strong contrast (brand colours are checked against WCAG AA), one idea per block, safety advice always in an alert box.
- **Uniform.** Every document is built from the same blocks. Clinics change colours, logo and fonts, never layout.

## Colour

Clinic Chimp teal is the default swatch set. A clinic can choose another set (`system/swatches/`) or have one made from its logo with `scripts/new-brand.mjs`. Swatches only set colours.

## Websites and motion

For web work the same art direction applies, with motion (GSAP), shaders or Three.js where they add meaning, for example revealing a process step by step. Motion respects `prefers-reduced-motion`, and nothing a patient needs is hidden behind an animation.

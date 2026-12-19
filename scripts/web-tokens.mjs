#!/usr/bin/env node
// Builds web/tokens.css: the design system for screens (the Clinic Chimp apps and any website).
// The values are the ones the shipped apps already use (clinic-analytics app/globals.css and its
// shared sidebar lib/ui/sidebar-shell.tsx, clinic-chimp-tasks app/globals.css), so this file is the
// one written-down standard they all follow. Print keeps its own system (system/, swatches).
//   node scripts/web-tokens.mjs           write web/tokens.css
//   node scripts/web-tokens.mjs --check   fail if web/tokens.css is out of date or a text pair fails WCAG AA
// Rules for using the tokens: docs/web-guidelines.md.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Colour, light. Neutrals are the analytics app's (Tailwind neutral, as its shadcn theme sets them);
// teal, states and overlay are the tasks app's, which analytics' series-primary matches.
const LIGHT = {
  canvas: '#F7F8FA',          // behind everything (analytics bg-canvas)
  surface: '#FFFFFF',         // cards, panels, menus, dialogs
  'surface-sunk': '#F5F5F5',  // wells, table headers, quiet fills (analytics muted)
  hover: '#F5F5F5',           // a row or ghost button under the pointer
  ink: '#0A0A0A',             // headings and body text (analytics foreground)
  muted: '#737373',           // secondary text, on white surfaces (analytics muted-foreground)
  border: '#E5E5E5',          // hairlines and field borders
  brand: '#2C7A7B',           // Clinic Chimp teal: the main button, links, the current item
  'brand-strong': '#225E5F',  // hover on the main button; text on a teal tint
  'on-brand': '#FFFFFF',
  alert: '#C0352B',
  ok: '#2A7649',               // a shade under tasks' #2B7A4B, to pass AA on its tint
  watch: '#A15605',            // a shade under tasks' #A85A07, to pass AA on its tint
  info: '#2F5F9E',
  rail: '#FAFAFA',            // the sidebar: a light floating panel
  'on-rail': '#0A0A0A',
  'on-rail-muted': '#737373',
  'rail-hover': '#F5F5F5',
  'rail-line': '#E5E5E5',
};
// Colour, dark: the tasks app's dark theme (a teal-tinted grey), the suite's only shipped one.
const DARK = {
  canvas: '#1A2020',
  surface: '#222A2A',
  'surface-sunk': '#1A2020',
  hover: '#2E3838',
  ink: '#EEF3F3',
  muted: '#A9B5B5',
  border: '#414D4D',
  brand: '#5FBCBD',
  'brand-strong': '#9DDCDD',
  'on-brand': '#0A1414',
  alert: '#F7958D',           // a shade over tasks' #F4877E, to pass AA on its tint
  ok: '#6FCF98',
  watch: '#F2B063',
  info: '#8DB4EE',
  rail: '#222A2A',
  'on-rail': '#EEF3F3',
  'on-rail-muted': '#A9B5B5',
  'rail-hover': '#2E3838',
  'rail-line': '#333D3D',
};
// How strong a tint of a colour is, over the surface: soft fills for states and the current item.
const SOFT = { light: 0.12, dark: 0.2 };
const SELECTED = { light: 0.15, dark: 0.2 };

const hex = (h) => { const n = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16)); };
const rgba = (h, a) => `rgb(${hex(h).join(' ')} / ${a})`;
const over = (h, a, bg) => '#' + hex(h).map((c, i) => Math.round(c * a + hex(bg)[i] * (1 - a)).toString(16).padStart(2, '0')).join('');
const lum = (h) => { const [r, g, b] = hex(h).map((v) => v / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

function colours(c, mode) {
  const soft = SOFT[mode]; const sel = SELECTED[mode];
  return `  --cc-canvas: ${c.canvas};
  --cc-surface: ${c.surface};
  --cc-surface-sunk: ${c['surface-sunk']};
  --cc-hover: ${c.hover};
  --cc-ink: ${c.ink};
  --cc-muted: ${c.muted};
  --cc-border: ${c.border};
  --cc-brand: ${c.brand};
  --cc-brand-strong: ${c['brand-strong']};
  --cc-brand-soft: ${rgba(c.brand, soft)};
  --cc-on-brand: ${c['on-brand']};
  --cc-alert: ${c.alert};
  --cc-alert-soft: ${rgba(c.alert, mode === 'light' ? 0.1 : soft)};
  --cc-ok: ${c.ok};
  --cc-ok-soft: ${rgba(c.ok, soft)};
  --cc-watch: ${c.watch};
  --cc-watch-soft: ${rgba(c.watch, mode === 'light' ? 0.11 : soft)};
  --cc-info: ${c.info};
  --cc-info-soft: ${rgba(c.info, mode === 'light' ? 0.11 : soft)};
  --cc-rail: ${c.rail};
  --cc-on-rail: ${c['on-rail']};
  --cc-on-rail-muted: ${c['on-rail-muted']};
  --cc-rail-hover: ${c['rail-hover']};
  --cc-rail-line: ${c['rail-line']};
  --cc-rail-current: ${rgba(c.brand, sel)};
  --cc-on-rail-current: ${c['brand-strong']};
  --cc-edge: 0 0 0 1px ${mode === 'light' ? 'rgb(10 10 10 / 0.1)' : 'rgb(255 255 255 / 0.1)'};
  --cc-overlay: ${mode === 'light' ? 'rgb(14 22 22 / 0.34)' : 'rgb(0 0 0 / 0.5)'};
  --cc-shadow-rest: ${mode === 'light' ? '0 1px 1px rgb(0 0 0 / 0.03)' : '0 1px 1px rgb(0 0 0 / 0.2)'};
  --cc-shadow-float: ${mode === 'light' ? '0 1px 2px rgb(15 25 25 / 0.06), 0 10px 28px rgb(15 25 25 / 0.1)' : '0 1px 2px rgb(0 0 0 / 0.3), 0 12px 32px rgb(0 0 0 / 0.4)'};`;
}

const css = `/* Clinic Chimp design system for screens. GENERATED by scripts/web-tokens.mjs: do not edit by hand.
   Rules for using it: docs/web-guidelines.md. The values are the ones the analytics and tasks apps
   ship, so every app looks like one product: Geist, Clinic Chimp teal, neutral greys, rounded
   corners, a light floating sidebar, and a dark theme. An app copies this file in and maps its own
   variables onto these (a shadcn app: --primary to --cc-brand, --muted to --cc-surface-sunk and so on).
   Dark follows the device unless <html data-theme="light|dark"> says otherwise. */

:root {
  /* Colour: light */
${colours(LIGHT, 'light')}
  color-scheme: light;

  /* Type: Geist for everything, Geist Mono for codes and figures that must line up. Bundle it with
     the app (next/font self-hosts it at build); never fetch it from a font service at run time. */
  --cc-font: var(--font-geist-sans, 'Geist'), ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  --cc-font-mono: var(--font-geist-mono, 'Geist Mono'), ui-monospace, SFMono-Regular, Menlo, monospace;
  --cc-weight-regular: 400;
  --cc-weight-medium: 500;    /* labels, buttons, card titles, the current nav item */
  --cc-weight-strong: 600;    /* page titles, badges */
  --cc-text-title: 1.5rem;    /* the one page title: strong, tight tracking */
  --cc-text-section: 1rem;    /* a card or section heading: medium */
  --cc-text-body: 0.875rem;   /* body text, buttons, nav items */
  --cc-text-small: 0.75rem;   /* meta lines, counts, the signed-in user */
  --cc-text-meta: 0.625rem;   /* small tracked capitals: nav group labels */
  --cc-leading-tight: 1.25;
  --cc-leading-body: 1.45;
  --cc-tracking-title: -0.025em;
  --cc-tracking-meta: 0.05em;

  /* Space: a 4px grid */
  --cc-space-1: 0.25rem;
  --cc-space-2: 0.5rem;
  --cc-space-3: 0.75rem;
  --cc-space-4: 1rem;
  --cc-space-5: 1.25rem;
  --cc-space-6: 1.5rem;
  --cc-space-8: 2rem;
  --cc-space-10: 2.5rem;
  --cc-space-12: 3rem;
  --cc-space-16: 4rem;

  /* Shape: rounded, from one 10px base (analytics --radius .625rem) */
  --cc-radius-sm: 6px;        /* small buttons, chips' inner controls, focus outlines */
  --cc-radius-md: 8px;        /* buttons, fields, nav items, menu items */
  --cc-radius: 10px;          /* cards on a board, tooltips */
  --cc-radius-lg: 14px;       /* panels, page cards, dialogs, the sidebar */
  --cc-radius-round: 9999px;  /* chips, badges, avatars, switches */
  --cc-hairline: 1px solid var(--cc-border);

  /* Size */
  --cc-control-height: 2rem;      /* a button or field; 2.5rem on touch */
  --cc-control-height-sm: 1.75rem;
  --cc-rail-width: 15rem;         /* the sidebar, floating 12px in from the window edge */
  --cc-rail-inset: 0.75rem;
  --cc-bar-height: 4rem;          /* the sidebar's brand bar */
  --cc-bar-height-mobile: 3.5rem; /* the top bar that replaces the sidebar on phones */

  /* Focus: always visible, a teal ring with a gap */
  --cc-focus: 0 0 0 2px var(--cc-surface), 0 0 0 4px var(--cc-brand);

  /* Motion: short and calm. Off when the person asks for reduced motion. */
  --cc-ease: cubic-bezier(0.4, 0, 0.2, 1);
  --cc-duration-fast: 0.12s;  /* hovers and colour changes */
  --cc-duration: 0.2s;        /* menus, drawers and dialogs opening */

  /* Charts: the analytics series colours. Teal first; the rest in this order for locations,
     people or any other set. Grid lines in --cc-chart-grid. */
  --cc-chart-1: #2C7A7B;
  --cc-chart-2: #C98A3C;
  --cc-chart-3: #7E6BA8;
  --cc-chart-4: #B85C5C;
  --cc-chart-5: #4A6FA5;
  --cc-chart-grid: #ECEEF2;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
${colours(DARK, 'dark').replace(/^ {2}/gm, '    ')}
    color-scheme: dark;
    --cc-chart-grid: #333D3D;
  }
}
:root[data-theme="dark"] {
${colours(DARK, 'dark')}
  color-scheme: dark;
  --cc-chart-grid: #333D3D;
}

@media (prefers-reduced-motion: reduce) {
  :root { --cc-duration-fast: 0s; --cc-duration: 0s; }
}
`;

// Text must stay readable in both themes: WCAG AA (4.5:1) for every pair the apps set text in.
const problems = [];
for (const [mode, c] of [['light', LIGHT], ['dark', DARK]]) {
  const soft = SOFT[mode];
  const pairs = [
    ['body text on the canvas', c.ink, c.canvas],
    ['body text on a surface', c.ink, c.surface],
    ['body text on a sunk fill', c.ink, c['surface-sunk']],
    ['muted text on a surface', c.muted, c.surface],
    ['button text on the main button', c['on-brand'], c.brand],
    ['button text on the main button hovered', c['on-brand'], c['brand-strong']],
    ['teal text (links) on a surface', c.brand, c.surface],
    ['teal-strong text on the brand tint', c['brand-strong'], over(c.brand, soft, c.surface)],
    ['alert text on its tint', c.alert, over(c.alert, mode === 'light' ? 0.1 : soft, c.surface)],
    ['ok text on its tint', c.ok, over(c.ok, soft, c.surface)],
    ['watch text on its tint', c.watch, over(c.watch, mode === 'light' ? 0.11 : soft, c.surface)],
    ['info text on its tint', c.info, over(c.info, mode === 'light' ? 0.11 : soft, c.surface)],
    ['sidebar text', c['on-rail'], c.rail],
    ['muted sidebar text', c['on-rail-muted'], c.rail],
    ['the current sidebar item', c['brand-strong'], over(c.brand, SELECTED[mode], c.rail)],
  ];
  for (const [what, fg, bg] of pairs) {
    const r = contrast(fg, bg);
    if (r < 4.5) problems.push(`${mode}: ${what} is ${r.toFixed(2)}:1, below 4.5:1`);
  }
}

const out = path.join(root, 'web', 'tokens.css');
if (process.argv.includes('--check')) {
  const now = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  if (now !== css) problems.push('web/tokens.css is out of date: run node scripts/web-tokens.mjs');
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log('pass  web/tokens.css is up to date and its text passes WCAG AA in light and dark');
} else {
  fs.writeFileSync(out, css);
  console.log('wrote web/tokens.css');
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
}

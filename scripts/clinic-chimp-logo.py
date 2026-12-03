"""Builds the placeholder Clinic Chimp logo as vector SVG files.

A geometric chimp face (head, ears, face window, and two C's for eyes, so
the face reads CC) beside the name set in
Instrument Sans Medium, converted to outlines so the SVG needs no font.
Placeholder only, until a designed logo exists.

    pip install fonttools brotli
    python3 scripts/clinic-chimp-logo.py

Writes brands/clinic-chimp/: logo.svg (colour), logo-reverse.svg (white),
mark.svg (white mark, used as the graphic device).
"""
import math
import os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'brands', 'clinic-chimp')
FONT = os.path.join(ROOT, 'node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-500-normal.woff2')

TEAL, INK = '#176B69', '#182D2D'

# The mark, drawn on a 100 x 100 grid. Head and ears are the solid shape; the
# face window (two brow circles and a muzzle) is cut out of it; the eyes are
# two C's drawn back in the solid colour.
SOLID = '<circle cx="50" cy="52" r="34"/><circle cx="15" cy="50" r="12"/><circle cx="85" cy="50" r="12"/>'
FACE = '<circle cx="40.5" cy="45" r="12.5"/><circle cx="59.5" cy="45" r="12.5"/><ellipse cx="50" cy="66" rx="21" ry="14"/>'


def c_eye(cx, cy, r=5.6, gap=96, sw=3.6):
    """A C as a round-ended ring, open to the right like the wordmark's C."""
    a0, a1 = math.radians(gap / 2), math.radians(360 - gap / 2)
    x0, y0 = cx + r * math.cos(a0), cy + r * math.sin(a0)
    x1, y1 = cx + r * math.cos(a1), cy + r * math.sin(a1)
    return (f'<path d="M{x0:.2f} {y0:.2f} A{r} {r} 0 1 1 {x1:.2f} {y1:.2f}" fill="none" '
            f'stroke="#fff" stroke-width="{sw}" stroke-linecap="round"/>')


EYES = c_eye(40.5, 46) + c_eye(59.5, 46)
BOX = (3, 18, 94, 68)  # x, y, w, h of the mark's ink


def mark(fill, uid, ox=0, oy=0, s=1):
    t = f'translate({ox} {oy}) scale({s}) translate({-BOX[0]} {-BOX[1]})'
    return (f'<defs><mask id="m{uid}" maskUnits="userSpaceOnUse" x="-1000" y="-1000" width="4000" height="4000">'
            f'<g transform="{t}"><g fill="#fff">{SOLID}</g><g fill="#000">{FACE}</g>{EYES}</g></mask></defs>'
            f'<g mask="url(#m{uid})"><rect x="-1000" y="-1000" width="4000" height="4000" fill="{fill}"/></g>')


def wordmark(text, size):
    f = TTFont(FONT)
    gs, cmap, upm = f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm
    hmtx, kern = f['hmtx'], 0
    sc = size / upm
    paths, x = [], 0
    for ch in text:
        g = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        gs[g].draw(TransformPen(pen, (sc, 0, 0, -sc, x, 0)))
        paths.append(pen.getCommands())
        x += hmtx[g][0] * sc - size * 0.03  # tighter tracking, as headings
    cap = f['OS/2'].sCapHeight * sc
    return ' '.join(paths), x + size * 0.03, cap


def write(name, svg):
    with open(os.path.join(OUT, name), 'w') as fh:
        fh.write(svg)


# Mark alone, white, square-ish canvas: the graphic device.
w, h = BOX[2], BOX[3]
write('mark.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{mark("#fff", "d")}</svg>')

# Lockup: mark at cap-height scale beside the name.
SIZE = 100
d, tw, cap = wordmark('Clinic Chimp', SIZE)
mh = cap * 1.55                     # mark a little taller than the capitals
ms = mh / h
mw = w * ms
gap = SIZE * 0.32
W, H = mw + gap + tw, mh
base = H - (mh - cap) / 2           # capitals centred on the mark
for name, mfill, tfill in (('logo.svg', TEAL, INK), ('logo-reverse.svg', '#fff', '#fff')):
    write(name, f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.1f} {H:.1f}">'
                f'{mark(mfill, name[:4], 0, 0, ms)}'
                f'<path fill="{tfill}" transform="translate({mw + gap:.1f} {base:.1f})" d="{d}"/></svg>')
print('wrote', OUT)

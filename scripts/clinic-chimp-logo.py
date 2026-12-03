"""Builds the Clinic Chimp logo as vector SVG files.

A geometric chimp face (head, ears, face window, eyes) beside the name set in
Instrument Sans Medium, converted to outlines so the SVG needs no font.
Konrad (2026-12-03) preferred this first version over every later rework, so
it is kept, with subtle refinements only: smaller ears so the mark sits in a
square, a slightly fuller muzzle, and eyes a touch larger and lower in the
face so the gaze reads at small sizes.

    pip install fonttools brotli
    python3 scripts/clinic-chimp-logo.py

Writes brands/clinic-chimp/: logo.svg (colour), logo-reverse.svg (white),
mark.svg (white mark, used as the graphic device), icon.svg (the mark on a
teal square, for square formats).
"""
import os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'brands', 'clinic-chimp')
FONT = os.path.join(ROOT, 'node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-500-normal.woff2')

TEAL, INK = '#176B69', '#182D2D'

# The mark, drawn on a 100 x 100 grid. Head and ears are the solid shape; the
# face window (two brow circles and a muzzle) is cut out of it; the eyes sit in
# the window in the solid colour.
SOLID = '<circle cx="50" cy="52" r="34"/><circle cx="17" cy="50" r="10.5"/><circle cx="83" cy="50" r="10.5"/>'
FACE = '<circle cx="40.5" cy="45" r="12.5"/><circle cx="59.5" cy="45" r="12.5"/><ellipse cx="50" cy="66.5" rx="21.5" ry="14.5"/>'
EYES = '<circle cx="40.5" cy="46.5" r="4.4"/><circle cx="59.5" cy="46.5" r="4.4"/>'
BOX = (6.5, 18, 87, 68)  # x, y, w, h of the mark's ink


def mark(fill, uid, ox=0, oy=0, s=1):
    t = f'translate({ox} {oy}) scale({s}) translate({-BOX[0]} {-BOX[1]})'
    return (f'<defs><mask id="m{uid}" maskUnits="userSpaceOnUse" x="-1000" y="-1000" width="4000" height="4000">'
            f'<g transform="{t}"><g fill="#fff">{SOLID}</g><g fill="#000">{FACE}</g><g fill="#fff">{EYES}</g></g></mask></defs>'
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

# Square icon: the mark centred on a teal square with a soft corner.
S = 100
ims = 72 / w
write('icon.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}"><rect width="{S}" height="{S}" rx="22" fill="{TEAL}"/>'
                  f'{mark("#fff", "i", (S - w * ims) / 2, (S - h * ims) / 2, ims)}</svg>')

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

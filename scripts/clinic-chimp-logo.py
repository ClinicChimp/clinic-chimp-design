"""Builds the Clinic Chimp logo as vector SVG files.

A chimp face whose eyes are two C's, so the face reads CC. Every C, in the
face and in the name, is the C of Instrument Sans SemiBold itself, with its
flat cut ends, so the mark and the name are one drawing. Konrad asked for a
much sharper logo (2026-12-03), so every mark is built from exact circles,
straight lines and that C, with no hand-drawn curves.

    --mark geometric  a round head and ears, the face cut from two eye circles
                      and a wide muzzle, as exact geometry (default)
    --mark faceted    the same face cut from straight lines: a faceted head,
                      angled ears, a brow that dips to a point
    --mark monogram   the head with the two C's cut through it, nothing else

    pip install fonttools brotli
    python3 scripts/clinic-chimp-logo.py [--mark NAME] [--out DIR]

Writes logo.svg (colour), logo-reverse.svg (white), mark.svg (white mark, the
graphic device) and icon.svg (the mark on a teal square, for square formats)
into brands/clinic-chimp/, or DIR. The name is converted to outlines, so the
SVG needs no font.
"""
import math
import os
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = os.path.join(ROOT, 'node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-600-normal.woff2')
MARK = sys.argv[sys.argv.index('--mark') + 1] if '--mark' in sys.argv else 'geometric'
OUT = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else os.path.join(ROOT, 'brands', 'clinic-chimp')

TEAL, INK = '#176B69', '#182D2D'
font = TTFont(FONT)
GS, CMAP = font.getGlyphSet(), font.getBestCmap()
UPM = font['head'].unitsPerEm


def c_glyph(cx, cy, h):
    """The font's C, h units tall, centred on cx, cy (y down)."""
    pen = SVGPathPen(GS)
    GS[CMAP[ord('C')]].draw(pen)
    s = h / 740                  # the C's own height in font units
    return f'<path transform="translate({cx - 374 * s:.3f} {cy + 360 * s:.3f}) scale({s:.5f} {-s:.5f})" d="{pen.getCommands()}"/>'


def poly(pts):
    return '<path d="M' + ' L'.join(f'{x:g} {y:g}' for x, y in pts) + 'Z"/>'


def mirror(pts):
    """A left half (x <= 50) and its mirror, as one closed outline."""
    return pts + [(100 - x, y) for x, y in reversed(pts)]


# Each mark is drawn on a 100 x 100 grid in layers cut into one another in
# order: "ink" draws in the logo colour, "hole" cuts back to the background.
MARKS = {
    'geometric': {
        'box': (6.5, 18, 87, 68),
        'layers': [
            ('ink', '<circle cx="50" cy="52" r="34"/><circle cx="13.5" cy="52" r="7"/><circle cx="86.5" cy="52" r="7"/>'),
            ('hole', '<circle cx="37.6" cy="45.5" r="12"/><circle cx="62.4" cy="45.5" r="12"/>'
                     '<ellipse cx="50" cy="67" rx="21" ry="14.5"/>'),
            ('ink', c_glyph(37.6, 45.5, 14.5) + c_glyph(62.4, 45.5, 14.5)),
        ],
    },
    'faceted': {
        'box': (7, 14, 86, 76),
        'layers': [
            ('ink', poly(mirror([(50, 14), (22, 25), (14, 50), (21, 79), (50, 90)]))
                    + poly([(16, 40), (7, 44), (7, 59), (17, 63)]) + poly([(84, 40), (93, 44), (93, 59), (83, 63)])),
            ('hole', poly(mirror([(50, 39), (43, 32), (32, 32), (25, 39), (25, 52), (29, 58), (24, 66),
                                  (30, 78), (40, 82), (50, 82)]))),
            ('ink', c_glyph(38, 45.5, 16.5) + c_glyph(62, 45.5, 16.5)),
        ],
    },
    'monogram': {
        'box': (9, 18, 82, 68),
        'layers': [
            ('ink', '<circle cx="50" cy="52" r="34"/><circle cx="16" cy="52" r="7"/><circle cx="84" cy="52" r="7"/>'),
            ('hole', c_glyph(37.5, 52, 27) + c_glyph(62.5, 52, 27)),
        ],
    },
}
if MARK not in MARKS:
    sys.exit('--mark must be one of ' + ', '.join(MARKS))
LAYERS, BOX = MARKS[MARK]['layers'], MARKS[MARK]['box']


def mark(fill, uid, ox=0, oy=0, s=1):
    t = f'translate({ox:g} {oy:g}) scale({s:g}) translate({-BOX[0]:g} {-BOX[1]:g})'
    return (f'<defs><mask id="m{uid}" maskUnits="userSpaceOnUse" x="-1000" y="-1000" width="4000" height="4000">'
            f'<g transform="{t}">' + ''.join(f'<g fill="{"#fff" if k == "ink" else "#000"}">{v}</g>' for k, v in LAYERS)
            + '</g></mask></defs>'
            f'<g mask="url(#m{uid})"><rect x="-1000" y="-1000" width="4000" height="4000" fill="{fill}"/></g>')


def wordmark(text, size):
    sc = size / UPM
    paths, x = [], 0
    for ch in text:
        g = CMAP[ord(ch)]
        pen = SVGPathPen(GS)
        GS[g].draw(TransformPen(pen, (sc, 0, 0, -sc, x, 0)))
        paths.append(f'<path d="{pen.getCommands()}"/>')
        x += font['hmtx'][g][0] * sc - size * 0.03  # tighter tracking, as headings
    return ''.join(paths), x + size * 0.03, font['OS/2'].sCapHeight * sc


def write(name, svg):
    with open(os.path.join(OUT, name), 'w') as fh:
        fh.write(svg)


os.makedirs(OUT, exist_ok=True)
w, h = BOX[2], BOX[3]
write('mark.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}">{mark("#fff", "d")}</svg>')

# Square icon: the mark centred on a teal square with a soft corner.
S = 100
ms = 72 / max(w, h)
write('icon.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}"><rect width="{S}" height="{S}" rx="22" fill="{TEAL}"/>'
                  f'{mark("#fff", "i", (S - w * ms) / 2, (S - h * ms) / 2, ms)}</svg>')

# Lockup: the mark a little taller than the capitals, beside the name.
SIZE = 100
d, tw, cap = wordmark('Clinic Chimp', SIZE)
mh = cap * 1.6
ms = mh / h
mw = w * ms
gap = SIZE * 0.28
W, H = mw + gap + tw, mh
base = H - (mh - cap) / 2
for name, mfill, tfill in (('logo.svg', TEAL, INK), ('logo-reverse.svg', '#fff', '#fff')):
    write(name, f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.1f} {H:.1f}">'
                f'{mark(mfill, name[:4], 0, 0, ms)}'
                f'<g fill="{tfill}" transform="translate({mw + gap:.1f} {base:.1f})">{d}</g></svg>')
print('wrote', MARK, 'to', OUT)

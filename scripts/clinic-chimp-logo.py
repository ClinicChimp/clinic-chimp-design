"""Builds the Clinic Chimp logo as vector SVG files.

A geometric chimp face (head, small ears, a face window) whose eyes are two C's,
so the face reads CC. The C's in the face and the C's in the wordmark are the
same drawing, in one of three styles (Konrad, 2026-12-03):

    square   the C of Instrument Sans Medium itself, flat cut ends
    rounded  a monoline C with round ends
    taper    a C whose stroke thins toward its ends

The name is set in Instrument Sans Medium and converted to outlines, with its
C's swapped for the chosen style, so the SVG needs no font.

    pip install fonttools brotli
    python3 scripts/clinic-chimp-logo.py [square|rounded|taper] [--out DIR]

Writes logo.svg (colour), logo-reverse.svg (white), mark.svg (white mark, the
graphic device) and icon.svg (the mark on a teal square, for square formats)
into brands/clinic-chimp/, or DIR.
"""
import math
import os
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = os.path.join(ROOT, 'node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-500-normal.woff2')
args = [a for a in sys.argv[1:] if not a.startswith('--')]
STYLE = args[0] if args else 'rounded'  # Konrad chose rounded, 2026-12-03
OUT = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else os.path.join(ROOT, 'brands', 'clinic-chimp')
if STYLE not in ('square', 'rounded', 'taper'):
    sys.exit('style must be square, rounded or taper')

TEAL, INK = '#176B69', '#182D2D'
font = TTFont(FONT)
GS, CMAP = font.getGlyphSet(), font.getBestCmap()

# The C, in font units (y up), on the font's own C box: x 43-705, y -10-730.
CX, CY = 374, 360            # centre of the bowl
A, B = 331, 370              # outer half-width and half-height
STEM = 104                   # Instrument Sans Medium's stroke


def pt(a, b, deg, cx=CX, cy=CY):
    t = math.radians(deg)
    return cx + a * math.cos(t), cy + b * math.sin(t)


def c_path(style):
    """SVG path data for the C in font units."""
    if style == 'square':
        pen = SVGPathPen(GS)
        GS[CMAP[ord('C')]].draw(pen)
        return pen.getCommands()
    if style == 'rounded':
        h = STEM / 2
        a, b, end = A - h, B - h, 36        # centreline ellipse and where it ends
        o0, o1 = pt(a + h, b + h, end), pt(a + h, b + h, -end)
        i0, i1 = pt(a - h, b - h, end), pt(a - h, b - h, -end)
        return (f'M{o0[0]:.1f} {o0[1]:.1f} A{a + h} {b + h} 0 1 1 {o1[0]:.1f} {o1[1]:.1f} '
                f'A{h} {h} 0 0 1 {i1[0]:.1f} {i1[1]:.1f} A{a - h} {b - h} 0 1 0 {i0[0]:.1f} {i0[1]:.1f} '
                f'A{h} {h} 0 0 1 {o0[0]:.1f} {o0[1]:.1f}Z')
    # taper: the inner bowl sits right of centre, so the stroke is full at the
    # back of the C and thins to its ends
    end, shift = 24, 34
    ia, ib = A - STEM - shift + 30, B - STEM + 8
    o0, o1 = pt(A, B, end), pt(A, B, -end)
    icx = CX + shift
    i0, i1 = pt(ia, ib, end + 6, icx), pt(ia, ib, -end - 6, icx)
    return (f'M{o0[0]:.1f} {o0[1]:.1f} A{A} {B} 0 1 1 {o1[0]:.1f} {o1[1]:.1f} '
            f'L{i1[0]:.1f} {i1[1]:.1f} A{ia} {ib} 0 1 0 {i0[0]:.1f} {i0[1]:.1f}Z')


C_D = c_path(STYLE)

# The mark, drawn on a 100 x 100 grid. Head and ears are the solid shape; the
# face window (two brow circles and a muzzle) is cut out of it; the eyes are
# the two C's drawn back in the solid colour. Ears are small so the mark sits
# well in a square.
SOLID = '<circle cx="50" cy="52" r="34"/><circle cx="19.5" cy="47" r="8.5"/><circle cx="80.5" cy="47" r="8.5"/>'
FACE = '<circle cx="39.5" cy="45" r="13.8"/><circle cx="60.5" cy="45" r="13.8"/><ellipse cx="50" cy="66" rx="21" ry="14"/>'
EYE_H = 14                 # height of each C in the face
es = EYE_H / 740


def eye(cx, cy):
    # font units (y up) to the grid (y down), centred on (cx, cy)
    return (f'<path transform="translate({cx - 374 * es:.3f} {cy + 360 * es:.3f}) scale({es:.5f} {-es:.5f})" d="{C_D}"/>')


EYES = eye(39.5, 45.5) + eye(60.5, 45.5)
BOX = (11, 18, 78, 68)       # x, y, w, h of the mark's ink


def mark(fill, uid, ox=0, oy=0, s=1):
    t = f'translate({ox} {oy}) scale({s}) translate({-BOX[0]} {-BOX[1]})'
    return (f'<defs><mask id="m{uid}" maskUnits="userSpaceOnUse" x="-1000" y="-1000" width="4000" height="4000">'
            f'<g transform="{t}"><g fill="#fff">{SOLID}</g><g fill="#000">{FACE}</g><g fill="#fff">{EYES}</g></g></mask></defs>'
            f'<g mask="url(#m{uid})"><rect x="-1000" y="-1000" width="4000" height="4000" fill="{fill}"/></g>')


def wordmark(text, size):
    upm = font['head'].unitsPerEm
    sc = size / upm
    paths, x = [], 0
    for ch in text:
        g = CMAP[ord(ch)]
        if ch == 'C' and STYLE != 'square':
            paths.append(f'<path transform="translate({x:.2f} 0) scale({sc} {-sc})" d="{C_D}"/>')
        else:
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
write('mark.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{mark("#fff", "d")}</svg>')

# Square icon: the mark centred on a teal square with a soft corner.
S = 100
ms = 74 / w
write('icon.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}"><rect width="{S}" height="{S}" rx="22" fill="{TEAL}"/>'
                  f'{mark("#fff", "i", (S - w * ms) / 2, (S - h * ms) / 2 + 2, ms)}</svg>')

# Lockup: mark a little taller than the capitals, beside the name.
SIZE = 100
d, tw, cap = wordmark('Clinic Chimp', SIZE)
mh = cap * 1.55
ms = mh / h
mw = w * ms
gap = SIZE * 0.3
W, H = mw + gap + tw, mh
base = H - (mh - cap) / 2
for name, mfill, tfill in (('logo.svg', TEAL, INK), ('logo-reverse.svg', '#fff', '#fff')):
    write(name, f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.1f} {H:.1f}">'
                f'{mark(mfill, name[:4], 0, 0, ms)}'
                f'<g fill="{tfill}" transform="translate({mw + gap:.1f} {base:.1f})">{d}</g></svg>')
print('wrote', STYLE, 'to', OUT)

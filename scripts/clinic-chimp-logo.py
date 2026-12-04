"""Builds the Clinic Chimp logo as vector SVG files.

A geometric chimp face (head, ears, face window, eyes) beside the name set in
Instrument Sans Medium, converted to outlines so the SVG needs no font.
Konrad (2026-12-03) preferred this first version over every later rework, so
it is kept, with subtle refinements only: smaller ears, raised level with the brow, so the mark sits in a
square, a slightly fuller muzzle, and eyes a touch larger and lower in the
face so the gaze reads at small sizes.

    pip install fonttools brotli skia-pathops
    python3 scripts/clinic-chimp-logo.py

Writes brands/clinic-chimp/: logo.svg (colour), logo-reverse.svg (white),
mark.svg (white mark, used as the graphic device), icon.svg (the mark on a
teal square, for square formats).
"""
import os
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else os.path.join(ROOT, 'brands', 'clinic-chimp')
FONT = os.path.join(ROOT, 'node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-{}-normal.woff2')

# Wordmark treatments: each word's weight and tracking (in ems), the space
# between the words (ems), and whether the words stack on two lines.
WORDS = {
    'medium':   {'words': [('Clinic', 500, -0.03), ('Chimp', 500, -0.03)], 'space': 0.24},
    'tight':    {'words': [('Clinic', 600, -0.055), ('Chimp', 600, -0.055)], 'space': 0.2},
    'contrast': {'words': [('Clinic', 400, -0.045), ('Chimp', 600, -0.045)], 'space': 0.2},
    'stacked':  {'words': [('Clinic', 600, -0.045), ('Chimp', 600, -0.045)], 'stack': True},
}
WORD = sys.argv[sys.argv.index('--word') + 1] if '--word' in sys.argv else 'contrast'  # Konrad's pick, 2026-12-03
if WORD not in WORDS:
    sys.exit('--word must be one of ' + ', '.join(WORDS))

TEAL, INK_COL = '#176B69', '#182D2D'

# The mark, drawn on a 100 x 100 grid. Head and ears are the solid shape; the
# face window (two brow circles and a muzzle) is cut out of it; the eyes sit in
# the window in the solid colour.
SOLID = '<circle cx="50" cy="52" r="34"/><circle cx="17.5" cy="48.5" r="10"/><circle cx="82.5" cy="48.5" r="10"/>'
FACE = '<circle cx="40.5" cy="45" r="12.5"/><circle cx="59.5" cy="45" r="12.5"/><ellipse cx="50" cy="67" rx="22" ry="14.5"/>'
EYES = '<circle cx="40.5" cy="46.5" r="4.4"/><circle cx="59.5" cy="46.5" r="4.4"/>'
BOX = (5, 15.5, 90, 73)  # x, y, w, h of the mark's frame: its ink plus 2.5 clear on every side, so no edge is clipped


K = 0.5522847498  # cubic Bezier handle length for a quarter ellipse


def ellipse(pen, cx, cy, rx, ry):
    pen.moveTo((cx + rx, cy))
    pen.curveTo((cx + rx, cy + ry * K), (cx + rx * K, cy + ry), (cx, cy + ry))
    pen.curveTo((cx - rx * K, cy + ry), (cx - rx, cy + ry * K), (cx - rx, cy))
    pen.curveTo((cx - rx, cy - ry * K), (cx - rx * K, cy - ry), (cx, cy - ry))
    pen.curveTo((cx + rx * K, cy - ry), (cx + rx, cy - ry * K), (cx + rx, cy))
    pen.closePath()


def shapes(spec):
    """Parses the circle and ellipse elements above into (cx, cy, rx, ry)."""
    import re
    out = []
    for tag, attrs in re.findall(r'<(circle|ellipse)([^>]*)/>', spec):
        a = dict(re.findall(r'(\w+)="([^"]+)"', attrs))
        r = float(a.get('r', 0))
        out.append((float(a['cx']), float(a['cy']), float(a.get('rx', r)), float(a.get('ry', r))))
    return out


def mark_path():
    """The mark as ONE plain filled outline: (head and ears) minus the face
    window, plus the eyes. No mask, clip or background rectangle, because PDF
    viewers draw a hairline at the edge of a soft mask (Konrad saw it under the
    letterhead logo, 2026-12-04)."""
    import pathops

    def union(spec):
        p = pathops.Path()
        for e in shapes(spec):
            q = pathops.Path()
            ellipse(q.getPen(), *e)
            p = pathops.op(p, q, pathops.PathOp.UNION)
        return p
    face = pathops.op(union(SOLID), union(FACE), pathops.PathOp.DIFFERENCE)
    whole = pathops.op(face, union(EYES), pathops.PathOp.UNION)
    pen = SVGPathPen(None, ntos=lambda v: ('%.3f' % v).rstrip('0').rstrip('.'))
    whole.draw(pen)
    return pen.getCommands()


MARK_D = None


def mark(fill, uid, ox=0, oy=0, s=1):
    global MARK_D
    if MARK_D is None:
        MARK_D = mark_path()
    t = f'translate({ox} {oy}) scale({s}) translate({-BOX[0]} {-BOX[1]})'
    return f'<path fill="{fill}" fill-rule="nonzero" transform="{t}" d="{MARK_D}"/>'


FONTS = {}
INK = [0, 0]                 # top and bottom of the name's ink, from its first baseline


def font(weight):
    if weight not in FONTS:
        FONTS[weight] = TTFont(FONT.format(weight))
    return FONTS[weight]


def word_paths(text, weight, track, size, x0=0, y0=0):
    f = font(weight)
    gs, cmap, sc = f.getGlyphSet(), f.getBestCmap(), size / f['head'].unitsPerEm
    paths, x = [], x0
    for ch in text:
        g = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        gs[g].draw(TransformPen(pen, (sc, 0, 0, -sc, x, y0)))
        bp = BoundsPen(gs)
        gs[g].draw(TransformPen(bp, (sc, 0, 0, -sc, x, y0)))
        if bp.bounds:
            INK[0], INK[1] = min(INK[0], bp.bounds[1]), max(INK[1], bp.bounds[3])
        paths.append(pen.getCommands())
        x += f['hmtx'][g][0] * sc + size * track
    return ' '.join(paths), x - size * track - x0, f['OS/2'].sCapHeight * sc


def wordmark(size):
    """Path data, width, height of the ink box from the top of the capitals, and cap height."""
    spec = WORDS[WORD]
    if spec.get('stack'):
        lead = size * 0.98
        parts = [word_paths(t, wt, tr, size, 0, k * lead) for k, (t, wt, tr) in enumerate(spec['words'])]
        cap = parts[0][2]
        return ' '.join(p[0] for p in parts), max(p[1] for p in parts), cap + lead, cap
    d, x = [], 0
    for t, wt, tr in spec['words']:
        pd, pw, cap = word_paths(t, wt, tr, size, x)
        d.append(pd)
        x += pw + size * spec['space']
    return ' '.join(d), x - size * spec['space'], cap, cap


def write(name, svg):
    with open(os.path.join(OUT, name), 'w') as fh:
        fh.write(svg)


os.makedirs(OUT, exist_ok=True)

# Mark alone, white, square-ish canvas: the graphic device.
w, h = BOX[2], BOX[3]
write('mark.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{mark("#fff", "d")}</svg>')

# Square icon: the mark centred on a teal square with a soft corner.
S = 100
ims = 72 / w
write('icon.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}"><rect width="{S}" height="{S}" rx="22" fill="{TEAL}"/>'
                  f'{mark("#fff", "i", (S - w * ims) / 2, (S - h * ims) / 2, ims)}</svg>')

# Lockup: mark a little taller than the capitals (or the stacked pair), beside the name.
SIZE = 100
d, tw, th, cap = wordmark(SIZE)
mh = th * (1.55 if th == cap else 1.12) * 73 / 68   # the mark's ink, not its frame, sets its size
ms = mh / h
mw = w * ms
gap = SIZE * (0.3 if th == cap else 0.26)
top = (mh - th) / 2 + cap            # baseline of the first line, text centred on the mark
# The frame takes in the ascenders and descenders too, so nothing is cut off.
y0 = min(0, top + INK[0])
y1 = max(mh, top + INK[1])
W, H = mw + gap + tw, y1 - y0
for name, mfill, tfill in (('logo.svg', TEAL, INK_COL), ('logo-reverse.svg', '#fff', '#fff')):
    write(name, f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {y0:.1f} {W:.1f} {H:.1f}">'
                f'{mark(mfill, name[:4], 0, 0, ms)}'
                f'<path fill="{tfill}" transform="translate({mw + gap:.1f} {top:.1f})" d="{d}"/></svg>')
print('wrote', WORD, 'to', OUT)

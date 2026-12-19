#!/usr/bin/env python3
"""Adds punctuation to the AFTERSTREET graffiti font and writes the outlines the scene draws.

The supplied font has letters, digits and space only. Each mark here is drawn with a chisel nib like the letters' strokes, unioned on a
bitmap and traced back to clean contours. Writes the extended OTF and the runtime outline JSON. Needs fontTools and Pillow.

    python3 scripts/cinema2-assets/build-afterstreet-font.py
"""
import json
import math
from pathlib import Path

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'assets/fonts/afterstreet/BlackGraffiti-source.otf'
OUTPUT = ROOT / 'assets/fonts/afterstreet/AfterstreetGraffiti.otf'
RUNTIME = ROOT / 'src/components/vyzualz/cinema2/modules/afterstreet/AfterstreetGlyphs.generated.json'

# Canvas in font units: x from -PAD, y from -BELOW to ABOVE.
PAD, BELOW, ABOVE, WIDTH = 100, 300, 1000, 1200
NIB_ANGLE, NIB_LENGTH, NIB_WIDTH = math.radians(38), 150, 74
SLANT = 0.16  # The letters lean forward.
SIDE = 42     # Side bearing of a punctuation mark.


def hull(points):
    pts = sorted(set(points))
    if len(pts) < 3:
        return pts
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lower, upper = [], []
    for seq, out in ((pts, lower), (reversed(pts), upper)):
        for p in seq:
            while len(out) >= 2 and cross(out[-2], out[-1], p) <= 0:
                out.pop()
            out.append(p)
    return lower[:-1] + upper[:-1]


def nib(point, scale=1.0):
    x, y = point
    x += SLANT * y
    ux, uy = math.cos(NIB_ANGLE) * NIB_LENGTH / 2 * scale, math.sin(NIB_ANGLE) * NIB_LENGTH / 2 * scale
    vx, vy = -math.sin(NIB_ANGLE) * NIB_WIDTH / 2 * scale, math.cos(NIB_ANGLE) * NIB_WIDTH / 2 * scale
    return [(x + ux + vx, y + uy + vy), (x - ux + vx, y - uy + vy), (x - ux - vx, y - uy - vy), (x + ux - vx, y + uy - vy)]


def stroke(*points, scale=1.0):
    """The area a chisel nib sweeps along a path: one convex polygon per segment."""
    return [hull(nib(a, scale) + nib(b, scale)) for a, b in zip(points, points[1:])]


def arc(cx, cy, rx, ry, start, end, steps=18):
    return [(cx + rx * math.cos(math.radians(start + (end - start) * i / steps)), cy + ry * math.sin(math.radians(start + (end - start) * i / steps))) for i in range(steps + 1)]


def dot(x, y, size=1.0):
    """A slanted block, the mark a chisel leaves when it is pressed and flicked."""
    return stroke((x - 22 * size, y - 30 * size), (x + 22 * size, y + 30 * size), scale=1.12 * size)


def tail(x, y):
    """A comma: a dot with a downward flick."""
    return dot(x, y) + stroke((x + 10, y - 10), (x - 62, y - 150), scale=0.62)


GLYPHS = {
    '!': stroke((95, 700), (52, 240), scale=1.08) + dot(30, 55),
    '"': stroke((55, 720), (30, 520), scale=0.8) + stroke((215, 720), (190, 520), scale=0.8),
    '#': stroke((150, 640), (80, 60), scale=0.72) + stroke((340, 660), (270, 80), scale=0.72) + stroke((20, 450), (440, 490), scale=0.72) + stroke((0, 240), (420, 280), scale=0.72),
    '$': stroke(*[(340, 580), (250, 640), (110, 610), (70, 500), (120, 400), (290, 340), (350, 240), (300, 130), (160, 90), (40, 140)], scale=0.9) + stroke((225, 770), (175, -40), scale=0.62),
    '%': stroke((390, 680), (60, 40), scale=0.7) + stroke(*arc(110, 560, 72, 92, 0, 360), scale=0.55) + stroke(*arc(350, 160, 72, 92, 0, 360), scale=0.55),
    '&': stroke((420, 60), (300, 190), (190, 340), (120, 500), (150, 620), (250, 660), (330, 580), (290, 470), (130, 350), (50, 220), (80, 100), (200, 45), (320, 110), (430, 310), scale=0.86),
    "'": stroke((75, 725), (45, 520), scale=0.84),
    '(': stroke(*arc(290, 320, 230, 420, 115, 245), scale=0.88),
    ')': stroke(*arc(-30, 320, 230, 420, 65, -65), scale=0.88),
    '*': stroke((180, 720), (180, 360), scale=0.6) + stroke((30, 630), (330, 450), scale=0.6) + stroke((330, 630), (30, 450), scale=0.6),
    '+': stroke((190, 500), (190, 130), scale=0.86) + stroke((20, 310), (370, 320), scale=0.86),
    ',': tail(80, 60),
    '-': stroke((30, 300), (260, 325), scale=1.05),
    '.': dot(60, 55),
    '/': stroke((330, 740), (30, -30), scale=0.86),
    ':': dot(75, 430) + dot(40, 75),
    ';': dot(95, 430) + tail(60, 75),
    '<': stroke((320, 580), (40, 340), (290, 90), scale=0.86),
    '=': stroke((40, 410), (330, 435), scale=0.86) + stroke((20, 210), (310, 235), scale=0.86),
    '>': stroke((60, 580), (330, 340), (30, 90), scale=0.86),
    '?': stroke((40, 560), (110, 670), (250, 690), (340, 610), (335, 490), (240, 400), (160, 340), (135, 225)) + dot(105, 55),
    '@': stroke(*arc(300, 310, 265, 335, -25, 300, 40), scale=0.62) + stroke((410, 450), (370, 220), (420, 170), (520, 215), scale=0.6) + stroke(*arc(300, 310, 95, 125, 20, 340, 22), scale=0.6),
    '[': stroke((250, 750), (100, 740), (20, -40), (170, -30), scale=0.84),
    '\\': stroke((0, 740), (360, -30), scale=0.86),
    ']': stroke((80, 750), (230, 740), (150, -40), (0, -30), scale=0.84),
    '^': stroke((20, 500), (170, 720), (290, 510), scale=0.78),
    '_': stroke((0, -90), (420, -75), scale=0.9),
    '`': stroke((30, 730), (110, 590), scale=0.74),
    '{': stroke((260, 750), (170, 700), (160, 470), (40, 350), (130, 240), (90, 40), (180, -40), scale=0.74),
    '|': stroke((60, 760), (60, -60), scale=0.9),
    '}': stroke((80, 750), (170, 700), (140, 470), (240, 350), (110, 240), (90, 40), (0, -40), scale=0.74),
    '~': stroke((20, 270), (90, 350), (180, 340), (260, 270), (340, 265), (410, 340), scale=0.8),
}
NAMES = {
    '!': 'exclam', '"': 'quotedbl', '#': 'numbersign', '$': 'dollar', '%': 'percent', '&': 'ampersand', "'": 'quotesingle', '(': 'parenleft', ')': 'parenright',
    '*': 'asterisk', '+': 'plus', ',': 'comma', '-': 'hyphen', '.': 'period', '/': 'slash', ':': 'colon', ';': 'semicolon', '<': 'less', '=': 'equal', '>': 'greater',
    '?': 'question', '@': 'at', '[': 'bracketleft', '\\': 'backslash', ']': 'bracketright', '^': 'asciicircum', '_': 'underscore', '`': 'grave',
    '{': 'braceleft', '|': 'bar', '}': 'braceright', '~': 'asciitilde',
}
# Typographic characters that phones and editors substitute for the plain ones.
ALIASES = {'‘': "'", '’': "'", '“': '"', '”': '"', '–': '-', '—': '-'}


def simplify(points, tolerance):
    """Douglas-Peucker on a closed loop."""
    def line(run):
        if len(run) < 3:
            return run
        (ax, ay), (bx, by) = run[0], run[-1]
        length = math.hypot(bx - ax, by - ay) or 1
        best, index = 0, 0
        for i in range(1, len(run) - 1):
            d = abs((bx - ax) * (ay - run[i][1]) - (ax - run[i][0]) * (by - ay)) / length
            if d > best:
                best, index = d, i
        if best <= tolerance:
            return [run[0], run[-1]]
        return line(run[:index + 1])[:-1] + line(run[index:])
    far = max(range(len(points)), key=lambda i: math.dist(points[0], points[i]))
    return line(points[:far + 1])[:-1] + line(points[far:] + [points[0]])[:-1]


def trace(polygons):
    """Unions the polygons and returns closed contours: outers counter-clockwise, holes clockwise (y up)."""
    height = ABOVE + BELOW
    image = Image.new('1', (WIDTH, height), 0)
    draw = ImageDraw.Draw(image)
    for polygon in polygons:
        draw.polygon([(x + PAD, y + BELOW) for x, y in polygon], fill=1, outline=1)
    pixels = image.load()
    filled = lambda x, y: 0 <= x < WIDTH and 0 <= y < height and pixels[x, y]
    # Every boundary edge of a filled cell, directed so the filled side is on its left.
    edges = {}
    for y in range(height):
        for x in range(WIDTH):
            if not pixels[x, y]:
                continue
            for outside, a, b in (((x, y - 1), (x, y), (x + 1, y)), ((x + 1, y), (x + 1, y), (x + 1, y + 1)),
                                  ((x, y + 1), (x + 1, y + 1), (x, y + 1)), ((x - 1, y), (x, y + 1), (x, y))):
                if not filled(*outside):
                    edges.setdefault(a, []).append(b)
    contours = []
    while edges:
        start = next(iter(edges))
        loop, point = [], start
        while True:
            loop.append(point)
            nexts = edges[point]
            following = nexts.pop()
            if not nexts:
                del edges[point]
            point = following
            if point == start:
                break
        simple = simplify(loop, 2.2)
        if len(simple) >= 3:
            contours.append([(x - PAD, y - BELOW) for x, y in simple])
    return contours


def outline_commands(font, name, scale):
    """Glyph outline as the scene's move/line/curve list, in em units."""
    pen = DecomposingRecordingPen(font.getGlyphSet())
    font.getGlyphSet()[name].draw(pen)
    out = []
    point = lambda p: [round(p[0] * scale, 5), round(p[1] * scale, 5)]
    for op, args in pen.value:
        if op == 'moveTo':
            out.append(['m', *point(args[0])])
        elif op == 'lineTo':
            out.append(['l', *point(args[0])])
        elif op == 'curveTo':
            assert len(args) == 3, 'unexpected curve form'
            out.append(['c', *point(args[0]), *point(args[1]), *point(args[2])])
        elif op in ('closePath', 'endPath'):
            if out and out[-1][0] == 'm':
                out.pop()  # The source space is a lone point: an empty contour, which cannot be extruded.
            else:
                out.append(['z'])
    return out


def main():
    font = TTFont(SOURCE)
    top = font['CFF '].cff.topDictIndex[0]
    order = list(font.getGlyphOrder())
    added = {}
    for char, polygons in GLYPHS.items():
        contours = trace(polygons)
        xs = [x for contour in contours for x, _ in contour]
        shift = SIDE - min(xs)
        advance = int(round(max(xs) - min(xs) + SIDE * 2))
        pen = T2CharStringPen(advance, None)
        for contour in contours:
            pen.moveTo((round(contour[0][0] + shift), round(contour[0][1])))
            for x, y in contour[1:]:
                pen.lineTo((round(x + shift), round(y)))
            pen.closePath()
        name = NAMES[char]
        assert name not in order, f'the source font already has {name}'
        charstring = pen.getCharString(private=top.Private, globalSubrs=font['CFF '].cff.GlobalSubrs)
        top.CharStrings.charStrings[name] = len(top.CharStrings.charStringsIndex)
        top.CharStrings.charStringsIndex.append(charstring)
        top.charset.append(name)
        order.append(name)
        font['hmtx'].metrics[name] = (advance, SIDE)
        added[char] = name
    font.setGlyphOrder(order)
    font['maxp'].numGlyphs = len(order)
    for table in font['cmap'].tables:
        if table.isUnicode():
            table.cmap.update({ord(c): n for c, n in added.items()})
            table.cmap.update({ord(c): added[t] for c, t in ALIASES.items()})
    font.save(OUTPUT)

    built = TTFont(OUTPUT)
    cmap, scale = built.getBestCmap(), 1 / built['head'].unitsPerEm
    glyphs = {}
    for code in range(32, 127):
        name = cmap.get(code)
        if name:
            glyphs[chr(code)] = {'advance': round(built['hmtx'][name][0] * scale, 5), 'commands': outline_commands(built, name, scale)}
    missing = [chr(c) for c in range(32, 127) if chr(c) not in glyphs]
    assert not missing, f'no glyph for {missing}'
    RUNTIME.write_text(json.dumps({'glyphs': glyphs}, separators=(',', ':')) + '\n')
    print(f'{len(added)} punctuation glyphs added; {len(glyphs)} outlines; {OUTPUT.stat().st_size} B font, {RUNTIME.stat().st_size} B outlines')


if __name__ == '__main__':
    main()

"""Outlines of the two comic fonts POP! extrudes, as compact path commands with a cap height of 1.

    python3 -P scripts/cinema2-assets/build-pop-fonts.py

Needs fontTools. Lowercase is left out: POP! shouts in capitals.
"""
import json
from pathlib import Path

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
FONTS = {"bangers": "Bangers-Regular.ttf", "lucky": "LuckiestGuy-Regular.ttf"}
CHARACTERS = [chr(c) for c in range(32, 127) if not "a" <= chr(c) <= "z"]


class Commands(BasePen):
    def __init__(self, glyphs, scale):
        super().__init__(glyphs)
        self.scale, self.out = scale, []

    def add(self, op, *points):
        self.out.append([op] + [round(v * self.scale, 4) for p in points for v in p])

    def _moveTo(self, p):
        self.add("m", p)

    def _lineTo(self, p):
        self.add("l", p)

    def _qCurveToOne(self, a, b):
        self.add("q", a, b)

    def _curveToOne(self, a, b, c):
        self.add("c", a, b, c)

    def _closePath(self):
        self.out.append(["z"])


def build(name):
    font = TTFont(ROOT / "assets/fonts/pop" / name)
    glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
    cap = Commands(glyphs, 1)
    glyphs[cmap[ord("H")]].draw(cap)
    scale = 1 / max(c[i] for c in cap.out for i in range(2, len(c), 2))
    out = {}
    for character in CHARACTERS:
        if ord(character) not in cmap:
            continue
        glyph = glyphs[cmap[ord(character)]]
        pen = Commands(glyphs, scale)
        glyph.draw(pen)
        out[character] = {"advance": round(glyph.width * scale, 4), "commands": pen.out}
    return {"glyphs": out}


data = {key: build(name) for key, name in FONTS.items()}
target = ROOT / "src/components/vyzualz/cinema2/modules/pop/PopGlyphs.generated.json"
target.write_text(json.dumps(data, separators=(",", ":")))
for key, value in data.items():
    missing = [c for c in CHARACTERS if c not in value["glyphs"]]
    print(key, len(value["glyphs"]), "glyphs; missing:", "".join(missing) or "none")
print(target.stat().st_size, "bytes")

"""Enrich the approved Cinema particle SVG with native vector environment depth.

Run from the repository root. Keeps the approved orb/trails and production fade
intact; rebuilding replaces only the environment layer, without accumulating it.
"""
from pathlib import Path
import math
import xml.etree.ElementTree as E

NS = 'http://www.w3.org/2000/svg'
E.register_namespace('', NS)
path = Path('public/layout-lab/engine-backgrounds/minimal-dark-material-surfaces-cinema2.svg')
root = E.parse(path).getroot()
for child in list(root):
    if child.get('data-cinema-environment'):
        root.remove(child)
environment = E.Element(f'{{{NS}}}g', {'data-cinema-environment': 'particle-world-depth'})


def node(name, **attrs):
    result = E.SubElement(environment, f'{{{NS}}}{name}', {
        key.replace('_', '-'): str(value) for key, value in attrs.items()
    })
    return result


def line(points, opacity, width=.25, color='#658CC2', glow=False):
    result = node('path', d=' '.join(
        f'{"M" if i == 0 else "L"}{x:.2f},{y:.2f}' for i, (x, y) in enumerate(points)
    ), fill='none', stroke=color, stroke_width=width, opacity=f'{opacity:.3f}')
    if glow:
        result.set('filter', 'url(#bloom)')


# Incomplete stage architecture suggests a larger world beyond the card. The
# broken lintels and recessed columns sit behind the particles and central orb.
architecture = node('g', data_cinema_architecture='broken-stage-portals')
for outline in [
        'M147,54 V19 L164,5 H198 L211,12',
        'M151,54 V21 L166,9 H196 L207,15',
        'M266,18 V4 L285,-4 H325 V48',
        'M271,19 V8 L288,0 H320 V47',
        'M285,61 V24 L301,14 H335',
        'M290,62 V27 L304,19 H335']:
    E.SubElement(architecture, f'{{{NS}}}path', d=outline, fill='none',
                 stroke='#719BCB', **{'stroke-width': '.48', 'opacity': '.38'})
for face in [
        '147,19 151,21 151,54 147,57',
        '164,5 198,5 196,9 166,9',
        '266,4 271,8 271,19 266,18',
        '285,24 290,27 290,62 285,65',
        '301,14 335,14 335,19 304,19']:
    E.SubElement(architecture, f'{{{NS}}}polygon', points=face, fill='#3A587B',
                 **{'fill-opacity': '.25', 'stroke': '#658CC2',
                    'stroke-width': '.22', 'stroke-opacity': '.3'})
for y in [31, 39, 47]:
    line([(147, y), (151, y-1)], .4, .3)
for y in [32, 40, 48, 56]:
    line([(285, y), (290, y+3)], .3, .3)
# A receding ceiling segment connects the isolated structures without enclosing
# the illustration in a hard rectangular frame.
line([(174, 0), (192, 13), (219, 17)], .22, .32)
line([(183, 0), (198, 9), (220, 12)], .14, .25)

# Distant undulating particle sheets travel through the middle behind the orb.
# Vary depth, density and brightness instead of adding a flat colored backdrop.
for ribbon in range(8):
    points = []
    for i in range(45):
        x = 116 + i * 5.2
        y = 46 - (x - 160) * .115 + math.sin(i * .14 + ribbon * .29) * (9 + ribbon * .7) + ribbon * 3.1
        points.append((x, y))
        if (i + ribbon) % 2 == 0:
            node('circle', cx=f'{x:.2f}', cy=f'{y:.2f}', r=f'{.22 + (i % 4) * .06:.2f}',
                 fill='#93BAE8', opacity=f'{.12 + (i % 6) * .025:.3f}')
    line(points, .18 + ribbon * .018, .25)

# Sparse crystalline fragments provide recognizable solids in the distant field.
for x, y, size in [(153, 27, 4), (181, 18, 5.5), (205, 9, 3.8),
                   (282, 15, 5), (310, 32, 4), (333, 8, 6), (168, 55, 3),
                   (174, 42, 14), (203, 19, 11), (298, 25, 13), (325, 61, 16)]:
    node('path', d=f'M{x},{y-size} L{x+size*.6},{y} L{x},{y+size} L{x-size*.65},{y} Z',
         fill='#213852', fill_opacity='.65', stroke='#658CC2', stroke_width='.25', stroke_opacity='.48')
    line([(x, y-size), (x, y+size)], .28, .25)
    line([(x-size*.65, y), (x, y+size*.25), (x+size*.6, y)], .28, .25)
    node('path', d=f'M{x},{y-size} L{x+size*.6},{y} L{x},{y+size*.25} Z',
         fill='#658CC2', opacity='.3')
    node('path', d=f'M{x-size*.65},{y} L{x},{y+size*.25} L{x},{y+size} Z',
         fill='#3A5F8A', opacity='.5')
    if size > 10:
        line([(x, y-size), (x+size*.6, y), (x, y+size)], .6, .35, '#8DB6E8')

# Tilted slab fragments complement the crystalline solids with broader, broken
# architectural shapes. Different scales fill the perimeter without hiding trails.
fragments = node('g', data_cinema_fragments='suspended-stage-shards')
for x, y, size, angle in [(137, 30, 7, -23), (164, 4, 9, 19),
                          (222, 8, 8, -18), (252, -1, 5, 28),
                          (309, 5, 11, -16), (322, 47, 7, 24),
                          (151, 76, 10, -27), (180, 68, 4, 17)]:
    shard = E.SubElement(fragments, f'{{{NS}}}g',
                         transform=f'translate({x} {y}) rotate({angle}) scale({size})')
    for points, fill, opacity in [
            ('-.65,-.32 .32,-.5 .65,.18 -.3,.44', '#2C496A', '.64'),
            ('-.3,.44 .65,.18 .49,.42 -.39,.66', '#172B43', '.85'),
            ('-.65,-.32 -.3,.44 -.39,.66 -.76,-.12', '#47658A', '.55')]:
        E.SubElement(shard, f'{{{NS}}}polygon', points=points, fill=fill,
                     **{'fill-opacity': opacity, 'stroke': '#83ABDA',
                        'stroke-opacity': '.5', 'stroke-width': '.035'})
    E.SubElement(shard, f'{{{NS}}}path', d='M-.65,-.32 L.32,-.5 L.65,.18',
                 fill='none', stroke='#A0C4EC', opacity='.6', **{'stroke-width': '.045'})

# Broken spherical lattices flank the emitter, giving the particle field solid
# spatial landmarks rather than relying only on tiny background specks.
for cx, cy, radius in [(187, 53, 17), (309, 49, 23)]:
    for ring in range(4):
        tilt = .22 + ring * .20
        line([(cx + radius*math.cos(t/40*math.tau),
               cy + radius*math.sin(t/40*math.tau)*tilt)
              for t in range(4+ring, 35+ring)], .2+ring*.045, .3)
    for meridian in [-.55, 0, .55]:
        line([(cx + radius*math.sin(t/32*math.pi)*meridian,
               cy - radius*math.cos(t/32*math.pi)) for t in range(3, 29)], .26, .3)

# A perspective terrain mesh grounds the floating particle volume. Its irregular
# tessellated surface stays darker than the sphere and luminous orbital trails.
rows = []
for row in range(7):
    depth = row / 6
    span = 38 + depth * 112
    y = 57 + depth * depth * 34
    rows.append([(240 - span + col * span / 6,
                  y + math.sin(col * .9 + row * .7) * (1 + depth * 3)) for col in range(13)])
for row in range(6):
    for col in range(12):
        a, b = rows[row][col:col+2]
        c, d = rows[row+1][col:col+2]
        for triangle in [(a, b, c), (b, d, c)]:
            node('polygon', points=' '.join(f'{x:.2f},{y:.2f}' for x, y in triangle),
                 fill=['#152538', '#1B3049', '#203B56'][(row+col) % 3],
                 fill_opacity=f'{.27 + row*.025:.3f}', stroke='#658CC2',
                 stroke_width='.18', stroke_opacity='.15')

# Low terraced rings and radial seams form the stage under the hovering sphere.
for rx, ry, y in [(66, 14, 77), (60, 12, 75), (54, 10, 73)]:
    node('ellipse', cx=242, cy=y+1.5, rx=rx, ry=ry, fill='#0B1521', fill_opacity='.7',
         stroke='#658CC2', stroke_width='.25', stroke_opacity='.23')
    node('ellipse', cx=242, cy=y, rx=rx, ry=ry, fill='#172B40', fill_opacity='.22',
         stroke='#7DA9DE', stroke_width='.36', stroke_opacity='.4')
for angle in range(0, 360, 30):
    t = math.radians(angle)
    line([(242+54*math.cos(t), 73+10*math.sin(t)),
          (242+66*math.cos(t), 77+14*math.sin(t))], .22, .22)
for k in range(3):
    node('ellipse', cx=242, cy=72, rx=24+k*6, ry=4+k*1.2,
         fill='none', stroke='#84B4E8', stroke_width='.25', opacity=.22-k*.04)

# Suspended particle clusters wrap the perimeter at several apparent depths.
for i in range(145):
    x = 126 + ((i * 67) % 217)
    y = 5 + ((i * 29) % 73)
    # Keep the silhouette readable; most particles sit outside its central core.
    if ((x-237)/28)**2 + ((y-42)/24)**2 < 1:
        continue
    size = .2 + (i % 5) * .09
    dot = node('circle', cx=x, cy=y, r=f'{size:.2f}', fill='#91B9E8',
               opacity=f'{.14 + (i % 7)*.045:.3f}')
    if i % 19 == 0:
        dot.set('filter', 'url(#bloom)')
        line([(x-1.3, y), (x+1.3, y)], .38, .23, '#AFCFF2')

approved = next(child for child in root if child.get('data-production-composition'))
root.insert(list(root).index(approved), environment)
path.write_text(E.tostring(root, encoding='unicode') + '\n')
print('Built native particles, crystalline and slab fragments, broken architecture, terrain and stage depth.')

"""Arrange the production CANVAS motifs into a staggered amber tile grid.

Run from the repository root. Reuses the original vector motif geometry and
palette, and preserves the material background and shared label fade.
"""
from copy import deepcopy
from pathlib import Path
import xml.etree.ElementTree as E

NS = 'http://www.w3.org/2000/svg'
E.register_namespace('', NS)
path = Path('public/layout-lab/engine-backgrounds/minimal-dark-material-surfaces-canvas.svg')
root = E.parse(path).getroot()
foreground = next(child for child in root if child.tag == f'{{{NS}}}g'
                  and not child.get('data-engine-background')
                  and not child.get('data-engine-light'))
motifs = {item.get('data-media-illustration'): deepcopy(item)
          for item in foreground.iter() if item.get('data-media-illustration')}
assert set(motifs) == {'planet', 'butterfly', 'flower', 'record'}
grid = E.Element(f'{{{NS}}}g', {'data-canvas-layout': 'faceted-media-grid'})

# Unequal panel widths and staggered seams make a bespoke composition. Every
# panel is authored on a 100-square surface, then mapped to the same oblique
# plane, including its imagery, inset frame, chamfer and fine registration marks.
for index, (x, y, width, motif) in enumerate([
        (204, 8, 50, 'planet'), (258, 8, 66, 'butterfly'),
        (220, 35, 67, 'flower'), (291, 35, 57, 'record'),
        (208, 62, 54, None), (266, 62, 72, None)]):
    cell = E.SubElement(grid, f'{{{NS}}}g', {
        'data-canvas-grid-cell': str(index),
        'transform': f'matrix({width/100} 0 -.18 .23 {x} {y})',
    })
    # A dark beveled return and illuminated rim give each cut glass plate depth.
    E.SubElement(cell, f'{{{NS}}}path', d='M0,100 H94 L100,88 V95 L94,107 H0 Z',
                 fill='#75612b', **{'fill-opacity': '.6'})
    face = 'M0,0 H94 L100,12 V88 L94,100 H0 Z'
    E.SubElement(cell, f'{{{NS}}}path', d=face, fill='#D9B350',
                 **{'fill-opacity': ['.11', '.2', '.15', '.23', '.19', '.12'][index]})
    E.SubElement(cell, f'{{{NS}}}path', d=face, fill='url(#glass)',
                 stroke=['#af9040', '#ddbb62', '#D9B350', '#75612b'][index % 4],
                 **{'stroke-width': '.45', 'stroke-opacity': '.65', 'opacity': '.86',
                    'vector-effect': 'non-scaling-stroke'})
    E.SubElement(cell, f'{{{NS}}}path', d='M4,94 H92 L96,86 M4,6 H91 L96,16',
                 fill='none', stroke='#ddbb62', opacity='.5',
                 **{'stroke-width': '.22', 'vector-effect': 'non-scaling-stroke'})
    E.SubElement(cell, f'{{{NS}}}path', d='M7,26 V15 H18 M78,85 H89 V74',
                 fill='none', stroke='#dfc06e', opacity='.55',
                 **{'stroke-width': '.25', 'vector-effect': 'non-scaling-stroke'})
    if motif:
        artwork = motifs[motif]
        artwork.set('transform', 'translate(10 8) scale(.8)')
        cell.append(artwork)

light = next(child for child in root if child.get('data-engine-light'))
light.clear()
light.attrib.update({'data-engine-light': 'bloom', 'filter': 'url(#illustration-bloom)', 'opacity': '.55'})
glowing_grid = deepcopy(grid)
for item in glowing_grid.iter():
    # The light pass has no duplicated semantic artwork markers.
    for key in ['data-canvas-layout', 'data-canvas-grid-cell', 'data-media-illustration']:
        item.attrib.pop(key, None)
    if item.get('fill') and item.get('fill') != 'none':
        item.set('fill', 'none')
light.append(glowing_grid)
root.insert(list(root).index(foreground), grid)
root.remove(foreground)
path.write_text(E.tostring(root, encoding='unicode') + '\n')
print('Built faceted CANVAS grid with four original amber motifs mapped onto their panel surfaces.')

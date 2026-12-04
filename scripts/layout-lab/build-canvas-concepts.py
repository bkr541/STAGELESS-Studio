"""Author five original CANVAS comparison illustrations as dependency-free SVG.

Run from the repository root. Original vector geometry for Layout Lab only;
no external images, fonts, downloads, or production dropdown changes.
"""
from pathlib import Path
import math
import random
import xml.etree.ElementTree as E

NS = 'http://www.w3.org/2000/svg'
E.register_namespace('', NS)
OUT = Path('public/layout-lab/canvas-concepts')
OUT.mkdir(parents=True, exist_ok=True)
GOLD, LIGHT, DARK = '#d9b350', '#f2d894', '#16170f'


def add(parent, kind, **attrs):
    return E.SubElement(parent, f'{{{NS}}}{kind}', {k.replace('_', '-'): str(v) for k, v in attrs.items()})


def path(parent, d, stroke=GOLD, width=.4, opacity=1, fill='none', **attrs):
    return add(parent, 'path', d=d, stroke=stroke, stroke_width=width, opacity=opacity, fill=fill, **attrs)


class Scene:
    def __init__(self):
        self.root = E.Element(f'{{{NS}}}svg', width='660', height='168', viewBox='0 0 330 84')
        self.defs = E.SubElement(self.root, f'{{{NS}}}defs')
        defs = E.fromstring('''<defs xmlns="http://www.w3.org/2000/svg">
          <linearGradient id="fade"><stop stop-color="#090e11"/><stop offset=".28" stop-color="#090e11"/><stop offset=".44" stop-color="#090e11" stop-opacity=".88"/><stop offset=".6" stop-color="#090e11" stop-opacity=".25"/><stop offset="1" stop-color="#090e11" stop-opacity="0"/></linearGradient>
          <radialGradient id="halo"><stop stop-color="#b48b31" stop-opacity=".27"/><stop offset="1" stop-color="#b48b31" stop-opacity="0"/></radialGradient>
          <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f2d894" stop-opacity=".28"/><stop offset=".45" stop-color="#6f5826" stop-opacity=".2"/><stop offset="1" stop-color="#111611" stop-opacity=".9"/></linearGradient>
          <linearGradient id="ink" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="#fae8b4"/><stop offset=".35" stop-color="#d9b350"/><stop offset=".75" stop-color="#705724"/><stop offset="1" stop-color="#efcc77"/></linearGradient>
          <filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation=".8"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        </defs>''')
        self.defs.extend(list(defs))
        add(self.root, 'rect', width=330, height=84, fill='#090e11')
        add(self.root, 'ellipse', cx=259, cy=42, rx=116, ry=68, fill='url(#halo)')
        self.art = add(self.root, 'g')

    def save(self, name):
        add(self.root, 'rect', width=330, height=84, fill='url(#fade)')
        (OUT / f'{name}.svg').write_text(E.tostring(self.root, encoding='unicode') + '\n')


def landscape(parent):
    add(parent, 'rect', width=90, height=62, fill='#171e18')
    add(parent, 'circle', cx=62, cy=19, r=14, fill='url(#ink)', opacity='.8')
    path(parent, 'M0,52 L19,28 32,42 51,22 82,53 90,46 V62 H0Z', fill='#806b36', stroke='none')
    path(parent, 'M0,57 L24,43 38,52 59,36 90,54 V62 H0Z', fill='#b59a55', stroke='none', opacity=.65)
    path(parent, 'M0,59 Q24,48 47,55 T90,56', LIGHT, .5, .5)


# 1. Media composition: actual illustrative image planes, with believable depth.
s = Scene()
for x, y, angle, scale in [(169, 10, -10, .78), (205, 8, 5, .92), (249, 18, 15, .84)]:
    g = add(s.art, 'g', transform=f'translate({x} {y}) rotate({angle}) scale({scale})')
    add(g, 'rect', x=2, y=4, width=90, height=62, rx=2, fill='#020607', opacity='.85')
    landscape(g)
    add(g, 'rect', width=90, height=62, rx=2, fill='url(#glass)', stroke=GOLD, stroke_width='.6')
    path(g, 'M4,12 V4 H16 M74,58 H86 V46', LIGHT, .65, .8)
    if x == 249:
        add(g, 'circle', cx=45, cy=31, r=11, fill='#111711', opacity='.7')
        path(g, 'M42,25 L51,31 42,37 Z', LIGHT, .6, .9, fill=LIGHT)
for i in range(8):
    x = 171+i*18
    path(s.art, f'M{x},77 v{-3-(i%3)*2}', GOLD, .5, .4)
s.save('layered-media')

# 2. A coherent source picture tessellates into individually displaced crops.
s = Scene()
image = add(s.defs, 'g', id='source-image')
landscape(image)
for row in range(4):
    for col in range(6):
        x, y = col*15, row*15.5
        for half in range(2):
            points = [(x,y),(x+15,y),(x,y+15.5)] if half == 0 else [(x+15,y),(x+15,y+15.5),(x,y+15.5)]
            ident = f'crop-{row}-{col}-{half}'
            clip = add(s.defs, 'clipPath', id=ident)
            add(clip, 'polygon', points=' '.join(f'{a},{b}' for a,b in points))
            travel = (col/5)**2
            dx = travel*(10+row*4) + half*travel*3
            dy = travel*(row-1.4)*9
            angle = travel*(row-1.5)*9
            g = add(s.art, 'g', transform=f'translate({185+dx} {9+dy}) rotate({angle} {x+8} {y+8}) scale(1.08)')
            add(g, 'use', href='#source-image', clip_path=f'url(#{ident})')
            add(g, 'polygon', points=' '.join(f'{a},{b}' for a,b in points), fill='none', stroke=LIGHT, stroke_width='.28', opacity='.7')
for i in range(9):
    x, y = 297+i*3.8, 12+(i*17)%65
    path(s.art, f'M{x},{y} l5,2 -3,5 Z', LIGHT, .4, .55, fill='#735d2e')
s.save('fracture-field')

# 3. Particle Aura: a botanical silhouette resolves from a diffused point field.
s = Scene()
rng = random.Random(312)
for i in range(1150):
    t = rng.random()*math.tau
    radius = (15+12*math.cos(t*5)) * math.sqrt(rng.random())
    x, y = 245+radius*math.cos(t)*1.5, 34+radius*math.sin(t)
    drift = max(0, (x-246)/32)**2
    x += rng.random()*drift*24
    y += (rng.random()-.5)*drift*22
    add(s.art, 'circle', cx=f'{x:.2f}', cy=f'{y:.2f}', r=f'{rng.uniform(.16,.55):.2f}', fill=LIGHT if i%7 == 0 else GOLD, opacity=f'{rng.uniform(.25,.9):.2f}')
for i in range(150):
    t = i/149
    x, y = 245+8*math.sin(t*3), 38+t*43
    add(s.art, 'circle', cx=f'{x:.2f}', cy=f'{y:.2f}', r='.35', fill=GOLD, opacity='.8')
for sign in [-1, 1]:
    for i in range(100):
        t=rng.random(); spread=math.sin(t*math.pi)
        x=250+sign*t*22; y=63-t*8+rng.uniform(-3,3)*spread
        add(s.art, 'circle', cx=f'{x:.2f}', cy=f'{y:.2f}', r='.35', fill=LIGHT, opacity='.6')
for i in range(110):
    x,y=rng.uniform(167,330),rng.uniform(5,79)
    add(s.art, 'circle', cx=f'{x:.2f}', cy=f'{y:.2f}', r='.22', fill=GOLD, opacity='.23')
s.save('particle-imprint')

# 4. MUTAGEN: continuously warped image contours leave nested feedback traces.
s = Scene()
for band in range(46):
    radius=8+band*.73
    pts=[]
    for i in range(151):
        t=i/150*math.tau
        wobble=math.sin(t*3+band*.095)*5+math.cos(t*5-band*.06)*2
        x=253+(radius+wobble)*1.65*math.cos(t)+9*math.sin(t*2+band*.04)
        y=42+(radius+wobble)*.86*math.sin(t)
        pts.append((x,y))
    d=' '.join(f'{"M" if i==0 else "L"}{x:.2f},{y:.2f}' for i,(x,y) in enumerate(pts))+' Z'
    path(s.art,d,LIGHT if band%8==0 else GOLD,.55 if band%8==0 else .24,.28+(band%7)*.08)
for i in range(8):
    path(s.art, f'M{172-i*4},72 C205,{79-i*3} 209,{16+i*3} 238,16', GOLD,.3,.15+i*.025)
s.save('liquid-motion')

# 5. CUTBANK: offset editorial image crops, custom vector type and print texture.
s = Scene()
g=add(s.art,'g',transform='translate(169 15) rotate(-9 50 30)')
landscape(g)
add(g,'rect',width=90,height=62,fill='url(#glass)',stroke=GOLD,stroke_width='.3')
for i in range(7):
    y=10+i*8
    add(s.art,'rect',x=241+(i%2)*9,y=y,width=95,height=4,fill=GOLD,opacity=str(.12+i*.035))
letter=add(s.art,'g',transform='translate(218 5) rotate(10 33 36)')
path(letter,'M0,72 24,0 H41 L67,72 H49 L44,56 H20 L15,72 Z M25,41 H39 L32,18 Z',stroke='#f2d894',width=.35,fill='url(#ink)',fill_rule='evenodd')
path(letter,'M-2,29 H73 M-5,33 H70',stroke='#0c1110',width=1.7,opacity=.9)
for row in range(11):
    for col in range(14):
        x,y=275+col*4.1,39+row*4.1
        add(s.art,'circle',cx=f'{x:.2f}',cy=f'{y:.2f}',r=f'{.2+(row+col)%4*.14:.2f}',fill=LIGHT,opacity='.5')
path(s.art,'M178,76 H224 L230,71 H253 M287,9 H312 L321,18',LIGHT,.55,.65)
s.save('kinetic-collage')
print('Built five original CANVAS concept SVGs.')

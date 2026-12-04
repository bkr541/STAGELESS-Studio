"""Five native SVG dome studies, inspired by STAGELESS-Cinema-Sphere-3.svg.

Combines the supplied standing-viewer composition with the existing Cinema
concepts' Titanium Blue, shaded facets, sculptural forms and stage lighting.
Standard library only. Run from the repository root; source SVG stays untouched.
"""
from pathlib import Path
import math
import random
import xml.etree.ElementTree as E

NS = 'http://www.w3.org/2000/svg'
E.register_namespace('', NS)
OUT = Path('public/layout-lab/cinema-domes')


def node(parent, tag, **attrs):
    return E.SubElement(parent, f'{{{NS}}}{tag}', {k.replace('_', '-'): str(v) for k, v in attrs.items()})


class Dome:
    def __init__(self, name, seed):
        self.name = name
        self.r = E.Element(f'{{{NS}}}svg', width='660', height='168', viewBox='0 0 660 168')
        node(self.r, 'title').text = name.replace('-', ' ').title()
        defs = E.fromstring('''<defs xmlns="http://www.w3.org/2000/svg">
          <radialGradient id="sky" cx="72%" cy="46%" r="58%"><stop stop-color="#243d59"/><stop offset=".54" stop-color="#101d2c"/><stop offset="1" stop-color="#090e11"/></radialGradient>
          <linearGradient id="metal" x2=".8" y2="1"><stop stop-color="#a5bfd8"/><stop offset=".27" stop-color="#597897"/><stop offset=".65" stop-color="#263b54"/><stop offset="1" stop-color="#0c1929"/></linearGradient>
          <radialGradient id="planet" cx="28%" cy="23%"><stop stop-color="#a8c9e5"/><stop offset=".35" stop-color="#567fa7"/><stop offset=".78" stop-color="#1d3653"/><stop offset="1" stop-color="#0a1524"/></radialGradient>
          <linearGradient id="floor" x2="0" y2="1"><stop stop-color="#23384d"/><stop offset="1" stop-color="#090f17"/></linearGradient>
          <linearGradient id="shaft" x2="0" y2="1"><stop stop-color="#aaccea" stop-opacity=".01"/><stop offset="1" stop-color="#658cc2" stop-opacity=".22"/></linearGradient>
          <linearGradient id="fade"><stop stop-color="#090e11"/><stop offset=".25" stop-color="#090e11"/><stop offset=".40" stop-color="#090e11" stop-opacity=".94"/><stop offset=".52" stop-color="#090e11" stop-opacity=".42"/><stop offset=".68" stop-color="#090e11" stop-opacity="0"/></linearGradient>
          <filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="1.4"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          <clipPath id="dome"><path d="M190 42 Q465 -69 740 42 L740 122 Q465 174 190 122Z"/></clipPath>
        </defs>''')
        self.r.append(defs)
        node(self.r, 'rect', width=660, height=168, fill='#090e11')
        self.g = node(self.r, 'g', clip_path='url(#dome)', data_world_surface='continuous-dome')
        node(self.g, 'rect', width=740, height=168, fill='url(#sky)')
        rng = random.Random(seed)
        for _ in range(70):
            node(self.g, 'circle', cx=f'{rng.uniform(220,720):.2f}', cy=f'{rng.uniform(0,102):.2f}', r=rng.choice([.3,.45,.6]), fill='#adc9e3', opacity='.25')
        # Curved latitude and longitude lines make a surrounding dome, not a flat backdrop.
        for y in [-27, -8, 13, 37, 68, 106]:
            self.path(f'M190 {y+42} Q465 {y-66} 740 {y+42}', '#658cc2', .55, .22)
        for x in [205, 280, 355, 465, 575, 650, 725]:
            self.path(f'M465 -48 Q{x} 16 {x} 124', '#658cc2', .45, .24)
        self.path('M190 113 Q465 67 740 113', '#8cacd1', 7, .055)
        self.path('M190 113 Q465 67 740 113', '#9dc0de', .7, .35)

    def path(self, d, color='#8cadd0', width=.6, opacity=1, fill='none', parent=None, **attrs):
        return node(parent if parent is not None else self.g, 'path', d=d, fill=fill, stroke=color, stroke_width=width, opacity=opacity, stroke_linejoin='round', **attrs)

    def polygon(self, pts, fill, opacity=1):
        return node(self.g, 'polygon', points=' '.join(f'{x:.2f},{y:.2f}' for x,y in pts), fill=fill, opacity=opacity)

    def mountain(self, x, y, size=1):
        p=lambda points:[(x+a*size,y+b*size) for a,b in points]
        self.polygon(p([(-30,9),(-15,-13),(-7,-5),(8,-40),(29,9)]),'#3c5674')
        self.polygon(p([(8,-40),(6,-11),(29,9),(18,-15)]),'#192d44')
        self.polygon(p([(-15,-13),(-18,4),(6,-11),(8,-40),(-7,-5)]),'#64819d')
        self.polygon(p([(8,-40),(5,-23),(12,-22)]),'#acc4d9')
        self.path(f'M{x-30*size} {y+9*size} L{x+6*size} {y-11*size} {x+29*size} {y+9*size}', '#91afd0', .5, .45)

    def box(self, x, y, w, h, d=7):
        self.polygon([(x,y),(x+w,y-3),(x+w,y-h-3),(x,y-h)],'#3d536e')
        self.polygon([(x+w,y-3),(x+w+d,y-d-3),(x+w+d,y-h-d-3),(x+w,y-h-3)],'#14273d')
        self.polygon([(x,y-h),(x+d,y-h-d),(x+w+d,y-h-d-3),(x+w,y-h-3)],'#8ba2b9')
        self.path(f'M{x} {y-h} V{y}', '#9cb9d5', .55, .5)

    def city(self, x, y, count=8, scale=1):
        for i in range(count):
            self.box(x+i*11*scale,y+math.sin(i*.9)*3,5*scale,(14+(i*17%31))*scale,4*scale)

    def planet(self, x, y, r):
        node(self.g, 'ellipse', cx=x, cy=y, rx=r*1.7, ry=r*.36, fill='none', stroke='#648caf', stroke_width='.9', transform=f'rotate(-18 {x} {y})', opacity='.5')
        node(self.g, 'circle', cx=x, cy=y, r=r, fill='url(#planet)', stroke='#a8c8e3', stroke_width='.45')
        self.path(f'M{x-r*1.6} {y+r*.49} Q{x+r*.3} {y+r*.8} {x+r*1.6} {y-r*.52}', '#a0bdd6', .8, .7)

    def island(self, x, y, w=52):
        self.polygon([(x-w/2,y),(x-5,y-6),(x+w/2,y-2),(x+7,y+21),(x-7,y+14)],'#253d54')
        self.polygon([(x-w/2,y),(x-5,y-6),(x+w/2,y-2),(x+3,y+5)],'#71899c')
        self.polygon([(x+3,y+5),(x+w/2,y-2),(x+7,y+21)],'#11273d')
        self.path(f'M{x+8} {y+1} q-2 15 -4 31', '#b6d9ed', 2, .5, filter='url(#glow)')

    def tree(self, x, y, h):
        self.path(f'M{x} {y} v{-h}', '#7f9db1', .7, .8)
        for k in range(3):
            yy=y-h+k*h*.23
            self.polygon([(x,yy),(x-h*.25,yy+h*.4),(x+h*.27,yy+h*.4)],['#506e86','#304f68','#264056'][k])

    def shards(self, x, y, count=7):
        for i in range(count):
            xx=x+math.sin(i*2.4)*27; yy=y+math.cos(i*2.1)*17; r=2+i%3
            self.polygon([(xx,yy-r*2),(xx-r,yy+r),(xx+r,yy+r)],'#6385a7')
            self.polygon([(xx,yy-r*2),(xx+1,yy),(xx+r,yy+r)],'#203951')

    def portal(self, x, y, rx, ry, sides=72):
        for i in range(sides):
            a=i/sides*math.tau; b=(i+1)/sides*math.tau
            pts=[(x+rx*math.cos(a),y+ry*math.sin(a)),(x+rx*math.cos(b),y+ry*math.sin(b)),(x+(rx-4)*math.cos(b),y+(ry-4)*math.sin(b)),(x+(rx-4)*math.cos(a),y+(ry-4)*math.sin(a))]
            self.polygon(pts,['#adc5db','#4d6c90','#21374e','#7595b4'][int(i/sides*8)%4])
        node(self.g,'ellipse',cx=x,cy=y,rx=rx-1,ry=ry-1,fill='none',stroke='#b3d5f1',stroke_width='.6',opacity='.6')

    def finish(self):
        # Solid curved floor and modeled concentric steps support the standing viewpoint.
        self.path('M190 124 Q465 84 740 124 L740 180 H190Z', '#344c67', .3, 1, 'url(#floor)')
        for rx,ry,y in [(174,25,143),(126,18,140),(76,10,137),(36,5,135)]:
            node(self.g,'ellipse',cx=478,cy=y+2,rx=rx,ry=ry,fill='#09121e',stroke='#20354c',stroke_width='3')
            node(self.g,'ellipse',cx=478,cy=y,rx=rx,ry=ry,fill='none',stroke='#7d9fbe',stroke_width='.6',opacity='.7')
        for x in [280,355,600,675]:
            self.path(f'M478 103 Q{x-20} 126 {x} 177', '#658cc2', .65, .4)
        # A small human silhouette retains the source reference's scale and viewpoint.
        node(self.g,'ellipse',cx=478,cy=139,rx=8,ry=1.7,fill='#91b9dd',opacity='.2')
        node(self.g,'circle',cx=478,cy=120,r=2.4,fill='#09131e',stroke='#a4c7df',stroke_width='.55')
        self.path('M474 124 Q478 122 482 124 L484 131 482 132 480 127 481 140 478.7 140 478 132 476.7 140 474.5 140 475 127 473 132 471.5 131Z', '#97bad5', .55, 1, '#09131e')
        node(self.r,'rect',width=660,height=168,fill='url(#fade)')
        OUT.mkdir(parents=True,exist_ok=True)
        (OUT/f'{self.name}.svg').write_text(E.tostring(self.r,encoding='unicode')+'\n')


def build():
    s=Dome('atlas-chamber',1)
    s.planet(373,27,18);s.city(540,104,10,.95)
    for x,y,r in [(337,101,.8),(389,105,1),(610,105,.75)]:s.mountain(x,y,r)
    for rx,ry in [(39,48),(29,37),(20,26),(12,16)]:s.portal(480,65,rx,ry)
    s.path('M480 22 L451 112 507 112Z', '#8baecf', 0, .12, 'url(#shaft)')
    s.shards(421,55,5);s.finish()

    s=Dome('orbital-gardens',2)
    s.planet(581,43,41);s.planet(356,27,16)
    environment=s.g
    # Enlarge each landscape in place, including its trees, rock depth and falls.
    # Restore the dome group before finish() so the stage and viewer stay exact.
    for x,y,w in [(390,69,66),(478,88,58),(627,98,74)]:
        s.g=node(environment,'g',transform=f'translate({x} {y}) scale(1.55)')
        s.island(0,0,w)
        for k in range(3):s.tree(-15+k*11,-2,9+k*3)
    s.g=environment
    s.mountain(543,115,.95)
    s.g=node(environment,'g',transform='translate(460 95) scale(1.25) translate(-460 -95)')
    s.path('M340 119 Q442 54 567 111', '#0d1d2e', 9)
    s.path('M340 115 Q442 50 567 107', '#7f9fbe', 2, .8)
    s.path('M340 111 Q442 46 567 103', '#b1cce3', .5, .6)
    s.g=environment
    s.finish()

    s=Dome('folded-metropolis',3)
    s.mountain(365,110,1.1);s.city(548,112,10,1.15);s.city(391,104,4,.65)
    s.path('M500 -8 L557 113 451 113Z', '#658cc2', 0, .55, 'url(#shaft)')
    # Depth-sorted interlocking metal ribbons echo the original modeled sculpture.
    pieces=[]
    for ring in range(2):
        for i in range(80):
            a=i/80*math.tau;b=(i+1)/80*math.tau
            def point(t,edge):
                return (491+math.cos(t)*(27+edge*3),64+math.sin(t)*(10+edge*2)+math.cos(t)*(10 if ring else -10))
            pts=[point(a,-1),point(b,-1),point(b,1),point(a,1)]
            pieces.append((math.sin(a+ring*2),pts,['#adc2d6','#6e89a4','#29415a','#4b6887'][(i//10+ring)%4]))
    for _,pts,color in sorted(pieces):s.polygon(pts,color)
    s.shards(536,50,9);s.planet(412,20,10);s.finish()

    s=Dome('prismatic-frontier',4)
    s.planet(605,24,15)
    for x,y,r in [(360,108,1.2),(400,110,.75),(568,110,1.05),(635,115,1.4)]:s.mountain(x,y,r)
    s.city(414,106,4,.45)
    s.portal(493,65,36,46,6)
    s.path('M480 31 L506 31 518 91 468 91Z', '#8aafd7', 0, .2, 'url(#shaft)')
    for k in range(5):
        s.path(f'M{479+k*6} 37 L{474+k*8} 95', '#aacfed', .45, .55)
    s.shards(434,47,9);s.shards(556,45,7);s.finish()

    s=Dome('infinite-terraces',5)
    s.planet(545,22,15);s.mountain(603,102,.7)
    for x,h in [(343,24),(360,38),(379,30)]:s.box(x,110,15,h,9)
    for x,h in [(566,23),(581,30),(596,20)]:s.tree(x,105,h)
    s.city(645,110,5,.8)
    for k in range(5):
        rx=65-k*11;ry=65-k*10;y=74
        s.path(f'M{490-rx} 116 V{y} A{rx} {ry} 0 0 1 {490+rx} {y} V116', '#111f30', 5)
        s.path(f'M{490-rx-2} 116 V{y} A{rx+2} {ry+2} 0 0 1 {492+rx} {y} V116', '#809cb8', 1.4, .85)
    s.path('M490 44 L460 117 518 117Z', '#abc8e3', 0, .35, 'url(#shaft)')
    s.shards(407,41,4);s.finish()


if __name__ == '__main__':
    build()

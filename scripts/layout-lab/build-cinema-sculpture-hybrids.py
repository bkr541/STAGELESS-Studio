"""Five original Cinema sculpture/production hybrids for Layout Lab comparison.

Reuses the production SVG as a preserved background/foreground reference and
builds five distinct surface families using shaded facets and articulated ribs.
No trefoil geometry or source sculpture is copied.
Only the five hybrid files are written; source illustrations remain untouched.
"""
from copy import deepcopy
from pathlib import Path
import math
import xml.etree.ElementTree as E

NS = 'http://www.w3.org/2000/svg'
E.register_namespace('', NS)
SOURCE = Path('public/layout-lab/engine-backgrounds/minimal-dark-material-surfaces-cinema2.svg')
OUT = Path('public/layout-lab/cinema-sculpture-hybrids')
OUT.mkdir(parents=True, exist_ok=True)


def add(a, b): return tuple(x+y for x, y in zip(a, b))
def sub(a, b): return tuple(x-y for x, y in zip(a, b))
def mul(a, k): return tuple(x*k for x in a)
def dot(a, b): return sum(x*y for x, y in zip(a, b))
def cross(a, b): return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])
def norm(a): return mul(a, 1/max(1e-8, math.sqrt(dot(a, a))))

eye = (5, 3.2, 8)
fwd = norm(mul(eye, -1))
right = norm(cross(fwd, (0, 1, 0)))
up = cross(right, fwd)
light = norm((-1, 2, 2))


def project(p):
    delta = sub(p, eye)
    depth = dot(delta, fwd)
    return (237+dot(delta, right)*225/depth, 42-dot(delta, up)*225/depth, depth)


def shade(normal, accent=False):
    n = norm(normal)
    if dot(n, fwd) > 0: n = mul(n, -1)
    intensity = .16+.66*max(0, dot(n, light))+(1-abs(dot(n, fwd)))**3*.16
    if accent: intensity += .1
    return '#'+''.join(f'{round(a+(b-a)*min(.96,intensity)):02x}'
                       for a,b in zip((10,20,34), (175,208,240)))


def element(kind, **attrs):
    return E.Element(f'{{{NS}}}{kind}', {k.replace('_','-'):str(v) for k,v in attrs.items()})


class Sculpture:
    def __init__(self): self.items = []

    def face(self, points, accent=False):
        projected = [project(p) for p in points]
        normal = cross(sub(points[1],points[0]),sub(points[2],points[0]))
        face = element('polygon', points=' '.join(f'{x:.2f},{y:.2f}' for x,y,_ in projected),
                       fill=shade(normal,accent), stroke='#90b7e4', stroke_width='.12', stroke_opacity='.12')
        self.items.append((sum(p[2] for p in projected)/len(projected), face))

    def rib(self, points, highlight=False):
        projected = [project(p) for p in points]
        rib = element('path', d=' '.join(f'{"M" if i==0 else "L"}{x:.2f},{y:.2f}' for i,(x,y,_) in enumerate(projected)),
                      fill='none', stroke='#a8ccec' if highlight else '#658cc2', stroke_width='.32' if highlight else '.22', opacity='.7' if highlight else '.4')
        self.items.append((sum(p[2] for p in projected)/len(projected)-.01,rib))

    def surface(self, vertex, steps=48, across=6, split=False):
        for i in range(steps):
            if split and i % 9 == 8: continue
            t, tn = i/steps, (i+1)/steps
            for j in range(across):
                v, vn = j/across, (j+1)/across
                self.face([vertex(t,v),vertex(tn,v),vertex(tn,vn),vertex(t,vn)],j%3==0)
            if i%4==0:
                self.rib([vertex(t,j/12) for j in range(13)],i%8==0)
            if i%6==0:
                # Solid surfaces shed luminous particles into Cinema's field.
                x,y,z=project(vertex(t,1))
                self.items.append((z,element('circle',cx=f'{x:.2f}',cy=f'{y:.2f}',r='.45',fill='#9ac9f2',opacity='.7')))

    def group(self):
        g=element('g',data_cinema_hybrid='articulated-sculpture')
        for _,node in sorted(self.items,key=lambda item:item[0],reverse=True): g.append(node)
        return g


for name in ['core-weave','twin-satellites','rising-helix','fractured-halo','ribbon-bridge']:
    root=deepcopy(E.parse(SOURCE).getroot())
    sculpture=Sculpture()
    # Camera-oriented coordinates make each new silhouette intentional at 330px.
    def pos(x,y,z): return add(add(mul(right,x),mul(up,y)),mul(fwd,z))
    if name=='core-weave':
        # Three thin, folded orbital bands weave around the core: no knot tube.
        for phase in [0, math.tau/3, math.tau*2/3]:
            def band(t,v,phase=phase):
                a=t*math.tau
                radius=1.32+.19*math.sin(a*3+phase)+(v-.5)*.42
                return pos(radius*math.cos(a),radius*math.sin(a)*.82,
                           .65*math.sin(a*2+phase)+(v-.5)*.3*math.cos(a*3))
            sculpture.surface(band,steps=64,across=5)
    elif name=='twin-satellites':
        # Paired sculptural fans: curved, folded blades emerge from two hubs.
        for side in [-1,1]:
            for blade in range(8):
                angle=-1.15+blade*.32
                def fan(t,v,angle=angle,side=side):
                    radius=.18+t*1.13
                    a=angle+(v-.5)*(.08+t*.20)+t*.25
                    return pos(side*(1.35+radius*math.sin(a)),
                               -.65+radius*math.cos(a),
                               -.25+.5*math.sin(t*math.pi)+(v-.5)*.35)
                sculpture.surface(fan,steps=12,across=4)
    elif name=='rising-helix':
        # Two ascending open helices with wide metal fins and transverse ribs.
        for phase in [0,math.pi]:
            def helix(t,v,phase=phase):
                a=t*math.tau*1.15+phase
                radius=1.04+(v-.5)*.52
                return pos(radius*math.cos(a),-1.35+t*2.7,
                           radius*math.sin(a)*.7)
            sculpture.surface(helix,steps=64,across=6)
    elif name=='fractured-halo':
        # Detached spherical-shell petals peel away from the particle core.
        for petal in range(10):
            angle=petal/10*math.tau
            def shell(t,v,angle=angle,petal=petal):
                radius=.86+t*(.82+(petal%3)*.10)
                a=angle+(v-.5)*(.14+t*.35)+.28*math.sin(t*math.pi)
                return pos(radius*math.cos(a),radius*math.sin(a)*.86,
                           -.15+.55*math.cos(t*math.pi)+(v-.5)*.25)
            sculpture.surface(shell,steps=16,across=6)
    else:
        # An open tidal sheet folds from solid bands into separated edge plates.
        def ribbon(t,v):
            x=-2.9+t*5.8
            width=.26+.22*math.sin(t*math.pi)
            y=.76*math.sin(x*1.5)+(v-.5)*width*2
            z=.65*math.cos(x*1.3)+(v-.5)*.8*math.sin(x*1.2)
            if t>.7:
                y+=(int(t*52)%4)*.055
                z+=(int(t*52)%3)*.07
            return pos(x,y,z)
        sculpture.surface(ribbon,steps=64,across=8,split=True)
    foreground=next(child for child in root if child.get('data-production-composition'))
    root.insert(list(root).index(foreground),sculpture.group())
    root.set('data-cinema-hybrid-concept',name)
    (OUT/f'{name}.svg').write_text(E.tostring(root,encoding='unicode')+'\n')
print('Built five original Cinema sculpture/production hybrid SVGs.')

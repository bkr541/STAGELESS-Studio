"""Five deterministic SVG-only views from inside an immersive spherical theatre.

Original vector scenery: curved display architecture, dimensional landscapes,
world transitions, and branching adventure paths. No embedded raster images.
"""
from pathlib import Path
import math
import random
import xml.etree.ElementTree as E

NS='http://www.w3.org/2000/svg'
E.register_namespace('',NS)
OUT=Path('public/layout-lab/cinema-portals');OUT.mkdir(parents=True,exist_ok=True)
BLUE='#658cc2';LIGHT='#b2d4ef'


def node(parent,kind,**attrs):
    return E.SubElement(parent,f'{{{NS}}}{kind}',{k.replace('_','-'):str(v) for k,v in attrs.items()})


def line(parent,d,color=BLUE,width=.35,opacity=.6,fill='none',**attrs):
    return node(parent,'path',d=d,stroke=color,stroke_width=width,opacity=opacity,fill=fill,**attrs)


class World:
    def __init__(self,seed):
        self.r=E.Element(f'{{{NS}}}svg',width='660',height='168',viewBox='0 0 330 84')
        self.defs=node(self.r,'defs')
        definitions=E.fromstring('''<defs xmlns="http://www.w3.org/2000/svg">
          <linearGradient id="sky"><stop stop-color="#111f2f"/><stop offset=".34" stop-color="#193b4b"/><stop offset=".66" stop-color="#38506d"/><stop offset="1" stop-color="#111e37"/></linearGradient>
          <linearGradient id="horizon" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#99bad7" stop-opacity="0"/><stop offset=".6" stop-color="#a2cbdf" stop-opacity=".23"/><stop offset="1" stop-color="#89afcf" stop-opacity="0"/></linearGradient>
          <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#203750"/><stop offset=".5" stop-color="#0e1e2d"/><stop offset="1" stop-color="#060c13"/></linearGradient>
          <linearGradient id="fade"><stop stop-color="#090e11"/><stop offset=".28" stop-color="#090e11"/><stop offset=".42" stop-color="#090e11" stop-opacity=".94"/><stop offset=".55" stop-color="#090e11" stop-opacity=".46"/><stop offset=".72" stop-color="#090e11" stop-opacity="0"/></linearGradient>
          <radialGradient id="planet" cx="28%" cy="24%"><stop stop-color="#b9d5e9"/><stop offset=".43" stop-color="#557caa"/><stop offset="1" stop-color="#12233c"/></radialGradient>
          <linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c0e0ed" stop-opacity=".65"/><stop offset="1" stop-color="#438bad" stop-opacity=".12"/></linearGradient>
          <filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation=".65"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          <clipPath id="display"><path d="M132,23 Q233,-19 338,19 L338,64 Q237,83 132,63 Z"/></clipPath>
        </defs>''')
        self.defs.extend(list(definitions))
        node(self.r,'rect',width=330,height=84,fill='#090e11')
        self.screen=node(self.r,'g',clip_path='url(#display)',data_world_surface='continuous-spherical-display')
        node(self.screen,'rect',x=128,y=-8,width=212,height=91,fill='url(#sky)')
        rng=random.Random(seed)
        for i in range(95):
            node(self.screen,'circle',cx=f'{rng.uniform(139,338):.2f}',cy=f'{rng.uniform(-3,49):.2f}',r='.18' if i%5 else '.35',fill=LIGHT,opacity='.35')
        # Dimensional distant terrain ties the landscape regions together.
        for layer in range(4):
            pts=[]
            for j in range(33):
                x=130+j*6.7
                y=41+layer*4+math.sin(j*.7+layer)*3+math.sin(j*1.7)*1.8
                pts.append((x,y))
            d=' '.join(f'{"M" if j==0 else "L"}{x:.2f},{y:.2f}' for j,(x,y) in enumerate(pts))+' L345,77 H128 Z'
            line(self.screen,d,['#263e55','#2b495c','#223b4a','#1a303d'][layer],.15,.4,fill=['#263e55','#2b495c','#223b4a','#1a303d'][layer])
        # One curved horizon joins the worlds, with shared atmospheric perspective.
        line(self.screen,'M130,48 Q232,29 339,46',LIGHT,4,.12)
        node(self.screen,'rect',x=130,y=21,width=210,height=47,fill='url(#horizon)')

    def mountains(self,x,y,scale=1,tone='#5c7898'):
        g=node(self.screen,'g',transform=f'translate({x} {y}) scale({scale})')
        line(g,'M-27,12 -13,-7 -4,0 8,-27 21,-5 28,-10 43,12 Z',tone,.25,.9,fill=tone)
        line(g,'M8,-27 7,-9 17,-2 21,-5 Z','#a0bbcf',.2,.85,fill='#a0bbcf')
        line(g,'M-13,-7 -10,4 2,12 -27,12 Z','#2c4967',.2,.9,fill='#2c4967')
        line(g,'M-4,0 8,-27 4,5 15,12 Z','#29455f',.2,.7,fill='#29455f')
        for i in range(8):
            y=-17+i*3.3
            line(g,f'M{7-i*.8:.2f},{y:.2f} l{4+i*.6:.2f},2.2','#b0c6d6',.18,.35)
        line(g,'M8,-27 13,-13 19,-8 M-13,-7 -7,-1 -4,0',LIGHT,.25,.5)

    def forest(self,x,y,scale=1):
        g=node(self.screen,'g',transform=f'translate({x} {y}) scale({scale})')
        for i in range(14):
            px=i*3.7;h=8+(i*7%15)
            line(g,f'M{px},4 V{-h}', '#162c30',1.2,1)
            for level in range(3):
                cy=-h+level*4
                node(g,'ellipse',cx=px,cy=cy,rx=4.2-level*.4,ry=2.6,fill=['#3a655d','#477669','#294d4b'][i%3],opacity='.95')
                line(g,f'M{px-2},{cy-1} q2,-1 4,0','#85aca0',.2,.5)
                line(g,f'M{px-3},{cy} l2,-2 3,1 -1,2Z','#5f8c7b',.15,.6,fill='#5f8c7b')
            line(g,f'M{px},-2 l-2,-4 M{px},-6 l3,-5','#7aa497',.3,.5)
        line(g,'M-5,6 Q23,-2 58,6 L58,14 H-5 Z','#263f43',.2,1,fill='#263f43')

    def canyon(self,x,y,scale=1):
        g=node(self.screen,'g',transform=f'translate({x} {y}) scale({scale})')
        for px,top,w in [(-17,-15,11),(-5,-23,13),(8,-17,11),(20,-10,15)]:
            line(g,f'M{px},12 V{top} L{px+w*.7},{top-2} {px+w},{top+3} V12 Z','#786d68',.25,1,fill='#786d68')
            line(g,f'M{px+w*.7},{top-2} V12 H{px+w} V{top+3} Z','#3a424e',.15,1,fill='#3a424e')
            for level in range(4):line(g,f'M{px},{top+5+level*4} l{w*.7},-1','#b19c83',.25,.55)

    def city(self,x,y,scale=1):
        g=node(self.screen,'g',transform=f'translate({x} {y}) scale({scale})')
        for i in range(12):
            px=i*3.2;h=5+(i*11%21)
            line(g,f'M{px},6 V{-h} l1.8,-3 1.4,4 V6 Z','#233b53',.25,1,fill='#233b53')
            line(g,f'M{px+1.8},{-h-3} V5','#9dc4e3',.3,.8)
            for j in range(h//4):line(g,f'M{px+.3},{-j*4} h1.2','#6d9dc1',.3,.6)
        line(g,'M-3,5 Q20,-7 45,4',LIGHT,.55,.7)

    def planet(self,x,y,r):
        node(self.screen,'circle',cx=x,cy=y,r=r,fill='url(#planet)',stroke='#9cc1e2',stroke_width='.3')
        line(self.screen,f'M{x-r*.7},{y-r*.55} Q{x},{y-r*.1} {x+r*.8},{y-r*.2}',LIGHT,.35,.45)
        node(self.screen,'ellipse',cx=x,cy=y,rx=r*1.55,ry=r*.24,fill='none',stroke=LIGHT,stroke_width='.6',opacity='.65',transform=f'rotate(-18 {x} {y})')

    def island(self,x,y,w=30):
        line(self.screen,f'M{x-w/2},{y} Q{x},{y-6} {x+w/2},{y} L{x+3},{y+15} {x-6},{y+9} Z','#2d5060',.3,1,fill='#2d5060')
        line(self.screen,f'M{x-w/2},{y} Q{x},{y-6} {x+w/2},{y} Q{x},{y+3} {x-w/2},{y} Z','#6c9b8c',.25,1,fill='#6c9b8c')
        node(self.screen,'path',d=f'M{x+4},{y} q3,14 -1,36 h-3 q5,-21 1,-36Z',fill='url(#water)')
        for k in range(3):line(self.screen,f'M{x+k-4},{y-2} v{-5-k*2}', '#8db4aa',.6,.8)

    def finish(self,name,paths=False):
        # Fine great-circle traces establish that the viewer is *inside* a dome.
        for j in range(5):
            y=10+j*13
            line(self.screen,f'M126,{y+8} Q236,{y-15} 340,{y+7}',BLUE,.14,.16)
        for x in [145,180,220,264,310,342]:
            line(self.screen,f'M{x},-9 Q{237+(x-237)*.65},38 {x},77',BLUE,.14,.13)
        # Reflected display light travels around the enclosing spherical ribs.
        for k in range(3):
            line(self.r,f'M{141+k*9},20 Q237,{-28+k*4} {334-k*4},15',BLUE,.35,.18)
        # The dark overhead shell and curved floor surround a central standing POV.
        line(self.r,'M128,22 Q233,-22 341,18 L341,8 Q230,-34 124,13 Z','#172736',.3,1,fill='#111d29')
        line(self.r,'M132,23 Q233,-19 338,19',LIGHT,.65,.75)
        line(self.r,'M141,18 Q236,-16 331,15',BLUE,.35,.5)
        line(self.r,'M128,64 Q237,88 341,64 V93 H128 Z','#152b40',.3,1,fill='url(#floor)')
        line(self.r,'M130,64 Q237,85 339,64',LIGHT,.5,.65)
        for k in range(3):line(self.r,f'M{126-k*6},{72+k*9} Q237,{92+k*4} 345,{72+k*9}',BLUE,.35,.3)
        for end in [160,195,240,285,326]:
            line(self.r,f'M237,91 Q{(237+end)/2},75 {end},67',LIGHT,.3,.3)
        if paths:
            for end in [180,242,302]:
                line(self.r,f'M235,89 Q{(235+end)/2},74 {end},62',LIGHT,.8,.7,filter='url(#glow)')
        # Low foreground rails create a human eye-level vantage without a figure.
        line(self.r,'M153,85 Q146,74 159,69 M330,85 Q337,74 324,68','#25415a',2,.8)
        node(self.r,'rect',width=330,height=84,fill='url(#fade)')
        (OUT/f'{name}.svg').write_text(E.tostring(self.r,encoding='unicode')+'\n')


s=World(11)
s.mountains(246,47,.95);s.forest(154,53,.85);s.canyon(220,52,.75);s.city(279,51,.9);s.planet(309,16,10)
line(s.screen,'M142,59 Q189,49 223,58 T340,58', '#9ec4cf',1,.5)
s.finish('world-window',True)

s=World(22)
s.planet(283,17,15);s.planet(205,10,7)
for x,y,w in [(179,37,34),(233,25,38),(292,43,45)]:s.island(x,y,w)
s.forest(222,25,.35);s.city(284,43,.4)
line(s.screen,'M134,66 Q208,44 337,66','#4e8297',2,.5)
s.finish('vr-horizon',True)

s=World(33)
s.canyon(174,54,1.05);s.mountains(232,51,1.1,'#7699b7');s.city(290,51,.9);s.planet(318,12,10)
for i in range(10):
 y=52+i*1.8
 line(s.screen,f'M{225+i*3},{y} q25,-6 60,-1 t50,-2','#8bbbd0',.35,.55-i*.025)
s.finish('infinite-threshold',True)

s=World(44)
s.mountains(229,54,.75);s.forest(157,55,.8);s.city(280,56,.85)
s.island(255,18,39);s.island(304,25,30);s.planet(190,6,12)
line(s.screen,'M141,63 C190,32 239,71 337,37',LIGHT,.4,.5)
for i in range(3):line(s.screen,f'M140,{27+i*3} C210,{-14+i*6} 262,{37+i*5} 343,{3+i*4}', '#739bc6',.5,.25)
s.finish('folded-realities',True)

s=World(55)
s.forest(149,54,.85);s.mountains(244,51,.75);s.city(226,53,.7);s.planet(300,17,14)
# Crystalline landmarks join the central castle-like city to the cosmic valley.
for x,y,h in [(270,55,17),(280,58,10),(318,50,20)]:
 line(s.screen,f'M{x},{y-h} {x+5},{y-4} {x},{y+4} {x-4},{y-3} Z','#789bb6',.4,.9,fill='#355776')
 line(s.screen,f'M{x},{y-h} V{y+4}',LIGHT,.4,.6)
line(s.screen,'M133,60 Q178,50 218,60 T339,56','#63999f',1,.5)
s.finish('worlds-in-motion',True)
print('Built five SVG-only spherical adventure panoramas.')

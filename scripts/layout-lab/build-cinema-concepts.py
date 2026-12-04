"""Build the six deterministic native SVG Cinema studies. Run from the repo root.

Uses only Python standard-library geometry and XML; no raster images or image API.
"""
from pathlib import Path
import math,xml.etree.ElementTree as E
NS='http://www.w3.org/2000/svg';E.register_namespace('',NS)
def tag(name,**a):return E.Element('{'+NS+'}'+name,{k.replace('_','-'):str(v) for k,v in a.items()})
def add(a,b):return tuple(x+y for x,y in zip(a,b))
def sub(a,b):return tuple(x-y for x,y in zip(a,b))
def mul(a,b):return tuple(x*b for x in a)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def cross(a,b):return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def norm(a):return mul(a,1/max(1e-8,math.sqrt(dot(a,a))))
eye=(5,3.2,8);fwd=norm(mul(eye,-1));right=norm(cross(fwd,(0,1,0)));up=cross(right,fwd);light=norm((-1,2,2))
def project(v):
 p=sub(v,eye);d=dot(p,fwd);return (265+dot(p,right)*225/d,43-dot(p,up)*225/d,d)
def mix(a,b,t):return '#'+''.join(f'{round(x+(y-x)*t):02x}' for x,y in zip(a,b))
def shade(normal,tone=0):
 n=norm(normal)
 if dot(n,fwd)>0:n=mul(n,-1)
 lum=.12+.66*max(0,dot(n,light));rim=(1-abs(dot(n,fwd)))**3*.16
 lum+=max(0,dot(n,norm(add(light,mul(fwd,-1)))))**20*.4
 return mix((10,20,34),(175,208,240),min(.96,lum+rim+tone))
class Scene:
 def __init__(self):
  self.r=tag('svg',width=660,height=168,viewBox='0 0 330 84');self.items=[]
  defs=E.fromstring('''<defs xmlns="http://www.w3.org/2000/svg"><linearGradient id="fade"><stop stop-color="#090e11"/><stop offset=".13" stop-color="#090e11"/><stop offset=".30" stop-color="#090e11" stop-opacity=".94"/><stop offset=".46" stop-color="#090e11" stop-opacity=".58"/><stop offset=".65" stop-color="#090e11" stop-opacity=".12"/><stop offset="1" stop-color="#090e11" stop-opacity="0"/></linearGradient><radialGradient id="atmosphere"><stop stop-color="#658CC2" stop-opacity=".28"/><stop offset="1" stop-color="#658CC2" stop-opacity="0"/></radialGradient><radialGradient id="sphere" cx="32%" cy="25%"><stop stop-color="#aaccea" stop-opacity=".65"/><stop offset=".26" stop-color="#345c8e" stop-opacity=".9"/><stop offset=".62" stop-color="#14243b"/><stop offset="1" stop-color="#060d17"/></radialGradient><linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c9e7ff" stop-opacity=".02"/><stop offset="1" stop-color="#658CC2" stop-opacity=".22"/></linearGradient><filter id="bloom" x="-70%" y="-70%" width="240%" height="240%"><feGaussianBlur stdDeviation=".9"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter><filter id="mist"><feGaussianBlur stdDeviation="3"/></filter></defs>''');self.r.append(defs)
  self.r.append(tag('rect',width=330,height=84,fill='#090e11'))
  self.r.append(tag('ellipse',cx=269,cy=40,rx=105,ry=65,fill='url(#atmosphere)',opacity='.55'))
  for i in range(16):self.r.append(tag('path',d=f'M {125+i*7} {5+i*4.5:g} H 330',fill='none',stroke='#658CC2',stroke_width='.15',opacity='.035'))
 def face(self,pts,tone=0,opacity=1,fill=None,stroke=True):
  out=[project(p) for p in pts];n=cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]));node=tag('polygon',points=' '.join(f'{p[0]:.2f},{p[1]:.2f}' for p in out),fill=fill or shade(n,tone),opacity=f'{opacity:.3f}')
  if stroke:node.set('stroke','#90b7e4');node.set('stroke-width','.13');node.set('stroke-opacity','.08')
  self.items.append((sum(p[2] for p in out)/len(out),node))
 def line(self,pts,opacity=.4,width=.4,color='#84b4e8',glow=False):
  out=[project(p) for p in pts];node=tag('path',d=' '.join(('M' if i==0 else 'L')+f'{p[0]:.2f} {p[1]:.2f}' for i,p in enumerate(out)),fill='none',stroke=color,stroke_width=width,opacity=opacity,stroke_linecap='round',stroke_linejoin='round')
  if glow:node.set('filter','url(#bloom)')
  self.items.append((sum(p[2] for p in out)/len(out)-.01,node))
 def point(self,p,r,opacity=.5,glow=False):
  x,y,z=project(p);node=tag('circle',cx=f'{x:.2f}',cy=f'{y:.2f}',r=f'{r:.2f}',fill='#9ac9f2' if glow else '#658CC2',opacity=f'{opacity:.3f}')
  if glow:node.set('filter','url(#bloom)')
  self.items.append((z,node))
 def box(self,c,size,tone=0):
  x,y,z=c;a,b,d=[v/2 for v in size];v=[(x+sx*a,y+sy*b,z+sz*d) for sx,sy,sz in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
  for ids in [(0,3,2,1),(4,5,6,7),(0,4,7,3),(1,2,6,5),(3,7,6,2),(0,1,5,4)]:self.face([v[i] for i in ids],tone)
 def stage(self):
  for k in range(4):
   radius=2.5-k*.33;y=-1.3+k*.10
   for i in range(48):
    a=i/48*math.tau;b=(i+1)/48*math.tau
    self.face([(radius*math.cos(a),y,radius*math.sin(a)),(radius*math.cos(b),y,radius*math.sin(b)),(radius*math.cos(b),y-.09,radius*math.sin(b)),(radius*math.cos(a),y-.09,radius*math.sin(a))],-.08)
   self.line([(radius*math.cos(t/96*math.tau),y,radius*math.sin(t/96*math.tau)) for t in range(97)],.32,.35)
  self.r.append(tag('polygon',points=' '.join(f'{project(p)[0]:.2f},{project(p)[1]:.2f}' for p in [(-4,-1.4,-4),(4,-1.4,-4),(4,-1.4,4),(-4,-1.4,4)]),fill='#0b1522',opacity='.6'))
 def knot(self,center=(0,.15,0),scale=1,tube=.16):
  def pos(t):return ((1+.27*math.cos(3*t))*math.cos(2*t),.38*math.sin(3*t),(1+.27*math.cos(3*t))*math.sin(2*t))
  def vert(t,u):
   p=pos(t);tangent=norm(sub(pos(t+.001),pos(t-.001)));n=norm(cross(tangent,(0,1,0)));b=cross(tangent,n)
   return add(center,mul(add(p,add(mul(n,tube*math.cos(u)),mul(b,tube*math.sin(u)))),scale))
  for i in range(72):
   t=i/72*math.tau;tn=(i+1)/72*math.tau
   for j in range(8):
    u=j/8*math.tau;un=(j+1)/8*math.tau;self.face([vert(t,u),vert(tn,u),vert(tn,un),vert(t,un)],.04 if j%3==0 else -.04)
   if i%6==0:self.line([vert(t,j/16*math.tau) for j in range(17)],.48,.24,glow=i%12==0)
 def beam(self,x):
  self.r.append(tag('path',d=f'M {x-3} -4 L {x+35} 73 L {x-25} 73 Z',fill='url(#beam)',opacity='.45'))
 def save(self,name):
  g=tag('g',data_cinema_scene=name)
  for _,n in sorted(self.items,key=lambda x:x[0],reverse=True):g.append(n)
  self.r.append(g);self.r.append(tag('rect',width=330,height=84,fill='url(#fade)'))
  Path(f'public/layout-lab/cinema-concepts/{name}.svg').write_text(E.tostring(self.r,encoding='unicode'))
# 1: an authored world: stepped stage, distant structures, floating complex sculpture, multiple lighting planes.
s=Scene();s.stage();s.beam(242);s.beam(298)
for i in range(13):
 x=-4+i*.65;h=.4+(.5+.5*math.sin(i*1.8))*1.5;s.box((x,-1+h/2,-3.2),( .28,h,.4),-.1)
s.knot((0,.3,0),.73,.14)
for i in range(32):s.point((math.sin(i*2.3)*2.7,.1+math.sin(i)*1.5,math.cos(i*1.7)*2.3),.25+(i%3)*.14,.2,glow=i%13==0)
for x,z in [(-2.5,2.3),(2.5,2.0),(-3,1.1)]:s.box((x,-.6,z),(.55,1.4,.7),-.15)
s.save('miniature-scene')
# 2: a shaded, articulated model with changing surface normals and separated shards.
s=Scene();s.knot((0,.15,0),1.28,.25);s.beam(278)
for i in range(24):
 t=i*2.4;x=1.1+(i%6)*.30;y=math.sin(t)*1.25;z=math.cos(t)*1.3;size=.05+(i%4)*.035
 s.box((x,y,z),(size,size*1.7,size*.55),.15)
for k in range(3):s.line([(1.1+i*.055,.3*math.sin(i*.13+k),-.9+k*.6) for i in range(32)],.22,.25)
s.save('transforming-sculpture')
# 3: a modeled architectural set with structural depth, stairs and recessed stage lighting.
s=Scene();s.face([(-3,-1.4,-3),(3,-1.4,-3),(3,2.4,-3),(-3,2.4,-3)],fill='#101e30');s.stage();s.beam(273)
for side in [-1,1]:
 for z in [-2.7,-1.3,.1,1.5,2.9]:
  s.box((side*2.6,.35,z),(.35,3.4,.52),-.07)
  s.line([(side*2.38,-1.2,z+.35),(side*2.38,1.8,z+.35)],.85,.65,glow=True)
for z in [-2.4,-1,.4,1.8]:s.box((0,2,z),(5.6,.25,.20),-.12)
for i in range(8):s.box((-1.3,-1.25+i*.075,1.4-i*.2),(1.2,.13,.25),-.1)
for i in range(15):
 h=.15+1.1*math.exp(-((i-7)/3)**2);s.box((-.8+i*.12,-1+h/2,-.65),(.05,h,.05),.2)
s.save('architectural-world')
# 4: a 3D particle volume, with foreground scale, emission, trails and a shaded center.
s=Scene()
for arm in range(4):
 pts=[]
 for i in range(100):
  t=i/99*math.tau*1.15+arm*1.7;rad=.5+i*.025;p=(math.cos(t)*rad,.7*math.sin(t*1.45+arm*.3),math.sin(t)*rad);pts.append(p)
  depth=project(p)[2];radius=max(.16,1.35-(depth-7)*.20)*( .6+(i%4)*.18)
  s.point(p,radius,.28+(.5+.5*math.sin(t))*.6,glow=i%27==0)
 s.line(pts,.38,.35,glow=arm==1)
for i in range(90):s.point((math.sin(i*2.7)*2.7,math.sin(i*1.3)*1.5,math.cos(i*1.9)*2.1),.18+(i%4)*.12,.15)
x,y,_=project((0,.1,0));s.items.append((project((0,.1,0))[2],tag('circle',cx=f'{x:.2f}',cy=f'{y:.2f}',r=15,fill='url(#sphere)',stroke='#84b4e8',stroke_width='.45')))
for k in [-.5,0,.5]:s.line([(.65*math.cos(t/50*math.tau),.1+.65*math.sin(t/50*math.tau),k*.5) for t in range(51)],.28,.3)
s.save('particle-environment')
# 5: curved extruded typography, physically shaded sides, inset lighting and particles.
s=Scene();s.stage();s.beam(269)
for i in range(36):
 a=math.radians(48+i/36*264);b=math.radians(48+(i+1)/36*264)
 def v(t,r,z):return (r*math.cos(t),r*math.sin(t)+.2,z)
 s.face([v(a,1.4,.35),v(b,1.4,.35),v(b,.78,.35),v(a,.78,.35)],.16)
 s.face([v(a,1.4,-.5),v(b,1.4,-.5),v(b,1.4,.35),v(a,1.4,.35)],-.03)
 s.face([v(a,.78,.35),v(b,.78,.35),v(b,.78,-.5),v(a,.78,-.5)],-.06)
 if i%3==0:s.line([v(a,1.34,.37),v(b,1.34,.37)],.7,.45,glow=True)
for t in [math.radians(48),math.radians(312)]:s.face([v(t,.78,-.5),v(t,1.4,-.5),v(t,1.4,.35),v(t,.78,.35)],.2)
for i in range(26):
 k=.8+(i%7)*.23;s.box((k,math.sin(i*1.4)*1.2,math.cos(i*.7)*.8),(.04+(i%3)*.02,.06,.04),.12)
s.save('sculptural-typography')
# 6: a continuous folded mesh changing from solid material through wireframe into fragments.
s=Scene()
def sheet(u,v):return (-3+u*6,.72*math.sin(u*math.tau*1.5+v*1.6)+v*.43,.5*math.cos(u*math.tau*1.5)+v*.48)
for i in range(40):
 for j in range(10):
  u=i/40;v=-1+j/5;pts=[sheet(u,v),sheet(u+.025,v),sheet(u+.025,v+.2),sheet(u,v+.2)]
  if u<.48:s.face(pts,.05)
  elif u<.76:s.line(pts+[pts[0]],.55,.25)
  else:
   offset=((u-.76)*2.2,math.sin(i*2.1+j*1.7)*(u-.76)*3,math.cos(j*2.4+i)*(u-.76)*3)
   s.face([add(p,offset) for p in pts],.15,opacity=.8)
for k in range(3):s.line([(-3+i*.16,-.6+k*.5+.17*math.sin(i*.2),-.8+k*.65) for i in range(40)],.15,.3)
s.save('scene-transformation')
print('Built six detailed native SVG scenes with projected 3D surfaces, depth-sorted shading and lighting.')

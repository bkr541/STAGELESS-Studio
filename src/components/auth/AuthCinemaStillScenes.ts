/** Procedural interpretations of Cinema Still art; no textures, images or engine runtime. */
interface Signal { t: number; beat: number; energy: number }
type Scene = (ctx: CanvasRenderingContext2D, w: number, h: number, s: Signal, alpha: number) => void
type V3 = readonly [number, number, number]
type V2 = readonly [number, number]
const TAU = Math.PI * 2

function path(ctx: CanvasRenderingContext2D, points: readonly V2[]) {
  ctx.beginPath()
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
  ctx.closePath()
}
function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, strength: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius)
  g.addColorStop(0, `rgba(${color},${strength})`)
  g.addColorStop(1, `rgba(${color},0)`)
  ctx.fillStyle = g
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

/** Tilted, independently turning chrome torus surfaces, projected and depth sorted each frame. */
export const drawCinemaPortal: Scene = (ctx, w, h, s, alpha) => {
  ctx.save()
  ctx.globalAlpha = alpha
  const scale = Math.min(w * .43, h * .33)
  const project = ([x, y, z]: V3): V2 => {
    const perspective = 3.6 / (3.6 + z)
    return [w * .5 + x * scale * perspective, h * .48 + y * scale * perspective]
  }
  glow(ctx, w * .5, h * .72, scale * 1.5, '43,111,255', .15 + s.beat * .08)
  const faces: { points: V2[]; depth: number; light: number; ring: number }[] = []
  for (let ring = 0; ring < 3; ring++) {
    const tilt = .64 + ring * .31 + Math.sin(s.t * .24 + ring) * .19
    const roll = Math.sin(s.t * .19 + ring * 1.1) * .32
    const radius = 1.03 - ring * .22
    const vertex = (u: number, v: number): V3 => {
      const r = radius + Math.cos(v) * .115
      const x = Math.cos(u) * r, y = Math.sin(v) * .115, z = Math.sin(u) * r
      const yy = y * Math.cos(tilt) - z * Math.sin(tilt)
      return [x * Math.cos(roll) - yy * Math.sin(roll), x * Math.sin(roll) + yy * Math.cos(roll) + (ring - 1) * .48,
        y * Math.sin(tilt) + z * Math.cos(tilt)]
    }
    for (let u = 0; u < 72; u++) for (let v = 0; v < 8; v++) {
      const a = u / 72 * TAU, b = v / 8 * TAU
      const vertices = [vertex(a,b), vertex(a + TAU / 72,b), vertex(a + TAU / 72,b + TAU / 8), vertex(a,b + TAU / 8)]
      const specular = Math.pow(Math.max(0, Math.cos(a - s.t * .45 + ring) * Math.sin(b + .8)), 12)
      faces.push({ points: vertices.map(project), depth: vertices.reduce((sum, p) => sum + p[2], 0) / 4,
        light: .1 + .18 * (Math.sin(b + .6) * .5 + .5) + specular * .72, ring })
    }
  }
  faces.sort((a,b) => b.depth - a.depth)
  for (const face of faces) {
    const light = face.light
    ctx.fillStyle = `rgb(${Math.round(10 + light * 160)},${Math.round(23 + light * 190)},${Math.round(42 + light * 208)})`
    ctx.strokeStyle = ctx.fillStyle
    ctx.lineWidth = .55
    path(ctx, face.points); ctx.fill(); ctx.stroke()
  }
  // Continuous luminous seams sit on the turning geometry rather than a flat image.
  ctx.globalCompositeOperation = 'screen'
  for (let ring = 0; ring < 3; ring++) {
    ctx.strokeStyle = ring === 1 ? '#9f79ff' : '#60d9ff'
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 10 + s.beat * 9
    ctx.lineWidth = 1.1 + s.beat * .7
    const tilt = .64 + ring * .31 + Math.sin(s.t * .24 + ring) * .19
    const roll = Math.sin(s.t * .19 + ring * 1.1) * .32
    ctx.beginPath()
    for (let i = 0; i <= 100; i++) {
      const angle = i / 100 * TAU, r = 1.145 - ring * .22
      const x = Math.cos(angle) * r, y = -Math.sin(angle) * r * Math.sin(tilt)
      const [px,py] = project([x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll) + (ring - 1) * .48, Math.sin(angle) * r * Math.cos(tilt)])
      if (i) ctx.lineTo(px,py); else ctx.moveTo(px,py)
    }
    ctx.stroke()
  }
  ctx.shadowBlur = 0
  // Broken reflections ripple across the dark stage floor.
  for (let i = 0; i < 24; i++) {
    const y = h * .77 + i * h * .007
    ctx.strokeStyle = `rgba(78,145,255,${.16 * (1 - i / 24)})`
    ctx.beginPath(); ctx.ellipse(w * .5 + Math.sin(i + s.t) * 4,y,scale * (.85 + i * .014),3 + i * .3,0,0,TAU); ctx.stroke()
  }
  ctx.restore()
}

/** A living coral bloom seen through drifting sheets of refractive, folded glass. */
export const drawCanvasBloom: Scene = (ctx, w, h, s, alpha) => {
  ctx.save(); ctx.globalAlpha = alpha
  const size = Math.min(w,h) * .38
  const cx = w * .5, cy = h * .48
  glow(ctx,cx,cy,size * 1.6,'231,105,81',.15)
  for (let layer = 3; layer >= 0; layer--) {
    const phase = s.t * .16 + layer * .7
    const px = cx + Math.sin(phase) * size * .15, py = cy + (layer - 1.5) * size * .26
    ctx.save(); ctx.translate(px,py); ctx.rotate(Math.sin(phase) * .14)
    const corners: V2[] = [[-size * 1.1,-size * .72],[size * .93,-size * .95],[size * 1.05,size * .68],[-size * .99,size * .92]]
    const glass = ctx.createLinearGradient(-size,-size,size,size)
    glass.addColorStop(0,'rgba(173,233,228,.12)'); glass.addColorStop(.46,'rgba(255,178,151,.025)'); glass.addColorStop(.52,'rgba(255,211,185,.22)'); glass.addColorStop(1,'rgba(242,145,125,.04)')
    path(ctx,corners); ctx.fillStyle = glass; ctx.fill()
    ctx.strokeStyle = 'rgba(255,211,192,.36)'; ctx.lineWidth = .7; ctx.stroke()
    ctx.save(); path(ctx,corners); ctx.clip()
    // Each petal is a deforming Bezier surface, not a sampled photograph.
    for (let petal = 0; petal < 18; petal++) {
      const angle = petal / 18 * TAU + layer * .24 + s.t * .035
      const reach = size * (.54 + layer * .13) * (1 + Math.sin(s.t * .8 + petal * 1.7) * .07 + s.beat * .025)
      ctx.save(); ctx.rotate(angle)
      const fill = ctx.createLinearGradient(0,0,reach,0)
      fill.addColorStop(0,'rgba(100,35,35,.75)'); fill.addColorStop(.35,`rgba(230,109,92,${.45 + layer * .1})`); fill.addColorStop(.8,'rgba(255,183,157,.55)'); fill.addColorStop(1,'rgba(255,223,200,.12)')
      ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(0,0)
      const curl = Math.sin(s.t * .55 + petal + layer) * reach * .13
      ctx.bezierCurveTo(reach * .35,-reach * .44,reach * .9,-reach * .28 + curl,reach, curl)
      ctx.bezierCurveTo(reach * .76,reach * .24 + curl,reach * .2,reach * .08,0,0)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,213,183,.2)'; ctx.lineWidth = .55; ctx.stroke()
      ctx.restore()
    }
    // Traveling caustic ribbons bend independently across each glass plane.
    for (let line = 0; line < 7; line++) {
      ctx.beginPath()
      for (let step = 0; step <= 36; step++) {
        const x = (step / 36 * 2 - 1) * size * 1.2
        const y = (line - 3) * size * .19 + Math.sin(x / size * 2.7 + phase + line) * size * .14
        if(step) ctx.lineTo(x,y); else ctx.moveTo(x,y)
      }
      ctx.strokeStyle = `rgba(255,220,191,${.05 + .07 * (Math.sin(phase + line) * .5 + .5)})`; ctx.lineWidth = 1.2; ctx.stroke()
    }
    ctx.restore(); ctx.restore()
  }
  for (let i = 0; i < 30; i++) {
    const a = i * 2.399 + s.t * .05, r = Math.sqrt(i / 30) * size * .13
    ctx.fillStyle = '#edb77b'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r,cy + Math.sin(a) * r,1 + s.beat * .5,0,TAU); ctx.fill()
  }
  ctx.restore()
}

type Shape = (ctx: CanvasRenderingContext2D) => void

/**
 * Adds a tapered limb (two circles joined by their outer tangents) to the current path.
 * Every DJ part is wound the same way, so overlapping parts form one union for fills and clips.
 */
function limb(ctx: CanvasRenderingContext2D, [ax, ay]: V2, [bx, by]: V2, ra: number, rb: number) {
  const angle = Math.atan2(by - ay, bx - ax)
  const spread = Math.acos(Math.max(-1, Math.min(1, (ra - rb) / Math.hypot(bx - ax, by - ay))))
  ctx.moveTo(ax + Math.cos(angle + spread) * ra, ay + Math.sin(angle + spread) * ra)
  ctx.arc(ax, ay, ra, angle + spread, angle + TAU - spread)
  ctx.arc(bx, by, rb, angle - spread, angle + spread)
  ctx.closePath()
}
function oval(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rotation = 0) {
  ctx.moveTo(x + Math.cos(rotation) * rx, y + Math.sin(rotation) * rx)
  ctx.ellipse(x, y, rx, ry, rotation, 0, TAU)
  ctx.closePath()
}

/** Hooded torso, wound clockwise like every other part. */
const torsoOnly: Shape = ctx => {
  ctx.beginPath()
  ctx.moveTo(.045,-.135)
  ctx.bezierCurveTo(.09,-.125,.15,-.115,.185,-.09)
  ctx.bezierCurveTo(.215,-.07,.225,-.03,.22,0)
  ctx.bezierCurveTo(.215,.06,.2,.12,.19,.22)
  ctx.lineTo(-.19,.22)
  ctx.bezierCurveTo(-.2,.12,-.215,.06,-.22,0)
  ctx.bezierCurveTo(-.225,-.04,-.215,-.085,-.19,-.103)
  ctx.bezierCurveTo(-.155,-.123,-.09,-.13,-.045,-.135)
  ctx.closePath()
}

// One fixed working pose: left hand rides a jog wheel, right hand reaches in to the mixer.
const LEFT_ARM: readonly V2[] = [[-.185,-.06],[-.318,.07],[-.3,.222]]
const RIGHT_ARM: readonly V2[] = [[.19,-.055],[.248,.078],[.085,.212]]

function djHands(ctx: CanvasRenderingContext2D) {
  // Left palm flat on the platter with fingers together; right fingers pinch a channel fader.
  oval(ctx,-.29,.232,.038,.02,.05)
  oval(ctx,-.296,.248,.034,.013,.04)
  limb(ctx,[-.262,.228],[-.245,.24],.01,.008)
  oval(ctx,.083,.217,.037,.023,-.35)
  limb(ctx,[.066,.226],[.052,.246],.012,.009)
  limb(ctx,[.08,.231],[.07,.25],.011,.0085)
}
function djForearms(ctx: CanvasRenderingContext2D) {
  limb(ctx,LEFT_ARM[1],LEFT_ARM[2],.04,.03)
  limb(ctx,RIGHT_ARM[1],RIGHT_ARM[2],.038,.028)
  djHands(ctx)
}
/** Hooded torso, arms, head, hair and headphones as one closed silhouette. */
const djBody: Shape = ctx => {
  torsoOnly(ctx)
  oval(ctx,0,-.127,.1,.036)
  limb(ctx,[0,-.19],[0,-.13],.047,.05)
  limb(ctx,LEFT_ARM[0],LEFT_ARM[1],.054,.042)
  limb(ctx,RIGHT_ARM[0],RIGHT_ARM[1],.054,.042)
  djForearms(ctx)
  // The head tips slightly toward the decks around the neck.
  ctx.save(); ctx.translate(0,-.17); ctx.rotate(-.07); ctx.translate(0,.17)
  oval(ctx,0,-.256,.074,.086)
  limb(ctx,[0,-.235],[0,-.192],.064,.046)
  oval(ctx,.002,-.284,.08,.066)
  // Closed-back headphones over both ears.
  oval(ctx,-.079,-.246,.026,.039,.08)
  oval(ctx,.079,-.246,.026,.039,-.08)
  ctx.restore()
}
const djArms: Shape = ctx => {
  ctx.beginPath()
  djForearms(ctx)
}

/**
 * Back-lit silhouette: a dark halo, then a cyan-to-mint fill whose interior is covered again
 * by the same shape clipped to its own shifted copies, leaving a thin rim on the lit edges.
 */
function rimLit(ctx: CanvasRenderingContext2D, shape: Shape, px: number) {
  const rim = .0045
  ctx.fillStyle = '#041923'
  ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = px * .03
  shape(ctx); ctx.fill()
  const edge = ctx.createLinearGradient(-.3,0,.3,0)
  edge.addColorStop(0,'#3fe3f5'); edge.addColorStop(.5,'#6fd9e0'); edge.addColorStop(1,'#95f5df')
  ctx.fillStyle = edge
  ctx.shadowColor = 'rgba(82,220,225,.75)'; ctx.shadowBlur = px * .011
  shape(ctx); ctx.fill()
  ctx.shadowBlur = 0
  ctx.save()
  for (const [dx,dy] of [[rim,0],[-rim,0],[0,rim]] as const) {
    ctx.translate(dx,dy); shape(ctx); ctx.translate(-dx,-dy); ctx.clip()
  }
  const body = ctx.createLinearGradient(0,-.35,0,.3)
  body.addColorStop(0,'#06202a'); body.addColorStop(.45,'#041821'); body.addColorStop(1,'#020b10')
  ctx.fillStyle = body
  shape(ctx); ctx.fill()
  ctx.restore()
}

/** Maps a point on the booth top (u: -1 left to 1 right, v: 0 back to 1 front) into scene units. */
const booth = (u: number, v: number): V2 => [u * (.47 + v * .07), .165 + v * .135]
function boothQuad(ctx: CanvasRenderingContext2D, u0: number, u1: number, v0: number, v1: number) {
  path(ctx,[booth(u0,v0),booth(u1,v0),booth(u1,v1),booth(u0,v1)])
}

function drawBooth(ctx: CanvasRenderingContext2D, px: number) {
  const top = ctx.createLinearGradient(0,.165,0,.3)
  top.addColorStop(0,'#030c11'); top.addColorStop(1,'#06161d')
  ctx.fillStyle = top; boothQuad(ctx,-1,1,0,1); ctx.fill()
  const front = ctx.createLinearGradient(0,.3,0,.43)
  front.addColorStop(0,'#04131a'); front.addColorStop(1,'rgba(2,7,10,0)')
  ctx.fillStyle = front; ctx.fillRect(-.54,.3,1.08,.13)
  ctx.lineWidth = .0018
  // Two players and a four-channel mixer, raised slightly from the booth top.
  for (const [u0,u1] of [[-.95,-.3],[-.24,.24],[.3,.95]] as const) {
    ctx.fillStyle = '#071a22'; ctx.strokeStyle = 'rgba(95,200,214,.32)'
    boothQuad(ctx,u0,u1,.05,.92); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#020a0e'
    path(ctx,[booth(u0,.92),booth(u1,.92),[booth(u1,.92)[0],booth(u1,.92)[1] + .008],[booth(u0,.92)[0],booth(u0,.92)[1] + .008]]); ctx.fill()
  }
  for (const side of [-1,1]) {
    const [sx,sy] = booth(side * .625,.17)
    const screen = ctx.createLinearGradient(sx,sy - .01,sx,sy + .01)
    screen.addColorStop(0,'rgba(120,236,245,.5)'); screen.addColorStop(1,'rgba(40,140,170,.22)')
    ctx.fillStyle = screen; ctx.fillRect(sx - .06,sy - .009,.12,.018)
    const [jx,jy] = booth(side * .625,.56)
    ctx.fillStyle = '#030d12'
    ctx.beginPath(); ctx.ellipse(jx,jy,.098,.037,0,0,TAU); ctx.fill()
    ctx.strokeStyle = '#5ee7f2'; ctx.lineWidth = .0032
    ctx.shadowColor = 'rgba(80,225,240,.9)'; ctx.shadowBlur = px * .014
    ctx.beginPath(); ctx.ellipse(jx,jy,.098,.037,0,0,TAU); ctx.stroke()
    ctx.shadowBlur = 0
    ctx.strokeStyle = 'rgba(95,200,214,.35)'; ctx.lineWidth = .0016
    ctx.beginPath(); ctx.ellipse(jx,jy,.07,.026,0,0,TAU); ctx.stroke()
    ctx.fillStyle = 'rgba(120,236,245,.55)'
    ctx.beginPath(); ctx.ellipse(jx,jy,.012,.0048,0,0,TAU); ctx.fill()
    for (let button = 0; button < 2; button++) {
      const [bx,by] = booth(side * (.86 - button * .07),.82)
      ctx.fillStyle = button ? 'rgba(255,186,92,.7)' : 'rgba(115,240,170,.7)'
      ctx.beginPath(); ctx.ellipse(bx,by,.011,.0055,0,0,TAU); ctx.fill()
    }
  }
  for (let channel = 0; channel < 4; channel++) {
    const u = -.17 + channel * .113
    ctx.strokeStyle = 'rgba(120,220,230,.4)'; ctx.lineWidth = .0014
    for (let row = 0; row < 3; row++) {
      const [kx,ky] = booth(u,.14 + row * .13)
      ctx.beginPath(); ctx.ellipse(kx,ky,.0085,.0042,0,0,TAU); ctx.stroke()
    }
    const [f0x,f0y] = booth(u,.56), [f1x,f1y] = booth(u,.8)
    ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.lineWidth = .004
    ctx.beginPath(); ctx.moveTo(f0x,f0y); ctx.lineTo(f1x,f1y); ctx.stroke()
    const [cx,cy] = booth(u,.6 + (channel % 2) * .1)
    ctx.fillStyle = 'rgba(160,241,242,.75)'; ctx.fillRect(cx - .009,cy - .003,.018,.006)
  }
  const [x0,xy] = booth(-.14,.89), [x1] = booth(.14,.89)
  ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.lineWidth = .004
  ctx.beginPath(); ctx.moveTo(x0,xy); ctx.lineTo(x1,xy); ctx.stroke()
  ctx.fillStyle = 'rgba(160,241,242,.75)'; ctx.fillRect(-.005,xy - .006,.01,.012)
  // The booth's lit front edge, as in the HEADLINER artwork.
  ctx.strokeStyle = '#58ecfb'; ctx.lineWidth = .0035
  ctx.shadowColor = 'rgba(80,225,240,.9)'; ctx.shadowBlur = px * .018
  ctx.beginPath(); ctx.moveTo(...booth(-1,1)); ctx.lineTo(...booth(1,1)); ctx.stroke()
  ctx.shadowBlur = 0
}

/** Stationary DJ and booth; backlight haze, aura and offset silhouette echoes animate only behind them. */
export const drawHeadlinerEchoes: Scene = (ctx,w,h,s,alpha) => {
  ctx.save(); ctx.globalAlpha = alpha
  const px = Math.min(w * .86,h * .75)
  ctx.translate(w * .5,h * .52); ctx.scale(px,px)
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  glow(ctx,0,-.12,.72,'22,128,160',.17 + s.beat * .07)
  // Slow haze shafts from the rig behind the performer.
  for (let shaft = 0; shaft < 3; shaft++) {
    const sway = Math.sin(s.t * .21 + shaft * 2.1) * .09
    const x = (shaft - 1) * .2 + sway
    const haze = ctx.createLinearGradient(0,-1,0,.18)
    haze.addColorStop(0,`rgba(90,215,230,${.024 + s.beat * .012})`); haze.addColorStop(1,'rgba(90,215,230,0)')
    ctx.fillStyle = haze
    for (let layer = 1; layer <= 4; layer++) {
      const spread = layer * .045
      path(ctx,[[x - spread * .25,-1],[x + spread * .25,-1],[x * 1.5 + spread,.18],[x * 1.5 - spread,.18]]); ctx.fill()
    }
  }
  // Headliner's Aura / Outline Echo vocabulary, interpreted without a camera: delayed
  // copies of the silhouette drift outward and fade; the opaque foreground masks their centres.
  for (let echo = 6; echo >= 1; echo--) {
    const age = (s.t * .3 + echo / 6) % 1
    const direction = echo % 2 ? -1 : 1
    const color = echo % 3 === 0 ? '38,133,159' : echo % 3 === 1 ? '80,207,229' : '129,238,221'
    ctx.save()
    ctx.translate(direction * (.03 + age * .3),-age * .035)
    ctx.scale(1 + age * .12,1 + age * .08)
    ctx.globalAlpha = alpha * Math.pow(1 - age,1.6) * (.15 + s.beat * .1)
    ctx.fillStyle = `rgb(${color})`
    ctx.shadowColor = `rgb(${color})`; ctx.shadowBlur = px * (.02 + age * .03)
    djBody(ctx); ctx.fill()
    ctx.restore()
  }
  ctx.save()
  ctx.globalAlpha = alpha * (.22 + s.beat * .3)
  ctx.fillStyle = 'rgb(82,220,225)'
  ctx.shadowColor = 'rgb(82,220,225)'; ctx.shadowBlur = px * (.03 + s.beat * .035)
  djBody(ctx); ctx.fill()
  ctx.restore()
  // Everything below uses the same pose and coordinates on every frame.
  rimLit(ctx,djBody,px)
  // Fabric and headphone details catch a little of the backlight.
  ctx.save(); djBody(ctx); ctx.clip()
  ctx.strokeStyle = 'rgba(110,214,224,.28)'; ctx.lineWidth = .0022
  ctx.save(); ctx.translate(0,-.17); ctx.rotate(-.07); ctx.translate(0,.17)
  ctx.beginPath(); ctx.ellipse(0,-.262,.081,.085,0,Math.PI * 1.1,Math.PI * 1.9); ctx.stroke()
  for (const side of [-1,1]) { ctx.beginPath(); ctx.ellipse(side * .079,-.246,.016,.027,side * .08,0,TAU); ctx.stroke() }
  ctx.restore()
  ctx.beginPath(); ctx.moveTo(-.075,-.125); ctx.quadraticCurveTo(0,-.09,.075,-.125); ctx.stroke()
  ctx.strokeStyle = 'rgba(110,214,224,.2)'
  for (const x of [-.026,.026]) { ctx.beginPath(); ctx.moveTo(x,-.1); ctx.lineTo(x * 1.15,-.035); ctx.stroke() }
  ctx.save(); torsoOnly(ctx); ctx.clip()
  ctx.strokeStyle = 'rgba(110,214,224,.2)'
  ctx.beginPath(); limb(ctx,RIGHT_ARM[0],RIGHT_ARM[1],.054,.042); ctx.stroke()
  ctx.restore(); ctx.restore()
  drawBooth(ctx,px)
  // Forearms and hands rest on the booth top, in front of the equipment.
  // Upper arms are masked out so the elbow joints do not draw a second rim.
  ctx.save()
  ctx.beginPath(); ctx.rect(-.7,-.2,1.4,.7)
  limb(ctx,LEFT_ARM[0],LEFT_ARM[1],.054,.042); limb(ctx,RIGHT_ARM[0],RIGHT_ARM[1],.054,.042)
  ctx.clip('evenodd')
  rimLit(ctx,djArms,px)
  ctx.restore()
  ctx.restore()
}

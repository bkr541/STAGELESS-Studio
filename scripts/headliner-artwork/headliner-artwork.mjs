/* global document */
// STAGELESS Headliner scene thumbnails: one authored Canvas 2D composition per registered Headliner preset.
// Pure drawing code: no DOM access at import time, no Math.random, no external images. Rendered by
// scripts/generate-headliner-artwork.mjs (headless Chromium) at 2x and downsampled to the production 480x270 WebP.
// Every preset owns its primary geometry, palette and background. Only low-level helpers are shared.

export const ARTWORK_WIDTH = 480
export const ARTWORK_HEIGHT = 270
const W = ARTWORK_WIDTH
const H = ARTWORK_HEIGHT
const TAU = Math.PI * 2

/** Deterministic mulberry32 generator. */
export function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rgb = hex => { const s = hex.replace('#', ''); return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)] }
const rgba = (hex, a = 1) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})` }
const lin = (g, x0, y0, x1, y1, stops) => { const v = g.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) v.addColorStop(o, c); return v }
const rad = (g, x, y, r0, r1, stops) => { const v = g.createRadialGradient(x, y, r0, x, y, r1); for (const [o, c] of stops) v.addColorStop(o, c); return v }
const trace = (g, pts, close = false) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath() }
const fillPoly = (g, pts, fill) => { trace(g, pts, true); g.fillStyle = fill; g.fill() }
const strokePts = (g, pts, color, width = 1, close = false) => { trace(g, pts, close); g.strokeStyle = color; g.lineWidth = width; g.stroke() }
const line = (g, x0, y0, x1, y1, color, width = 1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = color; g.lineWidth = width; g.stroke() }
const lerp = (a, b, t) => a + (b - a) * t
const glow = (g, color, blur, fn) => { g.save(); g.shadowColor = color; g.shadowBlur = blur; fn(); g.restore() }

/** Closed lobed curve: radius modulated by k lobes. */
function lobe(cx, cy, rx, ry, k, amp, phase, rot, n = 150) {
  const pts = []
  const c = Math.cos(rot); const s = Math.sin(rot)
  for (let i = 0; i < n; i++) {
    const u = (i / n) * TAU
    const m = 1 + amp * Math.cos(k * u + phase)
    const x = rx * m * Math.cos(u); const y = ry * m * Math.sin(u)
    pts.push([cx + x * c - y * s, cy + x * s + y * c])
  }
  return pts
}

function base(g, p, angle = 0) {
  const dx = Math.sin(angle) * W; const dy = Math.cos(angle) * H
  g.fillStyle = lin(g, W / 2 - dx / 2, H / 2 - dy / 2, W / 2 + dx / 2, H / 2 + dy / 2, [[0, p.bgA], [1, p.bgB]])
  g.fillRect(0, 0, W, H)
}

function grain(g, seed, count, alpha = 0.07) {
  const r = seeded(seed)
  for (let i = 0; i < count; i++) {
    g.fillStyle = `rgba(225,235,245,${alpha * r()})`
    const s = 0.3 + r() * 0.9
    g.fillRect(r() * W, r() * H, s, s)
  }
}

function vignette(g, strength = 0.5) {
  g.fillStyle = rad(g, W / 2, H / 2, H * 0.35, W * 0.7, [[0, 'rgba(0,0,0,0)'], [1, `rgba(0,0,0,${strength})`]])
  g.fillRect(0, 0, W, H)
}

const newLayer = () => {
  const c = document.createElement('canvas')
  c.width = W * 2; c.height = H * 2
  const g = c.getContext('2d')
  g.setTransform(2, 0, 0, 2, 0, 0)
  return { c, g }
}

// ───────────────────────────────────────────── palettes
// dominant / secondary / accent / highlight / shadow / bgA / bgB: individually authored, no two alike.
export const PALETTES = {
  aura: { dominant: '#8f6bff', secondary: '#43e8ff', accent: '#d9ceff', highlight: '#f4f0ff', shadow: '#1d1048', bgA: '#0a0820', bgB: '#04040e' },
  'clone-spread': { dominant: '#1fcf8f', secondary: '#0a7a5a', accent: '#9cf5cf', highlight: '#eafff6', shadow: '#04261c', bgA: '#06170f', bgB: '#030a07' },
  'digital-silhouette': { dominant: '#b4f02a', secondary: '#5c7a14', accent: '#e5ff9a', highlight: '#f6ffd8', shadow: '#1c2406', bgA: '#0c0f09', bgB: '#050604' },
  'energy-outline': { dominant: '#2ea8ff', secondary: '#1c46d6', accent: '#fff2a0', highlight: '#ffffff', shadow: '#061a44', bgA: '#050b1a', bgB: '#02040a' },
  'face-echo': { dominant: '#ff52b0', secondary: '#a82a78', accent: '#ffc2e2', highlight: '#fff0f8', shadow: '#3a0a2c', bgA: '#16060f', bgB: '#09030a' },
  'face-warp': { dominant: '#4d6bff', secondary: '#9a4dff', accent: '#cdd6ff', highlight: '#f0f2ff', shadow: '#151a5c', bgA: '#070b1f', bgB: '#03040e' },
  'freeze-ghost': { dominant: '#b8dcf5', secondary: '#6f93b8', accent: '#ffffff', highlight: '#eef7ff', shadow: '#14222f', bgA: '#0b141c', bgB: '#05090d' },
  'ghost-trails': { dominant: '#b6a6ff', secondary: '#5a49d6', accent: '#e9e3ff', highlight: '#ffffff', shadow: '#1b1450', bgA: '#0b0919', bgB: '#05040c' },
  'motion-echo': { dominant: '#26e0cf', secondary: '#0a7c86', accent: '#c8fff6', highlight: '#ecfffc', shadow: '#03282d', bgA: '#05161a', bgB: '#020a0c' },
  'motion-melt': { dominant: '#ff6f5e', secondary: '#8c1f3d', accent: '#ffc9b8', highlight: '#fff0e8', shadow: '#3a0b18', bgA: '#180710', bgB: '#0a0306' },
  'outline-echo': { dominant: '#e4893a', secondary: '#8a4310', accent: '#ffd9a1', highlight: '#fff0d6', shadow: '#3a1c06', bgA: '#150c06', bgB: '#090503' },
  'particle-body': { dominant: '#e8c98f', secondary: '#b98b2d', accent: '#fff3d2', highlight: '#ffffff', shadow: '#3b2a08', bgA: '#100c07', bgB: '#070503' },
  'particle-shed': { dominant: '#ff5a1f', secondary: '#ffa56b', accent: '#7f93a8', highlight: '#ffe8d6', shadow: '#2d1008', bgA: '#0d0a0c', bgB: '#060507' },
  phantom: { dominant: '#8db6dc', secondary: '#4a6a8c', accent: '#e4effa', highlight: '#ffffff', shadow: '#16212e', bgA: '#0a1118', bgB: '#04070a' },
  'portal-body': { dominant: '#5b4bff', secondary: '#ff9a3c', accent: '#ffd9a0', highlight: '#e8e4ff', shadow: '#150f4a', bgA: '#0a0820', bgB: '#040310' },
  'posterize-pulse': { dominant: '#ffd23f', secondary: '#ff5a6e', accent: '#6b4bff', highlight: '#fff3c9', shadow: '#2a1458', bgA: '#1d1040', bgB: '#150a30' },
  'rgb-ghost': { dominant: '#ff2a4d', secondary: '#2dff7a', accent: '#2a7bff', highlight: '#ffffff', shadow: '#000000', bgA: '#050507', bgB: '#020203' },
  'spark-skeleton': { dominant: '#f1e6c4', secondary: '#4fd8ff', accent: '#9af0ff', highlight: '#ffffff', shadow: '#10202a', bgA: '#0c1015', bgB: '#05070a' },
  'strobe-clone': { dominant: '#ffe600', secondary: '#fff6b0', accent: '#ffffff', highlight: '#ffffff', shadow: '#2a2400', bgA: '#050504', bgB: '#000000' },
  'velocity-smear': { dominant: '#ff2f4a', secondary: '#3b3f48', accent: '#ffd0d6', highlight: '#fff4f5', shadow: '#2a0710', bgA: '#100a0d', bgB: '#060406' },
  'virtual-backdrop': { dominant: '#6fa8ff', secondary: '#ffb7a0', accent: '#ffe2d2', highlight: '#fff6ee', shadow: '#0a1230', bgA: '#14203f', bgB: '#080d1c' },
  'x-ray': { dominant: '#dfe6eb', secondary: '#8f9ca6', accent: '#ffffff', highlight: '#ffffff', shadow: '#0b1014', bgA: '#0c1216', bgB: '#05080a' },
}

// ───────────────────────────────────────────── compositions

const ARTWORK = {}

// AURA: lobed core inside a contour field and layered atmosphere that fills the whole frame.
ARTWORK.aura = (g, p) => {
  base(g, p, 0.5)
  const cx = 300; const cy = 112
  for (let i = 0; i < 32; i++) {
    const R = 22 + i * 15
    strokePts(g, lobe(cx, cy, R * 1.3, R * 0.9, 3 + (i % 2), 0.09 + i * 0.002, i * 0.31, i * 0.05), rgba(i % 3 === 0 ? p.dominant : p.secondary, Math.max(0.03, 0.44 - i * 0.013)), i % 5 === 0 ? 1.5 : 0.7, true)
  }
  g.globalCompositeOperation = 'lighter'
  for (let i = 7; i >= 0; i--) fillPoly(g, lobe(cx, cy, 52 + i * 30, (52 + i * 30) * 0.74, 5, 0.1, i * 0.5, 0.1 * i), rgba(i % 2 ? p.secondary : p.dominant, 0.03 + (7 - i) * 0.011))
  g.globalCompositeOperation = 'source-over'
  const r = seeded(11)
  for (let k = 0; k < 150; k++) {
    const a = (k / 150) * TAU + r() * 0.02
    const R0 = 74 * (1 + 0.2 * Math.cos(5 * a)); const len = 6 + r() * 34 * (0.4 + 0.6 * Math.abs(Math.cos(2.5 * a)))
    line(g, cx + Math.cos(a) * R0 * 1.18, cy + Math.sin(a) * R0 * 0.86, cx + Math.cos(a) * (R0 + len) * 1.18, cy + Math.sin(a) * (R0 + len) * 0.86, rgba(k % 4 ? p.accent : p.secondary, 0.2 + r() * 0.5), 0.8)
  }
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + 0.3
    g.beginPath(); g.moveTo(cx + Math.cos(a) * 80, cy + Math.sin(a) * 60)
    g.bezierCurveTo(cx + Math.cos(a + 0.5) * 200, cy + Math.sin(a + 0.5) * 120, cx + Math.cos(a - 0.4) * 320, cy + Math.sin(a - 0.4) * 200, cx + Math.cos(a) * 420, cy + Math.sin(a) * 300)
    g.strokeStyle = rgba(p.secondary, 0.2); g.lineWidth = 1; g.stroke()
  }
  const core = lobe(cx, cy, 64, 50, 5, 0.2, 0, -0.2)
  glow(g, p.dominant, 26, () => fillPoly(g, core, lin(g, cx - 60, cy - 50, cx + 60, cy + 50, [[0, p.highlight], [0.4, p.dominant], [1, p.shadow]])))
  strokePts(g, core, rgba(p.highlight, 0.9), 1.4, true)
  strokePts(g, lobe(cx, cy, 36, 28, 5, 0.2, 0, -0.2), rgba(p.highlight, 0.5), 1, true)
  grain(g, 12, 900, 0.05); vignette(g, 0.35)
}

// CLONE SPREAD: one notched isometric block cloned across the frame in staggered depth on a perspective floor.
ARTWORK['clone-spread'] = (g, p) => {
  base(g, p, 0.2)
  const hz = 118
  for (let i = -14; i <= 14; i++) line(g, 240 + i * 22, hz, 240 + i * 120, H + 10, rgba(p.secondary, 0.35), 0.8)
  for (let j = 0; j < 12; j++) { const y = hz + Math.pow(j / 11, 1.9) * (H - hz); line(g, 0, y, W, y, rgba(p.secondary, 0.14 + j * 0.022), 0.8) }
  const block = (x, y, s, a) => {
    g.save(); g.globalAlpha = a
    const top = [[x, y - 1.1 * s], [x + s, y - 0.55 * s], [x, y], [x - s, y - 0.55 * s]]
    fillPoly(g, top, lin(g, x - s, y - s, x + s, y, [[0, p.highlight], [1, p.accent]]))
    fillPoly(g, [[x - s, y - 0.55 * s], [x, y], [x, y + 1.1 * s], [x - s, y + 0.55 * s]], lin(g, x - s, y, x, y + s, [[0, p.dominant], [1, p.secondary]]))
    fillPoly(g, [[x, y], [x + s, y - 0.55 * s], [x + s, y + 0.55 * s], [x, y + 1.1 * s]], lin(g, x, y, x + s, y + s, [[0, p.secondary], [1, p.shadow]]))
    const c = [x, y - 0.55 * s]; const t = 0.5
    const hole = [[c[0], c[1] - 0.55 * s * t], [c[0] + s * t, c[1]], [c[0], c[1] + 0.55 * s * t], [c[0] - s * t, c[1]]]
    fillPoly(g, hole, rgba(p.shadow, 0.95))
    strokePts(g, hole, rgba(p.highlight, 0.7), 0.8, true)
    strokePts(g, top, rgba(p.highlight, 0.85), 1, true)
    g.restore()
  }
  const spots = [[70, 118, 26, 0.35], [150, 100, 34, 0.5], [235, 84, 44, 0.7], [345, 112, 58, 0.88], [452, 168, 84, 1]]
  for (let i = 0; i < spots.length - 1; i++) line(g, spots[i][0], spots[i][1] + spots[i][2], spots[i + 1][0], spots[i + 1][1] + spots[i + 1][2], rgba(p.accent, 0.25), 1)
  for (const s of spots) block(...s)
  grain(g, 22, 700, 0.05); vignette(g, 0.4)
}

// DIGITAL SILHOUETTE: a chamfered obelisk, cropped by the frame, rebuilt from a pixel mosaic and scan data.
ARTWORK['digital-silhouette'] = (g, p) => {
  base(g, p, 0.1)
  const r = seeded(33)
  for (let i = 0; i < 20; i++) {
    let x = r() * 200; let y = 20 + r() * 230; const pts = [[x, y]]
    for (let k = 0; k < 4; k++) { if (k % 2) y += (r() - 0.5) * 90; else x += 30 + r() * 60; pts.push([x, y]) }
    strokePts(g, pts, rgba(p.secondary, 0.4), 0.8)
    g.fillStyle = rgba(p.dominant, 0.7); g.fillRect(x - 2, y - 2, 4, 4)
  }
  const sil = [[268, -12], [372, -12], [402, 30], [402, 205], [370, 282], [236, 282], [206, 236], [206, 38]]
  g.save(); trace(g, sil, true); g.clip()
  g.fillStyle = lin(g, 200, 0, 410, 270, [[0, rgba(p.secondary, 0.85)], [1, rgba(p.shadow, 1)]]); g.fillRect(190, -20, 230, 310)
  for (let cy = -10; cy < 290; cy += 9) {
    for (let cx = 200; cx < 410; cx += 9) {
      const n = r(); const col = cx + (cy % 27) * 3
      const lit = n * (0.4 + 0.6 * Math.sin(cy * 0.04 + cx * 0.02) ** 2)
      if (lit > 0.35) { g.fillStyle = rgba(col % 4 ? p.dominant : p.accent, lit * 0.85); g.fillRect(cx + 1, cy + 1, 7, 7) }
    }
  }
  for (let y = 0; y < H; y += 4) line(g, 200, y, 410, y, 'rgba(0,0,0,0.28)', 1)
  g.fillStyle = rgba(p.highlight, 0.22); g.fillRect(200, 118 + Math.floor(r() * 4) * 9, 210, 14)
  g.restore()
  glow(g, p.dominant, 10, () => strokePts(g, sil, rgba(p.accent, 0.95), 1.6, true))
  for (let i = 0; i < 46; i++) { const y = 10 + r() * 250; const w = 4 + r() * 22; g.fillStyle = rgba(r() > 0.5 ? p.dominant : p.accent, 0.3 + r() * 0.5); g.fillRect(190 - r() * 150, y, w, 3 + (i % 3)) }
  grain(g, 34, 800, 0.05); vignette(g, 0.45)
}

// ENERGY OUTLINE: trefoil contour only, energized with jittered current and discharge at its tips.
ARTWORK['energy-outline'] = (g, p) => {
  base(g, p, -0.3)
  const r = seeded(44)
  for (let i = 0; i < 12; i++) strokePts(g, lobe(300, 124, 60 + i * 26, 60 + i * 26, 3, 0.3, 0.2 + i * 0.05, 0.4), rgba(p.secondary, Math.max(0.03, 0.16 - i * 0.01)), 0.8, true)
  const outer = lobe(300, 124, 112, 112, 3, 0.32, 0.2, 0.4, 220)
  glow(g, p.dominant, 26, () => strokePts(g, outer, rgba(p.dominant, 0.5), 9, true))
  strokePts(g, outer, rgba(p.dominant, 0.9), 3.2, true)
  strokePts(g, lobe(300, 124, 94, 94, 3, 0.32, 0.2, 0.4, 220), rgba(p.shadow, 0.9), 14, true)
  for (let k = 0; k < 2; k++) {
    const jit = outer.map(([x, y]) => [x + (r() - 0.5) * 9, y + (r() - 0.5) * 9])
    glow(g, p.accent, 8, () => strokePts(g, jit, rgba(k ? p.accent : p.highlight, k ? 0.55 : 0.85), 1.1, true))
  }
  for (let t = 0; t < 3; t++) {
    const a = 0.4 + t * (TAU / 3)
    const tip = [300 + Math.cos(a) * 112 * 1.32, 124 + Math.sin(a) * 112 * 1.32]
    for (let b = 0; b < 3; b++) {
      let [x, y] = tip; const dir = a + (b - 1) * 0.5; const pts = [[x, y]]
      for (let s = 0; s < 7; s++) { x += Math.cos(dir) * 14 + (r() - 0.5) * 14; y += Math.sin(dir) * 14 + (r() - 0.5) * 14; pts.push([x, y]) }
      glow(g, p.accent, 8, () => strokePts(g, pts, rgba(p.accent, 0.85 - b * 0.2), 1.2))
    }
  }
  strokePts(g, lobe(90, 205, 46, 46, 3, 0.32, 0.8, 1.1), rgba(p.dominant, 0.5), 1.4, true)
  strokePts(g, lobe(60, 60, 24, 24, 3, 0.32, 0.1, 0.2), rgba(p.accent, 0.4), 1, true)
  grain(g, 45, 600, 0.05); vignette(g, 0.4)
}

// FACE ECHO: an almond lens repeated with offsets, plus a localized patch that repeats further than the lens.
ARTWORK['face-echo'] = (g, p) => {
  base(g, p, 0.35)
  for (let i = 0; i < 34; i++) { const x = i * 15; g.fillStyle = rgba(i % 3 ? p.secondary : p.dominant, 0.035 + (i % 5) * 0.012); g.fillRect(x, 0, 6 + (i % 4) * 3, H) }
  const almond = (cx, cy, w, h) => { const pts = []; for (let i = 0; i <= 60; i++) { const t = i / 60; const x = cx - w + 2 * w * t; const y = cy - h * Math.sin(Math.PI * t) ** 0.85; pts.push([x, y]) } for (let i = 60; i >= 0; i--) { const t = i / 60; const x = cx - w + 2 * w * t; const y = cy + h * Math.sin(Math.PI * t) ** 0.85; pts.push([x, y]) } return pts }
  const N = 9
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1); const cx = 130 + t * 170; const cy = 118 + Math.sin(t * 2.4) * -16
    const a = lerp(0.12, 1, t)
    fillPoly(g, almond(cx, cy, 150, 84), rgba(p.dominant, 0.025 + t * 0.07))
    strokePts(g, almond(cx, cy, 150, 84), rgba(i % 2 ? p.dominant : p.accent, a * 0.9), 0.8 + t * 1.6, true)
  }
  const patch = (cx, cy, s, a) => { g.save(); g.translate(cx, cy); g.rotate(0.08); g.beginPath(); g.roundRect(-s, -s * 0.7, s * 2, s * 1.4, s * 0.35); g.fillStyle = rgba(p.shadow, 0.65); g.fill(); g.strokeStyle = rgba(p.highlight, a); g.lineWidth = 1.4; g.stroke(); g.restore() }
  for (let i = 0; i < 6; i++) { const t = i / 5; patch(246 + t * 150, 112 + t * 22, 34 - t * 6, 0.2 + t * 0.75) }
  line(g, 246, 112, 396, 134, rgba(p.accent, 0.5), 1)
  grain(g, 56, 700, 0.05); vignette(g, 0.4)
}

// FACE WARP: a line mesh pinched and twisted around two centres; stretched cells, compressed cells, displaced contours.
ARTWORK['face-warp'] = (g, p) => {
  base(g, p, 0.25)
  const warp = (x, y) => {
    let X = x; let Y = y
    for (const [cx, cy, rr, mag, sw] of [[300, 105, 100, 0.9, 1.0], [105, 175, 74, -0.5, -0.9]]) {
      const dx = X - cx; const dy = Y - cy; const k = Math.exp(-(dx * dx + dy * dy) / (rr * rr))
      const f = 1 + mag * k; const a = sw * k; const ca = Math.cos(a); const sa = Math.sin(a)
      X = cx + (dx * ca - dy * sa) * f; Y = cy + (dx * sa + dy * ca) * f
    }
    return [X, Y]
  }
  const step = 15
  for (let gy = -45; gy < H + 45; gy += step) {
    for (let gx = -45; gx < W + 45; gx += step) {
      if (((gx + gy) / step) % 2 !== 0) continue
      const q = [warp(gx, gy), warp(gx + step, gy), warp(gx + step, gy + step), warp(gx, gy + step)]
      const m = Math.hypot(q[0][0] - gx, q[0][1] - gy) / 60
      if (m > 0.08) fillPoly(g, q, rgba(gx % 30 ? p.secondary : p.dominant, Math.min(0.4, m * 0.5)))
    }
  }
  const seg = (a, b) => { const m = Math.hypot(a[0] - b[0], a[1] - b[1]); return m }
  const drawLine = (pts, base0) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const d = seg(pts[i], pts[i + 1]); const stretch = Math.min(1, Math.abs(d - 6) / 8)
      line(g, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], rgba(stretch > 0.5 ? p.accent : p.dominant, base0 + stretch * 0.6), 0.6 + stretch * 1.2)
    }
  }
  for (let gy = -60; gy < H + 60; gy += step) { const pts = []; for (let x = -60; x <= W + 60; x += 5) pts.push(warp(x, gy)); drawLine(pts, 0.22) }
  for (let gx = -60; gx < W + 60; gx += step) { const pts = []; for (let y = -60; y <= H + 60; y += 5) pts.push(warp(gx, y)); drawLine(pts, 0.22) }
  glow(g, p.secondary, 14, () => { g.beginPath(); g.arc(300, 105, 18, 0, TAU); g.fillStyle = rgba(p.highlight, 0.85); g.fill() })
  grain(g, 66, 600, 0.05); vignette(g, 0.4)
}

// FREEZE GHOST: a zig-zag bolt held in four hard-edged frames, each a separate frozen moment with timecode ticks.
ARTWORK['freeze-ghost'] = (g, p) => {
  base(g, p, 0.05)
  for (let i = 0; i < 30; i++) line(g, 0, i * 10, W, i * 10 - 30, rgba(p.secondary, 0.06), 0.6)
  const bolt = (cx, cy, s) => [[cx - 0.55 * s, cy - s], [cx + 0.45 * s, cy - s], [cx + 0.05 * s, cy - 0.12 * s], [cx + 0.62 * s, cy - 0.12 * s], [cx - 0.5 * s, cy + s], [cx - 0.1 * s, cy + 0.1 * s], [cx - 0.62 * s, cy + 0.1 * s]]
  const frames = [[18, 18, 112, 82, 0.35], [128, 58, 112, 82, 0.5], [238, 98, 112, 82, 0.68], [352, 28, 150, 220, 1]]
  frames.forEach(([x, y, w, h, a], idx) => {
    g.fillStyle = rgba(p.shadow, 0.78); g.fillRect(x, y, w, h)
    g.fillStyle = rgba(p.secondary, 0.1 + idx * 0.03); g.fillRect(x, y, w, h)
    const s = idx === 3 ? 74 : 34
    const pts = bolt(x + w / 2, y + h / 2, s)
    glow(g, p.dominant, idx === 3 ? 18 : 6, () => fillPoly(g, pts, rgba(idx === 3 ? p.highlight : p.dominant, 0.35 + a * 0.6)))
    strokePts(g, pts, rgba(p.highlight, a), 1.2, true)
    g.strokeStyle = rgba(p.accent, a); g.lineWidth = 1.2; g.strokeRect(x, y, w, h)
    for (const [cx0, cy0, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { line(g, cx0 - dx * 5, cy0 - dy * 5, cx0 + dx * 9, cy0 - dy * 5, rgba(p.highlight, 0.9), 1.4); line(g, cx0 - dx * 5, cy0 - dy * 5, cx0 - dx * 5, cy0 + dy * 9, rgba(p.highlight, 0.9), 1.4) }
    for (let k = 0; k < 8; k++) g.fillStyle = rgba(p.accent, 0.5), g.fillRect(x + 6 + k * 5, y + h + 5, 2, k % 4 === 0 ? 6 : 3)
  })
  grain(g, 77, 600, 0.05); vignette(g, 0.35)
}

// GHOST TRAILS: a teardrop orb leaving a continuous fading S-curve of translucent afterimages.
ARTWORK['ghost-trails'] = (g, p) => {
  base(g, p, 0.6)
  for (let i = 0; i < 10; i++) { g.beginPath(); g.moveTo(0, 40 + i * 26); g.bezierCurveTo(140, 10 + i * 30, 300, 120 + i * 18, W, 60 + i * 24); g.strokeStyle = rgba(p.secondary, 0.07); g.lineWidth = 8 + (i % 3) * 5; g.stroke() }
  const P = t => [392 - t * 390, 82 + Math.sin(t * 5.2) * 46 + t * 78]
  const drop = (x, y, s, ang) => {
    g.save(); g.translate(x, y); g.rotate(ang)
    g.beginPath(); g.moveTo(-1.9 * s, 0); g.bezierCurveTo(-1.0 * s, -1.0 * s, 0.1 * s, -1.05 * s, 0.7 * s, -0.7 * s); g.arc(0, 0, s, -0.62, 0.62); g.bezierCurveTo(0.1 * s, 1.05 * s, -1.0 * s, 1.0 * s, -1.9 * s, 0); g.closePath()
    return () => g.restore()
  }
  g.beginPath(); for (let i = 0; i <= 80; i++) { const [x, y] = P(i / 80); i ? g.lineTo(x, y) : g.moveTo(x, y) }
  g.strokeStyle = rgba(p.accent, 0.22); g.lineWidth = 1; g.stroke()
  for (let k = 0; k < 6; k++) { g.beginPath(); for (let i = 0; i <= 80; i++) { const [x, y] = P(i / 80); i ? g.lineTo(x, y + (k - 2.5) * 9 * (i / 80)) : g.moveTo(x, y + (k - 2.5) * 9 * (i / 80)) } g.strokeStyle = rgba(p.secondary, 0.16); g.lineWidth = 0.8; g.stroke() }
  const N = 15
  for (let i = N; i >= 1; i--) {
    const t = (i / N) * 0.94; const [x, y] = P(t); const [x2, y2] = P(t - 0.01)
    const ang = Math.atan2(y2 - y, x2 - x) + Math.PI
    const s = lerp(27, 10, t); const a = Math.pow(1 - t, 2.1)
    const done = drop(x, y, s, ang)
    g.fillStyle = rgba(i % 2 ? p.secondary : p.dominant, 0.03 + a * 0.3); g.fill()
    g.strokeStyle = rgba(p.accent, 0.12 + a * 0.8); g.lineWidth = 0.9 + a * 0.8; g.stroke(); done()
  }
  const [hx, hy] = P(0.0)
  glow(g, p.dominant, 22, () => { const done = drop(hx, hy, 32, Math.atan2(P(-0.01)[1] - hy, P(-0.01)[0] - hx) + Math.PI); g.fillStyle = lin(g, hx - 40, hy - 40, hx + 40, hy + 40, [[0, p.highlight], [0.5, p.dominant], [1, p.secondary]]); g.fill(); g.strokeStyle = p.highlight; g.lineWidth = 1.6; g.stroke(); done() })
  grain(g, 88, 700, 0.05); vignette(g, 0.4)
}

// MOTION ECHO: a spoked wheel; delayed copies step along an arc, growing nearer with each state.
ARTWORK['motion-echo'] = (g, p) => {
  base(g, p, -0.2)
  for (let i = -12; i <= 12; i++) line(g, 240 + i * 14, 105, 240 + i * 70, H + 10, rgba(p.secondary, 0.22), 0.8)
  line(g, 0, 105, W, 105, rgba(p.dominant, 0.3), 1)
  const wheel = (x, y, s, a, alpha, last) => {
    g.save(); g.translate(x, y); g.rotate(a)
    g.beginPath(); g.arc(0, 0, s, 0, TAU); g.arc(0, 0, s * 0.8, 0, TAU, true)
    g.fillStyle = rgba(p.dominant, alpha * (last ? 0.95 : 0.5)); g.fill('evenodd')
    for (let k = 0; k < 3; k++) { g.rotate(TAU / 3); fillPoly(g, [[-s * 0.09, 0], [s * 0.09, 0], [s * 0.05, s * 0.8], [-s * 0.05, s * 0.8]], rgba(p.accent, alpha * 0.7)) }
    g.beginPath(); g.arc(0, 0, s * 0.18, 0, TAU); g.fillStyle = rgba(last ? p.highlight : p.accent, alpha); g.fill()
    g.beginPath(); g.arc(0, 0, s, 0, TAU); g.strokeStyle = rgba(p.highlight, alpha * 0.8); g.lineWidth = last ? 1.8 : 1; g.stroke()
    g.restore()
  }
  const N = 8
  const pts = []
  for (let i = 0; i < N; i++) { const t = i / (N - 1); pts.push([56 + t * 340, 188 - Math.sin(t * Math.PI * 0.8) * 90 - t * 20, lerp(30, 82, t) * 1.0]) }
  strokePts(g, pts.map(q => [q[0], q[1]]), rgba(p.accent, 0.35), 1)
  pts.forEach(([x, y, s], i) => { const t = i / (N - 1); wheel(x, y, s, i * 0.42, lerp(0.14, 1, t * t), i === N - 1) })
  grain(g, 99, 600, 0.05); vignette(g, 0.4)
}

// MOTION MELT: a skyline of angular blocks that loses its form: sharp tops, then dripping, stretching columns.
ARTWORK['motion-melt'] = (g, p) => {
  base(g, p, 0.0)
  const r = seeded(111)
  const blocks = [[24, 36, 96, 70], [112, 14, 120, 54], [226, 48, 84, 62], [302, 8, 140, 76], [432, 40, 70, 60]]
  for (const [x, y0, w, h] of blocks) {
    for (let cx = x; cx < x + w; cx += 3) {
      const drip = 20 + Math.pow(r(), 1.4) * 170 * (0.55 + 0.45 * Math.sin((cx - x) * 0.09 + x))
      const y1 = y0 + h + drip
      g.fillStyle = lin(g, 0, y0, 0, y1, [[0, rgba(p.dominant, 1)], [0.35, rgba(p.secondary, 0.95)], [1, rgba(p.shadow, 0)]])
      g.fillRect(cx, y0, 3.2, y1 - y0)
      if (drip > 120) { g.beginPath(); g.arc(cx + 1.5, y1 - 14, 3.2, 0, TAU); g.fillStyle = rgba(p.accent, 0.45); g.fill() }
    }
    g.fillStyle = rgba(p.highlight, 0.25); g.fillRect(x, y0, w, 3)
    line(g, x, y0, x, y0 + h, rgba(p.accent, 0.6), 1)
  }
  for (let i = 0; i < 40; i++) { const x = r() * W; const y = 120 + r() * 140; line(g, x, y, x + (r() - 0.5) * 6, y + 20 + r() * 40, rgba(p.dominant, 0.12 + r() * 0.2), 1) }
  g.fillStyle = lin(g, 0, 230, 0, H, [[0, rgba(p.dominant, 0)], [1, rgba(p.dominant, 0.3)]]); g.fillRect(0, 230, W, 40)
  grain(g, 122, 600, 0.05); vignette(g, 0.4)
}

// OUTLINE ECHO: a four-point astroid drawn only as offset, rescaled contours; repetition is the subject.
ARTWORK['outline-echo'] = (g, p) => {
  base(g, p, 0.4)
  for (let i = -10; i < 24; i++) { line(g, i * 24, 0, i * 24 + 140, H, rgba(p.secondary, 0.1), 0.7); line(g, i * 24 + 140, 0, i * 24, H, rgba(p.secondary, 0.1), 0.7) }
  const astroid = (cx, cy, R, rot) => { const pts = []; for (let i = 0; i < 120; i++) { const t = (i / 120) * TAU; const x = R * Math.cos(t) ** 3; const y = R * Math.sin(t) ** 3; pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]) } return pts }
  const N = 16
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1); const pts = astroid(130 + i * 17, 168 - i * 5, lerp(34, 176, t), -0.5 + t * 0.55)
    strokePts(g, pts, rgba(i % 3 === 0 ? p.accent : p.dominant, lerp(0.12, 0.95, t)), lerp(0.8, 2.2, t), true)
  }
  glow(g, p.dominant, 12, () => strokePts(g, astroid(130 + 15 * 17, 168 - 15 * 5, 176, 0.05), rgba(p.highlight, 0.95), 1.6, true))
  grain(g, 133, 600, 0.05); vignette(g, 0.4)
}

// PARTICLE BODY: a large perspective torus assembled from tens of thousands of lit points.
ARTWORK['particle-body'] = (g, p) => {
  base(g, p, 0.2)
  const r = seeded(144)
  for (let i = 0; i < 420; i++) { g.fillStyle = rgba(p.secondary, 0.05 + r() * 0.14); g.fillRect(r() * W, r() * H, 0.6 + r(), 0.6 + r()) }
  const tilt = 1.0; const spin = 0.35
  const L = [-0.45, -0.6, 0.66]
  for (let i = 0; i < 24000; i++) {
    const u = r() * TAU; const v = r() * TAU; const R = 104; const rr = 50
    let x = (R + rr * Math.cos(v)) * Math.cos(u); let y = (R + rr * Math.cos(v)) * Math.sin(u); let z = rr * Math.sin(v)
    let nx = Math.cos(v) * Math.cos(u); let ny = Math.cos(v) * Math.sin(u); let nz = Math.sin(v)
    const rot = (a, b, c) => [a, b * Math.cos(tilt) - c * Math.sin(tilt), b * Math.sin(tilt) + c * Math.cos(tilt)]
    ;[x, y, z] = rot(x, y, z); [nx, ny, nz] = rot(nx, ny, nz)
    const sx = x * Math.cos(spin) - y * Math.sin(spin); const sy = x * Math.sin(spin) + y * Math.cos(spin)
    const px = 420 / (420 + z); const lam = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2])
    const X = 236 + sx * px * 1.38; const Y = 122 + sy * px * 1.38
    g.fillStyle = rgba(lam > 0.5 ? p.highlight : lam > 0.18 ? p.accent : p.dominant, 0.38 + lam * 0.62)
    g.beginPath(); g.arc(X, Y, 0.45 + px * px * 0.7 * r() + lam * 0.55, 0, TAU); g.fill()
  }
  grain(g, 145, 300, 0.04); vignette(g, 0.4)
}

// PARTICLE SHED: a solid honeycomb cluster whose right-hand cells break apart into a streaming particle field.
ARTWORK['particle-shed'] = (g, p) => {
  base(g, p, 0.3)
  const r = seeded(155)
  const S = 38; const ox = 94; const oy = 126
  const cells = [[-1, 0], [-1, 1], [0, -1], [0, 0], [0, 1], [1, -1], [1, 0], [2, -1]]
  const center = ([q, rr]) => [ox + S * 1.5 * q, oy + S * Math.sqrt(3) * (rr + q / 2)]
  const hex = (cx, cy, s) => Array.from({ length: 6 }, (_, i) => [cx + s * Math.cos((i * TAU) / 6), cy + s * Math.sin((i * TAU) / 6)])
  for (let i = 0; i < 5200; i++) {
    const cell = cells[Math.floor(r() * cells.length)]
    const [cx, cy] = center(cell); const a = r() * TAU; const rr = Math.sqrt(r()) * S * 0.9
    const x0 = cx + Math.cos(a) * rr; const y0 = cy + Math.sin(a) * rr
    const loose = cell[0] >= 1 ? 1 : cell[0] === 0 ? 0.35 : 0.08
    if (r() > loose) continue
    const d = Math.pow(r(), 1.8) * 430 * (0.5 + cell[0] * 0.35)
    const x = x0 + d * Math.cos(-0.2) + (r() - 0.5) * d * 0.1; const y = y0 + d * Math.sin(-0.2) - d * d * 0.00035 + (r() - 0.5) * d * 0.14
    const fade = Math.max(0, 1 - d / 440)
    g.fillStyle = rgba(fade > 0.6 ? p.highlight : fade > 0.3 ? p.secondary : p.dominant, 0.15 + fade * 0.8)
    g.beginPath(); g.arc(x, y, 0.35 + fade * 1.9 * r(), 0, TAU); g.fill()
  }
  for (const cell of cells) {
    const [cx, cy] = center(cell); const loose = cell[0] >= 2 ? 0.4 : cell[0] === 1 ? 0.75 : 1
    fillPoly(g, hex(cx, cy, S * 0.94), lin(g, cx - S, cy - S, cx + S, cy + S, [[0, rgba(p.secondary, loose)], [0.5, rgba(p.dominant, loose)], [1, rgba(p.shadow, loose)]]))
    strokePts(g, hex(cx, cy, S * 0.94), rgba(p.highlight, 0.7 * loose), 1.1, true)
  }
  grain(g, 156, 400, 0.04); vignette(g, 0.4)
}

// PHANTOM: a pointed gothic arch with tracery, sliced into displaced, repeated and interrupted horizontal bands.
ARTWORK.phantom = (g, p) => {
  base(g, p, 0)
  const r = seeded(166)
  for (let i = 0; i < 16; i++) { const y = 10 + i * 17; const h = 7 + r() * 9; g.fillStyle = lin(g, 0, y, W, y + h, [[0, rgba(p.secondary, 0.04)], [0.4, rgba(p.dominant, 0.2)], [1, rgba(p.secondary, 0.05)]]); g.fillRect((r() - 0.5) * 90, y, W * 0.95, h) }
  const { c, g: o } = newLayer()
  const arch = (cx, w, top, bottom) => { o.beginPath(); o.moveTo(cx - w, bottom); o.lineTo(cx - w, top + w * 1.1); o.quadraticCurveTo(cx - w, top + w * 0.15, cx, top); o.quadraticCurveTo(cx + w, top + w * 0.15, cx + w, top + w * 1.1); o.lineTo(cx + w, bottom) }
  arch(236, 130, -10, 300); o.fillStyle = lin(o, 106, 0, 366, 270, [[0, rgba(p.dominant, 0.9)], [0.5, rgba(p.secondary, 0.7)], [1, rgba(p.shadow, 0.95)]]); o.fill()
  for (let i = 1; i < 6; i++) { arch(236, 130 - i * 20, -10 + i * 26, 300); o.strokeStyle = rgba(i % 2 ? p.highlight : p.accent, 0.8 - i * 0.1); o.lineWidth = 1.6; o.stroke() }
  line(o, 236, 0, 236, 280, rgba(p.highlight, 0.6), 1.2)
  for (let k = 0; k < 3; k++) { o.beginPath(); o.arc(236, 118 + k * 6, 30 + k * 16, 0, TAU); o.strokeStyle = rgba(p.accent, 0.55); o.lineWidth = 1.2; o.stroke() }
  for (let y = 0; y < H;) {
    const h = 4 + Math.floor(r() * 12); const dx = (Math.floor(y / 20) % 3 === 0) ? 0 : (r() - 0.5) * 80
    if (r() > 0.1) g.drawImage(c, 0, y * 2, W * 2, h * 2, dx, y, W, h)
    y += h + (r() > 0.85 ? 4 : 0)
  }
  for (let k = 0; k < 6; k++) { const y = Math.floor(r() * 240); const h = 5 + r() * 10; g.globalAlpha = 0.5; g.drawImage(c, 0, y * 2, W * 2, h * 2, (r() - 0.5) * 220, Math.min(H - h, y + (r() - 0.5) * 70), W, h); g.globalAlpha = 1 }
  for (let k = 0; k < 14; k++) { const y = r() * H; line(g, 0, y, W, y, rgba(p.highlight, 0.05 + r() * 0.08), 1) }
  grain(g, 167, 700, 0.05); vignette(g, 0.4)
}

// PORTAL BODY: an isolated arched opening; a warm receding corridor fills it while the exterior stays cold and dark.
ARTWORK['portal-body'] = (g, p) => {
  base(g, p, 0.1)
  const vp = [292, 112]; const cx = 292; const w = 112; const top = 14; const bot = 292
  for (let i = -14; i <= 14; i++) line(g, 292 + i * 14, 0, 292 + i * 62, H, rgba(p.dominant, 0.08), 0.8)
  for (let i = 0; i < 9; i++) { g.fillStyle = rgba(p.shadow, 0.5 + (i % 2) * 0.2); g.fillRect(i * 40 - 10, 0, 22, H) }
  const archPath = (c, ww, t, b) => { g.beginPath(); g.moveTo(c - ww, b); g.lineTo(c - ww, t + ww); g.arc(c, t + ww, ww, Math.PI, 0); g.lineTo(c + ww, b); g.closePath() }
  g.save(); archPath(cx, w, top, bot); g.clip()
  g.fillStyle = rad(g, vp[0], vp[1], 4, 170, [[0, p.highlight], [0.25, p.accent], [0.6, p.secondary], [1, '#2a0f08']]); g.fillRect(0, 0, W, H)
  for (let i = 1; i <= 18; i++) {
    const s = Math.pow(1 - i / 20, 1.0); const ww = w * s; const t = lerp(vp[1] - 40, top, s); const b = lerp(vp[1] + 30, bot, s); const c = lerp(vp[0], cx, s)
    archPath(c, ww, t, b); g.strokeStyle = rgba(i % 3 === 0 ? p.highlight : p.accent, 0.12 + i * 0.03); g.lineWidth = 1.1; g.stroke()
  }
  for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) line(g, cx + sx * w, bot - k * 8, vp[0] + sx * 4, vp[1] + 30, rgba(p.accent, 0.4), 1)
  g.restore()
  glow(g, p.secondary, 14, () => { archPath(cx, w, top, bot); g.strokeStyle = rgba(p.highlight, 0.95); g.lineWidth = 2.4; g.stroke() })
  archPath(cx + 9, w + 8, top - 9, bot); g.strokeStyle = rgba(p.dominant, 0.7); g.lineWidth = 3; g.stroke()
  grain(g, 177, 600, 0.05); vignette(g, 0.45)
}

// POSTERIZE PULSE: flat cel-shaded sphere (hard tonal steps and halftone) over stepped pulse rings; no gradients.
ARTWORK['posterize-pulse'] = (g, p) => {
  g.fillStyle = p.bgA; g.fillRect(0, 0, W, H)
  fillPoly(g, [[W * 0.45, 0], [W, 0], [W, H], [W * 0.2, H]], p.bgB)
  const rings = [p.dominant, p.shadow, p.secondary, p.shadow, p.accent, p.shadow]
  for (let i = 7; i >= 0; i--) { g.beginPath(); g.arc(436, 150, 40 + i * 34, 0, TAU); g.fillStyle = i === 0 ? p.dominant : rings[i % rings.length]; g.fill() }
  const cx = 172; const cy = 124; const R = 128
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip()
  g.fillStyle = p.shadow; g.fillRect(cx - R, cy - R, R * 2, R * 2)
  g.fillStyle = p.accent
  for (let y = cy - R; y < cy + R; y += 8) for (let x = cx - R; x < cx + R; x += 8) { const d = ((x - cx) + (y - cy)) / (R * 1.6); if (d > -0.1) { g.beginPath(); g.arc(x + ((y / 8) % 2) * 4, y, Math.min(3.4, 1 + d * 3.2), 0, TAU); g.fill() } }
  const tones = [p.accent, p.secondary, p.dominant, p.highlight]
  for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(cx - 14 - k * 12, cy - 16 - k * 14, R * (0.96 - k * 0.19), 0, TAU); g.fillStyle = tones[k]; g.fill() }
  g.restore()
  g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.strokeStyle = p.highlight; g.lineWidth = 2.4; g.stroke()
  for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? p.dominant : p.secondary; g.fillRect(250 + i * 10, 18 + (i % 3) * 7, 6, 6) }
  vignette(g, 0.12)
}

// RGB GHOST: one thick gapped ring in three additive channels, each displaced, plus channel-specific scan tears.
ARTWORK['rgb-ghost'] = (g, p) => {
  base(g, p, 0)
  const ring = (dx, dy, color, alpha) => {
    const cx = 240 + dx; const cy = 126 + dy
    g.beginPath(); g.arc(cx, cy, 112, 0.55, TAU - 0.55); g.arc(cx, cy, 64, TAU - 0.55, 0.55, true); g.closePath()
    g.fillStyle = rgba(color, alpha); g.fill()
    g.fillStyle = rgba(color, alpha); g.fillRect(cx + 56, cy - 12, 70, 24)
  }
  g.globalCompositeOperation = 'lighter'
  ring(-30, -8, p.dominant, 0.85); ring(0, 0, p.secondary, 0.85); ring(30, 9, p.accent, 0.85)
  const r = seeded(188)
  const chans = [p.dominant, p.secondary, p.accent]
  for (let k = 0; k < 9; k++) {
    const y = 10 + r() * 240; const h = 5 + r() * 18; const c = chans[k % 3]; const dx = (r() - 0.5) * 90
    g.save(); g.beginPath(); g.rect(0, y, W, h); g.clip(); ring(dx, 0, c, 0.9); g.restore()
  }
  g.globalCompositeOperation = 'source-over'
  for (let y = 0; y < H; y += 3) line(g, 0, y, W, y, 'rgba(0,0,0,0.22)', 1)
  grain(g, 189, 500, 0.05); vignette(g, 0.4)
}

// SPARK SKELETON: a branching articulated network growing from both lower corners, with energized joints and discharge.
ARTWORK['spark-skeleton'] = (g, p) => {
  base(g, p, 0.3)
  const r = seeded(199)
  for (let y = 12; y < H; y += 22) for (let x = 10; x < W; x += 22) { g.fillStyle = rgba(p.secondary, 0.1); g.fillRect(x, y, 1.4, 1.4) }
  const joints = []
  const grow = (x, y, ang, len, depth) => {
    const x2 = x + Math.cos(ang) * len; const y2 = y + Math.sin(ang) * len
    const mx = (x + x2) / 2 + (r() - 0.5) * 8; const my = (y + y2) / 2 + (r() - 0.5) * 8
    glow(g, p.secondary, 8, () => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, x2, y2); g.strokeStyle = rgba(p.dominant, 0.9); g.lineWidth = Math.max(0.8, depth * 0.5); g.stroke() })
    joints.push([x2, y2, depth])
    if (depth > 0) { grow(x2, y2, ang - 0.5 - r() * 0.3, len * 0.78, depth - 1); grow(x2, y2, ang + 0.45 + r() * 0.3, len * 0.76, depth - 1); if (depth > 3 && r() > 0.5) grow(x2, y2, ang + (r() - 0.5) * 0.3, len * 0.7, depth - 2) }
  }
  grow(24, 268, -0.95, 96, 5)
  grow(462, 270, -2.15, 80, 5)
  for (const [x, y, d] of joints) {
    glow(g, p.accent, 10, () => { g.beginPath(); g.arc(x, y, 1.2 + (5 - d) * 0.35, 0, TAU); g.fillStyle = rgba(d < 2 ? p.highlight : p.secondary, 0.95); g.fill() })
    if (d < 1 && r() > 0.45) for (let s = 0; s < 3; s++) { const a = r() * TAU; const l = 5 + r() * 9; line(g, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, rgba(p.highlight, 0.8), 0.8) }
    if (d === 3) { g.beginPath(); g.arc(x, y, 5, 0, TAU); g.strokeStyle = rgba(p.secondary, 0.6); g.lineWidth = 1; g.stroke() }
  }
  grain(g, 200, 500, 0.05); vignette(g, 0.4)
}

// STROBE CLONE: a bow-tie glyph at rhythmic intervals; hard on/off states with white strobe bars and a timeline ruler.
ARTWORK['strobe-clone'] = (g, p) => {
  base(g, p, 0)
  const tie = (cx, cy, w, h) => [[[cx - w, cy - h], [cx, cy], [cx - w, cy + h]], [[cx + w, cy - h], [cx, cy], [cx + w, cy + h]]]
  for (let i = 0; i < 6; i++) {
    const cx = 44 + i * 78; const cy = 112 + (i % 2 ? 12 : -12); const lit = i % 2 === 1
    if (lit) { g.fillStyle = lin(g, cx - 18, 0, cx + 18, 0, [[0, rgba(p.highlight, 0)], [0.5, rgba(p.highlight, 0.55)], [1, rgba(p.highlight, 0)]]); g.fillRect(cx - 18, 0, 36, H) }
    for (const tri of tie(cx, cy, 34, 52)) {
      if (lit) glow(g, p.dominant, 16, () => fillPoly(g, tri, rgba(p.dominant, 1)))
      else { fillPoly(g, tri, rgba(p.secondary, 0.06)); strokePts(g, tri, rgba(p.secondary, 0.4), 1, true) }
      if (lit) strokePts(g, tri, rgba(p.highlight, 1), 1.4, true)
    }
  }
  for (let x = 0; x < W; x += 6) { const big = (x % 78) < 6; line(g, x, 208, x, 208 + (big ? 22 : 8), rgba(p.accent, big ? 0.95 : 0.35), 1.2) }
  line(g, 0, 208, W, 208, rgba(p.accent, 0.6), 1)
  grain(g, 211, 400, 0.04); vignette(g, 0.3)
}

// VELOCITY SMEAR: a blade-shaped slab stretched into a long directional smear, over converging speed lines.
ARTWORK['velocity-smear'] = (g, p) => {
  base(g, p, 0.3)
  const r = seeded(222)
  const vp = [470, 78]
  for (let i = 0; i < 90; i++) { const a = Math.PI * (0.55 + r() * 0.9); const l0 = 60 + r() * 120; const l1 = l0 + 80 + r() * 260; line(g, vp[0] + Math.cos(a) * l0, vp[1] + Math.sin(a) * l0, vp[0] + Math.cos(a) * l1, vp[1] + Math.sin(a) * l1, rgba(r() > 0.7 ? p.accent : p.secondary, 0.1 + r() * 0.3), 0.5 + r() * 1.2) }
  const blade = (x, y) => [[x - 12, y - 44], [x + 78, y - 26], [x + 78, y + 30], [x - 12, y + 46]]
  const N = 64
  for (let k = N; k >= 1; k--) {
    const t = k / N; fillPoly(g, blade(418 - k * 8.2, 96 + k * 2.1), rgba(t > 0.5 ? p.secondary : p.dominant, 0.45 * Math.pow(1 - t, 1.6)))
  }
  for (let i = 0; i < 70; i++) { const y = 30 + r() * 190; const x1 = 160 + r() * 330; const l = 40 + r() * 260; line(g, x1, y, x1 - l, y + l * 0.255, rgba(i % 3 ? p.dominant : p.accent, 0.1 + r() * 0.5), 0.6 + r() * 1.8) }
  const head = blade(418, 96)
  glow(g, p.dominant, 18, () => fillPoly(g, head, lin(g, 400, 50, 500, 140, [[0, p.highlight], [0.5, p.dominant], [1, p.shadow]])))
  strokePts(g, head, rgba(p.highlight, 0.9), 1.4, true)
  grain(g, 223, 500, 0.05); vignette(g, 0.4)
}

// VIRTUAL BACKDROP: a dark foreground pillar in front of a replacement dusk landscape; the keyed-out side still shows transparency checks.
ARTWORK['virtual-backdrop'] = (g, p) => {
  const sky = lin(g, 0, 0, 0, H, [[0, '#1c2f66'], [0.55, '#6c7fc4'], [0.78, p.secondary], [1, '#ffd9c2']])
  g.fillStyle = sky; g.fillRect(0, 0, W, H)
  glow(g, p.secondary, 30, () => { g.beginPath(); g.arc(346, 150, 46, 0, TAU); g.fillStyle = rgba(p.highlight, 0.95); g.fill() })
  const layers = [[150, 0.012, 0.8, '#5a6ea8'], [182, 0.02, 1.4, '#3b4a82'], [214, 0.03, 2.2, '#1f2a55'], [246, 0.045, 3.1, '#0f1632']]
  layers.forEach(([y0, f, ph, col], li) => { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 4) g.lineTo(x, y0 + Math.sin(x * f + ph) * 16 + Math.sin(x * f * 2.3 + li) * 7); g.lineTo(W, H); g.closePath(); g.fillStyle = col; g.fill() })
  g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(158, 0); g.lineTo(120, H); g.lineTo(0, H); g.closePath(); g.clip()
  g.fillStyle = '#14181d'; g.fillRect(0, 0, W, H)
  for (let y = 0; y < H; y += 14) for (let x = 0; x < 170; x += 14) if (((x + y) / 14) % 2 === 0) { g.fillStyle = '#242a31'; g.fillRect(x, y, 14, 14) }
  g.restore()
  glow(g, p.dominant, 8, () => line(g, 158, 0, 120, H, rgba(p.dominant, 0.95), 1.6))
  g.beginPath(); g.moveTo(98, H + 10); g.lineTo(98, 78); g.arc(160, 78, 62, Math.PI, 0); g.lineTo(222, H + 10); g.closePath()
  g.fillStyle = lin(g, 98, 0, 222, 0, [[0, '#04060b'], [1, '#121827']]); g.fill()
  glow(g, p.secondary, 12, () => { g.beginPath(); g.moveTo(222, H); g.lineTo(222, 78); g.arc(160, 78, 62, 0, -Math.PI * 0.62, true); g.strokeStyle = rgba(p.accent, 0.95); g.lineWidth = 2.2; g.stroke() })
  grain(g, 233, 500, 0.04); vignette(g, 0.3)
}

// X-RAY: overlapping capsules with internal ribs, rendered as a negative: light on dark, inverted where they overlap.
ARTWORK['x-ray'] = (g, p) => {
  base(g, p, 0.1)
  for (let i = 0; i < 18; i++) line(g, 0, i * 16, W, i * 16 + 8, rgba(p.secondary, 0.07), 1)
  const capsule = (cx, cy, L, T, rot) => { g.save(); g.translate(cx, cy); g.rotate(rot); g.beginPath(); g.roundRect(-L / 2, -T / 2, L, T, T / 2); return () => g.restore() }
  const ribs = (L, T, color, alpha) => {
    for (let i = -9; i <= 9; i++) { const x = (i * L) / 20; g.beginPath(); g.moveTo(x, -T * 0.4); g.quadraticCurveTo(x + 14, 0, x, T * 0.4); g.strokeStyle = color; g.globalAlpha = alpha; g.lineWidth = i % 3 === 0 ? 1.8 : 0.9; g.stroke() }
    g.globalAlpha = alpha; g.beginPath(); g.moveTo(-L * 0.46, 0); g.lineTo(L * 0.46, 0); g.strokeStyle = color; g.lineWidth = 1.2; g.stroke(); g.globalAlpha = 1
  }
  let done = capsule(240, 128, 430, 150, -0.34)
  g.fillStyle = rgba(p.dominant, 0.82); g.fill(); g.clip(); ribs(430, 150, '#0a1014', 0.65)
  for (let k = -2; k <= 2; k++) { g.beginPath(); g.arc(k * 80, 0, 22, 0, TAU); g.strokeStyle = '#0a1014'; g.globalAlpha = 0.6; g.lineWidth = 1.4; g.stroke(); g.globalAlpha = 1 }
  done()
  g.save(); g.globalCompositeOperation = 'difference'
  done = capsule(212, 144, 360, 120, 0.2); g.fillStyle = rgba(p.dominant, 0.9); g.fill(); g.clip(); ribs(360, 120, p.dominant, 0.7)
  done(); g.restore()
  g.globalCompositeOperation = 'source-over'
  glow(g, p.accent, 10, () => { const d = capsule(240, 128, 430, 150, -0.34); g.strokeStyle = rgba(p.highlight, 0.95); g.lineWidth = 1.6; g.stroke(); d() })
  const d2 = capsule(212, 144, 360, 120, 0.2); g.strokeStyle = rgba(p.accent, 0.6); g.lineWidth = 1; g.stroke(); d2()
  grain(g, 244, 500, 0.05); vignette(g, 0.35)
}

export const HEADLINER_ARTWORK_IDS = Object.keys(ARTWORK)

/** Draws one preset's artwork onto a context already scaled to the 480x270 logical space. */
export function drawHeadlinerArtwork(id, g) {
  const draw = ARTWORK[id]
  if (!draw) throw new Error(`No Headliner artwork authored for preset "${id}"`)
  g.save()
  draw(g, PALETTES[id])
  g.restore()
}

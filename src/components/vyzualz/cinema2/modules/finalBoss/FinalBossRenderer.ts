import { FULLSCREEN_VERT_SRC } from '../../../react/shaders/runtime/FullscreenPass'
import { ShaderCompiler } from '../../../react/shaders/runtime/ShaderCompiler'
import { ShaderProgram } from '../../../react/shaders/runtime/ShaderProgram'
import { FINAL_BOSS_ANCHORS } from './FinalBossCombat'
import { FINAL_BOSS_HERO_NAME_MATRICES, finalBossHeroName, finalBossHeroNameLayout } from './FinalBossHeroName'
import { FINAL_BOSS_HUD_LAYOUT } from './FinalBossHud'
import { FINAL_BOSS_FLASH_MAX_ALPHA, type FinalBossPresentationFrame } from './FinalBossPresentation'
import {
  FINAL_BOSS_GLYPH_ADVANCE,
  FINAL_BOSS_PACKED_GLYPHS,
  FINAL_BOSS_WORD_KIND_INDEX,
  FINAL_BOSS_TYPOGRAPHY,
  ITALIC_SHEAR,
  finalBossGlyphIndex,
} from './FinalBossTypography'
import {
  FINAL_BOSS_ARTBOARD,
  FINAL_BOSS_ART_UNITS_PER_LOGICAL,
  FINAL_BOSS_MAX_PARTICLES,
  type FinalBossColor,
  type FinalBossColorKey,
  type FinalBossControls,
  type FinalBossPose,
} from './FinalBossDomain'

/** A GLSL float literal. The anchors below come from FinalBossCombat, so a socket in the simulation is exactly where this shader draws. */
const glsl = (value: number): string => (Number.isInteger(value) ? value.toFixed(1) : String(value))
const glslVec2 = (point: { readonly x: number; readonly y: number }): string => `vec2(${glsl(point.x)}, ${glsl(point.y)})`
/** Particle shards arrive packed four to a mat4 (one shard per column), so forty-eight shards need twelve uniforms. */
const PARTICLE_MATRICES = FINAL_BOSS_MAX_PARTICLES / 4
/** At most this many impact words are drawn at once: one hero and two minor words. */
const LABEL_SLOTS = FINAL_BOSS_TYPOGRAPHY.maxHero + FINAL_BOSS_TYPOGRAPHY.maxMinor
const glslInts = (values: readonly number[]): string => values.map(value => String(value)).join(', ')
const glslGlyphArray = (name: string, values: readonly number[]): string => `const int ${name}[${values.length}] = int[${values.length}](${glslInts(values)});`
const glslText = (name: string, text: string): string => glslGlyphArray(name, [...text].map(char => finalBossGlyphIndex(char)))
const HUD = FINAL_BOSS_HUD_LAYOUT
const FINAL_BOSS_FLASH_SHADER_CAP = FINAL_BOSS_FLASH_MAX_ALPHA.toFixed(3)

/**
 * Procedural arcade renderer. Every shape is a signed-distance primitive drawn back to front in one fullscreen pass on the artboard, in art units
 * (the 1600 x 900 grid of the approved reference renderings). Flat color blocks with two or three shade levels and thin outlines; the only soft
 * shapes are the local glows. The render never mutates state and never reads audio.
 */
export const FINAL_BOSS_FRAGMENT_SOURCE = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_ambient;
uniform vec3 u_bg;
uniform vec3 u_panel;
uniform vec3 u_player;
uniform vec3 u_boss;
uniform vec3 u_platform;
uniform vec3 u_impact;
uniform float u_intensity;
uniform float u_glow;
uniform float u_impactStrength;
uniform float u_scanlines;
uniform float u_platformDetail;
uniform float u_backgroundDetail;
uniform float u_beamWidth;
uniform float u_playerScale;
uniform float u_bossScale;
uniform vec2 u_shake;
uniform float u_bob;
uniform float u_lift;
uniform float u_playerTravel;
uniform vec2 u_bossOffset;
uniform vec4 u_heroName;
${Array.from({ length: FINAL_BOSS_HERO_NAME_MATRICES }, (_, index) => `uniform mat4 u_heroG${index};`).join('\n')}
uniform float u_charge;
uniform float u_build;
uniform float u_buildTime;
uniform float u_recoil;
uniform float u_beam;
uniform float u_counter;
uniform float u_ring;
uniform float u_counterRing;
uniform float u_bossGlow;
uniform float u_plateGlow;
uniform float u_plateKick;
uniform float u_plateAngle;
uniform float u_plateWobble;
uniform float u_pillarLit;
uniform float u_platformPulse;
uniform vec3 u_proj0;
uniform vec3 u_proj1;
uniform vec4 u_shot0;
uniform vec4 u_shot1;
uniform vec4 u_shot2;
uniform float u_armor;
uniform float u_defeat;
uniform vec2 u_nozzle;
uniform vec2 u_shield;
uniform float u_arenaScale;
uniform vec3 u_flash;
uniform float u_trail;
uniform float u_trace;
uniform float u_drift;
uniform float u_sweep;
uniform float u_ui;
uniform vec4 u_hud;
uniform vec4 u_hud2;
uniform vec4 u_comboA;
uniform vec4 u_comboG;
uniform vec3 u_hPlate;
uniform vec3 u_hText;
uniform vec3 u_hShadow;
uniform vec3 u_hFill;
uniform vec3 u_hDelay;
uniform vec3 u_hCharge;
uniform vec3 u_hCombo;
uniform vec3 u_wHit;
uniform vec3 u_wShield;
uniform vec3 u_wCombo;
uniform vec3 u_wCritical;
uniform vec3 u_wKo;
${Array.from({ length: LABEL_SLOTS }, (_, index) => `uniform vec4 u_lA${index};\nuniform vec4 u_lB${index};\nuniform mat4 u_lG${index};`).join('\n')}
${Array.from({ length: PARTICLE_MATRICES }, (_, index) => `uniform mat4 u_pm${index};`).join('\n')}
out vec4 outColor;

const float ART_PER_LOGICAL = ${FINAL_BOSS_ART_UNITS_PER_LOGICAL.toFixed(6)};
const float PI = 3.14159265;
const vec2 PLAYER_ORIGIN = ${glslVec2(FINAL_BOSS_ANCHORS.player)};
const vec2 BOSS_CENTER = ${glslVec2(FINAL_BOSS_ANCHORS.boss)};
const vec2 COUNTER_ORIGIN = ${glslVec2(FINAL_BOSS_ANCHORS.counterOrigin)};
const vec2 BEAM_END = ${glslVec2(FINAL_BOSS_ANCHORS.beamEndOffset)};
float aaw = 1.0;
float lpx = 1.0;

float hash11(float p) { return fract(sin(p * 127.1 + 31.7) * 43758.5453); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float cov(float d) { return 1.0 - smoothstep(-aaw, aaw, d); }
void paint(inout vec3 col, float d, vec3 c) { col = mix(col, c, cov(d)); }
void paintA(inout vec3 col, float d, vec3 c, float a) { col = mix(col, c, cov(d) * a); }
float sdBox(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float sdRBox(vec2 p, vec2 c, vec2 h, float r) { return sdBox(p, c, h - r) - r; }
float sdSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0); return length(pa - ba * h); }
// Pointy-top regular hexagon with circumradius r.
float sdHex(vec2 p, float r) {
  float ir = r * 0.8660254;
  vec2 q = abs(vec2(p.y, p.x));
  const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
  q -= 2.0 * min(dot(k.xy, q), 0.0) * k.xy;
  q -= vec2(clamp(q.x, -k.z * ir, k.z * ir), ir);
  return length(q) * sign(q.y);
}
vec3 shade(vec3 c, float k) { return c * k; }
float glowAt(float d, float size) { return exp(-(d * d) / max(size * size, 1.0)); }

// ── Lettering: the 5 x 7 bitmap font of FinalBossTypography, packed as two integers per glyph ──────
${glslGlyphArray('GLYPH_LO', FINAL_BOSS_PACKED_GLYPHS.map(glyph => glyph.lo))}
${glslGlyphArray('GLYPH_HI', FINAL_BOSS_PACKED_GLYPHS.map(glyph => glyph.hi))}
${glslText('TITLE_TEXT', HUD.title.text)}
${glslText('TAG_TEXT', HUD.tag.text)}
const float GLYPH_ADVANCE = ${glsl(FINAL_BOSS_GLYPH_ADVANCE)};
const float SHEAR = ${ITALIC_SHEAR};

float inkBit(int g, int col, int row) {
  if (g <= 0 || col < 0 || col > 4 || row < 0 || row > 6) return 0.0;
  int bits = row < 4 ? GLYPH_LO[g] : GLYPH_HI[g];
  int at = (row < 4 ? row : row - 4) * 5 + col;
  return float((bits >> at) & 1);
}
// Coverage of one glyph at q (font cells inside its box), antialiased on the cell edges. aa is a pixel in cells.
float glyphCov(int g, vec2 q, float aa) {
  if (g <= 0) return 0.0;
  ivec2 c = ivec2(floor(q));
  vec2 f = q - vec2(c);
  float here = inkBit(g, c.x, c.y);
  float d = 1.0;
  if (inkBit(g, c.x - 1, c.y) != here) d = min(d, f.x);
  if (inkBit(g, c.x + 1, c.y) != here) d = min(d, 1.0 - f.x);
  if (inkBit(g, c.x, c.y - 1) != here) d = min(d, f.y);
  if (inkBit(g, c.x, c.y + 1) != here) d = min(d, 1.0 - f.y);
  float edge = 0.5 + 0.5 * smoothstep(0.0, aa, d);
  return here > 0.5 ? edge : 1.0 - edge;
}
// Which glyph box a point of a text falls in, with the italic lean applied. p is in logical units from the text's top-left.
bool textLocal(vec2 p, float cell, int count, out int k, out vec2 q) {
  p.x -= (7.0 * cell - p.y) * SHEAR;
  vec2 u = p / cell;
  k = int(floor((u.x + 0.5) / GLYPH_ADVANCE));
  q = vec2(u.x - GLYPH_ADVANCE * float(k), u.y);
  return k >= 0 && k < count && u.y > -0.5 && u.y < 7.5;
}
float titleCov(vec2 p, float cell, float aa) {
  int k; vec2 q;
  if (!textLocal(p, cell, 10, k, q)) return 0.0;
  return glyphCov(TITLE_TEXT[k], q, aa);
}
float tagCov(vec2 p, float cell, float aa) {
  int k; vec2 q;
  if (!textLocal(p, cell, 7, k, q)) return 0.0;
  return glyphCov(TAG_TEXT[k], q, aa);
}
float comboCov(vec2 p, float cell, int count, float aa) {
  int k; vec2 q;
  if (!textLocal(p, cell, count, k, q)) return 0.0;
  return glyphCov(int(u_comboG[k] + 0.5), q, aa);
}
float wordCov(mat4 chars, vec2 p, float cell, int count, float aa) {
  int k; vec2 q;
  if (!textLocal(p, cell, count, k, q)) return 0.0;
  return glyphCov(int(chars[k / 4][k - (k / 4) * 4] + 0.5), q, aa);
}
float textCells(int count) { return float(count) * GLYPH_ADVANCE - 1.0; }

float heroNameCov(vec2 p, float cell, float aa) {
  int k; vec2 q;
  if (!textLocal(p, cell, int(u_heroName.w + 0.5), k, q)) return 0.0;
  float g = 0.0;
${Array.from({ length: FINAL_BOSS_HERO_NAME_MATRICES }, (_, index) => `  ${index ? 'else ' : ''}if (k < ${(index + 1) * 16}) { int j = k - ${index * 16}; g = u_heroG${index}[j / 4][j - (j / 4) * 4]; }`).join('\n')}
  return glyphCov(int(g + 0.5), q, aa);
}
float sweepBand(float x) {
  if (u_sweep < 0.0) return 0.0;
  return smoothstep(210.0, 0.0, abs(x - mix(107.0, 1440.0, u_sweep)));
}

// ── Background ────────────────────────────────────────────────────────────────────────────────────
const vec4 TOWERS[11] = vec4[11](
  vec4(33.0, 80.0, 133.0, 575.0), vec4(183.0, 108.0, 262.0, 575.0), vec4(412.0, 200.0, 515.0, 575.0), vec4(540.0, 250.0, 640.0, 575.0),
  vec4(665.0, 146.0, 765.0, 575.0), vec4(792.0, 100.0, 892.0, 575.0), vec4(918.0, 335.0, 990.0, 575.0), vec4(1172.0, 85.0, 1272.0, 575.0),
  vec4(1470.0, 108.0, 1523.0, 575.0), vec4(1550.0, 365.0, 1600.0, 575.0), vec4(-20.0, 320.0, 10.0, 575.0)
);

void background(inout vec3 col, vec2 a) {
  float bd = u_backgroundDetail;
  vec3 towerBody = mix(u_bg, u_panel, 0.62);
  vec3 windowColor = mix(u_impact * vec3(1.0, 0.45, 0.25), u_boss, 0.25);
  for (int i = 0; i < 11; i++) {
    vec4 t = TOWERS[i];
    float body = sdBox(a, (t.xy + t.zw) * 0.5, (t.zw - t.xy) * 0.5);
    paint(col, body, towerBody);
    // Faint outlines of the same towers drift slowly (Background Detail decides how visible); they stand still at Motion zero or at a rest.
    paintA(col, abs(sdBox(a + vec2(u_drift, 0.0), (t.xy + t.zw) * 0.5, (t.zw - t.xy) * 0.5 + vec2(10.0, 8.0))) - 1.2, mix(u_panel, u_player, 0.35), 0.1 + 0.18 * bd);
    paint(col, sdBox(a, vec2(t.z - 6.0, (t.y + t.w) * 0.5), vec2(6.0, (t.w - t.y) * 0.5)), shade(towerBody, 0.78));
    // Window dashes: a fixed authored pattern; Background Detail decides how many are lit and how bright.
    float rowH = 66.0;
    float row = floor((a.y - t.y - 26.0) / rowH);
    float rowLocal = (a.y - t.y - 26.0) - row * rowH;
    float key = float(i) * 17.0 + row;
    float lit = step(hash11(key), 0.25 + bd * 0.75) * step(0.0, row) * step(a.y, t.w - 30.0);
    paintA(col, sdBox(vec2(a.x, rowLocal), vec2(t.x + 26.0, 3.0), vec2(8.0, 3.0)), windowColor, lit * (0.45 + bd * 0.5));
    float line = step(hash11(float(i) * 5.0 + 2.0), 0.35 + bd * 0.65);
    paintA(col, sdBox(a, vec2(t.x + 70.0, t.y + 190.0), vec2(1.6, 150.0)), shade(u_boss, 0.55), line * (0.3 + bd * 0.4));
  }
}

void scaffolding(inout vec3 col, vec2 a) {
  vec3 steel = mix(u_panel, vec3(0.30, 0.37, 0.50), 0.55);
  vec3 steelDark = shade(steel, 0.72);
  // Thin diagonal braces behind the poles.
  paintA(col, sdSeg(a, vec2(0.0, 260.0), vec2(70.0, 340.0)) - 1.6, steelDark, 0.9);
  paintA(col, sdSeg(a, vec2(238.0, 252.0), vec2(300.0, 330.0)) - 1.6, steelDark, 0.9);
  paintA(col, sdSeg(a, vec2(640.0, 252.0), vec2(700.0, 330.0)) - 1.6, steelDark, 0.9);
  paintA(col, sdSeg(a, vec2(1075.0, 252.0), vec2(1130.0, 320.0)) - 1.6, steelDark, 0.9);
  paintA(col, sdSeg(a, vec2(1500.0, 252.0), vec2(1570.0, 320.0)) - 1.6, steelDark, 0.9);
  paintA(col, sdSeg(a, vec2(1030.0, 540.0), vec2(970.0, 590.0)) - 1.6, steelDark, 0.9);
  paintA(col, sdSeg(a, vec2(600.0, 536.0), vec2(650.0, 600.0)) - 1.6, steelDark, 0.9);
  // Horizontal beams and the thin railing above the upper one.
  paint(col, sdBox(a, vec2(800.0, 245.0), vec2(790.0, 7.0)), steel);
  paint(col, sdBox(a, vec2(800.0, 252.0), vec2(790.0, 1.5)), steelDark);
  paint(col, sdBox(a, vec2(800.0, 221.0), vec2(790.0, 1.8)), steelDark);
  float ticks = abs(fract((a.x - 12.0) / 90.0) - 0.5) * 90.0;
  paintA(col, sdBox(vec2(ticks, a.y), vec2(0.0, 232.0), vec2(1.2, 11.0)), steelDark, step(a.y, 245.0) * step(221.0, a.y));
  paint(col, sdBox(a, vec2(800.0, 529.0), vec2(790.0, 7.0)), steel);
  paint(col, sdBox(a, vec2(800.0, 504.0), vec2(790.0, 1.6)), steelDark);
  // Poles with a darker right face.
  const vec2 POLES[4] = vec2[4](vec2(141.0, 167.0), vec2(557.0, 582.0), vec2(1018.0, 1043.0), vec2(1424.0, 1458.0));
  for (int i = 0; i < 4; i++) {
    vec2 p = POLES[i];
    paint(col, sdBox(a, vec2((p.x + p.y) * 0.5, 450.0), vec2((p.y - p.x) * 0.5, 415.0)), steel);
    paint(col, sdBox(a, vec2(p.y - 5.0, 450.0), vec2(5.0, 415.0)), steelDark);
  }
  paint(col, sdBox(a, vec2(203.0, 450.0), vec2(2.6, 330.0)), steelDark);
  paint(col, sdBox(a, vec2(1049.0, 400.0), vec2(1.8, 300.0)), steelDark);
  paint(col, sdBox(a, vec2(1468.0, 400.0), vec2(2.0, 320.0)), steelDark);
  // Hanging junction boxes.
  paint(col, sdBox(a, vec2(205.0, 207.0), vec2(11.0, 14.0)), steelDark);
  paint(col, sdBox(a, vec2(1343.0, 207.0), vec2(11.0, 14.0)), steelDark);
}

void fan(inout vec3 col, vec2 a, vec2 c) {
  vec3 ring = shade(mix(u_panel, vec3(0.30, 0.37, 0.50), 0.5), 0.9);
  vec3 hub = shade(mix(u_impact, vec3(0.8, 0.25, 0.1), 0.55), 0.78);
  vec2 p = a - c;
  paintA(col, length(p) - 66.0, shade(u_bg, 1.15), 0.85);
  paint(col, abs(length(p) - 65.0) - 5.0, ring);
  float ang = atan(p.y, p.x) - u_ambient * 0.35;
  float spoke = abs(fract(ang / (PI * 0.25) + 0.5) - 0.5) * length(p) * PI * 0.25;
  paintA(col, spoke - 2.0, ring, step(length(p), 62.0));
  paint(col, length(p) - 17.0, hub);
}

void pillars(inout vec3 col, vec2 a) {
  vec3 body = mix(u_bg, u_panel, 1.15);
  vec3 face = shade(body, 1.35);
  vec3 windowColor = mix(u_impact, vec3(1.0, 0.82, 0.38), 0.4);
  vec3 barBase = mix(u_impact * vec3(0.84, 0.31, 0.11), u_boss, 0.2);
  vec3 barLit = mix(u_impact, vec3(1.0, 0.86, 0.45), 0.35);
  const vec4 PILLARS[3] = vec4[3](vec4(217.0, 310.0, 244.0, 279.0), vec4(655.0, 748.0, 685.0, 719.0), vec4(1323.0, 1432.0, 1368.0, 1405.0));
  const vec2 BARS[3] = vec2[3](vec2(511.0, 680.0), vec2(511.0, 732.0), vec2(511.0, 728.0));
  for (int i = 0; i < 3; i++) {
    vec4 p = PILLARS[i];
    float cx = (p.x + p.y) * 0.5, hw = (p.y - p.x) * 0.5;
    paint(col, sdBox(a, vec2(cx, 591.0), vec2(hw, 189.0)), body);
    paint(col, sdBox(a, vec2(p.y - 7.0, 591.0), vec2(7.0, 189.0)), shade(body, 0.78));
    paint(col, sdBox(a, vec2(p.x + 3.0, 591.0), vec2(3.0, 189.0)), face);
    paint(col, sdBox(a, vec2(cx, 474.0), vec2(hw - 6.0, 15.0)), shade(windowColor, 0.96 + u_pillarLit * 0.04));
    float lit = clamp(0.28 + max(u_pillarLit, sweepBand(cx)) * 0.72 * (0.35 + u_intensity * 0.65), 0.0, 1.0);
    float barW = (p.w - p.z) * 0.5, barC = (p.z + p.w) * 0.5;
    vec2 bar = BARS[i];
    float barD = sdBox(a, vec2(barC, (bar.x + bar.y) * 0.5), vec2(barW, (bar.y - bar.x) * 0.5));
    paint(col, barD, mix(barBase, barLit, lit));
    paintA(col, abs(barD + 3.0) - 2.0, barLit, smoothstep(0.35, 1.0, lit));
  }
}

void lavaLine(inout vec3 col, vec2 a) {
  vec3 orange = u_impact * vec3(0.95, 0.5, 0.18);
  vec3 yellow = mix(u_impact, vec3(1.0, 0.85, 0.4), 0.15);
  float seg = fract((a.x - 35.0) / 150.0);
  vec3 c = mix(orange, yellow, step(seg, 0.34));
  paint(col, sdBox(a, vec2(800.0, 785.0), vec2(820.0, 7.5)), c);
  // A soft rise of heat above the line; Background Detail decides how much.
  col += orange * 0.12 * u_backgroundDetail * exp(-max(778.0 - a.y, 0.0) / 28.0) * step(a.y, 778.0);
  paintA(col, sdBox(a, vec2(800.0, 842.0), vec2(820.0, 49.0)), shade(u_bg, 0.55), 1.0);
}

// ── Platforms ─────────────────────────────────────────────────────────────────────────────────────
void platform(inout vec3 col, vec2 a, float x0, float x1, float topY, float frontH, vec3 accent, int slits, float slitStart, float slitStep, vec2 legs0, vec2 legs1, float lit) {
  vec3 top = mix(u_platform, vec3(1.0), 0.06);
  vec3 front = mix(u_bg, u_panel, 1.0) * 0.82;
  float pd = u_platformDetail;
  vec3 steel = shade(mix(u_panel, vec3(0.30, 0.37, 0.50), 0.5), 0.8);
  float cx = (x0 + x1) * 0.5, hw = (x1 - x0) * 0.5;
  // Legs and braces first, so the slab covers their tops.
  paint(col, sdBox(a, vec2((legs0.x + legs0.y) * 0.5, topY + frontH + 85.0), vec2((legs0.y - legs0.x) * 0.5, 85.0)), steel);
  paint(col, sdBox(a, vec2((legs1.x + legs1.y) * 0.5, topY + frontH + 85.0), vec2((legs1.y - legs1.x) * 0.5, 85.0)), steel);
  paint(col, sdBox(a, vec2(legs0.y - 6.0, topY + frontH + 85.0), vec2(6.0, 85.0)), shade(steel, 0.75));
  paint(col, sdBox(a, vec2(legs1.y - 6.0, topY + frontH + 85.0), vec2(6.0, 85.0)), shade(steel, 0.75));
  paintA(col, sdSeg(a, vec2(legs0.y - 10.0, topY + frontH + 6.0), vec2(legs0.y + 52.0, topY + frontH + 92.0)) - 2.6, shade(steel, 0.85), smoothstep(0.1, 0.4, pd));
  paintA(col, sdSeg(a, vec2(legs1.x + 10.0, topY + frontH + 6.0), vec2(legs1.x + 55.0, topY + frontH + 86.0)) - 2.6, shade(steel, 0.85), smoothstep(0.1, 0.4, pd));
  // Slab: lit top plane, dark front face, accent line under the lip.
  paint(col, sdBox(a, vec2(cx, topY + frontH * 0.5 + 7.0), vec2(hw - 2.0, frontH * 0.5)), front);
  paint(col, sdBox(a, vec2(cx, topY + 7.0), vec2(hw, 7.0)), top);
  paint(col, sdBox(a, vec2(x0 + 18.0, topY + 5.0), vec2(14.0, 4.0)), mix(top, vec3(1.0), 0.15));
  paint(col, sdBox(a, vec2(cx, topY + 16.5), vec2(hw - 2.0, 1.6)), accent * (0.7 + 0.3 * lit));
  for (int i = 0; i < 9; i++) {
    float on = step(float(i) + 0.5, float(slits));
    float sx = slitStart + float(i) * slitStep;
    vec3 slitC = accent * (0.75 + 0.25 * pd + 0.25 * lit);
    paintA(col, sdBox(a, vec2(sx, topY + frontH - 17.0), vec2(15.0, 3.5)), slitC, on);
  }
  // Seam lines and rivets only appear with Platform Detail.
  for (int i = 0; i < 3; i++) paintA(col, sdBox(a, vec2(slitStart + slitStep * (1.5 + float(i) * 2.0), topY + frontH * 0.5 + 8.0), vec2(1.0, frontH * 0.5 - 6.0)), shade(front, 0.6), smoothstep(0.45, 0.75, pd));
}

// ── Characters ────────────────────────────────────────────────────────────────────────────────────
// The muzzle tip and the shield point come from the encounter snapshot (FinalBossCombat.finalBossSockets), not from this shader.
vec2 bossCore() { return BOSS_CENTER + u_bossOffset * u_bossScale; }

void player(inout vec3 col, vec2 a) {
  float s = u_playerScale;
  vec2 origin = PLAYER_ORIGIN + vec2(u_playerTravel, -u_lift) * s;
  vec2 p = (a - origin) / s;
  float aaLocal = aaw;
  vec3 cyan = u_player;
  vec3 cyanDark = shade(u_player, 0.36);
  vec3 bodyDark = mix(u_bg, u_player, 0.1) * 0.9;
  vec3 steelGrey = vec3(0.42, 0.46, 0.55);
  // Soft glow behind the robot outline.
  paintA(col, sdRBox(p, vec2(0.0, -82.0 + u_bob), vec2(46.0, 36.0), 14.0) - 8.0, cyan, 0.05 + u_glow * 0.22);
  // Tracks and wheels stay planted; only the body bobs.
  paint(col, sdRBox(p, vec2(0.0, -17.0), vec2(64.0, 17.0), 11.0), vec3(0.07, 0.09, 0.13));
  paint(col, abs(sdRBox(p, vec2(0.0, -17.0), vec2(64.0, 17.0), 11.0)) - 1.4, shade(cyan, 0.5));
  for (int i = 0; i < 6; i++) paint(col, length(p - vec2(-45.0 + float(i) * 18.0, -13.0)) - 8.0, mix(steelGrey, cyan, 0.15));
  // Torso.
  vec2 b = p + vec2(0.0, u_bob);
  paint(col, sdRBox(b, vec2(0.0, -48.0), vec2(31.0, 14.0), 5.0), mix(cyanDark, cyan, 0.3));
  paint(col, abs(sdRBox(b, vec2(0.0, -48.0), vec2(31.0, 14.0), 5.0)) - 1.6, cyan);
  // Head: dark faceplate inside a bright border, two pill eyes, antenna.
  float head = sdRBox(b, vec2(0.0, -86.0), vec2(42.0, 33.0), 13.0);
  paint(col, head, cyan);
  paint(col, head + 4.5, bodyDark);
  paint(col, sdRBox(b, vec2(0.0, -86.0), vec2(34.0, 25.0), 9.0), vec3(0.06, 0.09, 0.14));
  vec3 eye = mix(vec3(0.9, 0.98, 1.0), cyan, 0.15);
  paint(col, sdRBox(b, vec2(-14.0, -88.0), vec2(3.6, 10.0), 3.4), eye);
  paint(col, sdRBox(b, vec2(11.0, -88.0), vec2(3.6, 10.0), 3.4), eye);
  paint(col, sdSeg(b, vec2(-26.0, -118.0), vec2(-31.0, -140.0)) - 1.4, cyan);
  paint(col, length(b - vec2(-31.0, -141.0)) - 4.4, cyan);
  // Arm and cannon: grey barrel, outlined cyan muzzle that brightens with charge.
  vec2 arm = p + vec2(u_recoil * 8.0, u_bob * 0.6);
  paint(col, sdRBox(arm, vec2(50.0, -61.0), vec2(22.0, 14.0), 5.0), steelGrey);
  paint(col, sdRBox(arm, vec2(50.0, -66.0), vec2(22.0, 4.0), 2.0), shade(steelGrey, 1.25));
  float muzzle = sdRBox(arm, vec2(89.0, -62.0), vec2(24.0, 19.0), 9.0);
  paint(col, muzzle, cyan);
  paint(col, muzzle + 3.4, mix(vec3(0.07, 0.11, 0.17), cyan, 0.45 + 0.4 * u_charge));
  paint(col, length(arm - vec2(106.0, -62.0)) - (3.4 + 3.0 * u_charge), vec3(0.93, 0.99, 1.0));
}

void bossBody(inout vec3 col, vec2 a) {
  float s = u_bossScale;
  vec2 p = (a - bossCore()) / s;
  vec3 dark = mix(u_bg, u_boss, 0.5);
  // Armor stage (0 full, 1 exposed, 2 critical) and defeat (0..1). A damaged boss burns hotter; a defeated one goes dark but stays recognizable.
  float armor = clamp(u_armor, 0.0, 2.0);
  float dft = clamp(u_defeat, 0.0, 1.0);
  float glow = clamp(u_bossGlow + u_build * 0.65 + 0.14 * armor * (1.0 - dft), 0.0, 1.0);
  // Armor plates orbit the hull; kicked outward by an impact, brightened by activity.
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float wobble = u_plateWobble * (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0);
    float ang = radians(-66.0) + fi * PI / 3.0 + u_plateAngle + wobble;
    // Plates break away by stage: two at exposed, four at critical, all six drift off at defeat, never further than a bounded offset.
    float away = 0.0;
    if (armor >= 1.0 && (i == 1 || i == 4)) away = 1.0;
    if (armor >= 2.0 && (i == 0 || i == 3)) away = 1.0;
    float drift = away * 26.0 + dft * (46.0 + 14.0 * hash11(fi + 3.0));
    ang += (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0) * (away * 0.1 + dft * 0.16);
    float radius = 190.0 + u_plateKick + drift;
    vec2 pc = vec2(cos(ang), sin(ang)) * radius;
    vec2 q = rot(-(ang + PI * 0.5)) * (p - pc);
    float plate = sdRBox(q, vec2(0.0), vec2(48.0, 21.0), 10.0);
    vec3 plateColor = mix(mix(u_bg, u_boss, 0.46), u_boss, clamp(u_plateGlow * 0.9 + 0.12, 0.0, 1.0));
    plateColor = mix(plateColor, mix(u_bg, u_boss, 0.3), clamp(away * 0.4 + dft * 0.55, 0.0, 1.0));
    paint(col, plate - 3.0, shade(plateColor, 0.55));
    paint(col, plate, plateColor);
    paint(col, sdRBox(q, vec2(0.0), vec2(31.0, 2.6), 1.3), mix(shade(plateColor, 1.28), vec3(1.0, 0.62, 0.62), u_plateGlow * 0.55));
    paintA(col, plate - 5.0, u_boss, u_plateGlow * u_glow * 0.5);
  }
  // Nested hexagonal hull: six clearly separated bands around a bright core.
  float fade = dft * 0.55;
  vec3 hullA = mix(mix(u_bg, u_boss, 0.52), u_bg, fade);
  vec3 hullB = mix(mix(u_bg, u_boss, 0.62), u_bg, fade);
  vec3 navy = mix(u_bg, u_panel, 0.95);
  vec3 redBand = mix(mix(u_bg, u_boss, 0.8), u_bg, fade);
  vec3 orangeBand = mix(mix(u_boss, u_impact, 0.28), u_bg, fade);
  vec3 coreOuter = mix(mix(u_impact, vec3(1.0, 0.8, 0.45), 0.2 + glow * 0.35), hullB, dft * 0.9);
  vec3 coreInner = mix(mix(coreOuter, vec3(1.0, 0.97, 0.85), 0.5 + glow * 0.5), hullA, dft * 0.9);
  paint(col, sdHex(p, 170.0) - 3.0, shade(hullA, 0.55));
  paint(col, sdHex(p, 170.0), hullA);
  paint(col, sdHex(p, 146.0), hullB);
  paint(col, sdHex(p, 119.0) - 2.0, shade(navy, 0.7));
  paint(col, sdHex(p, 119.0), navy);
  paint(col, sdHex(p, 101.0), redBand);
  paint(col, sdHex(p, 83.0), shade(navy, 0.85));
  paint(col, sdHex(p, 69.0), mix(orangeBand, vec3(1.0, 0.7, 0.4), glow * 0.35));
  // Hull cracks: two when the armor is exposed, four when it is critical. They glow in the impact color and go dark with the defeat.
  float crack = 1e4;
  if (armor >= 1.0) { crack = min(crack, sdSeg(p, vec2(48.0, -30.0), vec2(104.0, -98.0))); crack = min(crack, sdSeg(p, vec2(-52.0, 38.0), vec2(-112.0, 96.0))); }
  if (armor >= 2.0) { crack = min(crack, sdSeg(p, vec2(-40.0, -50.0), vec2(-96.0, -112.0))); crack = min(crack, sdSeg(p, vec2(50.0, 44.0), vec2(110.0, 90.0))); }
  paintA(col, crack - 1.7, mix(u_impact, vec3(1.0, 0.82, 0.55), 0.3), 0.9 * (1.0 - dft));
  paint(col, sdHex(p, 41.0), coreOuter);
  paint(col, sdHex(p, 25.0), coreInner);
  // Glow around the core, brighter while charging or hit; local and bounded.
  float r = length(p);
  col += u_impact * (0.04 + glow * 0.5) * (0.35 + u_glow * 1.3) * glowAt(r, 70.0 + glow * 40.0) * (0.4 + u_intensity * 0.6) * (1.0 - dft * 0.92);
}

// ── Effects ───────────────────────────────────────────────────────────────────────────────────────
void beamEffect(inout vec3 col, vec2 a, vec2 from, vec2 to, float amount, vec3 bodyColor, vec3 coreColor) {
  if (amount <= 0.001) return;
  vec2 d = to - from;
  float len = max(length(d), 1.0);
  vec2 dir = d / len;
  vec2 rel = a - from;
  float along = dot(rel, dir);
  float t = clamp(along / len, 0.0, 1.0);
  float across = length(rel - dir * clamp(along, 0.0, len));
  float width = mix(4.0, 16.0, u_beamWidth) * amount * mix(1.0, 0.62, t);
  float bright = 0.55 + u_intensity * 0.45;
  paintA(col, across - width * 1.7, bodyColor, 0.9 * bright);
  paintA(col, across - width * 0.7, coreColor, bright);
  // A travelling energy packet and a flared cannon discharge make each short shot read as a blast.
  float packet = fract(t - u_time * 3.5);
  float pulseWidth = width * (1.3 + 1.7 * (1.0 - smoothstep(0.0, 0.14, packet)));
  float segment = step(0.0, along) * step(along, len);
  paintA(col, across - pulseWidth, bodyColor, segment * 0.55 * bright);
  float flare = length(vec2(along * 0.55, dot(rel, vec2(-dir.y, dir.x))));
  paintA(col, flare - (18.0 + width * 1.5), bodyColor, 0.75 * min(amount, 1.0));
  paintA(col, flare - (8.0 + width * 0.7), coreColor, bright * min(amount, 1.0));
  col += bodyColor * 0.55 * u_glow * amount * glowAt(across, width * 5.0 + 8.0) * (0.3 + u_intensity * 0.7);
  // Short speed dashes travelling beside the beam.
  float lane = abs(across - width * 3.2);
  float dash = step(0.55, fract(along / 38.0 - u_time * 2.0)) * step(0.0, along) * step(along, len);
  paintA(col, lane - 1.0, bodyColor, dash * amount * 0.7 * step(0.0, dot(rel - dir * along, vec2(-dir.y, dir.x))));
}

void ringEffect(inout vec3 col, vec2 a, vec2 c, float progress, vec3 ringColor, vec3 warmColor) {
  if (progress < 0.0 || progress > 1.0) return;
  float e = 1.0 - pow(1.0 - progress, 3.0);
  float fade = (1.0 - progress) * (0.55 + u_impactStrength * 0.9);
  float radius = mix(18.0, 40.0 + 120.0 * u_impactStrength, e);
  vec2 p = a - c;
  paintA(col, abs(length(p) - radius) - mix(3.4, 1.1, progress), ringColor, clamp(fade, 0.0, 1.0));
  paintA(col, abs(length(p) - radius * 0.62) - mix(2.6, 0.8, progress), warmColor, clamp(fade * 0.9, 0.0, 1.0));
  // Fixed fan of small shards, flung outward and shrinking.
  for (int i = 0; i < 10; i++) {
    float fi = float(i);
    float ang = fi * (2.0 * PI / 10.0) + 0.3 * sin(fi * 2.1);
    vec2 dir = vec2(cos(ang), sin(ang));
    float start = radius * (0.85 + 0.1 * hash11(fi));
    float shardLen = mix(16.0, 4.0, progress) * (0.6 + 0.8 * hash11(fi + 9.0));
    paintA(col, sdSeg(p, dir * start, dir * (start + shardLen)) - 1.3, warmColor, clamp(fade * 1.3, 0.0, 1.0));
  }
}

void diamond(inout vec3 col, vec2 a, vec2 pos, vec2 to, float progress, vec3 c) {
  if (progress < 0.0 || progress > 1.0) return;
  vec2 dir = normalize(to - pos);
  vec2 perp = vec2(-dir.y, dir.x);
  float e = progress * progress * (3.0 - 2.0 * progress);
  vec2 q = a - pos;
  q = vec2(dot(q, dir), dot(q, perp));
  float trail = sdSeg(q, vec2(-70.0 * (0.4 + e) * u_trail, 0.0), vec2(-6.0, 0.0)) - 2.4;
  paintA(col, trail, c, 0.85 * (0.5 + u_intensity * 0.5) * min(1.0, u_trail * 4.0));
  float body = abs(q.x) * 0.56 + abs(q.y);
  paint(col, (body - 9.5) * 0.8, mix(c, vec3(1.0), 0.5));
  paintA(col, (body - 16.0) * 0.8, c, 0.3 + u_glow * 0.6);
}

// Shards of the strikes and the defeat: four to a matrix, each column (x, y, angle, life). A life of zero is an empty slot.
void shards(inout vec3 col, vec2 a, mat4 m) {
  vec3 warm = mix(u_impact, vec3(1.0), 0.35);
  for (int k = 0; k < 4; k++) {
    vec4 s = m[k];
    if (s.w <= 0.0) continue;
    vec2 d = a - s.xy;
    if (dot(d, d) > 900.0) continue;
    vec2 dir = vec2(cos(s.z), sin(s.z));
    float len = mix(3.0, 17.0, s.w);
    paintA(col, sdSeg(d, -dir * len * 0.5, dir * len * 0.5) - 1.5, warm, clamp(s.w * 1.4, 0.0, 1.0));
  }
}

vec3 sky(vec2 a) {
  vec3 top = shade(u_bg, 1.0);
  vec3 low = mix(u_bg, u_boss * 0.4 + vec3(0.02, 0.02, 0.05), 0.2);
  vec3 col = mix(top, low, smoothstep(0.0, 900.0, a.y));
  // A decorative waveform-like trace above the towers. Its height follows the resolved energy and it is not a readout of anything.
  float wave = sin(a.x * 0.021 + u_time * 1.3) + 0.5 * sin(a.x * 0.047 - u_time * 2.1);
  float line = abs(a.y - (52.0 + u_trace * 17.0 * wave)) - 1.5;
  paintA(col, line, mix(u_player, u_bg, 0.45), 0.32 * smoothstep(0.02, 0.2, u_trace));
  return col;
}

void wordPaint(inout vec3 col, vec2 p, vec4 A, vec4 B, mat4 G) {
  if (A.w <= 0.001) return;
  int n = int(B.y + 0.5);
  float cell = A.z * B.z;
  float w = textCells(n) * A.z + 7.0 * A.z * ${ITALIC_SHEAR};
  float h = 7.0 * A.z;
  // Scale pulse about the word's center, then the word is placed by its top-left.
  vec2 origin = A.xy + vec2(w, h) * 0.5 - vec2(w, h) * 0.5 * B.z;
  vec2 q = p - origin;
  float px = lpx;
  float aa = min(0.45, 0.9 * px / cell);
  vec3 body = u_wHit;
  int kind = int(B.x + 0.5);
  if (kind == 1) body = u_wShield;
  else if (kind == 2) body = u_wCombo;
  else if (kind == 3) body = u_wCritical;
  else if (kind == 4) body = u_wKo;
  col = mix(col, u_hShadow, wordCov(G, q - vec2(0.7, 0.7) * cell, cell, n, aa) * A.w * 0.92);
  col = mix(col, body, wordCov(G, q, cell, n, aa) * A.w);
  // K.O.: a few shards fall from the lettering while it stands, and a soft warm glow behind it dims with the fade.
  if (kind == 4) {
    vec2 mid = A.xy + vec2(w, h) * 0.5;
    float fallT = clamp(B.w, 0.0, 1.0);
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      vec2 sp = mid + vec2((fi - 2.5) * w * 0.16, 0.0) + vec2(0.0, (0.2 + 0.8 * fallT) * (h * 0.6 + fi * 9.0));
      paintA(col, sdSeg(p, sp, sp + vec2(2.0, 8.0 + hash11(fi) * 8.0)) - 1.4, body, A.w * (1.0 - fallT) * 0.9);
    }
    col += body * 0.06 * A.w * glowAt(length((p - mid) / vec2(w * 0.6, h * 0.9)), 1.0);
  }
}

// ── HUD and impact words: static screen coordinates (logical units), never moved by the arena's punch ────
void plateRect(inout vec3 col, vec2 p, vec2 x, vec2 y, float alpha) {
  paintA(col, sdRBox(p, vec2((x.x + x.y) * 0.5, (y.x + y.y) * 0.5), vec2((x.y - x.x) * 0.5, (y.y - y.x) * 0.5), 6.0), u_hPlate, alpha);
}

void hudAndWords(inout vec3 col, vec2 p) {
  if (u_hud.x > 0.5) {
    // Keep the title and tag inside the right-hand HUD even on narrow outputs.
    float ui = min(u_ui, 1.75);
    float tc = ${glsl(HUD.title.cell)} * ui;
    float expanded = u_hud.y;
    float yEnd = mix(${glsl(HUD.plate.y1)}, ${glsl(HUD.plate.expandedY1)}, expanded);
    plateRect(col, p, vec2(${glsl(HUD.plate.x0)}, ${glsl(HUD.plate.x1)}), vec2(${glsl(HUD.plate.y0)}, yEnd), 0.62);
    // Title and tag, each with a shadow offset.
    vec2 t0 = vec2(${glsl(HUD.title.x)}, ${glsl(HUD.title.y)});
    float px = lpx;
    float aa = min(0.45, 0.9 * px / tc);
    col = mix(col, u_hShadow, titleCov(p - t0 - vec2(0.7, 0.7) * tc, tc, aa) * 0.9);
    col = mix(col, u_hText, titleCov(p - t0, tc, aa));
    float tagCell = ${glsl(HUD.tag.cell)} * ui;
    vec2 g0 = vec2(t0.x + textCells(10) * tc + 7.0 * tc * ${ITALIC_SHEAR} + 14.0, t0.y + 7.0 * (tc - tagCell));
    float aaT = min(0.45, 0.9 * px / tagCell);
    col = mix(col, u_hShadow, tagCov(p - g0 - vec2(0.7, 0.7) * tagCell, tagCell, aaT) * 0.9);
    col = mix(col, mix(u_hText, u_hFill, 0.55), tagCov(p - g0, tagCell, aaT));
    // Health: authoritative HP in segments, the delayed-damage overlay behind it.
    float bx0 = ${glsl(HUD.health.x0)};
    float bw = ${glsl(HUD.health.x1 - HUD.health.x0)};
    float by = ${glsl(HUD.health.y)};
    float bh = ${glsl(HUD.health.height)};
    float segW = bw / ${glsl(HUD.health.segments)};
    float segIndex = floor((p.x - bx0) / segW);
    float inBar = step(0.0, segIndex) * step(segIndex, ${glsl(HUD.health.segments - 1)});
    float local = (p.x - bx0) - segIndex * segW;
    float segD = sdBox(vec2(local, p.y), vec2((segW - ${glsl(HUD.health.gap)}) * 0.5, by + bh * 0.5), vec2((segW - ${glsl(HUD.health.gap)}) * 0.5, bh * 0.5));
    vec3 segColor = mix(u_hPlate, u_hText, 0.14);
    if (segIndex < u_hud.w) segColor = u_hDelay;
    if (segIndex < u_hud.z) segColor = u_hFill;
    paintA(col, segD, segColor, inBar);
    // Stage notches at the two armor thresholds (66 and 25 HP).
    paintA(col, sdBox(p, vec2(bx0 + bw * 0.66, by - 4.0), vec2(1.0, 3.0)), u_hText, 0.7);
    paintA(col, sdBox(p, vec2(bx0 + bw * 0.25, by - 4.0), vec2(1.0, 3.0)), u_hText, 0.7);
    // Expanded detail: three stage pips and the segmented cannon charge.
    if (expanded > 0.5) {
      float dy = ${glsl(HUD.detail.y)};
      for (int i = 0; i < 3; i++) {
        float pipX = bx0 + float(i) * (${glsl(HUD.detail.pip + HUD.detail.pipGap)}) + ${glsl(HUD.detail.pip)} * 0.5;
        paintA(col, sdRBox(p, vec2(pipX, dy + 6.0), vec2(${glsl(HUD.detail.pip * 0.5)}, ${glsl(HUD.detail.pip * 0.5)}), 2.0), (float(i) <= u_hud2.x ? u_hFill : mix(u_hPlate, u_hText, 0.14)), 1.0);
      }
      float cw = ${glsl(HUD.detail.chargeX1 - HUD.detail.chargeX0)} / ${glsl(HUD.detail.chargeSegments)};
      float ci = floor((p.x - ${glsl(HUD.detail.chargeX0)}) / cw);
      float cLocal = (p.x - ${glsl(HUD.detail.chargeX0)}) - ci * cw;
      float cIn = step(0.0, ci) * step(ci, ${glsl(HUD.detail.chargeSegments - 1)});
      float cD = sdBox(vec2(cLocal, p.y), vec2((cw - ${glsl(HUD.detail.chargeGap)}) * 0.5, dy + 6.0), vec2((cw - ${glsl(HUD.detail.chargeGap)}) * 0.5, ${glsl(HUD.detail.chargeHeight * 0.5)}));
      paintA(col, cD, ci < u_hud2.y ? u_hCharge : mix(u_hPlate, u_hText, 0.14), cIn);
    }
  }
  // Combo: the encounter's own count, drawn only while its timeout has not run out.
  if (u_comboA.x > 0.001 && u_hud.x > 0.5) {
    int n = int(u_comboA.z + 0.5);
    float cc = ${glsl(HUD.combo.cell)} * u_ui * (1.0 + u_comboA.y * 0.25);
    float w = textCells(n) * cc + 7.0 * cc * ${ITALIC_SHEAR};
    vec2 c0 = vec2(${glsl(HUD.combo.right)} - w, ${glsl(HUD.combo.y)});
    float px = lpx;
    float aa = min(0.45, 0.9 * px / cc);
    plateRect(col, p, vec2(c0.x - 14.0, ${glsl(HUD.combo.right)} + 12.0), vec2(c0.y - 10.0, c0.y + 7.0 * cc + 10.0), 0.55 * u_comboA.x);
    col = mix(col, u_hShadow, comboCov(p - c0 - vec2(0.7, 0.7) * cc, cc, n, aa) * 0.9 * u_comboA.x);
    col = mix(col, u_hCombo, comboCov(p - c0, cc, n, aa) * u_comboA.x);
  }
  // Impact words: one hero and up to two minor words, each with a dark shadow offset and a bright body.
${Array.from({ length: LABEL_SLOTS }, (_, index) => `  wordPaint(col, p, u_lA${index}, u_lB${index}, u_lG${index});`).join('\n')}
}

void heroNamePaint(inout vec3 col, vec2 p) {
  if (u_heroName.w < 0.5) return;
  float cell = u_heroName.z;
  float width = (textCells(int(u_heroName.w + 0.5)) + 7.0 * ${ITALIC_SHEAR}) * cell;
  vec2 q = p - u_heroName.xy;
  float height = 7.0 * cell;
  paintA(col, sdRBox(q, vec2(width, height) * 0.5, vec2(width, height) * 0.5 + vec2(8.0, 6.0), 4.0), u_hPlate, 0.78);
  paintA(col, sdSeg(q, vec2(0.0, height + 4.0), vec2(width, height + 4.0)) - 0.8, u_player, 0.85);
  float aa = min(0.45, 0.9 * lpx / cell);
  col = mix(col, u_hShadow, heroNameCov(q - vec2(0.65) * cell, cell, aa));
  col = mix(col, mix(u_player, vec3(1.0), 0.35), heroNameCov(q, cell, aa));
}

void main() {
  vec2 fc = v_uv * u_resolution;
  float s = min(u_resolution.x / ${FINAL_BOSS_ARTBOARD.width}.0, u_resolution.y / ${FINAL_BOSS_ARTBOARD.height}.0);
  vec2 off = 0.5 * (u_resolution - vec2(${FINAL_BOSS_ARTBOARD.width}.0, ${FINAL_BOSS_ARTBOARD.height}.0) * s);
  vec2 lp = (fc - off) / s;
  lp.y = ${FINAL_BOSS_ARTBOARD.height}.0 - lp.y;
  bool inside = lp.x >= 0.0 && lp.y >= 0.0 && lp.x <= ${FINAL_BOSS_ARTBOARD.width}.0 && lp.y <= ${FINAL_BOSS_ARTBOARD.height}.0;
  if (!inside) { outColor = vec4(shade(u_bg, 0.45), 1.0); return; }
  aaw = 0.75 * ART_PER_LOGICAL / s;
  lpx = 1.0 / s;
  // The camera illusion moves the arena only: a bounded scale punch about the artboard center plus a small translation. The HUD below uses lp.
  vec2 a0 = lp * ART_PER_LOGICAL;
  vec2 a = vec2(800.0, 450.0) + (a0 - vec2(800.0, 450.0)) / max(u_arenaScale, 0.5) + u_shake;

  vec3 col = sky(a);
  background(col, a);
  scaffolding(col, a);
  fan(col, a, vec2(355.0, 333.0));
  fan(col, a, vec2(843.0, 333.0));
  fan(col, a, vec2(1333.0, 333.0));
  pillars(col, a);
  lavaLine(col, a);
  platform(col, a, 107.0, 645.0, 678.0, 44.0, u_player, 9, 140.0, 58.0, vec2(196.0, 240.0), vec2(532.0, 568.0), max(max(u_charge, u_platformPulse), sweepBand(376.0)));
  platform(col, a, 1005.0, 1440.0, 730.0, 48.0, u_impact * vec3(1.0, 0.55, 0.3), 7, 1042.0, 60.0, vec2(1063.0, 1100.0), vec2(1340.0, 1372.0), max(max(u_pillarLit, u_platformPulse), sweepBand(1222.0)));

  vec2 core = bossCore();
  vec2 socket = u_nozzle;
  bossBody(col, a);
  player(col, a);

  vec3 beamBody = mix(u_player, vec3(1.0), 0.18);
  vec3 beamCore = vec3(0.95, 1.0, 1.0);
  // Diamonds fly the same route as the beam, each on its own lane.
  diamond(col, a, u_shot0.xy, core, u_proj0.x, u_player);
  diamond(col, a, u_shot0.zw, core, u_proj0.y, u_player);
  diamond(col, a, u_shot1.xy, core, u_proj0.z, u_player);
  diamond(col, a, u_shot1.zw, core, u_proj1.x, u_player);
  diamond(col, a, u_shot2.xy, core, u_proj1.y, u_player);
  diamond(col, a, u_shot2.zw, core, u_proj1.z, u_player);
  beamEffect(col, a, socket, core + BEAM_END, u_beam, beamBody, beamCore);
  // Charge halo at the nozzle.
  float nozzle = length(a - socket);
  col += u_player * u_charge * u_glow * 1.4 * glowAt(nozzle, 30.0) * (0.3 + u_intensity * 0.7);
  paintA(col, abs(nozzle - mix(8.0, 26.0, u_charge)) - 1.6, beamBody, u_charge * 0.9 * step(0.001, u_charge));
  // A build gathers energy into both weapons: an expanding charge field, converging motes and filling arena rails.
  // The ramp comes from the authoritative section progress (including Rekordbox UP), independently of Auto Performance.
  if (u_build > 0.001) {
    float radius = mix(28.0, 82.0, u_build);
    paintA(col, abs(nozzle - radius) - (1.8 + u_build * 2.0), u_player, u_build * 0.85);
    paintA(col, abs(length(a - core) - radius * 1.4) - 2.4, u_boss, u_build * 0.65);
    for (int i = 0; i < 10; i++) {
      float fi = float(i);
      float angle = fi * 2.0 * PI / 10.0 + u_buildTime * (1.0 + u_build * 3.0);
      float reach = radius * (1.0 - fract(fi * 0.17 + u_buildTime * 0.7));
      vec2 orbit = vec2(cos(angle), sin(angle)) * reach;
      paintA(col, length(a - socket - orbit) - (2.0 + u_build * 3.5), beamBody, u_build * 0.9);
      paintA(col, length(a - core + orbit * 1.4) - (2.0 + u_build * 3.0), u_impact, u_build * 0.8);
    }
    float rail = sdSeg(a, vec2(123.0, 700.0), vec2(mix(123.0, 630.0, u_build), 700.0)) - 3.0;
    paintA(col, rail, u_player, u_build * 0.9);
  }
  ringEffect(col, a, core, u_ring, mix(u_player, vec3(1.0), 0.5), u_impact);
  // Counter: a red beam from the opened core to the player's shield, with its ring and shield arcs.
  vec2 shieldPoint = u_shield;
  vec3 counterBody = mix(u_boss, vec3(1.0, 0.55, 0.5), 0.35);
  beamEffect(col, a, core + COUNTER_ORIGIN, shieldPoint, u_counter, counterBody, vec3(1.0, 0.94, 0.9));
  float shield = clamp(u_counter + (u_counterRing >= 0.0 ? 1.0 - u_counterRing : 0.0), 0.0, 1.0);
  vec2 sp = a - (PLAYER_ORIGIN + vec2(20.0 + u_playerTravel, -66.0 - u_lift) * u_playerScale);
  float sr = length(sp);
  float sAng = abs(atan(sp.y, sp.x));
  for (int k = 0; k < 2; k++) paintA(col, abs(sr - (112.0 + float(k) * 14.0) * u_playerScale) - 2.2, u_player, step(sAng, 0.62) * shield * (k == 0 ? 0.95 : 0.55));
  ringEffect(col, a, shieldPoint, u_counterRing, u_impact, u_impact);
${Array.from({ length: PARTICLE_MATRICES }, (_, index) => `  shards(col, a, u_pm${index});`).join('\n')}

  // A localized, low-opacity highlight at the last impact: a glint, never a full-frame flash.
  col = mix(col, mix(u_impact, vec3(1.0), 0.55), clamp(u_flash.z * glowAt(length(a - u_flash.xy), 95.0), 0.0, ${FINAL_BOSS_FLASH_SHADER_CAP}));

  col *= 1.0 - u_scanlines * 0.55 * (0.5 + 0.5 * sin(lp.y * 2.0 * PI / 3.0));
  col = mix(col, col * vec3(0.84, 0.84, 0.92), smoothstep(0.55, 1.15, length((lp / vec2(${FINAL_BOSS_ARTBOARD.width}.0, ${FINAL_BOSS_ARTBOARD.height}.0)) - 0.5) * 1.2));
  heroNamePaint(col, a / ART_PER_LOGICAL);
  hudAndWords(col, lp);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`

const FINAL_BOSS_UNIFORMS = [
  'u_resolution', 'u_time', 'u_ambient', 'u_bg', 'u_panel', 'u_player', 'u_boss', 'u_platform', 'u_impact',
  'u_intensity', 'u_glow', 'u_impactStrength', 'u_scanlines', 'u_platformDetail', 'u_backgroundDetail', 'u_beamWidth',
  'u_playerScale', 'u_bossScale', 'u_shake', 'u_bob', 'u_lift', 'u_charge', 'u_recoil', 'u_beam', 'u_counter', 'u_ring', 'u_counterRing',
  'u_bossGlow', 'u_plateGlow', 'u_plateKick', 'u_plateAngle', 'u_plateWobble', 'u_pillarLit', 'u_platformPulse', 'u_proj0', 'u_proj1',
  'u_armor', 'u_defeat', 'u_nozzle', 'u_shield',
  'u_playerTravel', 'u_bossOffset', 'u_shot0', 'u_shot1', 'u_shot2',
  'u_heroName', ...Array.from({ length: FINAL_BOSS_HERO_NAME_MATRICES }, (_, index) => `u_heroG${index}`),
  'u_build', 'u_buildTime',
  'u_arenaScale', 'u_flash', 'u_trail', 'u_trace', 'u_drift', 'u_sweep', 'u_ui', 'u_hud', 'u_hud2', 'u_comboA', 'u_comboG',
  'u_hPlate', 'u_hText', 'u_hShadow', 'u_hFill', 'u_hDelay', 'u_hCharge', 'u_hCombo', 'u_wHit', 'u_wShield', 'u_wCombo', 'u_wCritical', 'u_wKo',
  ...Array.from({ length: LABEL_SLOTS }, (_, index) => [`u_lA${index}`, `u_lB${index}`, `u_lG${index}`]).flat(),
  ...Array.from({ length: PARTICLE_MATRICES }, (_, index) => `u_pm${index}`),
] as const

export function createFinalBossProgram(gl: WebGL2RenderingContext): ShaderProgram {
  const result = ShaderProgram.create(gl, new ShaderCompiler(gl), {
    label: 'Cinema2/FinalBoss/native',
    vertSrc: FULLSCREEN_VERT_SRC,
    fragSrc: FINAL_BOSS_FRAGMENT_SOURCE,
    requiredUniforms: [...FINAL_BOSS_UNIFORMS],
  })
  if (!result.program) throw new Error(`Shader compilation failed at ${result.error.stage} for "${result.error.label}": ${result.error.log}`)
  return result.program
}

export interface FinalBossFrameInput {
  readonly heroName?: string
  readonly width: number
  readonly height: number
  readonly timeSec: number
  /** Time the ambient background (the fans) runs on; zero holds it still. */
  readonly ambientSec: number
  readonly controls: FinalBossControls
  readonly pose: FinalBossPose
  readonly colors: Readonly<Record<FinalBossColorKey, FinalBossColor>>
  /** 0..1 nozzle charge halo from the music's build (it never moves a socket). */
  readonly buildCharge?: number
  /** The 2D presentation of this frame: HUD, words, camera punch, flash light, trails and background accents (Phase 5). */
  readonly presentation: FinalBossPresentationFrame
}

/** Uploads one frame of uniforms. The program must be the one created by `createFinalBossProgram`. */
const heroNameUploads = new WeakMap<ShaderProgram, string>()
const heroNameMatrix = new Float32Array(16)

export function setFinalBossUniforms(program: ShaderProgram, input: FinalBossFrameInput): void {
  const { controls, pose, colors } = input
  program.activate()
  const name = finalBossHeroName(input.heroName)
  const nameLayout = finalBossHeroNameLayout(name, pose, controls.playerScale, input.presentation.uiScale)
  program.setVec4('u_heroName', nameLayout.x, nameLayout.y, nameLayout.cell, nameLayout.count)
  if (heroNameUploads.get(program) !== name) {
    for (let matrix = 0; matrix < FINAL_BOSS_HERO_NAME_MATRICES; matrix++) {
      heroNameMatrix.fill(0)
      for (let index = 0; index < 16; index++) heroNameMatrix[index] = finalBossGlyphIndex(name[matrix * 16 + index] ?? ' ')
      program.setMat4(`u_heroG${matrix}`, heroNameMatrix)
    }
    heroNameUploads.set(program, name)
  }
  program.setVec2('u_resolution', input.width, input.height)
  program.setFloat('u_time', input.timeSec)
  program.setFloat('u_ambient', input.ambientSec)
  const color = (name: string, key: FinalBossColorKey) => program.setVec3(name, colors[key][0], colors[key][1], colors[key][2])
  color('u_bg', 'background'); color('u_panel', 'panel'); color('u_player', 'player'); color('u_boss', 'boss'); color('u_platform', 'platform'); color('u_impact', 'impact')
  program.setFloat('u_intensity', controls.intensity)
  program.setFloat('u_glow', controls.glow)
  program.setFloat('u_impactStrength', controls.impactStrength)
  program.setFloat('u_scanlines', controls.scanlines)
  program.setFloat('u_platformDetail', controls.platformDetail)
  program.setFloat('u_backgroundDetail', controls.backgroundDetail)
  program.setFloat('u_beamWidth', controls.beamWidth)
  program.setFloat('u_playerScale', controls.playerScale)
  program.setFloat('u_bossScale', controls.bossScale)
  const view = input.presentation
  program.setVec2('u_shake', view.arena.shiftX, view.arena.shiftY)
  program.setFloat('u_arenaScale', view.arena.scale)
  program.setVec3('u_flash', view.flash.x, view.flash.y, view.flash.amount)
  program.setFloat('u_trail', view.trail / TRAIL_REFERENCE)
  program.setFloat('u_trace', view.accent.trace)
  program.setFloat('u_drift', view.accent.drift)
  program.setFloat('u_sweep', view.accent.sweep)
  program.setFloat('u_ui', view.uiScale)
  setHud(program, view)
  program.setFloat('u_bob', pose.bob)
  program.setFloat('u_lift', pose.lift)
  program.setFloat('u_playerTravel', pose.playerTravel)
  program.setVec2('u_bossOffset', pose.bossOffsetX, pose.bossOffsetY)
  program.setFloat('u_charge', Math.max(pose.charge, input.buildCharge ?? 0))
  program.setFloat('u_build', input.buildCharge ?? 0)
  program.setFloat('u_buildTime', input.ambientSec * (controls.motionSafety === 'lockoff' ? 0 : controls.motionSafety === 'reduced' ? 0.35 : 1))
  program.setFloat('u_recoil', pose.recoil)
  program.setFloat('u_beam', pose.beam)
  program.setFloat('u_counter', pose.counter)
  program.setFloat('u_ring', pose.ring)
  program.setFloat('u_counterRing', pose.counterRing)
  program.setFloat('u_bossGlow', pose.bossGlow)
  program.setFloat('u_plateGlow', pose.plateGlow)
  program.setFloat('u_plateKick', pose.plateKick)
  program.setFloat('u_plateAngle', pose.plateAngle)
  program.setFloat('u_plateWobble', pose.plateWobble)
  program.setFloat('u_pillarLit', pose.pillarLit)
  program.setFloat('u_platformPulse', pose.platformPulse)
  const projectile = (index: number) => pose.projectiles[index] ?? -1
  program.setVec3('u_proj0', projectile(0), projectile(1), projectile(2))
  program.setVec3('u_proj1', projectile(3), projectile(4), projectile(5))
  for (let index = 0; index < 3; index += 1) {
    const offset = index * 4
    program.setVec4(`u_shot${index}`, pose.projectilePositions[offset]!, pose.projectilePositions[offset + 1]!, pose.projectilePositions[offset + 2]!, pose.projectilePositions[offset + 3]!)
  }
  program.setFloat('u_armor', pose.armor)
  program.setFloat('u_defeat', pose.defeat)
  program.setVec2('u_nozzle', pose.nozzleX, pose.nozzleY)
  program.setVec2('u_shield', pose.shieldX, pose.shieldY)
  // Shards are packed four floats each; a matrix takes sixteen floats, so it is a plain slice of the pose's particle array.
  for (let index = 0; index < PARTICLE_MATRICES; index += 1) {
    scratchMatrix.set(pose.particles.subarray(index * 16, index * 16 + 16))
    program.setMat4(`u_pm${index}`, scratchMatrix)
  }
}

const scratchMatrix = new Float32Array(16)
const scratchWord = new Float32Array(16)
/** Trail Amount at which the diamonds' trails keep the length the approved Phase 2 renderings show. */
export const TRAIL_REFERENCE = 0.6

function setHud(program: ShaderProgram, view: FinalBossPresentationFrame): void {
  const { hud, hudColors } = view
  program.setVec4('u_hud', hud.visible ? 1 : 0, hud.expanded ? 1 : 0, hud.litSegments, hud.delayedSegments)
  program.setVec4('u_hud2', hud.stage, hud.chargeSegments, hud.critical ? 1 : 0, hud.defeated ? 1 : 0)
  const combo = [...hud.comboText].map(char => finalBossGlyphIndex(char))
  program.setVec4('u_comboA', hud.comboAlpha, hud.comboPop, combo.length, 0)
  program.setVec4('u_comboG', combo[0] ?? 0, combo[1] ?? 0, combo[2] ?? 0, combo[3] ?? 0)
  const color = (name: string, value: readonly [number, number, number]) => program.setVec3(name, value[0], value[1], value[2])
  color('u_hPlate', hudColors.plate); color('u_hText', hudColors.text); color('u_hShadow', hudColors.shadow)
  color('u_hFill', hudColors.fill); color('u_hDelay', hudColors.delayed); color('u_hCharge', hudColors.charge); color('u_hCombo', hudColors.combo)
  color('u_wHit', hudColors.hit); color('u_wShield', hudColors.shield); color('u_wCombo', hudColors.comboWord); color('u_wCritical', hudColors.critical); color('u_wKo', hudColors.ko)
  for (let slot = 0; slot < LABEL_SLOTS; slot += 1) {
    const label = view.labels[slot]
    if (!label) {
      program.setVec4(`u_lA${slot}`, 0, 0, 1, 0)
      program.setVec4(`u_lB${slot}`, 0, 0, 1, 0)
      continue
    }
    scratchWord.fill(0)
    for (let index = 0; index < label.text.length && index < 16; index += 1) scratchWord[index] = finalBossGlyphIndex(label.text[index]!)
    program.setVec4(`u_lA${slot}`, label.x, label.y, label.cell, label.alpha)
    program.setVec4(`u_lB${slot}`, FINAL_BOSS_WORD_KIND_INDEX[label.kind], label.text.length, label.scale, label.progress)
    program.setMat4(`u_lG${slot}`, scratchWord)
  }
}

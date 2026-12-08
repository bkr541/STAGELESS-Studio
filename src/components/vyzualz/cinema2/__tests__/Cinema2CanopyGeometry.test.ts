import { describe, expect, it } from 'vitest'
import { CANOPY_DEFAULT_STRUCTURE, CANOPY_INNER_WIDTH, CANOPY_MAX_INCLINATION, CANOPY_MIN_INCLINATION, CANOPY_OUTER_WIDTH, CANOPY_PANEL_LENGTH, CANOPY_PATTERN_IDS, clampCanopyStructure } from '../modules/canopy/Cinema2CanopyDomain'
import { CANOPY_INSTANCE_FLOATS, CANOPY_MAX_BOX_INSTANCES, CANOPY_MAX_INSTANCES, buildCanopyLayout, canopyInstanceCounts, canopyPanelPose, createCanopyPanelState, packCanopyInstances } from '../modules/canopy/Cinema2CanopyLayout'
import { CANOPY_NEUTRAL_DRIVE, solveCanopyPanels, type CanopyDesign } from '../modules/canopy/Cinema2CanopyChoreography'
import { evaluateCanopyPattern } from '../modules/canopy/Cinema2CanopyPatterns'
const layout = buildCanopyLayout()
const design: CanopyDesign = { masterIntensity: .78, motionAmount: .55, heightRange: .6, symmetry: true, idleGlow: .28, accentStrength: .55, autoPerformance: false, structure: CANOPY_DEFAULT_STRUCTURE }
describe('CANOPY rigid IRIS geometry', () => {
  it('uses sixteen deterministic radial panels with organized bank placement', () => {
    expect(layout.fixtures).toHaveLength(16)
    expect(buildCanopyLayout()).toEqual(layout)
    expect(layout.fixtures.filter(f => f.bank === 1).map(f => f.index)).toEqual([0, 4, 8, 12])
    layout.fixtures.forEach((f, i) => expect(f.angle).toBe(i * Math.PI / 8))
  })
  it('reproduces the reference aperture and elevation', () => {
    const pose = canopyPanelPose(CANOPY_DEFAULT_STRUCTURE, .43)
    expect(pose.innerRadius).toBeCloseTo(2)
    expect(pose.innerY).toBeGreaterThan(4.8)
    expect(pose.innerY).toBeLessThan(5.85)
  })
  it('contracts inward AND downward with rigid length, an open aperture and separated neighboring panels throughout the supported range', () => {
    for (const apertureSize of [1.9, 2, 3.4]) {
      let previous = canopyPanelPose({ apertureSize, panelInclination: .43 }, CANOPY_MIN_INCLINATION)
      for (let pitch = CANOPY_MIN_INCLINATION + .002; pitch <= CANOPY_MAX_INCLINATION; pitch += .002) {
        const pose = canopyPanelPose({ apertureSize, panelInclination: .43 }, pitch)
        expect(pose.innerRadius).toBeLessThan(previous.innerRadius)
        expect(pose.innerY).toBeLessThan(previous.innerY)
        expect(Math.hypot(pose.pivotRadius - pose.innerRadius, 8.55 - pose.innerY)).toBeCloseTo(CANOPY_PANEL_LENGTH)
        expect(pose.innerRadius).toBeGreaterThan(1.3)
        expect(2 * pose.innerRadius * Math.tan(Math.PI / 16)).toBeGreaterThan(CANOPY_INNER_WIDTH)
        expect(2 * pose.pivotRadius * Math.tan(Math.PI / 16)).toBeGreaterThan(CANOPY_OUTER_WIDTH)
        previous = pose
      }
    }
  })
  it('packs complete solid bodies, four transverse channels and one radial channel with a common panel pitch', () => {
    const state = createCanopyPanelState(), data = new Float32Array(CANOPY_MAX_INSTANCES * CANOPY_INSTANCE_FLOATS)
    state.inclination.fill(.5)
    packCanopyInstances(layout, state, data)
    expect(canopyInstanceCounts(layout)).toEqual({ boxes: 224, diffusers: 16, total: 240 })
    for (let panel = 0; panel < 16; panel++) {
      const start = panel * 14 * CANOPY_INSTANCE_FLOATS
      const records = Array.from({ length: 14 }, (_, j) => data.slice(start + j * 12, start + j * 12 + 12))
      expect(records.filter(r => r[3] === 3)).toHaveLength(4)
      expect(records.filter(r => r[3] === 8)).toHaveLength(1)
      for (const r of records.filter(r => r[3] === 3 || r[3] === 8)) expect(r[11]).toBeCloseTo(.5)
      expect(data[(CANOPY_MAX_BOX_INSTANCES + panel) * 12 + 5]).toBeCloseTo(.13)
    }
    expect(Array.from(data).every(Number.isFinite)).toBe(true)
  })
})
describe('CANOPY mechanical choreography', () => {
  it('has six distinct resting shapes and six moving signatures', () => {
    const c = { phase: 2.3, symmetry: true, skew: 0 }
    const shapes = CANOPY_PATTERN_IDS.map(id => layout.fixtures.map(f => evaluateCanopyPattern(id, f, c)))
    for (const shape of shapes) expect(shape.some(s => Math.abs(s.motion) > .05)).toBe(true)
    for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) {
      expect(shapes[a]!.some((s, i) => Math.abs(s.rest - shapes[b]![i]!.rest) > .1)).toBe(true)
      expect(shapes[a]!.some((s, i) => Math.abs(s.motion - shapes[b]![i]!.motion) > .1)).toBe(true)
    }
  })
  it('honors motion/range/master/accent hard zeros, even during an automatic drop', () => {
    const drive = { ...CANOPY_NEUTRAL_DRIVE, musicActive: true, phase: 4, signals: { ...CANOPY_NEUTRAL_DRIVE.signals, build: 1, bass: 1 }, impulses: { ...CANOPY_NEUTRAL_DRIVE.impulses, drop: 1, kick: 1 } }
    for (const zero of [{ motionAmount: 0 }, { heightRange: 0 }]) {
      const state = createCanopyPanelState()
      solveCanopyPanels(layout, { ...design, ...zero, autoPerformance: true }, drive, state)
      expect(Array.from(state.inclination).every(a => Math.abs(a - .43) < 1e-6)).toBe(true)
    }
    const state = createCanopyPanelState()
    solveCanopyPanels(layout, { ...design, masterIntensity: 0, accentStrength: 0 }, drive, state)
    expect(Array.from(state.emission).every(e => e === 0)).toBe(true)
    expect(Array.from(state.accent).every(a => a === 0)).toBe(true)
  })
  it('builds tension by contracting, then opens on a drop', () => {
    const mean = (build: number, drop: number) => {
      const state = createCanopyPanelState()
      solveCanopyPanels(layout, design, { ...CANOPY_NEUTRAL_DRIVE, musicActive: true, signals: { ...CANOPY_NEUTRAL_DRIVE.signals, build }, impulses: { ...CANOPY_NEUTRAL_DRIVE.impulses, drop } }, state)
      return Array.from(state.inclination).reduce((a, b) => a + b) / 16
    }
    expect(mean(1, 0)).toBeGreaterThan(mean(0, 0))
    expect(mean(0, 1)).toBeLessThan(mean(0, 0))
    expect(clampCanopyStructure({ apertureSize: 100 }).apertureSize).toBe(3.4)
  })
})

import { describe, expect, it } from 'vitest'
import { Cinema2PreviewStageDirector, resolveCinema2PreviewStagePhase, type Cinema2PreviewStageControls, type Cinema2PreviewStageMusic } from './Cinema2PreviewStageDirector'

const controls: Cinema2PreviewStageControls = { intensity: 1, haze: .5, wall: .6, beams: .7, reflection: .5, sectionLighting: true, reactivity: 1 }
const music = (patch: Partial<Cinema2PreviewStageMusic> = {}): Cinema2PreviewStageMusic => ({
  available: true, overall: .5, bass: .5, high: .3, kick: 0, drop: 0, stage: 'active', section: 'verse', buildProgress: 0, buildConfidence: 0, ...patch,
})
const run = (director: Cinema2PreviewStageDirector, m: Cinema2PreviewStageMusic, seconds: number, c = controls) => {
  let look = director.update(m, c, .016)
  for (let t = .016; t < seconds; t += .016) look = director.update(m, c, .016)
  return look
}

describe('model preview stage: section lighting', () => {
  it('reads the music as intro, groove, build, pre-drop blackout, drop and breakdown', () => {
    expect(resolveCinema2PreviewStagePhase(music({ available: false }), true, 0)).toBe('idle')
    expect(resolveCinema2PreviewStagePhase(music({ stage: 'rest' }), true, 0)).toBe('intro')
    expect(resolveCinema2PreviewStagePhase(music(), true, 0)).toBe('groove')
    expect(resolveCinema2PreviewStagePhase(music({ stage: 'buildup', buildProgress: .5, buildConfidence: .8 }), true, 0)).toBe('build')
    expect(resolveCinema2PreviewStagePhase(music({ stage: 'buildup', buildProgress: .95, buildConfidence: .8 }), true, 0)).toBe('predrop')
    // An uncertain build never blacks the stage out.
    expect(resolveCinema2PreviewStagePhase(music({ stage: 'buildup', buildProgress: .95, buildConfidence: .2 }), true, 0)).toBe('build')
    expect(resolveCinema2PreviewStagePhase(music(), true, 1)).toBe('drop')
    expect(resolveCinema2PreviewStagePhase(music({ section: 'breakdown' }), true, 0)).toBe('breakdown')
    expect(resolveCinema2PreviewStagePhase(music({ section: 'breakdown' }), false, 0)).toBe('groove')
  })

  it('blacks out before the drop, then hits full power with one shockwave per drop', () => {
    const director = new Cinema2PreviewStageDirector()
    const groove = run(director, music(), 2)
    const blackout = run(director, music({ stage: 'buildup', buildProgress: .96, buildConfidence: .9 }), .5)
    expect(blackout.phase).toBe('predrop')
    expect(blackout.backdrop).toBeLessThan(groove.backdrop * .3)
    expect(blackout.beams).toBeLessThan(.05)
    const hit = director.update(music({ drop: 1 }), controls, .016)
    expect(hit.phase).toBe('drop'); expect(hit.shockwave).toBeGreaterThanOrEqual(0); expect(hit.shockwave).toBeLessThan(.05)
    const after = run(director, music({ drop: .9 }), .3)
    expect(after.wall).toBeGreaterThan(groove.wall); expect(after.beamSpread).toBeGreaterThan(.8)
    expect(after.shockwave).toBeGreaterThan(0)
    // Still the same drop envelope: no second shockwave until it falls back.
    expect(run(director, music({ drop: .9 }), 1.2).shockwave).toBe(-1)
  })

  it('leaves the model under a spotlight in a breakdown, and pulses the halo on kicks otherwise', () => {
    const director = new Cinema2PreviewStageDirector()
    const breakdown = run(director, music({ section: 'breakdown' }), 3)
    expect(breakdown.spot).toBeGreaterThan(.8); expect(breakdown.beams).toBeLessThan(.05); expect(breakdown.halo).toBeLessThan(.15)
    const calm = run(director, music(), 3)
    const kicked = director.update(music({ kick: 1 }), controls, .016)
    expect(kicked.halo).toBeGreaterThan(calm.halo + .3); expect(kicked.haloScale).toBeGreaterThan(1.1)
  })

  it('follows the controls: zero intensity turns the stage off, and Section Lighting off removes the moments', () => {
    const off = run(new Cinema2PreviewStageDirector(), music(), 1, { ...controls, intensity: 0 })
    expect(off.backdrop + off.wall + off.beams + off.halo + off.pool + off.spot).toBe(0)
    const plain = new Cinema2PreviewStageDirector(), noMoments = { ...controls, sectionLighting: false }
    expect(run(plain, music({ stage: 'buildup', buildProgress: .97, buildConfidence: .9 }), 1, noMoments).phase).toBe('groove')
    expect(plain.update(music({ drop: 1 }), noMoments, .016).shockwave).toBe(-1)
  })

  it('holds a calm idle look with no music, and resets cleanly', () => {
    const director = new Cinema2PreviewStageDirector()
    const idle = run(director, music({ available: false, kick: 1, drop: 1 }), 2)
    expect(idle.phase).toBe('idle'); expect(idle.shockwave).toBe(-1); expect(idle.backdrop).toBeGreaterThan(.3)
    director.update(music({ drop: 1 }), controls, .016); director.reset()
    expect(director.update(music(), controls, 0).shockwave).toBe(-1)
  })
})

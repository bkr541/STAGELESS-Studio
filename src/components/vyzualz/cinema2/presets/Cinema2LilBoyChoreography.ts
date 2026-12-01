import { cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2ModuleId, type Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'
export const LIL_BOY_AUDIO_CHANNELS = ['sub', 'bass', 'mid', 'high', 'air', 'energy', 'vocal', 'build', 'impact', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'section', 'drop'] as const

/** Shared fact/envelope routes into zero-based musical inputs; never replaces a user-owned setting. */
export function lilBoyChoreography(module: Cinema2ModuleId, camera: Cinema2CameraId): Cinema2ChoreographyRuleManifest[] {
  const bind = (name: string) => cinema2Ref(cinema2StableId<Cinema2ParameterId>(`lil-boy-${name}`))
  const rid = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`lil-boy-${name}`)
  const aid = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`lil-boy-${name}`)
  const continuous = (name: string, path: Cinema2ChoreographyContinuousSourcePath, capability: 'audio.bands' | 'audio.features' | 'visual-director.significance', smoothingMs: number): Cinema2ChoreographyRuleManifest => ({
    id: rid(`${name}-rule`), priority: 12, strengthParameter: bind('reactivity'), source: { signal: 'continuous', path, capability, clamp: [0, 1], smoothingMs }, conditions: [{ kind: 'not-silent' }],
    actions: [{ id: aid(`${name}-read`), target: { kind: 'module', ref: cinema2Ref(module), property: name }, operation: 'replace', value: 1 }],
  })
  const event = (name: 'kick' | 'snare' | 'downbeat' | 'bar' | 'phrase' | 'section-change' | 'drop', attack: number, hold: number, release: number): Cinema2ChoreographyRuleManifest => ({
    id: rid(`${name}-rule`), priority: 30, strengthParameter: bind('reactivity'), source: { signal: name, capability: name === 'drop' ? 'music.drop' : name === 'phrase' ? 'music.phrase' : name === 'section-change' ? 'music.section' : name === 'bar' ? 'music.bar' : name === 'downbeat' ? 'music.downbeat' : 'music.rhythm-events' },
    conditions: [{ kind: 'once-per-event' }, ...(name === 'drop' ? [] : [{ kind: 'not-silent' as const }])],
    actions: [{ id: aid(`${name}-pulse`), target: { kind: 'module', ref: cinema2Ref(module), property: name === 'section-change' ? 'section' : name }, operation: 'envelope', composition: 'replace', value: 1, envelope: { attack, hold, release, unit: 'seconds' }, retrigger: 'restart' }],
  })
  return [
    // Audio permission is independent of Music Reactivity: an armed but silent input cannot drive camera drift.
    {id:rid('camera-audio-permission'),priority:120,source:{signal:'continuous',path:'audio.features.overallEnergy',capability:'audio.features',scale:-1,offset:1,clamp:[0,1]},actions:[{id:aid('camera-audio-gate'),target:{kind:'camera',ref:cinema2Ref(camera),property:'control.motionAmount'},operation:'multiply',value:0}]},
    continuous('sub', 'audio.bands.sub', 'audio.bands', 160), continuous('bass', 'audio.bands.bass', 'audio.bands', 120), continuous('mid', 'audio.bands.mid', 'audio.bands', 150),
    continuous('high', 'audio.bands.high', 'audio.bands', 100), continuous('air', 'audio.bands.air', 'audio.bands', 120), continuous('energy', 'audio.features.overallEnergy', 'audio.features', 180),
    continuous('vocal', 'audio.features.vocalPresence', 'audio.features', 220), continuous('build', 'director.build', 'visual-director.significance', 200), continuous('impact', 'director.impact', 'visual-director.significance', 150),
    event('kick', .015, .025, .24), event('snare', .02, .02, .2), event('downbeat', .04, .05, .38), event('bar', .06, .05, .45), event('phrase', .12, .1, .8), event('section-change', .2, .2, 1.1), event('drop', .08, .12, 1.25),
    { id: rid('camera-build'), priority: 40, enabledParameter: bind('camera-motion'), strengthParameter: bind('reactivity'), source: { signal: 'continuous', path: 'director.build', capability: 'visual-director.significance', clamp: [0, 1], smoothingMs: 350 }, conditions: [{ kind: 'not-silent' }],
      actions: [{ id: aid('camera-approach'), target: { kind: 'camera', ref: cinema2Ref(camera), property: 'transform.position' }, operation: 'add', value: [0, -.12, -.25] }] },
    { id: rid('camera-drop'), priority: 100, enabledParameter: bind('camera-motion'), strengthParameter: bind('reactivity'), source: { signal: 'drop', capability: 'music.drop' }, conditions: [{ kind: 'once-per-event' }],
      actions: [{ id: aid('camera-recovery'), target: { kind: 'camera', ref: cinema2Ref(camera), property: 'transform.position' }, operation: 'envelope', composition: 'add', value: [0, .15, .4], envelope: { attack: .18, hold: .2, release: 1.6, unit: 'seconds' }, retrigger: 'restart' },
        { id: aid('camera-lens'), target: { kind: 'camera', ref: cinema2Ref(camera), property: 'fovDegrees' }, operation: 'envelope', composition: 'add', value: 2, envelope: { attack: .18, hold: .2, release: 1.6, unit: 'seconds' }, retrigger: 'restart' }] },
  ]
}

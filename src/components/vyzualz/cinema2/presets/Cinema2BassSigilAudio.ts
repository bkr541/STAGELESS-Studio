import { cinema2Ref, cinema2StableId, type Cinema2ChoreographyRuleManifest, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyActionId, type Cinema2ModuleId, type Cinema2ParameterId, type Cinema2ParameterConditionManifest } from '../contracts/Cinema2NativePresetManifest'

/** P3 basic audio response. Shared Choreography owns smoothing, envelopes, event identity and playback resets. */
export function createBassSigilAudioRules(moduleId: Cinema2ModuleId, parameterId: (name: string) => Cinema2ParameterId): readonly Cinema2ChoreographyRuleManifest[] {
  const target = (property: string) => ({ kind: 'module' as const, ref: cinema2Ref(moduleId), property })
  const nonzero = (name: string): Cinema2ParameterConditionManifest => ({ kind: 'parameter-not-equals', parameterId: parameterId(name), value: 0 })
  const continuous = (name: string, capability: NonNullable<Cinema2ChoreographyRuleManifest['source']['capability']>, path: NonNullable<Cinema2ChoreographyRuleManifest['source']['path']>, property: string, factor: number, smoothingMs: number, enabledWhen?: Cinema2ParameterConditionManifest[]): Cinema2ChoreographyRuleManifest => ({
    id: cinema2StableId<Cinema2ChoreographyRuleId>(`bass-sigil-audio-${name}`), priority: 20,
    strengthParameter: cinema2Ref(parameterId('reactivity')), enabledWhen,
    source: { signal: 'continuous', capability, path, clamp: [0,1], smoothingMs },
    actions: [{ id: cinema2StableId<Cinema2ChoreographyActionId>(`bass-sigil-audio-${name}-value`), target: target(property), operation: 'multiply', value: factor }],
  })
  const event = (signal: 'kick'|'snare'|'downbeat', property: string, amount: number, attack: number, hold: number, release: number, enabledWhen: Cinema2ParameterConditionManifest[]): Cinema2ChoreographyRuleManifest => ({
    id: cinema2StableId<Cinema2ChoreographyRuleId>(`bass-sigil-audio-${signal}`), priority: 30,
    strengthParameter: cinema2Ref(parameterId('reactivity')), enabledWhen,
    source: { signal, capability: signal==='downbeat'?'music.downbeat':'music.rhythm-events' },
    conditions: [{kind:'once-per-event'},{kind:'not-silent'},{kind:'capability',capability:signal==='downbeat'?'music.downbeat':'music.rhythm-events',available:true}],
    actions: [{ id: cinema2StableId<Cinema2ChoreographyActionId>(`bass-sigil-audio-${signal}-accent`), target: target(property), operation:'envelope', composition:'add', value:amount, envelope:{attack,hold,release,unit:'seconds'}, retrigger:'restart' }],
  })
  // The orbs' own channels (the module starts them at 0): three registers held, three accents struck.
  const level = (name: string, capability: Parameters<typeof continuous>[1], path: Parameters<typeof continuous>[2], property: string, smoothingMs: number): Cinema2ChoreographyRuleManifest => {
    const rule = continuous(name, capability, path, property, 1, smoothingMs)
    return { ...rule, actions: [{ ...rule.actions[0]!, operation: 'add' }] }
  }
  const strike = (name: string, signal: 'kick'|'snare'|'drop', property: string, release: number): Cinema2ChoreographyRuleManifest => ({
    id: cinema2StableId<Cinema2ChoreographyRuleId>(`bass-sigil-audio-orb-${name}`), priority: 30,
    strengthParameter: cinema2Ref(parameterId('reactivity')),
    source: { signal, capability: signal === 'drop' ? 'music.drop' : 'music.rhythm-events' },
    conditions: [{ kind: 'once-per-event' }, ...(signal === 'drop' ? [] : [{ kind: 'not-silent' as const }])],
    actions: [{ id: cinema2StableId<Cinema2ChoreographyActionId>(`bass-sigil-audio-orb-${name}-accent`), target: target(property), operation: 'envelope', composition: 'replace', value: 1, envelope: { attack: .015, hold: .03, release, unit: 'seconds' }, retrigger: 'restart' }],
  })
  return [
    level('orb-bass','audio.bands','audio.bands.bass','orbBass',60),
    level('orb-mid','audio.bands','audio.bands.mid','orbMid',60),
    level('orb-high','audio.bands','audio.bands.high','orbHigh',40),
    strike('kick','kick','orbKick',.3),
    strike('snare','snare','orbSnare',.34),
    strike('drop','drop','orbDrop',1.6),
    continuous('bass','audio.bands','audio.bands.bass','membraneScale',1.12,100),
    continuous('energy','audio.features','audio.features.overallEnergy','motionRate',1.25,180),
    continuous('highs','audio.bands','audio.bands.high','membraneOpacity',.8,60),
    continuous('vocals','music.vocal-presence','audio.features.vocalPresence','particleDensity',.65,180),
    event('kick','coreTravel',.16,.015,.025,.22,[nonzero('coreTravel')]),
    event('snare','logoRoll',4,.01,.02,.18,[]),
    event('downbeat','heroScale',.035,.015,.025,.25,[]),
  ]
}

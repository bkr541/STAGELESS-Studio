import { DEFAULT_MI_FRAME } from '../../../features/musicIntelligence/constants'
import type { MusicIntelligenceFrame } from '../../../features/musicIntelligence/types'
import { Cinema2AudioIntelligenceBridge, Cinema2Runtime, cinema2NativePresetRegistry, type Cinema2PresetId } from '../cinema2'

export const CINEMA2_ARTWORK_CAPTURE = { width: 480, height: 270, fps: 30, buildFrames: 1, dropFrames: 16, quality: 'high' } as const
const FIXTURE = 'cinema2-peak-drop-artwork-v1'
type Stage = 'warmup' | 'build' | 'drop'

/** Offline capture publications. Full musical evidence, independent of user audio and account settings. */
export function cinema2ArtworkMusicFrame(stage: Stage, frame: number, sequence: number): MusicIntelligenceFrame {
  const drop = stage === 'drop', progress = frame / CINEMA2_ARTWORK_CAPTURE.buildFrames
  const energy = drop ? 1 : stage === 'build' ? .4 + Math.min(1, progress) * .55 : .25
  const timeSec = stage === 'warmup' ? 0 : 32 + (drop ? 4 : 0) + frame / 30
  const beat = Math.floor(timeSec * 2), hit = frame % 15 === 0, downbeat = hit && beat % 4 === 0
  const impact = drop && frame === 0
  const base = DEFAULT_MI_FRAME
  return {
    ...base, sourceId: FIXTURE, trackId: FIXTURE, frameId: sequence, timeSec,
    analysisSource: 'bar_self_similarity', analysisRevision: FIXTURE, timelineRevision: FIXTURE,
    capabilities: { ...base.capabilities!, liveBands: true, rhythmEvents: true, beatGrid: true, sections: true, stemCurves: true },
    analysisCapabilities: { ...base.analysisCapabilities!, semanticMoments: true, phraseHierarchy: true },
    bands: { sub: energy, bass: energy, lowMid: energy * .9, mid: energy * .85, high: energy * .9, air: energy * .75, volume: energy,
      normalizedSub: energy, normalizedBass: energy, normalizedLowMid: energy * .9, normalizedMid: energy * .85, normalizedHigh: energy * .9, normalizedAir: energy * .75 },
    energy: { ...base.energy, instant: energy, shortTerm: energy, rms: energy, peak: energy, percentile: energy,
      buildProgress: stage === 'build' ? Math.min(1, progress) : 0, spectralFlux: hit ? 1 : .3, tension: stage === 'build' ? progress : 0 },
    rhythm: { ...base.rhythm, bpm: 120, bpmConfidence: 1, bpmSource: 'offline_analysis', beatIndex: beat, beatInBar: beat % 4,
      barIndex: Math.floor(beat / 4), beatPhase: (timeSec * 2) % 1, beatHit: hit, downbeatHit: downbeat,
      beatEventId: beat, beatEventTimeSec: Math.floor(timeSec * 2) / 2, phrase4Hit: downbeat && beat % 16 === 0,
      kickHit: hit, kickStrength: hit ? 1 : 0, snareHit: frame % 15 === 7, snareStrength: frame % 15 === 7 ? 1 : 0,
      transient: hit ? 1 : .2, transientConfidence: 1 },
    section: { ...base.section, type: drop ? 'drop' : stage === 'build' ? 'build' : 'intro', label: drop ? 'Peak Drop' : stage,
      startSec: drop ? 36 : 32, endSec: drop ? 52 : 36, confidence: 1, intensity: energy, source: 'analysis',
      progress: drop ? frame / CINEMA2_ARTWORK_CAPTURE.dropFrames : Math.min(1, progress) },
    semantics: { ...base.semantics, buildConfidence: stage === 'build' ? 1 : 0, dropConfidence: drop ? 1 : 0, mood: drop ? 'energetic' : 'tension', texture: drop ? 'dense' : 'building' },
    semanticMoments: impact ? [{ id: `${FIXTURE}-drop`, timeSec, type: 'drop_impact', confidence: 1, source: 'manual' }] : [],
    phraseMarkers: impact ? [{ id: `${FIXTURE}-phrase`, timeSec, phraseLength: 8, confidence: 1, source: 'structural_boundary', structurallyDetected: true }] : [],
    confidence: { ...base.confidence, overall: 1, rhythm: 1, section: 1 },
  }
}

export interface Cinema2ArtworkPixels { litFraction: number; clippedFraction: number; contrast: number; score: number }
/** Favor a legible, detailed drop frame; a white flash must not beat a well exposed scene. */
export function scoreCinema2Artwork(pixels: Uint8ClampedArray): Cinema2ArtworkPixels {
  let lit = 0, clipped = 0, sum = 0, squares = 0, edges = 0, previous = 0
  const count = pixels.length / 4
  for (let i = 0; i < pixels.length; i += 4) {
    const value = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) / 255
    if (value > .08) lit++
    if (pixels[i] > 248 && pixels[i + 1] > 248 && pixels[i + 2] > 248) clipped++
    sum += value; squares += value * value; edges += Math.abs(value - previous); previous = value
  }
  const litFraction = lit / count, clippedFraction = clipped / count
  const contrast = Math.sqrt(Math.max(0, squares / count - (sum / count) ** 2))
  const score = contrast + edges / count * .6 + Math.sqrt(litFraction) * .15 - clippedFraction * .8
  return { litFraction, clippedFraction, contrast, score }
}

/** Offline only: render real production presets after asset readiness, capture the fixed drop-marker frame. */
export async function captureCinema2PeakArtwork(id: string) {
  const presetId = id as Cinema2PresetId, manifest = cinema2NativePresetRegistry.get(presetId)
  if (!manifest) throw new Error(`Unknown Cinema 2.0 preset: ${id}`)
  const { width, height } = CINEMA2_ARTWORK_CAPTURE
  const scene = document.createElement('canvas'), output = document.createElement('canvas'), probe = document.createElement('canvas')
  scene.width = output.width = width; scene.height = output.height = height
  probe.width = 96; probe.height = 54
  const ctx = output.getContext('2d'), sample = probe.getContext('2d', { willReadFrequently: true })
  if (!ctx || !sample) throw new Error('Canvas capture unavailable')
  let sequence = 0, stage: Stage = 'warmup', stageFrame = 0, callback: FrameRequestCallback | null = null
  let publication = cinema2ArtworkMusicFrame(stage, stageFrame, sequence)
  const bridge = new Cinema2AudioIntelligenceBridge({ getFrame: () => publication,
    getPublicationMeta: () => ({ sequence, publishedAtMs: sequence * 1000 / 30, publisherId: FIXTURE, kind: 'frame' }) })
  const created = Cinema2Runtime.create(scene, { presetId, renderQuality: 'high', audioIntelligenceBridge: bridge,
    randomness: { mode: 'deterministic', seed: FIXTURE },
    transportSource: { getState: () => ({ sourcePresent: true, playing: true, analysisActive: true, paused: false, trackId: FIXTURE, timeSec: publication.timeSec, bpm: 120, bpmSync: true }) },
    requestAnimationFrame: next => { callback = next; return 1 }, cancelAnimationFrame: () => { callback = null } })
  if (!created.runtime) throw new Error(created.error)
  const runtime = created.runtime
  const tick = () => {
    publication = cinema2ArtworkMusicFrame(stage, stageFrame, ++sequence)
    const next = callback as FrameRequestCallback | null; callback = null
    if (!next) throw new Error('Artwork runtime stopped scheduling frames')
    next(sequence * 1000 / 30)
  }
  const diagnostics = () => ({ runtime: runtime.getSnapshot(), modules: runtime.getModuleRuntimeSnapshot(), effects: runtime.getEffectRuntimeSnapshot() })
  const failIfBroken = () => {
    const d = diagnostics()
    if (d.runtime.phase !== 'running' || d.modules.failedModuleCount || d.effects.failedEffectCount) throw new Error(`Artwork render failed: ${JSON.stringify(d)}`)
    return d
  }
  try {
    runtime.resize({ width, height, dpr: 1 }); runtime.start()
    const deadline = performance.now() + 45_000
    let warmupFrames = 0
    for (;;) {
      await new Promise<void>(resolve => setTimeout(resolve, 16)); tick(); warmupFrames++
      const d = failIfBroken()
      const waiting = ((id.endsWith('.psylo') || id.endsWith('.neon-forest')) && d.modules.estimatedGpuBytes === 0) || d.modules.modules.some(module => {
        const inspection = module.inspection as Record<string, unknown> | undefined
        return inspection && ['idle', 'loading', 'building'].includes(String(inspection.state))
      })
      if (!waiting && warmupFrames >= 30) break
      if (performance.now() > deadline) throw new Error(`Model preparation timed out for ${id}`)
    }
    stage = 'build'
    for (stageFrame = 0; stageFrame < CINEMA2_ARTWORK_CAPTURE.buildFrames; stageFrame++) {
      tick(); await new Promise<void>(resolve => setTimeout(resolve, 0))
    }
    stage = 'drop'
    let best: (Cinema2ArtworkPixels & { frame: number; timeSec: number }) | null = null
    for (stageFrame = 0; stageFrame < CINEMA2_ARTWORK_CAPTURE.dropFrames; stageFrame++) {
      tick()
      sample.drawImage(scene, 0, 0, probe.width, probe.height)
      const pixels = scoreCinema2Artwork(sample.getImageData(0, 0, probe.width, probe.height).data)
      // Use the same half-second drop-marker offset for every preset.
      if (stageFrame === 15) {
        best = { ...pixels, frame: stageFrame, timeSec: publication.timeSec }
        ctx.drawImage(scene, 0, 0, width, height)
      }
      await new Promise<void>(resolve => setTimeout(resolve, 0))
    }
    const d = failIfBroken()
    if (!best) throw new Error(`No legible peak-drop frame for ${id}`)
    const png = output.toDataURL('image/png')
    return { png, id, name: manifest.metadata.name, fixture: FIXTURE, quality: 'high', width, height, energy: 1, section: 'drop', autoPerformance: 'authored', best, warmupFrames,
      modules: d.modules.modules.map(module => ({ diagnostics: module.diagnostics })), effects: d.effects.failedEffectCount }
  } finally {
    runtime.dispose()
    scene.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

/** Kept for existing offline artwork tools. Never imported by the preset browser. */
export async function captureCinema2PresetArtwork(id: string): Promise<string> { return (await captureCinema2PeakArtwork(id)).png }

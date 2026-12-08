import { Cinema2PatternControlResolver } from '../conductor/Cinema2PatternControls'
import { cinema2StableId, type Cinema2Color, type Cinema2ModuleManifest, type Cinema2ModuleTypeId } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2DispatchedTargetAction } from '../parameters/Cinema2TargetRuntime'
import type {
  Cinema2ModuleCreateContext,
  Cinema2ModuleDiagnostic,
  Cinema2ModuleRenderExecutionContext,
  Cinema2ModuleTypeDefinition,
  Cinema2ModuleUpdateContext,
} from './Cinema2ModuleContracts'
import { CINEMA2_MAINFRAME_TRIGGER_IDS, type Cinema2MainframeTriggerId } from './mainframe/Cinema2MainframePatternController'
import type { Cinema2MainframeMusicalCue, Cinema2MainframeMusicalCueKind } from './mainframe/Cinema2MainframeMusicAdapter'
import { CINEMA2_MAINFRAME_IMPULSE_IDS } from './mainframe/Cinema2MainframeReactivity'
import { solveCanopyPanels, type CanopyDesign, type CanopyDrive } from './canopy/Cinema2CanopyChoreography'
import {
  CANOPY_DEFAULT_PATTERN,
  CANOPY_MIN_INCLINATION,
  CANOPY_MAX_INCLINATION,
  CANOPY_DEFAULT_STRUCTURE,
  CANOPY_PATTERN_IDS,
  clampCanopy,
  clampCanopyStructure,
  type CanopyPatternId,
  type CanopyStructure,
} from './canopy/Cinema2CanopyDomain'
import {
  CANOPY_INSTANCE_FLOATS,
  CANOPY_MAX_INSTANCES,
  buildCanopyLayout,
  canopyInstanceCounts,
  createCanopyPanelState,
  packCanopyInstances,
  type CanopyLayout,
  type CanopyPanelState,
} from './canopy/Cinema2CanopyLayout'
import { Cinema2CanopyOrchestration } from './canopy/Cinema2CanopyOrchestration'
import { Cinema2CanopyRenderer, type CanopyDrawState } from './canopy/Cinema2CanopyRenderer'
import { CANOPY_OBSERVATORY_LIGHT_GROUPS } from './canopy/Cinema2CanopyObservatory'
import { Cinema2MediaSlotRuntime } from '../media/Cinema2MediaSlotRuntime'
import { Cinema2EverywherePool, EVERYWHERE_POOL_SLOTS } from './everywhere/Cinema2EverywherePool'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity } from './Cinema2AfterhoursNativeModule'

export const CINEMA2_CANOPY_NATIVE_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('canopy-native')
export const CINEMA2_CANOPY_NATIVE_MODULE_VERSION = 1 as const

const DEFAULT_PRIMARY: Cinema2Color = [.549, .859, 1, 1]
const DEFAULT_SECONDARY: Cinema2Color = [1, .38, .055, 1]
const DEFAULT_ACCENT: Cinema2Color = [.922, .961, 1, 1]
const DEFAULT_STRUCTURE_COLOR: Cinema2Color = [.086, .106, .129, 1]

export interface Cinema2CanopyRendererLike {
  draw(state: Readonly<CanopyDrawState>): void
  estimateGpuBytes(): number
  dispose(): void
}

export interface Cinema2CanopyModuleInspection {
  /** What the music is choosing for Pattern Change and the Trigger while Auto Performance is on (see Cinema2PatternControlResolver). */
  readonly effectivePatternChange: boolean | null
  readonly effectiveTrigger: Cinema2MainframeTriggerId | null
  readonly patternControlsAutomatic: boolean
  readonly panelCount: number
  readonly instanceCount: number
  readonly installationLightGroups: readonly string[]
  readonly authoredPattern: CanopyPatternId
  readonly activePattern: CanopyPatternId
  readonly patternChange: boolean
  readonly trigger: Cinema2MainframeTriggerId
  readonly bpmSync: boolean
  readonly autoPerformance: boolean
  readonly drive: Readonly<CanopyDrive> | null
  /** Copies of solved panel inclination in radians, channel emission and impact accent. */
  readonly inclination: Float32Array
  readonly emission: Float32Array
  readonly accent: Float32Array
  readonly estimatedGpuBytes: number
  readonly poolStep: number
  readonly poolReadyChannels: number
}

export function createCinema2CanopyNativeModuleDefinition(
  options: { createRenderer?: (gl: WebGL2RenderingContext) => Cinema2CanopyRendererLike } = {},
): Readonly<Cinema2ModuleTypeDefinition> {
  const createRenderer = options.createRenderer ?? (gl => new Cinema2CanopyRenderer(gl))
  return Object.freeze({
    typeId: CINEMA2_CANOPY_NATIVE_MODULE_TYPE_ID,
    version: CINEMA2_CANOPY_NATIVE_MODULE_VERSION,
    validate: validateModule,
    create(context: Cinema2ModuleCreateContext) {
      const renderer = context.resources.acquire('canopy:iris-v1', 'Cinema2CanopyRenderer', gl => createRenderer(gl), value => value.dispose())
      const estimatedGpuBytes = renderer.estimateGpuBytes()
      context.resources.reportGpuBytes(estimatedGpuBytes)
      const pool = context.mediaPoolSource ? context.resources.acquire('canopy:pool', 'CanopyMediaPool', gl =>
        new Cinema2EverywherePool(context.mediaPoolSource!, new Cinema2MediaSlotRuntime(gl, EVERYWHERE_POOL_SLOTS)), value => value.dispose()) : null
      let mediaIdentity = ''
      let lastMediaTime: number | null = null
      let lastPoolTrigger: string | null = null
      let reportedGpuBytes = estimatedGpuBytes

      const instances = new Float32Array(CANOPY_MAX_INSTANCES * CANOPY_INSTANCE_FLOATS)
      let design = resolveDesign(context.parameters)
      let layout: Readonly<CanopyLayout> = buildCanopyLayout(design.structure)
      let layoutKey = structureKey(design.structure)
      let panels: CanopyPanelState = createCanopyPanelState(layout.fixtures.length)
      const previousInclination = new Float32Array(16)
      const angularVelocity = new Float32Array(16)
      let counts = canopyInstanceCounts(layout)
      let drive: Readonly<CanopyDrive> | null = null
      // Filled only by the engine-owned choreography dispatcher before module.update; there is no second subscription to the audio bus.
      const musicalCues: Cinema2MainframeMusicalCue[] = []
      const patternControls = new Cinema2PatternControlResolver<Cinema2MainframeTriggerId>()
      const orchestration = new Cinema2CanopyOrchestration(index => context.randomness.sample('canopy-pattern-cycle', index), design.pattern)

      const provider = Object.freeze({
        id: `${context.module.id}:canopy`,
        moduleId: context.module.id,
        intent: 'world' as const,
        execute(execution: Cinema2ModuleRenderExecutionContext) {
          if (!execution.depthAvailable) throw new Error(`Cinema CANOPY module "${context.module.id}" requires a render target with a depth attachment.`)
          if (!execution.camera) throw new Error(`Cinema CANOPY module "${context.module.id}" requires final Camera Runtime state.`)
          const p = context.parameters
          const poolSelected = context.mediaPoolSource?.getSelection() != null
          const feeds = pool?.getResources() ?? []
          const wallMedia = poolSelected
            ? feeds[(pool?.step ?? 0) % Math.max(1, pool?.count ?? 0)] ?? feeds.find(Boolean) ?? null
            : context.media.get('wallMedia')
          renderer.draw({
            viewProjection: execution.camera.viewProjectionMatrix,
            cameraPosition: execution.camera.position,
            primary: rgb(readColor(p, 'primaryColor', DEFAULT_PRIMARY)),
            secondary: rgb(readColor(p, 'secondaryColor', DEFAULT_SECONDARY)),
            accent: rgb(readColor(p, 'accentColor', DEFAULT_ACCENT)),
            structure: rgb(readColor(p, 'structureColor', DEFAULT_STRUCTURE_COLOR)),
            environment: rgb(readColor(p, 'environmentColor', [.035, .043, .055, 1])),
            lightSpill: clampCanopy(readNumber(p, 'lightSpill', .65), 0, 1),
            quality: String(p.get('qualityMode') ?? 'high'),
            instances,
            boxCount: counts.boxes,
            diffuserCount: counts.diffusers,
            installationIntensity: clampCanopy(readNumber(p, 'masterIntensity', 0.78), 0, 1),
            screenTimeSeconds: execution.frame.elapsedTimeSec,
            wallMedia,
            mediaFit: p.get('mediaFit') === 'contain' ? 'contain' : p.get('mediaFit') === 'fill' ? 'fill' : 'cover',
          })
          const bytes = estimatedGpuBytes + feeds.reduce((sum, feed) => sum + (feed ? feed.width * feed.height * 4 : 0), 0)
          if (bytes !== reportedGpuBytes) { reportedGpuBytes = bytes; context.resources.reportGpuBytes(bytes) }
        },
      })

      return {
        lifecycle: {
          update: ({ parameters, frame }: Cinema2ModuleUpdateContext) => {
            const time = frame.transport?.timeSec ?? frame.elapsedTimeSec
            const identity = JSON.stringify([frame.contextGeneration, frame.transport?.trackId, frame.audio?.upstream.sourceId,
              frame.audio?.upstream.publisherId, frame.audio?.discontinuity.generation, frame.audio?.upstream.analysisRevision, frame.audio?.upstream.timelineRevision])
            const reset = identity !== mediaIdentity || (lastMediaTime != null && (time < lastMediaTime - .035 || time - lastMediaTime > Math.max(1, frame.deltaTimeSec * 6)))
            const trigger = CINEMA2_AFTERHOURS_TRIGGER_IDS.find(id => id === parameters.get('poolTrigger')) ?? 'bar4'
            const active = frame.transport?.playing === true && frame.transport.animationActive && !frame.transport.paused
            pool?.update(identity, active ? resolveCinema2AfterhoursTriggerEventIdentity(frame, trigger, reset ? null : lastMediaTime) : null,
              reset, !active, trigger !== lastPoolTrigger)
            mediaIdentity = identity
            lastMediaTime = time
            lastPoolTrigger = trigger
            design = resolveDesign(parameters)
            const key = structureKey(design.structure)
            if (key !== layoutKey) {
              layoutKey = key
              layout = buildCanopyLayout(design.structure)
              panels = createCanopyPanelState(layout.fixtures.length)
              counts = canopyInstanceCounts(layout)
            }
            // With Auto Performance on and music playing, Pattern Change and the Trigger are the music's choice (the saved values are never written to).
            const control = patternControls.update({
              saved: { patternChange: design.patternChange, trigger: design.trigger }, mood: frame.mood,
              autoPerformance: design.autoPerformance && frame.transport?.playing === true && !frame.transport.paused,
            })
            drive = orchestration.update(frame, {
              pattern: design.pattern, patternChange: control.patternChange, trigger: control.trigger, bpmSync: design.bpmSync, motionSpeed: design.motionSpeed, transitionSmoothness: design.transitionSmoothness,
            }, musicalCues.splice(0))
            previousInclination.set(panels.inclination)
            solveCanopyPanels(layout, design, drive, panels)
            // Bounded angular acceleration prevents a shared kick/drop impulse from snapping rigid hardware.
            // No second clock: use only the host visual delta, and reconstruct immediately on discontinuities.
            const dt = clampCanopy(frame.deltaTimeSec, 0, .05)
            for (let i = 0; i < panels.inclination.length; i++) {
              const target = panels.inclination[i]!
              if (reset || !design.motionAmount || !design.heightRange || !frame.transport?.sourcePresent) {
                angularVelocity[i] = 0
              } else if (frame.transport.paused || dt === 0) {
                panels.inclination[i] = previousInclination[i]!
              } else {
                const difference = target - previousInclination[i]!
                const wanted = clampCanopy(difference * 9, -.48, .48)
                const velocity = clampCanopy(wanted, angularVelocity[i]! - 2.4 * dt, angularVelocity[i]! + 2.4 * dt)
                const step = velocity * dt
                panels.inclination[i] = clampCanopy(previousInclination[i]! + (Math.abs(step) > Math.abs(difference) ? difference : step), CANOPY_MIN_INCLINATION, CANOPY_MAX_INCLINATION)
                angularVelocity[i] = Math.abs(step) > Math.abs(difference) ? 0 : velocity
              }
            }
            packCanopyInstances(layout, panels, instances)
            // Opt-in test seam: a browser harness that installs this object receives each frame's solved panels. Nothing reads it in production.
            const probe = (globalThis as { __CINEMA2_CANOPY_PROBE__?: { latest: unknown } }).__CINEMA2_CANOPY_PROBE__
            if (probe) probe.latest = { pattern: drive.pattern, previous: drive.previous?.pattern ?? null, phase: drive.phase, musicActive: drive.musicActive, panelCount: layout.fixtures.length, inclination: Array.from(panels.inclination), emission: Array.from(panels.emission), accent: Array.from(panels.accent) }
          },
          dispose() {
            orchestration.reset()
            patternControls.reset()
            musicalCues.splice(0)
            drive = null
          },
        },
        handleAction: (action: string, event: Readonly<Cinema2DispatchedTargetAction>) => {
          if (action !== 'musicalCue' || !event.eventId || !event.payload || typeof event.payload !== 'object' || Array.isArray(event.payload)) return
          const kind = (event.payload as { kind?: unknown }).kind
          if (typeof kind !== 'string' || kind === 'eightBeat' || !CINEMA2_MAINFRAME_IMPULSE_IDS.includes(kind as Cinema2MainframeMusicalCueKind)) return
          if (musicalCues.some(cue => cue.dispatchedEventId === event.eventId)) return
          if (musicalCues.length >= 128) musicalCues.shift()
          musicalCues.push({ kind: kind as Cinema2MainframeMusicalCueKind, dispatchedEventId: event.eventId })
        },
        render: { providers: Object.freeze([provider]) },
        inspect: (): Cinema2CanopyModuleInspection => ({
          ...patternControls.inspect(),
          panelCount: layout.fixtures.length,
          instanceCount: counts.total,
          installationLightGroups: CANOPY_OBSERVATORY_LIGHT_GROUPS,
          authoredPattern: design.pattern,
          activePattern: orchestration.inspect().activePattern,
          patternChange: design.patternChange,
          trigger: design.trigger,
          bpmSync: design.bpmSync,
          autoPerformance: design.autoPerformance,
          drive,
          inclination: Float32Array.from(panels.inclination),
          emission: Float32Array.from(panels.emission),
          accent: Float32Array.from(panels.accent),
          estimatedGpuBytes: reportedGpuBytes,
          poolStep: pool?.step ?? 0,
          poolReadyChannels: pool?.getResources().filter(Boolean).length ?? 0,
        }),
      }
    },
  })
}

export const cinema2CanopyNativeModuleDefinition = createCinema2CanopyNativeModuleDefinition()

type Parameters = Cinema2ModuleCreateContext['parameters']

interface ResolvedDesign extends CanopyDesign {
  readonly pattern: CanopyPatternId
  readonly patternChange: boolean
  readonly trigger: Cinema2MainframeTriggerId
  readonly bpmSync: boolean
  readonly motionSpeed: number
  readonly transitionSmoothness: number
}

function resolveDesign(parameters: Parameters): Readonly<ResolvedDesign> {
  const pattern = parameters.get('pattern')
  const trigger = parameters.get('trigger')
  return Object.freeze({
    pattern: typeof pattern === 'string' && CANOPY_PATTERN_IDS.includes(pattern as CanopyPatternId) ? pattern as CanopyPatternId : CANOPY_DEFAULT_PATTERN,
    patternChange: readBoolean(parameters, 'patternChange', false),
    trigger: typeof trigger === 'string' && CINEMA2_MAINFRAME_TRIGGER_IDS.includes(trigger as Cinema2MainframeTriggerId) ? trigger as Cinema2MainframeTriggerId : 'bar4',
    bpmSync: readBoolean(parameters, 'bpmSync', true),
    autoPerformance: readBoolean(parameters, 'autoPerformance', false),
    masterIntensity: clampCanopy(readNumber(parameters, 'masterIntensity', 0.78), 0, 1),
    motionAmount: clampCanopy(readNumber(parameters, 'motionAmount', 0.55), 0, 1),
    motionSpeed: clampCanopy(readNumber(parameters, 'motionSpeed', 1), 0.3, 2),
    transitionSmoothness: clampCanopy(readNumber(parameters, 'transitionSmoothness', .5), 0, 1),
    heightRange: clampCanopy(readNumber(parameters, 'heightRange', 0.6), 0, 0.8),
    symmetry: readBoolean(parameters, 'symmetry', true),
    idleGlow: clampCanopy(readNumber(parameters, 'idleGlow', 0.28), 0, 0.6),
    accentStrength: clampCanopy(readNumber(parameters, 'accentStrength', 0.55), 0, 1),
    structure: clampCanopyStructure({
      ...CANOPY_DEFAULT_STRUCTURE,
      apertureSize: readNumber(parameters, 'apertureSize', CANOPY_DEFAULT_STRUCTURE.apertureSize),
      panelInclination: readNumber(parameters, 'panelInclination', CANOPY_DEFAULT_STRUCTURE.panelInclination),
    }),
  })
}

const structureKey = (s: Readonly<CanopyStructure>) => `${s.apertureSize}|${s.panelInclination}`

function validateModule(module: Readonly<Cinema2ModuleManifest>): readonly Cinema2ModuleDiagnostic[] {
  const diagnostics: Cinema2ModuleDiagnostic[] = []
  const pattern = module.parameters?.pattern
  if (pattern !== undefined && !(typeof pattern === 'string' && CANOPY_PATTERN_IDS.includes(pattern as CanopyPatternId))) {
    diagnostics.push({ code: 'CINEMA2_CANOPY_PATTERN_INVALID', path: '$.parameters.pattern', message: `CANOPY pattern must be one of: ${CANOPY_PATTERN_IDS.join(', ')}.` })
  }
  const trigger = module.parameters?.trigger
  if (trigger !== undefined && !(typeof trigger === 'string' && CINEMA2_MAINFRAME_TRIGGER_IDS.includes(trigger as Cinema2MainframeTriggerId))) {
    diagnostics.push({ code: 'CINEMA2_CANOPY_TRIGGER_INVALID', path: '$.parameters.trigger', message: `CANOPY trigger must be one of: ${CINEMA2_MAINFRAME_TRIGGER_IDS.join(', ')}.` })
  }
  return Object.freeze(diagnostics.map(diagnostic => Object.freeze(diagnostic)))
}

function readNumber(parameters: Parameters, name: string, fallback: number): number {
  const value = parameters.get(name)
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}
function readBoolean(parameters: Parameters, name: string, fallback: boolean): boolean {
  const value = parameters.get(name)
  return typeof value === 'boolean' ? value : fallback
}
function readColor(parameters: Parameters, name: string, fallback: Cinema2Color): Cinema2Color {
  const value = parameters.get(name)
  return Array.isArray(value) && value.length === 4 && value.every(component => typeof component === 'number' && Number.isFinite(component))
    ? value as unknown as Cinema2Color
    : fallback
}
function rgb(value: Cinema2Color): readonly [number, number, number] { return [value[0], value[1], value[2]] }

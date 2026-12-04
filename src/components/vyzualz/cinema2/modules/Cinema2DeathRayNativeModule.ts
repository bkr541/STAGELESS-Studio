import { resolveMusicalPerformance, publishMusicalPerformance, getMusicalPerformance } from '../choreography/musical/integration';
import type { MusicalPerformance } from '../choreography/musical/types';
import { DEATH_RAY_MUSICAL_AUTHORING } from './deathRay/Cinema2DeathRayMusicalAuthoring';
import type * as THREE from 'three';
import { cinema2StableId, type Cinema2ModuleTypeId } from '../contracts/Cinema2NativePresetManifest';
import type { Cinema2ModuleUpdateContext } from './Cinema2ModuleContracts';
import type { Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary';
import { createCinema2ThreeSceneModuleDefinition } from './Cinema2ThreeSceneModule';
import { Cinema2PatternControlResolver } from '../conductor/Cinema2PatternControls';
import { Cinema2BeatClock } from './Cinema2BeatClock';
import { Cinema2PatternAutoPerformance } from './mainframe/Cinema2PatternAutoPerformance';
import { resolveCinema2AfterhoursTriggerEventIdentity } from './Cinema2AfterhoursNativeModule';
import { Cinema2MainframePatternController, resolveCinema2MainframeTriggerEventIdentity, CINEMA2_MAINFRAME_TRIGGER_IDS, type Cinema2MainframeTriggerId } from './mainframe/Cinema2MainframePatternController';
import { Cinema2MainframeBeatClockResolver } from './mainframe/Cinema2MainframePatternEngine';
import { DEATH_RAY_PATTERN_IDS, deathRayProgram, type DeathRayPattern } from './deathRay/Cinema2DeathRayPatterns';
import { Cinema2DeathRayScene } from './deathRay/Cinema2DeathRayScene';
export const CINEMA2_DEATH_RAY_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('death-ray-native');
export class Cinema2DeathRayController {
    private scene: Cinema2DeathRayScene | null = null;
    private readonly clock = new Cinema2BeatClock();
    private readonly triggerClock = new Cinema2MainframeBeatClockResolver();
    private readonly selection = new Cinema2MainframePatternController<DeathRayPattern>(DEATH_RAY_PATTERN_IDS, 'sentinel');
    private readonly policy = new Cinema2PatternControlResolver<Cinema2MainframeTriggerId>();
    private readonly performance = new Cinema2PatternAutoPerformance<DeathRayPattern>({ buildPattern: 'singularity', dropPattern: 'annihilation', buildMaxBeats: 32, dropBeats: 8,
        mood: { options: { calm: ['sentinel', 'surveillance'], driving: ['crossfire', 'overclock'], tense: ['lockdown', 'singularity'], peak: ['overclock', 'inversion'] } } });
    private musical: MusicalPerformance | null = null;
    private overrideReason: string | null = null;
    private params: Cinema2ModuleUpdateContext['parameters'] | null = null;
    private pattern: DeathRayPattern = 'sentinel';
    private beats = 0;
    private performanceBeat = 0;
    private previousTimeSec: number | null = null;
    private previousTriggerBeat: number | null = null;
    private previousTimestamp: number | null = null;
    private identity: string | null = null;
    private authoredPattern: DeathRayPattern | null = null;
    private editRevision: number | null = null;
    private drawDelta = 0;
    private resetPose = false;
    private cameraOrbit = 0;
    private fog: THREE.FogExp2 | null = null;
    constructor(private readonly library: Cinema2ThreeLibrary) { }
    attach(root: THREE.Object3D): void { this.scene = new Cinema2DeathRayScene(this.library, root); this.fog = new this.library.THREE.FogExp2('#090c10', .008); }
    update({ frame, parameters }: Cinema2ModuleUpdateContext): void {
        this.params = parameters;
        const time = frame.audio?.upstream.timeSec ?? frame.transport?.timeSec ?? frame.elapsedTimeSec;
        const identity = JSON.stringify([frame.contextGeneration, frame.transport?.trackId, frame.audio?.upstream.sourceId, frame.audio?.upstream.analysisRevision, frame.audio?.upstream.timelineRevision, frame.audio?.discontinuity.generation]);
        const reset = identity !== this.identity || (this.previousTimeSec != null && (time < this.previousTimeSec - .01 || time - this.previousTimeSec > Math.max(1, frame.deltaTimeSec * 4)));
        this.resetPose = reset;
        if (reset) {
            this.clock.reset();
            this.selection.reset();
            this.policy.reset();
            this.performance.reset();
            this.triggerClock.reset();
        }
        const active = !frame.transport?.paused && (!frame.transport?.sourcePresent || frame.transport.animationActive !== false);
        const idleDelta = this.previousTimestamp == null ? 0 : Math.max(0, (frame.timestampMs - this.previousTimestamp) / 1000);
        const delta = Math.min(.1, Math.max(0, frame.transport?.sourcePresent ? frame.deltaTimeSec : idleDelta));
        this.drawDelta = active ? delta : 0;
        this.previousTimestamp = frame.timestampMs;
        const timingFrame = { ...frame, elapsedTimeSec: frame.audio?.upstream.timeSec ?? frame.transport?.timeSec ?? frame.elapsedTimeSec, deltaTimeSec: active ? delta : 0, ...(frame.transport ? { transport: { ...frame.transport, animationActive: active } } : {}) };
        this.beats = this.clock.update(timingFrame, parameters.get('bpmSync') !== false).beats;
        const authored = readPattern(parameters.get('pattern'));
        const revision = parameters.getEditRevision?.('pattern') ?? 0;
        const edited = (this.editRevision != null && revision !== this.editRevision) || (this.authoredPattern != null && authored !== this.authoredPattern);
        const savedTrigger = (CINEMA2_MAINFRAME_TRIGGER_IDS as readonly string[]).includes(parameters.get('trigger') as string) ? parameters.get('trigger') as Cinema2MainframeTriggerId : 'bar4';
        const auto = parameters.get('autoPerformance') === true && this.number('reactivity', .7, 0, 1) > 0 && frame.transport?.sourcePresent === true && (frame.transport.playing || frame.transport.paused) && frame.mood != null;
        const musical = resolveMusicalPerformance(frame, DEATH_RAY_MUSICAL_AUTHORING, 'drmvyz.cinema2.death-ray', auto, parameters.get('bpmSync') !== false);
        this.musical = musical?.performance ?? null;
        if (musical)
            publishMusicalPerformance(musical);
        // With Auto Performance on, Pattern Change and the Trigger are the music's choice; the saved values apply again, unchanged, the moment it is off.
        const controls = this.policy.update({ saved: { patternChange: parameters.get('patternChange') === true, trigger: savedTrigger }, mood: frame.mood, autoPerformance: auto });
        const triggerTiming = this.triggerClock.resolve(timingFrame, true);
        const drop = resolveCinema2AfterhoursTriggerEventIdentity(frame, 'drop', this.previousTimeSec);
        const selected = this.selection.update({
            authoredPattern: authored, patternChange: controls.patternChange, trigger: controls.trigger,
            triggerEventId: controls.trigger === 'drop' ? drop : resolveCinema2MainframeTriggerEventIdentity(frame, controls.trigger, this.previousTimeSec, drop, { previousBeat: this.previousTriggerBeat, current: triggerTiming }),
            absoluteBeat: this.beats, reset: reset || edited,
        });
        const performing = this.performance.update({
            enabled: auto, absoluteBeat: this.beats, buildCharge: frame.mood?.silence && frame.mood.silence > .5 ? 0 : frame.director?.context.build.available ? frame.director.context.build.value ?? 0 : 0,
            dropEventId: drop, patternEdited: edited, reset, basePattern: selected.activePattern, patternChange: controls.patternChange, mood: frame.mood, deltaTimeSec: frame.deltaTimeSec, seed: identity,
        });
        this.overrideReason = performing.reason;
        this.performanceBeat=performing.pattern && (performing.reason==='build'||performing.reason==='drop')?Math.max(0,this.beats-performing.startBeat):this.beats;
        const candidate = performing.pattern ?? (this.musical?.pattern ? readPattern(this.musical.pattern) : selected.activePattern);
        const next = auto && candidate === 'annihilation' && (frame.mood?.energy ?? 0) < .65 ? 'crossfire' : candidate;
        if (next !== this.pattern) {
            this.pattern = next;
        }
        this.previousTriggerBeat = triggerTiming.beats;
        this.previousTimeSec = time;
        this.identity = identity;
        this.authoredPattern = authored;
        this.editRevision = revision;
    }
    beforeDraw(_quality?: unknown, camera?: Readonly<{
        position: readonly [
            number,
            number,
            number
        ];
    }>): void {
        if (!this.params)
            return;
        const program = deathRayProgram(this.pattern, this.performanceBeat);
        // Continuous mechanical rates ease across program changes; pooled heads and beam directions carry their previous transform.
        const amount = { sentinel: .06, surveillance: .2, crossfire: -.18, overclock: .3, lockdown: 0, inversion: .42, annihilation: .22, singularity: .08 }[this.pattern] * Math.sin(this.beats * .12) * this.number('movement', 1, 0, 2);
        if(this.number('cameraSpeed',1,0,2)>0)this.cameraOrbit += (amount - this.cameraOrbit) * (this.resetPose ? 1 : 1 - Math.exp(-this.drawDelta * 2));
        this.scene?.update(this.params, program, this.beats, this.drawDelta, this.resetPose, camera?.position, this.musical);
        this.resetPose = false;
    }
    cameraOrbitRadians(): number { return this.cameraOrbit; }
    prepareRender(_renderer: THREE.WebGLRenderer, scene: THREE.Scene): void { if (this.fog) {
        this.fog.density = this.number('atmosphere', .012, 0, .035);
        const bg = this.params?.get('voidColor');
        if (Array.isArray(bg))
            this.fog.color.setRGB(Number(bg[0]), Number(bg[1]), Number(bg[2]), this.library.THREE.SRGBColorSpace);
        scene.fog = this.fog;
    } this.scene?.prepare(scene); const gain = this.number('intensity', 1, 0, 2); scene.environmentIntensity *= gain; scene.traverse(o => { const l = o as THREE.Light; if (l.isLight)
        l.intensity *= gain; }); }
    private number(name: string, fallback: number, min: number, max: number): number { const v = this.params?.get(name); return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback; }
    inspect(): Readonly<Record<string, unknown>> { return { pattern: this.pattern, beats: this.beats, overrideReason: this.overrideReason, motifIds: this.musical?.motifIds ?? [], ...this.scene?.inspect() }; }
    dispose(): void { if (getMusicalPerformance()?.score.presetId === 'drmvyz.cinema2.death-ray')
        publishMusicalPerformance(null); this.scene?.dispose(); this.scene = null; this.clock.reset(); this.selection.reset(); this.policy.reset(); this.performance.reset(); this.triggerClock.reset(); this.params = null; }
}
function readPattern(value: unknown): DeathRayPattern { return (DEATH_RAY_PATTERN_IDS as readonly unknown[]).includes(value) ? value as DeathRayPattern : 'sentinel'; }
export const cinema2DeathRayModuleDefinition = createCinema2ThreeSceneModuleDefinition({ typeId: CINEMA2_DEATH_RAY_MODULE_TYPE_ID, resourceKey: 'death-ray-native:bridge', createModelController: library => new Cinema2DeathRayController(library) });

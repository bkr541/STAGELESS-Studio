import { DEATH_RAY_MUSICAL_AUTHORING } from '../modules/deathRay/Cinema2DeathRayMusicalAuthoring';
import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2EffectId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2Vector3, type Cinema2RenderTargetId, type Cinema2SceneNodeId, } from '../contracts/Cinema2NativePresetManifest';
import { CINEMA2_DEATH_RAY_MODULE_TYPE_ID } from '../modules/Cinema2DeathRayNativeModule';
import { DEATH_RAY_PATTERNS, DEATH_RAY_FORMATIONS, DEATH_RAY_LASERS } from '../modules/deathRay/Cinema2DeathRayPatterns';
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset';
import { withCinema2MoodDrives, type Cinema2MoodDrive } from './Cinema2MoodConductorAuthoring';
export const CINEMA2_DEATH_RAY_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.death-ray');
export const deathRayParameterId = (name: string) => cinema2StableId<Cinema2ParameterId>(`death-ray-${name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`);
const bind = (name: string) => cinema2Ref(deathRayParameterId(name));
const base = { section: 'Design', exposure: 'primary', persistence: 'preset', reset: 'authored-default' } as const;
const number = (name: string, label: string, parent: Cinema2ParameterManifest['designParentGroup'], value: number, min: number, max: number, order: number, group?: string, description?: string, step = .01): Cinema2ParameterManifest => ({ ...base, id: deathRayParameterId(name), label, type: 'float', defaultValue: value, min, max, step, designParentGroup: parent, order, group, ...(description ? { description } : {}) });
const toggle = (name: string, label: string, parent: Cinema2ParameterManifest['designParentGroup'], value: boolean, order: number, description?: string): Cinema2ParameterManifest => ({ ...base, id: deathRayParameterId(name), label, type: 'boolean', defaultValue: value, designParentGroup: parent, order, ...(description ? { description } : {}) });
const choice = (name: string, label: string, options: readonly string[], value: string, group: string, order: number): Cinema2ParameterManifest => ({ ...base, id: deathRayParameterId(name), label, type: 'enum', defaultValue: value, options: options.map(value => ({ value, label: value === 'pattern' ? 'Follow Pattern' : value.charAt(0).toUpperCase() + value.slice(1) })), designParentGroup: 'design', group, order });
const PALETTE = { voidColor: [9 / 255, 12 / 255, 16 / 255, 1], metalColor: [34 / 255, 39 / 255, 45 / 255, 1], chromeColor: [170 / 255, 182 / 255, 194 / 255, 1], laserColor: [1, 24 / 255, 56 / 255, 1], supportColor: [64 / 255, 86 / 255, 107 / 255, 1], highlightColor: [1, 242 / 255, 239 / 255, 1] };
const LABELS = { voidColor: 'Carbon Black', metalColor: 'Black Titanium', chromeColor: 'Liquid Chrome', laserColor: 'Optical Red', supportColor: 'Gunmetal Blue', highlightColor: 'Superheated White' };
const PARAMETERS: readonly Cinema2ParameterManifest[] = [
    toggle('bpmSync', 'BPM Sync', 'master-controls', true, 0, 'Locks mechanical motion, optical scanning and the shared camera to the music. Off uses the authored 120 BPM rate.'),
    number('intensity', 'Intensity', 'master-controls', 1, 0, 2, 1),
    number('reactivity', 'Audio Reactivity', 'master-controls', .7, 0, 1, 2),
    toggle('zoomOnKick', 'Zoom on Kick', 'master-controls', true, 3),
    toggle('autoPerformance', 'Auto Performance', 'master-controls', false, 4, 'Shared musical direction: Singularity builds, bounded Annihilation drops, and recovery to the base pattern.'),
    { ...base, id: deathRayParameterId('pattern'), label: 'Pattern', type: 'enum', defaultValue: 'sentinel', options: DEATH_RAY_PATTERNS, designParentGroup: 'design', group: 'Pattern', order: 0 },
    { ...toggle('patternChange', 'Pattern Change', 'design', false, 1), group: 'Pattern' },
    { ...base, id: deathRayParameterId('trigger'), label: 'Trigger', type: 'enum', defaultValue: 'bar4', options: CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, designParentGroup: 'design', group: 'Pattern', order: 2, visibleWhen: [{ kind: 'parameter-equals', parameterId: deathRayParameterId('patternChange'), value: true }] },
    choice('formation', 'Formation', ['pattern', ...DEATH_RAY_FORMATIONS], 'pattern', 'Skulls', 0),
    { ...number('skullCount', 'Skull Count', 'design', 6, 1, 6, 1, 'Skulls', 'Maximum heads available to the selected formation.', 1), type: 'integer' },
    number('orbitalRadius', 'Orbital Radius', 'design', 3, 1.5, 5, 2, 'Skulls'), number('skullScale', 'Skull Scale', 'design', 1, .5, 1.5, 3, 'Skulls'),
    number('skullSpeed', 'Skull Rotation Speed', 'design', 1, 0, 2, 4, 'Skulls'), number('headTracking', 'Head Tracking', 'design', 1, 0, 1.5, 5, 'Skulls'), number('jaw', 'Jaw Articulation', 'design', .65, 0, 1.5, 6, 'Skulls'),
    choice('metalFinish', 'Metal Finish', ['polished', 'brushed'], 'polished', 'Materials', 0), number('roughness', 'Surface Roughness', 'design', .25, .08, .7, 1, 'Materials'), number('reflection', 'Reflection Intensity', 'design', 1.5, 0, 3, 2, 'Materials'),
    number('chamberDepth', 'Chamber Depth', 'design', 1, .5, 1.5, 0, 'Environment'), number('mechanicalDensity', 'Mechanical Density', 'design', 1, .35, 1, 1, 'Environment'),
    number('environmentSpeed', 'Rotation Speed', 'design', 1, 0, 2, 2, 'Environment'), { ...toggle('counterRotation', 'Counter-Rotation', 'design', true, 3), group: 'Environment' }, number('environmentScale', 'Environmental Scale', 'design', 1, .8, 1.4, 4, 'Environment'),
    choice('laserMode', 'Laser Mode', ['pattern', ...DEATH_RAY_LASERS], 'pattern', 'Optics', 0), number('laserIntensity', 'Laser Intensity', 'design', 1, 0, 3, 1, 'Optics'), number('beamWidth', 'Beam Width', 'design', 1, .25, 3, 2, 'Optics'), number('beamLength', 'Beam Length', 'design', 22, 3, 40, 3, 'Optics'), number('sweepAngle', 'Sweep Angle', 'design', 5, 0, 12, 4, 'Optics'), number('scanSpeed', 'Scan Speed', 'design', 1, 0, 3, 5, 'Optics'), number('opticalGlow', 'Optical Glow', 'design', 1, 0, 3, 6, 'Optics'),
    number('movement', 'Movement Intensity', 'design', 1, 0, 2, 0, 'Choreography'), number('formationVariation', 'Formation Variation', 'design', 1, 0, 1.5, 1, 'Choreography'), number('environmentMotion', 'Environmental Motion', 'design', 1, 0, 2, 2, 'Choreography'), number('opticalActivity', 'Optical Activity', 'design', 1, 0, 2, 3, 'Choreography'),
    choice('cameraMode', 'Camera Composition', ['choreography', 'close', 'axial', 'low', 'profile', 'roll', 'reveal', 'flythrough', 'manual'], 'choreography', 'Camera', 0),
    number('cameraSpeed', 'Camera Motion', 'design', 1, 0, 2, 1, 'Camera'), ...[number('cameraDistance', 'Camera Distance', 'design', 12, 7, 22, 2, 'Camera'), number('cameraHeading', 'Camera Heading', 'design', 0, -55, 55, 3, 'Camera'), number('cameraElevation', 'Camera Elevation', 'design', 5, -20, 30, 4, 'Camera')].map(p => ({ ...p, visibleWhen: [{ kind: 'parameter-equals' as const, parameterId: deathRayParameterId('cameraMode'), value: 'manual' }] })), number('cameraFov', 'Field of View', 'design', 42, 28, 65, 5, 'Camera'),
    number('atmosphere', 'Atmospheric Density', 'effects', .012, 0, .035, 0), number('bloom', 'Optical Bloom', 'effects', .45, 0, 1.5, 1), number('exposure', 'Exposure', 'effects', 1.1, .5, 2, 2), number('vignette', 'Vignette', 'effects', .25, 0, .7, 3),
    ...Object.entries(PALETTE).map(([name, value], order): Cinema2ParameterManifest => ({ ...base, id: deathRayParameterId(name), label: LABELS[name as keyof typeof LABELS], type: 'color', defaultValue: value, designParentGroup: 'palette', order })),
];
const MODULE_BINDINGS = PARAMETERS.filter(p => !['cameraMode', 'cameraDistance', 'cameraHeading', 'cameraElevation', 'cameraFov', 'bloom', 'exposure', 'vignette'].some(n => p.id === deathRayParameterId(n))).map(p => String(p.id).replace('death-ray-', '').replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()));
const SCORE_CHANNELS = ['pulse', 'lightAccent', 'displacement'];
const HOME_TARGET: Cinema2Vector3 = [0, 0, -1], HOME_EYE: Cinema2Vector3 = [0, .5, 12];
const SHOTS: Record<string, readonly {
    position: Cinema2Vector3;
    target: Cinema2Vector3;
}[]> = {
    choreography: [{ position: [0, .5, 12], target: HOME_TARGET }, { position: [4, 1, 11], target: [0,0,0] }, { position: [-3, -1.6, 10], target: [0, .4, -1] }, { position: [0, 1, 16], target: HOME_TARGET }, { position: [3, 2, 11], target: HOME_TARGET }, { position: [0, .1, 8], target: [0, .1, 0] }],
    close: [{ position: [-1, .4, 7], target: [0, .1, 0] }, { position: [1, .7, 7.5], target: [0, .1, 0] }],
    axial: [{ position: [0, 0, 14], target: [0, 0, -5] }, { position: [.3, .2, 11], target: [0, 0, -5] }],
    low: [{ position: [-2, -2, 11], target: [0, .4, 0] }, { position: [2, -1.5, 12], target: [0, .4, 0] }],
    profile: [{ position: [6, .8, 9], target: [0,0,0] }, { position: [-6, .8, 9], target: [0,0,0] }],
    roll: [{ position: [-2, 1, 12], target: HOME_TARGET }, { position: [2, -1, 12], target: HOME_TARGET }],
    reveal: [{ position: [0, 0, 8], target: HOME_TARGET }, { position: [0, 1, 20], target: [0, 0, -2] }],
    flythrough: [{ position: [-4, 1, 15], target: HOME_TARGET }, { position: [4.5, .7, 3.5], target: [0, 0, -1] }, { position: [0, -1, 11], target: HOME_TARGET }],
};
const root = cinema2StableId<Cinema2SceneNodeId>('death-ray-root');
const scene = cinema2StableId<Cinema2SceneNodeId>('death-ray-scene-node');
const moduleId = cinema2StableId<Cinema2ModuleId>('death-ray-scene');
const camera = cinema2StableId<Cinema2CameraId>('death-ray-camera');
const target = cinema2StableId<Cinema2RenderTargetId>('death-ray-target');
const scenePass = cinema2StableId<Cinema2RenderPassId>('death-ray-world');
const color = cinema2StableId<Cinema2RenderSlotId>('death-ray-world-color');
const outputPass = cinema2StableId<Cinema2RenderPassId>('death-ray-output');
const bloom = cinema2StableId<Cinema2EffectId>('death-ray-source-bloom');
const finish = cinema2StableId<Cinema2EffectId>('death-ray-source-finish');
const bloomPass = cinema2StableId<Cinema2RenderPassId>('death-ray-bloom-pass');
const bloomTarget = cinema2StableId<Cinema2RenderTargetId>('death-ray-bloom-target');
const bloomColor = cinema2StableId<Cinema2RenderSlotId>('death-ray-bloom-color');
const finishPass = cinema2StableId<Cinema2RenderPassId>('death-ray-finish-pass');
const finishTarget = cinema2StableId<Cinema2RenderTargetId>('death-ray-finish-target');
const finishColor = cinema2StableId<Cinema2RenderSlotId>('death-ray-finish-color');
const authored: Readonly<Cinema2NativePresetManifest> = {
    schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID,
    schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,
    id: CINEMA2_DEATH_RAY_PRESET_ID,
    revision: 1,
    musicalChoreography: DEATH_RAY_MUSICAL_AUTHORING,
    metadata: {
        name: 'DEATH RAY',
        description: 'Articulated titanium skulls, eye-mounted death rays and five counter-rotating reactor layers. Six formations and eight mechanical performance programs.',
        author: 'STAGELESS. Robot skull by stayalivedudexxx (CC BY 4.0).',
        tags: ['3d', 'metal', 'laser', 'bass', 'industrial'],
    },
    capabilities: [
        { id: 'render.webgl2', requirement: 'required', purpose: 'Render the original space boi model.' },
        { id: 'render.depth', requirement: 'required', purpose: 'Resolve the figure, the planets and the black water against each other.' },
        { id: 'render.hdr', requirement: 'optional', purpose: 'Let a brightened line bloom before neutral output.' },
        { id: 'scene.3d', requirement: 'required', purpose: 'Place the imported scene in world space.' },
        { id: 'camera.world', requirement: 'required', purpose: 'Frame the scene with a perspective camera.' },
    ],
    scene: {
        roots: [cinema2Ref(root)],
        nodes: [
            { id: root, kind: 'group', coordinateSpace: 'world' },
            { id: scene, kind: 'module', parent: cinema2Ref(root), module: cinema2Ref(moduleId) },
        ],
    },
    modules: [{
            id: moduleId, typeId: CINEMA2_DEATH_RAY_MODULE_TYPE_ID, version: 1,
            config: { panels: [{ position: [-4, 4, 5], target: [0, 0, 0], size: [4, 7], color: [.67, .75, .86], intensity: 5 }, { position: [4, 1, -2], target: [0, 0, 0], size: [3, 6], color: [1, .85, .8], intensity: 4 }], instances: [{ asset: 'cinema2-death-ray-skull', node: scene, preserveMaterials: true, spin: false }], hdr: true },
            parameters: { ...Object.fromEntries(MODULE_BINDINGS.map(name => [name, PARAMETERS.find(parameter => parameter.id === deathRayParameterId(name))!.defaultValue!])), ...Object.fromEntries(SCORE_CHANNELS.map(name => [name, 0])) },
            parameterBindings: Object.fromEntries(MODULE_BINDINGS.map(name => [name, bind(name)])),
        }],
    parameters: PARAMETERS,
    cameras: [{
            id: camera, label: 'Death Ray Cinematic Camera', projection: 'perspective', fovDegrees: 42, minAspect: 16 / 9, near: .05, far: 120, transform: { position: HOME_EYE }, target: HOME_TARGET,
            rig: { kind: 'path', points: SHOTS.choreography, durationSeconds: 48, loop: true },
            rigVariants: { ...Object.fromEntries(Object.entries(SHOTS).map(([key, points]) => [key, { kind: 'path' as const, points, durationSeconds: key === 'choreography' ? 48 : 24, loop: true }])), manual: { kind: 'orbit', radius: 12, azimuthDegrees: 0, elevationDegrees: 5, angularVelocityDegreesPerSecond: 0 } },
            motion: { idleMotion: true, interpolation: 'spline', constantSpeed: true, drift: { rollDegrees: 3, speed: .05 }, tempo: { referenceBpm: 120, flightSpeed: true, minRate: .5, maxRate: 1.5, punch: 1.2 } },
            safety: { minPosition: [-7, -3, 3], maxPosition: [7, 5, 22], minFovDegrees: 28, maxFovDegrees: 65 },
            controls: { rigMode: bind('cameraMode'), motionSpeed: bind('cameraSpeed'), tempoSync: bind('bpmSync'), kickZoom: bind('zoomOnKick'), orbitRadius: bind('cameraDistance'), orbitAzimuthDegrees: bind('cameraHeading'), orbitElevationDegrees: bind('cameraElevation'), fovDegrees: bind('cameraFov') },
        }],
    defaults: { camera: cinema2Ref(camera) },
    lighting: { lights: [{ id: cinema2StableId('death-ray-key'), type: 'directional', color: [.78, .86, 1, 1], intensity: 3, transform: { position: [3, 5, 5] } }, { id: cinema2StableId('death-ray-rim'), type: 'directional', color: [1, .85, .8, 1], intensity: 2, transform: { position: [-4, 1, -3] } }] },
    environment: { backgroundColor: [9 / 255, 12 / 255, 16 / 255, 1], exposure: 1, controls: { backgroundColor: bind('voidColor') } },
    effects: [
        { id: bloom, typeId: cinema2StableId('hdr-bloom'), version: 1, enabled: true, scope: 'output', order: 0,
            parameters: { mix: .45, threshold: 1.2, knee: .2, intensity: 1, spread: .6, levels: 6 }, parameterBindings: { intensity: bind('bloom') } },
        { id: finish, typeId: cinema2StableId('cinematic-finish'), version: 1, enabled: true, scope: 'output', order: 1,
            parameters: { mix: 1, toneMap: 1, exposure: 1, contrast: 1, saturation: 1, temperature: 0, tint: 0, tintAmount: 0, vignette: 0, grain: 0, aberration: 0 }, parameterBindings: { exposure: bind('exposure'), vignette: bind('vignette') } },
    ],
    render: {
        targets: [
            { id: target, descriptor: { size: { kind: 'viewport' }, colorFormat: 'rgba16f', fallbackColorFormat: 'rgba8', depthFormat: 'depth24' } },
            ...[bloomTarget, finishTarget].map(id => ({ id, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const }, ownership: 'transient' as const })),
        ],
        passes: [
            { id: scenePass, kind: 'scene', scene: cinema2Ref(root), outputs: [{ id: color, target: cinema2Ref(target), attachment: 'color' }] },
            { id: bloomPass, kind: 'fullscreen', effect: cinema2Ref(bloom), dependsOn: [cinema2Ref(scenePass)], inputs: [{ id: cinema2StableId('death-ray-bloom-input'), source: { pass: cinema2Ref(scenePass), output: color }, attachment: 'color' }], outputs: [{ id: bloomColor, target: cinema2Ref(bloomTarget), attachment: 'color' }] },
            { id: finishPass, kind: 'fullscreen', effect: cinema2Ref(finish), dependsOn: [cinema2Ref(bloomPass)], inputs: [{ id: cinema2StableId('death-ray-finish-input'), source: { pass: cinema2Ref(bloomPass), output: bloomColor }, attachment: 'color' }], outputs: [{ id: finishColor, target: cinema2Ref(finishTarget), attachment: 'color' }] },
            { id: outputPass, kind: 'output', inputs: [{ id: cinema2StableId('death-ray-input'), source: { pass: cinema2Ref(finishPass), output: finishColor }, attachment: 'color' }] },
        ],
        outputPass: cinema2Ref(outputPass),
    },
    output: { renderPass: cinema2Ref(outputPass), colorSpace: 'srgb', alphaMode: 'opaque' },
};
const moduleTarget = (property: string) => ({ kind: 'module' as const, ref: cinema2Ref(moduleId), property });
const rules: Cinema2ChoreographyRuleManifest[] = [];
const continuous = (name: string, capability: Cinema2CapabilityId, path: Cinema2ChoreographyContinuousSourcePath, property: string, value: number, gated = false) => rules.push({ id: cinema2StableId<Cinema2ChoreographyRuleId>(`death-ray-${name}`), priority: 20, strengthParameter: bind('reactivity'), ...(gated ? { enabledParameter: bind('autoPerformance') } : {}), source: { signal: 'continuous', capability, path, clamp: [0, 1], smoothingMs: 200 }, actions: [{ id: cinema2StableId<Cinema2ChoreographyActionId>(`death-ray-${name}-drive`), target: moduleTarget(property), operation: 'multiply', value }] });
continuous('sub-displacement', 'audio.bands', 'audio.bands.sub', 'environmentScale', 1.1);
continuous('mid-tracking', 'audio.bands', 'audio.bands.mid', 'headTracking', 1.25);
continuous('bass-optics', 'audio.bands', 'audio.bands.bass', 'sweepAngle', 1.3);
continuous('high-lights', 'audio.bands', 'audio.bands.high', 'opticalGlow', 1.35);
continuous('director-motion', 'visual-director.significance', 'director.intensity', 'movement', 1.2, true);
const accent = (signal: 'kick' | 'snare' | 'downbeat' | 'drop', property: string, value: number, release: number) => rules.push({ id: cinema2StableId<Cinema2ChoreographyRuleId>(`death-ray-${signal}-${property.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`), priority: 30, strengthParameter: bind('reactivity'), source: { signal, capability: signal === 'drop' ? 'music.drop' : signal === 'downbeat' ? 'music.downbeat' : 'music.rhythm-events' }, conditions: [{ kind: 'once-per-event' }, ...(signal === 'drop' ? [] : [{ kind: 'not-silent' as const }])], actions: [{ id: cinema2StableId<Cinema2ChoreographyActionId>(`death-ray-${signal}-${property.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}-accent`), target: moduleTarget(property), operation: 'envelope', composition: 'add', value, envelope: { attack: .015, hold: .025, release, unit: 'seconds' }, retrigger: 'restart' }] });
accent('kick', 'pulse', 1, .22);
accent('snare', 'lightAccent', 1, .3);
accent('downbeat', 'displacement', .3, .5);
accent('drop', 'pulse', 1.5, 1.2);
const drive = (id: string, property: string, source: Cinema2MoodDrive['source'], value: number): Cinema2MoodDrive => ({ id, target: property === 'bloom' ? { kind: 'effect', ref: cinema2Ref(bloom), property: 'intensity' } : moduleTarget(property), source, operation: 'multiply', value });
const drives: Cinema2MoodDrive[] = [drive('calm-motion', 'movement', 'mood.calm', .5), drive('drive-environment', 'environmentMotion', 'mood.drive', 1.4), drive('build-scan', 'scanSpeed', 'mood.build', 1.5), drive('build-optics', 'opticalActivity', 'mood.build', 1.4), drive('peak-glow', 'opticalGlow', 'mood.peak', 1.35), drive('peak-bloom', 'bloom', 'mood.peak', 1.3), drive('silence-motion', 'movement', 'mood.silence', .08), drive('silence-optics', 'opticalActivity', 'mood.silence', .1)];
export const CINEMA2_DEATH_RAY_PRESET_MANIFEST: Readonly<Cinema2NativePresetManifest> = withCinema2MoodDrives({ ...authored, capabilities: [...authored.capabilities ?? [], ...(['audio.transport', 'audio.bands', 'audio.features', 'music.rhythm-events', 'music.downbeat', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Use shared musical evidence and creative direction.' }))], choreography: { tempoSyncParameter: bind('bpmSync'), rules } }, { idPrefix: 'death-ray', enabledParameter: deathRayParameterId('autoPerformance'), strengthParameter: deathRayParameterId('reactivity'), patternControls: { patternChange: deathRayParameterId('patternChange'), trigger: deathRayParameterId('trigger') }, drives });

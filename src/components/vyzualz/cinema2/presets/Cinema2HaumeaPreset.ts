import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2CameraRigManifest, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId } from '../contracts/Cinema2NativePresetManifest';
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect';
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect';
import { CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID } from '../effects/Cinema2VolumetricAtmosphereEffect';
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters';
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset';
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring';
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring';
import { HAUMEA_MODULE_TYPE_ID, HAUMEA_PALETTE, HAUMEA_PATTERNS } from '../modules/haumea/HaumeaDomain';
export const CINEMA2_HAUMEA_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.haumea');
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`haumea-${name}`);
const bind = (name: string) => cinema2Ref(id(name));
const moduleId = cinema2StableId<Cinema2ModuleId>('haumea-stage');
const root = cinema2StableId<Cinema2SceneNodeId>('haumea-root'), node = cinema2StableId<Cinema2SceneNodeId>('haumea-world');
const layer = cinema2StableId<Cinema2LayerId>('haumea-layer'), camera = cinema2StableId<Cinema2CameraId>('haumea-camera');
const effectId = (name: string) => cinema2StableId<Cinema2EffectId>(`haumea-${name}`);
const bloom = effectId('bloom'), atmosphere = effectId('atmosphere'), finish = effectId('finish');
const base = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, description: string) => ({ id: id(name), label, description, section: 'Design' as const, designParentGroup: parent, group, order, exposure: 'primary' as const, persistence: 'preset' as const, reset: 'authored-default' as const });
const slider = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: number, min: number, max: number, description: string, manual = false, step = .01): Cinema2ParameterManifest => ({ ...base(name, label, parent, group, order, description), type: 'float', defaultValue, min, max, step, modulatable: !manual, choreographable: !manual });
const toggle = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: boolean, description: string): Cinema2ParameterManifest => ({ ...base(name, label, parent, group, order, description), type: 'boolean', defaultValue });
const choice = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: string, options: readonly {
    value: string;
    label: string;
}[], description: string): Cinema2ParameterManifest => ({ ...base(name, label, parent, group, order, description), type: 'enum', defaultValue, options });
const parameters: readonly Cinema2ParameterManifest[] = [
    CINEMA2_QUALITY_MODE_PARAMETER,
    toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor perform temporary, baseline-relative changes.'),
    toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 2, true, 'Use shared track tempo; Off uses the 120 BPM reference clock.'),
    slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 3, 1, 0, 2, 'Overall source-model and particle brightness; zero hides the environment.'),
    slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 4, .75, 0, 1, 'Amount of shared musical modulation; zero preserves authored values.', true),
    {...choice('motion-safety', 'Motion Safety', 'master-controls', 'Playback', 5, 'full', [{ value: 'full', label: 'Full Motion' }, { value: 'reduced', label: 'Reduced Motion' }, { value: 'lockoff', label: 'Lock Off' }], 'Reduced slows the system; Lock Off holds its current pose and accents.'),exposure:'hidden' as const},
    choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'axial-drift', HAUMEA_PATTERNS, 'Six programs for the original planet, ring, moons and surrounding stars.'),
    toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance on fresh shared musical events.'),
    { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event used to advance the program.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
    slider('movement', 'Movement', 'design', 'System', 1, .6, 0, 1, 'System motion amount; zero holds the current pose.'),
    slider('animation-speed', 'Animation Speed', 'design', 'System', 2, .25, 0, 2, 'Speed of the supplied animation, integrated without jumps.'),
    slider('moon-light', 'Moon Light', 'design', 'System', 3, .12, 0, 1.5, 'Restrained illumination on the original textured moons.'),
    { ...slider('star-count', 'Star Count', 'design', 'Stars', 1, 0, 0, 512, 'Optional depth stars. Off by default for the reference’s black-space composition; quality caps apply.', true, 1), type: 'integer' },
    slider('star-drift', 'Star Drift', 'design', 'Stars', 2, .5, 0, 1, 'Slow rotation of the surrounding star field.'),
    choice('camera-mode', 'Camera Mode', 'design', 'Camera', 1, 'home', [{ value: 'home', label: 'Home' }, { value: 'orbit', label: 'Orbit' }, { value: 'manual', label: 'Manual' }], 'Home makes a slow crescent pass; Orbit reveals the ring through a wider parallax arc; Manual uses the position controls.'),
    toggle('camera-motion', 'Camera Motion', 'design', 'Camera', 2, true, 'Permission for shared camera motion.'),
    slider('camera-amount', 'Camera Amount', 'design', 'Camera', 3, .5, 0, 1, 'Shared camera travel amount; zero holds the view.'),
    slider('camera-distance', 'Distance', 'design', 'Camera', 4, 1.32, 1.25, 12, 'Manual camera distance; the close reference view prioritizes the planet and ring.', true),
    slider('camera-heading', 'Heading', 'design', 'Camera', 5, 3, -35, 35, 'Manual camera heading.', true, 1),
    slider('camera-elevation', 'Elevation', 'design', 'Camera', 6, -9, -20, 30, 'Manual camera elevation.', true, 1),
    slider('key-light', 'Key Light', 'design', 'Lighting', 1, 6, 0, 10, 'Raking ice-white light behind the left limb, revealing the original crater normals.'),
    slider('rim-light', 'Rim Light', 'design', 'Lighting', 2, .035, 0, 3, 'Restrained blue-white edge separation without filling the night side.'),
    slider('bounce-light', 'Ember Bounce', 'design', 'Lighting', 3, 0, 0, .15, 'Low amber light beneath the crescent; the opposite limb stays dark.', false, .001),
    slider('ring-light', 'Ring Light', 'effects', 'Ring', 1, 1.15, 0, 2, 'Brightness of the original GLB ring particles; zero hides them.'),
    slider('ring-sweep', 'Ring Sweep', 'effects', 'Ring', 2, .65, 0, 1, 'Moving sector highlight on the supplied ring.'),
    slider('ring-size', 'Ring Size', 'effects', 'Ring', 3, .0035, .001, .02, 'Perspective size of the source ring points.', true, .0005),
    slider('star-light', 'Star Light', 'effects', 'Stars', 1, .55, 0, 1, 'Depth star brightness; vocal presence gently clears the field.'),
    slider('atmosphere', 'Depth Haze', 'effects', 'Atmosphere', 1, 0, 0, .3, 'Optional shared depth atmosphere; zero leaves clear space.'),
    slider('bloom', 'Bloom', 'effects', 'Finish', 1, .8, 0, 1, 'Soft white halation around the luminous ring and the icy crescent.'),
    slider('finish', 'Cinematic Finish', 'effects', 'Finish', 2, .8, 0, 1, 'Deep blacks and restrained highlight roll-off for the reference composition.'),
    ...Object.entries({ background: 'Background', key: 'Key Light', rim: 'Rim Light', bounce: 'Ember Bounce', ring: 'Ring Light', stars: 'Stars' }).map(([key, label], i): Cinema2ParameterManifest => ({ ...base(key, label, 'palette', 'Colors', i + 1, `Independent ${label.toLowerCase()} color; source texture pixels are preserved.`), type: 'color', defaultValue: HAUMEA_PALETTE[key as keyof typeof HAUMEA_PALETTE] })),
];
const moduleKeys = ['auto-performance', 'bpm-sync', 'intensity', 'reactivity', 'motion-safety', 'pattern', 'pattern-change', 'trigger', 'movement', 'animation-speed', 'moon-light', 'star-count', 'star-drift', 'ring-light', 'ring-sweep', 'ring-size', 'star-light', 'ring', 'stars'];
const bindings = Object.fromEntries(moduleKeys.map(key => [key, bind(key)]));
const continuous = (name: string, path: Cinema2ChoreographyContinuousSourcePath, capability: 'audio.features' | 'audio.bands' | 'visual-director.significance', smoothingMs: number): Cinema2ChoreographyRuleManifest => ({ id: cinema2StableId<Cinema2ChoreographyRuleId>(`haumea-${name}-rule`), priority: 12, strengthParameter: bind('reactivity'), source: { signal: 'continuous', path, capability, clamp: [0, 1], smoothingMs }, conditions: [{ kind: 'not-silent' }], actions: [{ id: cinema2StableId<Cinema2ChoreographyActionId>(`haumea-${name}-read`), target: { kind: 'module', ref: cinema2Ref(moduleId), property: name }, operation: 'replace', value: 1 }] });
const event = (name: 'kick' | 'snare' | 'downbeat' | 'drop' | 'phrase', attack: number, hold: number, release: number): Cinema2ChoreographyRuleManifest => ({ id: cinema2StableId<Cinema2ChoreographyRuleId>(`haumea-${name}-rule`), priority: 30, strengthParameter: bind('reactivity'), source: { signal: name, capability: name === 'drop' ? 'music.drop' : name === 'phrase' ? 'music.phrase' : name === 'downbeat' ? 'music.downbeat' : 'music.rhythm-events' }, conditions: [{ kind: 'once-per-event' }, ...(name === 'drop' ? [] : [{ kind: 'not-silent' as const }])], actions: [{ id: cinema2StableId<Cinema2ChoreographyActionId>(`haumea-${name}-pulse`), target: { kind: 'module', ref: cinema2Ref(moduleId), property: name }, operation: 'envelope', composition: 'replace', value: 1, envelope: { attack, hold, release, unit: 'seconds' }, retrigger: 'restart' }] });
const rules = [continuous('sub', 'audio.bands.sub', 'audio.bands', 160), continuous('bass', 'audio.bands.bass', 'audio.bands', 120), continuous('mid', 'audio.bands.mid', 'audio.bands', 150), continuous('high', 'audio.bands.high', 'audio.bands', 100), continuous('air', 'audio.bands.air', 'audio.bands', 125), continuous('energy', 'audio.features.overallEnergy', 'audio.features', 180), continuous('vocal', 'audio.features.vocalPresence', 'audio.features', 220), continuous('build', 'director.build', 'visual-director.significance', 200), continuous('impact', 'director.impact', 'visual-director.significance', 150), event('kick', .03, .025, .24), event('snare', .02, .02, .18), event('downbeat', .055, .05, .38), event('phrase', .15, .1, .8), event('drop', .17, .1, 1.23)];
const targetId = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`haumea-${name}-target`);
const passId = (name: string) => cinema2StableId<Cinema2RenderPassId>(`haumea-${name}-pass`);
const slotId = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`haumea-${name}`);
const viewportTarget = (name: string, depth = false) => ({ id: targetId(name), descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) }, ownership: 'transient' as const });
const effectPass = (name: string, after: string, withDepth: boolean, output: boolean) => ({ id: passId(name), kind: 'fullscreen' as const, dependsOn: [cinema2Ref(passId(after))], effect: cinema2Ref(effectId(name)), inputs: [{ id: slotId(`${name}-color-input`), source: { pass: cinema2Ref(passId(after)), output: slotId(`${after}-color`) }, attachment: 'color' as const }, ...(withDepth ? [{ id: slotId(`${name}-depth-input`), source: { pass: cinema2Ref(passId('scene')), output: slotId('scene-depth') }, attachment: 'depth' as const }] : [])], ...(output ? { outputs: [{ id: slotId(`${name}-color`), target: cinema2Ref(targetId(name)), attachment: 'color' as const }] } : {}) });
const homeRig: Cinema2CameraRigManifest = { kind: 'path', points: [
            { position: [.08, -.20, 1.3], target: [.035, 0, 0] },
            { position: [-.10, -.16, 1.36], target: [.02, .015, 0] },
            { position: [-.18, -.25, 1.31], target: [.025, 0, 0] },
            { position: [.03, -.28, 1.25], target: [.04, -.01, 0] },
            { position: [.08, -.20, 1.3], target: [.035, 0, 0] },
        ], durationSeconds: 72, loop: true };
const manifest: Cinema2NativePresetManifest = {
    schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_HAUMEA_PRESET_ID, revision: 1,
    metadata: { name: 'HAUMEA', author: 'STAGELESS', category: 'Environment', description: 'A close icy crescent, cratered night side and luminous diagonal particle ring, with original animated moons, ember bounce and slow parallax camera passes.', tags: ['reference', '3d', 'space', 'planet', 'audio-reactive'] },
    capabilities: [...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world', 'lighting'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Original GLB surfaces, ring particles and animated moons, with shared camera and lighting.' })), ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared visual, musical and transport services.' }))],
    parameters,
    modules: [{ id: moduleId, typeId: HAUMEA_MODULE_TYPE_ID, version: 1, config: {}, parameters: { ...Object.fromEntries(Object.entries(bindings).map(([key, ref]) => [key, parameters.find(p => p.id === ref.$ref)!.defaultValue!])), ...Object.fromEntries(['sub', 'bass', 'mid', 'high', 'air', 'energy', 'vocal', 'build', 'impact', 'kick', 'snare', 'downbeat', 'phrase', 'drop'].map(key => [key, 0])) }, parameterBindings: bindings }],
    scene: { roots: [cinema2Ref(root)], nodes: [{ id: root, kind: 'group', coordinateSpace: 'world' }, { id: node, kind: 'module', parent: cinema2Ref(root), module: cinema2Ref(moduleId) }] },
    layers: [{ id: layer, label: 'Haumea system', source: cinema2Ref(root), role: 'world', depthPolicy: 'read-write', order: 0 }],
    // Close negative-elevation framing sees across the authored ring plane. Moon orbits remain original,
    // and may pass outside the frame; the reference composition prioritizes the crescent and ring.
    cameras: [{
        id: camera, label: 'Crescent flyby', projection: 'perspective', fovDegrees: 38, minAspect: 16 / 9,
        near: .025, far: 80, transform: { position: [.08, -.20, 1.3] }, target: [.035, 0, 0],
        rig: homeRig,
        rigVariants: {
            home: homeRig,
            orbit: { kind: 'path', points: [
                { position: [.08, -.20, 1.3], target: [.035, 0, 0] },
                { position: [.48, -.08, 1.36], target: [0, 0, 0] },
                { position: [.08, -.35, 1.52], target: [0, .015, 0] },
                { position: [-.46, -.28, 1.36], target: [.02, 0, 0] },
                { position: [.08, -.20, 1.3], target: [.035, 0, 0] },
            ], durationSeconds: 64, loop: true },
            manual: { kind: 'orbit', radius: 1.32, azimuthDegrees: 3, elevationDegrees: -9, angularVelocityDegreesPerSecond: 0 },
        },
        motion: { idleMotion: true, interpolation: 'spline', constantSpeed: true, tempo: { referenceBpm: 120, flightSpeed: true, minRate: .5, maxRate: 1.5, punch: 1.15 } },
        smoothingMs: 0,
        controls: { rigMode: bind('camera-mode'), motionEnabled: bind('camera-motion'), motionAmount: bind('camera-amount'), masterMotionAmount: bind('camera-amount'), motionSafety: bind('motion-safety'), tempoSync: bind('bpm-sync'), orbitRadius: bind('camera-distance'), orbitAzimuthDegrees: bind('camera-heading'), orbitElevationDegrees: bind('camera-elevation') },
        safety: { minPosition: [-12, -5, -12], maxPosition: [12, 8, 12], maxTargetOffset: [.1, .1, .1], minFovDegrees: 37.9, maxFovDegrees: 38.1 },
    }],
    defaults: { camera: cinema2Ref(camera) }, environment: { backgroundColor: HAUMEA_PALETTE.background, exposure: 1, controls: { backgroundColor: bind('background') } },
    lighting: { lights: [
            { id: cinema2StableId<Cinema2LightId>('haumea-fill'), type: 'ambient', color: [1, 1, 1, 1], intensity: .004 },
            { id: cinema2StableId<Cinema2LightId>('haumea-key'), type: 'directional', color: HAUMEA_PALETTE.key, intensity: 6, controls: { intensity: bind('key-light'), color: bind('key') }, transform: { position: [-3, .4, -2.8] }, targetNode: cinema2Ref(root) },
            { id: cinema2StableId<Cinema2LightId>('haumea-rim'), type: 'directional', color: HAUMEA_PALETTE.rim, intensity: .035, controls: { intensity: bind('rim-light'), color: bind('rim') }, transform: { position: [-2, 1.1, -.45] }, targetNode: cinema2Ref(root) },
            { id: cinema2StableId<Cinema2LightId>('haumea-ember-bounce'), type: 'point', color: HAUMEA_PALETTE.bounce, intensity: 0, config: { distance: 3, decay: 2 }, controls: { intensity: bind('bounce-light'), color: bind('bounce') }, transform: { position: [-.62, -.38, .15] } },
        ] },
    effects: [{ id: atmosphere, typeId: CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 0, density: .01, beamIntensity: .4, mistAmount: .02, mistHeight: .4, mistFloor: -3, floorY: -3, floorReflection: 0, anisotropy: .35, occlusion: .8, ambientHaze: .02, noiseScale: .3, noiseStrength: .12, drift: .025, maxDistance: 40, reactivity: 0 }, parameterBindings: { mix: bind('atmosphere') } }, { id: bloom, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 1, threshold: .65, knee: .3, intensity: .8, spread: .95, levels: 7, clampMax: 10 }, parameterBindings: { intensity: bind('bloom') } }, { id: finish, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 2, scope: 'output', parameters: { mix: .8, exposure: 1, contrast: 1.16, saturation: .45, vignette: .12, grain: 0, aberration: 0 }, parameterBindings: { mix: bind('finish') } }],
    choreography: { tempoSyncParameter: bind('bpm-sync'), rules },
    render: { targets: [viewportTarget('scene', true), viewportTarget('atmosphere'), viewportTarget('bloom')], passes: [{ id: passId('scene'), kind: 'scene', layers: [cinema2Ref(layer)], outputs: [{ id: slotId('scene-color'), target: cinema2Ref(targetId('scene')), attachment: 'color' }, { id: slotId('scene-depth'), target: cinema2Ref(targetId('scene')), attachment: 'depth' }] }, effectPass('atmosphere', 'scene', true, true), effectPass('bloom', 'atmosphere', false, true), effectPass('finish', 'bloom', false, false)], outputPass: cinema2Ref(passId('finish')) }, output: { renderPass: cinema2Ref(passId('finish')), colorSpace: 'srgb', alphaMode: 'opaque' },
};
const mod = (key: string) => cinema2AutoTargets.module(moduleId, key);
export const CINEMA2_HAUMEA_PRESET_MANIFEST = withCinema2MoodDrives(manifest, { idPrefix: 'haumea-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'), patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') }, drives: [
        { id: 'speed', target: mod('animation-speed'), source: 'mood.momentum', operation: 'multiply', value: 1.25 },
        { id: 'movement', target: mod('movement'), source: 'mood.energy', operation: 'multiply', value: 1.2 },
        { id: 'ember', target: { kind: 'light', ref: cinema2Ref(cinema2StableId<Cinema2LightId>('haumea-ember-bounce')), property: 'intensity' }, source: 'mood.shock', operation: 'multiply', value: 1.4 },
        { id: 'moon', target: mod('moon-light'), source: 'mood.shock', operation: 'multiply', value: 1.25 },
        { id: 'ring', target: mod('ring-light'), source: 'mood.peak', operation: 'multiply', value: 1.3 },
        { id: 'sweep', target: mod('ring-sweep'), source: 'mood.tension', operation: 'multiply', value: 1.2 },
        { id: 'bloom', target: cinema2AutoTargets.effect(bloom, 'intensity'), source: 'mood.peak', operation: 'multiply', value: 1.25 },
    ] });

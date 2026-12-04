import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2PresetId, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2NativePresetManifest, type Cinema2SceneNodeId, type Cinema2ModuleId, type Cinema2CameraId, type Cinema2EffectId, type Cinema2RenderTargetId, type Cinema2RenderPassId, type Cinema2RenderSlotId } from '../contracts/Cinema2NativePresetManifest';
import { CINEMA2_HEADCASE_MODULE_TYPE_ID } from '../modules/Cinema2HeadcaseNativeModule';
export const CINEMA2_HEADCASE_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.headcase');
export const headcaseParameterId = (name: string) => cinema2StableId<Cinema2ParameterId>(`headcase-${name.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`);
const bind = (name: string) => cinema2Ref(headcaseParameterId(name));
const base = { section: 'Design', exposure: 'primary', persistence: 'preset', reset: 'authored-default' } as const;
const number = (name: string, label: string, value: number, min: number, max: number, parent: Cinema2ParameterManifest['designParentGroup'], order: number): Cinema2ParameterManifest => ({ ...base, id: headcaseParameterId(name), label, type: 'float', defaultValue: value, min, max, step: .01, designParentGroup: parent, order });
const PARAMETERS: readonly Cinema2ParameterManifest[] = [
    { ...base, id: headcaseParameterId('bpmSync'), label: 'BPM Sync', type: 'boolean', defaultValue: true, designParentGroup: 'master-controls', order: 0 },
    number('speed', 'Animation Speed', .7, 0, 2, 'master-controls', 1), number('spread', 'Fragment Spread', 1.08, .6, 2, 'design', 0), number('fragmentMotion', 'Fragment Motion', 1, 0, 2, 'design', 1), number('roughness', 'Metal Roughness', .28, .1, .7, 'design', 2), number('reflection', 'Reflection Intensity', .85, 0, 3, 'design', 3),
    number('cameraDistance', 'Camera Distance', 7, 6, 15, 'design', 4), number('cameraHeading', 'Camera Heading', 12, -180, 180, 'design', 5), number('cameraElevation', 'Camera Elevation', 4, -45, 60, 'design', 6), number('cameraFov', 'Field of View', 38, 28, 65, 'design', 7),
    number('bloom', 'Highlight Bloom', .18, 0, 1, 'effects', 0), number('exposure', 'Exposure', 1.05, .5, 2, 'effects', 1), number('vignette', 'Vignette', .2, 0, .7, 'effects', 2),
    ...Object.entries({ background: [.025, .035, .05, 1], titanium: [.24, .33, .43, 1], chrome: [.53, .65, .76, 1], gunmetal: [.09, .12, .16, 1] }).map(([name, value], order): Cinema2ParameterManifest => ({ ...base, id: headcaseParameterId(name), label: { background: 'Background', titanium: 'Titanium', chrome: 'Chrome', gunmetal: 'Gunmetal' }[name]!, type: 'color', defaultValue: value, designParentGroup: 'palette', order })),
];
const MODULE_BINDINGS = ['bpmSync', 'speed', 'spread', 'fragmentMotion', 'roughness', 'reflection', 'titanium', 'chrome', 'gunmetal'];
const root = cinema2StableId<Cinema2SceneNodeId>('headcase-root');
const scene = cinema2StableId<Cinema2SceneNodeId>('headcase-scene-node');
const moduleId = cinema2StableId<Cinema2ModuleId>('headcase-scene');
const camera = cinema2StableId<Cinema2CameraId>('headcase-camera');
const target = cinema2StableId<Cinema2RenderTargetId>('headcase-target');
const scenePass = cinema2StableId<Cinema2RenderPassId>('headcase-world');
const color = cinema2StableId<Cinema2RenderSlotId>('headcase-world-color');
const outputPass = cinema2StableId<Cinema2RenderPassId>('headcase-output');
const bloom = cinema2StableId<Cinema2EffectId>('headcase-source-bloom');
const finish = cinema2StableId<Cinema2EffectId>('headcase-source-finish');
const bloomPass = cinema2StableId<Cinema2RenderPassId>('headcase-bloom-pass');
const bloomTarget = cinema2StableId<Cinema2RenderTargetId>('headcase-bloom-target');
const bloomColor = cinema2StableId<Cinema2RenderSlotId>('headcase-bloom-color');
const finishPass = cinema2StableId<Cinema2RenderPassId>('headcase-finish-pass');
const finishTarget = cinema2StableId<Cinema2RenderTargetId>('headcase-finish-target');
const finishColor = cinema2StableId<Cinema2RenderSlotId>('headcase-finish-color');
export const CINEMA2_HEADCASE_PRESET_MANIFEST: Readonly<Cinema2NativePresetManifest> = {
    schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID,
    schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,
    id: CINEMA2_HEADCASE_PRESET_ID,
    revision: 1,
    metadata: { name: 'headcase', description: 'Rendering study: the supplied exploded skull, with independently animated original fragments and brushed robotic metal.', author: 'STAGELESS. Owner-supplied artifact.', tags: ['3d', 'skull', 'metal', 'reference'] },
    capabilities: [{ id: 'render.webgl2', requirement: 'required', purpose: 'Render the supplied skull geometry.' }, { id: 'render.depth', requirement: 'required', purpose: 'Resolve individual overlapping skull fragments.' }, { id: 'render.hdr', requirement: 'optional', purpose: 'Preserve metallic highlights.' }, { id: 'scene.3d', requirement: 'required', purpose: 'Animate the original pieces in world space.' }, { id: 'camera.world', requirement: 'required', purpose: 'Inspect the three-dimensional artifact.' }],
    scene: {
        roots: [cinema2Ref(root)],
        nodes: [
            { id: root, kind: 'group', coordinateSpace: 'world' },
            { id: scene, kind: 'module', parent: cinema2Ref(root), module: cinema2Ref(moduleId) },
        ],
    },
    modules: [{ id: moduleId, typeId: CINEMA2_HEADCASE_MODULE_TYPE_ID, version: 1,
            config: { hdr: true, instances: [{ asset: 'headcase-skull-review', node: scene, preserveMaterials: true, spin: false }], panels: [{ position: [-4, 3, 5], target: [0, 0, 0], size: [3, 6], color: [.7, .82, 1], intensity: 2.5 }, { position: [4, 1, 1], target: [0, 0, 0], size: [2, 5], color: [1, .92, .83], intensity: 2 }] },
            parameters: Object.fromEntries(MODULE_BINDINGS.map(name => [name, PARAMETERS.find(p => p.id === headcaseParameterId(name))!.defaultValue!])), parameterBindings: Object.fromEntries(MODULE_BINDINGS.map(name => [name, bind(name)])) }],
    parameters: PARAMETERS,
    cameras: [{ id: camera, label: 'headcase review camera', projection: 'perspective', fovDegrees: 38, minAspect: 16 / 9, near: .05, far: 40, target: [0, 0, 0], transform: { position: [1, .4, 9] }, rig: { kind: 'orbit', radius: 7, azimuthDegrees: 12, elevationDegrees: 4, angularVelocityDegreesPerSecond: 0 }, controls: { orbitRadius: bind('cameraDistance'), orbitAzimuthDegrees: bind('cameraHeading'), orbitElevationDegrees: bind('cameraElevation'), fovDegrees: bind('cameraFov') }, safety: { minFovDegrees: 28, maxFovDegrees: 65 } }],
    defaults: { camera: cinema2Ref(camera) },
    lighting: { lights: [{ id: cinema2StableId('headcase-key'), type: 'directional', color: [.78, .86, 1, 1], intensity: 3, transform: { position: [3, 5, 5] } }, { id: cinema2StableId('headcase-rim'), type: 'directional', color: [1, .85, .8, 1], intensity: 2, transform: { position: [-4, 1, -3] } }] },
    environment: { backgroundColor: [9 / 255, 12 / 255, 16 / 255, 1], exposure: 1, controls: { backgroundColor: bind('background') } },
    effects: [
        { id: bloom, typeId: cinema2StableId('hdr-bloom'), version: 1, enabled: true, scope: 'output', order: 0,
            parameters: { mix: .25, threshold: 1.35, knee: .2, intensity: 1, spread: .6, levels: 6 }, parameterBindings: { intensity: bind('bloom') } },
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
            { id: bloomPass, kind: 'fullscreen', effect: cinema2Ref(bloom), dependsOn: [cinema2Ref(scenePass)], inputs: [{ id: cinema2StableId('headcase-bloom-input'), source: { pass: cinema2Ref(scenePass), output: color }, attachment: 'color' }], outputs: [{ id: bloomColor, target: cinema2Ref(bloomTarget), attachment: 'color' }] },
            { id: finishPass, kind: 'fullscreen', effect: cinema2Ref(finish), dependsOn: [cinema2Ref(bloomPass)], inputs: [{ id: cinema2StableId('headcase-finish-input'), source: { pass: cinema2Ref(bloomPass), output: bloomColor }, attachment: 'color' }], outputs: [{ id: finishColor, target: cinema2Ref(finishTarget), attachment: 'color' }] },
            { id: outputPass, kind: 'output', inputs: [{ id: cinema2StableId('headcase-input'), source: { pass: cinema2Ref(finishPass), output: finishColor }, attachment: 'color' }] },
        ],
        outputPass: cinema2Ref(outputPass),
    },
    output: { renderPass: cinema2Ref(outputPass), colorSpace: 'srgb', alphaMode: 'opaque' },
};

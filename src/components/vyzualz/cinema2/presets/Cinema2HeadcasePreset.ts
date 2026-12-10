import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2PresetId, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2NativePresetManifest, type Cinema2SceneNodeId, type Cinema2ModuleId, type Cinema2CameraId, type Cinema2EffectId, type Cinema2RenderTargetId, type Cinema2RenderPassId, type Cinema2RenderSlotId } from '../contracts/Cinema2NativePresetManifest';
import { HEADCASE_PATTERNS } from '../modules/headcase/HeadcasePerformance';
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset';
import { CINEMA2_HEADCASE_MODULE_TYPE_ID } from '../modules/Cinema2HeadcaseNativeModule';
export const CINEMA2_HEADCASE_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.headcase');
export const headcaseParameterId = (name: string) => cinema2StableId<Cinema2ParameterId>(`headcase-${name.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`);
const bind = (name: string) => cinema2Ref(headcaseParameterId(name));
const base = { section: 'Design', exposure: 'primary', persistence: 'preset', reset: 'authored-default' } as const;
const number = (name: string, label: string, value: number, min: number, max: number, parent: Cinema2ParameterManifest['designParentGroup'], order: number): Cinema2ParameterManifest => ({ ...base, id: headcaseParameterId(name), label, type: 'float', defaultValue: value, min, max, step: .01, designParentGroup: parent, order });
const choice = (name: string, label: string, values: readonly string[], value: string, order: number): Cinema2ParameterManifest => ({ ...base, id: headcaseParameterId(name), label, type: 'enum', options: values.map(value => ({value, label:value.replace(/-/g,' ').toUpperCase()})), defaultValue:value, designParentGroup:'design', order });
/** Puts a Design control in a nested Inspector group. */
const inGroup = (group: string, parameter: Cinema2ParameterManifest, order: number): Cinema2ParameterManifest => ({ ...parameter, group, order })
const PARAMETERS: readonly Cinema2ParameterManifest[] = [
    { ...base, id: headcaseParameterId('bpmSync'), label: 'BPM Sync', type: 'boolean', defaultValue: true, designParentGroup: 'master-controls', order: 0 },
    { ...base, id:headcaseParameterId('autoPerformance'),label:'Auto Performance',type:'boolean',defaultValue:false,designParentGroup:'master-controls',order:2 },
    number('reactivity','Audio Reactivity',1,0,1,'master-controls',3),
    inGroup('Pattern', choice('pattern','Pattern',HEADCASE_PATTERNS,'containment',0), 0),
    { ...base,id:headcaseParameterId('patternChange'),label:'Pattern Change',type:'boolean',defaultValue:false,designParentGroup:'design',group:'Pattern',order:1 },
    { ...base,id:headcaseParameterId('trigger'),label:'Trigger',type:'enum',defaultValue:'bar4',options:CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,designParentGroup:'design',group:'Pattern',order:2 },
    inGroup('Camera', choice('cameraMode','Camera Composition',['hero','three-quarter','eyes','side','low','nucleus','wide','approach','manual'],'three-quarter',9), 4),
    inGroup('Camera', number('cameraSpeed','Camera Motion',.4,0,2,'design',10), 5),
    number('speed', 'Animation Speed', .7, 0, 2, 'master-controls', 1), inGroup('Fragments', number('spread', 'Fragment Spread', 1.08, .6, 2, 'design', 0), 0), inGroup('Fragments', number('fragmentMotion', 'Fragment Motion', 1, 0, 2, 'design', 1), 1), inGroup('Material', number('roughness', 'Metal Roughness', .25, .1, .7, 'design', 2), 2), inGroup('Material', number('reflection', 'Reflection Intensity', .9, 0, 3, 'design', 3), 3),
    inGroup('Camera', number('cameraDistance', 'Camera Distance', 7, 6, 24, 'design', 4), 6), inGroup('Camera', number('cameraHeading', 'Camera Heading', 12, -180, 180, 'design', 5), 7), inGroup('Camera', number('cameraElevation', 'Camera Elevation', 4, -45, 60, 'design', 6), 8), inGroup('Camera', number('cameraFov', 'Field of View', 38, 28, 65, 'design', 7), 9),
    inGroup('Chamber', number('energyIntensity', 'Core Energy', 1, 0, 3, 'design', 8), 10),
    { ...base,id:headcaseParameterId('containmentRings'),label:'Containment Rings',type:'boolean',defaultValue:true,designParentGroup:'design',group:'Chamber',order:11 },
    inGroup('Chamber', number('chamberScale','Chamber Scale',1,.65,1.5,'design',12), 12),
    inGroup('Chamber', number('magneticField','Magnetic Field',1,0,2,'design',13), 13),
    inGroup('Chamber', number('electricalStorm','Electrical Storm',1,0,2,'design',14), 14),
    number('bloom', 'Highlight Bloom', .18, 0, 1, 'effects', 0), number('exposure', 'Exposure', 1.05, .5, 2, 'effects', 1), number('vignette', 'Vignette', .2, 0, .7, 'effects', 2),
    { ...base, id: headcaseParameterId('energyColor'), label: 'Energy', type: 'color', defaultValue: [0, 217/255, 1, 1], designParentGroup: 'palette', order: 4 },
    ...Object.entries({energyBlue:[0,123/255,1,1],nucleus:[241/255,1,1,1],filaments:[165/255,245/255,1,1]}).map(([name,value],i):Cinema2ParameterManifest=>({...base,id:headcaseParameterId(name),label:{energyBlue:'Energy Blue',nucleus:'Nucleus',filaments:'Filaments'}[name]!,type:'color',defaultValue:value,designParentGroup:'palette',order:5+i})),
    ...Object.entries({ background: [0, 0, 0, 1], titanium: [.5, .53, .57, 1], chrome: [.7, .74, .78, 1], gunmetal: [.075, .08, .09, 1] }).map(([name, value], order): Cinema2ParameterManifest => ({ ...base, id: headcaseParameterId(name), label: { background: 'Background', titanium: 'Titanium', chrome: 'Chrome', gunmetal: 'Gunmetal' }[name]!, type: 'color', defaultValue: value, designParentGroup: 'palette', order })),
];
const MODULE_BINDINGS = ['containmentRings','chamberScale','magneticField','electricalStorm','pattern','patternChange','trigger','autoPerformance','reactivity','energyBlue','nucleus','filaments','energyIntensity', 'energyColor', 'bpmSync', 'speed', 'spread', 'fragmentMotion', 'roughness', 'reflection', 'titanium', 'chrome', 'gunmetal'];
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
    revision: 3,
    metadata: { name: 'headcase', description: 'Anatomical metallic containment for a turbulent electromagnetic field: pressure, fracture, discharge and reformation.', author: 'STAGELESS. Owner-supplied artifact.', tags: ['3d', 'skull', 'metal', 'reference'] },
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
    cameras: [{ id:camera,label:'HEADCASE cinematic camera',projection:'perspective',fovDegrees:38,minAspect:16/9,near:.05,far:60,target:[0,0,0],transform:{position:[0,.3,13]},
      orbitControlReference:{radius:7,azimuthDegrees:12,elevationDegrees:4},
      rig:{kind:'path',points:[{position:[4,.8,13],target:[0,0,0]},{position:[-4,1,13],target:[0,0,0]}],durationSeconds:48,loop:true},
      rigVariants:{
        ...Object.fromEntries(Object.entries({
          hero:[[0,.2,13],[.3,.3,12.8]],'three-quarter':[[4,.8,13],[-4,1,13]],eyes:[[-.5,.5,5.7],[.5,.6,5.8]],side:[[8,.3,10],[7,.8,10.5]],low:[[-1,-2,12],[1,-1.7,12.5]],nucleus:[[-1,0,5.5],[1,.2,5.7]],wide:[[-1,.6,17],[1,1,18]],approach:[[3,1,14],[.2,.3,8]],
        }).map(([key,points])=>[key,{kind:'path' as const,points:points.map(p=>({position:p as [number,number,number],target:[0,0,0] as [number,number,number]})),durationSeconds:32,loop:true}])),
        manual:{kind:'orbit',radius:7,azimuthDegrees:12,elevationDegrees:4,angularVelocityDegreesPerSecond:0},
      },motion:{idleMotion:true,interpolation:'spline',constantSpeed:true,tempo:{referenceBpm:120,flightSpeed:true,minRate:.5,maxRate:1.5,punch:.3}},controls:{rigMode:bind('cameraMode'),motionSpeed:bind('cameraSpeed'),tempoSync:bind('bpmSync'),orbitRadius:bind('cameraDistance'),orbitAzimuthDegrees:bind('cameraHeading'),orbitElevationDegrees:bind('cameraElevation'),fovDegrees:bind('cameraFov')},safety:{minFovDegrees:28,maxFovDegrees:65}}],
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

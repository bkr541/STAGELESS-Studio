# Canvas V2 implementation plan

Status: proposed, 2026-12-31. Nothing in this plan is built yet. Current behavior is described in [canvas-v2.md](canvas-v2.md).

Canvas V2 replaces CANVAS. This plan builds it as one engine with one rendering path, so that the problems found in the Canvas engine audit cannot recur. Audit findings are referenced as C-01 to C-36.

## 1. Where Canvas V2 is today

| Area | Today | What it means |
|---|---|---|
| Stage | One 2D canvas, fixed at 1920×1080, its own frame loop | No effect pipeline, no other aspect ratios |
| Media | Headliner's backdrop loader; videos muted and looped; proxy URL preferred over original | No trim, restart, preload or decoder budget |
| Playback and audio | The stage receives no transport, audio or analyser input | Nothing can react to music |
| Scenes | A list of id, name, description and tags | No renderer or parameter contract. The stage comment expects later scenes to branch inside the draw loop, which would grow into the CANVAS problem |
| Design, Layers, Performance | Placeholders | |
| Pools | Borrowed from CANVAS state (`canvasOrchestrationSettings.mediaPools`) | Must move before CANVAS can be removed |
| App integration | Not an engine in the preset catalog; Show Manager knows only `canvas` and `pixGrid` | Admin scene controls and Shows do not cover it |

Keep: the workspace shell, the Media Bank interaction, media problems reported in Notifications, per-account saved state, the standard Design groups and the Output tab wiring.

## 2. Architecture

### 2.1 Rules

Every later decision follows these. A change that breaks one is wrong even if it works.

1. **One WebGL2 context, one frame loop, one output canvas.** The preview shows that canvas scaled to fit. Recording and Cast capture the same canvas.
2. **Scenes and effects render into a target they are given.** They never create a canvas, a context, a video element, a timer or a frame loop.
3. **One owner for media.** Only the media runtime signs, loads, decodes, plays and releases.
4. **One clock.** Every consumer reads the same per-frame snapshot and the same event queue.
5. **One decision about what is on stage.** A single resolver ranks manual picks, Shows, Track Map and automation.
6. **A transform is applied exactly once.**
7. **No control without an effect.** A parameter is declared by a scene, persisted, and proven to change the picture, or it is not shown.
8. **Never publish an unexpected blank.** Hold the last good frame and say why.
9. **Same track time, settings and seed give the same picture**, so seek and replay behave.

### 2.2 Layers of the engine

```
Music Input ─► Audio Intelligence ─► Music Synchronizer
                                          │  FrameSnapshot + events
                                          ▼
   Store (saved intent) ─► Stage resolver (Performance Architect, Creative Designer)
                                          │  StagePlan: scene, layers, sources, parameters
                                          ▼
   Media runtime ─► textures ─► Frame pipeline (Visual Animator) ─► output canvas
                                                                      ├─ preview
                                                                      ├─ recording
                                                                      └─ Cast
```

The store holds what the user chose. The resolver turns it into a plan for this moment. The pipeline draws the plan. Data flows one way: the renderer never writes user choices.

### 2.3 Folder layout

```
src/components/vyzualz/canvasV2/          engine, no React
  contracts/    scene, effect, parameter, frame and media types
  transport/    FrameSnapshot and event queue
  media/        resolver, leases, video control, textures
  runtime/      frame loop, pipeline, compositor, output, context recovery
  scenes/       one folder per scene
  effects/      one folder per effect
  stage/        stage resolver and ownership
  parameters/   schema, state, drafts
src/components/vyzualz/react/canvasV2/    panels and the surface component
```

### 2.4 Reuse

| Use | From |
|---|---|
| Shader compile, program, fullscreen pass, context lifecycle | `react/shaders/runtime/` |
| Render-target pool, compositor, GPU timers, resource tracker, quality tiers | `cinema2/runtime/` and `cinema2/render/`. These have no runtime dependency on Cinema's preset format. Move them to a neutral folder in one mechanical change, then run the Cinema tests |
| Beat, bar, phrase and section context | `features/performanceCore` (`buildSharedPerformanceContext`) |
| Analysis publishing | `MusicIntelligenceAnalyserFramePump`, publisher `react:canvasV2` |
| Output sizes per aspect ratio | `react/output/performanceOutputGeometry.ts` |

Do not reuse Cinema's render graph, executor, parameter state or inspector model: they are tied to Cinema's manifest. Do not import the CANVAS shell, stage or store: they are what is being replaced.

## 3. Contracts

Shapes below are the intent; exact types are settled in Phase 0.

### 3.1 Frame snapshot and events

```ts
interface FrameSnapshot {
  nowMs: number; deltaSec: number
  transport: { source: 'file' | 'live' | 'none'; running: boolean; timeSec: number
               trackIdentity: string | null; epoch: number }   // epoch changes on seek, track or source change
  music: SharedPerformanceContext | null
  events: readonly MusicEvent[]                                // only those new since the last frame
}
interface MusicEvent { id: number; kind: 'beat'|'downbeat'|'bar'|'section'|'drop'|'cue'; timeSec: number; occurrence: string }
```

`running` is true for both file playback and live input. Events carry increasing ids, so a slow frame cannot miss one and two drop sections in a row both fire.

### 3.2 Media runtime

- **Identity** is the media id plus its revision (storage path and replacement count), never the signed URL. A refreshed URL must not rebuild anything.
- **States:** resolving → decoding → ready → failed. A failure is transient (retry, bounded) or permanent. A ready item that loses its frame goes back to decoding.
- **Resolution:** load the library record if it is not loaded, sign it, try the original, fall back to the proxy when decoding fails. Apply a result only if the storage path still matches.
- **Leases:** at most three video decoders. Sources on stage, outgoing in a transition and incoming next are pinned; only unpinned items are evicted.
- **Video control:** pause and resume keep the position. Restart is an explicit command. Trim and loop apply in every mode. When matching tempo, the source window is wall-clock length × playback rate.
- **Textures:** upload only when a new video frame exists. Keep the old texture until the new one is drawable.

### 3.3 Scenes

```ts
interface SceneDefinition {
  id: string; name: string; description: string; tags: readonly string[]
  kind: 'source' | 'stage'                 // transforms one source, or composes several
  capabilities: { accepts: ('image'|'svg'|'video')[]; needsSource: boolean; supportsPool: boolean }
  parameters: readonly ParameterDefinition[]
  create(context: SceneContext): SceneInstance
}
interface SceneInstance {
  render(frame: FrameSnapshot, inputs: readonly TextureInput[], values: ParameterValues, target: RenderTarget): 'drawn' | 'preparing'
  dispose(): void
}
```

`capabilities` drives the UI: a source a scene cannot use is disabled with a reason, and procedural scenes run with no media. While a scene returns `preparing`, the pipeline shows the previous picture.

### 3.4 Parameters

- The Design tab is generated from `parameters`, in the four standard groups.
- Every scene has **Master Intensity** and a **BPM Sync** toggle; scenes with a camera punch use a **Camera Impact** toggle, matching the Cinema control standard.
- Values are kept as a draft per scene, so leaving and returning keeps the tuning. Reset is a separate action.

### 3.5 Layers and effects

- Up to four layers. Each has its own source, fit, position, scale, rotation, opacity, blend mode and optional alpha or luminance mask.
- Layer positions are stored. Adding or removing a layer never moves the others; tile arrangements are an explicit action.
- Images, SVG and video are all allowed, opaque or transparent.
- An effect uses the same target-in, target-out contract as a scene. The five existing effects are Bloom, Echo, Glitch, Melt and Stutter. Trigger bindings are saved per layer and effect, fed by the event queue, and deleted with the effect.
- Choosing new media replaces only the source you chose. It never clears the composition.

### 3.6 Frame pipeline

Fixed order, every frame:

1. Take the snapshot and resolve the stage plan.
2. Update textures for the sources in the plan.
3. For each layer: place the source (fit and layer transform, once) → scene → layer effects.
4. Composite the layers in order.
5. Apply output effects and any transition.
6. Apply the global transform and opacity, once.
7. Present to the output canvas.

Preview and published output cannot differ, because there is one result.

### 3.7 Output, recovery and budgets

- Canvas size comes from the chosen output aspect ratio.
- Output state is `initializing`, `ready`, `holding` or `unavailable`, with a frame counter and the source identity.
- A lost context is restored every time, with backoff. Media and settings survive.
- Frame budget is 16.67 ms at 60 Hz. Under load, lower render resolution first, then drop to 30 Hz.
- A still picture with no motion is not redrawn.

### 3.8 Who owns the stage

Proposed ranking, to confirm in Phase 0:

1. Performance Pad or manual pick (held until cleared)
2. Running Show
3. Track Map assignment
4. Auto Select, only while the transport is running

Auto Select chooses only from current scenes and only from the Media Bank or the active pool.

## 4. Phases

One phase at a time. A phase ends when its exit check passes and `canvas-v2.md` describes it.

| Phase | Builds | Exit check | Closes |
|---|---|---|---|
| **0. Contracts** | Types in `contracts/`, the decisions in section 7 | You approve them | |
| **1. Render core** | Context, frame loop, pipeline skeleton, output canvas, recovery; CLEAN rebuilt on it | CLEAN looks the same in preview and recording at 16:9, 9:16 and 1:1; survives two context losses | C-15, C-16, C-24, C-25, C-32 |
| **2. Media runtime** | Resolver, states, leases, video control, textures | Expired URL, bad codec, replaced file and capped decoders all behave; no blank on source change | C-10, C-11, C-12, C-23, C-33 |
| **3. Transport and audio** | Snapshot, events, analysis pump | Video plays and events fire on live input and on a file; pause and resume keep position | C-07, C-08, C-09, C-26, C-27 |
| **4. Scene and parameter contract** | Registry, generated Design tab, drafts, catalog registration, contract test | CLEAN and VHS pass the contract test | C-02, C-20, C-22 |
| **5. Layers and effects** | Compositor, transforms, blend, masks, five effects, triggers, Layers panel | 150% scale measures 150% with one layer or four; a trigger changes pixels on a drop | C-01, C-03, C-18, C-19, C-29 |
| **6. Reference scenes** | Strata (source with background analysis) and SHIFTGRID (several sources) | Both pass without changing the contract. If it has to change, change it now | C-21, C-31 |
| **7. Port the rest** | The other scenes, in batches | Each passes the contract test and a side-by-side look against CANVAS | C-13, C-14, C-17, C-30, C-34 |
| **8. Performance** | Pools moved to neutral state, stage resolver, Auto Select, pads, Track Map, transitions, Auto Performance | Ownership tests; a track plays through without unintended switches | C-04, C-05, C-06, C-28 |
| **9. Shows and app** | Show Manager, Preset Manager, help and user guide | A show built for V2 plays and records | |
| **10. Replace CANVAS** | Saved-data migration, parity sign-off, remove CANVAS | Your sign-off on a live set; no `canvas` references left | C-35, C-36 |

Catalog registration is in Phase 4, not later, so every ported scene is under the admin controls from its first day. It needs a database migration.

## 5. Porting the scenes

CANVAS has 24 current scenes; the five retired effect scenes are not ported. Each WebGL renderer today creates its own context on its own canvas, so each needs an adapter to the scene contract. Expectation, from the code's structure and not yet proven: shaders and settings carry over largely as they are, while context, canvas, media and timing code is replaced. Phase 6 tests that before the batches are committed to.

| Batch | Scenes | Note |
|---|---|---|
| A | Data Bleed, Phase Drag, Fluidity, Divinity, Morph, Mutagen, Laser Image FX | Single source, mostly shader work. VHS is done in Phase 4 |
| B | Contour, Inlay, Inflate, Membrane, Erode, Rift | Analyse the source first; share one background-analysis service. Follows Strata |
| C | Cellular, Terminal, Singularity, Particle Aura | Keep state between frames; need history targets |
| D | INFINIFORM | Text, patterns and several video roles through the media runtime |
| E | CUTBANK, Fractures | The largest (about 3,300 and 5,700 lines). Port one at a time |

## 6. Testing

- **Pure logic** (resolver, transport, playback, ownership, parameters): unit tests.
- **One contract test over the scene registry**, so a new scene is covered by being registered: draws with each accepted source type, every parameter changes pixels, pause stops motion, dispose releases everything.
- **Browser harness** for pixels, following the existing `src/test/browser/` pattern: preview against recording, transforms, context loss.
- **One hands-free live run** with Rekordbox input before Phase 10.
- Existing gates still apply to every scene: `masterBpmSyncCoverage.test.tsx`, `sceneTraitAudit.test.ts` and `npm run scene-traits -- --no-apply`.

## 7. Decisions needed in Phase 0

| Question | Recommendation |
|---|---|
| What is the Media Bank? | The four live sources that layers and scenes draw from. Pools are for rotation |
| Port all 24 scenes? | Decide per batch after Phase 6. Dropping weak scenes is cheaper than porting them |
| Original or proxy first? | Original, proxy as fallback, as CANVAS does |
| Stage ownership ranking | As in 3.8 |
| Same control standard as Cinema? | Yes |
| What moves from CANVAS saved data? | Pools, pads, Track Map assignments and layers, mapped to V2 ids. Scene tuning starts fresh |
| Fix CANVAS meanwhile? | Only what breaks a set: video restarting on pause (C-08) and not playing on live input (C-07). Everything else is fixed in V2 |

## 8. Risks

- **Porting is most of the work.** The 18 single-source renderers are about 10,000 lines, and CUTBANK, Fractures and SHIFTGRID about 12,000 more. The early phases are small by comparison, but they decide how hard each port is.
- **Moving shared code out of Cinema** could break Cinema. Keep that change mechanical and separate.
- **One context for everything** means a shader fault can take down the stage. Isolate each scene: catch, hold the last frame, report, fall back to CLEAN.
- **Luminance masks and four video layers** may not fit the frame budget on a DJ laptop. Measure in Phase 5.
- **Basis of this plan:** code reading of Canvas V2 and the shared parts, plus the audit. The scene renderers were not read in full, and nothing was run.

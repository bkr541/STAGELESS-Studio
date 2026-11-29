# STAGELESS

STAGELESS is a desktop-first VJ and audio-reactive visualization system for DVYDRM. It combines a six-engine live performance workspace, track-aware choreography, media and brand libraries, lyric tooling, recording, and a classic modular audio-visualizer workspace.

The default performance workspace is **React View**. The older modular **Visualizer** remains available for analyzer-style layouts and social-format capture.

## STAGELESS Performance Architecture

These are the canonical system names used throughout application copy, documentation, marketing, and engineering discussions:

| System | Responsibility |
| --- | --- |
| **Music Input** | Supplies live audio, loaded tracks, and track metadata. |
| **Audio Intelligence** | Understands the audio through audio analysis, rhythm and energy, musical structure, semantic analysis, motif analysis, and arrangement analysis. |
| **Music Synchronizer** | Connects the Audio Feature Bus, timeline, transport, and musical context. |
| **Performance Architect** | Structures the performance through programs, behavior routing, cadence, and progression. |
| **Creative Designer** | Directs the performance through Visual Director, Mood Conductor, Auto Performance, and choreography responsibilities. |
| **Visual Producer** | Defines the visual identity through the six engines, presets, compositions, media, and palettes. |
| **Visual Animator** | Brings the performance to life through lighting, motion, cameras, media, effects, and rendering. |
| **Live Visual Performance** | Presents the active visual output for the stage, recording, and supported casting/output paths. |

These names describe responsibilities across shared infrastructure and engine-specific components. Capabilities vary by engine and audio source; motif and arrangement analysis use loaded tracks. Every Cinema 2.0 preset can use arrangement-driven choreography when **Settings > System Settings > Enable Arrangement Choreography** and its own **Auto Performance** are on. The system setting defaults to Off. See [STAGELESS terminology](docs/stageless-terminology.md) for definitions and code mappings, and [Cinema 2.0 arrangement choreography](docs/cinema2-arrangement-choreography.md) for behavior and compatibility.

## Implementation contract

Before changing the application, read:

- [`AI_IMPLEMENTATION_CONTRACT.md`](AI_IMPLEMENTATION_CONTRACT.md)
- [`docs/documentation-index.md`](docs/documentation-index.md)
- [`docs/stageless-terminology.md`](docs/stageless-terminology.md)
- [`docs/react-view-architecture.md`](docs/react-view-architecture.md)

Historical patch records are useful evidence, but they are not automatically current architecture.

## Application workspaces

| Workspace | Purpose |
| --- | --- |
| **React** | Main VJ workspace with six visual engines, Track Map, performance controls, recording, and production output |
| **Visualizer** | Classic modular spectrum, waveform, meter, and social-layout workspace |
| **Performance Manager** | Engine/preset browsing and a mirror of current performance pads, with Configuration reserved for later phases |
| **Media Manager** | Shared image, SVG, video, audio, and Brand Kit asset management, including offline image background removal |
| **Lyric Manager** | Lyric extraction, timing, cue styling, editing, and preview |

## Visual Producer engines

The selectable engine registry is `src/components/vyzualz/react/reactEngineCatalog.ts`.

| Engine | Role |
| --- | --- |
| **Cinema 2.0** | Composition-native visuals with modules, 3D environments, cameras, lighting, effects, and Audio Intelligence |
| **HEADLINER** | Live-camera effects and compositing with musical timing and reactive controls |
| **Sound Drawing XY** | Text and SVG drawn as a phosphor beam in the style of an analog XY scope, plus oscillator instruments |
| **CANVAS** | User media compositions, transitions, effect recipes, and authored full-song shows |
| **LaserDMX** | Virtual fixture rigs, Beam Matrix compatibility, Show Director, cues, and production-output preparation |
| **PixGrid** | Programmable LED-cell artwork, media conversion, smart groups, routing, and full-song pixel choreography |

React View is organized into an engine-aware left rail, a live center stage, a role-based right rail, a lower Track Map/Performance Pads workspace, and a shared audio dock. See [`docs/react-view-architecture.md`](docs/react-view-architecture.md).

## Quick start

### Requirements

- Node.js `>=22.12 <23`
- npm with the committed `package-lock.json`
- A modern Chromium or WebKit browser for browser development
- Electron for native desktop features

Use the Node version declared by `package.json` and `.nvmrc`.

### Desktop app

```bash
npm ci
npm run electron:dev
```

On macOS, `launch.command` selects the repository's required Node 22 runtime and starts the same development workflow. It also gives the development Electron shell a STAGELESS-specific macOS identity so it can run alongside other Electron projects.

The Electron shell enables native Rekordbox USB scanning, including `export.pdb` and `PIONEER/USBANLZ` cue and beat-grid metadata.

### Browser development

```bash
npm ci
npm run dev
```

Open `http://localhost:5173`.

The browser build supports the main visual workspaces. Native Rekordbox USB database scanning is unavailable in browser-only mode; use Rekordbox XML for cue hydration.

### Desktop packages

```bash
npm run desktop:pack
npm run desktop:dist:mac
npm run desktop:dist:win
npm run desktop:dist:linux
```

Desktop artifacts are written to `release/`. Production distribution should add platform signing and notarization. Cross-platform installers are normally built on their target operating system.

## Music Input sources

| Source | Behavior |
| --- | --- |
| **File** | Loads supported audio files into the shared audio engine and offline-analysis pipeline |
| **Microphone** | Uses `getUserMedia`; the browser or desktop shell requests permission |
| **Demo** | Uses synthetic analysis input for development without normal program audio output |

System audio from another application still requires operating-system routing such as BlackHole on macOS or VB-Cable on Windows, or capture through OBS.

## Audio Intelligence and Music Synchronizer

STAGELESS uses one shared analysis and timing authority:

1. Music Input supplies audio and track metadata to Audio Intelligence, implemented by the existing Music Intelligence and track-analysis systems.
2. Music Synchronizer connects the shared analysis and authoritative timeline to musical context through the Audio Feature Bus, Shared Performance Core, and engine adapters.
3. Performance Architect programs and Creative Designer controllers interpret that context for the active Visual Producer engine.
4. Visual Animator runtimes render the Live Visual Performance without creating competing beat grids or section detectors.

See:

- [`docs/music-intelligence.md`](docs/music-intelligence.md)
- [`docs/loaded-audio-analysis.md`](docs/loaded-audio-analysis.md)
- [`docs/shared-performance-core.md`](docs/shared-performance-core.md)

## Recording and production output

React View records the active output canvas through `HTMLCanvasElement.captureStream()` and `MediaRecorder`.

- Video export is WebM.
- Recording can use 30 or 60 FPS.
- The active program-audio track is added when available.
- Recording falls back to video-only when no program-audio stream is available.
- PNG frame export uses the same active output canvas.
- Recorder state lives at React View level so an active recording survives right-panel tab changes.

LaserDMX also exposes a Production Output surface. Virtual Output is the executable default. Art-Net and sACN are protocol-ready descriptors, but physical transmission requires a trusted host boundary and explicit safety work.

See [`docs/react-recording-and-output.md`](docs/react-recording-and-output.md).

## Media and Brand Kit

React View engines use the shared Media Library rather than engine-specific upload silos. Media capability filters decide whether an item can be selected by CANVAS, PixGrid, or another surface.

Brand Kit supplies persisted palettes, assets, effective engine palettes, branded preset resolution, and optional stage overlays. See [`docs/brand-kit.md`](docs/brand-kit.md).


## User-created 3D models

In **Media Manager → Images**, select an uploaded PNG, SVG, JPG or WebP and choose
**Create 3D Model**. Transparent logos work best. Opaque images require reviewing
and confirming the foreground; adjust the threshold or inversion when needed.
The generator extrudes a silhouette into a real mesh. It does not reconstruct a
photographed object with AI.

Drag the center viewport to orbit, use the wheel to zoom, and use its pan,
fit/reset controls. **Edit** changes depth, bevel and front/side materials;
**Info** changes the name, tags, collections and favorite status. **Save Changes**
stores the GLB, source snapshot, trace and thumbnail in your private account.
**3D Models** reopens saved assets. **Output** selects immutable versions,
downloads GLB/PNG, or creates an independent asset with **Save As New Model**.
Deleting the original image preserves the saved model's independent source
snapshot. Unsaved edits must be saved before closing the application.

In Cinema 2.0 select **3D FORM / SHATTER / DUST / HOLOGRAM / SLICES / VOXEL
(Preview)**, then choose a saved model/version under **Design → Model**. Each
preview has six patterns and shared musical triggers. These are basic reactive
reference effects: fragment, particle, ribbon and voxel representations use
bounded surface proxies. Full fracture/dissolution/volumetric choreography and
the final authored stage remain future work. The stage replacement seam is
`Cinema2UserModelBaseEnvironment.ts`; model/version bindings stay independent.

Migrations **0047/0048** are required and have been reported pushed by the owner.
Live authenticated acceptance is still pending. See the
[migration and account-testing guide](docs/model-migrations.md) and
[release validation report](docs/model-release-phase07.md).

## Classic Visualizer

The Visualizer workspace retains the modular analyzer system:

- Spectrum, spectrogram, waveform, vectorscope, and oscilloscope
- Loudness, L/R, Mid/Side, phase correlation, band, level, and related meters
- Reorderable and resizable modules
- Dashboard, landscape, quad, stack, square, and vertical layouts
- Themes, color maps, display density, FFT, smoothing, sensitivity, and peak settings
- Preset import/export and screen-recording layouts

The LUFS and true-peak displays are approximate visual tools, not broadcast-compliance meters.

## Authentication UI

Authentication fields use `DreamVizTextInput` with the same label, value, placeholder, and focus styling as reusable groups. Remember Me uses the shared `IconMorphToggle` after its label, matching Cinema 2.0's Pattern Change control: an outlined circle off and a cyan dot with a thin outline on. The outer focus ring appears for keyboard navigation. Auth typography is defined in `src/styles/typography.css`, using Space Grotesk for primary UI and Manrope for supporting copy.

The auth panel's ambient Canvas 2D animation cycles through Sound Drawing, Cinema, CANVAS, LaserDMX, PixGrid, and Headliner. Each scene lasts 4.6 seconds with a 950 ms transition, driven by a synthetic 124 BPM pulse. Headliner depicts a headphone-wearing DJ working twin decks and a mixer, with delayed cyan/magenta silhouette echoes and a centered animated name; it does not request camera access or load the engine runtime. Reduced-motion mode keeps the existing static Cinema constellation.

## Verification

Use the scripts as the command authority:

```bash
npm run verify:fast
npm run verify
npm run verify:clean
```

The full workflow, Node baseline, CI behavior, specialized engine verification, and source packaging are documented in [`docs/verification.md`](docs/verification.md).

## Source packaging

Do not zip a working directory containing `node_modules`, `dist`, coverage, logs, or browser output.

```bash
npm run package:source
```

See [`docs/source-packaging.md`](docs/source-packaging.md).

## Technology

- React 18, TypeScript, Vite 6, Zustand
- Electron desktop shell
- Web Audio API, Canvas 2D, WebGL2
- Meyda, Pitchy, Tonal, and web-audio-beat-detector
- Supabase database, storage, and Edge Functions
- Groq Whisper for new server-side lyric transcription jobs
- Playwright, Vitest, ESLint, and Node native tests

## Current architecture documentation

Start with [`docs/documentation-index.md`](docs/documentation-index.md). It separates canonical current documentation from historical patch and acceptance records.

_Last touched: a lava lamp is basically a slow-motion GPU fluid sim._

### Lightweight development exports and asset governance

`npm run export:development` creates the working-tree development ZIP under `artifacts/development-export/`. Use `-- --source-only` for code-focused analysis (not runnable), `-- --full-assets` for retained reference media, or `-- --dry-run` to inspect selection. Run `npm run audit:assets -- --check` to enforce repository asset policy. See [repository asset governance](docs/repository-asset-governance.md) for optional source restoration, test fixtures, and cleanup requirements.

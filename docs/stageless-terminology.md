# STAGELESS terminology

STAGELESS Performance Architecture is the umbrella name for the flow from music input to live visual performance. The following names are the canonical vocabulary for application copy, documentation, marketing, and engineering discussions, including future code-change requests.

These names identify stable responsibilities. A responsibility can span shared infrastructure and engine-specific components; it does not require a single class, panel, or service with the same name.

## Canonical names and meanings

| Name | Meaning | Responsibility |
| --- | --- | --- |
| **Music Input** | Supplies the music. | Live audio, loaded tracks, source selection, and access to track audio and metadata for analysis. |
| **Audio Intelligence** | Understands the audio. | Audio analysis, rhythm and energy, musical structure, semantic analysis, motif analysis, and arrangement analysis. Publishes musical evidence, availability, confidence, and provenance. |
| **Music Synchronizer** | Connects the intelligence. | Connects the Audio Feature Bus, timeline, transport, and musical context so consumers agree on musical position and authoritative timing. |
| **Performance Architect** | Structures the performance. | Performance programs, behavior routing, cadence, progression, scene selection, event scheduling, and deterministic performance reconstruction. |
| **Creative Designer** | Directs the performance. | Visual Director, Mood Conductor, Auto Performance, and choreography: interpreting musical context into coordinated creative choices. |
| **Visual Producer** | Defines the visual identity. | The visual engines and their authored scenes, compositions, media, palettes, and design choices. |
| **Visual Animator** | Brings the performance to life. | Runtime lighting, motion, cameras, media playback, effects, simulation, and rendering. |
| **Live Visual Performance** | Presents the result. | The active visual output shown on stage and made available to recording and supported casting/output paths. |

The Visual Producer engines are **Cinema**, **CANVAS**, **HEADLINER**, **PixGrid**, **LaserDMX**, and **Sound Drawing**.

## Engine scenes and compatibility

A **Scene** is a selectable visual look and configuration within a Visual Producer engine. Application copy uses **Scenes**, **System scenes**, and **User scenes**, including selectors, search, empty states, tooltips, and accessibility labels. The management workspace is **Scene Manager**, its library is **Scene Library**, and the store is **Scene Store**. Performance pads, Shows, Track Map assignments, settings, mobile, admin controls, and help use the same scene vocabulary. This applies to Cinema, CANVAS, HEADLINER, PixGrid, LaserDMX, and Sound Drawing.

This display-copy change preserves `preset` implementation names, tab IDs, persisted identifiers, database schemas, asset paths, and saved-data formats. Existing “preset” help-search keywords remain aliases. Material presets and lyric animation/effect presets are settings recipes, so they retain “preset.” Qualified concepts such as Cinema **Text Scenes** and PixGrid **Deck scenes** retain their existing meaning as content within an engine scene.

## Cinema name and compatibility

**Cinema** is the current product name of the engine previously displayed as **Cinema 2.0**. **Legacy Cinema** identifies the retired engine and its Shader Pads / Cinematic Worlds compatibility data. The display-name change preserves `cinema2`, `Cinema2*`, `cinema2Workspace`, preset identifiers, schema IDs, database names, and asset paths. The legacy `cinema` identity remains reserved for compatibility readers. Historical reports and supplied reference documents may retain the previous product name. Search accepts “Cinema 2.0” as an alias.

## Sound Drawing name and compatibility

**Sound Drawing** is the current product name of the engine previously displayed as **Sound Drawing XY**. **Legacy Sound Drawing** identifies the retired `oscilloscope` engine. The rename preserves `xyScope`, `xyScopeSettings`, `XyScope*` modules, preset IDs, asset paths, and retirement/import behavior. Legacy `oscilloscope` and database `soundDrawing` identities are not reassigned. Search accepts “Sound Drawing XY” as an alias; XY still describes the rendering technique where appropriate.

## Implementation map

Paths below are relative to the repository root. Existing symbols and paths remain valid technical identifiers.

| Product term | Current implementation anchors |
| --- | --- |
| Music Input | `src/hooks/useAudioEngine.ts`, `src/audio/`, and the shared audio dock |
| Audio Intelligence | `src/features/musicIntelligence/`, `src/features/trackIntelligence/TrackAnalysisCoordinator.ts`, and authoritative Track Map resolution |
| Music Synchronizer | `src/features/musicIntelligence/AudioFeatureBus.ts`, `src/features/trackIntelligence/authoritativeTimeline.ts`, `src/features/performanceCore/context.ts`, transport handling, and engine audio/context adapters |
| Performance Architect | `src/features/performanceCore/` program/routing/cadence infrastructure and engine-owned performance programs, cue systems, and score compilation |
| Creative Designer | Cinema's `director/`, `conductor/`, and `choreography/` systems, Auto Performance policy, and equivalent engine-owned creative controllers |
| Visual Producer | `src/components/vyzualz/react/reactEngineCatalog.ts`, engine preset/composition definitions, shared media, Brand Kit, and design controls |
| Visual Animator | Engine-owned runtimes/renderers, including `src/components/vyzualz/cinema2/runtime/Cinema2Runtime.ts`, camera/lighting/module/effect runtimes, and the other engines' render surfaces |
| Live Visual Performance | Active-canvas ownership in `src/components/vyzualz/react/ReactView.tsx`, `src/hooks/useRecorder.ts`, and `src/components/vyzualz/react/output/` |

## Usage and boundaries

- Preserve the canonical spelling and capitalization when naming a system. Use engine qualifiers when useful, such as “Cinema Creative Designer” or “PixGrid Performance Architect.”
- Use **Audio Intelligence** as the product term for the analysis system. **Music Intelligence**, `MusicIntelligenceEngine`, and related existing names identify its current technical implementation.
- Resolve a code request by responsibility and affected engine. For example, “change Performance Architect progression in PixGrid” points to its performance programs and cadence logic; “change Creative Designer mood response in Cinema” points to its conductor and choreography.
- Preserve the distinction between Audio Intelligence's musical evidence, the Music Synchronizer's timing/context, the Performance Architect's structure, the Creative Designer's direction, the Visual Producer's identity, and the Visual Animator's execution. These responsibilities can cooperate within one runtime.
- Apply this vocabulary when creating or revising application copy, documentation, and marketing. Existing class names, persisted IDs, and technical APIs can retain their implementation names; renaming them is a separate compatibility-sensitive change.
- Describe capability coverage accurately. Universal terminology does not imply identical controls or implementations across engines. Motif/arrangement analysis is loaded-track analysis. Every Cinema scene can use the shared arrangement enhancement when Enable Arrangement Choreography and the scene's Auto Performance are on; the system setting defaults to Off. Cinema's named direction systems have engine-specific counterparts elsewhere.

Detailed architecture and capability authority remain in [React View architecture](react-view-architecture.md), [Audio Intelligence implementation](music-intelligence.md), [loaded-track analysis](loaded-audio-analysis.md), [Shared Performance Core](shared-performance-core.md), and the relevant engine documentation.

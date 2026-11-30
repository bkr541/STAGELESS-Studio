# CORRIDOR: enhanced fixture performance and media programming

The enhanced GOONZ composition is now the system **CORRIDOR** (`drmvyz.cinema2.corridor`). It uses the twelve programs, larger square fixtures, environmental lighting and media programming below. Existing CORRIDOR parameter IDs, revision and `corridor-panel-media` slot remain stable: saved values are restored, and newly added controls receive authored defaults. Fresh/Reset settings use Panel Intensity 1.15 and Bloom 0.55.

The former `drmvyz.cinema2.goonz-corridor` ID remains registered for saved sessions, including its parameter serialization, individual media and pool references. It is hidden from registry discovery and both SYSTEM/USER tabs, even for existing holders. Catalog and ownership rows are retained; no database deletion or migration is needed. Existing GOONZ sessions keep their own saved state under that ID rather than overwriting the system preset's settings. The original six-pattern composition remains an internal authoring base in `Cinema2CorridorBasePreset.ts`, not a second selectable preset. A distinct replacement composition is deferred to a separate design step.

## Programming

The shared Cinema2BeatClock and pattern controller supply beat progress and selection; GOONZ interprets beat progress in four eight-beat movements, with directional variations over a longer cycle. Pause holds the routine; source/seek or pattern entry resets it. Auto Performance gates canonical kick, snare, downbeat, phrase, section, build and drop contributions; it does not own saved parameter values. Motion zero holds routine progress. No new audio analyzer or event detector is introduced.

| Pattern | Movement vocabulary | Program pool cadence |
| --- | --- | --- |
| Night Transit | Isolated distant islands, alternating banks, sweep, darkness | Phrase |
| Relay | Forward/reverse packet, wider packet, double chase | 2 beats |
| Counterflow | Opposing packets, crossing accent, reversal | 4 beats |
| Shaft | Ceiling/floor alternation, quicker response, sidewall impact | Bar |
| Signal Fault | Stable islands, controlled interruptions, stagger, restoration | 2 beats |
| Gate | Moving ring, double ring, compression and release | Bar |
| Ricochet | Sequential bank hops and trailing responses | 2 beats |
| Helix | Rotating spiral, compression and reverse | Bar |
| Pressure Chamber | Converging fronts, suspension, expansion | 4 bars |
| Impact Matrix | Alternating groups and subdivisions | Bar |
| Afterimage | Moving front, diminishing trail and release | Phrase |
| Overload | Quarter/eighth/sixteenth subdivisions and sparse blackout | 2 beats |

Explicit Pool Trigger overrides program cadence. The same existing pool leases up to three feeds. Channel assignments can change independently of media reloads; unavailable channels fall back to a ready feed, and a wholly unavailable pool falls back to fixture rendering. Screen power, hero hold, contained content motion and CRT interference do not change underlying source assets. The media-protection alpha convention and postprocessing remain intact.

## Lighting and controls

The rectangular perimeter approximation uses the same deterministic fixture shape as the vertex shader. It samples the current and adjacent bays and neighboring banks, computes falloff in physical corridor coordinates, and shades backing, casing and rail spill separately. This is a local analytic light approximation, not a global illumination or ray-traced shadow solution. No extra render pass or decoder is allocated. The existing inspector exposes all controls under its four canonical parent groups. Existing saved brightness values are not overwritten; Reset restores the updated authored defaults.

## System promotion validation

The promotion passed 36 focused tests covering Corridor, GOONZ, registry/compiler behavior, authored-state restoration, workspace media restoration and discovery scope. Focused TypeScript checks passed for all 11 affected source/test files; the Vite production bundle passed with the existing chunk-size advisory. A browser check using the production Cinema 2.0 runtime on Chromium/SwiftShader rendered all twelve programs, exercised an Auto Performance drop, loaded image media and restored a legacy GOONZ session after switching presets, without runtime or WebGL errors. The contact sheet was inspected; this is not target-hardware or human performance approval.

The asset audit passed with zero policy violations, and the development-export dry run passed. Runtime binaries, test-fixture binaries and source assets each changed by **0 bytes**. Only source, tests and documentation changed; temporary screenshots/scripts remain in ignored `artifacts/corridor-promotion/`. No unique original or user data was removed.

## Production acceptance checklist (pending on target hardware)

- With an isolated active fixture, verify visible localized wall illumination above/below/beside the housing; inactive areas stay dark. Toggle Wall Spill to compare. Verify casing reflection on inactive adjacent panels and rail illumination at each corner.
- Record all twelve patterns for at least 16 bars at 120 and 150 BPM; confirm each has perceptible movement and direction changes, including pause, seek, manual selection and automatic pattern change.
- Validate build subdivisions, suspension and drop release with real analyzed music. Inspect snare, downbeat, phrase and section accents; Auto Performance off must remove these contributions.
- Exercise no source, single PNG/SVG/video, and 1/2/3+ pool items, delayed decode and explicit pool cadence. Verify contain behavior and dark logo readability, including cast output.
- Compare original Corridor captures and controls before/after. Check HDR and RGBA8 fallback at target resolution and quality, GPU frame time, dropped frames, resource cleanup, and long-running transport. Tune spill strength/reach, exposure and brightness against reference screenshots on actual hardware; avoid large-field flashing.

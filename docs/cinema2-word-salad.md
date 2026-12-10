# WORD SALAD

Status: implemented locally with software-GPU browser acceptance. Human reference approval, hardware GPU validation and database migration deployment remain release gates.

## Visual behavior

One native Cinema scene makes the user's text into procedural sculpture. Default: crisp white type on black, centered, fixed perspective camera, restrained bloom, no extrusion or distracting scenery. The supplied HELLO globe, HALO cage, ORBIT ribbons and creative-coding wave recordings are visual references, not executable instructions. Runtime construction uses cached font-outline text atlases on subdivided surfaces; upright glyph instances use the same atlas for waves. This preserves smooth curvature without rebuilding thousands of repeated vector outlines per frame.

| Pattern | Geometry and authored movement |
|---|---|
| Warped Globe | Closed sphere with repeated latitude text bands; rotating text, localized polar twist and bounded breathing. |
| Halo Cage | Six thin, open text hoops share a center and radius; their planes gather into an ellipse and fan into a spherical cage. Rear letters dim. |
| Nested Ribbons | Six opaque-backed circular bands of decreasing radius; independent phase and tilt expose a central opening and create gyroscopic overlap. |
| Letter Wave | Three repeated phrases per active line; individual upright letters travel through height/depth waves, with depth-dependent size and dimming. |
| Double Helix | Two open text strands wind around a horizontal axis, counter-travel and separate. |
| Text Vortex | Three text spirals extend through depth around a central aperture; continuous spiral travel and radial breathing. |

All six have genuinely different construction/motion. Pattern transitions briefly contract outgoing content and expand the incoming structure; manual selection takes effect immediately. Framing fits a conservative bounding sphere across landscape, square and portrait. No automatic camera movement is needed. Motion Amount zero freezes procedural animation at its authored pose and removes audio deformation.

## Text and manual controls

Source > Input uses the shared font selector and add/remove-line controls (one/two/three lines). Three persistent strings retain inactive input. Active nonblank lines are distributed cyclically across bands/hoops/strands; waves give each active line an independent lane in typed top-to-bottom order. An empty input produces no lettering, never a hidden default message. Preserve case, punctuation, internal spaces and character order; outer whitespace follows the shared layout's trim behavior. Pattern Default uses light typography for Halo Cage/Letter Wave and bold typography elsewhere. Supported bundled Latin glyphs are validated; unsupported text produces a visible notice. Limit: 48 Unicode code points per line, 144 total, with explicit notices rather than silent truncation. Text Scenes save/recall all three lines plus typography/palette without changing performance controls.

Wave fitting includes every glyph's width, line spacing, maximum text scale, the audio-expanded motion envelope and depth in the fixed camera's 42-degree square safe aperture. Portrait uses the shared `minAspect` lens fit. Safety may limit the final Size value to keep all lines in frame. Font atlases crop to actual outline bounds so long strings do not acquire excessive vertical padding. Hoop repeat density adapts to phrase length; the narrow hoops use up to six times Repeat Count, vortex spirals twice, and waves twice the count minus one copies.

| Group | Control → visible result |
|---|---|
| Master Controls | Auto Performance → shared automatic direction; BPM Sync → shared clock; Master Intensity → text luminance; Music Reactivity → routed signal/drive strength. |
| Design / Pattern | Pattern, Pattern Change, Trigger → active structure and event-driven progression. |
| Design / Typography | Letter Spacing → glyph advances; Line Spacing → wave-lane separation and surface-band spacing; Text Scale → letter occupancy within bands. |
| Design / Sculpture | Size → bounded overall scale; Motion Amount → travel/deformation extent; Speed → cycle rate; Spread → hoop/ribbon/strand separation; Twist → surface torsion; Repetitions → word frequency around surfaces. |
| Effects | Rear Dimming → foreground/background text contrast; Bloom → restrained halo; Cinematic Finish → grading mix. |
| Palette | Background, Primary Text, Secondary Text, Accent Text → independent backdrop and recurring line/band/glyph roles; all text colors default white. |

## Ownership and timing

Audio Intelligence supplies evidence; Music Synchronizer supplies time; Performance Architect supplies shared pattern progression; Creative Designer interprets shared Director/Mood frames through choreography; the native module and engine renderer execute the authored look. No scene-local detector, musical clock, renderer, camera rig or mood classifier.

Text/font, palette and saved state are user-owned. With Auto Performance off, all manual values apply immediately; audio only adds bounded transient modulation through the shared target resolver. Hard zeroes on reactivity/motion remain zero. With Auto Performance on, shared Inspector locking applies to Design/Effects/Master except Auto Performance and BPM Sync; Source input and Palette stay editable. Nothing rewrites saved values.

Pattern Change defaults off. Trigger is conditionally shown from the saved toggle and reuses the exact 11 canonical options: Beat, Kick, Snare, Downbeat, Every 2 Beats, Every 4 Beats, Bar, Every 4 Bars, Every 8 Bars, Phrase, Drop. Manual Pattern selection preserves Pattern Change and holds until a fresh qualified event. Shared event latching suppresses duplicates and already-active events. Shared Auto Performance may temporarily show Halo Cage during a build and Warped Globe for four beats after a drop; the base progression continues underneath and resumes afterward. Mood lists vary the scene only on shared boundaries.

BPM Sync is the conjunction of scene and Audio Dock permissions. It governs sculpture/wave travel via Cinema2BeatClock. Off uses a 90 BPM reference rate without disabling audio response or changing Trigger meanings. No grid uses shared host tempo where available, otherwise free timing. Sync changes ease rather than snap. Paused sources hold; no-source idle has gentle authored motion. Seek/loop/source/context changes clear transient state and reconstruct a stable pose. Text transitions respect the global Animate text changes setting and finish on the shared text-change wall clock even while music is paused.

## Audio response and mood drives

Shared target-routed signals: bass → bounded radial compression; energy → movement breadth; highs → fine ripple; kick → compression/recovery; snare → traveling tilt/letter accent; vocal presence → density restraint; build → gathered hoops/tighter surfaces; drop → expansive release; phrase → coordinated phase accent. Every beat-grid accent is `not-silent`; drops remain ungated. Shared mood silence quiets motion/intensity and holds patterns; no local silence detector.

| Mood target | Baseline | Source / operation | Bound |
|---|---|---|---|
| Speed | 1 | momentum × up to 1.35 | .15–2 |
| Spread | .55 | activity + .18 | 0–1 |
| Twist | .35 | tension + .20 | 0–1 |
| Bloom | .08 | peak + .12 | 0–.6 |
| Master Intensity | 1 | silence × .08 | 0–2 |
| Motion Amount | .65 | silence × .08 | 0–1 |
| Rear Dimming | .72 | calm × 1.15 | 0–1 |
| Cinematic Finish | .12 | calm × 1.1 | 0–1 |

All mood drives are enabled by Auto Performance, scaled by Music Reactivity, baseline-relative, clamped and bound to the shared Inspector live display. Auto off removes all mood influence.

## Acceptance and finalization

Order: visual core/specification → manual controls/framing/motion → shared audio → choreography → Director → Auto Performance → finish → full acceptance. Verify native compile/registration, every control and palette role, six pattern differences, one/two/three-line save/recall, all Trigger semantics, fresh-event/manual ownership, tempo/host gating, pause/seek/loop/re-entry, mood differential/silence/restoration, shared Inspector lock/live display with no layout shift, and aspect/quality variants. Capture production-path output in ignored artifacts/word-salad. Human comparison against the four references remains mandatory before production approval. This is a new scene, not a Legacy Cinema port.

Reuse existing font files; add no model/video assets. Run asset audit and development-export dry run; report runtime, fixture and source storage impact separately. Keep recordings and captures out of runtime/documentation asset folders; preserve originals.

## Local acceptance results (2026-12-09)

| Check | Result |
|---|---|
| WORD SALAD unit tests | 16 passed: production registration/compile, standard control placement/lock, three-line save/recall, input coverage, clock lifecycle, safe wave bounds and all 11 canonical trigger consumers. |
| Existing Text Configuration regression tests | 11 passed, including all registered text scenes and legacy field compatibility. |
| Source Input DOM tests | 20 passed, including WORD SALAD's standard add/remove-three-lines behavior and Design/Source separation. |
| Production canvas core | Passed six distinct moving patterns; min/default/max controls; four independent palette roles; font/case/accent/empty input; text save/recall; default and maximum-size aspect captures. |
| Audio/performance integration | Passed shared continuous signals and actual resolved kick/snare/downbeat/phrase/drop envelopes, shared clock boundaries, BPM/Audio Dock permission, pause/resume, event deduplication, manual ownership, canonical portaled Trigger menu, mood policy, live display/lock with no layout shift, bounded drop override/restoration, silence, zero reactivity and seek/re-entry/disposal. |
| Quality and text transition | Passed low/medium/high rendering of all patterns with three long lines; global text transitions finish while paused. Peak module-reported geometry/atlas storage: 9,834,476 bytes (9.38 MiB), excluding shared engine targets and services. |
| Maximum wave framing | Passed maximum motion, spread, text scale, spacing, Size and continuous energy with three lines in landscape, square and portrait. |
| TypeScript, production Vite build, focused ESLint, diff whitespace | Passed. Build retains existing large-chunk and static/dynamic OpenType import notices. |
| Development export dry run | Passed; ignored captures remain outside the export. |
| Asset audit | Existing unrelated failure: `scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg` requires a policy exception or relocation. That file is unchanged. No new binary runtime assets, media fixtures or original/source binaries. Source/documentation/tooling adds approximately 100 KiB. |

Evidence is in ignored `artifacts/word-salad/`: core/integration/quality/framing JSON reports, six pattern captures, the standard Source/Inspector/Trigger menu captures, aspect and maximum-wave captures, and `word-salad-preview.jpg`. Renderer: Chromium ANGLE/Vulkan **SwiftShader**. These results do not establish native hardware GPU performance or replace human comparison with the supplied recordings.

Reproduce with `node scripts/run-cinema2-word-salad-browser.mjs core` (or `integration`, `quality`, `framing`). The core/integration stages use localhost port 5196; quality/framing use 5197. Focused tests are `Cinema2WordSalad.test.ts`, `Cinema2TextConfiguration.test.ts` and `Cinema2TextInputPanel.test.tsx`, under the corresponding node/DOM Vitest configs.

`supabase/migrations/0075_cinema2_word_salad.sql` is prepared but has not been applied to a database. It adds the system scene row and extends the existing account-owned text library allowlists without changing RLS or saved data. Cloud Text Scene sync requires this migration. Changes remain uncommitted; no commit was requested.

# TRANSIT

## Authored visual and ownership specification

TRANSIT is a new system preset with its own persisted identity and media slot. It uses Cinema 2.0's existing corridor world renderer, native module lifecycle, shared world camera, HDR bloom/finish graph, musical clock, pattern controller and media pool. It does not change CORRIDOR or legacy GOONZ sessions.

The hero is a sequence of elongated, clipped-corner 3:1 display fins projecting from alternating sidewalls. Deep layered graphite housings, brushed lips, rear ventilation, glass, pivot joints, cantilever beams and cable conduits make their silhouette distinct even with power off. There are twelve recycled depth bays: one side display per bay and an overhead display bridge every fourth world bay. Screen placement is stable in world coordinates. Floor and ceiling do not repeat wall screens. A clear central aisle, recessed floor guide lights, station ribs and structural seams emphasize forward travel. Palette: Void, Structural Metal, Signal Cyan, Arrival Ivory and Status Amber, all independently editable.

Screens face approaching viewers with bounded yaw. Mechanical reveal adds a restrained pivot around the mount, never a free spin. The camera follows the central aisle with gentle roll; forward movement is paced by the active program. The stationary idle composition remains readable; playback produces travel and choreography. Motion zero freezes travel and mechanical/chase motion; pause holds pose; seeks/source changes reset deterministic performance state. BPM Sync uses Cinema2BeatClock's shared tempo/grid when on and its authored 120 BPM reference when off. No preset-local analysis, beat detection or trigger clock is added.

## Pattern library

| Program | Physical and lighting vocabulary | Program media cadence |
| --- | --- | --- |
| Arrival Wave | Longitudinal edge prelight precedes a broad display reveal; each bay hands off to the next | Phrase |
| Platform Relay | Alternating left/right display groups exchange short status cues | Bar |
| Express | Sparse display islands and long fast guide-light packets emphasize travel | 4 bars |
| Mechanical Reveal | Alternating banks pivot open through a bounded angle while their edge segments trace the reveal | Bar |
| Signal Cascade | Top-to-bottom status segments descend across successive display fins | 2 beats |
| Station Hold | Travel deliberately eases; a small group of displays stays prominent for reading | Phrase |
| Departure | Side display cues fan outward from an overhead bridge with accelerating guide packets | 4 beats |
| Night Service | Sparse amber status markers, subdued glass and occasional ivory destination displays | 8 bars |

These are continuous musical programs, not eight color variations. Display media stays aspect-contained and exposure-protected; screen-power choreography is optional and hero readability limits dimming. Missing media uses authored directional station graphics, never an empty surface. Individual images, SVGs and videos use the standard slot; active named pools take precedence through the existing three-channel pool. Explicit Pool Trigger overrides each program's cadence. No source image is recolored, cropped or rewritten.

## Authority and visible-output map

Music Input supplies playback. Audio Intelligence provides musical facts. Music Synchronizer supplies timing. Performance Architect/shared pattern policy schedules changes. Creative Designer/shared mood and choreography add bounded, temporary response. Visual Producer authors the physical installation; Visual Animator executes the resolved values through the existing world renderer.

| Property/control | Visible output and audio modulation | Authority/manual edit |
| --- | --- | --- |
| Motion Amount | Scales travel, chase and pivots; zero holds the authored pose | User base; locked with Auto Performance |
| BPM Sync | Shared tempo/grid versus reference-tempo movement | Editable in both modes |
| Auto Performance | Enables shared mood drives and routed music accents | Editable; System Settings default |
| Passage Width / Travel Rate / Camera Roll | Aisle width, axial speed and bounded roll | User base plus bounded mood; locked with Auto Performance |
| Display Recruitment / Signal Intensity | Recruits lit fins, controls native emission independently of media exposure | User base plus energy/bass; vocals restrain recruitment; locked with Auto Performance |
| Fin Angle / Mechanical Reveal | Authored screen yaw and bounded musical pivot amplitude | User base plus build/snare; locked with Auto Performance |
| Edge Light / Guide Light / Status Activity | Independent edge, floor-guide and status-segment output | User base plus kick/downbeat/phrase; locked with Auto Performance |
| Screen Power / Hero Readability | Optional power envelopes and protected readable hero displays | Hard user toggles; locked with Auto Performance |
| Pattern / Pattern Change / Trigger | Eight programs and exactly eleven canonical triggers; saved Pattern Change controls Trigger visibility | Manual Pattern selects base without disabling Pattern Change; next fresh qualifying event may advance it. Auto uses shared effective policy and never writes saved values; locked with Auto Performance |
| Panel Media / Pool Trigger | Standard optional media slot and pool scheduling | Authored sources/cadence; no mutation by lighting |
| Bloom / Depth Haze | Restrained HDR optical spread and neutral depth falloff | User base plus mood; locked with Auto Performance |
| Five palette colors | Background, metal, signal lighting, bright arrivals and status markers | Always editable |

Kick accents guide packets; bass adds bounded depth/pivot pressure; highs sharpen status segments; snare accents a bank; downbeat opens a destination group; phrase produces longer arrival reveals; section produces a departure cue; director build recruits the installation progressively; drop releases a broad directional wave. Vocals preserve screen readability. Silence suppresses transient cues and quiets mood-driven recruitment/glow. These act only with Auto Performance, a source and active playback (pause holds); no build/drop substitutes or writes the selected Pattern.

Inherited authored mood drives: travel +0.45 activity, recruitment +0.25 activity / -0.31 silence, bloom +0.25 peak / -0.25 silence. The shared coverage step adds bounded baseline-relative drives for additional numeric Design/Effects controls; the Inspector uses the common Auto Performance lock and live-value display. Values remain clamped to their authored ranges. Turning Auto Performance off restores authored settings immediately.

## Acceptance

Implementation is registered under SYSTEM as `drmvyz.cinema2.transit`, with the independent `transit-panel-media` source slot. CORRIDOR and its legacy GOONZ identity remain intact. No new model or texture asset is required; the catalog thumbnail is generated from the actual native renderer.

Validation passed: 40 focused tests across the new preset, both existing corridor variants, promotion compatibility, parameter consumers, workspace media, discovery scope and TRANSIT's three Auto Performance coverage checks. Focused TypeScript checks passed for eleven affected source/test files. The Vite production build passed (existing chunk-size advisory); the generated thumbnail is included in its output. Diff whitespace checks passed.

`node scripts/verify-cinema2-transit.mjs` exercises the production renderer and Inspector in Chromium/SwiftShader: all eight programs differ visibly; numeric physical/lighting/effects controls and five palette roles respond; BPM Sync and Travel Rate change measured motion; Motion zero and pause hold; build/drop, silence, seek, square/portrait sizing and context restoration work. All eleven canonical triggers advance on fresh events and deduplicate replays. Manual Pattern selection retains Pattern Change. Image, portrait, SVG and video sources load; screen-power/readability toggles visibly affect media, named pools activate, and authored settings restore after switching away and back. Screenshots/contact sheets are in ignored `artifacts/transit/`. The display-power/media/event phase can be resumed with `--media-events-only` without repeating completed visual checks.

The broader Auto Coverage suite still has an unrelated expected-snapshot mismatch for PURITY's exemption labels and REDLINE's existing reactivity entry; no TRANSIT coverage check fails. The production catalog assertion now correctly separates discovery from compatibility-only registration while verifying that every declaration remains addressable.

Asset audit: zero policy violations. Development-export dry run passed. Net asset storage: runtime **+4,814 bytes** (new generated WebP thumbnail), test fixtures **0 bytes**, source assets **0 bytes**. No unique original, model, texture or user data was removed. The thumbnail is staged so the governed export includes it; no commit was requested or created.

Target-hardware performance and user visual acceptance remain pending. Automated pixel differences and the inspected captures do not substitute for reviewing the live motion and musicality on the intended device.

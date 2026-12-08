# Particle Dust

New Cinema scene combining SAY IT's bounded two-line typography and lifecycle, LIVEWIRE's native typography adapter, Christmas Fecsival lettering (below), the existing model-dust particle elements, and Electric Storm's strike generator and thunder illumination envelope. No new rendering host.

## Visual and geometry specification

One floating, extruded wordmark (up to two lines, 12 printable Basic Latin characters per line, 20 total) sits at the world origin. Standard Source > Input controls add/remove the second line; standard text scenes, persistence and delayed typing apply. Text is drawn at twice the shared typography fit, within 10.8 × 6.9 world units, and its dust flow extends to match. **Text Scale** (0.35–1.5, default 1) is applied after that fit, so the whole range changes the size; above roughly 1.1 the default wordmark runs past a 16:9 frame. Dust flow distance does not change with Text Scale. At that size the default wordmark spans about 87% of a 16:9 frame front-on; the end letters can be clipped partway through the orbit and on narrower frames. Dust flows can leave the frame. Surface grains originate on actual glyph triangles, including sides and counters. A spatial dissolve front releases those same grains, a smooth envelope carries them through a bounded flow field, and they return to their exact rest positions before solid faces reform. No random respawn or opacity-only substitution for disintegration.

Six patterns adapt the existing dust motion vocabulary specifically to the wordmark: Dispersal (radial release), Updraft (rising helical lanes), Dust Globe (spherical circulation), Split Stream (opposing banks), Curl Current (woven three-axis flow), and Gravity Well (compact gathering). Pattern changes blend trajectories over 0.8 seconds. Idle holds assembled text with ambient dust; active playback cycles through solid, dissolving, drifting, gathering and reforming stages. Motion Amount zero holds solid text and silences musical geometry modulation. Vocal presence restrains travel; builds increase curl; drops expand flow and charge the storm.

The shared camera orbits the origin through the full 360 degrees, horizontal radius 10, elevation supplied by its starting position, 40-degree FOV. The 3D model's particle envelope remains inside radius 3.13 (6.26 for text); near/far planes 0.1/60. Portrait framing uses the standard minimum-aspect policy. Back and side views intentionally reveal real extrusion; text is not a camera-facing billboard. The orbit is always on, with no control: one turn every 60 beats of the track (30 seconds at 120 BPM). With no source it rests on the front view, and pause holds it, like all scene motion.

Existing smoke-volume haze surrounds and intersects the wordmark. Electric Storm supplies deterministic bounded strikes and thunder's light envelope; distant world-space bolts and restrained scattered illumination briefly reveal the haze, without full-screen white flashes. Thunder means visual illumination, as in Electric Storm; this scene does not generate sound.

## Lettering

All text uses **Christmas Fecsival** by Letterara, extruded flat from simplified outlines, with the font's own lowercase, space width and kerning. It covers every printable Basic Latin character, so no block glyphs appear. A few symbols are drawn very small by the font itself (`#` most noticeably).

Row spacing is set so capitals never touch at the minimum line spacing (0.85), and lowercase descenders such as `g` do not touch at the default (0.95). Below about 0.94 a `g` can cross the row beneath it.

Licence: the public download is for personal use only. The owner stated on 2026-12-07 that they hold a commercial licence; see `public/cinema2/licenses/PARTICLE-DUST-Christmas-Fecsival.txt`. The font file is neither committed nor served. To regenerate the outlines, run `node scripts/cinema2-assets/generate-particle-dust-glyphs.mjs <path to the .ttf>` (or keep a copy in the git-ignored `.asset-sources/christmas-fecsival/`).

## Source tab

Two source cards, **Text** and **Model** (the Sound Drawing card style), sit above the Source groups. The scene shows the chosen one; the other stays saved (`particle-dust-content-type`, default Text).

- **Text** lists Active Source, then Input.
- **Model** uses the shared model panel: Active Source, then Models (search, grid/list view, click to pin a version, "Use vN" when a newer one exists). As in the other model scenes there is no Remove action; the shipped STAGELESS logo shows until a model is picked.

The model is fitted, turning footprint included, into a 5.4 × 3.45 space, keeps its authored materials, and goes through the same dissolve, six flows and reassembly. About 12,000 grains are shared between its meshes by surface area. While a pinned model loads, or if it is missing, the shipped STAGELESS logo stands in; the module still reports the standard user-model diagnostic. Textures follow the shared user-model quality limits; the typography GPU-budget warning is not raised for models. Letter Color applies to text only.

## Dust color

Dust released from the letters, and the dissolving edge, use **Letter Color** exactly: normal blending, no brightness boost and no per-grain variation, so the grains keep the chosen hue (they are unlit, while the solid letters are lit). **Ambient & Model Dust** colors the background motes and the dust released from a 3D model, which keeps its additive glow.

## Ownership and authority

| Property | Manual control / visible output | Audio / Director / Mood modulation | Auto Performance / manual edit |
| --- | --- | --- | --- |
| Text, line count | Standard text input, one/two-line layout | None | Source remains editable |
| Alignment, tracking, spacing, Text Scale | Exact typeset geometry | None | Locked while Auto Performance is on |
| Motion, cycle length | Release/travel envelope and cycle period | Shared clock; activity shortens cycle by at most 2 seconds, calm adds 2 | Locked while Auto Performance is on; zero motion silences drives |
| Spread, turbulence | Flow extent and curl | Energy/bass/kick expand flow; build adds curl; vocals restrain; peak multiplies spread by up to 1.25, silence by 0.5 | Baseline-relative, bounded; locked while Auto Performance is on |
| Pattern / Pattern Change / Trigger | Six flows, default Pattern Change off; canonical 11 triggers | Shared pattern resolver chooses effective switch/trigger from Mood | Saved values never rewritten; no temporary pattern override; off restores saved values |
| Pattern manual edit | Immediately selects base | Existing event cannot cancel edit; next fresh trigger advances | Leaves Pattern Change on; shared lock while Auto Performance is on |
| Dust density / size | Grain count / world-space diameter | None | Locked while Auto Performance is on |
| Letter finish | Fixed surface roughness 0.24, no control | None | Not automated |
| Camera orbit | Always on, no control | Shared tempo: 60 beats per turn | Not automated |
| Storm | Bolt and thunder-light strength, zero disables | Kick/snare/drop envelopes, continuous energy | Baseline-relative, strength-scaled; locked while Auto Performance is on |
| Haze | Depth-aware volumetric mix | Mood tension multiplies haze by up to 1.267, silence by 0.6 | Locked while Auto Performance is on |
| Bloom / finish | Shared HDR glow / filmic output | Peak bloom ×1.5, silence ×0.5 | Locked while Auto Performance is on |
| Background / Letter / Ambient & Model Dust / Atmosphere / Lightning colors | Five distinct consumers | Never replaced | Always editable |
| Auto Performance / BPM Sync | Standard shared controls | Auto gates all musical choreography, Motion Amount scales drives | Always editable; system default honored |

Audio Intelligence owns facts, the Music Synchronizer supplies transport/beat position, the shared Creative Designer director/conductor/choreography resolves temporary targets, and the native module consumes those resolved values. No local audio, mood, beat or section detector.

BPM Sync follows both the scene toggle and host permission. The existing BeatClock drives dust cycles; the shared camera owns its orbit clock. Sync off runs at the authored 120 BPM reference without disabling reactive envelopes. Pause holds; seek/loop/track/context changes reset transient storm and shared pattern state. Re-entry releases generated geometry/materials and returns through the normal typography prewarm lifecycle.

The catalog's standard Auto Coverage also modulates curl (activity +18%, calm −10%), density (activity +12%, peak +12%, calm −8%), grain size and finish (activity −12%, shock −20%). Zero-minimum drives multiply so authored off states stay off; generated drives remain strength-scaled and range-clamped. Tracking, line spacing and Text Scale are explicitly exempt because live modulation would rebuild the glyphs every frame. The camera gate and palette are never automated.

Line spacing is limited to 0.85–1.2 with a default of 0.95, preserving clearance between the rows.

## Validation and release

Focused tests cover compilation, grouping/wiring, canonical controls, dust endpoints/continuity, sampling, mood bounds and source inputs. The production browser review covers actual rendering, patterns, text, motion, palette/effects, tempo, storm hard-disable, pause, triggers, aspect ratios and re-entry. Captures belong in ignored `artifacts/cinema2-particle-dust/`. Human visual acceptance remains a separate release gate; automated pixel changes do not imply approval.

Storage: reuses shipped glyphs, smoke textures and particle algorithms. Added runtime binaries: 0 bytes; added binary test fixtures: 0 bytes. Source-only growth is reported after implementation.

### Implementation verification (2026-12-06)

- Native compilation/authoring checks, standard two-line Source input, exact surface restoration, area-weighted sampling, six distinct smooth flows, minimum row clearance, mood strength/bounds/off states, and full-orbit frustum coverage pass focused tests.
- Existing SAY IT and LIVEWIRE regression tests pass. Particle Dust's three Auto Coverage cases pass. The broader exemption-list snapshot has an unrelated existing Gravity Field `Arc Count (structural)` mismatch; it was reported and left unchanged.
- Headless production WebGL review verifies six distinct flows, dissolve/reassembly, editable text, fresh/duplicate triggers, manual Pattern selection with Pattern Change preserved, all camera orbit quadrants and pause. Finishing checks verify BPM Sync, primary slider/color differences, authored-value preservation under Auto Performance, aspect ratios, re-entry and Low/Medium rendering.
- The real shared Inspector verifies conditional Trigger visibility, automatic locks, editable BPM Sync and Auto Performance, live choices/readouts, and unchanged driven-slider height. It follows the current engine's `data-live-choice` display and Saved-value tooltip.
- ESLint, TypeScript and the production Vite build pass. Asset audit reports zero policy violations; development export dry-run passes. Added runtime binaries: 0 bytes; binary test fixtures: 0 bytes; source, tests and documentation: approximately 61 KiB.
- Evidence: ignored `artifacts/cinema2-particle-dust/`, including assembled/flow/pattern/orbit/aspect/quality/Inspector captures and JSON browser results. The browser review uses SwiftShader; physical GPU performance and human visual acceptance are outstanding. The catalog entry remains a selectable reference scene until that acceptance is complete. No commit was requested or created.

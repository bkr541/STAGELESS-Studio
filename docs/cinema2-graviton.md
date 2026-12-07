# GRAVITON — native typography review

GRAVITON is a selectable first-party SYSTEM preset in the existing Cinema 2.0 catalog: `drmvyz.cinema2.graviton`, module `graviton-native`, revision 1. Its declaration remains `reference` until human visual/musical acceptance. The current catalog supplies the existing system-pack/discovery path; no new pack, engine, database registration or renderer is created.

## Supplied assets and visual direction

The hero is the user's actual text, extruded from **Metal Vengeance** contours, with an Anton fallback. The supplied font is retained byte-for-byte at `public/cinema2/fonts/graviton.ttf`; its hash, metrics and kerning are recorded in `Cinema2GravitonMetrics.generated.json`. All 192 mapped glyphs are available, preserving case, whitespace advances, punctuation and counters. Unsupported characters use existing Anton contours or `?`, with a native diagnostic. The bounded input displays 64 Unicode code points; empty input stays empty.

**Letters** use the surface of the supplied `metal_vent.glb`: "Metal vent" by Luke.G, [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/). Only its three textures are used (base color, packed metallic/roughness, normal), cropped to a clean 768×256 band of the model's UV layout, shipped as lossless WebP and mirrored to tile; the geometry is not used. The credit must travel with distribution (`public/cinema2/licenses/GRAVITON-Metal-Vent.txt`; hashes in `materials/graviton/letter-provenance.json`). At default settings the material's own roughness applies; Metallic Reflection and Structural still adjust it.

**Shards** use polished silver. The four actual **Polished Silver Metal** maps were recovered from the supplied Blender 5 file's packed image blocks by reading its DNA structure, without executing it. Base Color uses sRGB; metalness, roughness and normal use linear data. They are shipped as lossless WebP in a 1024px real-time material tier. Full 4096px originals remain intact in the supplied Downloads `.blend`. Source and runtime hashes are recorded in `public/cinema2/materials/graviton/provenance.json`. Native PBR shading translates the Blender material; the shared neutral studio HDR supplies reflections. The attached image informs the beveled silver surfaces, restrained highlights and depth; the brief's inclined shard field supplies the surrounding geometry, rather than copying its large rings.

Licensing is retained in `public/cinema2/licenses/GRAVITON-Metal-Vengeance.txt` and `GRAVITON-Silver.txt`. Metal Vengeance's supplied terms require commercial payment. The silver file declares BlenderKit `royalty_free`; that embedded label alone does not establish redistribution rights. These remain release checks. Attribution lives beside these custom assets; the generated model/texture attribution registry is unchanged because it does not support this custom font license.

Optional regeneration:

```sh
node scripts/cinema2-assets/generate-graviton-font.mjs /path/to/MetalVengeance-0WqV9.ttf
node scripts/cinema2-assets/build-graviton-material.mjs /path/to/Polished_Silver_Metal.blend
node scripts/cinema2-assets/build-graviton-letter-material.mjs /path/to/metal_vent.glb
```

The material extractor requires Python and the `zstd` CLI. Neither these tools nor the original files are needed to build or run Studio. No public reference image is shipped. The three external reference-board URLs were attempted but unavailable through the browsing tool; the supplied image was available.

## Architecture and reuse

SAY IT supplies the native typography/render contract inherited through LIVEWIRE, shared musical clock, pattern controller/event identities, camera controls, HDR bloom and finish. LIVEWIRE supplies the scene manifest/render graph, five canonical Layout IDs, schema-driven Source path, native dimensional staging and reflective floor. Monument's bundled Anton contour data and contour-nesting technique provide fallback geometry and counters. The new scene constructs its own editable extrusions and pooled field through `Cinema2ThreeSceneBridge`; SAY IT and LIVEWIRE are preserved.

The independent module owns asynchronous font/texture loading, diagnostics, resources and performance state. Loads dispose correctly when a module exits before completion; partial texture loads settle before cleanup. Unique glyph geometry is cached per font/depth/quality signature. Rebuilds that need new glyph geometry debounce 90 ms and replace an assembly only after construction succeeds; spacing and scale edits move the existing meshes immediately. Per-frame work changes instance matrices, materials and two shader color washes. No per-frame meshes, FFT, local BPM/mood analysis, random timers, GPU readbacks or second canvas are introduced.

## Controls and renderer consumers

There are exactly four Design parents in canonical order. Text appears only in Source; Layout appears for multiple words and is hidden from mobile editing. Unified joins the original advances, Depth separates word groups along Z, Offset adds lateral separation, Sequential holds a common baseline and hands off groups every eight shared beats, and Orbit rotates coherent word groups. Word Spacing widens the gap in Unified and moves the word groups apart in Depth, Offset and Orbit; it has no effect on a single word or in Sequential. All text is suspended above the shared depth plane at Y = -2.4.

| Controls | Production consumer |
| --- | --- |
| Auto Performance; BPM Sync | Shared Mood Conductor authoring and one `Cinema2PatternControlResolver`; shared `Cinema2BeatClock` |
| Master Intensity; Music Reactivity | Metal tint/emission and local lighting gain; independent continuous/event lane gain; explicit zero restores authored spatial targets |
| Motion Safety; Motion Amount | Bounded orbital phase and geometric impulses; reduced/lockoff limits |
| Flash Accents | On each kick (and drop, with Auto Performance) the letters and shards flash in the accent color while music plays; Music Reactivity scales it, Reduced motion safety halves it. Off also removes the high-frequency shard glints |
| Quality | Shared quality plus curve tessellation, shard cap and particle/trail budgets |
| Pattern; Pattern Change; Trigger | Ten authored field routes, shared event identities and nonrepeating cycle; saved settings remain unchanged |
| Camera Motion; Camera Amount | Existing shared camera authority, bounds fitting and target interpolation; OFF/zero overrides section shots |
| Letter Scale; Letter Spacing; Word Spacing; Layout | Glyph/word placement. The fit to the stage is measured at default values, so these edits are not fitted away: Letter Scale runs from about 0.54× to 2× the fitted size, about the word's center. Edits that reuse existing glyph geometry apply on the next frame |
| Animation Rate; Orbital Speed | Independent multipliers of shared beat-relative orbital phase |
| Field Radius; Shard Count | Physical orbit extent and active instanced population (24–480, capped by quality) |
| Inclination Spread | Physical cohort depth and inclination |
| Gravity Strength | One control for contraction/radial pressure and coherent release waves |
| Capture Distance | Elliptical hero exclusion boundary; above the default, shards and particles also scatter outward and in depth until some leave the frame. The camera does not zoom out to follow |
| Bloom; Cinematic Finish | Existing HDR bloom and shared finish effects |
| Atmosphere | Scene depth fog, zero removes it |
| Reflection Strength; Metallic Reflection | Shared floor reflection and actual PBR environment/roughness response |
| Shadow Strength | Flattened glyph-geometry projection onto the depth plane |
| Light Spill | Primary and secondary color wash from each side, added to the letter and shard metal; zero removes it |
| Field Glow | Two soft color halos behind the letters (and the strength of the shard traces); zero removes them |
| Shard Trail | Three bounded analytic lag samples per shard, absent on low quality or at zero |
| Particle Density | Fixed secondary instance pool of up to 1200 / 700 / 300 (high/medium/low); zero count at zero |
| Background; Structural; Primary Energy; Secondary Energy; Accent | Shared background/fog/floor sky; glyph/shard tint; primary field light/traces; opposing light/particles/cohort tint; shard glints/cohort highlights |

Text extrusion is fixed (0.535 glyph units, the middle of the former Text Depth range). Settings saved with the removed Text Depth, Attraction Strength or Repulsion Strength controls still load; those three values are ignored.

The font is always Metal Vengeance, with no control; Anton is used only for characters it lacks. A font choice saved before the control was removed is ignored. Media/model pickers and media pools are intentionally inapplicable to this typed-content scene. Design, Source and Output retain the normal application workflow, including the shared output surface and capture/casting routes. The catalog thumbnail is a frame captured from this same native runtime, not a blueprint or separate visualization.

## Ten durable patterns

| Pattern | Authored spatial route |
| --- | --- |
| ATTRACTION | Gradual contracting capture around the word's safe envelope |
| REPULSION | Coherent phase-delayed radial wave followed by recovery |
| ORBIT | Stable three-cohort inclined orbital field |
| SINGULARITY | Tight capture envelope with compressed depth |
| ACCRETION | Slow accumulation around the outer text envelope |
| GRAVITY WELL | Curved, depth-biased approach and exit |
| COUNTERORBIT | Opposing angular populations with separate cohort inclinations |
| TIDAL | Alternating lateral pressure between the word ends |
| EJECTION | One cohort departs, fades at its recycling boundary, then recaptures |
| EQUILIBRIUM | Sparse, slow, stable field with reduced active cohorts |

Patterns blend from the currently displayed weighted field, including interrupted changes. A final exclusion projection protects the hero during blended transitions. Accretion uses the conservative complete-text envelope rather than attaching debris to individual contour surfaces. Ejection uses a bounded fade to hide recycling; it never travels through the word. The routes are deterministic and transport-bound. All ten work with all supported text layouts.

## Music, authority and camera

| Existing shared input | Native scene target |
| --- | --- |
| `audio.bands.sub` | Smoothed radial pressure, scaled by Gravity Strength and motion permission |
| `audio.bands.mid` | Angular velocity |
| `audio.bands.high` | Brief localized shard material glints |
| Kick envelope | Bounded repulsive pressure |
| Snare envelope | Opposing-cohort orientation accent |
| `director.build` | Authorized build contraction and field-light emphasis |
| Drop envelope | Authorized coherent cohort release, then eased capture |
| `frame.mood` | Canonical effective Pattern Change/Trigger and numeric mood drives |
| Shared section ID | Deterministic cohort-lighting recall; no claim of semantic motif recognition |

The canonical eleven trigger options retain repository order. Authored manual selection establishes the runtime base immediately, including during cycling/Auto Performance. Fresh authorized events alone advance it; stale events are deduplicated. Transport/source/track/analysis/timeline/context changes and seeks reset phase/event state. Pause holds phase and event envelopes. Missing grid/mood restores authored policy without inventing events. Continuous audio does not force pattern changes. Pattern-control inspection exposes `effectivePatternChange`, `effectiveTrigger` and `patternControlsAutomatic`.

The shared camera consumes actual text/layout bounds plus a conservative field/impact envelope. The frontal hero pose uses modest real translation/parallax. LIVEWIRE's existing low-energy reveal, build dolly, impact pullback and recovery/section offsets are retained through shared choreography. Camera Motion OFF and Camera Amount zero override these paths. Portrait framing is solved by the same camera runtime; no secondary camera is controlled by the module.

## Executed validation and limits

The budget and timing figures below were measured before the control changes of 2026-12-07 (shard cap 180, 360 particles) and have not been re-measured.

- 34 GRAVITON unit tests passed: native compile/registration/authoring, Source/four-parent contract, persistence, all layouts and requested text cases, actual font hash/geometry, all eleven triggers, manual selection and interrupted blends, pause/seek/zero reactivity, all pattern clearance routes, numeric min/default/max finite transforms, quality count caps, geometry replacement/disposal, and shared-clock/incomplete-live behavior at 90/142/150/156 BPM.
- 22 SAY IT/LIVEWIRE regression tests and 14 unrelated AFTERHOURS preset tests passed. GRAVITON-specific catalog master-order and automatic numeric-coverage tests passed (four additional assertions).
- Focused ESLint and TypeScript/production build passed. Vite reported its existing large-chunk advisory.
- The actual native production runtime passed 17 Chromium/SwiftShader rendered assertions: ten pattern frames, independent palette edits, live text/font/layout edits, build/impact fixtures, camera OFF/zero, pause pixel stability, portrait resize and WebGL context restoration. Requested single-glyph, long, mixed-case, punctuation, numeric, empty and supported non-ASCII samples were captured. No module/effect/page errors were reported.
- Real scene captures, status/quality measurements and reports are ignored evidence under `artifacts/cinema2-graviton/`: `hero.png`, `peak.png`, `impact.png`, pattern/layout/text/palette frames, portrait/context-restored frames, `report.json` and `budgets.json`. The shipped thumbnail uses the captured hero.
- Software-rendered quality measurements at 960×540: high/medium/low estimated native resource bytes **45,140,626 / 45,140,626 / 45,066,898**, shards **100 / 100 / 60**, particles **72 / 32 / 12**. Configured shard caps are 180/120/60. Measured GPU frame times were approximately **92 / 99 / 78 ms** under SwiftShader. These are software-baseline observations, not hardware 60 FPS claims.
- `npm run audit:assets -- --check` ran and failed on one pre-existing unrelated OPENDECKS source SVG policy violation (`scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg`). Total tracked content was 606.39 MiB against a 650 MiB budget. No unrelated asset was removed. Development export dry-run passed (425.62 MiB runnable selection).

Human artistic acceptance, musical review with actual tracks/live devices, hardware GPU/mobile-device timing, and Electron fullscreen/cast/recording remain unexecuted. Shared runtime output integration is implemented; those end-to-end platform checks are not claimed as passing. The font/silver release licensing checks above also remain open. No production approval or publication is asserted.

Net scope storage relative to the initial workspace snapshot: runtime **1058312 bytes**; source/documentation **321640 bytes**; binary test fixtures **0 bytes**. No original was removed. Ignored review evidence is excluded.

## Portable patch and working state

The patch is `artifacts/cinema2-graviton/GRAVITON.patch`. Its base is the real repository commit `12aac0514fe4bc9246b6e946796be746f8e0cc1b`, which was created externally during this run and already contains the supplied font/maps and initial typography/performance source. The patch carries the remaining complete native scene, registration, tests, thumbnail and documentation against that base. Only GRAVITON scope is included; concurrent model/OPENDECKS work is excluded. It is checked using a clean temporary checkout of the matching baseline. No branch commit was created by this task; new runtime thumbnail/provenance files were staged for export, with remaining implementation edits left reviewable in the working tree.

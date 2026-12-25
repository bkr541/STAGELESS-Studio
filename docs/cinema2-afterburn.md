# AFTERBURN — Induction Forge

Updated 2026-12-07. Native Cinema SYSTEM scene `drmvyz.cinema2.afterburn`, module `afterburn-native`. Local registration, reference classification, publication authority and all existing parameter IDs remain intact. No database or remote publication changes.

## Environment and composition

The former box-based stage is replaced by a purpose-built induction chamber. Nine charcoal wall modules extend beyond the landscape frame, each with raised rails, a recessed vertical thermal conduit and a lower mechanical outlet. Two symmetrical cylindrical assemblies frame the text. Each has a faceted core, heavy caps, retaining rings, mounting structure and a cached continuous five-turn copper helix. High/Medium/Low use 40/32/24 cylinder segments and 160/128/96 helix segments; tube radial segments are 8/6/6.

A shared instanced box supplies the wall, floor plates, structural rails and channel housings. Four static material batches and one dynamic louver batch replace dozens of separate architectural draws. One foundation channel and three parallel foreground channels stay fixed in world space; thermal gradients animate their light rather than scaling their physical lengths.

The floor is the owner-supplied CC BY 4.0 model **Just Lava** by Rowan Design (`cinema2-afterburn-lava`, prepared by `scripts/cinema2-assets/prepare-afterburn-lava.mjs`; credit in the asset record and `attributions.json`): a molten layer under a broken crust, 14 world units wide. `Cinema2AfterburnLava.ts` gives it its materials. The molten layer churns with the animation phase in Primary, Secondary and Accent; the crust's sides are procedurally grained basalt with hot edges and fine fissures, and the flat top of each plate has the back wall's smooth dark steel finish (same colour, roughness and metalness). Both follow the thermal field across the floor's width, so patterns, stored heat and hits move them, and Thermal Emission and Master Intensity bound them. The former floor plates, seams and virtual reflective floor are removed; Reflection Strength now sets environment reflections only. The foundation channel at the foot of the letters and the contact silhouettes sit just above the crust; the three foreground channels of the earlier build were removed so the floor is uninterrupted. Sections below that describe the reflective floor record the earlier build.

The hero camera uses the existing shared runtime, starting at `[0.18, 0.85, 6.5]`; bounds-derived targeting places the text in the lower middle. Default landscape captures put the word at approximately 8–94% horizontally, 49–69% vertically. Unified/Depth text can use 7.5 world units; Offset retains a 5.4-unit row limit to avoid the side assemblies. Orbit retains coherent word orientations and bounded shared camera travel. Depth/Offset retain elevated views. Camera Motion off or Camera Amount zero restores the fitted static composition.

## Typography and materials

Progress remains contour-extruded editable text, with real counters, cached glyph geometries, atomic debounced replacements, preserved whitespace/case input and 64-Unicode-character diagnostics. Both fonts and unsupported-character fallback are retained. Visual review found and fixed an existing bug: bundled Anton commands are lowercase, while AFTERBURN decoded only uppercase commands. The decoder now normalizes command case; tests require actual nonempty geometry for Anton, mixed text and unsupported characters.

The authored text presentation uses a **1.6 vertical cap-height factor**, consistently applied to glyph placement, mesh transforms, layout bounds and projected shadows. This is a deliberate optical proportion adjustment to reproduce the taller approved lettering; strict native font aspect ratio is therefore a documented deviation. Contour topology, counters and extrusion remain intact. No static word model or raster lettering is used.

Metal thickness retains `0.12 + thickness × 0.7`. The distressed font's bevel range is conservatively narrowed to `0.0005 + bevel × 0.006`: the larger prior mapping produced excessively busy tiny edges. New authored Bevel Width is 0.32. Geometry and captures were checked for finite vertices, retained counters and visible solid extrusion. Font distress remains more finely detailed than the supplied reference, particularly at 960×540.

The PBR shader retains the existing thermal uniforms and ten blended pattern weights. Fine directional grain, lower-frequency oxidation, moderately smoother sides and broad graphite face highlights replace the stronger surface contrast. IGNITION concentrates a smooth thermal gradient at the foundation; upper faces remain readable with emission, bloom and haze off. Supporting materials use the Structural palette, while copper is an attenuated mix of Primary and Secondary Energy. All emissive gradients use the authored palette; Accent controls the pale peaks and embers.

## Dark atmosphere and light choreography

The chamber rests in near-darkness so that the thermal elements carry the frame, in the manner of CHAMBER, MOIRE ORB and OVERDRIVE.

- Background `#030202`.
- Lights: ambient 0.025, key 2.2, rim 3 (previously 0.32 / 4.2 / 2.6). Environment reflection intensity is `0.06 + Reflection Strength × 0.55` (previously `0.65 + × 0.8`).
- Letters: metalness 0.66 and Structural × 1.7, so the key light stays readable on the faces against the dark surroundings.
- Finish: exposure 1, contrast 1.18, saturation 1.06, vignette 0.46. Bloom threshold 1.
- Furnace spill lights follow kick, snare and drop as well as stored heat.

| Signal | Light | Change |
| --- | --- | --- |
| Overall energy (continuous) | Key | up to × 1.35 |
| Sub bass (continuous) | Rim | up to × 1.5 |
| Kick | Key | × 2.6, 0.28 s release |
| Snare | Rim | × 3, 0.26 s release |
| Drop (Auto Performance) | Key and rim | × 2.4 / × 2.6, 1.4 s release |
| Mood silence / peak (Auto Performance) | Key and rim / rim | × 0.3 / × 1.35 |

Music Reactivity scales the musical rows. The kick, snare and drop hits require Flash Accents and stop under Motion Safety Lock Off. Reduced Motion does not soften these light hits.

Checked on 2026-12-07: 35/35 focused tests (kick and snare light levels through the production choreography runtime), ESLint, and two short 960×540 SwiftShader renders with no page errors. The light hits were not captured in a rendered frame. The rendered verification script, quality tiers and catalog artwork were not rerun or regenerated; the evidence, measurements and artwork described below predate this change.

## Coordinated thermal choreography

`sampleAfterburnApparatus()` samples the existing performance phase, stored heat, conductivity, hot-zone width, kick/snare/drop lanes and actual blended ten-channel weight vector. It introduces no heat integrator, local beat detector, wall-clock animation or new pattern controller. Samples drive three-point continuous thermal gradients on conduits/coils/channels, and physical louver matrices. Interrupted transitions blend with the same state as the text.

| Pattern | Typography | Apparatus and floor |
| --- | --- | --- |
| IGNITION | Smooth lower-region heat rises from the foundation. | Coils/conduits charge upward; lower outlets lead; foundation lights before the foreground. |
| COMBUSTION | Opposing lateral fronts. | Left/right assemblies charge together; outer banks and floor gradients converge inward. |
| THERMAL WAVE | Traveling heat across glyph order. | Directional wall/coil and channel progression; sequential outlet activation. |
| FLASHPOINT | Localized bounded hot spots. | Selected conduits, brief coil highlights and localized vent/floor releases. |
| MELTDOWN | Broad sustained thermal saturation, solid geometry. | Both coils, wall banks, outlets and floor approach charged output. |
| COOLDOWN | Edge-to-interior cooling route. | Spatial field decays, coils return toward copper and outlets close. |
| FORGE | Alternating hot edges and cold faces. | Left/right coils and wall/vent banks alternate; localized foundation treatment. |
| HEAT SINK | Descending heat front. | Coil/conduit energy moves downward; lower outlets and floor receive extra energy. |
| TEMPER | Slow thermal oscillation. | Smooth temperature cycles, restrained wall output and measured louver breathing. |
| AFTERGLOW | Residual contour heat. | Mostly cold coils, dim conduits, near-closed outlets and faint floor energy. |

Sub-bass/energy still charge the existing thermal store. Musical mid frequencies affect conduction, high frequencies affect embers, and kick/snare shape bounded fronts. Build/drop routes retain Auto Performance and shared Creative Designer authority. Heating/cooling time constants and capacity are unchanged. Music Reactivity zero clears audio contributions; Master Intensity and Thermal Emission bound the new emission. Shared motion/safety permissions act through the existing phase/camera/event policy. Pause freezes phase, heat integration, louver matrices, thermal gradients, particles and camera. Existing stop/source/seek/context reset semantics remain in the performance runtime.

There are no new controls or parent groups. Source retains Text/Font. Design retains desktop-only multiword Layout. The four parent groups remain Master Controls, Design, Effects and Palette. Native bridge, HDR targets, Output, shared bloom/finish, shared camera, persistence/copy/reset and Inspector authority remain unchanged.

## Authored defaults

| Parameter | Default | Parameter | Default |
| --- | ---: | --- | ---: |
| Letter Scale | 0.85 | Letter Spacing | 0.02 |
| Word Spacing | 0.84 | Metal Thickness | 0.72 |
| Bevel Width | 0.32 | Camera Amount | 0.28 |
| Animation Rate | 0.50 | Heat Capacity | 0.65 |
| Heating Rate | 0.52 | Cooling Rate | 0.36 |
| Heat Conductivity | 0.50 | Hot Zone Width | 0.42 |
| Vent Aperture | 0.48 | Bloom | 0.50 |
| Atmosphere | 0.50 | Reflection Strength | 0.34 |
| Shadow Strength | 0.62 | Light Spill | 0.60 |
| Cinematic Finish | 0.85 | Thermal Emission | 0.72 |
| Ember Density | 0.20 | Heat Haze | 0.16 |
| Oxide Contrast | 0.32 | Master Intensity | 0.75 |
| Music Reactivity | 0.70 | Motion Amount | 0.75 |

Pattern defaults to IGNITION; Pattern Change and Auto Performance remain off; Trigger remains bar4. BPM Sync, Camera Motion and Flash Accents remain on. Layout is Unified; font is Progress; text is AFTERBURN. The five palette defaults are Background `#030202`, Structural `#34373B`, Primary Energy `#FF762D`, Secondary Energy `#B32C26`, Accent `#FFE1A2`. Saved authored values continue to override new defaults.

## Ownership, quality and measurements

Geometry is constructed at activation or debounced typography edits, never during audio animation. Tier geometries are cached, materials are reused, and repeated structures are instanced. All cached cylinders, caps, rings, helices, box geometry, instance buffers, materials, text, contact shadows and ribbons have explicit ownership/disposal. Embers retain fixed 192/80/32 instance caps, including at maximum density/energy; Low omits haze ribbons.

The bridge already measures attached geometry. The previous AFTERBURN additional-byte callback counted almost all glyph geometry again. It now adds only cached geometry absent from the tree and instance buffers. A focused test verifies that bridge measurement plus the additional callback equals the unique owned total. The apparent large reported reduction below is mainly this accounting correction, not deleted font detail.

Measurements are **960×540 Chromium SwiftShader**, a software renderer. Draw calls/triangles count actual WebGL submissions for the complete production frame, including contact shadows and post effects. They are not merely unique geometry counts.

| Quality | Draw calls before → after | Submitted triangles before → after | Reported native GPU estimate before → after |
| --- | ---: | ---: | ---: |
| High | 110 → 86 | 894,264 → 904,852 | 78,741,164 → 41,689,124 B |
| Medium | 108 → 84 | 598,582 → 606,418 | 54,082,220 → 29,359,652 B |
| Low | 98 → 74 | 426,624 → 432,988 | 39,758,636 → 22,197,860 B |

For comparison on a consistent unique-resource basis, baseline estimates are **41,484,644 / 29,155,172 / 21,993,380 B** (High/Medium/Low). The new cached architecture therefore adds approximately **204,480 B** at each tier. Baseline unique geometry was reconstructed from the original constructor and measured independently; the original production captures and reported budgets were preserved before editing.

Available sampled software GPU times were **80.61 → 78.76 ms**, **48.78 → 44.49 ms**, **27.80 → 32.07 ms**. Initial CPU frame samples, including setup/warmup effects, were **840.8 → 1671.9 ms**, **139.6 → 262.4 ms**, **117.2 → 234.1 ms**. These are diagnostic samples, not a steady-state benchmark, hardware frame-rate claim or evidence of CPU speed improvement. Actual hardware throughput still requires measurement.

## Verification and evidence

Evidence is ignored under `artifacts/cinema2-afterburn/`:

- `before/`: baseline hero, all quality tiers, status/budget JSON, original artwork and baseline focused test log.
- `final-review-sheet.png`: inspected contact sheet of all required states, ten patterns and tier/floor checks.
- `hero.png`, `hero-1600.png`: default production composition; the 1600×900 capture is used for local catalog artwork.
- `cold.png`, `ignition-heating.png`, `peak.png`, `cooling.png`: cold, controlled ignition, charged MELTDOWN and cooling.
- `pattern-{ignition,combustion,thermal-wave,flashpoint,meltdown,cooldown,forge,heat-sink,temper,afterglow}.png`: all ten routes.
- `oblique.png`, `layout-{unified,depth,offset,sequential,orbit}.png`, `font-anton.png`, `text-*.png`: actual geometry, all layouts, alternate/fallback fonts, short/long/mixed/empty text.
- `portrait.png`, `landscape-restored.png`, `quality-medium.png`, `quality-low.png`: viewport and tier behavior.
- `palette-*.png`, `floor-*.png`, `safety-*.png`, pause/context/zero-state captures, `results.json`, `floor-checks.json`, `budgets.json`: pixel checks, authority and lifecycle evidence.

Validation:

- Baseline AFTERBURN: 28/28 tests passed before implementation.
- Final focused AFTERBURN: 33/33 passed, including ten distinct environmental routes, mixed weight continuity, no geometry allocation during animation, tier triangle reduction, alternate/fallback contours, repeated disposal and exact unique-buffer accounting.
- Shared LIVEWIRE preset/layout, SAY IT layout, EVERYWHERE preset, camera runtime and Afterhours Audio Intelligence/Director suites: 55/55 passed. An intermediate AFTERBURN Offset width assertion exposed the widened-row issue; its row cap was corrected and the final focused suite passed.
- `npm run build`: passed TypeScript and production Vite build; existing chunk-size notices remain.
- `node scripts/verify-cinema2-afterburn.mjs`: 19 rendered checks passed; no browser page/shader errors. Covers all patterns, palette fields, layouts/fonts/text, shared build/drop routes, zero reactivity, zero intensity, camera off/zero, exact pause, safety states, viewport resize, context recovery and three runtime recreation cycles retaining one native lease.
- `node scripts/verify-cinema2-afterburn.mjs --budgets`: all three final production tiers rendered successfully.
- `node scripts/verify-cinema2-afterburn.mjs --hero`: final high-resolution capture and independent reflection/contact-shadow pixel checks.
- Focused ESLint and `git diff --check`: passed.

Visual captures were inspected against the supplied reference, including cold readability, tall wall coverage, cylinder/coil placement, reference-height lettering, grounded layouts and foreground channels. The alternate-font defect was discovered through that inspection and repaired before delivery. No generated concept art or background images are used.

Limitations: no physical-GPU benchmark, real-track musical review, long-duration leak soak, live cast receiver, recording or fullscreen UI verification. Existing Output integration is preserved, but those physical/UI routes are not claimed as tested. Commercial distribution approval for Progress remains unresolved: the unmodified bundled font identifies itself as **PROGRESS PERSONAL USE**, copyright 2018 Billy Argel, Personal Use Only. Existing attribution at `public/cinema2/licenses/AFTERBURN-Progress.txt` remains intact. Anton retains its existing OFL attribution. No unique font original was removed. The prior generated artwork is retained in Git and the ignored baseline evidence folder.

## Changed files and handoff

New: `src/components/vyzualz/cinema2/modules/afterburn/Cinema2AfterburnForge.ts`.

Updated:

- `src/components/vyzualz/cinema2/modules/afterburn/Cinema2AfterburnScene.ts`
- `src/components/vyzualz/cinema2/modules/afterburn/Cinema2AfterburnMaterial.ts`
- `src/components/vyzualz/cinema2/modules/afterburn/Cinema2AfterburnTypography.ts`
- `src/components/vyzualz/cinema2/modules/Cinema2AfterburnNativeModule.ts`
- `src/components/vyzualz/cinema2/presets/Cinema2AfterburnPreset.ts`
- `src/components/vyzualz/cinema2/__tests__/Cinema2Afterburn.test.ts`
- `src/test/browser/Cinema2SubmergeProductionHarness.ts` (AFTERBURN-only draw instrumentation)
- `scripts/verify-cinema2-afterburn.mjs`
- `public/preset-artwork/drmvyz.cinema2.afterburn.webp`
- `docs/cinema2-afterburn.md`

No commit was requested or created. Unrelated concurrent admin and CIRCUIT BREAKER changes were left intact. Final `npm run audit:assets -- --check` reported **one pre-existing policy violation** at `scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg` (a tracked source in the base commit), plus 11 advisory duplicate groups. This unrelated source was left intact; the known failing catalog-wide audit was not rerun. The repository remained below its 650 MiB budget (606.61 MiB at audit time). AFTERBURN runtime asset impact is **+7,726 B**: artwork 6,426 → 14,152 B; no new font, texture or model binaries. All temporary evidence stays ignored. Applicable source diff and working-tree status were reviewed; no shared production runtime or unrelated work was modified.

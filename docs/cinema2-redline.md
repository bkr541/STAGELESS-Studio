# REDLINE — native speaker chamber

## Visual specification and geometry

Reference: the user-supplied REDLINE chamber image, retained locally at ignored `artifacts/redline/reference.png`. Mandatory: low centered wide perspective, enormous central woofer, layered side speaker walls, eight framed diagnostic screens, overhead circular truss and moving heads, piston braces, safety rails, panelled/grated walkway, red-orange strips, cool white highlights and low haze. Individual fastener counts and display graphics are interpretive. Build a real world-space room; the reference is never a background texture.

Coordinates: +Y up, +Z toward the audience, floor Y=-1, rear wall Z=-6. Speakers and panels face +Z; side banks yaw inward. Hero woofer at (0,2.8,-5), radius about 2.1. Camera begins at (0,2.4,12), aims toward (0,2.4,-4), 54° perspective. Safe dolly 9–14 and limited ±5° orbit retain the hero. Portrait crops the side wings while retaining the center stack, truss and walkway; geometry remains in world space and uses the shared depth buffer. Meshes are opaque except beam/haze volumes, which depth-test and do not write depth. Camera clipping .2–120. No viewport-attached geometry.

Idle: architectural lighting and quiet screens, no fake beat pulses. Speaker motion requires shared musical input. Pattern motion follows the shared beat clock during playback; pause holds phase. Sync ON uses shared tempo only when host Sync is also enabled; either switch OFF uses the shared clock's authored free timing. Seeks, loops, track/source changes and re-entry reset the shared controller. No local analyser, random frame state, renderer, or wall-clock animation.

## Performance vocabulary

The shared acoustic-family controller retains its twelve stable internal program IDs; REDLINE authors corresponding room behaviors:

| Internal program / label | Room behavior |
|---|---|
| core-lock / Standby | Steady symmetric red accents, restrained head movement |
| piston-wave / Ignition | Traveling side-to-side strip activation and hydraulic travel |
| counterforce / Crossfire | Alternating left/right fixtures and opposing head sweeps |
| compression / Pressure | Converging beams and stronger inward cabinet pressure |
| expansion / Release | Broad outward beam fan and spreading strip activation |
| acoustic-array / Bassline | Speaker-bank accents and bass diaphragm emphasis |
| core-fracture / Signal Split | Three offset screen/strip groups and staggered head directions |
| energy-relay / Signal Chase | Sequential screen, floor and truss sectors |
| iris / Shutter | Narrow/wide moving-head apertures |
| vortex / Turbine | Rotating overhead chase with crossed sweeps |
| overload / Redline | Dense accents, wide head travel and strongest musical excursions |
| blackout / Cooldown | Selective low-level diagnostics and sparse reactive accents |

Pattern Change defaults OFF. Trigger uses the exact eleven shared options. Manual selection updates the base without disabling Pattern Change; fresh-event suppression and deterministic cycling belong to the existing family controller. Auto Performance uses the shared Mood Conductor and temporary build/compression and drop/overload overrides; it never persists its values. Arrangement enhancement uses the shared generic preset adapter.

## Ownership and authority

Audio Intelligence supplies facts; Music Synchronizer supplies transport/beat timing; Performance Architect owns event progression; Creative Designer supplies shared mood/director and choreography; Visual Producer authors this manifest and room; Visual Animator resolves and draws it using `Cinema2ThreeSceneBridge`; Live Visual Performance presents the result.

| Property | Manual control / visible output | Audio modulation | Director / Auto Performance | Manual edit behavior |
|---|---|---|---|---|
| Pattern / Pattern Change / Trigger | Room program / progression / cadence | Shared events | Shared effective cadence; temporary build/drop programs | Locked while Auto Performance is on; base selection rule otherwise |
| Intensity / reactivity / motion | Whole-room light level / music strength / mechanical movement permission | Bounded shared signals | Silence -0.55 intensity | Locked while Auto Performance is on; zero motion remains zero |
| Size / separation | Hero woofer scale / side-bank spacing | None | None | Locked while Auto Performance is on |
| Rotation / compression / piston / speaker / aperture / relay | Head sweep rate / bank pressure / piston travel / diaphragm / beam spread / screen activity | Bass/kick excursion, mid/head accents, high/snare strips | Activity +.40 rotation, calm -.20; tense +.45 compression; activity +.25 piston; peak +.28 separation; shock +.38 aperture | Locked while Auto Performance is on; bounded around authored base |
| Content / style / text / media scale / angle / pool trigger | Eight display surfaces | Shared bands and energy | No source replacement | Locked while Auto Performance is on |
| Camera motion / orbit / distance | Bounded shared camera rig | Existing camera support only | No independent camera system | Locked while Auto Performance is on; zero motion respected |
| Screen intensity / key / spill / radial / reactor / blackout | Display exposure / metal visibility / local light / red strips / stage beams and haze / selective darkness | Shared frequency/transient accents | Peak +.30 radial, tense +.24 reactor, calm +.20 blackout | Locked while Auto Performance is on; authored bases are restored when Auto Performance is off |
| Roughness / reflection / detail / bloom / finish | Specular surfaces / shared environment / grilles / emissive halo / output grade | None | Peak +.22 bloom | Locked while Auto Performance is on |
| Palette | Background, cabinet metal, hardware, cone/carbon, screen ink, red strips, white fixtures, impact accent | Mix toward authored accent only | No palette replacement | Editable |
| BPM Sync / Auto Performance | Timing / automation permission | Shared clock / mood | Explicit permission | Editable |

All drives are inherited baseline-relative shared target bindings, scaled by Reactivity and gated by Auto Performance. Inspector grouping, live values, choosing notes and lock are generic. No per-preset UI override. Text transitions use the shared setting and text clock. Full Color media exposure is independent of reactive room gain except authored Blackout.

## Integration, assets and acceptance

Architecture category, mechanical/industrial/media/audio-reactive tags, registered alongside OVERDRIVE and LIMIT BREAK. Store pack membership is account-managed metadata; no remote pack records are changed by this implementation. A reference-role catalog entry permits in-app review; keeper promotion requires the contract's human visual acceptance.

All speaker diaphragms, corrugations, dust caps, surrounds, room geometry and screen graphics are procedural. No third-party model, new binary runtime/test/source asset or external asset download is required. Static siblings are merged by material; driver groups retain independent transforms. Textures, geometry, materials, fog and re-entry use explicit disposal through the existing family lifecycle.

Required evidence: compiler/authoring and family regressions; production-path render/control/pattern/audio/BPM/pause/seek/re-entry/aspect checks; shared Inspector lock/live displays; build; asset audit/export. Captures/reports remain ignored under `artifacts/redline/`. Human visual/musical approval and venue GPU measurements must be reported separately from automated evidence.

## Shared Inspector correction

Production acceptance exposed a pre-existing choosing-note layout shift. The generic boolean/enum policy slot now remains mounted and reserves two lines using the shared field typography role. The actual note retains its full tooltip; empty slots are hidden from assistive technology. This applies to every Cinema 2.0 policy control, with no REDLINE-specific CSS. (Superseded 2026-12-01: the choice is now shown as the controls' own values with the explanation in their tooltips, so there is no policy slot and no reserved space; see `docs/cinema2-mood-conductor.md`.) Existing live-value regression coverage and the real Inspector acceptance verify the correction.

## Validation record — November 30, 2026

- Native authoring/compiler, OVERDRIVE, LIMIT BREAK and shared arrangement choreography: 25 tests passed. REDLINE's explicit render graph compiler regression also passed after the graph was added.
- Shared live value/policy display regression: 15 tests passed, including the existing empty policy slot identity/accessibility regression. The broader Inspector suite in jsdom passed 15 tests; its production-selector case is blocked by `TypeError: popover.hidePopover is not a function` in the existing test environment. The production browser Inspector checks pass.
- Changed/new REDLINE TypeScript source checks and focused ESLint pass. Repository-wide TypeScript is blocked by existing `ModelArtifact.effectiveGeometry` omissions in `src/features/models/state/modelEditorStore.test.ts:57` and `:146`; those fixtures are outside this change.
- Production Vite build passes (existing large-chunk advisory remains). `npm run build` also includes the blocked repository-wide TypeScript step, so it is not reported as passing.
- Production browser checks: all 24 scalar controls at min/default/max across the manual and corrected HDR checkpoints; eight palette roles; twelve distinct programs; mechanical motion; pause/resume; shared continuous/rhythm input; BPM Sync plus host gate; fresh/duplicate triggers; manual Pattern selection while Pattern Change remains on; shared mood/saved-state preservation; actual Inspector lock/live marks/choosing notes with stable row sizes; managed source/text/three styles; source aspect/scale/rotation; seek/re-entry; six output ratios; zero remaining resource leases. Separate integration checks include actual decoded PCM through the analyser/Audio Feature Bus, stronger visible atmosphere, and low/medium tier output.
- Renderer for automated captures: ANGLE Vulkan SwiftShader software GPU. These results do not establish venue-hardware GPU frame time. The shared bridge reports about 42 MiB scene resources at the reviewed high tier, before framebuffer/effect allocations.
- Asset audit: zero policy violations. Development export dry run passes. New geometry and screens are entirely procedural; no new runtime binary, test-fixture binary or preserved-source binary assets are introduced. Source/tool/test/documentation byte delta is recorded below.

Reproduce: `npm run test:e2e:cinema2-redline`. `REDLINE_STAGE=integration` selects the Inspector/atmosphere/PCM/tier checks; `REDLINE_CONTROLS=intensity,bloom,finish` focuses scalar checks while retaining the rest of the full acceptance run. Local evidence: `artifacts/redline/manual-control-report.json`, `browser-report.json`, `integration-report.json`, `redline-preview.png`, portrait and six-aspect captures. These ignored artifacts are not shipped.

### Outstanding acceptance

Human visual/musical acceptance against the supplied reference remains required by Section 20 of `DRMVYZ_Cinema_2_0_Preset_Creation_Contract.md`: “Every new or ported first-party preset must receive a human visual review against its reference.” REDLINE remains a selectable reference-role preset until that acceptance. This is an authored real-time interpretation; the reference's photographed-style smoke, fine surface wear and mirror-like floor reflection are not claimed as exact pixel parity. Real venue GPU timing and device/output hardware checks remain external acceptance work. No unrelated presets, Supabase templates, favicon work or remote store-pack records are changed.

Storage checkpoint: runtime source +35,454 bytes; verification source +29,906 bytes; documentation approximately 11.3 KiB. Runtime, fixture and preserved-source binaries each add 0 bytes.

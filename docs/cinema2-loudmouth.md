# LOUDMOUTH — monochrome kinetic sound wall

## Authored reference and geometry

The supplied image (ignored `artifacts/loudmouth/reference.png`) is the visual authority: a symmetric black speaker wall, one central hero woofer, four large corner cabinets, eight smaller drivers, ten luminous liquid-marble displays, open steel scaffolding, articulated overhead wash panels, white LED bars and a reflective tiled foreground. Mandatory characteristics are the tight rectangular architecture, monochrome palette, dark recesses, screen placement, mechanical arm silhouettes and frontal symmetry. Individual fasteners and surface wear are interpretive. No image is used as a background or texture.

World space uses +Y up, +Z toward the viewer; floor Y=-1. Central woofer at (0,2.8,-3.8), radius 1.9; four corner cabinets at X=±3.4, Y=.35/5.2. The eight smaller drivers fill two inside columns. Ten displays: two central landscape panels above/below the hero, two inner square panels, six outward-facing side boxes in three tiers. The wall is 1.2 units forward of REDLINE's rear hero plane; camera begins at Z=9.6 rather than 10.5. This gives the requested modest increase in proximity while preserving all major elements in landscape. Portrait retains the hero, center screens and inside drivers, cropping the outside scaffolding.

An opaque depth-tested room is authored through the existing Three scene bridge. Near/far .2/120, bounded shared front orbit and dolly, no independent camera/renderer. Physical pivot groups own each screen hinge, speaker cabinet and arm joint. World dimensions survive resize. Transparent atmosphere depth-tests without writing depth; solid geometry uses standard depth. HDR scene -> bloom -> cinematic finishing -> output is explicit.

## Original choreography library

These are new native program IDs and motion fields, not REDLINE program aliases. Every program affects speaker depth/scale, screen hinges or content, fixture arms and spatial light distribution. The front-wall identity stays intact.

| Pattern | Authored motion and spatial sequence |
|---|---|
| Call / Response | Alternating left/right questions and answers; opposing screen flow and wash-arm replies |
| Cone Cascade | A diagonal, upward traveling diaphragm/cabinet wave with delayed panel accents |
| Screen Fold | Alternating physical screen yaw/pitch like an opening shutter, supported by counter-rotating arms |
| Liquid Circuit | Coherent liquid motion across the display field with smooth opposing cabinet breathing |
| Crowd Chant | Center/left/right speaker groups answer in a beat-synchronous triplet of physical accents |
| Stutter Step | Smoothed subdivision steps move alternate columns and screen hinge angles; light output remains bounded |
| Open Wide | Jaw-like widening of the cabinet/display wings, forward hero excursion and broad arm opening |
| Negative Space | Selective screen/LED rests travel between groups while slow articulated movement preserves the architecture |

## System ownership, timing and authority

Audio Intelligence supplies shared bass/mid/high, energy, vocals and rhythmic facts. Music Synchronizer supplies transport and `Cinema2BeatClock`. Creative Designer supplies the shared Mood Conductor and Director; Performance Architect supplies the canonical event resolver and deterministic Mainframe pattern controller. Visual Producer authors this wall; Visual Animator consumes resolved values through the standard module and Three bridge; Live Visual Performance owns presentation.

Pattern Change defaults OFF; all eleven canonical Trigger options are reused. Manual selection establishes the base, leaves Pattern Change enabled and suppresses the already-present event. Automatic build (Screen Fold) and drop (Open Wide) overrides are temporary, do not write persistent state and return to the progressing base. Manual edits suppress an already-active override until a fresh qualifying event. Auto Performance follows the shared effective Pattern Change/Trigger policy and silence gate. Arrangement enhancement uses the generic catalog adapter.

BPM Sync uses the shared beat clock when both host and preset sync permit it; either switch OFF uses the clock's authored 120-BPM free timing. Unrelated audio response stays enabled. Pause freezes phase and signal envelopes. Seek/loop/source/track changes and re-entry reset temporal state. No local detector, independent musical clock, frame randomness or wall-clock motion.

| Property | Manual output | Audio / Director / Auto contribution | Manual authority |
|---|---|---|---|
| Pattern / Change / Trigger | Eight native programs and event cadence | Shared effective policy; temporary build/drop choices | Locked with Auto on; manual base preserved otherwise |
| Intensity / Reactivity / Motion | Illumination / musical amount / mechanical permission | Baseline-relative shared drives; silence quiets output | Locked with Auto on; Motion zero remains zero |
| Hero size / Wall spread / Cabinet pressure | Central scale / wing spacing / cabinet depth | Peak +.28 spread, tense +.45 pressure | Locked with Auto on |
| Sweep rate / Arm travel / Speaker / Hinge / Liquid flow | Phase rate / arm reach / cone excursion / screen opening / marble activity | Activity +.40 sweep and +.25 travel; calm -.20 sweep; shock +.38 hinge; bass/kick excursion, snare/high accents, vocal restraint | Locked with Auto on |
| Content / Style / Text / Source fit / Pool trigger | Shared managed content on ten screens | No automatic source replacement | Locked with Auto on |
| Camera motion / Orbit / Distance | Bounded shared rig | Generic camera support, no local camera | Locked with Auto on; zero camera motion respected |
| Screen / Structural / Stage light / Spill / Blackout | Separate display, bars, wash panels, local light and selective darkness | Peak +.30 bars; tense +.24 stage; calm +.20 darkness | Locked with Auto on |
| Roughness / Reflection / Detail / Bloom / Finish | Metals / environment / grille detail / emissive glow / grade | Peak +.22 bloom; shared bounded auto coverage | Locked with Auto on |
| Eight Palette roles | Background, cabinet metal, hardware, cone/carbon, liquid ink, structure lights, wash lights, impact ink | Authored accent mixing only | Editable with Auto on |
| Auto Performance / BPM Sync | Explicit automation and timing permission | Shared policy only | Always editable |

All drives use existing resolved targets and generic Inspector live values, markers, choosing notes and locks. No workspace typography override. Zero disabling controls are multiplicative where applicable; automation cannot restore mechanical movement when Motion is zero. Source Full Color exposure follows Screen Intensity independently of room gain. Text transitions use the existing setting and text clock.

## Assets, integration and acceptance

Architecture / mechanical / industrial family, registered beside REDLINE, OVERDRIVE and LIMIT BREAK as a selectable reference-role preset. Remote store packs are account-managed metadata. All wall, speaker, screen, arm and floor geometry and liquid shading are procedural; no new binary runtime, source or test assets. A single managed pool decoder reuses the acoustic-family utility. Geometry/material/texture/fog ownership is explicit, resources release on teardown, and no source assets are changed.

Acceptance requires authoring/compiler, distinct pattern output, every manual control and palette role, audio/event/tempo/pause/seek/re-entry, managed media/text, actual Inspector lock/no-shift, six ratios, three quality tiers, production build and asset/export audit. Captures stay ignored under `artifacts/loudmouth/`. Human visual/musical review remains required by Section 20 of `DRMVYZ_Cinema_2_0_Preset_Creation_Contract.md` before keeper promotion; software-GPU evidence does not establish venue-hardware frame time.

## Validation record — November 30, 2026

- 30 focused tests pass across LOUDMOUTH, REDLINE, OVERDRIVE, LIMIT BREAK and shared arrangement choreography. Coverage includes eight unique program IDs/spatial fields, ten physical screens, fifteen drivers, finite transforms, cleanup, manual selection, paused phase, timeline reset and temporary drop takeover returning to the manual base without replaying the old event.
- Focused TypeScript passes for ten changed/new files; focused ESLint passes. Production Vite build passes with the existing large-chunk advisory. Repository-wide typecheck and the broader jsdom Inspector suite were not rerun: their previously reported model-editor fixture typing and missing jsdom `hidePopover` failures are unrelated to this preset.
- Production browser acceptance passes all 15 groups: all 24 scalar controls at minimum/default/maximum; eight independent palette roles; eight distinct rendered programs; actual motion and pause/resume; shared bands/features and rhythmic events; preset/host BPM Sync; fresh trigger/dedup/manual Pattern selection; shared mood and preserved saved values; managed source image/fit/scale/rotation/text/three styles; seek/full teardown/re-entry; six output ratios; real Inspector lock/Palette permissions/live marks/choosing notes without row-size changes; decoded PCM through the standard analyser/Audio Feature Bus; high/medium/low tiers; zero remaining resource leases.
- Automated renderer: ANGLE Vulkan SwiftShader software GPU. Real venue GPU timing and physical output-device checks remain external acceptance work. No hardware performance claim is made from these captures.
- Asset audit passes with zero policy violations. Standard development export dry run passes. Runtime binary, test-fixture binary and preserved-source binary additions are all **0 bytes**; all new scene elements and graphics are procedural. The supplied reference and captures remain ignored.

Reproduce: `npm run test:e2e:cinema2-loudmouth`. Local evidence is in ignored `artifacts/loudmouth/browser-report.json`, `unit-tests.txt`, `typecheck.txt`, `build.txt`, `asset-audit.txt`, `loudmouth-preview.png`, portrait/aspect and quality captures. `LOUDMOUTH_STAGE=integration` selects the Inspector/decoded-audio/tier checks; `LOUDMOUTH_CONTROLS` optionally narrows scalar checks for an affected-control follow-up.

Human visual/musical acceptance remains outstanding. The creation contract requires “a human visual review against its reference”; LOUDMOUTH is a selectable reference-role entry until that approval. This is an authored 3D interpretation, with procedural marble shading, polished tiles and restrained reflected screen highlights; photographed surface wear and physically exact mirror reflections are not claimed. No remote store-pack metadata was modified.

Storage checkpoint: runtime source +46,625 bytes; verification source +33,126 bytes; documentation approximately 10.5 KiB.

## Central LED rim revision

The hero's angular faceplate, corner blocks, twelve rim fasteners and four diagonal light braces are replaced by a circular recessed carbon cassette, machined metal bearing surround and eight small outer retainers. A raised toroidal diffuser carries **64 individually addressed LED sectors** around the rim. The lower center display is slightly shorter to keep the complete default rim visible. The surrounding speaker banks, screen count and room framing retain their authored roles.

| Pattern | LED rim choreography |
|---|---|
| Call / Response | Opposing left/right semicircles answer each other |
| Cone Cascade | A traveling angular pulse with a delayed trailing accent |
| Screen Fold | Four hinged-looking light lobes open and close across quadrants |
| Liquid Circuit | Three smoothly warped light fronts flow around the circumference |
| Crowd Chant | Three angular banks answer in a coordinated chant |
| Stutter Step | Eight stepped angular groups alternate with smoothed subdivision changes |
| Open Wide | Opposing arcs expand and open with the wall's jaw-like movement |
| Negative Space | Sparse traveling accents and a restrained opposing echo |

The rim uses the existing shared phase, Choreography Rate, resolved bass/kick/snare/high/drop envelopes, Master Intensity, Structural Lighting, Structure Lights and Impact Ink. It introduces no clock or analyzer. Blackout Depth shapes overall rim gain; Negative Space retains its selective dark mask. Emissive output is present at every quality tier and enters the existing HDR Bloom/Cinematic Finish graph. The 64-sector mask is a 64×1 owned data texture drawn on one mesh; all geometry, texture and material resources use scene disposal.

Revision validation: six focused LOUDMOUTH tests pass, including distinct bounded masks, musical accents, low-tier emission, zero master/structural gain and texture disposal. Four affected/new TypeScript files, focused ESLint and the production Vite build pass. `LOUDMOUTH_STAGE=rim npm run test:e2e:cinema2-loudmouth` verifies actual rim pixels for all eight distinct animated patterns, structural/master control, paused hold, shared music input, landscape/portrait composition, re-entry and zero remaining leases. Evidence is ignored under `artifacts/loudmouth/rim-report.json`, `rim-*.png`, and `rim-preview-1280x720.png`. Software-GPU evidence does not replace human visual approval or venue GPU timing. No binary assets are introduced.

## Industrial reference visual revision

The circular hero cassette, eight retainers and 64-address toroidal LED rim are retained, including all eight original LED programs. The other drivers have machined chamfered mounting plates, fixed rubber surrounds, separate graphite diaphragm and satin dust-cap materials. The ten displays keep their managed source/text/waveform modes; the procedural branch is now domain-warped liquid metal. Six side cabinets are deep, outward-angled mechanical enclosures. Open rack layers, heavy articulated links, live telescopic screen supports, and localized wash/footlight spill replace the flat wall treatment. The shared camera defaults to a lower, slightly wider architectural composition.

A lazy Three Reflector uses the existing bridge renderer/context (no independent renderer): 1024² high and 512² medium. The floor shader uses projected scene reflections, softened sampling and tile joints; the reflector target is disposed with the scene and included in GPU accounting. The original media, performance and rim programs are unchanged. The room-readability revision below supersedes the original opaque low-tier fallback and records the focused browser validation.

## Floor and rear environment review fix — December 11, 2026

Review note `n_mxhkc7x1d4w` identified a nearly invisible floor and no readable environment behind the speakers/mechanisms. Both surfaces already existed, but the wall inherited the near-black Background palette value and the reflector multiplied the floor base down to almost black. Disabling reflection exposed a different, much brighter tile material.

The room now has recessed wall joints, pilasters, a baseboard and short side returns behind the open rack. Titanium supplies the wall paint and tile finish; Background tints the walls and Metal contributes to the floor. Bounded material fill and hemisphere light expose those surfaces without changing the rubber, diaphragm or dust-cap materials. Intensity zero still blacks out the room, and Negative Space attenuates its fill.

The floor retains a readable brushed tile base with dark joints at every quality tier and reflection setting. Reflection OFF, Low and unsupported half-float capture skip the offscreen pass and reduce its target to 1×1 while retaining the same surface shader; High/Medium retain their bounded targets. No new external assets, lights, analyzers, clocks, cameras or control IDs were added. Existing revision-1 saved settings receive the fix without resetting the user's palette or controls.

Focused reproduction: `node scripts/run-cinema2-loudmouth-room.mjs`. Optional `--baseline` captures a prior checkout for comparison. Evidence stays ignored in `artifacts/loudmouth-room/`. At the saved review settings, the foreground tile sample increased from 8.91 to 49.14/255 and the rear-wall recess from 34.67 to 99.80/255. Reflection OFF, Medium and Low retain floor samples within 1/255 of High. The production-renderer run configured with Metal passes default/no-input and saved-state captures, reflection OFF/MAX, maximum roughness, Negative Space, master zero, shared music/pause, serialized re-entry, three quality tiers and complete resource disposal, with no browser errors. These are focused regression checks, not venue performance certification or human visual acceptance.

The 480×270 production thumbnail is refreshed using the standard `cinema2-peak-drop-artwork-v1` fixture (32,708 bytes, +1,692 bytes). The previous thumbnail and the owner's screenshot remain preserved in ignored evidence. LOUDMOUTH retains its reference role pending owner review.

Final checks: seven focused tests, both changed TypeScript files, focused ESLint, production Vite build and development-export dry run pass. The build retains the existing large-chunk advisory. Full-project typechecking was not repeated because the previously recorded Mosaic errors are unrelated. Asset audit is under budget (675.96/700 MiB); it still reports the pre-existing `scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg` policy violation. Binary storage impact is +1,692 runtime bytes and zero test-fixture/source-asset bytes; additional authored code, tests and documentation are text only.

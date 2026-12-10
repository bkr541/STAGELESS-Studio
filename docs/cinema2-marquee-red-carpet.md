# MARQUEE | Red Carpet enhancement

Implementation against `STAGELESS-Studio-main (11).zip`. The existing MARQUEE preset ID, module type/version, model GLB, independent editable sign faces, native render graph, palette, effect IDs and previous pattern IDs remain intact. No production asset replacement is required.

## Controls and photography

- Design > Lighting Zones/Photography: Photography Intensity (default 1), Reduced Flash (default off). A zero photography gain extinguishes the camera cores, optical halos and local lights. Master Intensity also scales these channels.
- Full fixture gain has a linear HDR peak of 45 instead of 9. Brightness on screen is not a guaranteed 5x ratio after HDR tone mapping. Separate photographic curves, neutral-white bloom and a single depth-tested camera-facing additive batch provide large hot cores, soft halos, restrained streaks and glare from modeled camera positions. The batch is not a second renderer or a fullscreen overlay.
- Ten unshadowed, reusable, camera-proximity-ranked point lights illuminate the actual scene surfaces. Five are enabled at medium quality and two at low. No light is allocated on each event. Actual spill and occlusion differ from offline study shading; billboard occlusion is a depth approximation, not a full lens simulation.
- Existing shared musical cue events drive the preset-local flash bank. Fresh events schedule a deterministic selection and stagger of camera exposures, with short decays, per-camera cooldown, a global minimum burst interval and an active-camera budget. A waiting drop takes priority over ordinary events. No separate audio analysis or beat detector is used. Idle exposures are sparse; pause, seek, context changes and reduced-mode changes clear outstanding pulses.
- Reduced Flash reduces gain, local spill, projected optical glare, active fixture count and repetition. This is not a photosensitivity-safety guarantee; architectural light patterns remain independent. Photography Intensity = 0 disables the photographic subsystem.

## Choreography

All ten patterns are selectable through the existing Pattern controls. Opening Night / Arrival and Premiere Burst retain their original IDs. Sidelight, Crossfire and Threshold are added alongside Canopy Cascade, Triple-Face Relay, Tower Call & Response, Neon Crown Rise and Velvet Intermission. Sidelight weights the camera-facing bank; Crossfire assigns kicks and snares to opposing banks with bar-based alternation; Threshold weights the approaching cameras and canopy depth. A shared bar cue supplements the existing beat, kick, snare, transient, downbeat, phrase, section and drop routes. Continuous shared audio bands and build signals influence readiness and architectural gain. Auto Performance retains shared Mood Conductor pattern authority and temporary build/drop overrides without rewriting the saved Pattern. Each temporary override receives its own start beat.

## Camera

Master Controls > Camera Motion (default .9), Walking Speed (.85), Head Bob (.95). The camera follows a bounded speed-based spline incorporating the approved study poses. Eye-level movement, independent physical step cadence, side sway, roll and authored look-at points use the existing shared POV path integration. Kicks/snares/phrases contribute bounded target accents; drops contribute a forward impulse; Mood Conductor adjusts walking pace while Auto Performance is enabled. Travel is intentionally not beat-locked; BPM Sync continues to affect the lighting beat clock. The default path holds without a loaded source and freezes on pause. Zero Camera Motion holds the path and disables accents. Existing saved motion values are respected; reset this control to the new default if an old saved value (such as .18) makes the walk too slow.

The return leg deliberately retreats along the carpet while looking toward the theater, rather than teleporting or crossing the crowd/entrance geometry. All five approved compositions are path landmarks, not hard cuts tied one-to-one to musical patterns. The camera and pattern programs share musical cues and Sidelight reads the actual camera gaze. The route remains the shared camera authority so the depth, reflection and haze passes receive matching matrices. Two optional generic POV authoring fields (authored look-at and step length) preserve previous defaults for every other scene. Alternate static validation cameras retain their IDs.

## Validation

From the repository root, after applying the patch and installing the project dependencies:

```sh
npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2MarqueePreset.test.ts src/components/vyzualz/cinema2/__tests__/Cinema2MarqueeRuntimeModel.test.ts src/components/vyzualz/cinema2/__tests__/Cinema2MarqueeRedCarpet.test.ts
```

Manual browser acceptance: check all ten patterns at high/medium/low quality, with and without Auto Performance; verify all three sign faces, walking/turning/return, pause and resume, seek, resize, camera motion zero, photography zero, reduced flash, build and drop with a real track. Compare the full HDR output to the approved study PNGs. Verify GPU frame time and shader warmup on the intended production hardware.

During patch preparation, the actual preset compiler, keeper authoring validator, flash-bank logic, ten-pattern signatures and shared camera runtime were executed via an offline TypeScript transpile/load harness. Simulated route motion remained continuous for 59.4 seconds and reached Z approximately 9.82–18.79. The harness also checked pause, zero motion, gaze-side selection and reduced flash caps. The full Vitest/browser/GPU suite could not run because npm dependencies were unavailable and the package registry was unreachable. Runtime visual parity, shader compilation on the production GPU and performance are therefore pending local acceptance.

# ROBOTIC BIRTH (Cinema 2.0)

Two articulated silver robotic hands, one reaching down from the right and one reaching up from the left, cradle a small, pulsing core of warm light. The geometry is original and procedural (no shipped model or texture assets). A reference image set the mood: silver armour, amber joint lights and a dark studio.

**Status (2026-12-01): first pass.** The 3D element and a beat-locked idle performance exist. Pattern programs and Audio Intelligence choreography are not built yet; see [Next steps](#next-steps).

## Files

| Part | File |
|---|---|
| Domain: palette, camera, finger layout, the pure pose function | `src/components/vyzualz/cinema2/modules/roboticBirth/RoboticBirthDomain.ts` |
| Performance: shared beat clock, control reads | `src/components/vyzualz/cinema2/modules/roboticBirth/RoboticBirthPerformance.ts` |
| Scene: hands, core, backdrop | `src/components/vyzualz/cinema2/modules/roboticBirth/RoboticBirthScene.ts` |
| Native module (shared Three bridge) | `src/components/vyzualz/cinema2/modules/Cinema2RoboticBirthNativeModule.ts` |
| Preset manifest | `src/components/vyzualz/cinema2/presets/Cinema2RoboticBirthPreset.ts` |
| Tests | `src/components/vyzualz/cinema2/__tests__/Cinema2RoboticBirthPreset.test.ts` |

The preset is registered in `Cinema2FirstPartyPresetCatalog.ts` (role `reference`), and its module in `Cinema2ModuleRegistry.ts`.

## The 3D element

- **Each hand:**
  - A palm block with a domed dorsal plate, a knuckle bar and amber status lights.
  - Four three-joint fingers with dark joint caps, lit pivot pins, dorsal plates, amber sensors and lit fingertip rings.
  - An opposed thumb.
  - A ribbed forearm with an amber band and two pistons, ending in a drum shoulder covered in amber lights.
- **Pose:** each palm faces the core and its fingers reach past it and curl around it. The lower hand mirrors the upper one, so together they read as one turning gesture.
- **Core:** a hot HDR sphere inside a segmented shell of light dashes, a camera-facing halo with two sets of turning rays, and a warm point light that falls on the hands.
- **Backdrop:** a dark slate studio, slightly lifted behind the core.

## Performance

Everything runs on the shared beat clock: locked to the track tempo with BPM Sync, a slow idle performance with no track, and held still while paused.

- **Breath:** the hands close in on the core and ease back every 16 beats.
- **Ripple:** the fingers open and close one after another every 8 beats; the two hands are half a cycle apart.
- **Wrists:** a slow roll and bend.
- **Heartbeat:** the core throbs on every beat, stronger on each bar.
- **Lights:** the joint lights of the two hands breathe in opposite phase, and the shoulder drums turn slowly.

`roboticBirthPose()` is pure. It already takes musical inputs (energy, kick, build, drop), which are zero for now:

- A build moves the hands closer in.
- Energy tightens the fingers.
- A kick flares the core.
- A drop throws the hands open and flares the core hard.

## Controls

| Group | Controls |
|---|---|
| Master Controls | Auto Performance, BPM Sync, Master Intensity, Music Reactivity |
| Design → Hands | Reach, Finger Curl, Finger Motion, Wrist Motion, Animation Rate |
| Design → Core | Core Size, Core Pulse, Core Rays |
| Effects → Lighting | Core Light, Joint Lights, Reflection |
| Effects → Finish | Bloom, Cinematic Finish |
| Palette | Background, Metal, Joint Lights, Core |

Auto Performance has four authored mood drives:
- Reach follows the build.
- Finger Curl follows the tension.
- Core Light follows the peak.
- Intensity drops in silence.

The catalog's coverage step drives the remaining numeric controls.

## Next steps

1. **Music:** wire choreography rules (energy, kick, build, drop) to module properties and pass them to `roboticBirthPose()` in place of `ROBOTIC_BIRTH_SILENCE`.
2. **Patterns:** add pattern programs (for example Cradle, Grasp, Release, Ignite) with Pattern, Pattern Change and Trigger, following ARC ANGEL.
3. **Camera:** add authored camera routes.
4. **Look:** refine toward the reference.
   - Steeper hand angles, so the forearms come in from the top and bottom of the frame, not across it.
   - Rounder palms and fingertips.
   - A better-placed thumb.
   - Atmosphere and particles.

## Verification

- **Unit tests:** `Cinema2RoboticBirthPreset.test.ts` covers four things:
  - The preset compiles and passes the first-party authoring gate.
  - The beat-locked heartbeat and the finger ripple.
  - The musical hooks.
  - The scene builds, animates, keeps the fingertips outside the core, and disposes cleanly.
- **Catalog-wide tests:** Auto Performance coverage and its inventory pass with this preset in the catalog.
- **Render:** a review through the real runtime on the Mac GPU. The harness is `.development/robotic-birth/` (git-ignored; run it with `node .development/robotic-birth/run.mjs` against the dev server). The frames are in `artifacts/robotic-birth/`.

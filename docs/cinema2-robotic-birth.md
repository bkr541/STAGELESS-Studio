# ROBOTIC BIRTH (Cinema 2.0)

Two articulated chrome prosthetic hands cradle a small, pulsing core of warm light in haze. One hand descends from the top right and the other rises from the bottom left.

**Status (2026-12-01):** the 3D element and a beat-locked idle performance exist. Pattern programs and Audio Intelligence choreography are not built yet; see [Next steps](#next-steps).

## The hand model

The hands are the owner-supplied **"Etherium Hand Prosthetic"** by ekngo92. It is licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), and the source is <https://sketchfab.com/3d-models/etherium-hand-prosthetic-f6990a38c634427589d3ee2b459768b2>. The asset record `assets/cinema2/cinema2-robotic-birth-hand/asset.json` credits it, and the record appears in `public/cinema2/attributions.json`.

`scripts/cinema2-assets/prepare-robotic-birth-hand.mjs` builds `public/cinema2/models/robotic-birth-hand.glb` from the original `robohands.glb`. Run it with:

```
node scripts/cinema2-assets/prepare-robotic-birth-hand.mjs /path/to/robohands.glb
```

The original is not in the repository; it stays in the owner's Downloads folder. The script keeps every surface and material. It does four things:

1. **Mesh names:** gives each mesh a unique name. The source repeats `defaultMaterial`, which defeats the optimizer's round-trip check.
2. **Finger joints:** splits the finger and knuckle meshes into their rigid pieces and nests them under named joint nodes, `finger-<f>-joint-<j>`.
   - `f` is 0 for the thumb, then 1 (index) to 4 (little).
   - `j` runs from 0 (knuckle) to 3 (tip). The thumb has 3 joints and each finger 4, so 19 joints in all.
   - Each joint's origin is its pivot, so the runtime curls a finger by rotating its joints about local X.
3. **Geometry:** simplifies to 72% (235,682 triangles, under the 250,000 per-asset limit) and compresses losslessly with meshopt.
4. **Textures:** converts colour maps to WebP and caps all textures at 384 px. One file serves every quality tier.

| | Value |
|---|---|
| File | 7,129,932 bytes (6.80 MiB) |
| GPU | 24.3 MB (7.8 MB geometry, 16.5 MB textures); within the project's 32 MiB low-tier per-asset limit |
| Installer budget | Raised from 164 MiB to 171 MiB, owner-approved on 2026-12-01 (`assets/cinema2/budgets.json`). The shipped total is 170.77 MB. |

## Files

| Part | File |
|---|---|
| Domain: palette, camera, asset id, the pure pose function | `src/components/vyzualz/cinema2/modules/roboticBirth/RoboticBirthDomain.ts` |
| Performance: shared beat clock, control reads | `src/components/vyzualz/cinema2/modules/roboticBirth/RoboticBirthPerformance.ts` |
| Scene: hand placement and articulation, core, backdrop | `src/components/vyzualz/cinema2/modules/roboticBirth/RoboticBirthScene.ts` |
| Native module: leases the hand model and drives the shared Three bridge | `src/components/vyzualz/cinema2/modules/Cinema2RoboticBirthNativeModule.ts` |
| Preset manifest | `src/components/vyzualz/cinema2/presets/Cinema2RoboticBirthPreset.ts` |
| Tests | `src/components/vyzualz/cinema2/__tests__/Cinema2RoboticBirthPreset.test.ts` |

## The scene

- **Hands:** two clones of the leased model; the lower hand is a mirrored copy.
  - Each hand's orientation is measured from its own palm frame (fingers along +Z, palm facing -Y). The palm faces the core and tilts toward the camera.
  - The fingers get a cupping curl on top of the model's nearly straight rest pose.
  - The clones share the lease's geometry and textures. The scene owns only its glowing copies of the `Gold` material, so the gold cables carry the warm joint light. It never changes or disposes the asset's own materials.
- **Core:** a hot HDR sphere inside a segmented shell of light dashes, with a camera-facing halo of turning rays and a warm point light that falls on the chrome.
- **Lighting:**
  - A low cool fill.
  - A soft cool key with shadows.
  - A cool rim behind, for chrome edges.
  - A warm shaft from above that scatters in the haze.
- **Finish:** volumetric atmosphere (haze and light shafts), bloom and a cinematic finish.

## Performance

Everything runs on the shared beat clock. With BPM Sync on, it follows the track tempo. With no track, it keeps a slow idle performance. While paused, it holds still.

- **Breath:** the hands close in on the core and ease back every 16 beats.
- **Finger ripple:** the fingers open and close one after another every 8 beats, the two hands half a cycle apart.
- **Wrists:** a slow roll and bend.
- **Core:** it throbs on every beat, stronger on each bar.
- **Cables:** the gold cables on the two hands breathe in opposite phase.

`roboticBirthPose()` is pure, and it already takes musical inputs, which are zero for now:

- A build moves the hands in.
- Energy tightens the fingers.
- A kick flares the core.
- A drop opens the hands and flares the core hard.

## Controls

| Group | Controls |
|---|---|
| Master Controls | Auto Performance, BPM Sync, Master Intensity, Music Reactivity |
| Design → Hands | Reach, Finger Curl, Finger Motion, Wrist Motion, Animation Rate |
| Design → Core | Core Size, Core Pulse, Core Rays |
| Effects → Lighting | Core Light, Joint Lights (the gold cable glow), Reflection |
| Effects → Finish | Bloom, Cinematic Finish, Atmosphere |
| Palette | Background, Joint Lights, Core (the hands keep the model's own textured chrome) |

## Next steps

1. **Music:** wire choreography rules (energy, kick, build, drop) to module properties. Then pass them to `roboticBirthPose()` in place of `ROBOTIC_BIRTH_SILENCE`.
2. **Patterns:** add pattern programs with Pattern, Pattern Change and Trigger, following ARC ANGEL. For example: Cradle, Grasp, Release, Ignite.
3. **Camera:** add authored camera routes.
4. **Look:**
   - Consider a darker, smaller core so the chrome carries more of the frame.
   - Add particles or embers in the light shaft.

## Verification

- **Unit tests:** `Cinema2RoboticBirthPreset.test.ts` covers:
  - The preset compiles, passes the first-party authoring gate, and is in the catalog.
  - The shipped GLB has all 19 named joints, and its asset record carries the CC BY 4.0 credit.
  - The beat-locked heartbeat, the finger ripple, and the musical hooks.
  - The scene poses both hands from the joint layout, keeps the fingertips outside the core, and glows only its own gold copies. It disposes only what it created.
- **Assets:** `npm run assets:check` passes (49 assets, 170.77 MB). `npm run audit:assets -- --check` reports 0 policy violations.
- **Render:** two review passes through the real runtime on the Mac GPU. The harness is `.development/robotic-birth/` (git-ignored); run `node .development/robotic-birth/run.mjs` against the dev server. Frames are saved to `artifacts/robotic-birth/`.

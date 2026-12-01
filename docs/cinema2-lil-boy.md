# LIL BOY (Cinema 2.0)

LIL BOY is a chunky, faceted skull mech that grins from under a cap. It has a six-barrel spinner on one side and a twin cannon on the other, and three thrusters hold it in a hover over a lit pad.

The geometry is original and procedural: no model or texture assets are shipped. A reference image set the character and the clay-white, softly lit look.

**Status (2026-12-01): first pass.** The 3D element and a beat-locked idle performance exist. Pattern programs and Audio Intelligence choreography are not built yet; see [Next steps](#next-steps).

## Files

| Part | File |
|---|---|
| Domain: palette, camera, the pure pose function | `src/components/vyzualz/cinema2/modules/lilBoy/LilBoyDomain.ts` |
| Performance: shared beat clock, control reads | `src/components/vyzualz/cinema2/modules/lilBoy/LilBoyPerformance.ts` |
| Scene: mech, pad and backdrop | `src/components/vyzualz/cinema2/modules/lilBoy/LilBoyScene.ts` |
| Native module (shared Three bridge) | `src/components/vyzualz/cinema2/modules/Cinema2LilBoyNativeModule.ts` |
| Preset manifest | `src/components/vyzualz/cinema2/presets/Cinema2LilBoyPreset.ts` |
| Tests | `src/components/vyzualz/cinema2/__tests__/Cinema2LilBoyPreset.test.ts` |

The preset is registered in `Cinema2FirstPartyPresetCatalog.ts` (role `reference`), and its module in `Cinema2ModuleRegistry.ts`.

## The 3D element

Every surface is flat-shaded, so every chamfer shows.

- **Skull:** a chamfered slab with octagonal eye sockets, a notched nose and a forehead seam. The sockets are dark inside, with eyes that glow from deep within.
- **Grin:** a dark mouth band that follows the smile, with seven chunky teeth that drop open on the chomp.
- **Cap:** a chamfered crown with a band, a top ridge and a small grinning emblem.
- **Weapons:** a six-barrel spinner (screen left) and a twin octagonal cannon (screen right). Each cannon barrel sits on its own slide so it can recoil.
- **Collar and thrusters:** a collar with stepped light slots and a centre block, then three thrusters, each a ring, a nozzle and a two-layer flame.
- **Stage:** a hover pad with a lit ring, in front of a neutral grey hangar backdrop.

## Performance

Everything runs on the shared beat clock. With BPM Sync on it follows the track tempo. With no track it plays a slow idle performance, and while paused it holds still.

- **Hover:** an 8-beat bob, plus a 16-beat turn and tilt as it looks around.
- **Grin:** it snaps open every other beat.
- **Spinner:** it turns continuously, up to a sixth of a turn per beat.
- **Cannon:** the upper barrel recoils on each bar and the lower barrel two beats later.
- **Flames:** they swell on a 2-beat cycle and flicker on wall-clock time.
- **Lights:** the eyes and the pad ring pulse on every beat.

`lilBoyPose()` is pure. It already takes musical inputs (energy, kick, snare, drop), which are zero for now:

- A kick fires both cannon barrels.
- A snare makes the grin chomp.
- Energy lengthens the flames and lifts the mech.
- A drop lights the flames and eyes hard.

## Controls

| Group | Controls |
|---|---|
| Master Controls | Auto Performance, BPM Sync, Master Intensity, Music Reactivity |
| Design → Mech | Hover, Look Around, Animation Rate |
| Design → Weapons | Spinner Speed, Cannon Recoil |
| Design → Thrusters | Flame Length |
| Effects → Lighting | Eye Glow, Panel Lights, Pad Light, Reflection |
| Effects → Finish | Bloom, Cinematic Finish |
| Palette | Background, Body, Trim, Lights, Thruster Flame |

Auto Performance has four authored mood drives:

- Spinner Speed follows momentum.
- Flame Length follows energy.
- Eye Glow follows peaks.
- Intensity drops in silence.

The catalog's coverage step drives the remaining numeric controls.

## Next steps

1. **Music:** wire choreography rules (energy, kick, snare, drop) to module properties, and pass them to `lilBoyPose()` in place of `LIL_BOY_SILENCE`.
2. **Patterns:** add pattern programs, with Pattern, Pattern Change and Trigger as in ARC ANGEL. Examples: Patrol, Barrage, Taunt, Lift-off.
3. **Camera:** add authored camera routes.
4. **Look:** refine toward the reference.
   - Add the hangar architecture: the ceiling halo ring and the wall light strips.
   - Give the flames a jagged shape.
   - Add a raised cap visor and a more detailed emblem.
   - Add muzzle flashes and spent-shell particles for the weapons.

## Verification

- **Unit tests:** `Cinema2LilBoyPreset.test.ts` covers:
  - The preset compiles and passes the first-party authoring gate.
  - The beat-locked timing of the barrels, grin and spinner.
  - The musical hooks.
  - The scene builds, animates and disposes cleanly.
- **Catalog-wide tests:** Auto Performance coverage and its inventory leave nothing uncovered for this preset.
- **Render:** a review through the real runtime on the Mac GPU. The harness is in `.development/lil-boy/` (git-ignored); run `node .development/lil-boy/run.mjs` against the dev server. Frames are saved to `artifacts/lil-boy/`.

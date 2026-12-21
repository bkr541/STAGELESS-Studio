# CANOPY | VAULT

CANOPY retains its system/keeper identity (`drmvyz.cinema2.canopy`), native module version and preset revision. VAULT replaces the mechanical IRIS architecture with the approved fixed architectural lighting composition.

## Geometry and rendering

Y up, floor Y=0, chamber centered at Z=-3. The roof is a separate inward-facing faceted elliptical dome, from Y=8.7 to 16.5, radius 11.6 at its eaves. Visible meridional ribs and circumferential seams establish its depth. No flat ceiling or solid canopy panel remains. Sixteen independent open curved ladder frameworks descend from radius 9.35 and Y=9.15 to the authored aperture radius and inner collar height (default Y=5). Each has two rails with twelve segments, five crossbars and attached cyan/violet diffusers. A permanent upper collar and suspension ties connect to the roof. Twenty-four wall sectors each contain two climbing segmented ribs with independent inset LED channels, recessed cladding and the existing lower media surface. The floor has tile seams, directional spill and an analytical wall-rib reflection approximation.

The existing native WebGL2 render provider uses indexed, instanced cubes and an indexed dome mesh with inward normals. It retains the depth-bearing HDR render graph, existing bloom, cinematic finish, quality policy and shared camera runtime. The authored camera matches the approved composition: position (.45,1.4,7.8), target (0,5.9,-3.4), vertical FOV 77 degrees, with bounded drift, build dolly and drop reveal. Camera Motion defaults to .35; zero remains a hard lock. No second rendering host or external assets are required.

## Performance and compatibility

All geometry transforms are independent of music. Only manual edits to Aperture Size and Vault Depth rebuild overhead geometry. Saved IDs `panel-inclination`, `motion-amount`, `motion-speed`, and `height-range` retain their values but now control authored depth, chase amount, chase speed and chase contrast respectively. Existing saved palette overrides are preserved. Reset Palette to the new authored cyan/violet values if desired. The preset revision is unchanged to avoid rejecting existing serialized parameter state.

The six stable pattern IDs now describe lighting fronts: `waterfall` = Convergence, `crosswave` = Radial Wave, `crown` = Opposing Force, `splitWings` = Quadrant, `checkerLift` = Compression, `downpour` = Shockwave. Light travels from the lower wall through the upper wall and canopy toward the inner collar. Build progress biases the front inward, while a shared drop envelope pushes it outward. Sub/bass and overall energy raise light, mids/highs add channel intensity, vocals restrain secondary activity, kicks emphasize overhead, snares emphasize walls, and shared downbeat/phrase/section events add accents. Pattern transitions crossfade using the existing orchestration. Pauses, seeks, track changes, BPM Sync and Trigger semantics retain shared ownership. Master zero turns off all LEDs and spill; chase amount/contrast zero makes light spatially uniform; Accent Strength zero prevents added impact accents.

The four existing Design parent groups, Source/Pool and Output remain intact. Mood Conductor drives, Visual Director, Audio Intelligence, pattern-control resolver and musical cue dispatcher are reused; no shared subsystem is changed. The floor reflection and local light sampling approximate the standalone reference without an additional full-scene mirror pass or dynamic shadows.

## Validation

VAULT has new geometry and fixed-transform regression assertions, updated audio/inspector/renderer tests and browser acceptance expectations. Full production browser integration, performance and final visual acceptance must be run in the complete application environment; prior mechanical IRIS acceptance results do not establish VAULT acceptance.

### Blank-render regression (2026-12-08)

Uploading the independent roof's index buffer while the chamber VAO remained
bound replaced the chamber's index binding. Its cube draw then referenced vertex
35 in a 24-vertex buffer, causing `GL_INVALID_OPERATION` and module isolation.
Index uploads now bind the default VAO first, preserving existing batch bindings.
A stateful GL regression checks every draw's indices against its own vertex buffer;
it reproduced the failure before the fix. All 26 focused rendering/geometry tests
and focused ESLint passed after the fix. Actual production Chrome captures
confirmed visible idle, playing and Performance-mode output with zero GL errors
and no failed modules/effects. Evidence is ignored under
`artifacts/cinema2-canopy-render-fix/`. This verifies rendering recovery, not the
broader VAULT visual-acceptance gate above. No runtime assets were changed.

## Full-height wall media, drone flight and brighter lighting — 2026-12-10

Revision 4, from review note n_mxh23dshhgk. No human visual acceptance is claimed.

- **Wall media:** the recessed media surface (`CANOPY_KIND.screen`) now runs the full height of the cladding, from y 0.45 to 8.55 (`VAULT_MEDIA_MIN_Y/MAX_Y` in `Cinema2CanopyLayout.ts`), instead of stopping at y 4.5. The shader's panorama mapping and Media Fit aspect use the same constants, so a panorama now spans the whole wall.
- **Camera:** a new Camera View control (Design > Camera) (Drone Flight by default, or Fixed View for the original composition) selects the rig. Drone Flight is a 96-second looping spline through 15 authored waypoints: along the floor and walls, a rising spiral, up through the aperture, among the vault ribs above the panels, back down through the aperture and home. The camera is clamped to a chamber-sized safety box. Camera Motion still scales the handheld drift and banking on top of the flight; it no longer implies the camera is otherwise static.
- **Lighting:** diffuser emission in the shader is about 1.6× stronger (2.7 → 4.4, cap 1.5 → 1.8), Master Intensity defaults to 0.9 (was 0.78), Bloom Amount to 0.45 (was 0.2, range now 0–0.9) with threshold 0.8, spread 0.55 and clampMax 16, and wall media is added at 0.8 (was 0.65). These were tuned against the Mainframe preset by eye, not matched numerically.
- **Validated:** Canopy unit tests (preset, geometry, audio, native rendering; 72 tests) and type-check. One real-renderer pass with a test image on the wall showed the image reaching the dome base, the drone path from several heights including above the rails and looking up through the aperture, and no console errors. Not checked: Low quality, the exact path timing against a real track, whether any waypoint clips a rail at non-default Aperture Size or Vault Depth values.

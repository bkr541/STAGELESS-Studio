# INTERFACE | Cinema native preset

System preset ID: `drmvyz.cinema2.interface`. Registered as a selectable first-party reference pending in-app visual acceptance, like other new native presets. No database migration is required for system scope. No new renderer or audio detector is introduced.

## Visual specification

A frontal silver robotic bust projects from a black layered industrial backplane. The source face remains the supplied mesh, with its original UVs and base-color texture; the runtime applies a metallic surface treatment. Six flexible black conduits with luminous traveling filaments connect to moving temple, ear and lower-head collars. A segmented docking annulus, recessed plates, fasteners, rails, vents, wall light banks and optical/forehead emitters establish depth. The camera never travels behind the wall. Local connector point lights illuminate neighboring surfaces rather than relying on bloom alone.

The supplied asset contains no animation, skin or facial morph targets. The runtime makes a private geometry copy, applies rigid head yaw/pitch/roll blended into the neck, and locally deforms the jaw and brows. The jaw swings about an ear-level hinge below the lip line (rest-space y≈.215), so the lips part; the optical sensors are anchored on the measured eye sockets (rest-space x≈±.15, y≈.465). Head and eye motion has a beat-driven layer and a free-running idle layer (`InterfacePerformance.ambient`, scaled by Animation Rate and held still by Lock-off), so the robot keeps moving between beats and while paused. Separate moving optical sensors sit at the existing eye sockets. This is procedural robotic articulation, not a facial tracking or skeletal animation system. The original asset remains byte-identical and is not duplicated in source or documentation folders.

## Design controls and authority

| Parent group | Role |
|---|---|
| Master Controls | Shared quality, Auto Performance, BPM Sync, intensity, user-owned reactivity, motion safety. |
| Design | Pattern, Pattern Change, Trigger; frontal camera presets, speed and amount; head, eyes, expression, animation rate; tube flow and ring motion. |
| Effects | Wall, optic, tube and selective lighting, user-owned flash ceiling, reflection, HDR bloom, atmosphere, finish. |
| Palette | Background, wall metal, conduit energy, secondary energy, optics, robot tint. |

Manual parameters are the authored baseline. Audio facts are delivered via native choreography targets; the shared Visual Director supplies build/impact. Auto Performance uses shared Mood Conductor drives and shared trigger resolution; it does not rewrite authored values. Flash ceiling and music reactivity remain user-owned. No-source idle is low motion; pause holds the scene phase; a discontinuity resets temporal state. The shared camera controls own camera movement and safety.

## Choreography vocabulary

- Standby: slow optical drift and breathing banks.
- Optical Scan: deliberate lateral gaze with sequential illumination.
- Signal Relay: traveling conduit pulses and staggered wall response.
- Synchronization: paired banks and rhythmic mechanical articulation.
- Core Charging: increasing ring activity and conduit buildup.
- Interrogation: asymmetric bank emphasis and head tilt.
- Overload: full optical and conduit activation with drop accents.
- Hibernation: low light, subdued movement.

The shared beat clock supplies phase. Sub/bass power the conduits; mids/vocals shape expression and movement restraint; high/air accent optics; kick/snare/downbeat/beat trigger accents; bar and section move wall banks; phrase adds head accent; build and drop move the camera and charge/impact envelope. Shared automatic mood selection and pattern transitions are separate from those continuous/event responses.

## Asset / release notes

Robot Head — 3D Model | Game Ready | PBR Texture, stevestudent, CC BY 4.0: https://sketchfab.com/3d-models/robot-head-3d-model-game-ready-pbr-texture-653ae0c5afe64033908619025179fd00. Attribution is emitted through the standard asset manifest and shipped attribution list. Original SHA-256: `fa22c06dbc7f6980753a803d1f1cf62331d19be7390cd2fc9a8bc67cc38e7c9b`. The supplied GLB adds 2,664,800 bytes (20,000 triangles, one embedded texture). The aggregate Cinema installer asset cap increases from 160 to 164 MiB to accommodate the asset without degrading or deleting existing visuals. The total generated asset inventory is 162.47 MiB.

Run `npm run assets:check`, `npm run audit:assets -- --check`, `npm run typecheck`, and `npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2InterfacePreset.test.ts src/components/vyzualz/cinema2/__tests__/Cinema2AutoCoverage.test.ts`. In a real WebGL2 session, confirm socket alignment and deformation, all eight patterns, tube attachment during turns, all camera routes and aspect ratios, silence, pause/seek, manual takeover, cast/recording, and GPU performance before promoting the preset to keeper. No screenshot or live performance acceptance is claimed by this patch.

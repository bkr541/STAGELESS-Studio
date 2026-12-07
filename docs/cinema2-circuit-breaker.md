# Circuit Breaker

`drmvyz.cinema2.circuit-breaker` · public Cinema system preset · catalog role `reference` (keeper promotion follows the owner's visual acceptance)

## Visual specification

A near-black circuit board seen straight on, with its hardware standing off the surface. A central processor with a 4 x 7 dot grid and pale pin combs, four smaller chips, wire bundles, ring pads, loops and edge ports. Unlit metal catches light only near the chips. A signal fills a path from one end, holds, then drains from the same end, in saturated red with a soft spill.

The reference is an 8-second portrait recording with one chip and mostly outward and inward runs. The deliberate differences: a 16:9 board, satellite chips, and signals that start and end at different places per pattern.

- Relief: wire channels, pins, chip packages, dies, end pads, etched blocks and vias are raised geometry with sloped sides, lit from the upper left with soft drop shadows (`modules/circuitBreaker/CircuitBreakerRelief.ts`). The board and everything on it share one surface material, so the chips blend into the board and are told apart by height. Signals are drawn on the tops; their spill lands on the board. The surface is the Background Color plus a fixed lift, so channels and shadows stay visible on a black background. Light and shadow are fixed in the shader (no shadow maps), so every quality tier shows the same depth.
- Geometry: procedural, world space on a shallow XY board, no model or texture assets. `modules/circuitBreaker/CircuitBreakerBoard.ts` is the single source for geometry and routing.
- Framing: about x ±8, y ±4.5 at 16:9; the camera holds the width down to 4:3. Edge-port buses run off frame.
- Idle: chips glow dimly and one weak signal runs every 4 beats. Paused: lit wires hold; Pattern and signal-shape edits show on resume.
- Camera: fixed hero view with a slow shared drift (Camera Movement, default 0.2; 0 locks it), a build push-in, a drop pull-back and optional Zoom on Kick (default off).

## Patterns

| Pattern | Starts | Ends |
| --- | --- | --- |
| Corner Surge (default) | Opposite edge ports | Satellite chips, then the processor |
| Chip Relay | One chip | The next chip around the board |
| Cross Traffic | One side or the top/bottom | The opposite side |
| Satellite Burst | One chip at a time (the processor is one of five) | Everything wired to it |
| Perimeter Loop | Outer chips and corners | Clockwise neighbours; never the processor |
| Core Return | Edge ports and chips | The processor |
| Short Circuit | Seeded random buses | Seeded random ends |
| Full Breaker | Every bus, from its own end | The far ends |

## Audio and timing

| Source | Response |
| --- | --- |
| Kick (beat when the track has no kicks) | Plays the pattern's next step |
| Snare | A few short, dimmer runs elsewhere |
| Downbeat | Chip flare |
| Bar | Lights a different group of chip micro traces |
| Phrase, section | Reverses the step order |
| Drop | Full-board release, scaled by Drop Intensity; camera pull-back |
| Build | Off-beat runs; camera push-in |
| Energy | Signal brightness |
| Bass | Spill width |
| Mid, high, transient | Die fill, dot grid, micro traces |
| Vocal presence | Fewer paths |

BPM Sync on: fill, hold and drain are measured in the track's beats. Off: a steady 120 BPM. Both use the shared beat clock; events come from the shared trigger identities. There is no preset-local analysis.

## Controls and authority

| Control | Default | Mood drive (Auto Performance) | While Auto Performance is on |
| --- | --- | --- | --- |
| Master Intensity | 1 | scales all drives | locked |
| BPM Sync | on | | editable |
| Camera Movement / Zoom on Kick | 0.2 / off | | locked |
| Pattern | Corner Surge | build: Core Return; drop: Full Breaker; otherwise by mood | locked |
| Pattern Change / Trigger | off / Every 4 Bars | shared Mood Conductor policy | locked |
| Board Visibility | 0.4 | | locked |
| Signal Speed | 0.5 | peak +0.2, calm -0.15 | locked |
| Signal Length | 0.5 | calm +0.2 | locked |
| Route Density | 0.65 | activity +0.25, calm -0.2 | locked |
| Drop Intensity | 1 | | locked |
| Glow | 0.55 | peak +0.2, calm -0.15 | locked |
| Flicker | 0.1 | tense +0.12 | locked |
| Signal, Chip, Metal, Background colors | red, deep red, pale pink, black | | editable |

Precedence: the manual Pattern is the base; the Trigger may advance it while Pattern Change is on; Auto Performance may substitute a pattern for a build, drop or mood; saved values are never written.

## Acceptance status

Checked: `__tests__/Cinema2CircuitBreakerPreset.test.ts`, and headless Chrome renders of all eight patterns at 1600 x 900 with a synthetic 120 BPM track.

Not yet run: production-canvas tests for each control, live Auto Performance and Inspector lock checks, motion and drop review with a real track, idle, resize/aspect, context-loss and re-entry checks, quality tiers and GPU timing, production build, catalog thumbnail, and the owner's visual acceptance.

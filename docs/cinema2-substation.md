# SUBSTATION

`drmvyz.cinema2.substation` · public Cinema 2.0 system preset · catalog role `reference` (selectable review entry; keeper promotion follows the owner's visual acceptance)

## Scene

A single monumental transformer chamber, composed around a dominant central housing, paired secondary housings and seven large ceramic insulators. Five logical sectors preserve the original routing controls, while a common mechanical foundation and side transfer pipes connect the hardware. The suspended segmented ring and two concentric floor circuits are physical geometry and graph-connected lighting paths. Electrical discharges connect actual terminal caps using a bounded pool of depth-tested instanced geometry.

All geometry remains procedural, using the shared Cinema 2.0 renderer. Static geometry is merged by material and LED diffusers remain one instanced mesh. The original artwork should be recaptured after browser visual acceptance.

## Network and routing

`SubstationNetwork.ts` is the single source for both geometry and light. It is a preset-owned graph and does not use or extend the shared three-scene segment evaluator's fixed six patterns or eight routes (`Cinema2ThreeSegmentLighting`), so CONDUIT and every other preset are untouched.

- **Junctions** (`substation-junction-*`): trunk nodes, tower intakes, the rear channel, cross-depth nodes, tower terminals and busbar nodes. Three entries: the two trunk ends and the rear wall feed.
- **Edges**: `floor` routes, `bus` rails, `riser`s, and one `tower` edge per sector running intake → up the front face → over the top → terminal, so tower rows sit in height order along it.
- **Segments**: floor windows, busbar windows, tower rows, corner strips, junction bars, base banks, coil collars, transfer pipes and neutral wall strips. Each records its edge, distance along it, sector, tier, lateral position and a stable hash.

Light moves as **waves**. A wave starts at a junction and travels through an allowed edge set by physical graph distance, at a speed in units per beat. A hand-off from one tower to another always passes through the floor channel or busbar that joins them, so there are no disconnected jumps. Route Density adds neighbouring branches along a path (seeded); Pulse Width sets the front's length.

## Programs

| Program | Behavior |
| --- | --- |
| Sector Relay | Kick hands energy from the leading tower to its physical neighbour through the floor channel; the receiving tower's rows climb when it arrives. Snare repeats the hand-off overhead. Each bar moves leadership along the bank. |
| Load Balance | Alternating tower subsets (1-3-5 / 2-4) take turns each bar; a horizontal bar slides across each active row, offset per row; idle towers stay dim. Kick feeds the active subset's intakes. |
| Grid Sweep | A broad sweep across the room in X order each bar, reversing on each phrase; kick sends a pulse from the leading entry. |
| Frequency Routing | Bass drives floor routes and low rows, mid drives mid rows of towers 2 and 4, high drives upper rows of towers 1, 3, 5, the corner strips and the busbar, transients drive junctions and vents. Without band data the beat phase stands in. |
| Blackout Recovery | Sectors fade to dim service light; on a phrase or section change (or a bar once all are dim) a restoration wave from an entry restores each tower as it reaches that tower's intake. Never a blank frame. |
| Power Surge | One to three feeds from different entries converge on separate tower intakes and fill them, then redistribute over the busbar 1.25 beats later, leaving afterglow. |

## Musical authority

Frame order is unchanged: Audio Intelligence → Visual Director → Mood Conductor → choreography → camera → native module → render graph. No audio analysis, clock or detector is added.

- **Discrete events** use the shared trigger-identity resolver (`resolveCinema2AfterhoursTriggerEventIdentity`) for kick, snare, beat, downbeat, bar, phrase and drop, plus the director's canonical section transition. A bounded per-event history means a repeated or re-latched identity never fires twice.
- **Continuous signals** (overall energy, bass/mid/high bands, vocal presence, transient energy, director build) arrive through manifest choreography rules.
- **Kick fallback**: kick drives primary routes when the analysis has reported kicks in the last eight beats; otherwise the beat does. Kicks are never fabricated.
- **Pattern authority**: shared `Cinema2PatternControlResolver` and the shared pattern controller (one advance per fresh trigger event, `reselect` on manual edits, reset on source/seek). Choosing a Pattern or enabling Pattern Change turns Auto Performance off (`userEditSetParameters`); Pattern Change and Trigger are tagged for the Mood Conductor (`patternControls`) and their saved values are never overwritten.
- **Auto Performance**: Power Surge for 16 beats after a drop, Grid Sweep through a build (> 0.55), Blackout Recovery in a low-energy breakdown within 16 beats after that, Load Balance in vocal or quiet passages, otherwise the shared rotation. Mood drives move Distribution Density, Sector Activity, Pulse Width, Route Density and Flicker around their authored values.
- **Passages**: quiet or vocal passages limit participation to two towers; build progress adds towers, fills rows upward and charges the junctions; downbeats charge junctions and swell the haze.
- **Drop signature** (scaled by Drop Intensity; 0 adds nothing): two or three feeds from different entries charge toward separate towers (0–1 beat), those towers hand energy over the busbar (1.5 beats), then a broad release from the lead tower's terminal floods the grid with a long tail (3 beats on), with a delayed floor pool and haze afterglow from manifest rules. The lead tower rotates per drop.
- **Transport**: the shared beat clock drives everything (track beats with BPM Sync; a steady 120 BPM without). Paused holds; no source rests in a deterministic pose; a source change, seek or jump resets waves, pending hand-offs, event history and the seeded order.
- **Master Intensity 0**: steady service lighting with no audio-driven light and no flicker. Utility strips, junctions and channels keep the room legible at every setting, and a large share of segments stays dark even at full drop.

## Controls

Standard four parents only. Master Controls: Auto Performance (on), Master Intensity (1), BPM Sync (on), Camera Movement (0.5), Zoom on Kick (on). Design: Pattern, Pattern Change (off), Trigger (every 4 bars, shown only with Pattern Change). Effects: Route Density (0.55), Pulse Width (0.45), Drop Intensity (1), Flicker (0.15), Sector Activity (0.65), Distribution Density (0.55). Palette: Energy Color (#65DDF6, stored as sRGB components; utility strips stay neutral).

## Camera and rendering

- **Camera**: a low centered hero view (16:9 composition; narrower Stages widen vertically) with restrained shared tempo weave, drift and a two-degree kick punch. A build pushes in along the view axis and a drop pulls back and widens, both through shared camera choreography scaled by Camera Movement, inside an authored safety box.
- **Render graph**: scene → reflective floor → volumetric haze → HDR bloom → cinematic finish, in float targets with 8-bit fallback.
- **Lighting**: a neutral shadowed key, a wall wash, a hemisphere fill and one Energy-colored spill per tower driven by that tower's own rows. The spills are off on low quality.

## Verification and acceptance

Run `npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2SubstationPreset.test.ts` and `npm run typecheck`. Capture the actual native renderer at rest, during a build and during a drop, on high and low quality and in a square Stage. Verify the seven terminals, unobstructed ring emitters, centered framing, visible floor reflection and depth-tested arcs. The prior version's screenshot and acceptance evidence do not establish visual acceptance for this reconstruction. Recapture the preset catalog artwork after approval.

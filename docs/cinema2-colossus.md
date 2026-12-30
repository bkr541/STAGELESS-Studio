# COLOSSUS | Sold-out stadium

Redesigned 2026-12-25. The hero hangs over the centre stage of a colossal stadium full of people. Everything around the hero is built in code: no downloaded model, texture or other asset. Human review in the running app is pending.

## Ownership

| File | Owns |
|---|---|
| `modules/colossus/ColossusGeometry.ts` | Patterns, palette, camera views, bowl layout, the pure show pose and floodlight aim |
| `modules/colossus/ColossusPerformance.ts` | Beat phase, pattern authority, running time and when confetti last fired |
| `modules/colossus/ColossusCrowd.ts` | Seat layout and the GPU crowd (silhouettes and phone lights) |
| `modules/colossus/ColossusStadium.ts` | Stands, roof, masts and beams, ribbon boards, screens, pitch, stage, confetti, sky |
| `modules/colossus/ColossusScene.ts` | The hero (shipped logo or private model) and the stadium |
| `presets/Cinema2ColossusPreset.ts` | Parameters, camera rig variants, choreography and render graph |

## World

Y up, hero at the origin, pitch at -5.25, long axis on X. The bowl is a rounded rectangle around the pitch with a 16-row lower tier, a 20-row upper tier, a ribbed roof and a floodlight mast at each corner. About 20,800 people fill the stands, placed once and animated in shaders; 28 stair aisles stay clear. The floor has no people on it.

## Camera views

One shared camera with five `rigVariants`, chosen by the Camera View control, as other multi-view scenes do. Auto Performance may choose a view by mood without writing the saved one.

| View | What it shows |
|---|---|
| From the Pitch | Low on the walkway, looking up at the hero and the far stand |
| In the Crowd | Standing at floor level near the stage, looking up at the hero with the stands behind |
| Upper Deck | From the end stand, straight down the length of the stadium |
| Floodlight Tower | High over one corner, looking down across the bowl |
| Straight Overhead | Above the pitch; the hero is hung larger and tipped up to the lens |

Each view swings a few degrees around its subject. Camera Motion off, or a locked Motion Safety, holds it exactly. The hero turns to face whichever view is live.

## Patterns

| Pattern | The house |
|---|---|
| Sea of Lights | Nearly everyone holds a swaying light |
| Stadium Wave | An arms-up wave chases round the bowl |
| Card Stunt | Sections become colour cards that trade places on each beat |
| Ripple | A ring of light spreads from the stage through the crowd |
| Bounce | Everyone jumps, beams travel fast |
| Finale | Everything, with the house lights flashing |

A drop flashes the house, opens the beams and fires confetti from the stage and roof. Auto Performance uses Ripple for builds and Finale for drops. Vocal presence restrains crowd movement; Motion Safety locked off stills the crowd, beams, flash and confetti.

## Controls

- **Crowd:** Crowd Lights, Crowd Motion, Motion Rate.
- **Stadium:** Floodlights, Beam Sweep, LED Boards, Confetti.
- **Energy:** Drop Release.
- **Effects:** Bloom, Atmosphere, Reflection Strength (hero), Shadow Strength (hero key light), Light Spill (stage), Cinematic Finish.
- **Colours:** Background (night), Structural (concrete and steel), Primary and Secondary Energy (boards, beams, stage, card stunt), Accent (lamps and flashes).

The hero controls and private model workflow are unchanged.

## Quality

Low draws 45% of the crowd, one beam per mast and less confetti; Medium draws 72% of the crowd. Frame rate has not been measured.

## Verification

`npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2ColossusPreset.test.ts` covers pattern separation, the five views through the shared camera runtime, drop and Auto Performance authority, hero framing, size and clearance, crowd size, confetti and private models. Rendered stills of the views were checked in the quality-review harness at 1379x811, High. Not checked: motion with a real track, Low and Medium, portrait and square framing, imported models on screen.

# Cinema 2.0: METROPOLIS

METROPOLIS is a night city that builds itself floor by floor around a slowly orbiting low camera, with giant screens for the user's
media and condensed neon type running up its towers. One city, **Ascension**, is built so far; four more are planned once its look is
approved.

- Preset: `drmvyz.cinema2.metropolis` ([Cinema2MetropolisPreset.ts](../src/components/vyzualz/cinema2/presets/Cinema2MetropolisPreset.ts))
- Module: `metropolis-native` ([Cinema2MetropolisNativeModule.ts](../src/components/vyzualz/cinema2/modules/Cinema2MetropolisNativeModule.ts))
- Code: [modules/metropolis/](../src/components/vyzualz/cinema2/modules/metropolis/)

## Scene

Seven towers carry four screens and three signs, after the owner's reference poster; two flanking towers and a far city of 21 more
surround them. Everything is built in code: instanced boxes for the structure and LED strips, with facade windows, panel seams and
louvres drawn in the shader. It loads no models or textures. The signs use the bundled Anton face (SIL Open Font License).

The city is lit by its own neon: LED strips, a spill light in front of each screen and sign, a red glow on the structure and a faint
cool fill. The render chain is ambient occlusion, wet-street reflections, HDR bloom, cinematic finish and anti-aliasing.

## Your media and text

- **Screens** show images, video or SVG from the Source tab. One source fills all four screens; a media pool puts its first four items
  on different screens and moves them round on each drop. An empty screen shows a sound-wave emblem. **Media Tint** sets how far the
  picture takes on the neon colour (0 shows it as it is).
- **Headline**, **Street Sign** and **Spire Sign** are typed in the Source tab, up to 18 characters. Empty, they read the city's name,
  METROPOLIS and AFTER DARK.

## Construction and orbit

With **Construction** on *Build and Rebuild*, the city rises from the bare ground when music starts, over 8, 16 or 32 bars. It stands
finished for as long again, comes down over two bars and rebuilds. A drop finishes it at once. A pause holds it; with no music it stands
complete. *Always Built* skips construction.

The city turns slowly in front of the camera (**Orbit**, up to 30° either side, one pass per build and hold), and every screen faces
the main camera.

## Camera views

**Poster** (default), **Street**, **Corner**, **Skyline** and **Vertigo**. All sit low and look up except Skyline.

## Patterns

| Pattern | What it does |
| --- | --- |
| Skyline | Towers breathe slowly, each on its own offset. |
| Ascend | Packets of light climb every tower. |
| Relay | The two halves of the city trade every beat. |
| Sweep | One plane of light crosses the whole skyline up and down. |
| Grid | Floor ledges fire in bands; vertical strips answer the kick. |
| Spire Fall | Light cascades down from the crowns. |
| Overload | Thirds of the city strobe. |

Kicks light the street level, snares alternate sides, hats sparkle the crowns, downbeats fire the ledges, bass lifts the windows and
voices bring the screens forward.

**Spotlight:** on a finished city one screen or sign is lit at a time, with its tower, a new one each bar. On a drop it moves every beat
for eight bars, the text glitches, and with Auto Performance on the pattern switches to Overload. *Always Built* spotlights on drops
only.

## Colour schemes

Ember (the reference red-orange), Cobalt, Violet, Acid, Mono White and Custom.

## Checking it

`npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2MetropolisPreset.test.ts` covers the manifest, the layout, camera
clearance through the orbit, construction and choreography. [cinema2-metropolis.html](../src/test/browser/cinema2-metropolis.html) runs
the preset on the production runtime with a scripted music source.

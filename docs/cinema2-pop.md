# Cinema 2.0 — POP!

Preset `drmvyz.cinema2.pop`, category Typography. Up to five typed words appear as layered 3D comic-book sound effects.
All art is generated in code from original shapes; the only external inputs are two licensed fonts (`assets/fonts/pop/`).

## Typing words

Source tab → Input. **Word Count** (the + and remove buttons) opens one to five fields. A phrase typed into one field counts
as several words; the first five words overall are shown, each up to 14 characters. Text is capitalised, accents are reduced
to plain letters, and control characters and combining marks are dropped. Other unsupported characters draw as `?`.
A typed change brings the edited word on screen and holds it for two seconds.

## Looks

**Look** picks one look for every word, or **Mix** (default): a new look for each pop, shifted again at each phrase, section
and drop.

| From the supplied references | Added |
|---|---|
| Big Laugh, Krack, Lime Shout, Bang, Bong | Hero Dots, Speech Bubble, Poof Cloud, Voltage, Neon Night, Paint Splat, Retro Rays, Heartbeat, Kaboom |

Each look is data in `modules/pop/PopDomain.ts`: backdrop, burst layers, letter colors, outline or extruded sides, lean,
slant, arch and flying accent. Two of the six reference screenshots showed the same design from two angles, so there are five
reference looks and nine added ones: fourteen in all. The angled reference is the **Three-Quarter** camera view.

## Patterns

| Pattern | Staging |
|---|---|
| Solo Pop | One large word; the previous one drops away behind it |
| Left and Right | Words alternate sides; the last one stays smaller |
| Stack Up | Words accumulate diagonally, then start again |
| Comic Wall | All words on the page; each takes a turn jumping forward |
| Zoom Rush | Words fly in from depth and leave past the camera |
| Carousel | Words ride a ring; the front one is being said |

Pattern, Pattern Change and Trigger follow the shared Cinema contract, including the Auto Performance policy.
**Pop Timing** (Kick, 1, 2 or 4 beats, Bar) sets when the next word takes its turn. Kick timing falls back to the beat grid
when no kick has been heard for four beats.

## Audio and choreography

| Signal | Response |
|---|---|
| Kick | Sticker punch, accent flash |
| Snare | Letter hop and twist |
| Bass | Burst layers breathe |
| Vocal | Letter bounce |
| Energy, high | Layer rocking speed, accent reach and twinkle |
| Build | Layers separate, the page shakes |
| Drop | Next word pops, layers and accents fly apart |
| Phrase, section, drop | Mix moves on to another look |

The arrangement score (`PopMusicalAuthoring.ts`) addresses the five words, the accents and the layers, and chooses patterns by
section role. Auto Performance adds Mood Conductor drives for burst size, accents, bounce, depth, motion, fringe and bloom.

## Playback

- Nothing playing: the words take turns every 2.6 s with no audio response, so typed text can be checked.
- Pause holds the frame. Seek and track change reset.
- BPM Sync off counts beats at a fixed 120 BPM.

## Palette

**Color Mode** defaults to Look Colors. My Palette reveals five colors (Background, Lettering, Burst, Burst Core, Outline)
that recolor every look; accents take the Burst Core color.

## Checks

- `__tests__/Cinema2PopPreset.test.ts`
- `node scripts/run-cinema2-pop-browser.mjs` with `npx vite --port 5189` running. It writes all looks and patterns to `artifacts/pop/`.

Not yet run: real tracks or live input, the Source tab typed into by hand, Electron fullscreen, cast and recording, low-tier
hardware, narrow aspect ratios, a production build and the installer asset check.

**Camera View** lives in Design > Camera (Front On, Three-Quarter, Low Angle, Swing, Push In). Camera Movement and Zoom on Kick stay in Master Controls.

# STAGELESS Link (Rekordbox)

Mirrors a running Rekordbox session into STAGELESS. Phase 2: the reader and the live Link window. macOS only.

## How it gets the data
It does not record the screen or listen to audio. A small native program, `rbax` (`native/rekordbox/link/rbax.swift`), reads the text Rekordbox shows in its own window through the macOS Accessibility API, about 4 times a second, and prints one JSON line per change. It changes nothing in Rekordbox and needs no patching. Tested on Rekordbox 7.2.17, Performance mode, "2Deck Horizontal" layout (2026-12-01): a full read of the window takes about 90 ms.

STAGELESS (the desktop app) needs **Accessibility** permission in System Settings → Privacy & Security. The first start asks macOS to show the prompt; the Link window says when it is missing.

## What is read, and what is not
| Read | Not available from Rekordbox's window |
|---|---|
| Title, artist, elapsed and remaining time (0.1 s), track BPM, current BPM, key, pitch %, pitch range, Beat Sync | Play/pause (inferred: the deck is playing while its elapsed time moves), master deck, bar counter, phrases |

Phrases and beat grids come from the imported Rekordbox library (Settings → STAGELESS Link → DJ Software), not from the live reader. Each loaded deck is linked to its library track by the name Rekordbox shows (`linkLibraryMatch.ts`), which gives its id and original BPM; names shared by several different tracks are not linked. Identical copies count as one track ([Identical tracks in Track Manager](rekordbox-import.md)) and the deck links to the copy with the most cues, which may not be the copy loaded in Rekordbox.

- **Main window:** the reader reads Rekordbox's largest window; a tooltip or menu is a separate window (found in the 2026-12-02 live session, where hovering a control blanked both decks).
- **Playing tempo:** often absent from the window; it is then the track BPM moved by the pitch (within about 0.1 BPM).
- **Empty decks:** Rekordbox's messages in the title place ("Not Loaded.", "Initializing STEMS Engine.", "Reading Tracks....") are not tracks.
- **Display off or lock screen:** on 2026-12-08 the reader crashed with the screen locked: its walk through the window's elements recursed until it ran out of stack (probably elements listing one they are inside). The walk now never re-enters an element it is inside, and is capped at 80 levels and 20,000 elements. A reader that dies while Link is on is restarted (after 1, 2, 5, then every 15 seconds).
- **Staying awake:** while STAGELESS is open (any view, Link on or off) it keeps the display on and stops idle sleep (`powerSaveBlocker` in `electron/main.cjs`), on battery too. Locking by hand and closing the lid still work.

## What the Link window shows
**Focused and compact decks.** The deck you are monitoring is focused and takes about 70% of the deck space; the other stays visible in a compact state. Deck 1 is always above Deck 2. Click the compact deck to focus it; the choice is remembered (`stageless.link.focusedDeck`). There is no automatic focus: Rekordbox does not show which deck is master or on air.

- **Focused deck:** title, artist, play state (inferred), current and track BPM, elapsed and remaining, the bar/beat counter, the track lanes, hot cue cards (A to D, plus any higher slot in use), and key, pitch, pitch range, Beat/BPM Sync, Key Sync, Slip, headphone cue, channel fader, trim, EQ high/mid/low and kill switches. **Track metadata** (collapsed) holds what the library knows: album, genre, library key, cue, loop and lyric counts, USB and file.
- **Compact deck:** title, artist, play state, elapsed, current BPM, a whole-track waveform and one line of remaining time, key, pitch, sync, headphone cue, fader and bar/beat.
- **Footer:** master volume, crossfader, headphone mix and level, layout, mode and the number of library matches.

Mixer numbers are the ones Rekordbox reports for each control. A value not read shows as a dash; nothing is sampled. Not read: which deck is master, level meters (never captured), shifted key under Key Sync, bar counter, phrases.

For each matched deck the window also shows what the library holds, across the whole track (`LinkDeckLanes.tsx`, read-only): time, bar grid, sections, waveform, hot cues (Rekordbox's colors), memory cues, loops and lyrics. The bar/beat counter is worked out from the library's beat grid and the live time (`linkDeckAnalysis.ts`). Lyrics come from the active lyric document of the uploaded track that matches it, when there is one. A deck with no single library match shows the live values only. With Integration and **Show Rekordbox decks** both on, the React view has a **Rekordbox Decks** tab beside Performance Pads with a condensed view of the same decks.

## Where it lives
- `rbax.swift` → build with `npm run build:rekordbox-link` (needs the Xcode command line tools). The binary is git-ignored (`native/rekordbox/link/bin/`) and unpacked from the asar in the built app (`asarUnpack`).
- `rekordboxLinkParser.cjs`: picks the two decks' values out of a snapshot by each element's help text and place. `rekordboxLinkReader.cjs`: runs `rbax`, keeps the latest values, infers play/pause. `rekordboxLinkBridge.cjs`: IPC (`drmvyz:rekordbox-link:*`) and the preload `rekordboxLink` object.
- Renderer: `src/features/stagelessLink/rekordboxLinkStore.ts` (starts the reader only while Settings → STAGELESS Link → Integration is on) and the Link window `src/components/vyzualz/react/stagelessLink/`.
- Tests: `native/rekordbox/rekordboxLink.test.cjs` (a real Rekordbox window captured on 2026-12-01 is the fixture).

## Test log (opt-in)
Start the app with `./launch-link-test.command` (or `STAGELESS_LINK_LOG=1 ./launch.command`) and recording begins with the app, for as long as it runs; no window needs to be open and nothing has to be switched on. Each reading is written, timestamped, to `<userData>/stageless-link-logs/link-<time>.jsonl` (the exact path is written to the main log, `rekordbox:link`). Lines are `session` (a header), `status`, `start` and `state` (each deck's values and the reader's read time). `./launch-link-test.command raw` (`STAGELESS_LINK_LOG=raw`) also writes each snapshot's raw elements (several MB a minute). With the variable set, Settings → STAGELESS Link → Integration shows **Record test log** (on) to pause and resume it, and the Link window shows "Recording a test log" while it is on. Without the variable nothing is recorded and the switch is not shown. Needs an app restart.

## Comprehensive discovery
`./launch_logging.command` also runs `rbax-discover`, which records everything Rekordbox exposes to Accessibility: see `docs/stageless-link-discovery.md`.

## Not done / untested
Other layouts (4-deck), minimised or full-screen windows, other Rekordbox versions, latency against the audio, forward-counting elapsed time between readings, master-deck inference, code signing of `rbax` for a hardened-runtime build, a live run inside the packaged app.

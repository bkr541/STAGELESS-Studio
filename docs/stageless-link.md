# STAGELESS Link (Rekordbox)

Mirrors a running Rekordbox session into STAGELESS. Phase 2: the reader and the live Link window. macOS only.

## How it gets the data
It does not record the screen or listen to audio. A small native program, `rbax` (`native/rekordbox/link/rbax.swift`), reads the text Rekordbox shows in its own window through the macOS Accessibility API, about 4 times a second, and prints one JSON line per change. It changes nothing in Rekordbox and needs no patching. Tested on Rekordbox 7.2.17, Performance mode, "2Deck Horizontal" layout (2026-12-01): a full read of the window takes about 90 ms.

STAGELESS (the desktop app) needs **Accessibility** permission in System Settings → Privacy & Security. The first start asks macOS to show the prompt; the Link window says when it is missing.

## What is read, and what is not
| Read | Not available from Rekordbox's window |
|---|---|
| Title, artist, elapsed and remaining time (0.1 s), track BPM, current BPM, key, pitch %, pitch range, Beat Sync | Play/pause (inferred: the deck is playing while its elapsed time moves), master deck, bar counter, phrases |

Phrases and beat grids come from the imported Rekordbox library (Settings → STAGELESS Link → DJ Software), not from the live reader.

## Where it lives
- `rbax.swift` → build with `npm run build:rekordbox-link` (needs the Xcode command line tools). The binary is git-ignored (`native/rekordbox/link/bin/`) and unpacked from the asar in the built app (`asarUnpack`).
- `rekordboxLinkParser.cjs`: picks the two decks' values out of a snapshot by each element's help text and place. `rekordboxLinkReader.cjs`: runs `rbax`, keeps the latest values, infers play/pause. `rekordboxLinkBridge.cjs`: IPC (`drmvyz:rekordbox-link:*`) and the preload `rekordboxLink` object.
- Renderer: `src/features/stagelessLink/rekordboxLinkStore.ts` (starts the reader only while Settings → STAGELESS Link → Integration is on) and the Link window `src/components/vyzualz/react/stagelessLink/`.
- Tests: `native/rekordbox/rekordboxLink.test.cjs` (a real Rekordbox window captured on 2026-12-01 is the fixture).

## Not done / untested
Other layouts (4-deck), minimised or full-screen windows, other Rekordbox versions, latency against the audio, forward-counting elapsed time between readings, master-deck inference, code signing of `rbax` for a hardened-runtime build, a live run inside the packaged app.

# Data coverage, 2026-12-04

## 1. What STAGELESS reads

| Group | Values |
|---|---|
| Window | layout, mode |
| Track | loaded, title, artist, key, track BPM, playing BPM |
| Position | elapsed and remaining time, to 0.1 s |
| Tempo and sync | pitch percent, pitch range, Beat or BPM sync, key sync, slip |
| Cues | hot cue letters and times, headphone cue |
| Channel, per deck | fader, trim, high, mid and low EQ, kill switches |
| Master section | volume, crossfader, headphone mix and level |
| Worked out by STAGELESS | playing or paused (from the time moving), pitch or playing BPM when not shown, library match and library BPM |

### Where the values go

`rbax` → `rekordboxLinkParser.cjs` → `rekordboxLinkReader.cjs` → `rekordboxLinkBridge.cjs` (IPC) → `rekordboxLinkStore.ts` and `linkLibraryMatch.ts` → `StagelessLinkWindow.tsx` and `RekordboxDecksPanel.tsx`.

No other part of the app uses the store. The library track id is only shown as "Matched" or "Unresolved"; it does not load a beat grid, cues or phrases into anything.

### Reading speed

| Measure | Value |
|---|---|
| Time between published readings | median 253 ms, 95% within 287 ms |
| Time to read the window | median 46 ms, 95% within 68 ms, longest 336 ms |

### Use during this session

- Moved: channel faders, mid EQ, low EQ.
- Never moved: crossfader, master volume (80), headphone mix and level, trim, high EQ, kill switches.
- Overlap over about 297 s:

| State | Both decks | One deck | Neither |
|---|---|---|---|
| Playing | 184 s | 91 s | 22 s |
| Playing with the channel fader up | 135 s | 140 s | 22 s |

- Artist was blank on several tracks. Where the screenshots were checked, Rekordbox showed no artist for them either.
- Titles arrive in full even when Rekordbox visibly truncates them.

## 2. Provided by Rekordbox but ignored or missed by STAGELESS

| Information | What was observed | Why it matters |
|---|---|---|
| Playing BPM box | Reported sometimes as static text and sometimes as a text area. The live reader's role list (`native/rekordbox/link/rbax.swift`, line 14) has no text area. | STAGELESS calculates the value instead. It matched in 31 of 35 samples and was off by up to 0.1 in 4. |
| Current key and key shift | Deck 2 reported `1A` and `+2` after key sync on GOODIES | STAGELESS kept showing the original `11A`, not the key being played. |
| Loop size | `1`, `2`, `4`, `8` per deck | Not read. |
| Playlist summary line | "83 Tracks, 4 hours 0 minutes, 2.8 GB", also 170 and 107 tracks | Visible for a few seconds after choosing a playlist. Gives a count, not a name. |
| Status messages | "BPM Sync on. Turn Sync off -> on to Beat Sync again." | Not read. |
| Browser column headings | For example #, Key, Preview, File Name, BPM, with positions | Headings only, no rows. |
| Related Tracks tabs | Which tab is selected | Not the tracks listed. |
| Collection heading | The text `Collection` at the start | Seen only before the USB was opened. |
| Quit prompt, menus, tooltips | "Now playing. Quit rekordbox?" | Little value. |

## 3. Visible on screen but not provided

| Area | Not provided |
|---|---|
| Browser | track rows, file names, selected track, selected playlist, playlist and device names, deck number beside a row, search text, related tracks |
| Decks | which deck is master (the `MASTER` button reports no state), play and cue state, stem mute state, Master Tempo and Quantize state |
| Audio and timing | waveforms, beat position, bar counter, phrases, level meters, active loop region, hot cue colours |

All captured data was searched for on-screen names such as `DreamOn`, `NonBass`, `REVERIE`, `AEROSMITH`, `.wav` and `.mp3`. None appeared. No table, outline, list or row element was found in any of 36 scans, and grid hit tests over the browser returned only generic groups, apart from menu items while a menu was open.

## 4. Discovery capture totals

| Measure | Value |
|---|---|
| Complete scans | 36 of 36 |
| Distinct elements, roles, attributes | 1,039 / 16 / 66 |
| Parameterized attributes advertised | 10 |
| Average and longest scan | 767 ms / 1,384 ms |
| Hit-test points | 7,630, of which 45 from the pointer |
| Notification registrations | 74 succeeded, 0 failed |
| Notifications received | 1,120 |

Notifications are mostly elements being created or destroyed and windows moving. Only **one value-changed notification** was recorded, so deck values cannot be followed by notification and have to be polled.

Roles seen: application, window, menu bar, menu bar item, menu, menu item, group, button, radio button, pop-up button, slider, scroll bar, static text, text area, image.

# STAGELESS Link: findings, data and design

Everything known so far about reading a live Rekordbox session into STAGELESS Studio, as of 2026-12-02. For anyone building the next phases.

Companion documents: `docs/stageless-link.md` (short operating notes), `docs/rekordbox-import.md` (library import).

**How to read the claims**
- **Tested**: observed on the one test machine, in a live session or a recording of one.
- **Code**: read from this repository; not necessarily exercised.
- **Inferred / idea**: reasoning or a proposal. Not verified.

**Test environment:** macOS 26.6.2, Rekordbox 7.2.17 (build 7.2.17.0303), Performance mode, "2Deck Horizontal" layout, window 1728 × 993, Rekordbox's own help text in English. Nothing else has been tested.

**Commit state:** the baseline recording was made at commit `538925da`. The fixes that followed (section 2.4) and the expanded Link window were uncommitted when this was written, and have **not** been run against a live Rekordbox.

---

## 1. Summary

- STAGELESS Link reads the text and control values Rekordbox shows in its own window, through the macOS Accessibility API, about 4 times a second. It does not record the screen, capture audio, patch Rekordbox, or use the network.
- It reads both decks (track, time, tempo, key, switches, mixer channel, hot cues) and the shared mixer section.
- It cannot read which deck is master, and several other things (section 3).
- Rekordbox's live window gives a track **name**, not an ID. Beat grids, cues and phrases come from the imported library and must be joined by name.
- Nothing in STAGELESS yet **uses** the live values beyond showing them. Visuals and the audio engine are not driven by them.

---

## 2. Testing history

### 2.1 Network and file approaches (2026-11-29): not viable

| Approach | Result |
|---|---|
| Rekordbox's open ports (TCP 30001, 50000, 55000, 55002; UDP 50000–50004, 50111, 42039, 60011) | **No data captured.** UDP ports refused a second listener; TCP ports accepted and sent nothing. Pioneer's FAQ says Pro DJ Link is off in Performance mode. |
| `master.db` | Encrypted. Holds play history. Not read. |
| Open-file list | Shows loaded file paths, but also every track in visible playlists; cannot tell which is playing. |
| AppleScript accessibility reading | Worked, but 50–55 s per read. Unusable. |
| Memory readers (rkbx_link, TimecodeLink) | Would give more, but need a re-signed Rekordbox and paid keys for new versions; rkbx_link is GPL and experimental on Mac. Rejected. |
| Putzbox Link | Windows only, Rekordbox 7.1.x only. |
| Reading the time off screenshots | Rejected: the window can move. |

### 2.2 Native accessibility reader (2026-12-01): viable

A compiled Swift reader walked the window (about 370 elements) in a median 90 ms (max 0.57 s). Elapsed and remaining time were readable **while a deck plays**, to 0.1 s, matching screenshots. This overturned the 11-29 conclusion; the earlier method was simply too slow. Kept reading while another app covered most of Rekordbox.

### 2.3 First end-to-end session in the app (2026-12-02, ~5 minutes of DJing)

Recorded with `launch_logging.command`: 722 raw readings, 230 screenshots. Local evidence: `artifacts/link-test/2026-12-02_17-14-07/` (git-ignored; contains full-screen captures).

| Measure | Result |
|---|---|
| Track titles vs screenshots | 316 of 316 matched |
| Elapsed / remaining vs screenshots | 293 of 316 within 0.1 s, 305 within 0.35 s, worst 0.9 s (screenshot names are only accurate to 1 s) |
| Read time | median 47 ms, p95 55 ms, one 2.2 s read while Rekordbox was starting |
| Update interval | median ~254 ms while values change; about 1 s when nothing changes |

Defects found:

| # | Defect | Size |
|---|---|---|
| 1 | The reader read the first window Rekordbox listed. A tooltip is its own window, so hovering a control blanked both decks. | 31 dropouts, 44 s (about 19% of the time Rekordbox was up), longest 7.4 s |
| 2 | Playing tempo often absent from the window. | missing in about 70% of deck readings |
| 3 | "Not Loaded.", "Initializing STEMS Engine.", "Reading Tracks...." read as loaded tracks. | 95 readings |
| 4 | Playing deck marked paused. | 37 readings |
| 5 | Beat Sync blank (Rekordbox swaps it for a "BPM Sync" button). | about 4% |
| 6 | Key under Key Sync: the screen showed `11A +1`; the reader reported the track's original `4A`. | observed once |
| 7 | On quit: reader reported "error: reader stopped" before "off"; the app then logged ~1,100 `write EIO` errors in a burst, which rotated `main.log` mid-collection. | at quit |

Missing artists on some tracks were correct: Rekordbox showed none.

### 2.4 Fixes after that session (checked by replaying the recording, not live)

| Defect | Fix | Replay result |
|---|---|---|
| 1 | Read Rekordbox's **largest** window; keep the last values for up to 10 s if a non-main window is read anyway | loaded→empty dropouts 31 → 0 (shows the hold; **the new window choice itself needs a live test**) |
| 2 | Playing tempo = track BPM × (1 + pitch%) when not shown | missing 3 of 1,338; within 0.1 BPM of screen in 310 of 313 |
| 3 | Rekordbox messages are empty decks; a loaded deck must have a track length | 95 → 0 |
| 4 | (no direct change) | 37 → 8 |
| 5 | Read the BPM Sync button too | read |
| 6, 7 | **Not fixed** | |

Also added: mixer, switches, hot cues and master section in the parser and window; a name match from a live deck to the library.

---

## 3. What is and is not readable

### 3.1 Per deck: read

| Value | Source in Rekordbox's window | Notes |
|---|---|---|
| Title | deck header text | Name only, no ID |
| Artist | text under title | Blank when the track has none |
| Elapsed, remaining | header counters | 0.1 s |
| Track BPM | header | |
| Playing BPM | jog display, or calculated | Often absent; calculated value within ~0.1 BPM (pitch is shown to 0.1%) |
| Key | header | **Original** key, not the Key-Sync-shifted one |
| Pitch % | speed display | Calculated from BPMs when the display shows BPM instead |
| Pitch range | `±6`, `±10`, `±16`, `WIDE` | |
| Beat Sync / BPM Sync | button | Which one is shown, and on/off |
| Key Sync, Slip | buttons | |
| Headphone cue | channel CUE button | |
| Channel fader | slider | observed 0–100 |
| Trim | slider | observed only 0.0 |
| EQ high / mid / low | knobs | observed −50 to +30; raw numbers, **not dB** |
| EQ kill switches | buttons | observed only off |
| Hot cues | pad list | slot letter and `mm:ss` (whole seconds) |
| Play / pause | **inferred** | Time moving = playing; held ≥ 600 ms = paused |

### 3.2 Shared: read

Master volume (observed 80), crossfader (observed 0), headphone mix (0) and level (50), layout name, mode (`PERFORMANCE`/`EXPORT`). Rekordbox's clock is also in the captured data but is not parsed.

Mixer values other than faders and EQ never moved in testing, so their ranges are unknown.

### 3.3 Seen in the data but deliberately not used

Crossfader assign buttons, pad mode, panel show/hide buttons, auto/manual loop mode, INT/ABS/REL mode, DRUM SWAP controls, vinyl-brake page.

### 3.4 Not readable, not captured, or unknown

| Item | Status |
|---|---|
| **Master deck** | The MASTER button exposes no state, even when lit. **Tested.** |
| Phrases, bar counter, beat position | Not in the window. Must come from the library (section 4). |
| Track ID | Not in the window. |
| Key shift (`+1`) | Not found among the captured elements. |
| Loop in/out, loop size, beat-jump size | Visible on screen; not found among the captured text. |
| Level meters (PPM / VU) | **Never captured.** The reader only collects text, buttons, pop-ups, checkboxes and sliders. Whether Rekordbox exposes meters is unknown. |
| Waveform, audio | Not available this way. |
| FX, sampler, stems state | Not examined. |
| 4-deck and vertical layouts | Untested; parser splits the window left/right. The window warns. |
| Minimised or full-screen Rekordbox | Untested. |
| Other Rekordbox versions (5, 6, other 7.x) | Untested. |
| Rekordbox in another language, or with tooltips/help disabled | Untested. **Risk:** the parser identifies elements by their English help text. |
| Latency against audio | Never measured. |
| Windows | No reader. macOS only. |

---

## 4. Rekordbox data stored in STAGELESS

### 4.1 Where it comes from

**Settings → STAGELESS Link → DJ Software** imports a Rekordbox-prepared **USB** (`exportLibrary.db`, then `export.pdb`, then analysis files). The USB is never written. The library therefore reflects the **last export and sync**, not the live Rekordbox collection.

Known account content from the import reported on 2026-12-02 (not queried from the database since):

| USB | Tracks | Playlists | Cues | Waveforms | Warnings |
|---|---|---|---|---|---|
| REVERIE | 360 | 3 | 145 | 360 | 1 (`ANLZ0000.EXT: PSSI bank 233 is unknown`) |

Measured on a 360-track USB: ~12 KB row data and ~22 KB compressed waveform per track; 2.6 s local parse.

### 4.2 Supabase schema (migration `0072_rekordbox_library.sql`)

All tables have `user_id → profiles(id) on delete cascade` and owner-only row-level security.

**`rekordbox_sources`** (one per USB; unique `(user_id, source_key)`)
`id`, `source_key`, `root_name`, `device_name`, `parser_mode` (`device-library` | `export-pdb` | `analysis-only`), `db_version`, `db_created_date`, `master_db_id`, `export_modified_at`, `track_count`, `playlist_count`, `last_synced_at`, `created_at`, `updated_at`

**`rekordbox_tracks`** (one per track across USBs; unique `(user_id, identity_key)`)

| Group | Columns |
|---|---|
| Identity | `id`, `identity_key`, `master_db_id`, `master_content_id`, `fingerprint`, `import_format` |
| Descriptive | `title`, `artist`, `remixer`, `original_artist`, `album`, `genre`, `label`, `comment`, `rating`, `color`, `release_year`, `date_added`, `isrc` |
| Musical | `bpm` numeric(7,2), `musical_key`, `duration_sec` |
| File | `file_name`, `file_size`, `file_type`, `bitrate`, `bit_depth`, `sample_rate` |
| Analysis | `cues` jsonb, `beat_grid` jsonb, `phrases` jsonb, `pssi_integrity` jsonb, `waveform_preview` text, `waveform_path` text |

**`rekordbox_track_sources`**: `id`, `source_id`, `track_id`, `content_id`, `device_path`, `analysis_path`; unique `(source_id, track_id)`
**`rekordbox_playlists`**: `id`, `source_id`, `source_playlist_id`, `parent_source_playlist_id`, `name`, `sort_order`, `attribute`, `is_folder`; unique `(source_id, source_playlist_id)`
**`rekordbox_playlist_tracks`**: `playlist_id`, `track_id`, `position`; primary key `(playlist_id, position)`
**`rekordbox_imports`**: `id`, `source_id` (set null on delete), `status`, `stage`, `counts`, `warnings`, `error`, `started_at`, `finished_at`
**Storage bucket `rekordbox-analysis`** (private): `<user id>/waveforms/<sha1(identity_key)>.gz`

**Identity key**, strongest first: `m:<masterDbId>:<masterContentId>` (stable across exports and USBs), `c:<sourceKey>:<contentId>`, `p:<sourceKey>:<device path>`.

### 4.3 JSON shapes (code)

- `beat_grid`: `{ timesMs: number[], downbeats: number[] /* beat indexes */, tempo: [beatIndex, bpm][] }`. `expandBeatGrid()` turns it into beat markers.
- `cues[]`: `{ kind: 'hot_cue' | 'memory_cue' | 'loop', slot?, name?, startSec, endSec?, color? }`
- `phrases[]`: `RekordboxPhrase` (`features/rekordboxImport/sourceTypes.ts`): mood, kind (e.g. `verse_2`, `chorus`), source and normalised labels, bank, `startBeat`/`endBeat` (one-based; end exclusive) and times derived from the beat grid. `phrasesToSections()` makes STAGELESS track sections.
- `waveform_preview`: base64 400-byte overview. The bucket file is gzip of Rekordbox's PWV3 detail waveform (150 values per second, height in the low 5 bits).

### 4.4 Uploaded audio tracks are a different thing

`audio_tracks` (uploaded files) has `bpm`, `musical_key`, `artist`, `genre`, and `is_rekordbox`. `is_rekordbox` is **a flag only**: "a matching library entry was found at upload time".

Migration `0022` also defines `audio_tracks.external_source / external_track_id / external_metadata` and a `track_cues` table, but **no current app code writes them** (code search, 2026-12-02). Do not expect Rekordbox beat grids or cues on an uploaded track's row. They live in `rekordbox_tracks`.

### 4.5 Who reads the library today (code)

| Consumer | Use |
|---|---|
| Track Manager (Lyric Manager) | `fetchRekordboxLibraryTracks`, `fetchRekordboxTrackDetail`; links uploads by file name, then title + artist (`matchRekordboxTracks`) |
| USB playback | `readTrackFile(identityKey)` (desktop, USB mounted) |
| Settings | lists imported libraries; deletes one library at a time |
| STAGELESS Link | `linkLibraryMatch.ts`: live name → `libraryTrackId`, `libraryBpm` (stored, not displayed; beat grid and phrases not loaded) |
| Track load from USB | separate local index (cues, BPM, key, grid seeds), not Supabase |

All in `src/features/trackManager/rekordboxLibraryTracks.ts` and `src/features/rekordboxLibrary/`.

---

## 5. Architecture and design

### 5.1 Data flow

```
Rekordbox window
   │  macOS Accessibility API (read only)
rbax (Swift child process)            native/rekordbox/link/rbax.swift
   │  stdout: one JSON object per line
rekordboxLinkReader.cjs (Electron main)   ← rekordboxLinkParser.cjs
   │  state: status, decks[], master, layout, mode, readMs
rekordboxLinkBridge.cjs  ── IPC ──  preload  window.drmvyzNative.rekordboxLink
   │
rekordboxLinkStore.ts (renderer, zustand)  ← linkLibraryMatch.ts ← Supabase library
   │
StagelessLinkWindow (viewer only)      …future: visuals, audio-reactive engine
```

### 5.2 Components

| Piece | Responsibility |
|---|---|
| `rbax` | `check`, and `stream [--prompt]`. Reads the largest window about every 250 ms; emits on change or once a second. Collects `AXStaticText`, `AXButton`, `AXRadioButton`, `AXSlider`, `AXPopUpButton`, `AXCheckBox` (value, title, first 70 characters of help, position, size). Waits for permission. Exits when stdin closes. |
| Parser | Pure function. Identifies elements by help-text name (no stable IDs exist), and the title, times and hot cues by shape and position. Splits decks at the window's horizontal centre. |
| Reader | Runs `rbax`, infers play/pause, holds values over non-main windows, reports status: `off`, `starting`, `unsupported`, `missing-reader`, `permission-missing`, `not-running`, `connected`, `error`. |
| Bridge | IPC `drmvyz:rekordbox-link:{start,stop,get-state,state,set-test-log,get-test-log}`; trusted-sender checked; optional test log. |
| `useRekordboxLinkRuntime` | Mounted at the app root (`VyzualzView`): runs the reader on every page, window open or not, whenever Integration is on. |
| Gate | Settings → STAGELESS Link → Integration, **off by default**, stored per device (`localStorage`). Also hides the dock key and Audio Source option. Rekordbox version choice is stored there too and is not yet used by the reader. |
| Link window | External window from the dock key (bottom right). Needs the frame-name rule in `electron/main.cjs`, so main-process changes require a full restart. |
| Audio Source "STAGELESS Link" option | UI only; does **not** change the audio engine's source. |

### 5.3 State shape

Per deck: `deck, loaded, playing, title, artist, elapsed, remaining, trackBpm, currentBpm, key, pitchPercent, pitchRange, beatSync, syncMode, keySync, slip, headphoneCue, hotCues[], mixer{fader, trim, eqHigh, eqMid, eqLow, killHigh, killMid, killLow}, libraryTrackId, libraryBpm`. Shared: `master{volume, crossfader, headphoneMix, headphoneLevel}, layout, mode, layoutSupported, readMs, updatedAt`. Unread values are `null` or empty, never defaulted.

### 5.4 Permissions, build and packaging

- Needs **Accessibility** permission. In development the prompt names **Terminal**; a packaged app should be named instead (**not observed**). If denied, macOS does not ask again.
- Build: `npm run build:rekordbox-link` (Xcode command line tools). Binary is git-ignored; `asarUnpack` includes it.
- **Untested:** packaged build, code signing and notarisation of `rbax` under hardened runtime, which app macOS attributes the permission to once packaged.
- **Inferred (general macOS behaviour, not tested here):** an App Store sandboxed build could not read another app this way.

### 5.5 Testing and logging

- `./launch_logging.command`: raw test log from launch, a screenshot every second, run notes, collected in `artifacts/link-test/<time>/`.
- `STAGELESS_LINK_LOG=1|raw` alone writes the log to `<userData>/stageless-link-logs/`.
- Tests: `native/rekordbox/rekordboxLink.test.cjs` (fixture from a real window), `src/features/stagelessLink/*.test.*`, window test.
- Recorded raw logs can be replayed through the parser and reader, so most changes can be checked without DJing.

---

## 6. What a full implementation still needs

Proposals, in suggested order. None is built.

1. **Live re-test** of the fixes, with the Link window visible and controls hovered. Cover pause, hot-cue jumps, loops, track swaps, quitting Rekordbox, changing layout.
2. **Reliable track identity.** Measure how many of the 360 names match, and how many collide. Consider adding duration (elapsed + remaining vs `duration_sec`), BPM and key as tie-breakers. Warn when a deck has no match, and offer a re-sync.
3. **Beat, bar and phrase position.** With the matched track's grid: position = elapsed time → beat index → bar (downbeats) → phrase (`startBeat`/`endBeat`). This is the main route to what Rekordbox does not show.
4. **A smooth clock.** Readings arrive about 4 per second at 0.1 s resolution. Count forward between them using playing BPM and pitch; snap on jumps and loops; stop on pause.
5. **Latency calibration** against the actual audio, with a user offset control.
6. **Which deck drives the show.** Master is unreadable. An estimate from playing state, channel faders and crossfader is possible (idea, untested); always allow a manual override.
7. **Effective key** under Key Sync. Find where Rekordbox shows the shift, or mark the key as unshifted.
8. **Connect to the engine.** Decide how a live Link deck feeds sections, beat events and energy into visuals (the Audio Source option is a placeholder). Audio itself is not available; STAGELESS would need a line input, or rely on library analysis alone.
9. **Level meters.** Run a one-off dump of every element role with Rekordbox open to learn whether meters are exposed.
10. **Robustness.** Handle tooltips-off and non-English Rekordbox; version detection against the Settings choice; 4-deck layouts; a clear message when parsing finds nothing.
11. **Loss behaviour.** Define what visuals do if Rekordbox quits, permission is revoked or readings stall mid-show.
12. **Quit errors** (defect 7) and the log rotation it causes.
13. **Packaging.** Sign and notarise `rbax`; verify the permission prompt in a built app.
14. **Privacy.** Live readings include track names; test logs and screenshots must stay opt-in and out of shipped builds.
15. **Fragility to Rekordbox updates.** The method depends on the window's structure. Keep a captured fixture per supported version and test against it.

# Evidence and method, 2026-12-04

## Screen recording

`recording/session-screen-recording.mp4` (about 10 MB, 5:20, no audio) covers the DJ session up to Rekordbox closing. It is built from the one-a-second screenshots, so motion is not smooth. Its playback time matches the times in [session-timeline.md](session-timeline.md). The folder is git-ignored, so the video exists only on the machine that made it.

## Raw session data

`raw/` in this folder is a complete copy of the session folder `artifacts/link-test/2026-12-04_01-19-33/` (about 428 MB), identical when copied. Both are git-ignored, so they exist only on the machine that recorded them and are not backed up through the repository.

The raw data includes the macOS account name, recent file names and whole-screen screenshots, some taken after the DJ session ended. Review it before sharing this folder.

| Path | Contents |
|---|---|
| `shots/` | 351 screenshots, about one a second, named by epoch seconds. The originals of the screen recording. |
| `link-log/raw-telemetry.jsonl` | Every element the live reader saw |
| `link-log/parsed-deck-state.jsonl` | Deck and mixer values STAGELESS parsed |
| `accessibility/` | Full scans, changes, hit tests, notifications, errors, catalogs |
| `browser/` | Derived browser extracts, nearly empty |
| `diagnostics/` | Capture performance, coverage, automatic report |
| `summary.md`, `session.txt`, `main.log` | Automatic summary, session details, app log |

Rebuild the automatic report with:

```
node scripts/rekordbox-discovery-report.mjs docs/stageless-link-sessions/2026-12-04/raw
```

## How findings were reached

| Finding | Source |
|---|---|
| Deck events, timings, mixer use | `parsed-deck-state.jsonl` |
| Reported controls and values | `raw-telemetry.jsonl` and `accessibility/full-snapshots.jsonl` |
| On-screen content and playlists used | screenshots |
| Where values go in the app | source code |
| Library matching | The app's matching rule re-run against `PIONEER/rekordbox/exportLibrary.db` on the REVERIE USB |
| BPM accuracy | 35 text-area BPM samples from discovery compared with the nearest parsed reading |
| Effect of scanning | Live read times inside discovery scan windows compared with the rest |

The scripts are in `analysis/scripts/` and what they printed is in `analysis/outputs/`. They are kept as a record, not as maintained tools: most expect to run from the session folder, and some write to temporary paths that may no longer exist. The scan-impact output came from a one-off script that was not kept.

## Not checked

- Screenshots were reviewed every 12 s, not all of them.
- No audio was recorded.
- The STAGELESS Link window was not seen open in the reviewed screenshots, so what it displayed was not checked.
- The app does not log library matches, and the cloud library was not queried.
- Rekordbox's own history files and open-file list were not examined.
- Controller, other layouts, four decks and Export mode were not exercised.

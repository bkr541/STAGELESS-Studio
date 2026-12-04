# STAGELESS Link session analysis, 2026-12-04

Analysis of a DJ session run the way a venue set would normally be played, recorded with `./launch_logging.command`. It records what Rekordbox provides through the macOS Accessibility API and what STAGELESS reads from it.

## Findings in brief

- Rekordbox provides the two decks and the mixer well, about four readings a second.
- It provides almost nothing from the browser: no track rows, file names, playlist tree or selection, although the browser was on screen.
- STAGELESS only displays what it reads. The values go to the STAGELESS Link window and the decks panel. Nothing feeds Cinema, Auto Performance, beat grids or phrases.
- STAGELESS misses some data Rekordbox does provide, including the shifted key and, on some readings, the playing BPM box.
- Five of the eight tracks could not be linked to a single library track.

## Session

| Item | Value |
|---|---|
| Start | 2026-12-04, 1:19:33 AM Eastern |
| Rekordbox | 7.3.0.0379 (the previous test used 7.2.17) |
| Rekordbox layout and mode | 2Deck Horizontal, Performance |
| Plan shown in Rekordbox | Free |
| Controller | Probably none: the `PAD` and `MIDI` labels were greyed out (inferred) |
| macOS | 26.6.2 |
| STAGELESS | 1.0.0-beta.1, commit `27c3c637` |
| Rekordbox data captured | about 0:08 to 5:13 after the start |
| Track loads | 8 |

Controller behaviour is not covered by this session.

## Documents

| Document | Contents |
|---|---|
| [data-coverage.md](data-coverage.md) | What Rekordbox provides, what STAGELESS reads, what is ignored, what is not provided |
| [session-timeline.md](session-timeline.md) | Track loads and deck events |
| [issues-and-next-steps.md](issues-and-next-steps.md) | Problems found, errors in the automatic report, recommended work |
| [control-inventory.md](control-inventory.md) | Every described control, its reported values, and whether STAGELESS reads it |
| [evidence.md](evidence.md) | Where the raw data is, how each finding was reached, what was not checked |
| [recording/session-screen-recording.mp4](recording/session-screen-recording.mp4) | Screen recording of the session (local only, not in git) |
| [raw/](raw/) | The complete session folder: extracted data, logs, screenshots (local only, not in git) |
| [analysis/](analysis/) | Analysis scripts, their outputs and screenshot overview sheets (local only, not in git) |

## How to read the claims

- **Observed** claims come from the logs, the Accessibility capture, the screenshots or the source code. This is the default.
- **Inferred** claims are marked as such.
- The findings describe one session on one machine and one Rekordbox version.

Earlier work: [Rekordbox findings](../../stageless-link-findings.md), [discovery tool](../../stageless-link-discovery.md), [STAGELESS Link](../../stageless-link.md).

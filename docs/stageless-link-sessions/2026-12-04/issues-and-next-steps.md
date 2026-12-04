# Issues and next steps, 2026-12-04

Nothing listed here has been fixed yet.

## Problems in the live link

| # | Problem | Evidence | Effect |
|---|---|---|---|
| 1 | A newly loaded track reads as playing for about 0.6 to 0.8 s | All six loads that replaced another track | M_STIC was never seen playing, yet briefly read as playing. The likely cause is that the new track's elapsed time differs from the old one, which counts as movement (inferred from `rekordboxLinkReader.cjs`). |
| 2 | An open menu hides the decks | While the column menu was open (0:43 to 0:50) Rekordbox reported only 2 elements | STAGELESS held the old values. By the code, after 10 s it would clear both decks. |
| 3 | Most tracks do not link to one library track | 5 of 8 had two or three library entries with the same title | No single library id, so no beat grid or phrases could be attached. |
| 4 | The shifted key is not read | `1A`, `+2` reported while STAGELESS showed `11A` | The shown key is wrong for harmonic purposes. |
| 5 | The playing BPM box is sometimes skipped | Role list lacks the text area role | The calculated value can differ by 0.1. |
| 6 | Playing BPM went missing for one reading | Deck 1 at 3:58 | Brief gap; cause not investigated. |
| 7 | Loops are not reported | Elapsed time repeatedly jumped back by under a second | STAGELESS shows no loop state. That these were loops is inferred. |
| 8 | Discovery scans slow the live reader (test sessions only) | 95% of reads within 206 ms during scans, 65 ms otherwise | Whether Rekordbox itself was affected is unknown. |

## Errors in the automatic discovery report

These rows in the session's `summary.md` and `data-discovery-report.md` are faults in `rekordboxDiscoveryReport.cjs`:

| Row | What is actually true |
|---|---|
| USB source: "Macintosh HD", extracted | It is a menu item, not a USB source. |
| Library type: "Collection", extracted | It is a heading seen only at the start. |
| Track-load changes: extracted | Meaningless without track rows. |
| Playlist track count: not exposed | Wrong. The live reader caught the playlist summary line three times; no discovery scan happened to include it. |

## Privacy

Discovery captures the whole menu bar, including the Apple menu. The raw session files therefore hold the macOS account name and recent file names. They stay on the local machine; review them before sharing.

## Recommended next work

1. Read the playing BPM box (add the text area role) and the current key with its shift.
2. Stop a new load from reading as playing.
3. When same-title library entries are identical copies, treat them as one track. Check that they are identical first: two of the titles here have different file names.
4. Do not plan on the browser being readable through Accessibility. Test whether the list of files Rekordbox has open can tell copies apart; this is untested.
5. Decide what STAGELESS should do with live deck values, since nothing visual uses them yet.
6. Fix the four report rows, and have discovery skip the Apple menu.
7. Run another session with the controller connected.

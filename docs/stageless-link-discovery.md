# STAGELESS Link: comprehensive Accessibility discovery

A test-recording mode that captures everything Rekordbox exposes through the macOS Accessibility API, so the next phase can be designed from evidence. It does not match tracks, change the database or change any visual behaviour.

**Status (2026-12-04):** the first Rekordbox session has run ([results](stageless-link-sessions/2026-12-04/README.md)). A [maximum mode](stageless-link-sessions/2026-12-04/maximum-accessibility/README.md) was added afterwards; it is now what `./launch_logging.command` runs, and has not yet run against Rekordbox. This page describes ordinary discovery (`--basic`).

## 1. Where the original reader dropped information

| Stage | What was excluded, cut or discarded |
|---|---|
| `rbax.swift` | Only six roles (static text, button, radio button, slider, pop-up, checkbox); only elements with a value, title or help; only those three attributes plus position and size; help cut to 70 characters; only text and numbers (other value types dropped); only `AXChildren` followed; only the largest window; no actions, parameterized attributes, hit tests or notifications |
| `rekordboxLinkParser.cjs` | Keeps only the deck, channel and master values it recognises; ignores the browser |
| `rekordboxLinkReader.cjs` | Ignores readings that are not the main window (keeps the last values) |
| `rekordboxLinkBridge.cjs` | Logs only with `STAGELESS_LINK_LOG`; raw elements only in `raw` mode |
| Store, window, decks panel | Receive parsed values only |

The production reader and parser are **unchanged**.

## 2. Architecture

```
Rekordbox ──AX──► rbax            (live reader, unchanged) ─► parser ─► app, Link window
          └─AX──► rbax-discover   (test sessions only) ─────► files in the session folder
                       ▲ stdin: snapshot <reason> | pause | resume
                       └── rekordboxDiscovery.cjs ◄── rekordboxLinkBridge.cjs
after the session: scripts/rekordbox-discovery-report.mjs ─► catalogs, browser/, reports
```

- **Separate process**, so a long scan never delays the live values. Nothing it finds goes through IPC or the app's store.
- **Runs only** when `STAGELESS_LINK_LOG` and `STAGELESS_LINK_DISCOVERY=1` are both set, while Integration is on. Settings → Integration → Record test log pauses and resumes it.
- **Cadence:** one full scan at start, then every 15 s, sooner (at least 3 s apart) after a deck change or a browser-related notification. Each scan works in 200 ms slices with 120 ms rests.
- **Traversal:** breadth first from every window, then the application, menu bar (once per Rekordbox process) and anything a hit test found, following every attribute that holds elements. Each element is read once per scan and keeps one id; parent links are recorded, not re-walked.

### macOS Accessibility APIs used
`AXUIElementCreateApplication`, `CopyAttributeNames`, `CopyAttributeValue`, `CopyMultipleAttributeValues`, `GetAttributeValueCount`, `CopyAttributeValues`, `CopyParameterizedAttributeNames`, `CopyParameterizedAttributeValue`, `CopyActionNames`, `CopyActionDescription`, `IsAttributeSettable`, `CopyElementAtPosition`, `GetPid`, `SetMessagingTimeout` (limits only this process's waiting), `AXObserverCreate`, `AddNotification`, `RemoveNotification`.

**Ordinary discovery is read only.** No `PerformAction`, no posted input events, no process memory. The single `SetAttributeValue` call is limited to two accessibility activation attributes in maximum mode and is refused otherwise; tests check both.

### What a scan records
- Every element: role, subrole, every advertised attribute with its type, structural attributes asked even if not advertised, actions (names and descriptions, never performed), parameterized attribute names.
- Typed values: string, int, float, bool, array, dict, url, date, data, point, size, rect, range, color, attributed string (with runs), element reference, error code, unknown (with Core Foundation type).
- Parameterized reads: every table cell (`AXCellForColumnAndRow`, up to 200 rows × 40 columns; again when the row count changes and every 20th scan); text, attributed text, bounds, line and point queries on every element, with parameters derived from the element; run again when it changes. Unknown parameter types are listed as not evaluated.
- Whether each attribute is settable (information only).
- Hit tests: a grid over every Rekordbox window (first scan, then after changes, at most every 30 s), plus **the pointer**: hold it still for 1 second over anything in Rekordbox and that element and its ancestors are recorded in full.
- Notifications: 37 names registered on the application, windows, tables, outlines and fields; each registration's success or error is recorded.

### Safeguards and limits (all recorded when they apply)
1 s reply timeout · 60,000 elements per scan · depth 80 · 20,000 items per list · 1,500 grid points · strings over 1,000,000 characters marked truncated · files rotate at 200 MB · discovery stops writing scans at 3 GB (errors and performance still recorded) · a value notifying more than twice a second is counted, not recorded · a crashed reader restarts up to three times.

Change budgets for a run with, for example, `STAGELESS_LINK_DISCOVERY_ARGS="--interval-ms 8000 --grid-step 32"`.

## 3. Output

`artifacts/link-test/<start time>/` (git-ignored, local only):

```
session.txt  session-manifest.json  summary.md  main.log
shots/                         one screenshot a second (shot-<epoch seconds>.jpg)
link-log/raw-telemetry.jsonl   live reader snapshots and statuses
link-log/parsed-deck-state.jsonl
accessibility/full-snapshots.jsonl   one line per element per scan, with scan start and end
accessibility/element-changes.jsonl, notifications.jsonl, hit-test-results.jsonl,
              parameterized.jsonl, attribute-settable.jsonl, accessibility-errors.jsonl
accessibility/element-catalog.json, attribute-catalog.json,
              parameterized-attributes.json, unsupported-attributes.json
browser/device-hierarchy.jsonl, playlist-hierarchy.jsonl, track-rows.jsonl, browser-state.jsonl
diagnostics/capture-performance.jsonl, capture-coverage.json, data-discovery-report.md
```

Records carry `t` (epoch ms), so logs, scans and screenshots line up. `accessibility/` is the raw evidence and is never rewritten. `browser/`, the catalogs and the reports are **derived** from it by role and text patterns, and can be rebuilt:

```
node scripts/rekordbox-discovery-report.mjs artifacts/link-test/<start time>
```

Availability is classified as Successfully extracted, Partially extracted, Advertised but unreadable, Not exposed, Not exercised during testing, or Unknown. "Not exposed" is only used when a complete scan read window contents with the screen unlocked and found no table, outline, list or row at all.

## 4. Running the next session

**Before**
- Quit every STAGELESS window.
- Close anything private: screenshots capture the screen and discovery captures all of Rekordbox's text.
- Have a few GB free. Screenshots alone are about 1 MB a second.
- Settings → STAGELESS Link → Integration on. Rekordbox layout: 2Deck Horizontal.
- Do not use this during a real performance: whether scanning slows Rekordbox is not yet known.

**Start:** `./launch_logging.command --basic` (other options: `--no-shots`, `--no-discovery`). Accept the Screen Recording and Accessibility prompts if asked.

**During:** keep the screen unlocked. **Wait about 20 seconds after each step**, so a scan completes while that state is on screen. Where it says *point*, hold the pointer still over the item for 2 seconds.

**Stop:** quit STAGELESS with Cmd+Q (closing its window is not enough) and wait for "Discovery report:" in Terminal.

**Retrieve:** the folder printed at the end. Start with `summary.md`, then `diagnostics/data-discovery-report.md`.

### Checklist
Start with Rekordbox open and both decks empty.

- [ ] 1. Wait with no tracks loaded
- [ ] 2. Open the local Collection
- [ ] 3. Expand the REVERIE USB
- [ ] 4. Open OneLibrary
- [ ] 5. Expand Playlists
- [ ] 6. Select Open Decks · *point* at it and at the list header
- [ ] 7. Highlight a track without loading · *point* at the row, then at 3 different columns
- [ ] 8. Load it into Deck 1 · *point* at the deck number beside the row
- [ ] 9. Load another into Deck 2
- [ ] 10. Highlight a third track without loading
- [ ] 11. Open a different playlist with both decks still loaded
- [ ] 12. Return to Open Decks
- [ ] 13. Sort by Title, then BPM, then Key
- [ ] 14. Search for a track
- [ ] 15. Clear the search
- [ ] 16. Load a copy of an already-played track from another playlist or folder (GOODIES from NonBass)
- [ ] 17. Load a same-title track into the same deck (another GOODIES copy)
- [ ] 18. Load a track with the controller
- [ ] 19. Change tempo and pitch
- [ ] 20. Play, pause
- [ ] 21. Seek to several positions
- [ ] 22. Trigger hot cues
- [ ] 23. Set and release a loop
- [ ] 24. Move channel faders and the crossfader
- [ ] 25. Open and close the track information panel
- [ ] 26. *Point* at both waveforms, deck titles, BPM, transport buttons and browser headings
- [ ] 27. Unload both decks
- [ ] 28. Eject and reconnect the USB (only if safe)
- [ ] 29. Quit STAGELESS with Cmd+Q

Say roughly which step happened when, or just do them in order.

## 5. Known limits and open questions
- Nothing is verified against Rekordbox: what it exposes, whether the browser is readable, whether it sends notifications, and what a scan costs it.
- A locked screen hides all window contents; scans record `screenLocked`.
- Rows the app has not drawn may exist without text. Nothing is scrolled to reveal them.
- Elements destroyed mid-scan appear with a blank role and error -25202.
- Only what Accessibility exposes is read. The list of files Rekordbox has open is not captured here.
- The readers are built for the host architecture only (arm64 here).
- `npm run desktop:pack` also needs `npm run build` to pass; it currently stops at a type error in `src/hooks/useAudioEngine.ts`. Signing and notarisation of the readers are untested.

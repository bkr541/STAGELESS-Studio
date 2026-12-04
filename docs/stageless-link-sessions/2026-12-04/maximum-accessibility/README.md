# Maximum Accessibility Discovery

A diagnostic mode of STAGELESS Link's discovery reader that exercises every macOS Accessibility mechanism the [audit](../accessibility-audit/README.md) found disabled, untested or incomplete.

Run it with `./launch_logging.command`: maximum mode and the test guide are its default. `--basic` gives the earlier lighter recording.

**Status (2026-12-04): built and tested against a stand-in Mac app. Not yet run against Rekordbox.** Nothing here says what Rekordbox exposes.

- [requirement-checklist.md](requirement-checklist.md): every section of the specification, with what is done, partly done and not done.
- [test-checklist.md](test-checklist.md): how to run the Rekordbox session.

## What it adds

| Mechanism | Behaviour |
|---|---|
| Activation | `AXEnhancedUserInterface` and `AXManualAccessibility`: read, check settable, baseline, set, read back, rescan, hit test, restore, verify. Only attributes Rekordbox reports as readable and settable are set |
| Explicit queries | About 90 named attributes asked of every element; each gets a value or an outcome (unsupported, no value, invalid, timeout, failed) |
| Parameterized queries | Every element, with parameters derived from text length, ranges, frame, counts and earlier results. The old limit of 5 per role is gone |
| Invalid elements | Retried, then looked for through the parent, focus and last position; each attempt recorded |
| Notifications | Registered on containers, fields, focused elements, controls and row-shaped groups, as well as the application and every window |
| System-wide scope | Compared with application scope for focus, pointer hits and every fine-grid point; other applications' results are discarded unread |
| Hit testing | A 12-point grid over crowded panels, in addition to the coarse window grid; coordinates checked against element frames |
| Guided test | A Terminal script that labels each capture with its configuration and step |
| Configuration record | VoiceOver, Full Keyboard Access, Accessibility Inspector, screen lock, displays, process trust |
| Reports | Coverage per configuration, differences from baseline, a data matrix, all captured text, and a pass/fail coverage check |

## Activation support in Rekordbox

| Attribute | Known now | Basis |
|---|---|---|
| `AXEnhancedUserInterface` | Present, false, reported settable | 2026-12-04 capture |
| `AXManualAccessibility` | Unknown: never queried | The reader will query it; it is set only if readable and settable |

None is confirmed supported or rejected until a session has run. VoiceOver, Full Keyboard Access and Accessibility Inspector are switched by you; no software switches them.

## Safety and restoration

- The reader's only write is one call (`Activation.write` in `rbaxDiscoverMax.swift`), limited to the two attributes and to maximum-mode runs (the logging launcher's default). A test checks this.
- It still performs no actions, posts no input and reads no process memory. The live deck reader (`rbax.swift`) is unchanged.
- Nothing is switched on until the guide asks. An attribute is restored when its step ends, when the guide ends, and when STAGELESS quits or stops the reader.
- If the reader is force-killed while an attribute is on, a note is left beside the session folders and the next reader restores the same Rekordbox process. Restarting Rekordbox also resets it.
- The attribute was verified by reading it back. On the stand-in app the set call returned error `-25208` although the value did change, so the return code alone is not trusted.
- Setting the enhanced flag has been [reported to disturb window positioning](https://lists.apple.com/archives/accessibility-dev/2020/Sep/msg00007.html) for window managers. Window frames are recorded before and after.

## Output

`artifacts/link-test/<start time>/`

```
accessibility-configuration.json   app and live-reader identity and trust
accessibility/                     full-snapshots, parameterized, notifications, hit-test-results,
                                   element-recovery, activation, focus, element-changes, errors
diagnostics/                       configuration (measured settings, commands), manual-findings,
                                   capture-performance, data-discovery-report
control/                           commands, status, guide-progress
coverage/<configuration>.json
reports/                           coverage-report, configuration-differences, data-matrix,
                                   coverage-check, text-values.jsonl
```

The specification suggested one folder per configuration. Instead, every record carries `config`, `step` and `run`, so a configuration can be filtered from any stream, and `coverage/` holds one summary per configuration.

## Reading the results

1. `reports/coverage-check.md`: did every question get a recorded answer?
2. `reports/coverage-report.md`: which steps ran, and what was skipped or refused.
3. `reports/data-matrix.md`: each missing data item. It uses the exact text you type during the test, which is stronger than pattern matching.
4. `reports/configuration-differences.md`: what VoiceOver, activation and other layouts changed.

The matrix cannot judge deck states such as Master or loop. It lists attributes that changed during the related step for a person to review. It never assigns "Advertised but unreadable" or "Explicitly unsupported" automatically.

## Limits that remain

| Limit | Value |
|---|---|
| Per element, per query type | 3 positions, 2 starting lines, 3 indexes, 5 text ranges; text ranges up to 100,000 characters |
| Table cells | 200 rows by 40 columns; once per step, again after 20 s if the size changes |
| Parameterized re-run | On a new step, activation change, element change or notification. A playlist change inside one step that leaves an element looking identical does not re-run it |
| Unknown parameter types | Not guessed; recorded as skipped |
| Notifications | 1,500 watched elements plus 200 focused; 2 per second per element and name (30 for movement); 100 destroyed per second described; 5 full inspections per second |
| Recovery | 100 full attempts per scan; an element never read gets one retry |
| Hit tests | Fine grid 12 points apart, 20,000 points at most |
| Traversal | 60,000 elements, depth 80, 20,000 items per list |
| Replies | 1 s timeout |
| Recording | Stops at 3 GB or below 800 MB free |
| Attribute names | The named list plus whatever Rekordbox advertises. A name in neither is never asked |

## Performance

On the stand-in app a scan of about 290 elements took 3.6 s, with queries for every element. Rekordbox's scan was about 580 elements on average on 2026-12-04, so scans are likely to take several times longer, and a full capture step (two scans and two grids) may take a minute or more (estimate). The effect on Rekordbox is unknown. Do not run this during a performance. Rekordbox's own CPU use is not measured.

## Validation

| Check | Result |
|---|---|
| Discovery tests | 17 of 17 pass, 3 of them live against the stand-in |
| Link reader tests | 12 of 12 pass |
| Lint of changed JavaScript | Clean |
| Reader build | Both built (arm64) |
| Packaged app | Unsigned test package contains both readers, identical; `rbax check` and a packaged `rbax-discover` run. Made from the existing `dist` folder, not a fresh app build |
| Guided script | Activation and lifecycle phases run end to end against the stand-in |
| Attribute armed before a restart | Verified with the stand-in killed and relaunched |

**Not tested:** anything against Rekordbox; pointer capture (it needs a hand on the mouse); the other five guide phases; `./launch_logging.command` with the real app and a real second window; VoiceOver, Full Keyboard Access or Inspector states; a second display; signing, notarisation and the packaged app's permission.

## Source changes

New: `native/rekordbox/link/rbaxDiscoverMax.swift`, `native/rekordbox/rekordboxMaxSteps.cjs`, `native/rekordbox/rekordboxCoverage.cjs`, `scripts/rekordbox-max-guide.mjs`, `scripts/rekordbox-coverage-check.mjs`.

Modified: `rbaxDiscover.swift`, `testHost.swift`, `rekordboxDiscovery.cjs`, `rekordboxDiscovery.test.cjs`, `rekordboxDiscoveryReport.cjs`, `rekordboxLinkBridge.cjs` (one line), `scripts/build-rekordbox-link.mjs`, `launch_logging.command`, `docs/stageless-link-discovery.md`.

Changes that also affect ordinary (non-maximum) discovery: parameterized queries on every element, a recorded outcome for each unadvertised attribute, recovery of invalid elements, a crash fix when the app goes away, and corrected report handling of textless rows and menu items.

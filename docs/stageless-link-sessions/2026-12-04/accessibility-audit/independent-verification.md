# Independent verification of the findings

## How to read this

| Term | Meaning |
|---|---|
| Observed | Read from the source code, the 2026-12-04 artifacts or this Mac |
| Sourced | From Apple's SDK headers, JUCE's public source or a cited page |
| Inferred | A conclusion drawn from the two above, not tested |

- Times are minutes:seconds after the recording started (2026-12-04, 1:19:33 AM Eastern).
- Artifact paths are under `artifacts/link-test/2026-12-04_01-19-33/`.
- `rbaxDiscover.swift` and `rbax.swift` are in `native/rekordbox/link/`, at commit `27c3c637`.
- "JUCE source" means the public `master` branch of `juce-framework/JUCE`, fetched 2026-12-04. Rekordbox's binary identifies itself as JUCE v8; its exact version and any local changes are unknown.

## Summary of verdicts

| ID | Subject | Verdict |
|---|---|---|
| 01 | AXEnhancedUserInterface | Facts confirmed; likely benefit low |
| 02 | AXManualAccessibility | Never queried (confirmed); relevance disputed |
| 03 | Parameterized attributes | Confirmed, and worse than stated |
| 04 | Invalid elements | Counts confirmed; cause and impact differ |
| 05 | Observers on controls | Confirmed; the cause of silence is mostly elsewhere |
| 06 | Direct queries of unadvertised attributes | Partially disputed |
| 07 | System-wide inspection | Confirmed |
| 08 | Traversal completeness | Largely disputed for capture; confirmed for reporting |
| 09 | Hit testing | Partially confirmed |
| 10 | VoiceOver | Confirmed untested; it matters |
| 11 | Accessibility Inspector | Confirmed untested; not installed |
| 12 | Full Keyboard Access | Confirmed off and untested |
| 13 | Permissions | Partially verified |
| 14 | Rekordbox configurations | Confirmed: many untested |
| 15 | Activation lifecycle | Confirmed: one order only |
| 16 | Additional capabilities | Several found |

---

## 01. AXEnhancedUserInterface

| Field | Result |
|---|---|
| Finding ID | 01 |
| ChatGPT claim | False in all 36 snapshots; reported settable (code 0). |
| Verification result | **Confirmed** as stated. Calling it "accessibility disabled" is not supported: it is a flag an assistive client sets, and the element tree was readable with it false. |
| Source code evidence | Read only as an advertised application attribute (`rbaxDiscover.swift:300-345`). No `AXUIElementSetAttributeValue` anywhere in either reader (observed). Settability asked once per role (`:379`). |
| Artifact evidence | `accessibility/full-snapshots.jsonl`: 36 of 36 `AXApplication` records `{"ty":"bool","v":false}`. `accessibility/attribute-settable.jsonl`: `{"attribute":"AXEnhancedUserInterface","code":0,"role":"AXApplication","settable":true}`. |
| Actual Mac configuration | Current value unknown: Rekordbox was not running during the audit. |
| Currently implemented | Partially: read, never set. |
| Previously tested | No: never set. |
| Supported by Rekordbox | Attribute: confirmed present and settable. Any extra content from it: unknown. |
| Potential extraction benefit | Probably none for the browser. Neither JUCE's accessibility source nor Rekordbox's binary mentions the name (observed), and JUCE builds its tree without it (sourced). It is not in Apple's public headers (sourced). |
| Recommended action | Test once, reversibly, with a before and after tree comparison. Pending approval, because it writes to Rekordbox. |
| Risk | Low to medium. A developer reported that setting it [breaks window positioning in window managers](https://lists.apple.com/archives/accessibility-dev/2020/Sep/msg00007.html) (anecdotal). |

Settable only means macOS will accept a write. It says nothing about whether anything new would appear.

## 02. AXManualAccessibility

| Field | Result |
|---|---|
| Finding ID | 02 |
| ChatGPT claim | No occurrences in the recorded graphs. |
| Verification result | **Confirmed** that it does not occur. Its relevance is **disputed**. |
| Source code evidence | Not in `probeAttributes` (`rbaxDiscover.swift:285-288`) and not queried elsewhere in either reader (observed). |
| Artifact evidence | Zero lines containing the name in `accessibility/full-snapshots.jsonl`. |
| Actual Mac configuration | Unknown: never queried, and Rekordbox was not running. |
| Currently implemented | No. |
| Previously tested | No. |
| Supported by Rekordbox | Unknown by direct query. Not applicable by design (inferred): it is [Electron's attribute](https://electronjs.org/docs/latest/tutorial/accessibility) for third-party assistive software, and Rekordbox is a JUCE application whose binary does not contain the name. |
| Potential extraction benefit | None expected. |
| Recommended action | Add one read-only query to close the question. Do not set it. |
| Risk | Reading: none. |

Rekordbox also links WebKit. Any web view in it would have its own accessibility tree, which is unrelated to this attribute.

## 03. Parameterized attributes

| Field | Result |
|---|---|
| Finding ID | 03 |
| ChatGPT claim | 466 records: 24 successes, 101 failures, 341 skips (270 read-only); about 63 elements; mostly in the first 37 s. |
| Verification result | **All counts confirmed.** "Mostly" understates it: **every** record falls between 0:09 and 0:46. |
| Source code evidence | `rbaxDiscover.swift:454-455`: at most 5 evaluations per **role and attribute** for the life of the process, not per element. A skipped attempt uses up the allowance too, and later elements are not logged. Counters reset only when Rekordbox restarts (`:520-525`). Range queries need `AXNumberOfCharacters` (`:421`). Unknown types are not guessed (`:477-478`). |
| Artifact evidence | `accessibility/parameterized.jsonl`: 402 records in 0:00-0:30, 64 in 0:30-1:00, none after. 101 failures are all `-25212` (no value): `AXRangeForLine` 50, `AXRangeForPosition` 51. 270 skips: five range queries x 54, no character count. 71 skips: `AXReplaceRangeWithText`. 257 groups were found in the browser area; **1 was ever queried, and none of the 64 row-shaped groups**. |
| Actual Mac configuration | Not applicable. |
| Currently implemented | Partially. |
| Previously tested | Partially: not on browser rows, not after any change. |
| Supported by Rekordbox | Text queries succeed on real text elements. `AXCellForColumnAndRow` was never advertised, and JUCE's macOS layer does not implement it (sourced; the selector is also absent from the binary). |
| Potential extraction benefit | Low for text (inferred): JUCE answers text queries only for elements with a text interface, and rows have no title or value. Still unproven for rows, because none was asked. |
| Recommended action | Query every element in the browser area, record each skip with a reason, and repeat when the element's frame or contents change. |
| Risk | More queries per scan; scans already slowed the live reader. |

## 04. Invalid elements

| Field | Result |
|---|---|
| Finding ID | 04 |
| ChatGPT claim | 20,752 element records; 811 with an empty role; 811 `-25202` failures. |
| Verification result | **Counts confirmed.** The likely reading (parts of the interface lost to inspection) is **disputed**. |
| Source code evidence | Hit-test results are kept as extra roots and never removed (`rbaxDiscover.swift:528`, `:675`), so a destroyed element is re-read in every later scan. A failed name read is noted (`:311`) but does not affect `complete` (`:597`). No reacquisition. |
| Artifact evidence | 809 of the 811 arrived `via: "hit-test"`, 2 via `AXChildren`. They are **28 distinct elements**, re-read about 26 per scan from scan 6 to scan 36. 26 had been read successfully earlier: 24 menu items from the column menu, 1 window, 1 group. |
| Actual Mac configuration | Not applicable. |
| Currently implemented | No recovery. |
| Previously tested | No. |
| Supported by Rekordbox | Normal behaviour: closed menus are destroyed. |
| Potential extraction benefit | None from reacquiring them. Anything rebuilt is found again by traversal. |
| Recommended action | Drop roots that return `-25202`; report dead elements separately from inspected ones. |
| Risk | None. |

**The 36 "complete" scans mean traversal finished**: no limit or cancellation. They do not mean every element was read successfully, and `elements` totals include the dead ones. No browser container was shown to be affected.

## 05. Observers on individual controls

| Field | Result |
|---|---|
| Finding ID | 05 |
| ChatGPT claim | 37 application and 37 window registrations; none on individual controls. |
| Verification result | **Confirmed.** All 74 succeeded. |
| Source code evidence | Application and the windows present at start only (`rbaxDiscover.swift:757-758`). Later windows are not registered. Control registration (`:772-774`) applies only to roles `AXTable`, `AXOutline`, `AXList`, `AXBrowser`, `AXTextField`, `AXSearchField` (`:583`); Rekordbox produced none, and `AXTextArea` is not in the list. All ten notifications you listed are in `notificationNames` (`:711`). |
| Artifact evidence | `accessibility/notifications.jsonl`: scopes `application` (element 1) and `window` (element 2). 19 windows appeared; 1 was registered. Received: 911 destroyed, 55 created, 19 focus changes, **1 value change**, **no selection, row-count or layout notification**. |
| Actual Mac configuration | VoiceOver preference absent (see [macos-configuration.md](macos-configuration.md)). |
| Currently implemented | Partially. |
| Previously tested | Partially. |
| Supported by Rekordbox | Registration confirmed. Posting depends on VoiceOver (below). |
| Potential extraction benefit | Application-level registration did receive events from child controls (9 focus changes on the track list, 1 button value change). Per-control registration may add little by itself. |
| Recommended action | Enable VoiceOver for one test **and** register on the track list, row groups and new windows, so the two causes can be separated. |
| Risk | Low. |

**Important:** JUCE posts its value, selection, title, text and layout notifications only when the preference `voiceOverOnOffKey` in `com.apple.universalaccess` is true (`juce_Accessibility_mac.mm:869-899`, sourced). Rekordbox's binary contains both strings (observed). With VoiceOver off, these notifications were very likely never sent (inferred). Focus notifications did arrive, so some are posted by another path; that is unexplained.

## 06. Direct queries of unadvertised attributes

| Field | Result |
|---|---|
| Finding ID | 06 |
| ChatGPT claim | Discovery relies on advertised attributes; direct queries were not demonstrated. |
| Verification result | **Partially disputed.** The reader does query 18 names directly on every element. But failures are not recorded, so the artifacts cannot show it, and many names you listed are never queried. |
| Source code evidence | Probe loop `rbaxDiscover.swift:368-376`; list `:285-288`. A failed probe writes nothing (`:372`). An empty list probe writes nothing (`:370-371`). |
| Artifact evidence | Zero `unadvertised` entries in 20,752 records: no probe returned a value. |
| Actual Mac configuration | Not applicable. |
| Currently implemented | Partially. |
| Previously tested | Partially: see the per-attribute table in [accessibility-capability-inventory.md](accessibility-capability-inventory.md). |
| Supported by Rekordbox | Unknown for never-queried names. JUCE refuses table selectors on elements without a table interface and cell selectors without a cell interface (sourced), so rows reported as plain groups are expected to refuse them (inferred). |
| Potential extraction benefit | Low, but cheap to settle. |
| Recommended action | Query the full list on browser groups and record every error code. |
| Risk | None. |

## 07. System-wide inspection

| Field | Result |
|---|---|
| Finding ID | 07 |
| ChatGPT claim | System-wide inspection was not established. |
| Verification result | **Confirmed.** |
| Source code evidence | `AXUIElementCreateSystemWide` is used once, only to set the messaging timeout (`rbaxDiscover.swift:858`). Everything else, including hit tests, uses the application element (`:492-497`, `:659`). |
| Artifact evidence | Application `AXFocusedUIElement` and `AXFocusedWindow` were read in every scan (focused element failed 7 times). No system-wide record exists. |
| Actual Mac configuration | Not applicable. |
| Currently implemented | No. Application focused element and window: yes. Application-scoped hit testing: yes. |
| Previously tested | Application-scoped only. |
| Supported by Rekordbox | Unknown. |
| Potential extraction benefit | Small (inferred): both routes ask the same process for the same objects. A system-wide hit test could in principle resolve differently. |
| Recommended action | Compare system-wide and application hit tests and focused element at the same points, keeping only results whose process id is Rekordbox's. |
| Risk | Must discard other applications' results before writing anything. |

## 08. Traversal completeness

| Field | Result |
|---|---|
| Finding ID | 08 |
| ChatGPT claim | Traversal may not be exhaustive. |
| Verification result | **Largely disputed for capture. Confirmed for reporting and for the live reader.** |
| Source code evidence | Every element reference in any attribute or query result is followed (`encode`, `rbaxDiscover.swift:208-275`), breadth first from windows, application, menu bar and hit-test roots, de-duplicated by `CFEqual`. Lists are read in counted chunks (`:340-365`). Limits: depth 80, 60,000 elements, 20,000 per list, nesting 8, data 64 KB, 500 text runs. Menu bar once per process (`:550`). |
| Artifact evidence | 1,039 elements; 0 truncated lists, 0 depth skips, 0 omitted or unknown-typed values in `accessibility/full-snapshots.jsonl`. First reached via `AXChildren` (840), hit test (137), title relations, windows, sections and focus. |
| Actual Mac configuration | Not applicable. |
| Currently implemented | Yes for capture. |
| Previously tested | Yes for this configuration. |
| Supported by Rekordbox | JUCE leaves "ignored" components out of the child lists (sourced). No traversal can reach those. |
| Potential extraction benefit | None from raising limits. |
| Recommended action | Record probe failures; fix the report (below). |
| Risk | None. |

Information **was** lost after capture:

- `rekordboxDiscoveryReport.cjs:312` looks only for table, outline, list, browser and row roles. Rekordbox's row-shaped **groups** were ignored, and the report said "no row element appeared".
- `rbax.swift` reads six roles (`:14`), only `AXChildren` (`:49`), only the largest window (`:95`), cuts help to 70 characters (`:108`).

## 09. Hit testing

| Field | Result |
|---|---|
| Finding ID | 09 |
| ChatGPT claim | 7,630 points; coverage may be incomplete. |
| Verification result | **Count confirmed** (7,585 grid, 45 pointer). **Partially confirmed** as incomplete. |
| Source code evidence | Grid step is at least 48 points (`rbaxDiscover.swift:683-686`). Grid records keep a brief description (`:698`); full reads only for the pointer (`:889`, `:673`), though hit elements are read in the next scan (`:675`). |
| Artifact evidence | 9 complete grid runs covering each window; x from 24 to 1704. Row pitch is 42 points and tree rows are 21, so a 48-point step skips rows. In the browser, 2,837 hits returned one container (`AXGroup` "rekordbox", 0,594,1728,495) and only 20 returned a row group. 12 pointer samples in the browser. Runs repeated about every 35 s. |
| Actual Mac configuration | One display, 1728x1117 points (screenshots 3456x2234, 2x). |
| Currently implemented | Partially. |
| Previously tested | Partially: not per row, per cell or the deck-number column; no system-wide comparison; no second display. |
| Supported by Rekordbox | Hit testing works but mostly stops at the browser container. |
| Potential extraction benefit | Low (inferred). |
| Recommended action | A fine grid (16 points or less) over the browser, plus system-wide comparison. |
| Risk | Many more calls; run it as a one-off, not during a set. |

- **Coordinates and Retina:** correct. Accessibility frames and `CopyElementAtPosition` both use [top-left screen coordinates](https://developer.apple.com/documentation/applicationservices/1462077-axuielementcopyelementatposition) in points, so no scaling is needed. Multiple displays: untested.
- **"Generic container" results** do not show that cells are hidden behind the group. The row groups reached through `AXChildren` have **no children at all**. Why hit tests stop above them is probably that the rows do not accept mouse hits in JUCE's lookup (inferred).
- A browser hit counted as `element` only because the container has a title; that column of the report overstates what was found.

## 10. VoiceOver

| Field | Result |
|---|---|
| Finding ID | 10 |
| ChatGPT claim | VoiceOver was not tested. |
| Verification result | **Confirmed** as far as evidence goes: no record of any VoiceOver test. |
| Source code evidence | Neither reader checks or records VoiceOver state. |
| Artifact evidence | `AXEnhancedUserInterface` false throughout 12-04, which suggests VoiceOver was off (inferred; VoiceOver is reported to set it). State during 12-02: unknown. |
| Actual Mac configuration | VoiceOver not running; `voiceOverOnOffKey` absent. |
| Currently implemented | No. |
| Previously tested | No. |
| Supported by Rekordbox | Rekordbox contains JUCE's accessibility layer and its VoiceOver check. Official screen-reader support: none found. |
| Potential extraction benefit | **Notifications**: value, selection, title and layout changes (sourced). Extra **text** is unlikely: JUCE builds the same tree either way, and painted text has no element (inferred). Rekordbox's own code could behave differently with VoiceOver on; unknown. |
| Recommended action | Highest-priority configuration test. Pending. |
| Risk | VoiceOver changes keyboard behaviour and speaks aloud. Never during a performance. |

No test has verified VoiceOver recognising playlist names, tracks, rows, cells, filenames, selection, deck assignments or controls. Some applications are reported to [expose elements only while VoiceOver or Accessibility Inspector runs](https://developer.apple.com/forums/thread/756895) (anecdotal, different applications).

## 11. Accessibility Inspector

| Field | Result |
|---|---|
| Finding ID | 11 |
| ChatGPT claim | Not tested. |
| Verification result | **Confirmed**: no record of use. |
| Source code evidence | Not applicable. |
| Artifact evidence | None. |
| Actual Mac configuration | Not found. No Xcode; only the Command Line Tools. |
| Currently implemented | No. |
| Previously tested | No. |
| Supported by Rekordbox | Unknown. |
| Potential extraction benefit | An independent confirmation. It uses the same accessibility interface, so new data is unlikely (inferred). |
| Recommended action | Optional, after the cheaper tests. |
| Risk | Needs Xcode, which is unlikely to fit in the 3.6 GB free at the last check (inferred). |

Nothing has independently confirmed that the missing browser content is inaccessible.

## 12. Full Keyboard Access

| Field | Result |
|---|---|
| Finding ID | 12 |
| ChatGPT claim | Not tested. |
| Verification result | **Confirmed**: off and untested. |
| Source code evidence | Not applicable. |
| Artifact evidence | Focus changes were recorded without it, including 7 on the track list component (element 92). |
| Actual Mac configuration | `FullKeyboardAccessEnabled = 0`. |
| Currently implemented | Focus is read; the setting is not. |
| Previously tested | No. |
| Supported by Rekordbox | Unknown. |
| Potential extraction benefit | Possibly which row has focus. It controls keyboard focus, not what an element describes, so it is unlikely to add names (inferred). |
| Recommended action | Low priority test. Pending. |
| Risk | Intercepts keys Rekordbox uses. |

## 13. Permissions

| Field | Result |
|---|---|
| Finding ID | 13 |
| ChatGPT claim | Configuration not fully documented. |
| Verification result | **Partially verified.** |
| Source code evidence | Both readers call `AXIsProcessTrusted` and can prompt (`rbax.swift:72-79`, `rbaxDiscover.swift:850-856`). |
| Artifact evidence | Both returned window data on 12-04 with no permission-missing record, so both were trusted then. |
| Actual Mac configuration | Permission database unreadable (authorization denied; not forced). See [macos-configuration.md](macos-configuration.md). |
| Currently implemented | Yes. |
| Previously tested | Development build only. |
| Supported by Rekordbox | Not applicable. |
| Potential extraction benefit | None: Accessibility trust is all or nothing, and no difference between the readers was observed. |
| Recommended action | Record `AXIsProcessTrusted` and the responsible application in each session. Check a packaged build when one exists. |
| Risk | Ad-hoc signed binaries may need permission again after rebuilding (inferred). |

## 14. Rekordbox configurations

| Field | Result |
|---|---|
| Finding ID | 14 |
| ChatGPT claim | Configurations not exhausted. |
| Verification result | **Confirmed.** |
| Source code evidence | The parser supports only 2Deck Horizontal. |
| Artifact evidence | Table below. |
| Actual Mac configuration | Rekordbox 7.3.0.0379, "Free" plan shown. |
| Currently implemented | Not applicable. |
| Previously tested | Partially. |
| Supported by Rekordbox | Unknown for untested ones. |
| Potential extraction benefit | The Track Information panel and search field are the most promising (inferred). |
| Recommended action | See [recommended-activation-plan.md](recommended-activation-plan.md). |
| Risk | None beyond time. |

| Configuration | Status |
|---|---|
| 2Deck Horizontal, Performance mode | Tested |
| Local Collection | Seen briefly at the start |
| USB (REVERIE) tree and three playlists | Tested |
| Related Tracks panel | Open throughout |
| Column header menu | Opened once |
| OneLibrary or Device Library | Which one the USB used is not shown; unknown |
| 2Deck Vertical, 4Deck Horizontal, 4Deck Vertical | Untested |
| Enlarged browser, Split Screen | Untested |
| Track Information panel | Untested |
| Playlist folders | Untested |
| Search results | Untested |
| Changing the sort order | Untested |
| Export mode | Untested |
| Physical controller | Untested (`PAD` and `MIDI` greyed out; inferred) |
| Track context menu | Untested |

## 15. Activation lifecycle

| Field | Result |
|---|---|
| Finding ID | 15 |
| ChatGPT claim | Lifecycle not tested. |
| Verification result | **Confirmed.** Only attaching to an already running Rekordbox was exercised. |
| Source code evidence | Element ids and scan state reset on a new process id (`rbaxDiscover.swift:163`, `:525`). The settability and action-description caches are never reset. Parameterized allowances and extra roots persist across layout or configuration changes. |
| Artifact evidence | Rekordbox process id 29647 is lower than the launcher's 29903, so Rekordbox started first (inferred). |
| Actual Mac configuration | Not applicable. |
| Currently implemented | Restart handling: yes. Reset on configuration change: no. |
| Previously tested | One order. |
| Supported by Rekordbox | Unknown. |
| Potential extraction benefit | Low for tree content (JUCE builds elements on request, sourced). |
| Recommended action | Cover the missing orders alongside the VoiceOver test. |
| Risk | None. |

Untested: STAGELESS first; launch with VoiceOver already on; launch with Inspector active; enhanced mode before or after first discovery; rediscovery after restart.

## 16. Additional capabilities and gaps found by this audit

| Field | Result |
|---|---|
| Finding ID | 16 |
| ChatGPT claim | Further Accessibility capabilities may exist and should be researched. |
| Verification result | **Confirmed**: gaps and signals beyond findings 01 to 15 exist (A1 to A10 below). |
| Source code evidence | Given per gap in 03, 04, 06, 08 and [source-code-restrictions.md](source-code-restrictions.md). |
| Artifact evidence | Row groups in `accessibility/full-snapshots.jsonl`; drag windows and focus changes in `accessibility/notifications.jsonl`. |
| Actual Mac configuration | As in [macos-configuration.md](macos-configuration.md). |
| Currently implemented | Partially: captured by discovery, not used by STAGELESS. |
| Previously tested | Partially. |
| Supported by Rekordbox | Row groups, drag windows and focus: confirmed. Announcements and Track Information text: unknown. |
| Potential extraction benefit | Row positions and load timing; possibly file name or path through Track Information (inferred, untested). |
| Recommended action | See [recommended-activation-plan.md](recommended-activation-plan.md). |
| Risk | Low for reading; extra scanning slows the live reader. |

Official Apple APIs, JUCE behaviour, undocumented attributes and inapplicable mechanisms are listed separately in [accessibility-capability-inventory.md](accessibility-capability-inventory.md).

| # | Finding | Basis | Benefit or consequence |
|---|---|---|---|
| A1 | **Browser rows are exposed** as `AXGroup` elements with positions: track rows (996x42, two per row), tree items (378x21), Related Tracks rows (346x42), waveform preview cells (128x42). No title, value, description or children. | Observed | Row count on screen and row positions are available. Earlier analysis wrongly said no rows existed. |
| A2 | **Each of the 8 track loads was preceded by a 907x42 drag window**, 0.6 to 0.9 s earlier, created inside the track list. | Observed (`notifications.jsonl`, `AXWindowCreated` at 0:29.2, 1:06.3, 1:50.8, 2:26.9, 3:15.4, 3:52.8, 4:23.1, 4:28.1) | An early "load is coming" signal and the approximate source row (inferred, untested). No text. Only drag loads would do this. |
| A3 | The track list reports keyboard focus (element 92). | Observed | Tells when the DJ is working in the list. |
| A4 | JUCE gates notifications on VoiceOver. | Sourced and observed | Explains the near absence of change notifications. |
| A5 | Parameterized allowance bug (03). | Observed | Browser rows were never queried. |
| A6 | Dead hit-test roots are re-read forever (04). | Observed | Inflates records and errors. |
| A7 | Failed probes are not recorded (06). | Observed | Negative results cannot be shown. |
| A8 | The report misclassifies row groups and has false positives. | Observed | Its availability table cannot be trusted. |
| A9 | The "Track Information" panel uses a part of the interface never opened. Deck titles are exposed as static text, so labels in that panel may be too. | Inferred | The most promising untested route to a file name or path. |
| A10 | `AXAnnouncementRequested` is also gated on VoiceOver. | Sourced | Rekordbox may announce things; unknown. |

### Why the rows have no text

In JUCE an element's title, description and help come from the component's own properties (`juce_AccessibilityHandler.h:133-161`, sourced). Text drawn directly onto a component has no element at all. A standard JUCE table would appear as an outline with rows; Rekordbox's appears as plain groups, so it does not use that default behaviour (inferred). Developers report the same limit for [tables that paint their cells](https://forum.juce.com/t/tablelistbox-with-accessibility/50490). Column headers do carry titles, which fits this explanation.

A third-party article describes [another tool reading Rekordbox 7 through accessibility](https://irz.fr/en/articles/ponair-rekordbox-accessibility-en/): track metadata and fader positions. It mentions no browser reading. This is secondhand and its code was not checked.

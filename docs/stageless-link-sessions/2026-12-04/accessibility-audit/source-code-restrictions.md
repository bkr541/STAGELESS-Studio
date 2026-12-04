# Source code restrictions

Every place found where information can be excluded, cut or lost, at commit `27c3c637`. Nothing was changed by this audit.

## Discovery reader: `native/rekordbox/link/rbaxDiscover.swift`

| Line | Restriction | Effect on 12-04 |
|---|---|---|
| 454-455 | 5 parameterized evaluations per role and attribute, per process | **Material.** Allowance spent by 0:46; no row queried |
| 421 | Range queries need `AXNumberOfCharacters` | 270 skips |
| 285-288, 368-376 | Only 18 names are probed; failures and empty lists unrecorded | **Material.** Negative results invisible |
| 279-283 | Other relation attributes read only when advertised | Never forced |
| 379 | Settability asked once per role and attribute | Minor |
| 441-442 | Table cells re-read only on row-count change or every 20th sighting | No tables seen |
| 528, 675 | Hit-test elements become permanent roots (cap 2,000) | **809 dead-element records** |
| 550, 585 | Menu bar read once per process | Later menu changes missed |
| 583, 772-774 | Controls get observers only for six roles; `AXTextArea` excluded | **No control was registered** |
| 757-758 | Observers on the application and windows present at start | 18 later windows unregistered |
| 784 | More than 2 notifications a second per element and name are only counted | 260 move events counted, which includes drag movement |
| 597 | `complete` ignores read errors | Overstates success |
| 686 | Hit-test grid step at least 48 points | Rows skipped (42-point pitch) |
| 698 | Grid hits record a brief description | Full read only in the next scan |
| 218, 244, 257, 268 | Nesting 8, list 20,000, data 64 KB, 500 text runs | Not reached |
| 32 | Depth 80, 60,000 elements | Not reached |
| 659 | Hit tests ask the application element only | No system-wide comparison |
| 525 | Caches reset only for a new Rekordbox process | No reset on layout change |

Error records keep the first occurrence of each operation, role, attribute and code, plus totals.

## Live reader: `native/rekordbox/link/rbax.swift`

| Line | Restriction |
|---|---|
| 14 | Six roles only; no `AXTextArea`, `AXGroup` or `AXImage` |
| 22 | Only text and number values |
| 49 | Follows `AXChildren` only |
| 95 | Largest window only |
| 108 | Help cut to 70 characters |

## Parser and reader wrapper

| File | Restriction |
|---|---|
| `rekordboxLinkParser.cjs` | Keeps recognised deck, channel and master values; ignores browser, current key, loop size and status line |
| `rekordboxLinkReader.cjs` | Ignores non-main-window readings for up to 10 s |

## Process and IPC layer

| Component | Behaviour |
|---|---|
| `rekordboxLinkBridge.cjs` | Discovery runs only with the test log and `STAGELESS_LINK_DISCOVERY=1`; discovery data does not pass through IPC |
| `rekordboxDiscovery.cjs` | Passes `--out`, `--prompt` and `STAGELESS_LINK_DISCOVERY_ARGS`; restarts a crashed reader up to 3 times; kills it 6 s after stop |
| Preload and store | Receive parsed values only |

## Report generator: `native/rekordbox/rekordboxDiscoveryReport.cjs`

| Line | Restriction | Effect |
|---|---|---|
| 312 | Only table, outline, list, browser and row roles count as collections | **Wrong "Not exposed" rows** while row groups existed |
| 319 | Absence is concluded from those roles | Same |
| Pattern matching | A menu item matched "USB source"; a heading matched "Library type" | False "extracted" rows |

Raw files are not rewritten by the report.

## Configuration, build and packaging

| Item | State |
|---|---|
| `launch_logging.command` | Sets `STAGELESS_LINK_LOG=raw`, session folder, discovery on |
| `scripts/build-rekordbox-link.mjs` | Builds both readers with `swiftc -O`, host architecture only |
| `package.json` | `asarUnpack` includes `native/rekordbox/link/bin/**`; the launcher does not rebuild readers |
| Entitlements and signing for the readers | Untested |

## Automated tests

`rekordboxLink.test.cjs` covers parsing and the bridge. `rekordboxDiscovery.test.cjs` covers lifecycle, the read-only source check, report rules and two live runs against a stand-in AppKit application.

Gaps:

- The stand-in is a standard AppKit table. It behaves unlike a JUCE application, so passing it says nothing about Rekordbox.
- No test covers the parameterized allowance, dead-root growth or failed-probe recording.
- No test checks that the report handles rows exposed as groups.

Tests were not run during this audit.

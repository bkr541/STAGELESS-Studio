# Requirement checklist

Status of each section of the specification. **Done** means built and exercised against the stand-in app or a test, never against Rekordbox. **Built** means written but not exercised. **Partly** says what is missing. **You** means it needs a manual action in the session.

Files: `Max` = `native/rekordbox/link/rbaxDiscoverMax.swift`, `Core` = `rbaxDiscover.swift`, `Cov` = `rekordboxCoverage.cjs`, `Steps` = `rekordboxMaxSteps.cjs`.

| § | Requirement | Status | Where | Missing or note |
|---|---|---|---|---|
| 03 | Separate maximum mode | Done | Default of `launch_logging.command`; `MAXIMUM_ARGS` | |
| 04 | Enhanced activation lifecycle, 16 points | Done | `Max` Activation, `experiment()` | |
| 05 | Manual attribute and combinations | Done for the unsupported path | same | The "combined" phase needs both supported; never exercised |
| 06 | Other activation mechanisms | You | `Steps` | The audit found no other settable activation attribute |
| 07 | Permissions per process | Partly | `hostIdentity`, `processIdentity` | Electron's bundle identifier is not recorded (executable path is). App-side record tested with a stand-in only |
| 08 | All roles and attributes | Done | `Core` readElement | |
| 09 | Explicit unadvertised queries | Done | `Max` queryExplicit | Names outside the list are not asked |
| 10 | Parameterized evaluation | Partly | `Max` ParameterizedEngine | Per-element parameter counts are capped; no automatic re-run for a playlist change within one step |
| 11 | Invalid element recovery | Partly | `Max` Recovery | Window and application roots are re-covered by the next scan, not as their own recovery attempt |
| 12 | Targeted notifications | Partly | `Core` Observer | Delivery is counted by name, not per registration. Browser and deck context is by timestamp |
| 13 | System-wide comparison | Done | `Max` systemHit, focusSample | Both scopes agree on what is Rekordbox's is not yet known |
| 14 | Browser hit testing | Partly; pointer Built | `Max` fineGrid, `Steps` targets | Pointer capture never exercised. One display only available |
| 15 | Relationships | Partly | `Core` Scanner | Only the first route to an element is stored; other routes show in attribute references |
| 16 | VoiceOver | You, Built | `Steps` voiceover phase | |
| 17 | Accessibility Inspector | You, Built | `Steps` | Needs Xcode installed |
| 18 | Full Keyboard Access | You, Built | `Steps` | |
| 19 | Rekordbox configurations | You, Built | `Steps` layouts | Pointer targets repeated for Export mode only |
| 20 | Launch orders | Partly | `Steps`, `arm` | Arming across a restart verified. STAGELESS-first and STAGELESS-restart are separate recordings |
| 21 | Recording | Done, structure adapted | `Writer` | Records are labelled by configuration instead of one folder each |
| 22 | Coverage reporting | Partly | `Cov` | Changes to existing elements are counted, not listed |
| 23 | Missing data matrix, 33 items | Partly | `Cov` ITEMS | Deck states have no automatic test; two statuses are never assigned automatically |
| 24 | Performance and safety | Partly | | Traversal cut by a limit is not resumed. Rekordbox's resource use is not measured |
| 25 | Restrictions | Done | tests | |
| 26 | Automated tests, build, packaging | Done | `rekordboxDiscovery.test.cjs` | See Validation in the README for what no test covers |
| 27 | Deliverables | Done | this folder | |
| 28 | Every audit gap handled | See below | | |

## Audit gaps

| Audit item | Disposition |
|---|---|
| 01 Enhanced flag off | Implemented, awaiting session |
| 02 Manual attribute never queried | Implemented, awaiting session |
| 03 Parameterized incomplete | Implemented |
| 04 Invalid elements | Implemented |
| 05 No observers on controls | Implemented |
| 06 Unadvertised queries and failures unrecorded | Implemented |
| 07 No system-wide inspection | Implemented |
| 08 Report discarded row groups | Corrected |
| 09 Coarse hit-test grid | Implemented |
| 10 VoiceOver | Manual step |
| 11 Accessibility Inspector | Manual step, needs Xcode |
| 12 Full Keyboard Access | Manual step |
| 13 Permissions | Partly implemented (see §07) |
| 14 Configurations | Manual steps |
| 15 Launch orders | Implemented and manual |
| A1 Rows exposed as groups | Report corrected |
| A2 Drag windows | Full read on creation; movement kept at up to 30 per second |
| A3 Track-list focus | Focus recorded and the focused element watched |
| A4 Notifications gated on VoiceOver | Manual step |
| A5 to A8 | Corrected |
| A9 Track Information panel | Manual step |
| A10 Announcements | Registered; needs VoiceOver |

No audit item was demonstrated unsupported or technically unavailable. That needs the Rekordbox session.

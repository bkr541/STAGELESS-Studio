# Unresolved accessibility mechanisms

Everything still to be activated, implemented or tested before concluding that Accessibility cannot supply the missing data. "Chance of new text" is a judgement (inferred), not a measurement.

## Needs implementation only

| ID | Mechanism | Chance of new text | Other possible gain |
|---|---|---|---|
| U1 | Parameterized queries on every browser element, repeated on change | Low | Definitive negative |
| U2 | Direct queries of the full attribute list, recording error codes | Low | Definitive negative |
| U3 | Read-only query of `AXManualAccessibility` | Very low | Closes the question |
| U4 | Observers on the track list, row groups and new windows | None | Selection or focus events |
| U5 | Fine hit-test grid over the browser | Low | Row geometry |
| U6 | System-wide hit test and focused element | Low | Cross-check |
| U7 | Capture drag windows at creation, with unthrottled movement | None | Load source row and target deck |
| U8 | Row groups tracked over time against loads and scrolling | None | Visible row index of a loaded track |

## Needs an action in Rekordbox (no settings change)

| ID | State to open | Chance of new text |
|---|---|---|
| R1 | Track Information panel | **Best available** |
| R2 | Search field with typed text | Good for the search text itself |
| R3 | Right-click menu on a track | Commands are likely; track data unlikely |
| R4 | Hover over truncated browser cells | Low: no tooltip text was captured on 12-04 |
| R5 | Export mode | Unknown: different screen parts |
| R6 | 2Deck Vertical, 4Deck, enlarged browser, Split Screen | Low |
| R7 | Playlist folders, other library types, sort changes | Low |
| R8 | Physical controller connected | None expected; confirms behaviour in real use |

## Needs a configuration change (pending approval)

| ID | Change | Chance of new text | Other possible gain |
|---|---|---|---|
| C1 | VoiceOver on | Low but unknown | **Change and selection notifications** |
| C2 | Set `AXEnhancedUserInterface` true | Very low | Closes the question |
| C3 | Full Keyboard Access on | Very low | Row focus |
| C4 | Accessibility Inspector | Very low | Independent confirmation |

## Needs a different launch order

| ID | Order |
|---|---|
| L1 | STAGELESS before Rekordbox |
| L2 | Rekordbox started with VoiceOver already on |
| L3 | Rekordbox restarted during a session |
| L4 | Enhanced flag set before, then after, first discovery |

## Open questions this audit could not answer

- What the current live values of the activation attributes are.
- Why focus notifications arrived although JUCE's source gates them.
- Which JUCE version and local changes Rekordbox uses.
- Whether Rekordbox itself detects VoiceOver and labels its rows differently.
- Whether discovery affects Rekordbox's audio or interface.
- What the STAGELESS Dev and packaged applications' permission entries are.

# Recommended activation plan

Nothing here has been done. Each step changes one thing so a result can be attributed. Do none of it during a real performance.

## Stage 1: fix the instrument

| # | Change | Fixes |
|---|---|---|
| 1 | Evaluate parameterized attributes per element, always for browser elements, again when frame or children change; log every skip | A5 |
| 2 | Probe the full attribute list, including `AXManualAccessibility`, and record every error code | A7, U2, U3 |
| 3 | Drop hit-test roots that return `-25202`; count dead elements separately | A6 |
| 4 | Observe new windows, the track list, row groups and text areas | U4 |
| 5 | On a 907x42 window: record it immediately, with unthrottled movement | U7 |
| 6 | One-off command for a 12-point grid over the browser, application and system-wide, keeping Rekordbox results only | U5, U6 |
| 7 | Record VoiceOver preference, Full Keyboard Access, `AXEnhancedUserInterface` and trust state at session start and end | 10, 12, 13 |
| 8 | Report rows exposed as groups; remove the false rows | A8 |
| 9 | Add a marker command so each manual step is timestamped | Attribution |

## Stage 2: baseline, nothing changed

VoiceOver off, Rekordbox already running. Wait 20 s after each step and mark it.

1. Select a USB playlist; click a track once; point at it for 3 s.
2. **Open the Track Information panel** with a track selected. Select a different track.
3. Type in the search field; clear it.
4. Right-click a track and read the menu; close it.
5. Sort by two columns.
6. Scroll the list by one page.
7. Drag a track to a deck; then load one another way (menu or key).
8. Expand a playlist folder, if one exists.
9. Switch to Export mode and back.
10. Try one other layout (4Deck Horizontal).

## Stage 3: VoiceOver

1. With Rekordbox still running, turn VoiceOver on.
2. Repeat steps 1 to 7 of stage 2.
3. Quit and relaunch Rekordbox with VoiceOver on; repeat steps 1 and 2.
4. With VoiceOver, move its cursor to a track row, a playlist, a deck and a MASTER button, and write down what it says.
5. Turn VoiceOver off.

Compare: new titles or values, new roles, selection and value notifications.

## Stage 4: enhanced flag (needs approval, writes to Rekordbox)

1. Scan. Set `AXEnhancedUserInterface` true. Scan. Set it false. Scan.
2. Repeat once from a fresh Rekordbox launch, setting it before the first scan.

## Stage 5: remaining checks

1. Full Keyboard Access on; arrow through the tree and track list; turn it off.
2. Launch STAGELESS before Rekordbox.
3. A session with the controller.
4. Optional: Accessibility Inspector, once disk space allows Xcode.

## When to stop

Conclude that Accessibility cannot supply an item only when stages 1 to 4 are complete and the item appears in none of them. Then mark it "Unsupported after explicit verification" with the session as evidence.

If stage 2 and stage 3 both show no browser text, the remaining stages are unlikely to change that (inferred), and it is reasonable to start evaluating other sources while finishing them.

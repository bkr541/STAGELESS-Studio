# Missing data verification matrix

All states are for the one tested configuration: 2Deck Horizontal, Performance mode, VoiceOver off. Mechanism codes (U, R, C) are defined in [unresolved-accessibility-mechanisms.md](unresolved-accessibility-mechanisms.md).

"Exhausted" in this table is limited to: advertised attributes, hierarchy traversal and application-level notifications.

| Data | Status | What was found | Exhausted | Not yet exhausted |
|---|---|---|---|---|
| Connected USB device | Incompletely investigated | A "Remove USB Device" button exists; no device name | Attributes, traversal | U1, U2, R1, C1 |
| Device hierarchy | Not exposed in the tested configuration (names); row shapes are exposed | Tree item groups, 21 points high, no text, no indentation | Attributes, traversal | U1, U2, C1 |
| OneLibrary identity | Incompletely investigated | No label or node identified | Attributes | R7, C1 |
| Selected playlist | Exposed but ignored by STAGELESS (count only) | Status line "107 Tracks, ..." for a few seconds; no name, no selected state | Attributes, notifications with VoiceOver off | U4, C1, C3 |
| Playlist hierarchy | Not exposed in the tested configuration | Unlabelled tree groups | Attributes, traversal | U1, U2, C1 |
| Track list rows | Exposed but ignored by STAGELESS | Row groups with positions, no content | Attributes, traversal | U1, U2, U5, C1 |
| Selected track | Incompletely investigated | `AXFocused` false on rows; no selection attribute or event | Attributes | U4, C1, C3 |
| Track filename | Incompletely investigated | Not in any captured value; header "File Name" only | Attributes, traversal, hit test (coarse) | **R1**, U1, U2, C1 |
| Physical file path | Incompletely investigated | Not in any captured value | Same | **R1**, C1 |
| Track or content identifier | Not exposed in the tested configuration | `AXIdentifier` appears on menu items only | Attributes, probe | R1, C1 |
| Loaded track to deck | Successfully extracted (title and artist per deck). Link to a browser row: incompletely investigated | Deck titles exposed; drag windows precede loads | Deck values | U7, U8 |
| Master deck state | Not exposed in the tested configuration | `MASTER` button has a title and no value | Attributes | C1 |
| Actual play or pause state | Not exposed in the tested configuration (inferred by STAGELESS from time) | Button title "Play/Pause", no value | Attributes | C1 |
| Cue state | Not exposed in the tested configuration | Button title only | Attributes | C1 |
| Active loop state | Not exposed in the tested configuration | Time jumps back; loop size button readable | Attributes | C1, U4 |
| Loop boundaries | Not exposed in the tested configuration | None | Attributes | R1, C1 |
| Beat and bar position | Not exposed in the tested configuration | Bar counter is drawn, not an element | Attributes, traversal | C1 |
| Waveform information | Not exposed in the tested configuration | Preview cells are empty groups | Attributes, traversal | C1 |
| Stem state | Not exposed in the tested configuration | Mute buttons have titles only; "ACTIVE STEM" reads `MUTE` | Attributes | C1 |
| Master Tempo state | Not exposed in the tested configuration | Button title `MT` only | Attributes | C1 |
| Quantize state | Not exposed in the tested configuration | Button title `Q` only | Attributes | C1 |
| Search contents | Incompletely investigated | Search was never used; the field did not appear as a text element | Attributes | **R2** |
| Browser sorting and filtering | Incompletely investigated | Column titles, order and widths are readable (exposed but ignored); no sort direction; sort never changed | Headers | R7, C1 |

## Notes

- **No category is classified "Unsupported after explicit verification".** None has been through the untested states.
- The button states are unlikely to appear with any activation: these buttons are not built as toggles that report On or Off, unlike Beat Sync and Key Sync (inferred from JUCE's rule that only checkable elements report one).
- Searching on 12-04 data for on-screen playlist names and `.wav` or `.mp3` found nothing.

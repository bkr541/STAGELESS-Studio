# Accessibility capability inventory

"Exhausted" means exercised across the tested configuration with the result recorded. It does not cover untested layouts, VoiceOver-on or other states.

## 1. Apple APIs (official)

| API | Used | Exhausted | Note |
|---|---|---|---|
| `AXUIElementCreateApplication` | Yes | Yes | |
| `AXUIElementCreateSystemWide` | Timeout only | **No** | No system-wide queries |
| `CopyAttributeNames` / `CopyAttributeValue` / `CopyMultipleAttributeValues` | Yes | Yes for advertised names | |
| `GetAttributeValueCount` / `CopyAttributeValues` | Yes | Yes | No list was long enough to page twice |
| `IsAttributeSettable` | Yes | Partly | Once per role and attribute |
| `CopyParameterizedAttributeNames` | Yes | Yes | |
| `CopyParameterizedAttributeValue` | Yes | **No** | Capped at 5 per role and attribute |
| `CopyActionNames` / `CopyActionDescription` | Yes | Yes | Actions never performed |
| `CopyElementAtPosition` | Application only | **No** | 48-point grid; no system-wide |
| `AXObserverCreate` / `AddNotification` | Yes | **No** | Application and first window only |
| `AXIsProcessTrusted` | Yes | Yes | |
| `AXUIElementGetPid` | Yes | Yes | |
| `AXUIElementSetAttributeValue` | **Never** | Not applicable | Writes; excluded by design |
| `AXUIElementPerformAction`, `PostKeyboardEvent` | **Never** | Not applicable | Excluded by design |

## 2. Framework behaviour (JUCE; sourced from its public source)

| Behaviour | Consequence |
|---|---|
| Elements come from components, titles from component properties | Painted text is not exposed |
| "Ignored" components are left out of child lists | No client can reach them |
| Table selectors only with a table interface; cell selectors only with a cell interface; text selectors only with a text interface | Plain groups refuse them |
| Value, selection, title, text, layout and announcement notifications only when VoiceOver's preference is on | Silent for our observer on 12-04 |
| Role mapping: table and list to `AXOutline`, row to `AXRow`, unspecified and group to `AXGroup` | Rekordbox rows report as `AXGroup`, so they are not standard table rows (inferred) |
| `accessibilityCellForColumn:row:` not implemented | `AXCellForColumnAndRow` not available |

## 3. Undocumented or framework-specific attributes

| Attribute | Origin | State |
|---|---|---|
| `AXEnhancedUserInterface` | Not in Apple's headers; set by assistive software | Present, false, settable; never set |
| `AXManualAccessibility` | Electron | Never queried; not applicable to JUCE (inferred) |
| `AXReplaceRangeWithText` | Advertised by macOS; not in the headers; modifies text | Never executed |
| `AXDOMIdentifier`, `AXDOMClassList` | Web content | Probed; no value |

## 4. Attributes you asked about

"Yes" under queried means the reader asks even when the name is not advertised. "Only where advertised" means it is never forced. A failed probe leaves no record.

| Attribute | Apple SDK | Queried by the reader | Advertised on 12-04 (roles) | Non-empty values | In JUCE macOS layer |
|---|---|---|---|---|---|
| AXRows | In Apple headers | Yes: advertised, or probed directly | no | 0 | yes |
| AXVisibleRows | In Apple headers | Yes: advertised, or probed directly | no | 0 | no |
| AXSelectedRows | In Apple headers | Yes: advertised, or probed directly | no | 0 | yes |
| AXColumns | In Apple headers | Yes: advertised, or probed directly | no | 0 | no |
| AXVisibleColumns | In Apple headers | **Never** | no | 0 | no |
| AXSelectedColumns | In Apple headers | **Never** | no | 0 | no |
| AXCells | **Not in the HIServices headers** | **Never** | no | 0 | no |
| AXSelectedCells | In Apple headers | **Never** | no | 0 | no |
| AXContents | In Apple headers | Yes: advertised, or probed directly | no | 0 | no |
| AXSelectedChildren | In Apple headers | Only where advertised | Menu, MenuBar, Window | 1 | yes |
| AXVisibleChildren | In Apple headers | Yes: advertised, or probed directly | Menu, MenuBar | 1 | no |
| AXLinkedUIElements | In Apple headers | **Never** | no | 0 | no |
| AXChildrenInNavigationOrder | **Not in the HIServices headers** | Only where advertised | Application, Button, Group, Image, MenuItem, PopUpButton, RadioButton, ScrollBar, Slider, StaticText, TextArea, Window | 253 | yes |
| AXRowCount | In Apple headers | **Never** | no | 0 | yes |
| AXColumnCount | In Apple headers | **Never** | no | 0 | yes |
| AXHeader | In Apple headers | Yes: advertised, or probed directly | no | 0 | yes |
| AXRowHeaderUIElements | In Apple headers | **Never** | no | 0 | no |
| AXColumnHeaderUIElements | In Apple headers | **Never** | no | 0 | no |
| AXDisclosedRows | In Apple headers | Only where advertised | Button, Group, Image, MenuItem, PopUpButton, RadioButton, ScrollBar, Slider, StaticText, TextArea, Window | 0 | yes |
| AXDisclosedByRow | In Apple headers | **Never** | no | 0 | no |
| AXDisclosureLevel | In Apple headers | **Never** | no | 0 | yes |
| AXIndex | In Apple headers | **Never** | no | 0 | yes |
| AXRowIndexRange | In Apple headers | **Never** | no | 0 | yes |
| AXColumnIndexRange | In Apple headers | **Never** | no | 0 | yes |
| AXIdentifier | In Apple headers | Yes: advertised, or probed directly | MenuItem | 122 | no |
| AXURL | In Apple headers | Yes: advertised, or probed directly | no | 0 | no |
| AXDocument | In Apple headers | Yes: advertised, or probed directly | Window | 0 | no |
| AXFilename | In Apple headers | Yes: advertised, or probed directly | no | 0 | no |

## 5. Parameterized attributes

| Attribute | Advertised on (elements) | Evaluated | Succeeded | Failed or skipped | Reason |
|---|---|---|---|---|---|
| AXStringForRange | 817 | 1 | 1 | 54 skipped | No character count |
| AXAttributedStringForRange | 817 | 1 | 1 | 54 skipped | No character count |
| AXBoundsForRange | 817 | 1 | 1 | 54 skipped | No character count |
| AXLineForIndex | 817 | 1 | 1 | 54 skipped | No characters |
| AXRangeForIndex | 817 | 1 | 1 | 54 skipped | No characters |
| AXRangeForLine | 817 | 55 | 5 | 50 failed | `-25212` no value |
| AXRangeForPosition | 817 | 55 | 4 | 51 failed | `-25212` no value |
| AXStyleRangeForIndex | 3 | 5 | 5 | | |
| AXRTFForRange | 3 | 5 | 5 | | |
| AXCellForColumnAndRow | 0 | 0 | 0 | | Never advertised |
| AXReplaceRangeWithText | 1,037 | 0 | 0 | 71 skipped | Modifies; correctly not run |

- **Could valid parameters have come from elsewhere?** For elements with a string value, its length could bound a range. Their text is already read as the value, so nothing new is expected. Rows have neither value nor character count.
- **Overlooked attributes?** The ten above are every parameterized name Rekordbox advertised. `AXLayoutPointForScreenPoint` and similar were not advertised.
- **Once per element?** Less than that: 5 per role and attribute for the whole session.
- **Repeated on change?** No.
- **Browser coverage?** 1 of 257 browser groups, no row group.

## 6. Notifications

| Notification | Registered (app and first window) | Received on 12-04 |
|---|---|---|
| AXSelectedChildrenChanged | Yes | 0 |
| AXSelectedRowsChanged | Yes | 0 |
| AXSelectedCellsChanged | Yes | 0 |
| AXSelectedTextChanged | Yes | 0 |
| AXFocusedUIElementChanged | Yes | 19 |
| AXValueChanged | Yes | 1 |
| AXCreated | Yes | 55 |
| AXLayoutChanged | Yes | 0 |
| AXRowCountChanged | Yes | 0 |
| AXUIElementDestroyed | Yes | 911 |

All ten are defined in Apple's headers. A successful registration does not mean Rekordbox posts the event.

## 7. Exhausted for the tested configuration (VoiceOver off)

- Advertised attributes on every reachable element.
- Hierarchy traversal through every element reference.
- Action names and descriptions.
- Window and menu discovery.
- Application-scoped focused element and window.

## 8. Not applicable

- `AXManualAccessibility` as an activation switch (Electron only; inferred).
- Table cell lookup (`AXCellForColumnAndRow`) on a JUCE application (sourced).
- Process memory, code injection, screen recognition and file monitoring: not accessibility mechanisms, and outside this audit.

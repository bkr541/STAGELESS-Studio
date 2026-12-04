# macOS Accessibility configuration

Observed read-only on 2026-12-04, about 2:30 AM, after the test session. Nothing was changed. Settings during the test itself are known only where the artifacts show them.

## System

| Item | Value | How read |
|---|---|---|
| macOS | 26.6.2 (25G83) | `sw_vers` |
| VoiceOver | Not running | `pgrep` |
| `voiceOverOnOffKey` | Absent (JUCE treats that as off) | `defaults read com.apple.universalaccess` |
| `VoiceOverTouchEnabled` | 0 | `defaults read com.apple.Accessibility` |
| `AccessibilityEnabled` | 0 | same |
| `ApplicationAccessibilityEnabled` | 0 | same |
| `FullKeyboardAccessEnabled` | 0 | same |
| `AppleKeyboardUIMode` | Absent (default) | `defaults read -g` |
| Accessibility Inspector | Not found; no Xcode installed | file search, `xcode-select -p` |
| Displays | One, 1728x1117 points | `diagnostics/capture-performance.jsonl` |

The meaning of `AccessibilityEnabled` and `ApplicationAccessibilityEnabled` is not documented by Apple; they are recorded here without interpretation.

## Permissions

| Process | Accessibility trust | Basis |
|---|---|---|
| `rbax` (live reader) | Trusted during the test | It returned window data |
| `rbax-discover` | Trusted during the test | Same; no permission-missing record |
| Responsible application for both | Probably Terminal | `launch_logging.command` was run there, and an earlier prompt named Terminal (inferred) |
| The audit's own shell | Trusted | `rbax check` returned `"accessibility": true`; this reflects the editor's grant, not Terminal's |
| STAGELESS Studio Dev (Electron 43.1.0) | Not directly verified | Permission database unreadable |
| Packaged STAGELESS build | Unknown | None installed in `/Applications` |
| Permission database (system and user) | Unreadable: authorization denied | `sqlite3 -readonly`; no workaround attempted |

## Signing

| Binary | Signature |
|---|---|
| `native/rekordbox/link/bin/rbax` | ad-hoc, identifier `rbax` |
| `native/rekordbox/link/bin/rbax-discover` | ad-hoc, identifier `rbax-discover` |
| `STAGELESS Dev.app` | ad-hoc, identifier `Electron` |
| `rekordbox.app` | team `6BRHGXQ6VU`, hardened runtime |

## What other permissions do and do not do

Accessibility trust is the permission that governs these calls. Screen Recording (used by the screenshot loop), Full Disk Access, Input Monitoring and Automation are not expected to add accessibility attributes (inferred; none was tested). Do not grant them for this purpose.

## Running processes at audit time

STAGELESS (development) was running with `rbax`. Rekordbox was not running, so **no live attribute value could be checked**.

## Rekordbox application

| Item | Value |
|---|---|
| Version | 7.3.0.0379 |
| Framework | JUCE v8 (version string and `JUCEAccessibilityElement_` class in the binary) |
| Also linked | Cocoa, AppKit, WebKit |
| Strings present | `voiceOverOnOffKey`, `com.apple.universalaccess`, `accessibilityRows`, `accessibilitySelectedRows`, `Offscreen Row`, `accessibilityDisclosureLevel` |
| Strings absent | `AXEnhanced`, `AXManual`, `accessibilityCellForColumn` |

These come from reading the application file on disk for specific names. Process memory was not read. A string being present does not prove how it is used.

## Configuration changes pending for the next test

| Change | Where | Undo |
|---|---|---|
| Turn VoiceOver on | System Settings, Accessibility, VoiceOver (or Command-F5) | Same switch |
| Turn Full Keyboard Access on | System Settings, Accessibility, Keyboard | Same switch |
| Set `AXEnhancedUserInterface` to true on Rekordbox | A purpose-built test tool; writes to Rekordbox, needs explicit approval | Set back to false, or restart Rekordbox |
| Install Xcode for Accessibility Inspector (optional) | App Store; likely needs more disk space than is free (inferred) | Remove Xcode |

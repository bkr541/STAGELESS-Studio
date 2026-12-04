# STAGELESS Link: macOS Accessibility capability audit

Independent verification of findings raised about the 2026-12-04 session, covering the source code, the recorded artifacts, this Mac's configuration and the framework Rekordbox is built with. Read-only: no source, setting or Rekordbox change.

## Answer

**No. We have not exhausted the relevant macOS Accessibility mechanisms.**

The earlier conclusion that the browser cannot be read was premature in how firmly it was put:

- Browser rows **are** exposed, as empty groups. The earlier analysis said there were none.
- No browser row was ever sent a parameterized query.
- VoiceOver, which switches on most of Rekordbox's notifications, was never tried.
- The Track Information panel and search field were never opened.

It remains **likely** that the names painted in the track list are not available at all (inferred): the rows have no title, value or children, and the framework only describes component properties, not drawn text.

## Corrections to earlier documents

| Earlier statement | Correction |
|---|---|
| "No table, outline, list or row element was found" | Row-shaped groups exist for tracks, tree items and related tracks |
| "Grid hit tests over the browser returned only generic groups" | They mostly returned one panel-sized group; rows were reached through the child list |
| Automatic report: track rows "Not exposed" | The report ignores rows exposed as groups |

## Documents

| Document | Contents |
|---|---|
| [independent-verification.md](independent-verification.md) | Findings 01 to 16 with verdicts and evidence |
| [macos-configuration.md](macos-configuration.md) | Observed settings, permissions, signing, pending changes |
| [accessibility-capability-inventory.md](accessibility-capability-inventory.md) | APIs, attributes, parameterized attributes, notifications |
| [source-code-restrictions.md](source-code-restrictions.md) | Every exclusion, limit and loss point |
| [unresolved-accessibility-mechanisms.md](unresolved-accessibility-mechanisms.md) | What is left to activate, build or test |
| [missing-data-verification-matrix.md](missing-data-verification-matrix.md) | Status of each missing data item |
| [recommended-activation-plan.md](recommended-activation-plan.md) | Ordered next test |

## Limits of this audit

- Rekordbox was not running, so no live value was checked.
- The permission database could not be read.
- JUCE behaviour comes from its public source, not Rekordbox's exact build.
- Automated tests were not run.
- The audit scripts are in `../analysis/scripts/audit/` (local only, not in git).

# Rekordbox test session checklist

The guide script prompts every step. This list is for preparation and for knowing what is coming.

## Before

- [ ] Not on a show day or during a performance. Allow well over an hour (estimate; never timed against Rekordbox)
- [ ] Quit STAGELESS completely (Cmd+Q)
- [ ] At least 5 GB free
- [ ] Close private windows: screenshots capture the screen and discovery records all of Rekordbox's text
- [ ] Rekordbox open: Performance mode, 2Deck Horizontal, USB connected, a playlist selected, one track on Deck 1
- [ ] VoiceOver off, Full Keyboard Access off. Learn Command-F5 (VoiceOver on and off)
- [ ] STAGELESS Integration on

## Start

One command:

```
cd "<STAGELESS Studio folder>"
./launch_logging.command
```

It builds the readers, starts STAGELESS, and opens the test guide in a second Terminal window. When you quit STAGELESS it builds the reports and runs the coverage check.

Accept the Accessibility and Screen Recording prompts if shown. To grant Accessibility by hand: System Settings → Privacy & Security → Accessibility, and enable the application the prompt names (Terminal last time).

Put the guide's window where it does not cover Rekordbox's browser. In the guide: Return does a step, `s` skips it, `q` quits (run again to continue).

## Do a two-minute dry run first

- [ ] Do "Starting state", "Baseline browser", the typed questions and the first two pointer targets
- [ ] Both pointer targets say `captured`. If neither does, stop and report it: pointer capture has never been exercised

## Phases

- [ ] **Baseline:** browser, typed ground truth, pointer targets, Track Information, search, context menu, sort, filter, scroll, two ways of loading, play/cue/loop, toggles, notes on deck state
- [ ] **Activation:** leave Track Information open and text in the search field; hands off until it finishes
- [ ] **VoiceOver:** on, repeat browser steps, VoiceOver cursor, write what it says, with the enhanced flag, Rekordbox relaunched under VoiceOver, off
- [ ] **Full Keyboard Access:** on, tree, tracks and cells, search and controls, off
- [ ] **Accessibility Inspector:** only with Xcode installed; otherwise skip
- [ ] **Layouts:** 2Deck Vertical, 4Deck both, enlarged browser, Split Screen, Collection, OneLibrary, Device Library, folders, Related Tracks, Export mode, controller
- [ ] **Lifecycle:** flag armed, restart Rekordbox, restore, restart again

Type exactly what is on screen when asked. The data matrix searches the capture for those strings.

## Finish

- [ ] VoiceOver, Full Keyboard Access and Inspector back to how they were
- [ ] Quit STAGELESS with Cmd+Q and wait for the reports and "Coverage check PASSED" or "FAILED"
- [ ] Tell me the session folder name

## Optional separate recordings

- [ ] STAGELESS started before Rekordbox: `./launch_logging.command --phase baseline`, then start Rekordbox
- [ ] STAGELESS restarted while Rekordbox keeps running: `./launch_logging.command --phase baseline`

## If something goes wrong

| Problem | Action |
|---|---|
| Rekordbox behaves oddly after an activation step | Restart Rekordbox; the attribute resets |
| "Could not restore" | Same |
| "Recording has stopped writing" | Free disk space, quit STAGELESS, start again |
| The guide says the reader did not answer | Check Integration is on and recording is not paused |

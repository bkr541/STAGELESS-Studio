'use strict'

/**
 * The controlled Maximum Accessibility Discovery test, step by step. scripts/rekordbox-max-guide.mjs walks through it and the coverage report
 * uses the step ids to know what was and was not exercised.
 *
 * kinds: capture (act, then a deep capture after `delay` seconds) · point (hold the pointer over each target) · ask (type what is on
 * screen, used to search the capture) · findings (type what a person saw or heard) · manual (change a setting, verified by the reader)
 * experiment (the activation experiment) · enable / arm / restore (hold an activation attribute)
 */

const NO_PERFORMANCE = 'Not during a performance.'

const BROWSER_TARGETS = [
  ['usb-name', 'the USB device name in the tree'],
  ['playlist-folder', 'a playlist or folder name in the tree'],
  ['selected-playlist', 'the selected playlist in the tree'],
  ['track-row', 'an empty part of a track row'],
  ['title-cell', 'a track title cell'],
  ['artist-cell', 'an artist cell (add the Artist column if it is hidden)'],
  ['filename-cell', 'a File Name cell'],
  ['bpm-cell', 'a BPM cell'],
  ['key-cell', 'a Key cell'],
  ['row-number', 'a row number'],
  ['deck-indicator', 'the deck number beside a loaded track'],
  ['selected-track', 'the selected track row'],
  ['search-field', 'the browser search field'],
  ['column-header', 'a column heading'],
  ['related-tracks', 'a row in Related Tracks (open it if closed)'],
]

const capture = (id, phase, config, title, instructions, delay = 12) => ({ id, phase, config, kind: 'capture', title, instructions, delay })

const STEPS = [
  // ── baseline: nothing changed ────────────────────────────────────────────────────────────────────────────────────────────────
  { id: 'start-state', phase: 'baseline', config: 'baseline', kind: 'manual', title: 'Starting state', instructions: `VoiceOver off, Full Keyboard Access off, Accessibility Inspector closed. Rekordbox in Performance mode, 2Deck Horizontal, USB connected, its Open Decks (or any) playlist selected, one track loaded on Deck 1. ${NO_PERFORMANCE}`, expect: { voiceOverRunning: false, fullKeyboardAccess: false } },
  capture('base-browser', 'baseline', 'baseline', 'Baseline browser', 'Click one track in the list once (do not load it). Leave Rekordbox in front.'),
  { id: 'truth', phase: 'baseline', config: 'baseline', kind: 'ask', title: 'What is on screen (typed exactly, so the capture can be searched for it)', questions: [
    ['usb-name', 'USB device name'], ['playlist-name', 'selected playlist name'], ['visible-track', 'title of a visible track that is NOT loaded'],
    ['filename', 'file name of that track, with extension (from the File Name column)'], ['loaded-track', 'title of the track loaded on Deck 1'],
  ] },
  { id: 'base-point', phase: 'baseline', config: 'baseline', kind: 'point', title: 'Point at browser items', instructions: 'For each item, move the pointer over it and hold still until the guide moves on. Keep this Terminal window from covering Rekordbox.', targets: BROWSER_TARGETS },
  capture('base-track-info', 'baseline', 'baseline', 'Track Information panel', 'Open the Track Information panel (the INFO / information button) with a track selected. Leave it open.', 15),
  { id: 'truth-path', phase: 'baseline', config: 'baseline', kind: 'ask', title: 'From the Track Information panel', questions: [['file-path', 'full file path or folder shown in the panel (blank if none is shown)']] },
  { id: 'base-info-point', phase: 'baseline', config: 'baseline', kind: 'point', title: 'Point inside Track Information', instructions: 'Hold the pointer over each.', targets: [['info-title', 'the title in the panel'], ['info-filename', 'the file name or location in the panel'], ['info-comment', 'any other field in the panel']] },
  capture('base-info-other', 'baseline', 'baseline', 'Track Information, second track', 'Select a different track while the panel stays open.'),
  capture('base-search', 'baseline', 'baseline', 'Search', 'Click the search field and type three or four letters of a track. Leave the results showing.', 15),
  { id: 'truth-search', phase: 'baseline', config: 'baseline', kind: 'ask', title: 'Search text', questions: [['search-text', 'the text you typed in the search field']] },
  capture('base-context-menu', 'baseline', 'baseline', 'Track context menu', 'Clear the search, right-click a track and LEAVE THE MENU OPEN until the guide beeps.', 8),
  capture('base-sort', 'baseline', 'baseline', 'Sorting', 'Close the menu. Click the BPM column heading, then leave it sorted.'),
  capture('base-filter', 'baseline', 'baseline', 'Filtering', 'Turn on the track filter (or a category filter), then leave it.'),
  capture('base-scroll', 'baseline', 'baseline', 'Scrolled list', 'Turn the filter off and scroll the track list by one page.'),
  capture('base-load-drag', 'baseline', 'baseline', 'Load by drag', 'Drag a different track onto Deck 2.', 15),
  capture('base-load-other', 'baseline', 'baseline', 'Load another way', 'Load a track to Deck 1 with a key, a menu command or double-click instead of dragging.', 15),
  capture('base-transport', 'baseline', 'baseline', 'Play, cue and loop', 'On Deck 1: press play, set a hot cue, switch a 4-beat loop on. Leave it looping.', 20),
  capture('base-toggles', 'baseline', 'baseline', 'Toggles', 'Press MASTER on the other deck, turn MT and Q on or off, mute one stem. Note what you changed.', 20),
  { id: 'base-state-notes', phase: 'baseline', config: 'baseline', kind: 'findings', title: 'Current deck state', prompt: 'Write which deck is MASTER, which is playing, loop on/off, MT, Q and muted stems right now', findingKind: 'deck-state' },

  // ── activation experiment ────────────────────────────────────────────────────────────────────────────────────────────────────
  { id: 'activation', phase: 'activation', config: 'activation', kind: 'experiment', title: 'Activation experiment', instructions: `Leave the Track Information panel open with a track selected, and type something in the search field. The reader scans, turns on each activation attribute Rekordbox supports, scans again, and restores it. Takes several minutes. Do not touch Rekordbox. ${NO_PERFORMANCE}` },

  // ── VoiceOver ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  { id: 'vo-on', phase: 'voiceover', config: 'voiceover', kind: 'manual', title: 'Turn VoiceOver on', instructions: 'System Settings → Accessibility → VoiceOver → on (or press Command-F5). Control-Option keys drive it; Command-F5 turns it off again.', expect: { voiceOverRunning: true } },
  capture('vo-browser', 'voiceover', 'voiceover', 'Browser with VoiceOver', 'Bring Rekordbox to the front and click one track.', 20),
  { id: 'vo-point', phase: 'voiceover', config: 'voiceover', kind: 'point', title: 'Point with VoiceOver on', instructions: 'Hold the pointer over each.', targets: BROWSER_TARGETS },
  capture('vo-select', 'voiceover', 'voiceover', 'Selection changes with VoiceOver', 'Select another playlist, then Open Decks again, then click two different tracks, with a couple of seconds between.', 25),
  capture('vo-load', 'voiceover', 'voiceover', 'Load with VoiceOver', 'Load a track to Deck 2.', 18),
  capture('vo-track-info', 'voiceover', 'voiceover', 'Track Information with VoiceOver', 'Open or keep open the Track Information panel with a track selected.', 18),
  capture('vo-cursor', 'voiceover', 'voiceover', 'VoiceOver cursor', 'Move the VoiceOver cursor (Control-Option-arrows) over a track row, a playlist, the USB name, a deck and a MASTER button. Listen to what it says.', 90),
  { id: 'vo-findings', phase: 'voiceover', config: 'voiceover', kind: 'findings', title: 'What VoiceOver said', findingKind: 'voiceover', prompts: [
    'Track row: what did VoiceOver say?', 'Playlist name?', 'File name?', 'USB device name?', 'Deck assignment indicator?', 'Selected track?', 'Deck controls (MASTER, play)?',
  ] },
  { id: 'vo-enhanced-on', phase: 'voiceover', config: 'voiceover-enhanced', kind: 'enable', attribute: 'AXEnhancedUserInterface', title: 'VoiceOver plus the enhanced attribute' },
  capture('vo-enhanced-browser', 'voiceover', 'voiceover-enhanced', 'Browser, VoiceOver and enhanced', 'Click one track.', 18),
  { id: 'vo-enhanced-off', phase: 'voiceover', config: 'voiceover', kind: 'restore', title: 'Restore the attribute' },
  { id: 'vo-before-launch', phase: 'voiceover', config: 'voiceover-before-launch', kind: 'manual', title: 'VoiceOver on BEFORE Rekordbox starts', instructions: 'With VoiceOver still on, quit Rekordbox, wait five seconds, start it again, wait until the browser shows, select the playlist.', expect: { voiceOverRunning: true } },
  capture('vo-before-browser', 'voiceover', 'voiceover-before-launch', 'Browser after launching under VoiceOver', 'Click one track.', 20),
  { id: 'vo-off', phase: 'voiceover', config: 'after-voiceover', kind: 'manual', title: 'Turn VoiceOver off', instructions: 'Command-F5 (or the same switch). Restore it to how it was before the test.', expect: { voiceOverRunning: false } },

  // ── Full Keyboard Access ─────────────────────────────────────────────────────────────────────────────────────────────────────
  { id: 'fka-on', phase: 'full-keyboard-access', config: 'full-keyboard-access', kind: 'manual', title: 'Turn Full Keyboard Access on', instructions: 'System Settings → Accessibility → Keyboard → Full Keyboard Access → on.', expect: { fullKeyboardAccess: true } },
  capture('fka-hierarchy', 'full-keyboard-access', 'full-keyboard-access', 'Keyboard through the device tree', 'Use Tab and arrows to move through the USB hierarchy and playlist folders. Stop on a playlist.', 30),
  capture('fka-tracks', 'full-keyboard-access', 'full-keyboard-access', 'Keyboard through tracks and cells', 'Tab to the track list; arrow down several rows and across cells. Stop on a track.', 30),
  capture('fka-controls', 'full-keyboard-access', 'full-keyboard-access', 'Keyboard to search and deck controls', 'Tab to the search field, then to a deck control. Do not press it.', 30),
  { id: 'fka-findings', phase: 'full-keyboard-access', config: 'full-keyboard-access', kind: 'findings', title: 'Where the focus ring appeared', findingKind: 'full-keyboard-access', prompts: ['What could the focus ring reach (tree, rows, cells, search, deck controls)?'] },
  { id: 'fka-off', phase: 'full-keyboard-access', config: 'after-full-keyboard-access', kind: 'manual', title: 'Turn Full Keyboard Access off', instructions: 'Same switch, off.', expect: { fullKeyboardAccess: false } },

  // ── Apple Accessibility Inspector ────────────────────────────────────────────────────────────────────────────────────────────
  { id: 'inspector-open', phase: 'accessibility-inspector', config: 'accessibility-inspector', kind: 'manual', title: 'Open Accessibility Inspector (needs Xcode; skip if not installed)', instructions: 'Xcode → Open Developer Tool → Accessibility Inspector. Choose rekordbox in its target menu and use its pointer (crosshair) button.', expect: { accessibilityInspectorRunning: true } },
  capture('inspector-browser', 'accessibility-inspector', 'accessibility-inspector', 'Scan while Inspector is active', 'Inspect the main window and a track row with the Inspector.', 45),
  { id: 'inspector-findings', phase: 'accessibility-inspector', config: 'accessibility-inspector', kind: 'findings', title: 'What Accessibility Inspector showed (role, title, value)', findingKind: 'accessibility-inspector', prompts: [
    'Application', 'Main window', 'Playlist tree', 'USB device labels', 'Browser rows', 'Track metadata cells', 'File name column', 'Loaded deck indicators', 'Track Information panel', 'Performance controls',
  ] },
  { id: 'inspector-before-launch', phase: 'accessibility-inspector', config: 'inspector-before-launch', kind: 'manual', title: 'Inspector active BEFORE Rekordbox starts', instructions: 'Keep the Inspector open, quit Rekordbox, start it again, select the playlist, point the Inspector at a row.', expect: { accessibilityInspectorRunning: true } },
  capture('inspector-before-browser', 'accessibility-inspector', 'inspector-before-launch', 'Browser after launching under Inspector', 'Click one track.', 20),
  { id: 'inspector-close', phase: 'accessibility-inspector', config: 'after-inspector', kind: 'manual', title: 'Close Accessibility Inspector', instructions: 'Quit it.', expect: { accessibilityInspectorRunning: false } },

  // ── Rekordbox configurations ─────────────────────────────────────────────────────────────────────────────────────────────────
  ...[
    ['2deck-vertical', '2Deck Vertical'], ['4deck-horizontal', '4Deck Horizontal'], ['4deck-vertical', '4Deck Vertical'],
    ['enlarged-browser', 'the enlarged (full) browser'], ['split-screen', 'Split Screen browser'], ['local-collection', 'the local Collection'],
    ['onelibrary', 'the USB’s OneLibrary playlists'], ['device-library', 'the USB’s Device Library playlists'], ['playlist-folders', 'an expanded playlist folder'],
    ['related-tracks', 'Related Tracks with results'], ['export-mode', 'Export mode'], ['performance-mode', 'Performance mode again'],
  ].map(([id, name]) => capture(`layout-${id}`, 'layouts', `layout-${id}`, `Configuration: ${name}`, `Switch to ${name}, select a track, leave it showing. Skip if it is not available.`, 30)),
  { id: 'layout-point-export', phase: 'layouts', config: 'layout-export-mode', kind: 'point', title: 'Point at items in Export mode', instructions: 'Switch to Export mode, then hold the pointer over each.', targets: BROWSER_TARGETS.slice(0, 10) },
  capture('layout-controller', 'layouts', 'layout-controller', 'Physical controller', 'Connect the controller, load a track from it and press play. Skip if none is available.', 30),

  // ── activation and launch order ──────────────────────────────────────────────────────────────────────────────────────────────
  { id: 'arm-enhanced', phase: 'lifecycle', config: 'enhanced-before-first-scan', kind: 'arm', attribute: 'AXEnhancedUserInterface', title: 'Enable the attribute before the first scan of a new Rekordbox' },
  { id: 'restart-rekordbox', phase: 'lifecycle', config: 'enhanced-before-first-scan', kind: 'manual', title: 'Restart Rekordbox', instructions: `Quit Rekordbox, start it again and select the playlist. ${NO_PERFORMANCE}` },
  capture('lifecycle-armed', 'lifecycle', 'enhanced-before-first-scan', 'After restart with the attribute armed', 'Click one track.', 20),
  { id: 'lifecycle-restore', phase: 'lifecycle', config: 'restart-after-activation', kind: 'restore', title: 'Restore the attribute' },
  { id: 'restart-again', phase: 'lifecycle', config: 'restart-after-activation', kind: 'manual', title: 'Restart Rekordbox after activation', instructions: 'Quit and start Rekordbox once more.' },
  capture('lifecycle-after-restart', 'lifecycle', 'restart-after-activation', 'Attached to the restarted Rekordbox', 'Click one track.', 20),
]

/** Launch orders that need STAGELESS itself restarted: each is its own short recording. */
const SEPARATE_RUNS = [
  { id: 'rekordbox-first', title: 'Rekordbox starts before STAGELESS (discovery attaches to a running process)', how: 'The main test already does this.' },
  { id: 'stageless-first', title: 'STAGELESS starts before Rekordbox', how: 'Quit both. Run ./launch_logging.command --phase baseline, wait for STAGELESS, then start Rekordbox.' },
  { id: 'stageless-restart', title: 'STAGELESS restarts while Rekordbox keeps running', how: 'Leave Rekordbox running. Quit STAGELESS, then run ./launch_logging.command --phase baseline' },
]

const PHASES = [...new Set(STEPS.map(step => step.phase))]

module.exports = { STEPS, PHASES, SEPARATE_RUNS, BROWSER_TARGETS }

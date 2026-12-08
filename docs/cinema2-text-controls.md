# Cinema text controls

## Source → Input

Text a preset puts on screen is typed in the left window, under **Source → Input**, in the same group and controls as Sound Drawing's text input (`controls/TextEntryControls.tsx` is shared by both engines). How the text looks (alignment, tracking, spacing, materials, colors) stays in the right window's **Design** tab.

| Preset | Input group |
| --- | --- |
| SAY IT, SUBMERGE, ORBITAL, LIVEWIRE, Paradox Weave | Line 1, plus Line 2 added with **+** (up to 2) and removed with its in-field remove button |
| Monument | Font, Text, plus Line 2 and Line 3 added with **+** (up to 3); shown while Typed Text is the hero, below the model source |
| CRYSTAL DUST, DUST, GRAVITY FIELD, ION FIELD, SHATTER, SLICES | Font, Line 1 and Line 2 (added with **+**, up to 2 lines of 24 characters); shown under the **Text** source card |
| MARQUEE | Front, Left and Right Marquee Text |
| NIGHTSHIFT | Enable Signs, then Back, Left, Front and Right Sign Text while signs are enabled |
| OVERDRIVE, LIMIT BREAK, REDLINE, LOUDMOUTH | Display Text, while Content Mode is Text (Content Mode stays in Design) |

- A preset marks each input parameter with `metadata.sourceInput` (`line`, `line-count`, `text`, `font` or `toggle`; see `createCinema2SourceInputModel` in `Cinema2InspectorModel.ts`). Marked parameters are left out of Design automatically, so new text presets need no UI code.
- **+** and remove set the preset's existing Line Mode (One Line / Two Lines) rather than showing it as a menu. Removing a line moves any later lines up and empties the last one. Parameter IDs, values, saved text scenes, workspaces and pads are unchanged; no migration is needed.
- Typed text stays editable while Auto Performance runs, like media and model selections in Source. Its styling in Design still follows the Auto Performance lock.
- Input uses each field's existing description and character guidance; the renderer limits below are unchanged.

### Typing and text changes

Two options in Settings → System Settings → Transitions control how typed text reaches the visualizer. Both are on by default and sync with the account.

- **Pause before updating text:** what is typed stays in the field until typing stops for one second (`CINEMA2_TEXT_INPUT_PAUSE_MS`), Enter is pressed or the field is left; the whole word is then sent at once. Adding or removing a line, closing the panel or turning the option off sends anything still pending. Off: every keystroke is sent, as before. There is no note under the field.
- **Animate text changes:** when the sent text differs from what is on screen, the preset plays its own transition instead of switching at once. The host passes the setting as `transport.textTransitions`; transitions run on the frame timestamp (`cinema2TextClockSec`), so a change made while the music is stopped or paused still completes. The first text a preset shows (load, restore) appears at once. Only the words animate: alignment, spacing, size, material and color edits apply immediately.

| Preset | Text change |
| --- | --- |
| SAY IT | The old word tumbles apart, spinning out and away; the new word flies in and assembles letter by letter (1.4 s). |
| SUBMERGE | The old letters sink and sway down out of view; the new letters rise from below and settle with a buoyant overshoot (1.4 s). |
| ORBITAL | The old word slides on around the planet; the new word comes around from the other side (1.4 s). |
| LIVEWIRE | Letters fold back off like switches in reading order, then the new letters spring upright one after another, without leaving the floor line (1.4 s). |
| Paradox Weave | An edit of the line on stage plays the active pattern's own line transition, as when the beat changes lines (1.6 s). |
| MARQUEE | A letterboard change: the old letters come down one at a time, the board stands bare a moment, then the new letters go up (1.8 s). |
| NIGHTSHIFT | The old message's letters fail one after another like dying neon; the new letters strike on with an ignition flicker (1.6 s). |
| OVERDRIVE | The old message scrolls up off the LED display as the new one rises into view (1 s). |
| LIMIT BREAK, REDLINE, LOUDMOUTH | A ticker: the old message runs off to the left as the new one runs in from the right (1 s). |
| Monument | The old lettering sinks into the pedestal; the new lettering rises out of it and settles (1.8 s). |

SAY IT, SUBMERGE, ORBITAL and LIVEWIRE share SAY IT's glyph core (`sayIt/Cinema2SayItTextTransition.ts`): during a change the new letters come first and the leaving letters (`out:` ids) after them, so the 20-glyph budget never drops letters of the message. Once the text is on screen, a changed glyph set warms and draws in the same frame, so an edit or a transition never blanks the scene for a frame; only the preset's first appearance waits one warmup frame.

## Preset notes

- **SAY IT:** Design → Layout starts with Alignment, then Tracking, Line Spacing and Glyph Scale. Line Mode, Line 1 and Line 2 are in Source → Input. Existing text values and parameter IDs are preserved.
- **MARQUEE:** Returning users restore their saved front, left, and right messages, including intentionally empty messages. First-use copy is front `MARQUEE` and left/right `SHOWINGS`.
- **NIGHTSHIFT:** Signs are disabled and all four message fields are empty for first-time users. Existing saved messages remain available when signs are enabled; hiding signs does not clear them.

Text edits in Source → Input checkpoint the existing Cinema workspace immediately, without waiting for preset switching or runtime retirement. Existing project/workspace restore behavior remains in effect.


## Text Scenes MVP

SAY IT, MARQUEE, NIGHTSHIFT, SUBMERGE, ORBITAL and Paradox Weave expose their account-owned Text Scenes library in Source, below Input. Other Cinema presets retain their existing Source and Layers surfaces. The text presets show Pool in place of Layers.

- **Save Current Text** sits inside the Text Scenes group, immediately to the right of the single grid/list toggle in the search row, using the shared Lyric Manager/header icon keys. It opens a New Text Scene group with a Name field and a preview of the text in Input. Save stores the text typed in Input together with the preset's current authored text styling from Design, excluding transient musical modulation. Text is edited in Input, not in the library.
- Save Current Text and Back animate the group height and fade/slide its contents over 320 ms, respecting reduced-motion preferences. The New Text Scene navigation row contains only the shared header-style Back icon at its top left. Search, view mode, and pool selection are retained. Saving leaves the live visualizer unchanged; Save creates an independent record and restores the library.
- Popover and confirmation headings capitalize each word through the shared typography role.
- Dirty drafts use the existing canonical Unsaved changes dialog with Cancel, Discard Changes, and Save. Back, Source/Pool navigation, preset/engine/pad changes, workspace navigation, and React reset wait for a decision. Cancel preserves the typed name; failed Save keeps both the name and destination pending. A successful durable local Save or Discard continues the original action once. A new scene is clean when opened; the prompt appears only once a name has been typed, and clearing the name makes it clean again. Browser reload/close uses the standard beforeunload protection.
- The library body is flat and transparent, with no extra horizontal inset or search-row divider. Search shares its component with Lyric Manager Tracks: 32px field, inset magnifier, and the canonical underline. Grid records use the Cinema preset poster shell: two columns, matching tile proportions, centered scene names, neutral borders, hover/focus treatment, and active glow. A message preview and palette swatches remain visible; list records use the same transparent preset surface, title typography, neutral border, hover/focus treatment, and active glow in compact horizontal rows, with message copy on the left and palette/sync status on the right.
- Grid/list uses one shared action icon throughout the app, including Media Manager and Layout Lab. It shows the next view; each click switches views and updates its icon and accessible label.
- Search matches the record name and all its message fields. Grid and list use the shared Media Manager search/view controls and shared UI typography. Cards show text and palette swatches; they do not run extra renderers.
- Clicking or right-clicking a record opens Make Active and Add to Pool. Make Active validates the complete saved parameter patch and applies it atomically to the existing runtime; Design updates immediately. Other performance, camera, and effect controls remain unchanged.
- Pool supports creating named pools and assigning saved-record references, restricted to the same preset. Membership is idempotent and a record may belong to multiple pools. Pool playback/automation and rename/edit/duplicate/delete are deferred.

### Saved fields

| Preset | Fields recalled |
| --- | --- |
| ORBITAL | Line mode, both lines, alignment, tracking, line spacing, glyph scale and depth, material, roughness, inlay and palette, gyroscope size, planet, debris |
| SUBMERGE | Line mode, both lines, alignment, tracking, line spacing, glyph scale and depth, material, roughness, edge glow and palette, architecture, caustics, haze, particles, bubbles |
| SAY IT | Line mode, both lines, alignment, tracking, line spacing, glyph scale, material style, LED Outline enabled, background, chrome tint, outline color |
| MARQUEE | Front/left/right text, sign illumination, Marquee Red (also affects the theater's shared red accents) |
| NIGHTSHIFT | Enable Signs, back/left/front/right text, sign size, sign color |

New Text Scene reports renderer limits before Save: SAY IT, SUBMERGE, and ORBITAL support Basic Latin with 12 characters per line and 20 total; MARQUEE supports 48 characters per sign; NIGHTSHIFT supports its bundled alphabet with 64 characters per sign. At least one displayed message and a name of up to 100 characters are required. A NIGHTSHIFT configuration may intentionally keep its signs disabled while retaining messages.

### Account persistence and deployment

Apply `supabase/migrations/0044_cinema2_text_library.sql` before using cloud sync. It creates `cinema2_saved_text`, `cinema2_text_pools`, and `cinema2_text_pool_entries`. RLS permits authenticated owners to read/insert their data; compound foreign keys prevent cross-owner and cross-preset memberships. MVP writes are append-only and retry-safe. These tables are independent of project/workspace save data.

The library initializes from a versioned cache keyed by authenticated user ID, then synchronizes with Supabase. New records, pools, and memberships enter a durable pending queue before Save is acknowledged. Pending changes survive restarts and retry on connection recovery, app focus, auth refresh, or Retry Sync. Failures remain visible; locally available records can still be used. Account changes clear the in-memory view and ignore stale responses from previous accounts. Remote reads paginate to avoid silently truncating the library at the service row limit.

Cloud integration is covered with mocked service boundaries and account/cache tests. `supabase/tests/cinema2_text_library_regression.sql` exercises RLS, membership constraints, and retry behavior on a disposable migrated database. It must be run against a real test database before deploying the migration; no remote database migration is applied by the UI tests.

### Focused verification

- Unit/UI: Cinema2TextConfiguration, cinema2TextStore, cinema2TextDb, Cinema2TextInputPanel, Cinema2TextLibraryPanel, and Cinema2ParameterSchemaState.
- Review page: start Vite on localhost port 5176 and open `/src/test/browser/cinema2-text-library.html`. It shows Source (Input and Text Scenes) beside Sound Drawing's Input group and the Design tab, for all ten text presets.
- Browser script: `node scripts/verify-cinema2-text-library.mjs` predates Source → Input and still drives the removed draft editor; it needs updating before use. It exercises the real Source forms beside Design, list/search, conditional lines, portaled dropdowns/context menus, activation, pools, and duplicate DOM IDs. Captures and typography measurements are written under `artifacts/cinema2-text-library/`.


### Typed text instead of a model

CRYSTAL DUST, DUST, GRAVITY FIELD, ION FIELD, SHATTER and SLICES show either a 3D model (the shipped logo or one pinned in Source) or up to two lines of typed 3D text, never both. Their Source tab starts with the same **Text** / **Model** cards as Particle Dust (`Cinema2SourceTypePanel.tsx`): Text lists Active Source, then Input; Model lists Active Source, then Models. The hidden `<preset>-content-type` parameter remembers the choice (default Model, so saved setups are unchanged) and the other source stays saved.

Typed text uses Anton or STAGELESS outlines in a fixed off-white material. It takes each scene's model controls (scale, rotation, outline and so on) like any model; there are no separate letter color, spacing or alignment controls. Particle Dust keeps its own lettering and typography controls.

The typed text is built as an ordinary model asset (`Cinema2TypedModelContent.ts`: Anton or STAGELESS outlines, extruded), so each scene's effects, patterns, Auto Performance, choreography and audio intelligence treat it exactly as they treat a model. Every change that involves typed text (text to text, a model to text, text to a model) goes through one beat-timed sequence when Animate text changes is on: the new content is swapped in on the next beat (at least one beat of run-up). In DUST the outgoing content also dissolves into particles so that it is gone on that beat, and the new content gathers over the next beat and a half; the other five switch on the beat without a dissolve. A change typed while the music is stopped still lands on a beat (120 BPM wall-clock count, because the runtime reports a zero frame delta then). A model replacing another model, the first content and every change with Animate text changes off keep their previous, immediate behaviour. The shared sequencer is `modules/Cinema2BeatQuantizedChange.ts` (OPENDECKS uses it too); the effect reads the dissolve amount through the `contentTransition` module parameter.

Verify with `node scripts/verify-cinema2-typed-dust.mjs` (software WebGL is slow here; allow several minutes; captures go to `artifacts/cinema2-typed-dust/`).

# Rekordbox Import Intelligence

STAGELESS supports three Rekordbox paths: the **Rekordbox Library import** (Settings → DJ Software), a native Electron USB parser used when tracks load, and a browser-compatible XML importer.

## Rekordbox Library import (Settings → DJ Software)

The desktop app imports a Rekordbox-prepared USB into the user's STAGELESS library, one merged library per account.

1. **Choose Directory** selects the USB root (the folder holding `/PIONEER`).
2. **Import Library** (later **Sync**) runs four steps, each shown in Settings with its state and counts:
   - **Scanning USB**: finds `/PIONEER/rekordbox/exportLibrary.db`, `export.pdb` and the `/PIONEER/USBANLZ` `.DAT`/`.EXT` files.
   - **Reading Rekordbox library**: reads `exportLibrary.db`, falling back to `export.pdb` and then to the analysis files alone.
   - **Parsing analysis**: beat grids, hot and memory cues, loops, phrases (PSSI) and the plain waveforms (PWV3 detail, PWAV overview).
   - **Importing to your library**: uploads to Supabase, skipping tracks whose data did not change.
3. The result card shows tracks (new / updated / unchanged), playlists, cues and waveforms, plus any warnings. A failure names the step that failed and the main button becomes **Try again**.

Nothing on the USB is written. The import also refreshes the local track-load index, so loading a track from the USB stays instant and works offline.

### Reading `exportLibrary.db`

`exportLibrary.db` (Rekordbox Device Library Plus) is SQLCipher 4 encrypted with a fixed key that every Rekordbox export uses. `native/rekordbox/rekordboxDeviceLibrary.cjs` decrypts it page by page with `node:crypto` and checks each page's integrity first. It writes a private plaintext copy, reads it read-only with the built-in `node:sqlite`, and deletes the copy. No native module or Python is involved. The key and approach follow pyrekordbox (MIT).

### Track identity

Each track has an `identity_key`, strongest first:

| Key | When |
|---|---|
| `m:<masterDbId>:<masterContentId>` | The USB has a device library. This is the track's id in the Rekordbox collection it was exported from, stable across exports and USBs. |
| `c:<sourceKey>:<contentId>` | A device library without master ids. |
| `p:<sourceKey>:<device path>` | `export.pdb`-only or analysis-only USBs. |

The same Rekordbox track on two USBs is one library track. Each USB is a **source** with its own track locations and playlists, which are replaced as a whole on every sync.

### Storage (migration `0072_rekordbox_library`)

| Table / bucket | Holds |
|---|---|
| `rekordbox_sources` | One row per USB: name, parser mode, export time, counts, last sync. |
| `rekordbox_tracks` | Metadata, cues, compact beat grid (`timesMs`, `downbeats`, `tempo`), phrases and the 400-byte waveform overview (base64). Unique on `(user_id, identity_key)`. |
| `rekordbox_track_sources` | Where each track sits on each USB (device path, content id, analysis path). |
| `rekordbox_playlists`, `rekordbox_playlist_tracks` | Each USB's playlists and their ordered tracks. |
| `rekordbox_imports` | One row per import attempt: status, stage, counts, warnings, error. |
| `rekordbox-analysis` bucket | `<user id>/waveforms/<sha1(identity key)>.gz`: the gzip of a track's PWV3 bytes. |

Every table is owner-only through RLS, and admin user deletion empties the bucket folder. A track's `fingerprint` hashes everything stored for it, including its waveform. A re-sync rewrites only tracks whose fingerprint changed.

Measured on a 360-track USB: about 12 KB of row data and 22 KB of compressed waveform per track, and a 2.6 s local parse.

### In Track Manager

Track Manager lists the imported library with the user's uploaded tracks and shows each track's Rekordbox cues, beat grid, phrases and waveform on its Overview. Rekordbox-only tracks play from their USB in the desktop app. See `docs/lyric-manager.md`.

### Newer-export prompt

While the app runs, the main process checks every 15 s whether a synced USB is mounted with a newer export file than the one last synced. If so, Settings → DJ Software and the main page's Notifications drawer offer **Sync now**. A sync never starts on its own.

## Recommended desktop USB flow

1. Export tracks from Rekordbox to a prepared USB.
2. Start DRMVYZ with `npm run electron:dev`, `npm run electron:start`, or an installed desktop build.
3. In the audio dock, choose **Rekordbox → Scan USB…** and select the USB root.
4. DRMVYZ reads the USB metadata in the Electron main process and returns only normalized track/cue data to React.
5. Load a track from the USB. DRMVYZ matches the native file path to the parsed Rekordbox track and hydrates cues, loops, BPM, key, and beat-grid seeds.

The selected USB root is expected to contain:

```txt
/PIONEER/rekordbox/export.pdb
/PIONEER/USBANLZ/**/*.DAT
/PIONEER/USBANLZ/**/*.EXT
/PIONEER/USBANLZ/**/*.2EX
```

`rekordbox.xml` does not need to be stored on the USB for this desktop flow.

## XML fallback flow

1. Export Rekordbox XML from Rekordbox.
2. In the DRMVYZ audio dock, choose **Rekordbox → Import XML…**.
3. Load or replace audio tracks.
4. DRMVYZ matches selected audio files by absolute path, USB-relative path, filename, filename stem, or title.
5. Matched tracks hydrate with Rekordbox metadata and cue markers before normal DRMVYZ audio intelligence runs.

The XML route remains useful in a normal browser, for unsupported USB database versions, or as a troubleshooting fallback.

## Native architecture

The Electron main process installs `native/rekordbox/rekordboxUsbBridge.cjs`. A context-isolated preload exposes only these narrow operations:

- open a native USB-root folder picker and parse it
- parse a known USB root inferred from a loaded track
- resolve a selected Electron `File` to its native path with `webUtils.getPathForFile`

Node integration stays disabled in the React renderer. The full USB is never copied into browser memory; the main process reads only Rekordbox metadata files and sends a normalized `RekordboxLibrary` over IPC.

## Parsed ANLZ metadata

The built-in parser reads:

- `PPTH` analyzed audio paths for track matching
- `PQTZ` beat grids, BPM values, and downbeats
- `PCO2` extended hot cues, memory cues, cue comments, colors, and loops
- `PCOB` legacy hot cues, memory cues, and loops

## Optional `export.pdb` enrichment

`rekordbox-parser` is installed as an optional production dependency. When available, DRMVYZ merges `export.pdb` fields with ANLZ data, including:

- title and artist
- album, genre, and label
- musical key and BPM
- rating, color, and comments
- canonical device audio path

If the optional package cannot be installed or cannot parse a particular database version, DRMVYZ falls back to its built-in ANLZ parser and surfaces a warning instead of blocking cue import.

## Automatic USB-root detection

Electron no longer exposes the legacy `File.path` property. DRMVYZ’s preload uses `webUtils.getPathForFile` to resolve selected audio files safely. Files loaded from paths such as these trigger a best-effort automatic metadata scan:

```txt
/Volumes/<USB name>/...       # macOS
E:/...                        # Windows
/media/<user>/<USB name>/...  # Linux
/run/media/<user>/<USB>/...   # Linux
```

Expected flow:

```txt
Load track from Rekordbox USB
  → infer USB root
  → native bridge parses export.pdb + ANLZ
  → match the loaded file
  → hydrate cues, loops, metadata, and beat grid
```

## Browser behavior

`npm run dev` still launches the browser-safe application. Browsers cannot expose native file paths or let the React renderer directly parse arbitrary USB files. In that mode, **Scan USB…** can only perform a limited File System Access API probe, and XML remains the reliable cue-import route.

## Packaging

```bash
npm run desktop:pack
npm run desktop:dist:mac
npm run desktop:dist:win
npm run desktop:dist:linux
```

Electron Builder writes outputs to `release/`. macOS microphone permission text is included in the packaged application. Code signing and notarization credentials are intentionally not committed to the repository.

The Settings DJ Software selector exposes only Rekordbox. Unsupported provider preferences from older versions fall back to Rekordbox; the provider group no longer displays coming-soon notice cards.

## Identical tracks in Track Manager

Track Manager lists identical Rekordbox tracks once: same title, artist, length (to the second) and file size. Different formats of a song
stay separate. When one USB holds more than one copy, a copy icon and the count appear to the left of the duration; clicking it opens and closes the other copies under the track. The copy with the most
cues is the one shown. This is display only; the imported library keeps every copy and its playlists.

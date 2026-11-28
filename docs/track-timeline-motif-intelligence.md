# Track Timeline motif intelligence

The existing Track Timeline Visualizer compares native STAGELESS acoustic section detection against original Rekordbox PSSI phrases, variants and fills. Its overview and existing diagnostics retain the resolved Track Map sections, including manual edits. The native comparison runs the existing structural detector on measured bar features and the existing musical grid; it does not rerun tempo estimation or replace authoritative playback sections. An imported grid can therefore underpin the native section detector. Original PSSI timing and labels remain separate.

## Analysis lifecycle

Loading a selected track schedules one cancellable motif worker after base analysis becomes available, independently of opening the visualizer. Playback never waits for motifs. Cached decoded audio is reused; the original AudioBuffer is not detached. A cache miss waits for the existing decoder, and reports unavailable if audio cannot be obtained. Native section comparison can still complete without PCM. Retry is available inside Motif Intelligence; warnings/errors use the timeline notification drawer.

The worker computes centered symmetric-Hann STFT magnitudes (16 kHz mono, 2048 samples, 160-sample hop), seven-frame/bin harmonic/percussive masks, 24 log bands, adaptive boundaries, complete-link passage recurrence, independent onset/decay candidates, estimated pitch and sound families. No instrument identity, stem separation or definitive transcription is claimed. Similarity and pitch prominence are not calibrated confidence probabilities.

Trusted original PSSI phrase/fill times are hard anchors. The existing PSSI integrity and timing validator gates that authority; incomplete metadata remains inspectable without contributing hard anchors. Sections, structural phrases, semantic stops and transitions contribute according to V4 confidence rules. Acoustic novelty can corroborate soft evidence or introduce independent boundaries. Accepted boundaries define contiguous variable-duration passages; adjacent members of the same family remain separate blocks.

Passage fingerprints combine timbre, folded beat rhythm, internal dynamics, chroma and existing analysis curves. Complete-link clustering requires every pair to pass the similarity threshold. Passage families need two occurrences; sound families need three. Missing chroma or feature curves disables passage matching rather than supplying false zero evidence. Missing BPM/grid retains time-domain boundaries and sound candidates, omits beat counts and disables beat-dependent passage recurrence. The DSP uses a clearly documented half-second window solely for that fallback, without publishing synthetic beats.

## Versions, limits and persistence

`v4-native-1` is independent of the base analysis version. It uses a deterministic windowed-sinc resampler rather than ffmpeg; marginal onset, pitch or clustering results can differ from the prototype. No Python/ffmpeg runtime, network analysis, user sensitivity page or performance-engine changes are introduced.

A SHA-256 revision includes track/audio identity, base analysis, effective grid/BPM, original PSSI/grid, manual sections/suppression and the motif algorithm version. Track replacement, metadata/manual edits and grid changes cancel the active job and invalidate its result. Only one selected-track worker runs at once. Compact results are stored separately in IndexedDB, bounded to 16 records and 24 MiB estimated serialized storage; neither PCM nor spectral/pairwise matrices are persisted. Cache failures leave session results usable and visible as a warning.

Initial exact-analysis limits are 20 minutes per track, 256 MiB of decoded source transferred to the worker, and 2,200 candidates per sound lane or passage clustering job. Over-limit analysis reports unavailable/failed explicitly; matches are never silently approximated or events truncated. Spectral processing retains a seven-frame ring rather than the full STFT. Dense complete-link storage remains quadratic within the documented limit.

## Timeline and export

Every comparison/motif lane uses the shared seconds-based viewport and playhead. Original and effective grids retain their independent phase, downbeat flags and timestamps. No 4/4 bar numbering is invented for imported reference beats. Source waveforms reuse the same measured peaks with different tints. Beat lines use solid/square STAGELESS and dashed/diamond Rekordbox conventions; fills use triangles. Canvas lanes draw visible data and provide arrow/Home/End keyboard inspection. Family occurrence controls are paged in groups of 20.

Zoom supports full track through 128× alongside existing bar presets. Ctrl/Meta-wheel, Safari gesture events and touch pinch center on the current audio time, with animation-frame coalescing and post-pinch click suppression. Horizontal wheel pans; ordinary vertical scroll is retained. Selecting a passage/event seeks and centers the viewport, family selection highlights matching occurrences, and clear selection restores the summary. Note labels and unmatched sounds can be toggled; unmatched passages and REST remain visible.

ZIP captures add optional motif state/results, native comparison sections and original analyzed grid alongside effective and imported grids. Existing base analysis remains intact, and old reports without motif fields remain readable. The HTML report includes the new boundary, passage and sound lanes. No source audio is embedded.

## Local reference validation — November 28, 2026

Reference WAVs were read from the user's Desktop/Motif Analysis folder; the original timeline ZIPs and approved V4 HTML were read from Downloads. Private audio and reference outputs were not added to tracked source. Evidence and temporary runners are ignored under `.development/motif-review/`.

| Track | Passages / matched / families / REST | Native low / percussion / tonal events | V4 low / percussion / tonal events |
| --- | --- | --- | --- |
| Dance (A$$) | 52 / 48 / 9 / 0 | 526 / 779 / 716 | 526 / 782 / 716 |
| Pop, Lock & Drop It | 59 / 55 / 6 / 1 | 903 / 1244 / 1224 | 903 / 1243 / 1224 |
| Black Ice x My Humps | 40 / 29 / 8 / 5 | 637 / 747 / 745 | 637 / 747 / 745 |

All passage summary counts match V4. Dance reproduces 58.499–59.999 seconds as M02 (four beats, seven occurrences, minimum similarity .952), and 59.999–65.999 as M03 (16 beats, 16 occurrences, minimum similarity .961). No passage crosses the 59.999 boundary. Low/tonal pitch counts match for Dance (293/521) and Huey (554/780); Black Ice yields 332/514 versus V4 332/515. The small sound-candidate differences are accepted native resampling/numerical deviations, not forced corrections to fixture counts. Local analysis took approximately 30–42 seconds per full track on the development machine, outside the UI thread.

Focused unit coverage exercises non-transitive complete-link matching, FFT, silence and missing grids, estimated clean-tone pitch/families, source-grid separation, malformed cache records and trusted/untrusted close boundaries. Existing timeline, segmentation and Rekordbox tests are also exercised. Browser checks use the actual timeline component with supplied analysis and a seekable local WAV fixture; they verify zoom centering, source/motif rows, selection/filter controls, playback advancement, typography and no page errors. This fixture harness does not establish physical macOS trackpad, Safari or packaged Electron acceptance; those remain manual/platform checks.


Final validation: 62 focused motif/timeline/manual-section tests passed, plus the previously passed 27 structural-segmentation/Rekordbox tests. Scoped ESLint and the production Vite bundle passed. Browser checks also exercised the actual worker, IndexedDB cache reuse and superseded-job cancellation. TypeScript remains blocked by two existing missing `effectiveGeometry` properties in `src/features/models/state/modelEditorStore.test.ts` (lines 57 and 146); no motif/timeline diagnostics remained. The asset audit passed with zero policy violations. No runtime binary assets were added or removed; source/documentation growth is approximately 87 KiB, plus approximately 5.5 MiB of ignored local review evidence. Work remains uncommitted; physical trackpad, Safari and packaged Electron acceptance remain unverified.

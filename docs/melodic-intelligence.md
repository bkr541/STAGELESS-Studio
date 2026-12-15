# Melodic Intelligence

Melodic Intelligence is an **experimental local pitched-note layer within Audio Intelligence**. It extracts overlapping MIDI pitches and note intervals from decoded file audio, independent of the base `auto-6.2` analysis, beat grid, Motif, and Arrangement. The native Track Timeline and Cinema consume those same estimates. The five proposed production scenes are outside this patch.

This is a working integration with synthetic reference evidence, **not completed v1 production acceptance**. Full-mix transcription/role evaluation, lower-tier devices, five-minute stereo peak memory, GPU/output contention benchmarks, and signed packaged-app acceptance remain open. Existing repository typecheck/test/asset-policy failures also prevent a clean release gate.

## Implemented path and ownership

| Boundary | Implementation |
| --- | --- |
| PCM handoff | Optional `TrackAnalysisCoordinator.onDecodedAnalysisReady` runs after fresh/cached base completion and cancellation checks. It never awaits inference. |
| Shared lifecycle | `useAudioEngine` owns `useMelodicScheduling` and one `MelodicScheduler`. Jobs reference the coordinator's buffer accessor; they do not create a second permanent PCM cache. |
| Upload-only | `persistUploadedTrackAnalysis` offers its existing decoded buffer to the same owner only when a job can start immediately. Busy/no owner defers notes to normal track load. Base upload/save semantics remain unchanged. |
| Saved tracks | The existing saved-track loader restores the base payload. Normal coordinator decode verifies PCM identity before local sidecar restoration or regeneration. A database ID, runtime ID, signed URL, or grid revision cannot identify note content. |
| Worker | `melodic.worker.ts` validates/hashes PCM, reads the cache, mixes/resamples, loads the checksum-verified bundled model, transcribes, validates and saves. All inference and DSP run outside rendering. |
| Persistence | Separate `stageless-melodic-analysis` IndexedDB, schema 1, `results` store; account-scoped keys, access-based eviction, 16 artifacts / 32 MiB globally. Failed IDB writes retain usable session results. No note localStorage/Supabase payload or migration. |
| Publication | `MusicIntelligenceEngine` samples the active binding into optional `frame.melodic`; optional `capabilities.melodicNotes` defaults false. Source/reset clears binding. Paused seek/completion uses a partial publication and preserves full-frame publisher ownership. |
| Native UI | `TrackTimelineMelodic` sits beside the existing Motif/Arrangement content, using the existing viewport, transport, playhead container, seek callback, summary/control classes and palette tokens. No alternate engine, transport, inspector or center-stage overlay. |
| Cinema | Optional typed `frame.audio?.melodic` signal, bridge-owned crossing cursor, same shared source position. Frame version remains 1. Director, conductor, choreography, modules, host transport gate and Mainframe exception are unchanged. |

The scheduler prioritizes the selected track and preempts a background worker on selection change. It terminates/requeues work when playback starts, base/Motif/Arrangement work is busy, or cast/record activity becomes active. An explicit session-only “Analyze while playing” control permits playback CPU work; cast/record still defers it. Waiting for the base playlist queue can delay note analysis. Deleted playlist entries and account changes discard queued/active ownership. Worker/model failure affects this feature only.

Changed-file map:

| Files | Change |
| --- | --- |
| `src/features/musicIntelligence/melodic/{types,config,identity,pcm,noteEvents,roles,analyzeMelodic,storage}.ts`, `providers/{contracts,basicPitch}.ts` | Versioned domain, provider, content identity, processing and validation/cache. |
| `melodic/{scheduler,scheduling,melodic.worker,runtime,noteIndex,selectors,index}.ts` | Worker lifecycle, shared bounded read API and display helpers. |
| `TrackAnalysisCoordinator.ts` and test, `useAudioEngine.ts`, `persistUploadedTrackAnalysis.ts`, `savedTrackLoader.ts` | Decode handoff and source-owner integration. |
| `MusicIntelligenceEngine.ts`, `AudioFeatureBus.ts`, MI types/constants/index; performance-core context/routing/diagnostics | Optional capability/publication and legacy compatibility; full/partial frames reject mismatched melodic identity. |
| `Cinema2AudioIntelligenceBridge.ts` | Read-only signal, provenance and independent event crossing. |
| `TrackTimelineMelodic.tsx`, `trackTimelineMelodicCanvas.ts`, `TrackTimelineVisualizer.tsx`, `trackTimeline.css` | Native collapsible piano roll and controls. |
| `performanceTelemetry.ts`, `useRecorder.ts` | Shared cast/record activity subscription for CPU deferral. |
| `public/models/melodic/*`, `THIRD_PARTY_NOTICES.md` | Pinned model, license and manifest; no new npm dependency or lockfile change. |
| `melodic/__tests__/*`, `src/test/fixtures/melodic/*`, `src/test/browserMelodic.entry.tsx`, three melodic scripts, package scripts and Vite worker format | Deterministic tests, actual inference/reference/browser/Electron evidence and benchmark tooling. |
| This document, documentation index, Audio Intelligence and verification docs | Actual contract and incomplete release gates. |

Asset storage impact: **242,934 bytes** of runtime model/license/manifest and **2,820 bytes** of generated test fixture source/reference data. Source/tooling/documentation add approximately 126–130 KiB; total net checkout growth is approximately **0.36 MiB**. Temporary builds, screenshots, logs, reference environments and the review patch remain ignored. No original asset was removed.

## Provider and provenance

The bundled 230,444-byte Spotify Basic Pitch `icassp_2022` ONNX model is pinned at upstream commit `fa5997af0a8210982619003269994a1be25eddf3`, SHA-256 `2c3c1d144bfa61ad236e92e169c13535c880469a12a047d4e73451f2c059a0ec`. See [manifest](../public/models/melodic/manifest.json), [license](../public/models/melodic/LICENSE), and [third-party notices](../THIRD_PARTY_NOTICES.md).

The actual graph accepts `serving_default_input_2:0`, float32 `[1,43844,1]` at 22,050 Hz. Note/onset outputs are `[1,172,88]`; contour output is `[1,172,264]`. MIDI range is 21–108. The adapter follows pinned Python input padding (3840 samples), 36164-sample window hop, 15 discarded frames at either edge and original-length trimming. Time conversion includes the upstream alignment correction. Native overlapping windows are decoded as one continuous activation sequence, preserving cross-window sustain. No guessed tensor mapping, normalized pitch inversion, TFJS, new npm runtime dependency, WebGPU claim, runtime CDN, audio upload or source separation is involved. Existing `onnxruntime-web/wasm` runs one thread/session in the dedicated worker. Vite workers use ES format; model URLs resolve from the document before handoff, including relative-base Electron builds.

Initial `.25` onset / inferred-onset settings fragmented the clean A2 sustain. The tested profile uses onset `.5`, frame `.25`, minimum 5 frames plus a 60 ms output floor, energy tolerance 11, inferred onsets **off**, residual-energy pass on. Configuration and model changes invalidate the sidecar without changing base analysis. Activations are not calibrated probability: `pitchConfidence` is null; `strength` retains average activation. The UI threshold applies only to known pitch confidence and explicitly retains unknown confidence.

PCM processing rejects nonfinite values, unequal channel lengths, invalid timing/rates, tracks over 20 minutes and decoded sources over 256 MiB. It clamps finite PCM, averages channels, and falls back deterministically to the loudest channel on near antiphase cancellation. Resampling uses a windowed-sinc low-pass with sample-index-derived positions. Tests cover 44.1/48/96 kHz duration and alias suppression. The engine's backing arrays are copied, never transferred/detached. Raw worker channel references are dropped before inference allocation. More than 100,000 decoded notes fails locally rather than publishing silently truncated coverage.

## Canonical artifact and read contract

The exact exported interfaces are in [`melodic/types.ts`](../src/features/musicIntelligence/melodic/types.ts). Notes have integral MIDI 0–127, finite absolute file seconds, half-open `[startSec,endSec)` intervals, stable deterministic IDs, stream/evidence, strength and independently nullable pitch/role confidence. Duration, Hz and scientific pitch labels derive from MIDI/time. No BPM, phrase, section or grid edit moves a note or changes its ID. The optional beat-coordinate helper computes display annotations only.

The supported provider mode is currently `polyphonic`, with `mix-polyphonic` evidence. Candidate roles are conservative bass/register salience and a bounded, rest-aware lead voice path with jump/overlap penalties; the remainder stays `unknown`. Harmony/other filters may be empty. There is no vocal identity, isolated stream, tested dominant-pitch fallback, bend extraction or stem separation. `StemPcmProvider` is a future interface, not a working separator. Optional bends supplied to a valid artifact can be interpolated by the runtime, but this provider does not produce them. Model absence is explicitly failed/unavailable rather than fabricated pitch data.

Consumers should prefer the Cinema bridge:

```ts
const melodic = frame.audio?.melodic
if (melodic?.available && melodic.value) {
  const { active, recent, upcoming, events, epoch, window } = melodic.value
  // MIDI determines spatial position. File seconds determine duration.
  // Active state is authoritative; consume each event ID once per epoch.
}
```

Render-safe public reads are exported by `melodic/index.ts`: `getMelodicArtifact`, `queryMelodicRange`, `readMelodicBetween`, `melodicCursor`, note display/Hz helpers and types. Provider/storage imports are excluded. Binding, clearing and shared sampling are owned by the audio lifecycle, not scene modules.

The max-end interval tree is built once per binding. Visible-range queries catch notes beginning before the viewport. Runtime limits are active 64, recent 128 (ended within 2 s), upcoming 256 (starts strictly after now, through 4 s) and boundary events 128. Ordering is deterministic. Pathological active counts saturate at 65 as an overflow indicator; `polyphony` is not an uncapped count in that case. Timeline range queries use the full index. Snapshots, arrays and note references are frozen; no per-frame whole-artifact scan/JSON copy occurs. An incomplete analyzed lookahead sets `window.complete=false`. Silence produces empty lists and null pitch range.

Each consumer crossing cursor uses the same source time and `{trackId,sourceId,revision,epoch}`. Continuous boundaries are queried in `(previousTime,currentTime]`, release before onset at equal times; a short note wholly between captures delivers both edges. Event IDs are `${revision}:${epoch}:${noteId}:${type}`. At playback start at zero, zero-time onsets emit once; `zeroOnsetsEmitted` carries that policy across pause/resume. Nonzero initial/seek samples seed state without past events. Explicit native seeks/reset, reverse/loop position, source/revision replacement invalidate the epoch. Ordinary forward speed changes do not invent a second clock. Pause emits no edges; resume at the same position does not replay. Resume advance reads real crossings. More than the event cap drops the entire burst and exposes overflow for state reconstruction.

The latest MI bus slice is a sampled snapshot, not a durable delivery queue. Other subscribers must keep their own cursor and call `readMelodicBetween`. Cinema already does this once per visual capture, so faster MI publication cannot discard short edges. Repeated capture of the same visual frame returns the memoized snapshot.

Native explicit seeks are the forward-discontinuity authority. The sampler does not guess seeks from ordinary forward deltas, which may reflect rate changes. A caller bypassing native seek/reset must explicitly invalidate continuity; otherwise a large crossing is bounded by the event cap. Additional transport-evidence-based large-gap classification remains an acceptance item.

## Timeline behavior

The collapsible panel provides candidate-layer filtering, known-confidence threshold, note labels, fixed MIDI 24–88 / whole-track fit, Notes/Flow display, status/progress, retry, local-cache explanation, keyboard selection/seek and exact hover/selection details. Semitone spacing and note widths use true MIDI and seconds; a one-pixel minimum only affects visibility. Dense full-track views explicitly display representative real notes and require zoom for all events; stored notes remain unchanged. Canvas DPR is capped at 2, and React state is not updated per note/frame. This is a diagnostic surface, not a new DAW or choreography editor.

## Executed evidence (2026-12-14)

Generated source and reference notes live in `src/test/fixtures/melodic/`; no recorded music is added. Python 3.13 with ONNX Runtime CPU ran the unmodified pinned decoder/timing functions. The regeneration script verifies model and reference source hashes. `scripts/generate-melodic-reference.py --help` describes its isolated development dependencies; they are not installed into the application. Generate raw PCM from `melodicSyntheticPcm()` and pass `--reference-root`, `--pcm` and `--output`. Browser and Node WASM match reference pitches/boundaries exactly; activation comparison tolerance is 0.001 for CPU/SIMD differences.

| Generated ground truth | Python/reference and WASM estimate |
| --- | --- |
| A2 / MIDI 45, .300–1.900 s (1.600 s) | .290249–1.973696 s (1.683447 s) |
| E4 / MIDI 64, .700–.800 s (.100 s) | .696599–.801088 s (.104490 s) |
| C4/E4/G4 triad, 2.200–3.200 s | All three pitches; starts 2.195570 s, ends 3.159198 / 3.205638 / 3.205638 s |
| Generated silence | No notes |

For this five-note fixture: exact matched MIDI 5/5; onset F1 1.0 at ±50 ms; median absolute onset error 4.43 ms; median duration error 10.07 ms; clean triad recall 3/3. A2 offset is 73.70 ms late and duration 83.45 ms too long. These are estimates, not exact recovery of ground truth. This small fixture does not establish release accuracy for full mixes, distorted bass, octave ambiguity, drum-only audio, slides, or the full acceptance matrix. Same-pitch rearticulation/seek/event tests use deterministic canonical notes; actual model retrigger quality is not yet scored.

Actual Chromium development and hosted-production tests exercised the worker, upstream parity, IndexedDB reload, shared engine base/sidecar completion, native component screenshot, keyboard seek and playback/pause. Actual Electron used an isolated userData directory, secure `app://` protocol, sandbox/context isolation and Vite production CSP. This is a production-bundle protocol smoke, not a signed/ASAR installer acceptance or full authenticated application performance review. Evidence remains ignored under `artifacts/melodic-intelligence/`; screenshots are real native component renders with the shared engine in a test host.

Single local benchmark on Apple M3 Pro / macOS arm64 / Node 22.23.3 / one-thread WASM:

| Measurement | Result |
| --- | --- |
| Generated 180 s mono track, 22,050 Hz, 225 notes | 6.412 s orchestration/inference; one trial, not dataset median/p95 |
| MI sample + bus publication + Cinema capture, 10,000 notes | median .0272 ms, p95 .0415 ms; index 5.56 ms |
| Same, 50,000-note overflow case | median .0847 ms, p95 .1122 ms; index 20.71 ms |
| Process RSS before PCM / after; peak | 166.1 / 222.2 / 391.9 MB, including Node/Vite/WASM; not five-minute stereo additional-memory proof |

Canvas p95, lower-tier devices, real owned music, concurrent GPU/cast/record and five-minute stereo peak additional memory remain unmeasured. No target is claimed for those cases.

## Validation and remaining release gates

Use Node 22 (the host default was Node 26; final checks used `/opt/homebrew/opt/node@22/bin`). Exact logs and screenshots are in ignored `artifacts/melodic-intelligence/`.

| Command | Actual result |
| --- | --- |
| Focused Vitest melodic, coordinator, bridge and performance-core checks | 89 passed across 8 files; real ONNX/WASM provider, mocked scheduler ports, IDB tests and deterministic continuity fixtures are distinguished above. |
| Final focused identity guard check | 14 passed across runtime/bridge tests after adding full-frame stale-identity protection. |
| `npm run test:melodic:browser` | Chromium development passed. |
| `node scripts/browser-melodic-intelligence.mjs --production --electron` | Passed after correcting document-relative model URL. |
| `node scripts/browser-melodic-intelligence.mjs --production --reuse-build` | Hosted production passed using the same build. |
| `npx vite-node scripts/benchmark-melodic.ts` | Passed; measurements above. |
| `npm run typecheck` | Blocked by three unchanged errors: Honey `spin` control lookup, Mosaic material cast, Mosaic blueprint child tuple. No melodic error remained. |
| `npm run build` | Not repeated after known unrelated TypeScript failures; its required `tsc` stage is blocked. |
| `npx vite build` | Full production Vite bundle passed; chunk-size warnings remain. |
| `npm run lint` | Passed with 0 errors / 14 existing warnings after correcting harness browser globals. |
| `npm run test:node` | Batch 1: 194 passed. Batch 2 stopped: 487 passed, 2 failures in unchanged Seraph physical assemblies and Auto Performance coverage. Remaining batches not run. |
| `npm run test:dom` | First batch stopped: 144 passed, 15 failed, 1 skipped in model upload/router/header/media-guard tests. Remaining batches not run. |
| `npm run test:native` | 171 passed, 8 failed: file-watch resource limits, receiver service startup, Swift module-cache permission/toolchain mismatch. No native implementation changed. |
| `npm run test:e2e:smoke` | 2 passed, 1 configuration-dependent skip. |
| `npm run repo:hygiene` | Passed. |
| `npm run cinema:legacy-boundary:check` | Passed, 0 legacy source importers. |
| `npm run assets:check` | Passed, 78 assets / 248.39 MB. |
| `npm run audit:assets -- --check` | 676.27 MiB / 700 MiB; failed on unchanged `scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg` policy violation. New melodic model assets were staged so they are included. |
| `npm run export:development -- --dry-run` | Passed; no archive generated. |

No source audio leaves the machine; no notes/audio payload is logged. No base analysis schema/version, server persistence, playback routing, preset ID, geometry or output transport changes. Runtime model bytes add 230,444 bytes plus bundled license/manifest; exact net asset/test/source totals are reported with the final handoff. Unique originals are preserved. No commit was requested.

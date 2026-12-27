# Melodic Intelligence

Melodic Intelligence is an **experimental local pitched-note layer within Audio Intelligence**. It extracts overlapping MIDI pitches and note intervals from decoded file audio, independent of the base `auto-6.2` analysis, beat grid, Motif, and Arrangement. The native Track Timeline and Cinema consume those same estimates. The five proposed production scenes are outside this patch.

This is a working integration with controlled mix, browser and performance evidence, **not completed v1 production acceptance**. Annotated full-mix scoring awaits the user’s Ableton export. Physical lower-tier devices and broader musical coverage remain unvalidated. Changes are limited to Melodic Intelligence and its direct integration; existing scene/preset behavior, unrelated tests, the general test runner and repository asset policy retain their pre-task versions.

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
| `src/features/musicIntelligence/melodic/{types,config,identity,pcm,streamingPcm,tonalEvidence,noteEvents,roles,analyzeMelodic,storage}.ts`, `providers/{contracts,basicPitch}.ts` | Versioned domain, provider, content identity, processing and validation/cache. |
| `melodic/{scheduler,scheduling,melodic.worker,runtime,noteIndex,selectors,index}.ts` | Worker lifecycle, shared bounded read API and display helpers. |
| `TrackAnalysisCoordinator.ts` and test, `useAudioEngine.ts`, `persistUploadedTrackAnalysis.ts`, `savedTrackLoader.ts` | Decode handoff and source-owner integration. |
| `MusicIntelligenceEngine.ts`, `AudioFeatureBus.ts`, MI types/constants/index; performance-core context/routing/diagnostics | Optional capability/publication and legacy compatibility; full/partial frames reject mismatched melodic identity. |
| `Cinema2AudioIntelligenceBridge.ts` | Read-only signal, provenance and independent event crossing. |
| `TrackTimelineMelodic.tsx`, `trackTimelineMelodicCanvas.ts`, `TrackTimelineVisualizer.tsx`, `trackTimeline.css` | Native collapsible piano roll and controls. |
| `performanceTelemetry.ts`, `useRecorder.ts` | Shared cast/record activity subscription for CPU deferral. |
| `public/models/melodic/*`, `THIRD_PARTY_NOTICES.md` | Pinned model, license and manifest; no new npm dependency or lockfile change. |
| `melodic/__tests__/*`, `src/test/fixtures/melodic/*`, `src/test/browserMelodic*.entry.*`, melodic validation scripts, package scripts and Vite worker format | Deterministic tests, actual inference/reference/browser/Electron evidence and benchmark tooling. |
| This document, documentation index, Audio Intelligence and verification docs | Actual contract and incomplete release gates. |

Runtime model/license/manifest add **242,934 bytes**. Generated fixtures are source code and reference data. Temporary builds, screenshots, logs and review patches remain ignored. No original asset was removed; no unrelated asset-policy exception is included.

## Provider and provenance

The bundled 230,444-byte Spotify Basic Pitch `icassp_2022` ONNX model is pinned at upstream commit `fa5997af0a8210982619003269994a1be25eddf3`, SHA-256 `2c3c1d144bfa61ad236e92e169c13535c880469a12a047d4e73451f2c059a0ec`. See [manifest](../public/models/melodic/manifest.json), [license](../public/models/melodic/LICENSE), and [third-party notices](../THIRD_PARTY_NOTICES.md).

The actual graph accepts `serving_default_input_2:0`, float32 `[1,43844,1]` at 22,050 Hz. Note/onset outputs are `[1,172,88]`; contour output is `[1,172,264]`. MIDI range is 21–108. The adapter follows pinned Python input padding (3840 samples), 36164-sample window hop, 15 discarded frames at either edge and original-length trimming. Time conversion includes the upstream alignment correction. Native overlapping windows are decoded as one continuous activation sequence, preserving cross-window sustain. No guessed tensor mapping, normalized pitch inversion, TFJS, new npm runtime dependency, WebGPU claim, runtime CDN, audio upload or source separation is involved. Existing `onnxruntime-web/wasm` runs one thread/session in the dedicated worker. Vite workers use ES format; model URLs resolve from the document before handoff, including relative-base Electron builds.

Initial `.25` onset / inferred-onset settings fragmented the clean A2 sustain. The tested profile uses onset `.5`, frame `.25`, minimum 5 frames plus a 60 ms output floor, energy tolerance 11, inferred onsets **off**, residual-energy pass on. Configuration and model changes invalidate the sidecar without changing base analysis. Activations are not calibrated probability: `pitchConfidence` is null; `strength` retains average activation. The UI threshold applies only to known pitch confidence and explicitly retains unknown confidence.

PCM processing rejects nonfinite values, unequal channel lengths, invalid timing/rates, tracks over 20 minutes and decoded sources over 256 MiB. It clamps finite PCM, averages channels, and falls back deterministically to the loudest channel on near antiphase cancellation. Resampling uses a windowed-sinc low-pass with sample-index-derived positions. Tests cover 44.1/48/96 kHz duration and alias suppression. The engine’s backing arrays are never transferred/detached. Sources over 16 MiB use bounded eight-second PCM windows with sinc-filter context; only model-rate mono PCM and a source window are retained in the worker. Antiphase fallback requests a second bounded pass over the loudest channel. Canonical SHA-256 channel-chunk hashes identify the same original decoded content in both streamed and small-source paths. Raw source-window references are released before inference allocation. More than 100,000 decoded notes fails locally rather than publishing silently truncated coverage.

Algorithm `melodic-2` corroborates candidate fundamentals against original PCM with windowed spectral evidence, rejects weak/noisy estimates, and merges fragments only when measured pitch energy continues across the boundary. Optional `pitchEvidence` records the method, fundamental energy ratio and stability; it is not calibrated pitch confidence. Same-pitch attacks with a measured energy dip remain separate. Evidence thresholds participate in the configuration hash.

## Canonical artifact and read contract

The exact exported interfaces are in [`melodic/types.ts`](../src/features/musicIntelligence/melodic/types.ts). Notes have integral MIDI 0–127, finite absolute file seconds, half-open `[startSec,endSec)` intervals, stable deterministic IDs, stream/evidence, strength and independently nullable pitch/role confidence. Duration, Hz and scientific pitch labels derive from MIDI/time. No BPM, phrase, section or grid edit moves a note or changes its ID. The optional beat-coordinate helper computes display annotations only.

The supported provider mode is currently `polyphonic`, with `mix-polyphonic` evidence. Candidate roles are conservative bass/register salience and a bounded, rest-aware lead voice path with jump/overlap penalties; simultaneous stable triads can receive a conservative harmony-candidate label. The remainder stays `unknown`; role labels do not identify instruments. Other/vocal filters may be empty. There is no vocal identity, isolated stream, tested dominant-pitch fallback, bend extraction or stem separation. `StemPcmProvider` is a future interface, not a working separator. Optional bends supplied to a valid artifact can be interpolated by the runtime, but this provider does not produce them. Model absence is explicitly failed/unavailable rather than fabricated pitch data.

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

Native explicit seeks are the forward-discontinuity authority. The sampler does not guess seeks from ordinary forward deltas, which may reflect rate changes. A caller bypassing native seek/reset must explicitly invalidate continuity; otherwise a large crossing is bounded by the event cap. A regression distinguishes a large continuous forward advance from an explicit native seek and verifies that display grid edits leave note IDs and file seconds unchanged.

## Timeline behavior

The collapsible panel provides candidate-layer filtering, known-confidence threshold, note labels, fixed MIDI 24–88 / whole-track fit, Notes/Flow display, status/progress, retry, local-cache explanation, keyboard selection/seek and exact hover/selection details. Its controls (retry, analyze while playing, Layer, View, labels, pitch-range fit and confidence threshold) sit in the group header and stay usable while the group is closed; only the title opens and closes it. Semitone spacing and note widths use true MIDI and seconds; a one-pixel minimum only affects visibility. Dense full-track views explicitly display representative real notes and require zoom for all events; stored notes remain unchanged. Canvas DPR is capped at 2, and React state is not updated per note/frame. This is a diagnostic surface, not a new DAW or choreography editor.

## Initial provider reference evidence (2026-12-14)

Generated source and reference notes live in `src/test/fixtures/melodic/`; no recorded music is added. Python 3.13 with ONNX Runtime CPU ran the unmodified pinned decoder/timing functions. The regeneration script verifies model and reference source hashes. `scripts/generate-melodic-reference.py --help` describes its isolated development dependencies; they are not installed into the application. Generate raw PCM from `melodicSyntheticPcm()` and pass `--reference-root`, `--pcm` and `--output`. Browser and Node WASM match reference pitches/boundaries exactly; activation comparison tolerance is 0.001 for CPU/SIMD differences.

| Generated ground truth | Python/reference and WASM estimate |
| --- | --- |
| A2 / MIDI 45, .300–1.900 s (1.600 s) | .290249–1.973696 s (1.683447 s) |
| E4 / MIDI 64, .700–.800 s (.100 s) | .696599–.801088 s (.104490 s) |
| C4/E4/G4 triad, 2.200–3.200 s | All three pitches; starts 2.195570 s, ends 3.159198 / 3.205638 / 3.205638 s |
| Generated silence | No notes |

For this five-note fixture: exact matched MIDI 5/5; onset F1 1.0 at ±50 ms; median absolute onset error 4.43 ms; median duration error 10.07 ms; clean triad recall 3/3. A2 offset is 73.70 ms late and duration 83.45 ms too long. These are estimates, not exact recovery of ground truth. This small fixture does not establish release accuracy for full mixes, distorted bass, octave ambiguity, drum-only audio, slides, or the full acceptance matrix. The later challenge below also scores actual model retriggers; deterministic canonical-note tests separately verify runtime crossing and seek behavior.

Actual Chromium development and hosted-production tests exercised the worker, upstream parity, IndexedDB reload, shared engine base/sidecar completion, native component screenshot, keyboard seek and playback/pause. Actual Electron used an isolated userData directory, secure `app://` protocol, sandbox/context isolation and Vite production CSP. This is a production-bundle protocol smoke, not a signed/ASAR installer acceptance or full authenticated application performance review. Evidence remains ignored under `artifacts/melodic-intelligence/`; screenshots are real native component renders with the shared engine in a test host.

Single local benchmark on Apple M3 Pro / macOS arm64 / Node 22.23.3 / one-thread WASM:

| Measurement | Result |
| --- | --- |
| Generated 180 s mono track, 22,050 Hz, 225 notes | 6.412 s orchestration/inference; one trial, not dataset median/p95 |
| MI sample + bus publication + Cinema capture, 10,000 notes | median .0272 ms, p95 .0415 ms; index 5.56 ms |
| Same, 50,000-note overflow case | median .0847 ms, p95 .1122 ms; index 20.71 ms |
| Process RSS before PCM / after; peak | 166.1 / 222.2 / 391.9 MB, including Node/Vite/WASM; not five-minute stereo additional-memory proof |

## Current melodic acceptance evidence

Node 22.23.3, Apple M3 Pro/macOS arm64, bundled one-thread ONNX/WASM; local evidence is ignored under `artifacts/melodic-acceptance/`. No annotated owner export has been supplied yet. Existing local reference audio was transcribed for diagnostics only, without claiming accuracy or treating estimates as ground truth.

| Controlled generated arrangement | Exact MIDI/onset F1 | Onset + offset F1 | Matched temporal pitch accuracy | Median onset / duration error | Harmony pitch recall | Short-note recall |
| --- | --- | --- | --- | --- | --- | --- |
| 142 BPM, 48 truth notes | .969 | .928 | .979 | 5.85 / 18.73 ms | 1.000 | 5/6 |
| 148 BPM, 48 truth notes | .979 | .979 | 1.000 | 6.35 / 19.36 ms | .944 | 6/6 |
| 150 BPM, 48 truth notes | .968 | .968 | 1.000 | 6.35 / 25.94 ms | .944 | 5/6 |
| 156 BPM, 48 truth notes | .957 | .957 | .978 | 6.63 / 18.73 ms | .944 | 4/6 |

Each arrangement combines independent bass, triads, moving lead and kick/snare/hats with bus saturation. Truth is authored independently of inference, without time quantization. One-to-one maximum-cardinality matching uses exact MIDI and ±50 ms onset; offset tolerance is max(50 ms, 20% truth duration). Pitch accuracy compares exact-pitch matches to onset-only matches. Duration error includes matched truth notes at least 100 ms long. All four arrangements meet the controlled-fixture targets; these closely related generated arrangements do not establish full-mix generalization. Duplicate estimates at matched pitch/onset: zero; the 156 BPM arrangement has one octave error. Candidate role precision is 1.0 on this set, with incomplete lead/harmony role recall; unknown abstentions remain visible.

Four independently scored percussion-only versions produce **zero notes**. A separate challenge with F1/A1 sub-bass, concurrent octaves, three same-pitch retriggers, a held saw across the eight-second boundary and distorted bass recovers all nine truth notes plus one extra estimate: onset/offset F1 .947, median onset error 11.23 ms, median duration error 60.94 ms. Pitch slides, vocals over synths and diverse mastered tracks remain open coverage.

| Browser performance measurement | Observed result |
| --- | --- |
| 300 s, 48 kHz stereo source | 115,200,000 decoded PCM bytes |
| Idle worker, five-minute transcription | 11.87 s; 126,582,784 additional renderer RSS bytes (120.7 MiB) |
| Native piano roll, ordinary visible window | .2 ms p95 |
| Analyser sampling/publication with populated Cinema frame | .5 ms p95, including existing analyser work |
| Four-times CPU throttle, indexed melodic sampler | .1 ms p95; development proxy, not a physical lower-tier device |
| Forced inference + Cinema + recording + local WebRTC | 14.83 s; 367,837,184 additional renderer RSS bytes (350.8 MiB), **over the 256 MiB target** |
| Output/policy | MediaRecorder produced bytes; both WebRTC peers connected; shared-owner work deferred during cast/record activity and completed after release |

Memory is summed Chromium renderer RSS sampled every 100 ms after source allocation, including the dedicated worker, excluding browser/GPU processes. It is an observed peak rather than a guaranteed allocation trace. Forced concurrent inference is a stress benchmark; normal scheduling defers it during casting/recording. Headless frame intervals were 75–116 ms in this run; this does not prove 60 fps or absence of GPU contention. These browser latencies are individual trials; the generated duration suite below separately reports descriptive summaries. The earlier whole-source transfer exceeded the idle budget; bounded streaming replaced it.

## Local acceptance closeout (2026-12-15)

Only Melodic Intelligence source, tests, benchmark tooling and documentation changed in this pass. Existing scene/preset modules, unrelated tests, repository policy and the general test runner were not changed or rechecked.

The streamed-PCM lifecycle now rejects a result if the decoded buffer changed under the same track ID, ignores messages/errors from a finished worker, and contains channel-read/transfer errors as a local melodic failure. New tests verify bounded copies, invalid-window rejection, cancellation, account ownership, stale-buffer rejection, quota fallback, corrupt persisted-row rejection and session-cache eviction. Base analysis and playback ownership remain unchanged.

The hosted production harness verifies a missing bundled model leaves base analysis complete and notes failed/unbound, then restores the model and recovers through the actual **Retry note analysis** control. The same bundle is exercised in an isolated Electron profile with its secure test app protocol. Missing-model injection is in that test-only protocol handler because HTTP interception does not affect the custom protocol. No production protocol change is included.

`npx vite-node scripts/benchmark-melodic.ts --suite` uses repeated generated bass/chord/lead/drum patterns at 142/150/156 BPM and the actual one-thread provider:

| Generated duration | Hash + inference + note processing |
| --- | --- |
| 180 s | 6.257 s |
| 240 s | 8.227 s |
| 360 s | 12.385 s |

The three-trial median is **8.227 s** and nearest-rank p95 **12.385 s**; these are descriptive summaries across different generated durations, not representative music latency percentiles. Provider initialization was .252 s separately; decode is excluded. The same run measures sample + bus + Cinema bridge p95 **.0358 ms** at 10,000 notes and **.0980 ms** at 50,000 notes, both within the .5 ms desktop target. This uses the shared bridge, with no preset/module changes. Evidence: `artifacts/melodic-intelligence/benchmark-suite.json`.

`npm run test:melodic:canvas` measures the native draw function on a real Chromium 2D canvas at 1200×260 CSS pixels/DPR 2, with ten warmup and sixty measured calls per case:

| Displayed notes | Notes p95 | Flow p95 |
| --- | --- | --- |
| 100 | .2 ms | .2 ms |
| 4,000 (UI display cap) | 1.5 ms | 1.9 ms |

All four meet the **2 ms desktop drawing target**. The measurement covers CPU drawing submission, not React range/density preparation or asynchronous GPU/compositor completion. Dense Flow is close to the target; no physical lower-tier or frame-rate guarantee is inferred. Evidence: `artifacts/melodic-acceptance/canvas-benchmark.json`.

## Validation and remaining gates

| Check | Recorded result and scope |
| --- | --- |
| Focused melodic/coordinator/bridge/performance-core Vitest | **108 passed, 9 files** after lifecycle/cache changes; the final runtime-only pass is **9 passed** after adding one grid/forward-advance case (109 distinct tests in aggregate). Includes real inference, streamed-window equivalence, cache and scheduler fault cases. Successful unaffected suites were not repeated. |
| `npm run test:melodic:mixes` | Controlled arrangement thresholds passed; challenge and unannotated references separately reported. |
| `npm run test:melodic:performance` | Idle memory/canvas/throttle assertions passed; forced output concurrency exception above remains visible. |
| Hosted production browser harness | Current bundle passed worker/reference/cache/native panel/keyboard seek/playback and missing-model/base-ready isolation with native retry recovery. |
| Electron production harness | Current bundle passed worker/reference/cache/native panel/playback/model-failure/retry with isolated profile, sandbox/context isolation and secure test protocol; see closeout above. This is separate from full-app ASAR packaging. |
| Scoped TypeScript / lint | Changed scheduler, three Melodic test files and TS benchmark passed semantic/syntax checking with project compiler options; dependencies resolved, unrelated source diagnostics were not evaluated. Changed lint-covered source/scripts passed ESLint. |
| Canvas and duration-suite benchmarks | Passed the desktop draw/sample targets; generated timings and limitations above. |
| `npm run test:melodic:package` | Earlier archived main/protocol/CSP/worker/model/cache smoke passed with an isolated bootstrap. The canonical full-app rebuild remains blocked by unrelated Honey/Mosaic types and was not repeated; this historical ASAR result does not validate the current scheduler. The current production Electron harness passes separately. Unsigned directory package; no signed-installer or authenticated-workflow claim. |
| Native suite | 177 passed, 2 Accessibility-dependent skips with writable Swift/Clang caches and loopback access; no native implementation changes. |
| Application smoke | 2 passed, 1 configuration-dependent skip. |
| Production build/typecheck | Passed while temporary Honey/Mosaic fixes were present. Those unrelated fixes were removed at the user's direction; these results do **not** establish a clean build of the scoped tree. The three pre-existing Honey/Mosaic type errors remain outside this task. |
| Lint | Broad run exposed one new smoke-script global declaration error; corrected and focused lint passed. Fourteen existing warnings remain. |
| Broad Node/DOM suites | Before scope cleanup, Node batches 1–14 passed, batch 15 stopped with 11 failures; DOM batches 1–2 passed, batch 3 stopped with 52 failures. Unrelated test adjustments and runner changes have since been removed; these are historical diagnostics, not current green-suite claims. Later batches were not run. |
| Hygiene / legacy boundary / shipped assets | Passed; 0 legacy source importers, 78 shipped assets / 248.39 MB. |
| Repository asset audit | Passed only with a temporary Open Decks exception; that unrelated policy change was removed. The original Open Decks policy violation remains outside this task. No asset was deleted or altered to address it. |

Local checks possible on this machine are recorded above. Annotated full-mix acceptance remains open: score a representative owned full mix against aligned MIDI/stems or annotations. The user will prepare the Ableton export; render the mix and reference from the same start point so leading silence and any plugin latency stay aligned. Physical lower-tier performance and broader musical coverage also remain unvalidated. No scene or preset behavior is changed, including the five proposed new presets. Repository-wide unrelated failures are recorded without repairing them in this task.

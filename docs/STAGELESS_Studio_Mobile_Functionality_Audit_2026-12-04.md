# STAGELESS Studio | Mobile Functionality & Performance Audit

**Audit date:** December 4, 2026  
**Application:** STAGELESS Studio v1.0.0-beta.1 (as identified in the original audit)  
**Source snapshot:** `STAGELESS-Studio-main.zip`  
**Review type:** Static code review, architecture assessment, functional gap analysis, QA inventory, risk assessment and remediation plan  
**Release disposition:** **Not approved for unattended or professional live mobile performance; suitable for controlled beta testing.**  
**Document revision:** 1.1 (consolidated audit; source references rechecked and test inventory corrected)

---

## Table of contents

1. [Executive summary](#01-executive-summary)
2. [Scope and methodology](#02-scope-and-methodology)
3. [Current mobile architecture](#03-current-mobile-architecture)
4. [Consolidated findings register](#04-consolidated-findings-register)
5. [Rendering and visual performance](#05-rendering-and-visual-performance)
6. [Audio input, intelligence and transport](#06-audio-input-intelligence-and-transport)
7. [Performance pads and scene activation](#07-performance-pads-and-scene-activation)
8. [Remote control and connectivity](#08-remote-control-and-connectivity)
9. [Mobile usability and compatibility](#09-mobile-usability-and-compatibility)
10. [Persistence and data integrity](#10-persistence-and-data-integrity)
11. [Resource management and performance](#11-resource-management-and-performance)
12. [Automated testing and QA assessment](#12-automated-testing-and-qa-assessment)
13. [Acceptance test matrix](#13-acceptance-test-matrix)
14. [Target architecture and implementation contract](#14-target-architecture-and-implementation-contract)
15. [Remediation roadmap and release gates](#15-remediation-roadmap-and-release-gates)
16. [Source file map](#16-source-file-map)
17. [Final assessment and limitations](#17-final-assessment-and-limitations)

---

## 01. Executive summary

The existing mobile application reuses the desktop Cinema 2.0 runtime, shared audio engine, preset catalog, application stores and performance pads. This is an appropriate foundation and avoids divergent implementations of rendering and Music Intelligence. However, the mobile shell behaves primarily as a collection of pages rather than a set of control surfaces operating a persistent live-performance session.

The most consequential defect is that Cinema rendering is suspended whenever the user leaves Visualizer, including when navigating to Perform or Pads. This directly contradicts the mobile shell's documented intention that the stage remain running and casting across pages. The Remote page is a deliberately nonfunctional mockup, and the authoritative desktop output/casting and transition composition paths are not connected to the mobile shell.

The prior audit identified **25 actionable findings**: 2 critical, 12 high, 9 medium and 2 low. These severity assignments reflect the intended professional performance scope; missing planned capabilities are not necessarily regressions in the current beta. The report keeps confirmed code behavior separate from predicted consequences and untested runtime/device risks.

| Capability | Assessment | Key dependency |
|---|---|---|
| Local Cinema visualization | Implemented | Supported GPU and active preset |
| Live microphone capture | Implemented, partially validated | Browser permission, actual capture and analysis health |
| Local and saved tracks | Implemented, reliability gaps | Latest-request ownership and playback error handling |
| Scene and parameter control | Implemented, limited live feedback | Persistent runtime lifecycle |
| Performance pads | Implemented, activation/layout gaps | Valid destinations and acknowledgment |
| Continuous mobile show output | Defective/incomplete | Render lifecycle and output wiring |
| Desktop remote control | Mockup only | Authenticated controller/host session |
| Mobile QA | Inadequate for release certification | Browser, physical-device and soak testing |

**Primary recommendation:** Resolve performance-session ownership before expanding engine availability or implementing new UI. Preserve the shared Cinema runtime, Audio Intelligence, Auto Performance behavior, preset contracts and performance-pad model. Do not introduce a separate mobile rendering engine or duplicate music analysis pipeline.

## 02. Scope and methodology

### 2.1 In scope

- Mobile device routing, orientation, safe areas, navigation and interaction state.
- Perform, Remote, Pads and Visualizer pages.
- Cinema 2.0 runtime creation, rendering suspension, scene activation, controls, transitions and output ownership.
- Shared audio engine, microphone permissions and interruption handling, saved-track loading, local file validation, transport and live analysis feedback.
- Shared pad destination routing, bank layout, activation state and touch interaction.
- Workspace checkpointing and recovery, performance/resource management, existing tests and CI configuration.
- Proposed remote connectivity and mobile output requirements relative to the included architecture design.

### 2.2 Evidence and limitations

This document consolidates the earlier audit and reopens the supplied ZIP to verify key source locations and the test inventory. Source references are repository-relative and refer to this archive, not a live branch. Line numbers may change in later revisions. The original review reported 12 independent TypeScript assertions (11 passed, 1 failed) against device detection and file validation; those results are carried forward from the earlier audit, not represented as a newly executed run for this document.

Dependency installation was blocked in the earlier audit (offline cache missing Zustand; regular installation timed out). Consequently, Vitest, lint, full TypeScript compilation, production build and Playwright execution were not verified. No physical iPhone, Android, external receiver, desktop/phone pairing, thermal or sustained GPU tests were performed. This report is not a full security penetration test, accessibility certification, production performance benchmark or exhaustive certification of every preset. No application source files were changed.

### 2.3 Finding classifications

| Classification | Meaning |
|---|---|
| Confirmed | A source-code path establishes the behavior; physical runtime consequences may still require testing. |
| Feature gap | A capability is missing from the mobile integration, including intentionally deferred features. |
| Race condition / lifecycle risk | A plausible ordering or lifecycle failure is supported by code; reproduction on target devices is required. |
| Performance / persistence risk | The implementation creates exposure to failure; actual frequency or magnitude is not measured. |
| Test-confirmed | The earlier audit reported a direct assertion showing the behavior. The intended product policy still needs confirmation where ambiguous. |
| QA gap | Missing verification coverage or release evidence. |

Severity definitions: **Critical** = blocks intended continuous show operation/output; **High** = can prevent reliable core performance or expose substantial missing capability; **Medium** = meaningful usability, compatibility, recovery or resource risk; **Low** = limited presentation/discoverability impact. P0–P3 implementation priority is proposed separately in the roadmap. Remote and casting severity assumes these are in the intended release scope; neither should be treated as a defect in an explicitly local-only beta.

## 03. Current mobile architecture

```mermaid
flowchart TD
    A[Authenticated application and device routing] --> B[MobileApp]
    B --> C[Perform]
    B --> D[Remote mockup]
    B --> E[Pads]
    B --> F[Visualizer]
    C --> G[Shared reactStore and Cinema inspector]
    E --> G
    F --> H[MobileAudioPanel and shared audio engine]
    B --> I[Cinema2Stage and Cinema2Runtime]
    H --> I
    G --> I
    B --> J{Visualizer selected and document visible?}
    J -->|Yes| K[Rendering resumes]
    J -->|No| L[Rendering suspended]
```

| Page | Current behavior | Main problem |
|---|---|---|
| Perform | Shared scene catalog and Cinema inspector; initially Presets tab | Stage hidden and suspended; no live preview or independent audio feedback |
| Remote | Hardcoded example desktop devices | No real pairing or command transport |
| Pads | Shared 20 performance pads split into two banks | Eligibility and acknowledgment defects; fixed-height grid |
| Visualizer | Canvas slot plus Mic/Track panel | Only page that explicitly enables rendering; no connected external output control |

`MobileApp.tsx` owns the stage outside the keyed page body, retains the last measured stage dimensions, and hides it with CSS when it is not needed visually. It also forces Cinema 2.0 as the active engine. Other engine choices are deliberately disabled on mobile. No preset is selected automatically when the workspace has no valid active preset; the empty state directs the user to Perform or Pads. These are useful foundations.

Positive implementations to retain:

- One shared audio engine, including microphone input and existing analysis/transport logic.
- One native Cinema 2.0 runtime and existing scene/parameter contracts.
- Reuse of production inspector, preset browser and performance-pad components.
- Phone-specific routing and cleanup of legacy layout preferences/query parameters.
- Safe-area-aware mobile shell (`100dvh`, `env(safe-area-inset-*)`).
- Direct microphone and file-picker initiation from user actions, with retry/permission guidance.
- Shared store/account state, runtime retirement capture and existing WebGL recovery/adaptation infrastructure.

## 04. Consolidated findings register

| ID | Finding | Severity | Classification | Proposed priority |
|---|---|---|---|---|
| MOB-001 | Rendering stops outside Visualizer | Critical | Confirmed | P0 |
| MOB-002 | No functional mobile casting or stage output integration | Critical | Feature gap | P0 if output is in scope |
| MOB-003 | Competing rendering suspension handlers | High | Confirmed design conflict | P0 |
| MOB-004 | Desktop remote control is a mockup | High | Feature gap | P2 / remote release gate |
| MOB-005 | No live visual feedback while adjusting controls | High | Confirmed | P1 |
| MOB-006 | Saved-track loading can override newer audio selection | High | Race condition | P0 |
| MOB-007 | Audio playback failures silently caught | High | Confirmed | P0 |
| MOB-008 | Microphone permission request may remain pending | High | Lifecycle risk | P0 |
| MOB-009 | Listening indicator does not establish actual signal health | High | Functional risk | P0 |
| MOB-010 | Pad can indicate success when activation fails | High | Confirmed code path | P0 |
| MOB-011 | Pad grid may be inaccessible in landscape | High | Layout defect | P1 |
| MOB-012 | Desktop scene transition pipeline absent on mobile | High | Feature gap | P1 |
| MOB-013 | Scene changes vulnerable to loss on refresh/termination | High | Persistence risk | P0 |
| MOB-014 | No dedicated mobile browser E2E suite | High | QA gap | P0 |
| MOB-015 | No active-session screen wake lock | Medium | Feature gap | P1 |
| MOB-016 | No dedicated mobile rendering quality policy | Medium | Performance risk | P1 |
| MOB-017 | Audio file size insufficient to bound decoded memory | Medium | Performance risk | P1 |
| MOB-018 | Audio controls inaccessible from Perform and Pads | Medium | UX gap | P1 |
| MOB-019 | No dedicated runtime error feedback on Perform or Pads | Medium | Confirmed integration gap | P1 |
| MOB-020 | Mobile audio analysis controls missing | Medium | Feature gap | P1 |
| MOB-021 | Navigation resets operator interaction context | Medium | Confirmed | P1 |
| MOB-022 | Small Android tablets can be classified inconsistently | Medium | Test-confirmed behavior / policy ambiguity | P1 |
| MOB-023 | File playback transport is incomplete | Medium | Feature gap | P1 |
| MOB-024 | Unsupported pad destinations appear empty | Low | Confirmed | P3 |
| MOB-025 | Local audio file button omits labeled presentation | Low | Confirmed | P3 |

## 05. Rendering and visual performance

### MOB-001 | Rendering stops outside Visualizer

**Severity:** Critical · **Status:** Open · **Evidence:** `src/components/vyzualz/mobile/MobileApp.tsx:53, 93–100, 117–132`; `src/components/vyzualz/cinema2/runtime/Cinema2Runtime.ts:632–648`.

The mobile shell claims the stage stays running and casting between pages (lines 32–35), but explicitly implements this suspension rule:

```tsx
const visible = page === 'Visualizer'
// ...
useEffect(() => {
  if (!runtime) return
  const apply = () => runtime.setSuspended(!visible || document.visibilityState === 'hidden')
  apply()
  document.addEventListener('visibilitychange', apply)
  return () => document.removeEventListener('visibilitychange', apply)
}, [runtime, visible])
```

`setSuspended(true)` changes the runtime phase, cancels the scheduled frame, emits a snapshot and returns. Resume schedules frames again. The runtime intentionally leaves the established visual/transport clock untouched, so this is not evidence that audio playback itself stops or that all clocks reset.

| Active page | Shell's intended runtime state |
|---|---|
| Visualizer, foreground | Active |
| Perform | Suspended |
| Pads | Suspended |
| Remote | Suspended |
| Browser hidden | Suspended |

**Impact:** A user can alter scene parameters or fire performance pads without a continuously rendered stage. Beat-driven animation, choreography and transition frames can be missed. Returning to Visualizer may produce a discontinuity even if the shared audio engine continued advancing. Actual visual behavior depends on the scene and clock recovery implementation; it was not measured.

**Recommended remediation:** Separate preview visibility from rendering demand. Keep the stage alive when an explicit performance session or output sink needs it, even if the canvas is not displayed on the current page. Retain a low-resource idle policy when no performance/output is active. Handle hidden documents according to browser capabilities rather than promising uninterrupted background rendering.

**Acceptance:** Start live input or track playback, activate a scene, navigate repeatedly between pages while instrumenting frame counters and audio position. The frame stream must not stop solely because the active foreground page changes during performance. Verify no duplicate runtimes or leaked animation loops.

### MOB-002 | Mobile external output not connected

**Severity:** Critical for intended mobile output · **Status:** Open / feature gap · **Evidence:** `MobileApp.tsx:117–132`, `MobileVisualizerPage.tsx:8–17` (both under `src/components/vyzualz/mobile/`); `src/components/vyzualz/react/Cinema2Stage.tsx:42, 250, 276`; `src/components/vyzualz/react/ReactView.tsx:927, 938, 1030`.

Desktop provides `onCanvasReady={setOutputCanvas}`, composes transition output and passes the authoritative canvas to `OutputCastControl`. The mobile shell omits the callback and does not mount this output control. The local visualizer is not equivalent to a clean external stage output.

Missing mobile integration includes canvas registration, cast/output connection state, recording controls, external output health, clean receiver output and transition-inclusive capture. Browser/OS mirroring capabilities are separate from a STAGELESS-managed output path and are not ruled out by this finding.

**Impact:** Mobile cannot be relied upon as a standalone STAGELESS stage-output host; there is no verified way to maintain application-managed output while using Perform or Pads.

**Remediation:** Connect an authoritative canvas provider to supported browser output mechanisms. Reuse existing output contracts where feasible, but distinguish Electron-only/native capabilities from browser capabilities. Make unsupported features explicit. Couple the output session to rendering demand and expose receiver health, connection state and disconnect/retry behavior.

**Acceptance:** Pair a supported receiver, verify clean visual content without controls, change pages and fire pads without stopping output, test receiver loss/reconnect, and verify proper teardown. For a remote-controller-only release, defer local casting explicitly rather than displaying an implied capability.

### MOB-003 | Competing lifecycle authorities

**Severity:** High · **Evidence:** `MobileApp.tsx:93–100`; `src/components/vyzualz/react/Cinema2Stage.tsx:156, 165, 197, 272`.

MobileApp suspends based on active page AND document visibility; Cinema2Stage has an independent handler that checks document visibility alone. These commands can disagree when the browser foregrounds while another mobile page is selected, or when a runtime is created/replaced. The final state depends on lifecycle/event ordering.

**Remediation:** Establish a single canonical lifecycle decision owner and a documented state machine. Stage code should receive the resolved demand rather than issue competing decisions. Keep initialization, context loss, recovery and disposal idempotent.

**Acceptance:** Exercise foreground/background, runtime creation, scene switching and page navigation in every order. Assert one final state per transition and no stale handler controlling a retired runtime.

### MOB-005 | No continuous live visual feedback in Perform

**Severity:** High · **Evidence:** `src/components/vyzualz/mobile/MobilePerformPage.tsx:21–43`, `MobileApp.tsx:53, 93–100`; `src/components/vyzualz/mobile/mobileApp.css:8–11`.

The inspector changes real runtime parameters, but the stage is both hidden and suspended during Perform. Persistent edits may succeed; live values dependent on frame progression can become stale. The operator has to leave the control surface to see the visual result.

**Remediation:** Offer a compact optional preview or an immediately accessible live preview surface while preserving the same rendering runtime. Display actual current scene, transition progress and parameter acknowledgment. Do not instantiate a second full Cinema scene for the preview.

**Acceptance:** Edit Pattern, Trigger, Auto Performance-compatible parameters and authored controls while music plays; observe continuous visible response on the preview or authoritative output. Existing Auto Performance locking and choreography behavior must remain unchanged.

### MOB-012 | Desktop scene-transition pipeline not integrated

**Severity:** High · **Evidence:** `src/components/vyzualz/react/ReactView.tsx:416, 430, 469, 927–938, 1030`; `MobileApp.tsx:117–132`.

Desktop owns stage identity, transition composition, output canvas and transition-aware capture. Mobile mounts Cinema directly without this composition layer. This does not mean every native in-scene animation is missing; it means desktop's scene-switching composition is not wired into this shell.

**Remediation:** Reuse the canonical transition composition, or define a supported shared equivalent. Handle scene load readiness, outgoing/incoming resources, transitions interrupted by newer selections, and output of the actual composited canvas. Avoid accumulating multiple heavyweight scenes beyond the intended transition window.

**Acceptance:** Switch system-to-system, system-to-user and user-to-user scenes using Perform and Pads. Check frame continuity, configured transition behavior, failure recovery and rapid repeated activation. Measure actual interruption and resource usage.

### MOB-019 | Runtime errors not surfaced on Perform or Pads

**Severity:** Medium · **Evidence:** `MobileApp.tsx:108–132`; `MobilePerformPage.tsx:42–43`; `MobilePadsPage.tsx:14–22`.

Mobile passes the runtime object to the inspector but does not establish a persistent operator-facing renderer health/error surface across pages. A missing runtime can yield an empty/control placeholder, and the user is not given a uniform distinction between loading, suspended, unavailable, context lost or failed. Existing stage-local error handling may still exist.

**Remediation:** Subscribe to the shared runtime phase and error/diagnostic state in the persistent session. Expose concise status, actionable recovery and a last-failure reason without overwhelming the control surface.

**Acceptance:** Force unsupported WebGL, asset load failure and context loss during Perform/Pads; verify actionable status appears without navigating to Visualizer, and recovery never falsely reports a healthy stage.

## 06. Audio input, intelligence and transport

The current microphone implementation is not simply absent. `src/hooks/useAudioEngine.ts` requests capture from a user action, uses the system microphone for mobile, attempts to disable voice-call processing, retries unsupported constraints, bounds the AudioContext resume wait and cleans up obsolete streams. Live analysis does not route microphone audio back to the speakers by default. These should be preserved. The prior report of a phone microphone not working cannot be conclusively diagnosed without browser/device logs and real capture testing.

### MOB-006 | Saved-track load can override latest audio selection

**Severity:** High · **Evidence:** `src/components/vyzualz/mobile/MobileAudioPanel.tsx:34–74, 112`; `src/audio/savedTrackLoader.ts:27, 156–168, 181–187`.

The shared loader supports `shouldCommit`, but mobile supplies only `{ autoplay: true }`. A saved track can be resolving a signed URL or retrieving analysis while the user switches to Mic or selects a local file. The saved-track buttons are disabled while a track request is pending, but alternative source operations are not guarded by the same global request identity. Page unmount also resets the panel's pending state.

**Predicted reproduction:** Delay a saved-track request, switch to Mic and start capture (or choose a local file), then allow the first request to resolve. It may commit stale audio state and invoke file playback. This is a code-supported race, not a previously demonstrated physical-device failure.

**Remediation:** Centralize audio intent in a persistent controller; increment an operation revision for every explicit source or track selection; pass `shouldCommit` into the loader and guard all mutations, errors and finalizers. Abort network requests where possible and invalidate old requests even where abort is unsupported. Never let stale completion clear a newer pending indicator.

**Acceptance:** Automated deferred-promise tests for saved A → microphone, saved A → local file, saved A → saved B across remount, and logout during load. Only the latest intent may alter source, track, playback or visible errors.

### MOB-007 | Playback rejection is swallowed

**Severity:** High · **Evidence:** `src/hooks/useAudioEngine.ts:1680–1698` (especially 1697); `src/audio/savedTrackLoader.ts:168,187`.

```ts
if (ctx.state === 'suspended') ctx.resume()
el.play().then(() => setIsPlaying(true)).catch(() => { /**/ })
```

The playback promise rejection is discarded and the resume operation is not awaited here. The asynchronous saved-track flow may also call playback outside the original user gesture. Mobile browser autoplay restrictions, unsupported media or interrupted contexts may prevent playback after a successful load.

**Impact:** A track may be listed as loaded without actually playing, while the user has no explanation or recovery instruction. A failed readiness guard can also return before attempting playback.

**Remediation:** Return or publish a structured playback result (playing, loaded/awaiting gesture, blocked, failed). Distinguish autoplay rejection from decode/network failure and transport readiness. Provide a visible tap-to-play recovery path. Preserve existing Show Manager transport guards and do not treat blocked playback as success.

**Acceptance:** Reject `HTMLMediaElement.play()` and AudioContext resume in tests; simulate autoplay blocking after asynchronous saved-track fetch; verify a visible reason, no false playing state and successful manual retry.

### MOB-008 | Microphone permission requests can remain pending

**Severity:** High · **Evidence:** `MobileAudioPanel.tsx:30–46, 78–89`; `src/hooks/useAudioEngine.ts:907–942`; `MobileApp.tsx:107–112`.

The panel sets a component-local pending ref/state, disables the microphone button and Track tab during connection, and waits for the source promise to settle. `getUserMedia()` can remain pending while the browser waits for permission; the bounded resume wait occurs after capture resolves. Navigating away destroys the panel's pending indicator, not necessarily the outstanding browser request.

**Remediation:** Move request ownership into the persistent audio session. Add an explicit cancellation/recovery action that invalidates the request token; browser permission dialogs themselves may not be programmatically dismissible. Stop any late-arriving stream that belongs to a cancelled request. Show secure-context/permission/device errors where available and avoid presenting a timeout as a definite permission denial.

**Acceptance:** Ignore the browser prompt, navigate away/back, cancel, retry and grant permission late. Verify only one accepted stream exists, late streams are stopped, and the user can recover without reloading the app.

### MOB-009 | Listening does not establish actual signal health

**Severity:** High · **Evidence:** `MobileAudioPanel.tsx:36, 76–89`; shared engine capture and analysis lifecycle in `src/hooks/useAudioEngine.ts`.

The status predicate is `engine.source === 'microphone' && engine.liveInputActive`. This is capture/engine state, not independent proof that meaningful samples arrive or that Audio Intelligence is receiving useful signal. The shared engine already has ended-stream and context recovery behavior, but the mobile status is too coarse for venue operation.

**Recommended health states:** disconnected; connecting/permission pending; connected with valid signal; connected with no signal; clipping; interrupted/muted; error/recovery. Display actual dBFS and signal freshness, and distinguish expected silence or gating from hardware failure. BPM should include confidence/unknown status rather than fabricate certainty.

**Acceptance:** Test silence, loud input, clipping, muted/ended tracks, phone interruptions, background/foreground and Bluetooth/USB route changes. Verify capture status, signal level, analysis-active state and actual scene response agree.

### MOB-017 | Compressed file size does not bound memory

**Severity:** Medium · **Evidence:** `src/components/vyzualz/mobile/mobileAudioFiles.ts:1–20`; `MobileAudioPanel.tsx:49–62`.

The validator caps compressed/on-disk size at 100 MiB and accepts either an audio MIME type or a recognized extension. It is a basic filter, not a decode/codec verification step. A file with a misleading `.mp3` extension can pass. The shared analysis path can decode an entire track, whose PCM allocation is much larger than compressed storage.

Illustrative 44.1 kHz stereo, 32-bit float PCM estimates (duration × 44,100 × 2 × 4 bytes; excludes rendering, temporary buffers and analysis):

| Duration | Approximate decoded PCM |
|---|---:|
| 5 minutes | 101 MiB |
| 15 minutes | 303 MiB |
| 30 minutes | 606 MiB |
| 60 minutes | 1,211 MiB |

**Remediation:** Retain the basic filter, but add duration/codec awareness, decode errors with useful recovery, estimated memory budgeting and cancellation. Explore streaming or reduced-memory analysis for longer DJ sets; do not claim a browser-independent safe memory threshold.

**Acceptance:** Test empty, misnamed, corrupt, unsupported-codec, normal and long compressed files. Confirm no uncontrolled decode or app termination under supported limits and clear user-facing errors when decoding fails.

### MOB-018 | Audio controls unavailable across operator pages

**Severity:** Medium · **Evidence:** `MobileApp.tsx:107–112`; `MobileVisualizerPage.tsx:16`.

Audio controls are mounted only inside Visualizer. Perform and Pads have no persistent signal, source or playback state surface. The user must interrupt their interaction flow to inspect the audio source or stop capture.

**Remediation:** Introduce a compact persistent audio status/control surface, consistent with existing STAGELESS controls, across performance pages. Include source, play/pause or stop, signal/analysis health and a direct route to expanded audio controls. Preserve operator screen space.

**Acceptance:** Start capture/playback, fire pads, edit scene controls, inspect audio health and stop capture without losing the current pad bank or inspector context.

### MOB-020 | Live analysis controls not exposed adequately

**Severity:** Medium · **Evidence:** `MobileAudioPanel.tsx:77–119`; shared `useAudioEngine.ts`; `MobilePerformPage.tsx:42–43`; `Cinema2InspectorPanel.tsx:32–40, 55–58`.

The dedicated mobile audio panel exposes basic microphone start/stop and playback. It does not provide a dedicated input meter, frequency bands, BPM confidence, input sensitivity, gate, analysis health or input device selection. The shared React inspector may expose some analysis controls indirectly when a scene is available; therefore the gap is the lack of a coherent mobile audio surface, not a claim that no shared analysis control can ever be reached.

**Remediation:** Audit actual mobile accessibility of shared analysis controls, then expose essential operator functions: dBFS, frequency-band activity, detected BPM/confidence, sensitivity, noise gate, supported input route selection, signal health and recovery. Do not change Music Intelligence algorithms simply to accommodate the UI. Device switching must respect browser-supported capabilities.

**Acceptance:** On supported phones and audio routes, verify user adjustments affect the correct shared engine, meters reflect actual samples, analysis continues across pages and unsupported device selection is explained.

### MOB-023 | Incomplete transport

**Severity:** Medium · **Evidence:** `MobileAudioPanel.tsx:97–119`.

The file panel has play/pause, track name, elapsed time and duration, but no visible seek control, waveform scrubber, volume control, previous/next actions, beat grid or arrangement display. Not all desktop features are mandatory for mobile, but transport positioning is especially important for rehearsal and performance.

**Remediation:** Prioritize seek, playback health and time display; add waveform and structure data when available. Volume and previous/next should follow a clearly supported playlist model. Do not imply analysis is available for tracks whose analysis has not been produced.

**Acceptance:** Verify seeking aligns transport and Cinema audio-driven timing, scrubbing handles cancellation, playback position is accurate and unavailable analysis is explicitly distinguished from silence.

### MOB-025 | Local file picker button lacks labeled presentation

**Severity:** Low · **Evidence:** `MobileAudioPanel.tsx:87–96`; shared `IconChipButton` in `src/components/vyzualz/react/controls/IconChipButton.tsx`.

The microphone button supplies `labeled`; the local file-picker button supplies text children but omits that flag. The production icon-chip presentation can hide the descriptive text, reducing discoverability and potentially affecting its accessible name depending on component behavior.

**Remediation:** Use the intended labeled presentation or an explicit accessible label and visible file-selection affordance. Keep file-picker invocation directly tied to a user gesture.

**Acceptance:** Verify visible wording, accessible name, touch target and native picker opening on iOS and Android.

## 07. Performance pads and scene activation

Mobile uses the shared 20-pad model: Pads 1 contains pads 1–12 and Pads 2 contains pads 13–20. It reuses the existing performance-pad component rather than creating independent assignments. This is appropriate.

### MOB-010 | Pad selection may falsely signal activation success

**Severity:** High · **Evidence:** `src/features/performancePads/performancePadSets.ts:97–99`; `src/stores/reactStore.ts:8899–8927`; `src/components/vyzualz/react/ReactPerformancePads.tsx:145–158,209`.

```ts
export function isMobileUsablePad(pad: ReactPerformancePad): boolean {
  return pad.destination?.engineId === 'cinema2'
}
```

The mobile eligibility filter verifies engine identity, not the existence, availability or validity of the destination. The store's legacy Cinema destination branch sets `activePadId` even when the workspace is unchanged. The native-destination branch also invokes activation and then sets activePadId without an explicit success result in this wrapper. An unchanged workspace can be legitimate when reselecting the active scene; it must not be treated automatically as a failure or success without destination validation.

**Impact:** An active pad can disagree with the actual stage, particularly when its scene has been removed, is invalid or fails to activate. Highlighting a pad is not proof that the destination rendered successfully.

**Remediation:** Validate pad destinations; return an explicit activation outcome (accepted/loading, active, rejected, failed or already active). Correlate scene/runtime readiness with the request. Update the confirmed active pad only when the intended scene becomes active; preserve the previous state on failure. Keep pending and confirmed styling distinct.

**Acceptance:** Test valid native and legacy Cinema destinations, deleted/invalid targets, same-scene reactivation, unsupported engines, failed resource initialization and rapid A→B activation. Assert highlighted pad and actual stage identity converge, with failures visible.

### MOB-011 | Fixed pad grid clips in landscape

**Severity:** High · **Evidence:** `src/components/vyzualz/mobile/mobileApp.css:30`; `src/components/vyzualz/layout/mobileScreens.css:74–76`.

The CSS fixes four rows at 94px, with 4px gaps, giving 388px of grid height before bank tabs, padding, header, bottom navigation and safe areas. The Pads body uses `overflow: hidden; justify-content: flex-end;`, so short landscape viewports can clip the upper rows or tabs.

```css
/* simplified relevant declarations */
grid-template-rows: repeat(4, 94px);
overflow: hidden;
justify-content: flex-end;
```

For an illustrative 393px-high landscape viewport with 140px of surrounding interface, only 253px remain, or 135px less than the grid requires. This is a geometry estimate, not a screenshot measurement.

**Remediation:** Make layout responsive to available height as well as width. Consider a landscape-specific column/row arrangement, adaptive row heights with sensible touch targets, and an accessible overflow fallback. Keep bank controls visible and avoid unsafe-area overlap.

**Acceptance:** Both banks and all pads are reachable in compact portrait, landscape, dynamic browser viewport and notched-device safe areas. Verify no accidental overlapping hit regions or clipped bank controls.

### MOB-024 | Unsupported destination appears empty

**Severity:** Low · **Evidence:** `src/components/vyzualz/react/ReactPerformancePads.tsx:209`; `src/features/performancePads/performancePadSets.ts:97–99`.

`hasDestination` combines assignment existence with mobile usability. An assigned desktop-only pad is treated as having no usable destination rather than clearly identifying its existing assignment as unsupported.

**Remediation:** Distinguish unassigned, assigned/available, assigned/unsupported, unavailable/deleted and pending. Retain desktop pad metadata and prevent unsupported activation rather than silently clearing or relabeling assignments as empty.

**Acceptance:** Desktop-only pads show their identity and mobile limitation, cannot activate by tap or shortcut, and retain their assignments after synchronization.

### 7.4 Additional pad observations (not separate severity-counted findings)

| Observation | Risk / required verification |
|---|---|
| Activation uses shared click behavior | Measure tap-to-command and tap-to-visible-frame latency; avoid double firing if moving to pointer-down activation. |
| Native/legacy Cinema path clears `performancePadTransition` | Verify whether configured transition duration is applied elsewhere; integrate the canonical transition contract if missing. |
| Bank state is local (`MobilePadsPage.tsx:15`) | Returning from another page resets to Pads 1; covered by MOB-021. |
| Existing pointer capture and cancellation | Retain and validate multi-touch, touch cancellation, scroll conflict and pressed-state cleanup. |
| Rapid scene switching | Test resource cancellation, final scene identity, transition interruption and memory leakage. |

## 08. Remote control and connectivity

### MOB-004 | Remote page is a nonfunctional mockup

**Severity:** High for intended controller scope · **Evidence:** `src/components/vyzualz/mobile/MobileRemotePage.tsx:3–15`; `DRMVYZ_Mobile_Performance_Architecture_Design.md` (architecture proposal included in the repository).

The component explicitly states that controlling a desktop from a phone is a later phase. Studio Mac and Laptop are hardcoded sample entries; Connect buttons are disabled. This is an intentional incomplete feature, not evidence that an existing remote session has broken.

| Capability | Mobile Remote page status |
|---|---|
| Discover live desktop hosts | Not wired |
| Pair/authenticate controller | Not wired |
| Authorized performance room/session | Not wired |
| Receive active scene and performance state | Not wired |
| Activate scene/fire pad on desktop | Not wired |
| Adjust allowed performance controls | Not wired |
| Monitor host audio/output health | Not wired |
| Command acknowledgment and failure feedback | Not wired |
| Reconnect and resynchronize | Not wired |
| Disconnect/revoke controller | Not wired |

**Target design:** Desktop remains the authoritative renderer, Audio Intelligence owner and output host during remote mode. Mobile becomes a lightweight authenticated controller. Use semantic commands (activate scene, fire pad, set allowed parameter) rather than arbitrary remote store mutation. Use explicit authorization, session-scoped permissions, message validation, sequence/command IDs, acknowledgments, rejection handling and state resynchronization. Protect physical LaserDMX output within the trusted host authorization boundary. These are proposed requirements, not findings of existing exploitable vulnerabilities.

```mermaid
flowchart LR
    M[Mobile controller] <-->|Authorized commands and acknowledgments| S[Performance session]
    S <-->|Canonical state and health| D[Desktop host]
    D --> R[Cinema runtime and Audio Intelligence]
    R --> O[Venue output]
```

**Acceptance:** Pair a real phone and desktop; verify scene/pad/control updates, acknowledgment and observed stage change; reject unauthorized, revoked, malformed or stale commands; simulate network loss and reconnect to current authoritative state. Prevent disconnected commands from unexpectedly firing when the connection returns. Keep local and remote mode explicitly distinguishable.

## 09. Mobile usability and compatibility

### MOB-015 | No active-session wake lock

**Severity:** Medium · **Evidence:** Mobile shell and page lifecycle integration; no mobile wake-lock ownership identified in the original review.

Phone auto-lock can suspend the visible document, animation frames and audio capture/analysis. There is no explicit active-performance screen wake-lock integration in the shell.

**Remediation:** Request a supported screen wake lock only during a user-initiated active session, release it when ending the session, and reacquire after foregrounding when appropriate. Clearly communicate unsupported/denied states. Do not promise background GPU/audio execution or bypass OS power management.

**Acceptance:** Test short screen timeout, explicit lock, unlock, foreground recovery, low-power mode, unsupported browsers and session teardown.

### MOB-021 | Page navigation destroys operator context

**Severity:** Medium · **Evidence:** `MobileApp.tsx:107–112`; `MobilePerformPage.tsx:22–23`; `MobilePadsPage.tsx:15`; `MobileAudioPanel.tsx:27–32`.

```tsx
<div className="mpm-body" key={page} data-mobile-page={page}>
```

The keyed page tree remounts when navigating. The previous Perform tab/surface, pad bank, audio tab, loading and error state can reset. Shared runtime/store state may survive, but component-local interaction state does not.

**Remediation:** Persist operator context in an appropriate session/UI state owner. Avoid blindly mounting every heavyweight component simultaneously; retain state independently of mounting. Move pending audio requests and health above page lifetime.

**Acceptance:** Switch from Controls/React or Pads 2 to another page and return. Verify tab, bank, scroll context where appropriate and active audio operation remain consistent. Account changes must reset user-specific state correctly.

### MOB-022 | Device-routing policy inconsistency

**Severity:** Medium · **Evidence:** `src/components/vyzualz/mobile/mobileDevice.ts:17–31,46–58`; `mobileDevice.test.ts` in the same directory.

Phone detection is robust to recognized phone user agents, desktop-site mode, mouse and orientation. Legacy preference/query overrides are removed. An Android tablet user agent with a physical screen short side of 600 CSS px and touch support, however, passes the phone-sized-screen condition before the tablet exclusion.

| Device scenario | Earlier audit result |
|---|---|
| iPhone / desktop-sized viewport | Mobile |
| Android phone landscape | Mobile |
| Phone requesting desktop site | Mobile |
| Recognized iPad | Desktop |
| Standard desktop | Desktop |
| Android tablet at 600px short side | Mobile |

The last behavior conflicts with a blanket interpretation of tablet exclusion, but may be intentional for phone-sized devices. Confirm the intended small-tablet/foldable policy before changing precedence, because simply moving the tablet check can break phones requesting desktop sites. Routing is determined at application load; foldable and dynamic configurations require verification.

**Remediation:** Define explicit routing rules and precedence for known phones, known tablets, desktop-site UA changes, small touch displays and foldables. Preserve the requirement that real phones cannot be stranded in desktop mode by old preferences or an in-app layout swap.

**Acceptance:** Expand device fixtures and test actual browsers. Verify no legacy `view` parameter or storage value overrides real phone routing, and confirm small-tablet behavior against the approved policy.

### 9.4 Additional operator usability gaps

- No dedicated fullscreen mobile visualization control identified; establish a supported fullscreen/clean preview mode with browser fallback.
- No unified performance health panel showing rendering, audio, scene and connection status.
- No persistent next/previous scene actions or dedicated account/settings navigation in the mobile page header; review whether required for the supported operator scope.
- Mobile CSS hides `.rv-ctrl-description`, `.rv-ctrl-info` and `.rv-control-helper-copy` (`mobileApp.css:66–71`, `mobileScreens.css:87–90`). Retain compact layout but expose reasons for disabled, locked or unavailable controls.
- Verify accessibility of all reused sliders, tabs, popovers, toggles, dialogs and pads, including accessible names, focus, touch targets, keyboard interaction, reduced motion and screen-reader announcements. These are QA requirements, not certified accessibility failures.

## 10. Persistence and data integrity

### MOB-013 | Authored scene edits may be lost on refresh or termination

**Severity:** High · **Evidence:** `MobileApp.tsx:39–44,61–66,130–131`; `MobilePerformPage.tsx:42–43`; `src/components/vyzualz/react/Cinema2InspectorPanel.tsx:38–39,58–67`; `ReactView.tsx:1120`.

Mobile captures workspace state via `onRuntimeRetiring`. The inspector directly uses the runtime parameter state. Desktop supplies an `onTextChange` checkpoint callback; mobile omits it. No equivalent continuous mobile workspace checkpoint is established in the shell. Shared stores may persist other state independently, so the scope is authored runtime edits that have not yet been serialized, not a claim that all account data is lost.

A mobile browser can terminate a page without executing orderly React retirement. A refresh, app switch, crash or memory-pressure termination can therefore lose edits made since the last successful checkpoint.

**Remediation:** Checkpoint serialized authored state on meaningful parameter edits (debounced), text changes, scene switching and visibility/page lifecycle events. Use durable local persistence and appropriate account synchronization. Handle pending writes and conflict resolution; do not rely exclusively on final asynchronous unload writes. Avoid persisting transient choreography, GPU handles or runtime-only values. Scope checkpoints by account and scene identity and prevent stale writes from overwriting newer changes.

| Event | Required expected behavior |
|---|---|
| Parameter adjustment | Debounced authored-state checkpoint |
| Text edit | Immediate or short-debounce checkpoint |
| Scene switch | Preserve outgoing authored scene before replacement |
| Document background | Best-effort flush; prior durable checkpoint remains recoverable |
| Refresh/termination | Restore most recent successfully persisted state |
| Offline changes | Explicit pending state and safe reconciliation |
| Sign out/account switch | Prevent cross-account data leakage; release active resources |

**Acceptance:** Modify persistent parameters and text, refresh without orderly retirement, simulate background termination, switch scenes rapidly, disconnect/reconnect and sign out. Compare serialized state, account identity and restored values. Verify runtime-only automation values never overwrite authored settings.

## 11. Resource management and performance

### MOB-016 | No mobile-specific rendering quality policy

**Severity:** Medium · **Evidence:** `src/components/vyzualz/react/Cinema2Stage.tsx:136–153` (uses `quality: 'high'`); shared Cinema runtime diagnostics and adaptation.

The shared high tier was reported in the original review to cap device pixel ratio at 1.5; the Cinema runtime has adaptive performance and context-recovery mechanisms. Mobile therefore has existing safeguards, but no distinct capability/quality policy was identified for mobile GPU, memory, thermal pressure and scene complexity.

**Remediation:** Establish mobile capability and sustained performance budgets; reuse shared adaptation. Evaluate expensive GLB scenes, post-processing, particles, shadows and high geometry counts. Expose compatibility and quality status; do not automatically enable unsupported engines or silently change authored visual behavior beyond documented quality settings.

| Proposed tier (not measured) | FPS target | DPR ceiling | Intent |
|---|---|---|---|
| Performance | 30 | 1.0 | Reduce render/effect cost |
| Balanced | 30–60 | 1.25 | Adaptive middle tier |
| Quality | 60 when sustainable | 1.5 | Higher capability devices |

**Acceptance:** Profile representative low, medium and high capability devices with representative Cinema scenes during at least 60 minutes of playback/capture. Track frame pacing, dropped frames, scene load time, memory pressure, thermal degradation, context loss and recovery. Establish supported device/scene combinations based on actual results.

### 11.2 Additional resource observations

- `MobileAudioPanel.tsx:34` loads the saved-track library every time the panel mounts. Since navigation destroys the page, repeated Visualizer visits can trigger redundant work. The original review also noted cleanup work in shared library loading. Cache/deduplicate refreshes and invalidate on meaningful changes.
- Shared authenticated initialization/model preparation occurs before the mobile shell in the original review. Profile startup and defer unnecessary desktop-only services without weakening auth or required account initialization.
- Measure asset load/disposal across repeated scene switching. Reuse the existing asset lifecycle and context recovery; ensure cancellation does not leak textures, geometry, audio nodes, event handlers, media tracks or object URLs.
- Preserve browser constraints: foreground performance is distinct from hidden-tab/background execution. Use a desktop host when uninterrupted external output is required beyond what a phone browser can guarantee.

## 12. Automated testing and QA assessment

### 12.1 Existing test inventory (corrected during document preparation)

| Test file (under `src/components/vyzualz/mobile/`) | Cases | Focus |
|---|---:|---|
| `mobileDevice.test.ts` | 8 | Phone/tablet routing, fallback, legacy preference/URL cleanup, blocked storage |
| `MobileAudioPanel.test.tsx` | 10 | Default mic request, denied permission recovery, picker, local playback/source switch, invalid files, track name, file validator |
| `MobilePads.test.tsx` | 5 | Bank count, Cinema pad activation, unsupported shortcuts, engine selection eligibility |
| **Total** | **23** | Dedicated mobile test declarations |

The earlier chat audit stated 22 (9 audio tests). Reinspection of the archive finds **10** audio tests and **23** total; the count is corrected here. Test declarations are not passing test results. Mocked audio engine calls do not prove real microphone capture or playback; a store/pad test does not establish that the intended GPU frames or output transition completed.

### 12.2 Prior independent checks and execution status

The original audit reported direct assertions against the actual device-detection and audio-file-validation TypeScript functions: **12 executed, 11 passed, 1 failed**. The failed assertion was the small Android tablet classification described in MOB-022. It also observed that a recognized audio extension is accepted even when MIME identifies another type. These checks are narrower than the repository's full test suite and were not rerun during this document preparation.

| Verification | Status |
|---|---|
| Static mobile source review and key source reinspection | Completed |
| Shared audio/runtime/store integration review | Completed in earlier audit |
| Dedicated mobile test inventory | Rechecked; 23 declarations |
| Independent TypeScript assertions | Earlier audit: 11/12; not rerun |
| Full Vitest suite | Blocked in earlier audit |
| ESLint and full typecheck | Not verified |
| Production build | Not verified |
| Playwright browser suite | Not verified |
| Physical iPhone/Android tests | Not performed |
| External output and remote pairing tests | Not performed |
| GPU, memory and thermal profiling | Not performed |

### MOB-014 | No dedicated mobile browser end-to-end release gate

**Severity:** High · **Evidence:** `playwright.config.ts:84–123`; `.github/workflows/ci.yml`; existing dedicated mobile unit/component files above.

Playwright defines Desktop Chrome and an optional authenticated Desktop Chrome project. No dedicated mobile WebKit/Safari or Android-style Chromium project is defined there. Existing CI is primarily desktop Chromium-based and does not establish a mobile performance release gate.

**Remediation:** Add mobile viewport/touch browser projects, including WebKit and Chromium, with controlled audio permissions and deterministic media fixtures. Run authenticated critical paths where supported. Add real-device tests because desktop emulation cannot reproduce actual mobile GPU, audio permission dialogs, interruptions, codecs or thermal behavior.

**Minimum regression layers:**

| Layer | Required coverage |
|---|---|
| Unit | Device precedence, memory estimates, audio intent revision, destination validity, lifecycle decisions |
| Component | Pending/failed UI, pad bank responsiveness, accessible controls, persistent operator context |
| Integration | Runtime/audio lifecycle, scene acknowledgment, checkpoint restore, transition and output orchestration |
| Browser E2E | Mobile login/routing, navigation, scene selection, audio, pads, failure/recovery paths |
| Physical device | Real microphone, autoplay, audio route changes, interruptions, safe areas, actual GPU rendering |
| Soak/performance | Extended shows, repeated scene changes, memory, frame pacing, thermal behavior |
| Remote/security | Pairing, authorization, invalid/stale/replayed commands, revoke, reconnection and resync (when implemented) |

**Acceptance:** Required checks run in CI, emit failure traces/screenshots and block mobile promotion on critical regressions. Real-device and output/remote certification remain separate release evidence.

## 13. Acceptance test matrix

All cases below are **Not Run / Pending** as physical-device or end-to-end acceptance tests, unless separately evidenced in a future test record. They are proposed test specifications, not claims of passing results. For every execution record build/commit, device, OS/browser version, viewport/orientation, audio source, scene, network, reproduction steps, expected/actual result, artifacts and associated defect IDs.

### 13.1 Routing and layout (6 cases)

| Test | Procedure / expected result | Finding |
|---|---|---|
| QA-001 | Authenticate on physical iPhone Safari; mobile shell selected automatically. | MOB-022 |
| QA-002 | Authenticate on iPhone Chrome; correct mobile routing and accessible controls. | MOB-022 |
| QA-003 | Authenticate on Android Chrome; correct mobile routing. | MOB-022 |
| QA-004 | Use Request Desktop Site, legacy `view` URL and stored preference; recognized phone remains mobile. | MOB-022 |
| QA-005 | Rotate portrait/landscape on compact and standard phones; all controls remain reachable. | MOB-011 |
| QA-006 | Open keyboard, expand browser chrome and test notches/safe areas; controls remain visible and usable. | MOB-011, MOB-021 |

### 13.2 Microphone and analysis (8 cases)

| Test | Procedure / expected result | Finding |
|---|---|---|
| QA-007 | First use: grant mic permission and play audible music; valid signal and reactive rendering observed. | MOB-009 |
| QA-008 | Deny permission, change settings and retry; actionable error and successful recovery. | MOB-008 |
| QA-009 | Leave prompt unanswered, navigate, cancel and retry; no stuck pending state or leaked stream. | MOB-008 |
| QA-010 | Feed controlled audio including silence and loud passages; signal and BPM/confidence respond correctly. | MOB-009, MOB-020 |
| QA-011 | Interrupt or disconnect microphone; report interruption and recover or offer actionable retry. | MOB-009 |
| QA-012 | Change Bluetooth/USB input route where supported; status accurately reflects actual route/capture. | MOB-009, MOB-020 |
| QA-013 | Start mic and switch between all pages; no accidental stop, duplicate capture or stale indicator. | MOB-001, MOB-018, MOB-021 |
| QA-014 | Delay a saved track, then switch to mic; old request must not replace the latest source. | MOB-006 |

### 13.3 File playback (6 cases)

| Test | Procedure / expected result | Finding |
|---|---|---|
| QA-015 | Select local MP3, WAV and M4A on supported devices; audible playback, valid analysis and time display. | MOB-007, MOB-023, MOB-025 |
| QA-016 | Select corrupt, misnamed or unsupported audio; visible error and safe recovery. | MOB-017 |
| QA-017 | Select an account-saved track; correct audio, metadata, playback and analysis linkage. | MOB-006, MOB-007 |
| QA-018 | Force autoplay rejection; loaded/blocked state and manual play recovery. | MOB-007 |
| QA-019 | Simulate expired signed URL, slow connection and failure; latest request remains authoritative. | MOB-006, MOB-007 |
| QA-020 | Use large/long compressed tracks near supported limits; safe memory policy, cancellation and explicit failure. | MOB-017 |

### 13.4 Cinema rendering and controls (8 cases)

| Test | Procedure / expected result | Finding |
|---|---|---|
| QA-021 | Load every supported system scene in the approved mobile compatibility set. | MOB-016, MOB-019 |
| QA-022 | Load user scene data and supported media; correct restore and visible rendering. | MOB-013, MOB-019 |
| QA-023 | Perform edits while audio is active; continuous frames and immediate visual feedback. | MOB-001, MOB-005 |
| QA-024 | Fire pads while output is running; frame loop continues across navigation. | MOB-001, MOB-010 |
| QA-025 | Exercise Pattern Change, Trigger and Auto Performance; existing timing/lock contracts preserved. | MOB-005 |
| QA-026 | Switch scenes repeatedly; transitions complete and output identity matches selection. | MOB-012 |
| QA-027 | Force WebGL context loss or asset failure; recover or clearly report failure without stale healthy state. | MOB-019 |
| QA-028 | Edit persistent scene parameters/text and refresh; restore last checkpointed authored values. | MOB-013 |

### 13.5 Performance pads (6 cases)

| Test | Procedure / expected result | Finding |
|---|---|---|
| QA-029 | Verify all 20 account pad assignments match desktop; no assignment corruption. | MOB-010, MOB-024 |
| QA-030 | Inspect both banks in portrait and landscape; all pads accessible. | MOB-011 |
| QA-031 | Activate missing or unsupported destinations; explicit reason, no false success. | MOB-010, MOB-024 |
| QA-032 | Fire rapid consecutive and simultaneous touches; deterministic final activation and no leaks. | MOB-010, MOB-012 |
| QA-033 | Trigger pointer cancellation/scroll/gesture interruption; pressed state clears and no unintended trigger. | MOB-011 |
| QA-034 | Compare selected pad, active scene ID and rendered stage after success, failure and same-scene selection. | MOB-010 |

### 13.6 Remote and output (6 cases; future feature acceptance)

| Test | Procedure / expected result | Finding |
|---|---|---|
| QA-035 | Pair authenticated phone to real desktop session; identify correct host and scope. | MOB-004 |
| QA-036 | Send scene/pad/parameter commands; acknowledged result and synchronized authoritative state. | MOB-004 |
| QA-037 | Reject unauthorized, revoked, stale and malformed commands; no unintended host action. | MOB-004 |
| QA-038 | Disconnect network, reconnect and resynchronize; no replay of obsolete performance commands. | MOB-004 |
| QA-039 | Maintain supported external output while navigating all mobile pages and firing pads. | MOB-001, MOB-002 |
| QA-040 | Receiver displays clean authoritative canvas and transition composition without operator UI. | MOB-002, MOB-012 |

### 13.7 Reliability and lifecycle (6 cases)

| Test | Procedure / expected result | Finding |
|---|---|---|
| QA-041 | Use supported screen wake lock during performance, then release on session end. | MOB-015 |
| QA-042 | Background/foreground and replace runtime in different orders; correct resolved suspension/recovery. | MOB-003 |
| QA-043 | Perform at least 60 minutes of microphone-driven visualization; monitor frame pacing and interruptions. | MOB-009, MOB-016 |
| QA-044 | Perform at least 60 minutes of file-driven visualization with repeated scene switching; monitor memory and playback. | MOB-007, MOB-016, MOB-017 |
| QA-045 | Sign out during capture/load/performance; release microphone, runtime, pending work and user-specific state. | MOB-006, MOB-008, MOB-013 |
| QA-046 | Change authored state offline, interrupt network and reconnect; checkpoint remains correct and account-isolated. | MOB-013 |

### 13.8 Additional targeted regression checks

- [ ] Saved A → local file → saved B with deferred asynchronous completion: last request wins.
- [ ] Navigate away from Pads 2 and return; bank and useful control context retained.
- [ ] Seek during file playback; time, reactive rendering and analysis stay aligned.
- [ ] Local-file button visible and accessible; native picker opens from direct interaction.
- [ ] Existing desktop Cinema, Audio Intelligence, Auto Performance, pad transitions and Output Cast regressions remain green.
- [ ] All new status values reflect observed engine/runtime state rather than optimistic UI assumptions.

### 13.9 Device and environment coverage

| Environment | Test purpose |
|---|---|
| Physical recent iPhone, Safari | Primary iOS routing, real microphone, playback, WebGL and lifecycle |
| Physical iPhone, Chrome | Alternate browser UX and permission handling; verify actual engine/OS behavior |
| Physical recent Android, Chrome | Primary Android routing and live capture |
| Lower-capability Android | GPU, memory, long-session degradation and low-quality policy |
| Compact phone and notched phone | Safe areas, touch, orientation and viewport fit |
| Small tablet and foldable | Routing policy and dynamic configurations |
| Desktop mobile preview + mobile browser emulation | Repeatable CI component/browser regressions, not physical-device certification |
| Desktop host + phone | Authenticated remote command/state/output acceptance |
| Supported TV/projector/receiver | Clean external output, receiver failure/reconnect |
| Slow/offline/intermittent network | Track loading, account sync and remote recovery |

### 13.10 Proposed nonfunctional targets

These are suggested acceptance thresholds, not measured results or contractual guarantees. Final supported hardware and scene-specific budgets require owner approval and benchmarking.

| Metric | Proposed release target |
|---|---|
| Foreground sustained rendering | At least 30 FPS on approved device/scene combinations; 60 FPS quality mode when sustainable |
| Local pad acknowledgment | Within 100 ms of input (acknowledgment, not necessarily full asset loading/transition) |
| Page navigation | Zero rendering interruptions caused solely by foreground page selection during an active session |
| Audio health | Accurate capture, signal, analysis and playback states; observable failures and recovery |
| Soak performance | At least 60 uninterrupted foreground minutes on each approved representative device |
| Scene activation | Active pad and scene/output identity converge; all failures reported |
| Data integrity | No loss of acknowledged durable checkpoints; no cross-account state leakage |
| Repeated scene switching | No progressive resource leakage beyond documented bounded caches |
| Session teardown | Microphone tracks, animation loops and obsolete async resources released |
| Remote authorization | Unauthorized/revoked/stale commands rejected, with tested reconnect behavior |

## 14. Target architecture and implementation contract

### 14.1 Persistent performance session

```mermaid
flowchart TD
    A[Persistent Mobile Performance Session] --> R[Rendering lifecycle / canvas / recovery]
    A --> U[Audio intent / capture / transport / analysis health]
    A --> P[Scene and pad activation / authored parameters]
    A --> C[Connectivity / output / remote mode]
    R --> S[Canonical observable session state]
    U --> S
    P --> S
    C --> S
    S --> V[Visualizer]
    S --> F[Perform]
    S --> D[Pads]
    S --> M[Remote]
```

The mobile pages should consume a session whose lifetime does not depend on the mounted page. The session should orchestrate existing shared services rather than duplicate their state or create another renderer. A page may be unmounted to reduce UI cost without stopping performance, invalidating audio operations or discarding operator context.

### 14.2 Proposed ownership and invariants

| Concern | Owner / invariant |
|---|---|
| Rendering demand | One resolved lifecycle authority; preview visibility is distinct from session/output demand. |
| Local rendering | One authoritative Cinema runtime, with existing native preset/parameter contracts and transition ownership. |
| Audio source | Shared engine; one latest-intent revision across mic/local/saved tracks; stale operations cannot commit. |
| Music Intelligence | Existing analysis, beat/phrase/section handling and Auto Performance logic remain authoritative. |
| Scene activation | Correlated activation request and observable actual runtime/output identity; no false success. |
| Pad assignments | Shared canonical account/store data; mobile eligibility is presentation/activation validation, not destructive editing. |
| Persistence | Authored values checkpointed; transient runtime-only/choreography values excluded. |
| Output | Authoritative composited canvas registered with supported output provider and session health. |
| Remote mode | Desktop authoritative; phone issues scoped semantic commands, not arbitrary store writes. |
| Navigation | Persistent operator context independent of component mounting. |
| Errors | Observable, actionable, consistent across pages; no silent promise rejection or optimistic healthy state. |
| Teardown | Idempotent cancellation, stream stop, runtime disposal and account isolation. |

### 14.3 Illustrative state model

The following names are architectural suggestions, not an implementation already in the repository. Integrate them into existing contracts where possible rather than inventing duplicate stores.

```ts
// Conceptual only; not a ready-to-apply patch.
type SessionMode = 'local' | 'remote';
type SessionPhase = 'idle' | 'starting' | 'active' | 'interrupted' | 'error' | 'stopping';
type AudioPhase = 'disconnected' | 'connecting' | 'ready' | 'playing' | 'blocked' | 'interrupted' | 'error';
type ActivationPhase = 'pending' | 'active' | 'already-active' | 'rejected' | 'failed';

interface MobilePerformanceSessionSnapshot {
  mode: SessionMode;
  phase: SessionPhase;
  previewVisible: boolean;
  renderingDemand: boolean;
  documentVisible: boolean;
  audioIntentRevision: number;
  audioPhase: AudioPhase;
  signalFresh: boolean;
  activeSceneId: string | null;
  activePadId: string | null;
  pendingActivationId: string | null;
  outputConnected: boolean;
  lastError: string | null;
}
```

Implementation must account for browser visibility/OS restrictions. An active session is not a guarantee that the browser will schedule frames in a hidden tab. In remote mode, the phone's visibility should not govern desktop host rendering. Avoid allowing an old runtime callback to alter a replacement runtime's health or active scene state.

## 15. Remediation roadmap and release gates

| Phase | Scope | Finding IDs | Exit condition |
|---|---|---|---|
| 1. Core performance reliability | Persistent session, single lifecycle owner, latest audio intent, observable playback/capture, activation acknowledgment, checkpointing, initial QA gate | MOB-001, 003, 006–010, 013–014 | Foreground local performance remains continuous; core failure/recovery paths verified. |
| 2. Operator experience | Live preview, responsive pads, persistent controls/health, routing policy, wake lock, quality/memory policies, transport and accessibility | MOB-005, 011, 015–025 (excluding earlier completed items) | Operator can monitor and control without losing context; supported devices pass layout and interaction tests. |
| 3. Output and transitions | Canonical canvas registration, browser-supported output provider, transitions, receiver health and recovery | MOB-002, 012 | Supported output stays continuous across mobile navigation and activation; local-only scope explicitly documented if deferred. |
| 4. STAGELESS Remote | Authenticated sessions, pairing, semantic commands, acknowledgment, state synchronization, authorization and reconnect | MOB-004 | Real phone can safely control real desktop host; unsupported capabilities clearly disabled. |
| 5. Certification | Browser CI, physical device matrix, soak, memory/thermal/GPU profiling, desktop regression and release sign-off | All findings | No unresolved critical/high findings within declared scope; verified QA evidence and known limitations published. |

### 15.1 Priority interpretation

P0 items block reliable local performance or its certification. P1 items improve mobile operation and are needed before a broadly supported mobile release. P2 covers intentionally deferred remote capability. P3 contains limited presentation/discoverability fixes that may be resolved alongside related changes. If mobile external output is in the immediate product scope, MOB-002 is a P0 release blocker even though its implementation is shown in the dedicated output workstream. Do not classify a deferred feature as completed merely because a UI mockup exists.

### 15.2 Recommended release sign-off record

- [ ] Declare supported mode: local preview/performance, external output and/or desktop remote.
- [ ] Declare supported device/browser/scene combinations and explicit exclusions.
- [ ] Resolve or formally defer every finding, with linked evidence and owner-approved rationale.
- [ ] Install pinned dependencies and pass repository unit tests, lint, typecheck and production build.
- [ ] Pass dedicated mobile browser E2E and desktop regression suites.
- [ ] Complete physical-device and 60-minute foreground soak acceptance for supported configurations.
- [ ] Complete remote/output authorization and integration tests if those features are enabled.
- [ ] Document microphone permissions, playback gesture recovery, interruptions, unsupported features and performance limits.
- [ ] Review resource teardown, account isolation and authored-state restoration.
- [ ] Obtain explicit release-owner sign-off.

## 16. Source file map

Paths below are relative to the supplied ZIP's `STAGELESS-Studio-main/` root. Component paths are provided in full to support implementation and code search.

| Source path | Audit relevance |
|---|---|
| `src/components/vyzualz/mobile/MobileApp.tsx` | Shell, runtime visibility/suspension, page lifetime, engine restriction, retirement checkpoint |
| `src/components/vyzualz/mobile/MobileAudioPanel.tsx` | Mic requests, file picker, async saved tracks, status and transport |
| `src/components/vyzualz/mobile/MobilePerformPage.tsx` | Scene controls, tab/surface state, inspector wiring |
| `src/components/vyzualz/mobile/MobilePadsPage.tsx` | Pad banks and eligibility wiring |
| `src/components/vyzualz/mobile/MobileRemotePage.tsx` | Intentional remote mockup |
| `src/components/vyzualz/mobile/MobileVisualizerPage.tsx` | Stage slot and audio panel composition |
| `src/components/vyzualz/mobile/mobileDevice.ts` | Device detection and preference migration |
| `src/components/vyzualz/mobile/mobileAudioFiles.ts` | File filter and size limit |
| `src/components/vyzualz/mobile/mobileApp.css` | Viewport/safe areas, hidden stage, pad layout and mobile presentation |
| `src/components/vyzualz/layout/mobileScreens.css` | Page overflow, fixed pad rows, control helper visibility |
| `src/components/vyzualz/react/Cinema2Stage.tsx` | Runtime initialization, canvas callback, quality and visibility handling |
| `src/components/vyzualz/cinema2/runtime/Cinema2Runtime.ts` | Frame scheduling, suspension, runtime phase and adaptation |
| `src/components/vyzualz/react/ReactView.tsx` | Desktop reference integration: transition canvas, output and text checkpoint |
| `src/components/vyzualz/react/Cinema2InspectorPanel.tsx` | Parameter state, live values, analysis controls and text-change callback |
| `src/components/vyzualz/react/ReactPerformancePads.tsx` | Shared pad routing, destination display and shortcuts |
| `src/components/vyzualz/react/controls/IconChipButton.tsx` | Labeled/icon-only control presentation |
| `src/components/vyzualz/react/output/OutputCastControl.tsx` | Desktop output control integration reference |
| `src/hooks/useAudioEngine.ts` | Capture, context recovery, playback and analysis lifecycle |
| `src/audio/savedTrackLoader.ts` | Async saved-track loading and cancellation guard |
| `src/stores/reactStore.ts` | Canonical scene/workspace and pad activation state |
| `src/features/performancePads/performancePadSets.ts` | Mobile eligibility filter |
| `src/components/vyzualz/mobile/mobileDevice.test.ts` | Routing unit tests |
| `src/components/vyzualz/mobile/MobileAudioPanel.test.tsx` | Audio UI and file validation tests |
| `src/components/vyzualz/mobile/MobilePads.test.tsx` | Pad and engine eligibility tests |
| `playwright.config.ts` | Desktop browser projects; missing mobile projects |
| `.github/workflows/ci.yml` | CI and browser regression gate |
| `DRMVYZ_Mobile_Performance_Architecture_Design.md` | Existing proposed mobile/remote architecture |

## 17. Final assessment and limitations

### 17.1 Qualitative maturity score (from original audit)

| Dimension | Score / 10 |
|---|---:|
| Shared architecture | 8 |
| Local audio integration | 6 |
| Mobile navigation | 6 |
| Cinema integration | 6 |
| Performance controls | 5 |
| Data persistence | 5 |
| Live performance reliability | 3 |
| Mobile QA coverage | 3 |
| External output integration | 1 |
| Desktop remote control | 0 |
| **Unweighted overall assessment** | **4.3** |

These scores are qualitative reviewer judgments, not test pass percentages or device benchmarks. The overall assessment assumes the complete local performance, output and remote scope. A local-preview-only release would have a different scope and readiness assessment.

### 17.2 Final conclusion

The foundational architecture should be preserved. The central defect is not that STAGELESS lacks a usable Cinema renderer or audio engine; it is that the mobile shell does not orchestrate them as a continuous performance session. Fix this before enabling more engines or expanding Remote. Resolve render demand, audio request ownership, scene activation acknowledgment, durable checkpointing and observable health. Then integrate output and remote control using shared contracts and validate against real mobile browsers and hardware.

**Release recommendation:** Maintain controlled beta status until the critical and high-severity findings applicable to the selected release scope are resolved and verified. Do not certify microphone reliability, production builds, uninterrupted casting, remote control or sustained GPU performance based on static inspection or mocked unit tests alone.

**Outstanding blockers:** Dependencies prevented full automated execution in the earlier review. Physical-device, browser, output, remote and soak testing have not been performed. The small-tablet routing policy, supported browser output modes, supported scene/device budgets and proposed acceptance thresholds require product/engineering confirmation. This document consolidates all 25 earlier findings and related observations; it does not modify source code or claim that remediation is complete.

---

*End of audit.*

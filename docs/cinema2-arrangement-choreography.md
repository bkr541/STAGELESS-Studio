# Cinema 2.0 arrangement choreography

## Activation

**Settings > System Settings > Performance > Arrangement Choreography** enables the shared enhancement for every selectable Cinema 2.0 preset, including LIMIT BREAK. It defaults to **Off** for new and existing installations, persists locally, and synchronizes through the existing account System Settings document. No database migration is required.

The active preset's **Auto Performance** must also be on. This is an enhancement within Auto Performance. Turning either gate off removes arrangement contributions on the next runtime update and retains the preset's saved settings and ordinary performance behavior. Analysis pending, missing audio, live input without a matching loaded-track artifact, stale revisions, or stopped playback use the existing performance path. Paused playback holds the sample at its current media position.

## Shared compatibility

Audio Intelligence owns motif recognition and ordered arrangement analysis. The existing workers, artifact cache, source/grid validation, and optional Cinema 2.0 audio-bridge snapshot remain authoritative. This enhancement introduces no detector, playback clock, transport, or per-frame persistent state.

`Cinema2ArrangementChoreography` runs inside `Cinema2ChoreographyRuntime`, before the existing atomic `choreography` publication to `Cinema2FinalValueResolver`. Every compiled preset goes through this runtime. A preset does not need to declare a pilot capability or add a bespoke module consumer.

For presets without explicit native bindings, the adapter derives a reusable score-authoring plan from the compiled preset:

- Existing continuously animatable Auto Performance targets provide primary, secondary, accent, and atmosphere roles. Structural counts, layout rebuilds, user framing, musical authority controls, and the shared Auto Performance exemptions remain excluded. Minimal imported presets with Auto Performance can use existing layer opacity targets as a fallback.
- The shared score compiler sequences actual detected attacks using recurring sound/motif identities. Concurrent lanes and family returns keep their independent sequencing, and secondary development follows arrangement chapters.
- Qualified impacts use the existing score envelopes. Rests reduce compatible reactive targets while atmosphere stays readable. Multiplicative contributions preserve controls set to zero and compose through the existing final clamps.
- Pattern progression selects only the preset's existing Pattern options and retains the score compiler's four-bar minimum hold. No new patterns, geometry, colors, or media are invented. A manual target or Pattern edit suppresses its arrangement contribution through the current arrangement chapter.
- Per-preset and host BPM Sync switches gate scheduled subdivisions. Actual detected attacks remain available with BPM Sync off.
- The existing authored camera holds during a visual rest. Generic presets retain their normal camera motion and smoothing outside rests; camera limits and manual motion permissions remain authoritative.

The generic roles interpret each preset's existing controls. They do not give a preset independently addressable LED sectors when its renderer exposes only global controls. Native target authoring can provide finer spatial sequencing, as LIMIT BREAK already does.

## Native authoring and lifecycle

The optional manifest `musicalChoreography` field supplies a native binding override. LIMIT BREAK retains its authored LED-sector bindings, parent patterns, and bounded camera intent. It follows the same global setting and preset Auto Performance gates as every other preset.

Scores are cached by arrangement revision, preset identity, and authoring signature, with a bounded four-score cache. Compiled binding plans and signatures are cached by immutable identity. Sampling uses absolute media time, so playback, seek, loop, and late analysis availability use the current composition without replaying expired attacks. Stale analysis is rejected. Disabling, stopping, resetting, or disposing clears the enhancement's transient publication; persistent parameters are never rewritten.

The existing Track Timeline Visualizer and exports show the active compiled score for any enhanced preset, rather than restricting that inspection to LIMIT BREAK.

## Validation

`Cinema2ArrangementChoreography.test.ts` covers the complete selectable first-party catalog, real target resolution and publication, rest-camera holds, both gates, manual edits, zero-valued controls, parameter bounds, pause/seek reconstruction, stale/missing data, rests/impacts, and preset BPM Sync behavior. Existing LIMIT BREAK, camera, choreography, and System Settings tests cover native compatibility and setting persistence/account synchronization. Synthetic fixtures establish deterministic compatibility; listening and visual review with real music remain necessary to judge each preset's artistic result.

See [Shared Performance Core](shared-performance-core.md), [Audio Intelligence](music-intelligence.md), [Auto Performance](cinema2-auto-performance.md), and the [original LIMIT BREAK implementation record](limit-break-musical-choreography-pilot.md).

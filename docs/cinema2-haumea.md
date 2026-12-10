# Cinema · HAUMEA

## Visual specification · reference correction 2026-12-10

Use the supplied `haumea_dwarf_planet.glb` directly in the actual Cinema 3D world, with its original planet, ring, both moons, textures, hierarchy and 48-second animation. Copy the GLB byte-for-byte to the registered runtime location; do not rebuild it from procedural stand-ins, bake it into an image, simplify geometry, re-encode textures or edit the source file. Runtime transforms, lighting and bounded material adjustments are allowed scene controls. The source SHA-256 is `bc2549ace9865f6d9b78b32980a008bb604ce2f43d413c6675923f84dad13090` (4,385,648 bytes).

**Composition:** match the supplied close-up references: a large cratered icy crescent in black space, crossed by a brilliant, thin diagonal particle ring. The ring fills the landscape frame and its near edge may crop at the bottom. The illuminated left limb rolls into a nearly black night side, retaining the supplied crater normals. The two original animated moons remain in the scene and may travel outside this close framing. Optional stars default Off.

**Geometry contract:** world space, Y up. Preserve the GLB’s internal coordinates, hierarchy, uniform scale, textures, geometry and moon orbits. A bounded whole-system roll sets the reference diagonal; an initial source-animation phase presents the elongated crescent. The original 48-second clip plays at a slower authored rate for readable close-up motion. The ring remains the supplied Points geometry, with an owned runtime material/geometry clone for quality draw ranges and soft circular ice glints. No geometry fragmentation or second camera controller.

**Six native patterns:**

| Pattern | Visible behavior |
| --- | --- |
| Axial Drift | Original system animation, gentle whole-system drift and steady readable lighting. Default. |
| Ring Sweep | Slow bounded system tilt reveals the ring; a soft moving illumination sector travels around its supplied particles. |
| Lunar Relay | Alternating light accents emphasize the two moons while the ring stays restrained. |
| Polar Turn | A bounded polar roll/tilt presents a different profile of the intact planetary system; subdued stars emphasize depth. |
| Tidal Build | Ring illumination gathers into a tighter traveling sector, the system leans into a restrained pose, and key/rim contrast rises. |
| Solar Release | A broad ring-light release, short neutral lighting lift and outward star response, with bounded return to the underlying motion. |

Patterns change visual motion/lighting, not the supplied geometry or texture identity. Transitions blend continuously; a manual selection takes effect immediately. Pattern Change defaults Off and uses the canonical eleven Trigger options when enabled. Auto Performance may temporarily use Tidal Build/Solar Release for a build/drop, then return to the current base pattern; it never writes saved selections.

**Timing:** the Music Synchronizer's shared clock owns all motion. BPM Sync On maps the source animation, ring sweeps and other motion to the published tempo/grid. Off uses a deliberate 120 BPM reference while retaining musical event accents. No source gives slow authored ambient movement; a loaded paused source holds animation and transient state. Seek, loop, track change and re-entry reset or reconstruct deterministic state. Reduced Motion limits travel and accents; Lock Off holds the pose and suppresses moving accents.

**Camera:** the shared engine camera owns a 72-second Home crescent pass and a wider 64-second Orbit parallax path, both with spline interpolation, constant-speed travel and bounded tempo scaling. The default below-ring view is about 1.32 world units from the system, replacing the previous 8-unit full-moon-system view. Manual controls cover 1.25–5 units, heading and negative/positive elevation. Camera Motion, Camera Amount, Reduced Motion, Lock Off and transport pause retain their shared authority. Portrait framing preserves the ring’s horizontal composition.

**Lighting and effects:** a strong ice-white raking key from behind the left limb exposes the crater normals. Almost-black ambient and a restrained cool rim preserve the night side. A separate adjustable Ember Bounce point light produces the subtle warm underside seen in the second reference; it defaults Off for the neutral first reference. Its optional Auto Performance drive multiplies the authored baseline, preserving hard zero. Six independently editable palette roles cover Background, Key Light, Rim Light, Ember Bounce, Ring Light and Stars. The ring has traveling illumination sectors and restrained phase-driven glints, HDR bloom with a broad soft white halo, and a low-saturation cinematic finish. Depth haze remains optional at zero. All consumers use existing camera, lighting, asset-cache, scene-bridge and render-graph systems.

## Approved authority matrix

| Property | Manual Control | Audio Modulation | Visual Director | Auto Performance | Manual Edit Behavior |
| --- | --- | --- | --- | --- | --- |
| Source geometry/textures | Fixed supplied GLB | None | None | None | Original asset always retained |
| Master Intensity | Overall brightness; zero hides output | Bounded kick/drop accents around baseline | Shared significance | Baseline-relative mood energy/shock | Locked while Auto Performance is on |
| Animation / Movement | Source animation amount/speed and whole-system movement | Bass and overall energy affect bounded speed/travel | Momentum | Shared momentum/energy multipliers; hard zero retained | Locked while Auto Performance is on |
| Ring Light / Sweep | Ring brightness and moving-sector amount; zero disables | Highs/snare accents; build gather/drop release | Build/impact | Temporary tension/peak drives | Locked while Auto Performance is on |
| Moon Light | Illumination of the actual two moons | Alternating kick/snare accents | Structural emphasis | Baseline-relative complexity/brightness drives | Locked while Auto Performance is on |
| Stars | Count/brightness/drift | Bounded drop response; vocals restrain | Significance | Bounded activity/peak drive; count stays structural | Locked while Auto Performance is on |
| Pattern / Pattern Change / Trigger | Authored base and canonical trigger | Fresh shared event identities only | Temporary build/drop meaning | Shared PatternControlResolver and Mood policy; bounded overrides | Locked while Auto Performance is on. Otherwise selecting Pattern immediately sets base without switching Pattern Change off; old events cannot cancel it |
| Camera | Mode, permission, heading/elevation/distance and motion amount | Optional bounded kick emphasis | Shared camera significance | Bounded motion drive within permission | Locked while Auto Performance is on; hard disable retained |
| Bloom / Finish / Haze | Authored amount; zero retained | Small bounded accents | Broad significance | Baseline-relative mood drives in Effects | Locked while Auto Performance is on |
| Palette | Background, Key Light, Rim Light, Ember Bounce, Ring Light, Stars | None | None | None | Always editable; separate real visual consumers; original surface textures untinted |
| BPM Sync | Shared clock permission | Uses canonical musical tempo when on | None | Never replaced | Always editable |
| Auto Performance | Off by default | Shared mood only when enabled | Shared Director only | Owns temporary drives and effective scheduling | Always editable; Off restores authored baselines |

Audio Intelligence supplies facts; the Music Synchronizer supplies timing; the shared Creative Designer systems supply interpretation and temporary target contributions; the native scene content/controller consumes resolved values. Shared enhanced arrangement choreography applies through the existing system setting and Auto Performance gate, with no preset-local analyzer.

## Implementation and validation

HAUMEA is implemented and selectable as `drmvyz.cinema2.haumea`, registered as a reference pending human visual acceptance. It loads `cinema2-haumea` through the shared asset cache and Three scene bridge. The six patterns, six palette roles, original animation, shared camera modes, quality caps, depth atmosphere, HDR bloom, cinematic finish, canonical triggers, shared Mood drives and enhanced arrangement choreography are connected to production runtimes. Auto Performance and Pattern Change default Off; BPM Sync defaults On. Reactivity and perspective ring-point size are explicitly exempt from automatic modulation; star count is structural. The ring uses an owned geometry/material clone for runtime draw-range and shader changes, leaving the cached source untouched. Source mesh textures and geometry remain shared and unmodified.

Quality tiers render 18,000 / 36,000 / 58,923 source ring points and cap the additional depth stars at 96 / 256 / 512 (authored count 0; stars are optional). All tiers load the identical original GLB; these are runtime draw budgets. Motion, animation speed and star drift integrate forward rather than remapping elapsed history. Pause, Lock Off and zero Movement hold their pose and transient state. Zero Movement also holds automatic pattern blending; explicit Pattern selection still previews immediately. Zero Reactivity clears held musical accents.

Historical validation before the close-up correction (2026-12-07):

- Source SHA-256, all four original objects, six texture images and six original animation channels verified; no changes to the supplied file.
- 21 HAUMEA tests passed: authored/catalog compilation, authoring conventions, six programs, all eleven fresh trigger identities, duplicate rejection/manual takeover, source restoration, quality caps, pause/seek/Lock Off, zero permissions, idle preview and shared Mood baseline behavior.
- The two HAUMEA Auto Performance coverage cases and seven shared arrangement choreography cases passed. Saved values remain separate from temporary contributions. The standard arrangement setting and Auto Performance gates apply.
- Actual Chromium/Metal GPU review passed with no console or page errors: original model and `HaumeaSystem` animation, all six patterns, build/drop envelopes, control extremes, all five palettes, camera modes/permission, pause/Lock Off/zero Movement, tempo, portrait, low/high quality, re-entry and zero remaining resource leases. Evidence: ignored `artifacts/haumea/`; repeat with `node scripts/run-cinema2-haumea-browser.mjs`.
- Measured animation advance over the same interval: BPM Sync Off at 120 and 180 BPM both 0.68550 source seconds; On at 120 BPM 0.68548, at 180 BPM 1.02823. Off retains the reference speed; On scales by 1.5.
- HAUMEA's 480 × 270, quality-86 WebP thumbnail passes its dimension/format/budget check (1,824 bytes), captured from the standard authored drop-marker fixture.
- Focused ESLint passed. Production `npm run build` passed, including TypeScript. Asset manifest validation and standard development-export dry run passed. Working-tree diff reviewed; unrelated concurrent GRAVITON work preserved. No commit requested or created; the two new runtime binaries are staged for export, with source changes uncommitted.

Existing repository checks remain non-green for unrelated content: the global Auto Performance exemption snapshot is stale for AFTERBURN, GRAVITON and GRAVITY FIELD; global thumbnail coverage stops at missing `drmvyz.cinema2.particle-dust.webp`; the asset audit flags existing `scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg` and `scripts/cinema2-assets/sources/silver-dust/SilverDust-OmKA.ttf`. No new HAUMEA asset policy violation was reported. The audited tree is 637.06 MiB of its 650 MiB budget. These unrelated checks were reported once and not repeatedly rerun.

Net runtime binary growth: **4,387,472 bytes (4.184 MiB)**: unchanged GLB 4,385,648 + thumbnail 1,824. Test media/fixture growth: **0 bytes**. Preserved original/source binary growth: **0 bytes**; the user's Downloads original remains untouched. Text implementation, documentation, licensing and generated registration metadata are additional source changes. The model installer budget increases by exactly the GLB size; no existing asset was removed or reduced in quality.

The user approved the specification and authority matrix and authorized full implementation on 2026-12-07. Human review of the completed rendering remains the final artistic acceptance gate before any keeper promotion.

# BRAIN DRAIN — reference specification and acceptance

New first-party Cinema 2.0 preset, revision 1, `reference` role until human visual acceptance. The user authorized the supplied android and other Downloads/brain drain artifacts as usable/reference material. The supplied image defines the suspended full-body android, open arms, bright green chest core/eyes, arched cable crown, thin rear circle, black negative space and selective illumination. Its exact photographed shading is inspirational; no bitmap is used as the scene.

## Assets and geometry (before implementation)

The hero is “Humanoid robot Ai” by 3dUVpro, supplied as `humanoid_robot_ai.glb`; embedded metadata declares CC BY 4.0 and the Sketchfab source. A reproducible preparation script retains all 175,702 triangles and texture resolution, converts the legacy specular/gloss material to current PBR, removes the source's whole-body emissive wash, adds a small weighted articulated skeleton and losslessly compresses geometry. Original Downloads files are not modified or removed. The optional portal/goggles are references, not required runtime assets. The supplied cable artifact declares CC BY-NC 4.0; cables are original procedural curves instead of redistributing it. The runtime model and attribution use the standard public asset manifest/cache/lease path.

World space, Y up. Hero approximately 6.6 units high, centered at origin, front toward +Z; feet at -3.3. A world-space rig opens the original relaxed arms, with bounded shoulder/elbow/wrist and neck/hip/knee gestures. Main camera (0.2,0.25,11.5), target (0,.35,0), FOV 46; safe z>=10.0, limited lateral drift, 42–52 degree lens. Figure remains readable in landscape and portrait through shared minimum-aspect framing; cable endpoints intentionally extend above the frame. Core is attached at chest level; eye lights move with the head. Ten cable arcs rise from behind the shoulders into a crown; independently lit tracers travel along their actual curves. Thin segmented rear ring surrounds the body. A narrow vertical energy column and small foot pool finish the dark environment. No generic bright sky, room floor or ornamental clutter.

The shared Three bridge alone owns renderer/camera/manifest lights and HDR/depth. Scene code owns mesh/skeleton content, curves and local source lights only. Shared atmosphere, HDR bloom and cinematic grading enhance a visible base. Normal emission is confined to core/eyes/cable packets/ring. Metal stays dark except where source lights and narrow rim sources reach it.

## Eight native patterns

Dormant Circuit: narrow crown, isolated slow packets and a quiet core. Neural Pulse: synchronous chest-to-crown transfer. Synaptic Cascade: alternating left/right serial packets. Cortex Bloom: crown opens and arms lift on sustained pressure. Memory Loop: ring circulation with returning cable packets. Feedback Spiral: counter-wound crown arcs and delayed ring chases. Signal Collapse: crown closes, arms settle and packets drain inward. Reboot: ordered core-to-eyes-to-cables-to-ring release. Each has distinct cable topology/pose and light program, not renamed sine waves. Automatic transitions blend over 400 ms; manual selections preview immediately.

## Timing, musical routes and authority

Shared `Cinema2BeatClock` governs body gestures, cable curves, packet travel and ring programs. BPM Sync requires both preset and Audio Dock authorization; OFF uses a deliberate shared 90-BPM-equivalent free pace, without disabling band/event reactions. No local beat, mood, silence or build detector. Idle has restrained drift; loaded pause holds; seeks/loops/source changes reset transient state; re-entry reconstructs safely. Motion Safety and zero movement hold the rig/curve rest pose while lighting may still respond.

Pattern / Pattern Change / Trigger are together under Design, default Change OFF and canonical eleven shared events. The shared fresh-event identity and pattern controller prevent duplicate/stale switching; manual selection with Change ON holds until the next new event. Auto Performance uses `withCinema2MoodDrives` and `Cinema2PatternControlResolver`; temporary Cortex Bloom build and Reboot drop programs restore the advancing base afterward and never persist choices.

| Control / property | Manual output | Musical / Director / Auto behavior | Manual authority |
|---|---|---|---|
| Auto Performance / BPM Sync | Shared automation permission / clock authorization | No saved-value mutation | Always editable |
| Pattern / Pattern Change / Trigger | Eight spatial-light programs / event permission / cadence | Shared effective policy and temporary build/drop substitution | Immediate manual base with Auto OFF; locked with Auto ON |
| Master Intensity / Music Reactivity | Light ceiling / contribution strength | Baseline-relative, zero strength removes musical contributions | Locked with Auto ON; strength never self-modulates |
| Model Visible / Model Scale | Hard visibility and fit | Never re-enabled; no auto fit changes | Locked with Auto ON |
| Movement / Arm Spread / Articulation / Animation Rate | Actual rig motion and phase | Bass breathing, snare wrist accents, vocal restraint, build contraction/drop release; bounded by safety | Locked with Auto ON; zero remains zero |
| Cable Spread / Cable Motion / Cable Count | Actual crown geometry and occupancy | Pattern-specific opening, twist, contraction; count structural | Locked with Auto ON |
| Core Energy / Eye Light / Ring Light / Packet Energy | Independent emissive domains | Kick core, snare alternating packets, downbeat/ring, high shimmer, structural progression | Locked with Auto ON; zero stays off |
| Camera Motion / Camera Amount | Shared constrained parallax | Bounded native build/drop contributions | Locked with Auto ON; OFF absolute |
| Light Spill / Atmosphere / Bloom / Finish / Reflection | Selective lighting, haze, HDR finish and PBR response | Shared mood drives, baseline-relative and range-limited | Locked with Auto ON; zero stays off |
| Background / Metal / Primary Energy / Secondary Energy / Accent / Atmosphere Tint | Six independent colors | No palette replacement | Editable |

All parameters belong to Master Controls, Design, Effects or Palette. Shared Inspector locks Design/Effects/Master except Auto Performance/BPM Sync while Auto is ON, refuses edits/reset and exposes its existing live numeric markers and effective pattern choices with no layout shift. Palette stays editable. The catalog's standard continuous mood coverage applies; authored fit, structural count and modulation authority are explicit exceptions.

Continuous internal channels: sub/bass -> breathing/arc opening; mid -> packet speed; high/air -> fine packets; energy -> light and travel; vocal -> restraint; Director build/impact -> contraction/release. These replace only internal zero-based channels, never user values, with 100–220 ms smoothing and Music Reactivity strength. Event envelopes (attack/hold/release seconds): kick .03/.025/.24; snare .02/.02/.18; downbeat .055/.05/.38; phrase .15/.1/.8; drop .17/.1/1.23; bar .08/.06/.4; section .2/.2/1.1. All are once-per-event; non-drop rules carry not-silent. Mood drives span rig/cable Design and light/bloom/atmosphere Effects; shared silence quiets the show and holds progression.

## Acceptance gates

Required: asset hashes, retained topology/textures/skin and attribution; manifest/group/binding compilation; eight distinct programs; visible manual and six palette controls; min/default/max effects; static base GPU review; body and curve motion; deterministic quiet/groove/snare/build/drop/vocal response; BPM Sync ON/OFF and host composition; fresh events/manual authority/temporary overrides; Auto on/off, zero strength, silence, bounds and saved-state protection; real Inspector locks/live readouts/no layout shift; pause/seek/loop/track/reset/re-entry/aspect/resource disposal. Run focused tests, lint/typecheck, production build, assets:check, asset audit and development export. Evidence stays ignored under artifacts/brain-drain-review. Human artistic/musical approval and end-to-end recording/casting are separate gates. No finished/keeper promotion or thumbnail publication before approval.

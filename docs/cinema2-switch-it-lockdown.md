# SWITCH IT | LOCKDOWN redevelopment

The existing `drmvyz.cinema2.switch-it` preset, world module, assets, parameter IDs and six saved pattern IDs remain in place. Production now uses a containment scene inside the existing Switch It world provider and renderer. The private Phase 1–3 studies retain their original renderer path. No changes to shared audio analysis, Director, transport or rendering infrastructure are required.

## Approved composition

- Original faceted human bust and original textured horned mask with registered eye openings; no substitute geometry or overlay.
- Four depth-tested anatomical mask regions: left horn, right horn, upper face and lower face. Full assembly uses the exact original triangle topology. The partial seams are triangle boundaries rather than newly modeled caps.
- Four receding tapered steel portals, two integrated slanted front strips, three upper light strips, dark rear wall, floor and side walls. Procedural fine surface bump, localized warm key, cool fill, rear spill and one quality-gated shadow map. Existing shared output bloom at a restrained default.
- Shared low-angle perspective camera with width fitting for narrow displays, small drift and musical build/drop push. Camera Motion and Camera Amount govern shared camera motion; Head Motion governs the registered character. No second clock or renderer.

## Performance

| Saved ID | Display label | Behavior |
|---|---|---|
| switch-cycle | Lockdown Cycle | Human to staggered lock, hold and release |
| split-portrait | Manual Assembly | User-controlled assembly position |
| twin-reveal | Twin Horn Lock | Both horns first, followed by upper and lower face |
| facet-peel | Lower Assembly | Lower facial region first |
| skull-projection | Full Possession | Fully assembled mask and charged chamber |
| crown-surge | Crown Lock | Upper face first, lower face last |

The existing beat clock and pattern controller select the authored program. Existing Auto Performance uses the shared build and drop/Director facts: builds move through Lower Assembly, accepted drops quickly assemble the whole mask for a bounded cycle, and releases return to the selected base program. In the neutral human state the fixture strips are nearly dark; increasing assembly charges the top strips and then the front portal. Audio envelopes add bounded light and separation accents. The existing local flecks remain optional and default off. A mask separation of zero prevents travel; fixture intensity zero removes strip emission and rear spill; camera amount zero locks camera motion. Auto Performance remains opt-in to protect manual pattern authority.

## Local acceptance checklist

From the repository root, run the Switch It production and phase tests plus `Cinema2SwitchItLockdown.test.ts`. In the app, select SWITCH IT and Full Possession for the approved static composition; then select Lockdown Cycle and test Auto Performance with a track containing a build/drop. Check eye registration at full assembly, partial seams, dark room contrast, the three upper strips and two slanted strips, shadow quality, portrait cropping at multiple aspect ratios, pause/seek, saved scenes, and all manual zero controls. Compare with the approved 05 LOCKDOWN PNG. Production WebGL visual acceptance is required before claiming exact parity; the offline concept renderer and Three.js lighting differ.

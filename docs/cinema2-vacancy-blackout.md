# VACANCY / 04 BLACKOUT

Updates the existing native VACANCY preset in place. Preset/module/camera/media IDs, all eight pattern IDs, six GLB TV templates, screen anchors, tower layouts, and shared Cinema rendering and transport remain intact. No new asset or dependency is necessary.

- New procedural corridor in world metres: staggered recessed brick courses, concrete portals, utility pipes, emergency junction box, bundled cable, fluorescent fixture, steel door and louver, wet floor and sparse grounded debris. Original room node is hidden; no cached asset material is rewritten for the new room.
- Camera: authored low oblique 44-degree shot with 3-degree roll; −14-degree default orbit. Camera Motion gates both authored drift and shared build/drop camera rules. Music Response scales event contributions. The existing manual orbit is retained.
- Dead Air now begins with two live screens and eight dim horizontal deflection-failure signals. The survivors rotate on four-bar boundaries. Collapse, Vacancy and other existing patterns retain their identity; drops restore the wall with tier-weighted persistence. Published intro/breakdown/outro sections ease the loss of signal when Music Response is enabled. Coverage remains a strict ceiling. Media still uses the same managed texture and original layout/fit controls.
- Red fault light builds as the signal collapses; the CRTs recover on a drop and their spill becomes dominant. Shared shadow-capable key light uses the engine quality budget. Haze, floor reflections and bloom remain existing output passes with restrained defaults.
- Reset the preset to authored defaults to reproduce the new camera, room visibility and finishing values if a saved instance retains its previous edits. The source GLBs and preset artwork remain unchanged.

## Verification

Run the existing Vacancy layout and performance Vitest files and `node scripts/run-cinema2-vacancy-browser.mjs` from the repository. Inspect the standard/compact/tall tower, camera lockoff and orbit extremes, two-screen idle state, build/drop recovery, and both media layouts in the actual browser renderer. The approved PNG was a standalone native OpenGL study; exact pixel parity, production frame rates and GPU-specific shader behaviour require runtime visual acceptance.

# Repository-Wide Codex Instructions

These instructions apply to every Codex task in this repository.

## Execution priorities

1. Finish the user-requested scope before pursuing optional investigation, broad refactors, or extra validation.
2. Keep tool usage and validation proportional to the change. Prefer focused tests and linting for the files and behavior being changed.
3. Do not repeatedly run repository-wide checks that are already known to fail for unrelated reasons. Run them only when the user requests them or the current change plausibly affects them.
4. Avoid duplicate validation. Once a relevant check has passed, rerun it only after changes that could invalidate its result.
5. When the user asks for a commit and additional work, commit the completed checkpoint first, then continue with the next step.

## Clean handoff requirement

Never present work as complete without a clean handoff. A clean handoff requires:

- the requested implementation is finished;
- relevant focused tests or checks have passed;
- applicable documentation is updated;
- the working tree and diff have been reviewed for unintended changes;
- requested commits have been created; and
- the final response clearly states the result, validation performed, commit status, and any genuine remaining limitation.

If a clean handoff cannot be reached because of a blocker or usage constraint, stop early and report the exact completed, incomplete, tested, untested, committed, and uncommitted state. Do not spend substantial additional usage without materially advancing the requested outcome.

## Shared typography

- Keep reusable UI typography consistent by role using `src/styles/typography.css`.
- Do not introduce workspace-specific font overrides for shared controls.
- Parent group headers use the window-title role (12px/700, 0.15em tracking, with an icon); all nested group headers use the 11px role, and a first-level nested heading's text starts where its parent's text starts. Preserve this hierarchy when changing shared groups.
- Verify rendered typography across affected control variants and workspaces, including placeholders and portaled dropdowns, before reporting typography work complete.

## Communication

Keep progress updates concise. Lead with completed outcomes and concrete blockers rather than lengthy process narration.

## Master Controls

Every scene in every engine has a Master Controls group on the Design tab with its own `BPM Sync` toggle. The toggle must work by itself: on follows the track tempo, off runs at a fixed speed, and audio reactivity works either way. A scene with nothing that moves shows the toggle greyed out ("Nothing to sync"). The toggle must also start off while Settings > `Auto-enable BPM Sync` is off (`src/lib/bpmSyncDefault.ts`); Cinema does this itself for a master-controls boolean labelled `BPM Sync`. Use `src/components/vyzualz/react/controls/MasterControlsGroup.tsx` where the panel is not built from scene parameters. `src/components/vyzualz/react/masterBpmSyncCoverage.test.tsx` fails when a scene or engine is not covered; run it when adding either.

## Scene traits

Whenever a scene is created, or its text, 3D model or media inputs change, do this before the handoff:

- Run `npm run scene-traits -- --no-apply`. Custom Text, Custom 3D Model and Custom Media are read from the scene's code. Decide the scene's other traits (`shader`, `world`, `lyrics`), list them in `src/features/presetCatalog/sceneTraits.json`, and run it again if you added any.
- If a migration was written or is still pending, name it and ask the user before applying it to their database.
- `src/features/presetCatalog/sceneTraitAudit.test.ts` fails when a scene's traits are not covered. Run it for any scene change.

## Canonical product terminology

Use the names and responsibility boundaries in `docs/stageless-terminology.md` consistently in application copy, documentation, marketing, and engineering discussions. The canonical terms are Music Input, Audio Intelligence, Music Synchronizer, Performance Architect, Creative Designer, Visual Producer, Visual Animator, and Live Visual Performance. When a request names one of these systems, use its implementation mapping to locate the affected code; the term can span shared infrastructure and engine-specific components.

## Asset hygiene

Follow `docs/repository-asset-governance.md` and the final Production Finalization & Asset Hygiene gate in the Cinema 2.0 contract. Keep temporary visual evidence in ignored `artifacts/` or `.development/`, not documentation or runtime folders. Before completing asset work, run `npm run audit:assets -- --check` and report net storage impact; never remove unique originals without verified preservation or change visual quality to save space.

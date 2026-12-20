# Repository artifact cleanup — 2026-12-20

User-approved removal of ten files identified in the repository ZIP audit at commit `a0a2917b651b0155540e49c62a0e09074d1c9f68`. All ten files were copied outside the checkout and verified by SHA-256 before removal. No visual quality, runtime model, decoder, font, scene identity, application behavior or test fixture changed.

## Preservation and restoration

Local external backup: `/Users/kodyrobinson/Development/STAGELESS Asset Archive/cleanup-a0a2917b-2026-12-20/`. It contains all original relative paths, `inventory.json` with checksums and the original audit evidence, and a restoration README. This directory is outside Git and must be retained separately when moving or deleting this checkout.

To restore a file, verify its backup bytes against the SHA-256 below and copy it to its original repository-relative path. Before accepting restoration, review any newer destination file. The pre-cleanup Git commit above is an additional restoration source; the external backup was independently checked rather than relying only on Git history.

## Removed files

| Path | Bytes | SHA-256 |
|---|---:|---|
| `public/mockups/TheKodyRobinson_WebGL_2D_visual_effect_for_dubstep_--ar_169_-_2e833dbc-ac56-4cf3-bbd5-f52f723ca89a_2.png` | 1102840 | `18c3ed04ff5f9ffb27004761b54b2b8f3466d24090a099c9a2cc8307224d68a4` |
| `public/mockups/TheKodyRobinson_httpss.mj.runKIzAwl-Z0nk_httpss.mj.runJutC-sb_6911a2aa-3963-4872-8b0f-0f9adc3c3b19_3.png` | 1074494 | `13a4acb8c17d64792d2c4b89ac9a85c260e0cf2ea030e2bbedd774de1febbc37` |
| `public/mockups/TheKodyRobinson_httpss.mj.runihHjGuNDPTQ_DRMBOY_exact_referen_cca57693-7ed2-4d06-9a0f-30e2fdf5befd_1.png` | 1287139 | `1dc5cceb1b4a97b06a19a159b0a9dfb8e31d3ee572ef13e2739101cdbbb263c2` |
| `public/mockups/TheKodyRobinson_httpss.mj.runmPX7kRIKVgk_Professional_geometr_8bede9e5-418f-4f7f-a209-fc026e25fa81_1.png` | 186518 | `232cdfa4542e5971c1d64288e56cd52922d8ef1f7d15882c4f09fab8a66970cc` |
| `public/mockups/TheKodyRobinson_httpss.mj.runq2c4KU0Ceac_clear_cloud_outline__6fb1d72d-7cd1-4d9f-a49e-105faddd727b_2.png` | 896511 | `61625a347f4e60a2c7a181c390be82bdb56345af56af21c78bf670e58cf46687` |
| `public/layout-lab/sound-drawing.jpg` | 120165 | `6585c53b0bc8c3b5dbd66571987896491567e4b903c8a9a6659f557fa3c32f32` |
| `docs/Marquee/DVYDRM_Cinema2_Visual_Validation_Package/source_images/art_deco_theater_marquee_at_night.png` | 2297379 | `e838e6ec783f741a6f469a6abe0cd08b82718a962a1401e01ad69dbf980ae73a` |
| `docs/Marquee/DVYDRM_Cinema2_Visual_Validation_Package/source_images/DVYDRM_Cinema2_Theater_Model_Preview.png` | 506234 | `c6acef4a76a58bddb366ab4a7fd8a5369e141bc2ed8bd599ba0c45dfeca79ddc` |
| `docs/nicole-kidman-bardo-remix-timeline.json` | 2891506 | `01b196f1ae7c60199a71bb8c2aa9e589410640f55cc225262805057f4349a410` |
| `docs/nicole-kidman-bardo-remix-timeline.html` | 2927721 | `aacd7218cc05d3152bfd3496c9a939977ddf42aefd26d98ac8f2ff34aeefe774` |

## References and downstream behavior

- The five removed `public/mockups/` images had no tracked app, tool, or test consumer by path, basename or UUID. The Neon_club image used by four browser-validation scripts remains. Removed unique artwork is recoverable from the verified external archive.
- `public/layout-lab/sound-drawing.jpg` belonged to the retired `oscilloscope` engine. Current Sound Drawing artwork is `sound-drawing-xy.jpg`, which remains.
- Both removed MARQUEE `source_images/` files exactly match the corresponding files in `docs/Marquee/DVYDRM_Cinema2_Theater_Blender_Scene_Package/`. The validation checklist links to these canonical files. Their approved-reference hashes and the remaining visual acceptance evidence are unchanged. A separately distributed validation folder now needs those linked images included.
- The two generated Nicole Kidman/Bardo timeline exports are a historical capture, not app templates or automated fixtures. Production exports use `src/components/vyzualz/react/trackTimeline/trackTimelineReport.html` and current captured data. Both old serialized originals are externally preserved.
- Removed only the two deleted MARQUEE image paths from the legacy asset policy. Added the already-used OPENDECKS source master as a justified build-source exception; `generate-opendecks.mjs` reads it directly.

## Storage impact

Removed payload: **13,290,507 bytes (12.68 MiB)**. By category: unused assets under `public/` 4,667,667 bytes; documentation images 2,803,613 bytes; historical HTML/JSON exports 5,819,227 bytes; test fixtures 0 bytes; runtime source/model/decoder/font changes 0 bytes. Small documentation/policy edits offset part of the net reduction; final checked totals are recorded in the validation section.

The previous local full Git ZIP was 537,481,182 bytes. Removed entries contributed 8,899,449 bytes of compressed payload, so the expected full source ZIP is about **528.6 MB / 504.1 MiB**, plus documentation and ZIP metadata differences. This is below 512 MiB, but still exceeds a strict decimal 512 MB limit. Actual GitHub compression/wrapper overhead can differ.

The standard `npm run export:development` remains the upload option below both limits. This cleanup takes effect in GitHub downloads only after its changes are committed and pushed; no remote publication is part of this cleanup.

Net repository-content reduction including the new cleanup record and all metadata edits: **13,281,769 bytes (13.28 MB / 12.67 MiB)**. External backup storage retains the full 13,290,507 original bytes; this reduces repository/export size rather than discarding the preserved data.

## Validation

- `npm run audit:assets -- --check --json`: passed, zero policy violations; tracked on-disk content 692.24 MiB, within the unchanged 704 MiB budget. The new written cleanup record adds only a few KiB.
- `npm run test:asset-governance`: 3/3 passed (export selection, ZIP checksums/determinism and optional source restoration).
- `npm run assets:check`: all 80 registered assets passed, 275.96 MB shipped.
- Focused Vitest run: 18/18 passed across `Cinema2MarqueeRuntimeModel.test.ts`, `EngineDropdownStudies.test.tsx` and `trackTimelineExport.test.ts`.
- `npm run build`: TypeScript and Vite production build passed; Vite reports a non-blocking bundle chunk-size warning.
- `npm run test:e2e:smoke`: 3/3 Chromium tests passed against production preview: boot without uncaught errors, usable login controls, and account-creation navigation. The first sandboxed invocation could not bind the local preview port; the completed run used approved local-server access.
- Integrity verification: all 474 on-disk public files (473 Git-tracked files plus one ignored local file) match their built copies byte-for-byte; the six removed public images are absent from `dist`. Both retained MARQUEE canonical images still match the audited SHA-256 values, and all four updated checklist links resolve.
- Reviewed the final diff for unintended changes and checked whitespace. No application source code changed, no new test harness was added, and no commit or remote push was requested or made.

Production login/boot and focused component/runtime-model behavior were exercised. An authenticated live performance session and Electron distribution were not run; the change preserves their runtime source/models/decoders/fonts and removes only the identified unused public images and documentation artifacts.

Detailed command output and archive validation evidence are in ignored `artifacts/repository-size-audit/`. The refreshed standard development ZIP is at `artifacts/development-export/STAGELESS-Studio-Development.zip`.

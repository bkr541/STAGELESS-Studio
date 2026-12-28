# Notice card wording review

Current wording next to proposed wording. The Media Library, Media Manager, 3D models, React view and Casting, output and recording sections have been applied to the app.

## How to approve

Reply with the numbers you want changed, for example: "approve all, but change R4 and drop S9". Anything you do not mention gets the proposed wording.

**Reading the tables**

- **Title** is in bold, followed by the message.
- **[item]** is the name of the thing affected. The card already puts it in front of the message ("ACCELERATOR: …").
- **[error]** means the card currently shows whatever text the code recorded, which is often technical.
- **{cause}** is a plain sentence chosen from the table below.
- **+details** moves the technical text under Show Details.
- **Keep** means the wording already meets the standard.

Any promise in the proposed wording, such as "your edits are still here", gets checked against the code before it goes in.

## Three decisions that apply to many cards

### D1. Explain errors the same way everywhere

Every card that shows [error] would show a plain sentence, then {cause}, with the original text under Show Details.

| When the recorded error is about | {cause} reads |
| --- | --- |
| No connection or a timeout | STAGELESS could not reach the server. Check your internet connection. |
| An expired or missing sign-in | Your sign-in has expired. Sign out, then sign in again. |
| Permission refused | Your account is not allowed to do this. Contact support. |
| The database missing something | The database has not been updated for this version of STAGELESS. Contact support. |
| A file that is too large | The file is larger than STAGELESS accepts. Use a smaller file. |
| A file that cannot be read | The file is damaged or in a format STAGELESS does not support. |
| Graphics hardware stopping | Your computer's graphics stopped responding. Restart STAGELESS if it keeps happening. |
| Anything else | STAGELESS does not recognize this error. Send support the text under Show Details. |

### D2. Remove cards that are not notices

These are permanent status messages. They fill the Notifications panel although nothing needs your attention: S9, S10, S11, S12, T5 (success only) and O1. **Proposed: remove them.** Say "keep" for any you want.

### D3. Success confirmations stay

Cards that confirm something you just did ("Media saved", "Pad link cleared") already say what happened and to what. They are listed as Keep at the end of each section.

## Media Library and Media Manager

**Applied on 2026-12-28 (M1 to M27).** The app's wording is in `src/components/vyzualz/media/mediaNotices.ts`. These differ from the table below:

- M12: split into "Opening [item]" while the file is fetched, and "[item] could not be opened" after it fails. "Could not be found in storage" was not something the card can know.
- M16, M24: files added without cloud storage or a sign-in are not saved on the computer, so the cards say they are kept only while STAGELESS is open.
- M5: a failed background removal is titled "The background was not removed".
- M20: "Some of its files may still be in storage."
- M21: when STAGELESS itself refuses a delete, the card shows that reason and does not suggest trying again.
- M23: a failed preview image is titled "A preview image was not created"; a failed load says "loaded", not "updated".
- Sentences STAGELESS writes itself (such as "Apply or cancel the crop before saving.") are shown as they are.
- {cause} also reads "Cloud storage is not set up." or "Graphics acceleration is not available on this computer."

| # | Source | Now | Proposed |
| --- | --- | --- | --- |
| M1 | MediaUploadModal.tsx:1570 | **Newer media changes are available.** [error] Your attempted values are still in this form. | **This item was changed somewhere else** [item] has a newer saved version. Your edits are still in the form. Use the server version, or reapply your edits. |
| M2 | MediaUploadModal.tsx:1579 | **Media changes were not saved.** [error], or "Your media changes could not be saved. Retry to save the values still shown in this form." | **Media changes were not saved** Your edits to [item] are still in the form. {cause} Then press Retry Save. +details |
| M3 | MediaCutoutEditor.tsx:312 | **Select & Remove unavailable** [error] | **Select & Remove could not open** STAGELESS could not load [item] for editing. {cause} +details |
| M4 | MediaEditPanel.tsx:51 | **Editing unavailable** [reason it cannot be edited] | **This item cannot be edited** [item]: [reason it cannot be edited] |
| M5 | MediaEditPanel.tsx:225 | **Edit failed** [error] | **Your edit was not saved** [item] was not changed. {cause} +details |
| M6 | MediaLibraryBrowser.tsx:1367 | **[group] unavailable** [error] | **[group] could not be loaded** {cause} Press Retry. +details |
| M7 | MediaLibraryBrowser.tsx:1445 | **Font library unavailable** [error], or "The uploaded fonts could not be loaded." | **Your fonts could not be loaded** {cause} Press Retry. +details |
| M8 | MediaLibraryBrowser.tsx:1810 | **Media library unavailable** [error] | **Your media library could not be loaded** {cause} Press Retry. +details |
| M9 | MediaLibraryBrowser.tsx:1894 | **Media action failed** [error], for example 'Could not download "name".' | **[action] failed** (for example "Download failed") [item] was not downloaded. {cause} +details |
| M10 | MediaManagerInspector.tsx:408, 475, 599 | **Save failed** "Could not save changes. Try again." and similar | **[item type] changes were not saved** Your changes to [item] are still here. {cause} Then save again. +details |
| M11 | MediaManagerInspector.tsx:601 | **Font parsing warning** [error] | **This font may not display correctly** STAGELESS could not read all of [item]. Try another copy of the font file. +details |
| M12 | MediaManagerStage.tsx:217 · MediaPreviewModal.tsx:127 | **Media unavailable** "Refreshing media link…" or "Media file unavailable" | **[item] could not be opened** The file could not be found in storage. Upload it again if it was removed. While retrying: **Reconnecting to [item]** |
| M13 | MediaManagerStage.tsx:219 · MediaPreviewModal.tsx:129 | **Video unavailable** "Video could not be loaded" | **The video could not be played** [item] did not load. Press Retry. If it still fails, upload the file again. |
| M14 | MediaManagerStage.tsx:238 · MediaPreviewModal.tsx:156 | **Image unavailable** "Image could not be loaded" or "The transparent preview could not be loaded" | **The image could not be shown** [item] did not load. Press Retry. For the transparent preview: **The background-removed preview could not be shown** Your original image is unchanged. |
| M15 | MediaManagerStage.tsx:293 | **Live preview unavailable** [error] | **The live preview stopped** Your edits to [item] are kept, but they cannot be previewed right now. {cause} +details |
| M16 | MediaStatusBar.tsx:83 | **Cloud storage unavailable** "Storage not configured — files are local only" | **Your files are saved on this computer only** Cloud storage is not set up, so they will not appear on other devices. |
| M17 | MediaStatusBar.tsx:89 | **[operation] needs attention** "[operation]: [error]" | **[operation] was not saved** The change to [item] was not saved. {cause} Press Retry. +details. If someone else changed it: **[item] was changed somewhere else** Press Reapply to save your change again. |
| M18 | MediaStatusBar.tsx:107 | **Collection order needs attention** "Collection order: [error]" | **The new collection order was not saved** {cause} Press Retry. +details |
| M19 | MediaStatusBar.tsx:121 | **Interrupted upload needs cleanup** "[item] didn't finish uploading ([error]). Retry cleanup removes anything it left in storage." | **An upload did not finish** [item] is not in your library. Press Retry cleanup to remove the partial file, then upload it again. +details |
| M20 | MediaStatusBar.tsx:134 | **Media deletion** "Deleting media safely (2/3 objects)…" or "Media deletion cleanup needs attention: [error]" | While deleting: **Deleting [item]** 2 of 3 files removed. On failure: **[item] was not fully deleted** Some of its files are still in storage. Press Retry. +details |
| M21 | MediaStatusBar.tsx:145 | **Delete failed** "Delete failed: [error]" | **[item] was not deleted** {cause} Try deleting it again. +details |
| M22 | MediaStatusBar.tsx:151 | **Audio library error** [error], for example "Track update failed: Permission denied — check RLS policies" | **Your audio library has a problem** (the message names what failed: load, update or delete) {cause} +details |
| M23 | MediaStatusBar.tsx:157 | **Media library error** [error] | **Your media library could not be updated** The message names what failed. {cause} +details |
| M24 | MediaStatusBar.tsx:163 | **Cloud sync unavailable** "Sign in to sync media to cloud" | **Sign in to back up your media** Until then, files stay on this computer only. |
| M25 | MediaStatusBar.tsx:77 | **Media library refresh** "Reloading media library…" | **Refreshing your media library** New and changed files will appear when it finishes. |
| M26 | MediaLibraryBrowser.tsx:1247 | **Media delete incomplete** "2 of 3 media items were deleted. Try deleting the rest again." | Keep |
| M27 | MediaManagerView.tsx:132 | **Not copied** "[item] was not copied. [error]" or "That did not work." | **Not copied to the clipboard** [item] was not copied. Click the page, then try again. +details |

**Keep (confirmations):** MediaUploadModal.tsx:213 (uploaded and imported), CollectionEditorModal.tsx:45, MediaAddToMenu.tsx:145, 156, 164, 175, 177, MediaLibraryBrowser.tsx:1084, 1241, 1267, 1505, 1638, 1922, MediaManagerInspector.tsx:296, 304, 313, 336, 460, 533, MediaManagerView.tsx:131.

## 3D models

**Applied on 2026-12-28 (MD1 to MD14 and the technical messages).** The app's wording is in `src/components/vyzualz/media/modelNotices.ts`. These differ from the table below:

- MD1, MD10: the title names what failed, including choosing a model and changing a favorite.
- MD2: a lost graphics context says the preview returns by itself, a surface that fails to load says so, and the editor failing to open a model is "The model could not be loaded".
- MD3: the same message covers materials, so it reads "The texture or material was not applied".
- MD4: a failed save is "Tags and collections were not saved", not "could not be loaded".
- MD6: the only message that reaches this card is a refusal, so it is titled "Nothing was removed".
- MD7: "Saving the model failed", "Generating the model failed" and so on; "That model action failed" when the step is not known.
- MD12: "The scene shows its own model instead, if it has one." Not every scene has one.
- MD13: titled "One effect is limited for this model", because not every case is less detail.
- MD14: a model being deleted has its own message.
- Sentences STAGELESS writes itself (such as file-size limits) are shown as they are.

| # | Source | Now | Proposed |
| --- | --- | --- | --- |
| MD1 | Cinema2ModelSelector.tsx:101 | **Model unavailable** [error], for example "Version history unavailable." | **[what] could not be loaded** (models, model versions or your selection) {cause} Press Retry models. +details |
| MD2 | ModelEditorInspector.tsx:93 · ModelEditorStage.tsx:238 · ModelSurfaceStage.tsx:70 | **Model unavailable** / **3D viewport unavailable** / **Surface preview unavailable** [error], for example "WebGL is unavailable. Enable hardware acceleration or retry the viewport." | **The 3D preview could not start** (or **stopped**) Turn on hardware acceleration in your computer or browser settings, then press Retry viewport. Your model is unchanged. +details |
| MD3 | ModelEditorInspector.tsx:129 | **Texture unavailable** [error] | **The texture could not be applied** [item] keeps its previous look. {cause} +details |
| MD4 | ModelEditorInspector.tsx:164 | **Model organization unavailable** [error] | **Tags and collections could not be loaded** The tags and collections for [item] are not shown. {cause} Press Retry. +details |
| MD5 | ModelEditorInspector.tsx:196 | **Preview unavailable** "Could not display the latest foreground preview." | **The preview is out of date** The newest cut-out of [item] could not be drawn. Change a setting to redraw it. |
| MD6 | ModelEditorInspector.tsx:343 | **Geometry cleanup** [cleanup notice] | **STAGELESS tidied the model's shape** followed by what was changed, in plain words. |
| MD7 | ModelEditorInspector.tsx:344 | **Model operation failed** [error], for example "SVG contains unsafe resources or declarations." or "Foreign model in query response." | **[step] failed** (generating, saving or loading the model) See the table of technical messages below. +details |
| MD8 | ModelEditorInspector.tsx:350 | **Bevel adjustment** / **Model source** [warning] | **The bevel was reduced to fit** / **Check the source image** then the warning in plain words. |
| MD9 | ModelEditorStage.tsx:239 | **GLB download failed** [error] | **The model file was not downloaded** [item] is unchanged. {cause} +details |
| MD10 | ModelLibraryCards.tsx:108 | **Model library unavailable** [error] | **Your models could not be loaded** {cause} Press Retry models. +details |
| MD11 | ModelMaterialSelect.tsx:36 | **Material unavailable** [error] | **The material was not changed** STAGELESS could not apply or remove it on [item]. {cause} +details |
| MD12 | Cinema2ModelRuntimeNotices.tsx:33 | **The model could not be shown** [error] | **[item] could not be shown in this scene** The scene keeps its own model. {cause} +details |
| MD13 | Cinema2ModelRuntimeNotices.tsx:33 | **Model effect preparation** [notice], for example "Fracture detail was reduced…" | **This model gets less detail in one effect** then the reason in plain words. No action needed. |
| MD14 | Cinema2ModelSourcePanel.tsx:128 | **Model unavailable** "[name] has no saved version to use." | **This model has not been saved yet** Open [name] in Media Manager, save it, then choose it again. |

**Technical messages that reach these cards**

| Now | Proposed |
| --- | --- |
| "Foreign model in query response." and similar ownership messages | This model belongs to another account. |
| "Model save needs reconciliation. Retry publication or cancellation with this operation ID." | The last save did not finish. Press Retry Save. |
| "Model URL signing returned no URL." | The model file could not be opened from storage. Try again. |
| "Supabase is not configured for model storage." | Cloud storage is not set up, so models cannot be saved. |
| "SVG contains unsafe resources or declarations." | This SVG includes scripts or links to other files. Export it as a plain shape and upload it again. |
| "Unsupported SVG element: [name]." | This SVG uses [name], which cannot become 3D. Convert it to plain paths. |
| "Contour validation exceeded its time budget." / "Model tracing exceeded the 30-second budget." | This image is too detailed to turn into a model. Use a simpler or smaller image. |
| "The decoded model exceeds the runtime geometry budget." | This model has too many triangles. Simplify it and upload it again. |

## React view

**Applied on 2026-12-28 (R1 to R40).** The app's wording is in `src/components/vyzualz/react/reactNotices.ts`. These differ from the table below:

- **R4:** "keeps its previous media" appears only when the slot had media. An empty slot says it is unchanged.
- **R5:** there is no success card on this path, so only "The pool was not updated" exists.
- **R7:** "hardware acceleration" appears only when that is the problem. A stop while running is titled "Cinema stopped". The warnings about picture size and graphics memory have their own titles, because no part of the scene failed to load.
- **R12:** "may be lost" instead of "will be lost", because a copy can already be saved on the computer. A full disk says so.
- **R16:** the camera's own sentence is kept (busy, not found, blocked and so on). "Allow camera access" is only the fallback.
- **R18:** there is no success case. A failed paste is titled "The image was not pasted" and a failed pool add "Not added to the pool".
- **R19:** the title says what failed, for example "“Logo.svg” was not moved".
- **R20:** renderers also report that they are preparing, or that a video cannot use an effect. Preparing is titled "[scene] is getting ready" and is not a warning.
- **R25, R27:** "it" or "them" follows the number of items.
- **R26 to R28:** two more cases got their own cards: no image chosen, and Shiftgrid could not start.
- **R30:** the shader check's own reason is shown, for example "Fragment shader is empty."
- **R32:** nothing in the app sets this warning, so the card cannot appear today. The input only offers generated and audio sources, so it says to choose another source, not an image.
- **R35:** when the file could not be downloaded or found, the card says that instead of advising a simpler SVG.
- **R39:** permission, unsupported system and missing reader keep their own instructions. A switched-off integration says where to turn it on.

| # | Source | Now | Proposed |
| --- | --- | --- | --- |
| R1 | Cinema2InspectorPanel.tsx:141 · Cinema2TextInputPanel.tsx:54 · Cinema2SourceTypePanel.tsx:35 | **Setting not applied** "[setting] was not changed: [error]" or "the value was rejected." | **[setting] was not changed** The scene did not accept that value. Try another one. +details |
| R2 | Cinema2InspectorPanel.tsx:157 | **Action unavailable** "[action] is not available for the current scene." | Keep |
| R3 | Cinema2InspectorPanel.tsx:168 | **Action not run** "[action] could not run: [error]" or "it was rejected." | **[action] did not run** The scene could not do it right now. Try again. +details |
| R4 | Cinema2MediaSourcePanel.tsx:101, 104, 113, 116, 124 | **Media could not be loaded** "Media is unavailable." / "Media is unavailable or unsupported." / "[slot]: [error]" | **[item] could not be used in the scene** The [slot] slot keeps its previous media. {cause} +details |
| R5 | Cinema2MediaSourcePanel.tsx:162 | **Pool action** [result message] | **The pool was updated** or **The pool was not updated**, followed by what happened to [item]. |
| R6 | Cinema2Stage.tsx:274 | **Saved media not restored** "The media from your last session could not be reloaded: [error]" | **Media from last time was not restored** [item] could not be reloaded. Choose it again in the Source panel. +details |
| R7 | Cinema2Stage.tsx:346 | **Cinema unavailable** / **Cinema recovering** / **Cinema** with "Cinema Stage setup failed: [error]" or "WebGL2 context lost. Cinema will resume when the context is restored." | Unavailable: **Cinema could not start** Turn on hardware acceleration, then select the scene again. +details. Recovering: **Cinema is restarting its graphics** The picture returns by itself. Anything else: **Part of this scene did not load** then which part. +details |
| R8 | Cinema2MelodicRuntimeNotice.tsx:25 | **Note effects** eight messages | Keep all eight. They were written in plain words. |
| R9 | CinematicWorldsControls.tsx:509 | **Ultra quality unavailable** "This project requests Ultra, but this device does not meet the safe WebGL2 and CPU threshold. Choose Auto to avoid overload." | **This computer cannot run Ultra quality** Choose Auto quality to avoid stutters. |
| R10 | CinematicWorldsControls.tsx:575 | **Unavailable Music Intelligence inputs** "[reasons] Only 1 of 4 active audio mappings needs attention." | **Some effects are not reacting to the music** 1 of 4 audio links has no data: [reasons]. Choose another sound source for it. |
| R11 | CinematicWorldsControls.tsx:599 | **[source] unavailable** [reasons], or "This audio source is unavailable. Choose another source for this mapping." | **[source] has no data for this track** [reasons] Choose another source for this link. |
| R12 | ReactPersistenceStatus.tsx:31 | **Changes not safely stored** "Your latest React view changes could not be saved: [error]" | **Your React view changes were not saved** They will be lost if you close STAGELESS. {cause} Press Retry save. +details |
| R13 | presetAvailabilityNotice.ts:12 | **Scene unavailable** "[name] has been switched off for now." and similar | Keep |
| R14 | reactEngineFailureNotice.ts:14 | **[engine] could not start** / **stopped rendering** "… Select the engine or scene again to restart it. ([error])" | Keep the first two sentences. Move ([error]) to +details. |
| R15 | HeadlinerTrackerNotices.ts:23 | **[tracking] unavailable** / **stopped** "… will fall back to a simpler look. ([error])" | Keep the first two sentences. Move ([error]) to +details. |
| R16 | HeadlinerWorkspace.tsx:299 | **[camera status]** [detail], or "The HEADLINER camera preview is not ready. Check camera access, then try again." | **The camera is not ready** Allow camera access for STAGELESS, then press Try again. +details |
| R17 | ReactCanvasEngineShell.tsx:256 | **Media Lock** "Auto Select can change scenes, but this source stays selected." and similar override cards | Keep |
| R18 | ReactCanvasEngineShell.tsx:654 | **CANVAS media action** [result message] | **[item] was not added** followed by why, or **[action] done**. The title names the action. |
| R19 | ReactCanvasEngineShell.tsx:4234 | **Layer action failed** [error], for example "Only SVG files and transparent PNG images can be added as layers." | **That could not be added as a layer** (title names the action) then the same message. |
| R20 | ReactCanvasEngineShell.tsx:3068, 3475, 3478, 3481, 3484 | **CUTBANK** / **Particle renderer** / **[scene]** / **Laser Image FX renderer** / **Fractures renderer** [renderer notice] | **[scene] is running with reduced effects** or **could not draw**, then what you will see differently. +details |
| R21 | ReactCanvasEngineShell.tsx:3190 | **CANVAS media could not load** [error] | **[item] could not be loaded** Choose it again, or upload it again. {cause} +details |
| R22 | ReactCanvasEngineShell.tsx:4122 | **No active Media Pool** "Activate a Media Pool to start automatic CANVAS rotation." | Keep |
| R23 | ReactCanvasEngineShell.tsx:4125 | **Performance pool is empty** "Select media in the left SOURCE panel to build the performance pool." | Keep |
| R24 | ReactCanvasEngineShell.tsx:5349 | **Active media required** "Particles need an active CANVAS library media item before they can sample pixels and emit from the source." | **Choose an image for Particles** Particles are made from a picture. Select one in the Source panel. |
| R25 | CanvasOrchestrationStage.tsx:1002 | **CANVAS show media could not load** "Failed to load 2 sources · [error]" | **2 items in the show did not load** The show plays without [names]. Upload them again. +details |
| R26 | CanvasShiftgridLayer.tsx:261 | **SHIFTGRID** "Loading retained Media Pool images…" | **Loading your images** Shiftgrid starts when they are ready. |
| R27 | CanvasShiftgridLayer.tsx:262 | **SHIFTGRID · Degraded Pool** "Skipped: [names]" | **Some images were skipped** Shiftgrid could not load [names]. Upload them again. |
| R28 | CanvasShiftgridLayer.tsx:263 | **SHIFTGRID · Media Pool** "SHIFTGRID supports PNG, JPEG, WebP, and SVG pool sources; video sources are ignored." and similar | **Shiftgrid needs a still image** Videos are ignored. Add a PNG, JPEG, WebP or SVG. |
| R29 | CanvasV2Workspace.tsx:192 | **Canvas V2 media action** '"[name]" is already in the Media Bank.' or "The Media Bank is full (4 items). Nothing was added." | **Already in the Media Bank** / **The Media Bank is full** with the same message. Pool errors: **Not added to the pool** |
| R30 | ShaderInspectorPanel.tsx:67, 77 | **Shader not saved** '"[name]" could not be saved: [error]' | **Shader not saved** "[name]" was not saved. {cause} Your code is still in the editor. +details |
| R31 | ShaderParameterPanel.tsx:64 | **Shader compile error** [error] | **The shader has a code error** [item] is not running. Fix the line shown under Show Details. +details |
| R32 | ShaderTextureInputControl.tsx:125 | **Texture input unavailable** [warning] | **The shader is missing an image** then which input, and to choose an image for it. |
| R33 | LaserDmxRendererDiagnosticsPanel.tsx:35 | **LaserDMX is using a fallback renderer** [reason] | **LaserDMX is running in a simpler mode** Beams look less detailed. Press Retry WebGL. +details |
| R34 | reactStore.ts:1435 | **Beam limit reached** "A LaserDMX Beam Matrix holds at most N beams. Delete a beam before adding another." | Keep |
| R35 | XyScopeSurface.tsx:231 | **Sound Drawing SVG** [error] | **This SVG could not be drawn** [item]: use an SVG made of plain lines and shapes. +details |
| R36 | PixGridSurface.tsx:1716 | **PixGrid media** / **PixGrid media unavailable** "Preparing 2 PixGrid media layers…" or [error] | Preparing: keep. Failure: **PixGrid could not use this media** {cause} +details |
| R37 | PixGridSurface.tsx:1726 | **PixGrid preview stopped** [error] | **The PixGrid preview stopped** Press Restart PixGrid. +details |
| R38 | PixGridSurface.tsx:1734 | **PixGrid is using the fallback renderer** [reason] | **PixGrid is running in a simpler mode** Press Retry GPU. +details |
| R39 | RekordboxDecksPanel.tsx:92 | **Rekordbox connection** "[status]. Deck values will appear when Link receives a supported session." | **STAGELESS is not connected to Rekordbox** (or **Connecting to Rekordbox**) Open Rekordbox and load a track. +details |
| R40 | RekordboxDecksPanel.tsx:99 | **Unsupported Rekordbox layout** "Only 2Deck Horizontal has been tested. Switch to that layout to display deck values here." | **Switch Rekordbox to 2Deck Horizontal** Deck values only show in that layout. |

**Keep:** ShaderInspectorPanel.tsx:72, 76 (shader saved).

## Casting, output and recording

**Applied on 2026-12-28 (O1 to O15).** The app's wording is in `src/components/vyzualz/react/output/outputNotices.ts`. O1 was removed. These differ from the table below:

- **O3:** a display type that works through a backup method says so instead of "not available", and one that is still starting says it is starting.
- **O4:** the web cast, finding devices, opening display settings and stopping each have their own card. A screen plugged into the computer says to check the connection, not the network.
- **O6:** the desktop app says "This computer cannot record video" instead of telling you to use the desktop app.
- **O8:** the card adds what to try: another video format, or start recording again.
- **O12:** "Check that the folder exists" is for the desktop app. In a browser it says to record again.

| # | Source | Now | Proposed |
| --- | --- | --- | --- |
| O1 | OutputCastControl.tsx:959 | **Browser output** "STAGELESS Cast works in your browser. Local and native wireless displays require the desktop app." | Remove (D2). |
| O2 | OutputCastControl.tsx:962 | **Output canvas preparing** "The active engine is still preparing its live output canvas." | **The picture is not ready to send yet** Wait a moment, then start again. |
| O3 | OutputCastControl.tsx:965 | **[status]** [message], or "This output provider is currently unavailable." | **[display type] is not available** then why, and what to connect or install. |
| O4 | OutputCastControl.tsx:1393, 1394, 1396 | **STAGELESS Cast** / **Casting error** / **Output failed** / **Output problem** [error] | **Casting to [device] failed** (or **could not start**, **stopped**) Check that the device is on and on the same network, then try again. +details |
| O5 | OutputCastControl.tsx:485 | **Casting is falling behind** "The network to the Cast device is slower than the video. The picture on the TV may lag; casting stops if it falls too far behind." | Keep |
| O6 | ReactRecordingPanel.tsx:34 | **Video recording unavailable** "This runtime does not expose a supported video encoder. PNG screenshots remain available." | **This browser cannot record video** Use the desktop app to record. Screenshots still work. |
| O7 | ReactRecordingPanel.tsx:37 · RecordingPanel.tsx:78 | **FPS drop** "24fps — recording may be choppy." | **Your recording may be choppy** The picture is running at 24 frames per second. Lower the quality or close other apps. |
| O8 | ReactRecordingPanel.tsx:38 · RecordingPanel.tsx:84 | **Recording error** "Could not create recorder: [error]" and similar | **Recording stopped** (or **did not start**) {cause} +details |
| O9 | ReactWorkspacePanels.tsx:192 | **Fractures recording is unavailable** "The effective Fractures renderer is active for preview and performance, but capture is intentionally disabled in the current MVP." | **Fractures cannot be recorded yet** It still plays on screen. |
| O10 | ReactWorkspacePanels.tsx:196 | **Output unavailable** "The active renderer has not resolved a capture surface." | **There is no picture to capture yet** Start a scene, then try again. |
| O11 | useRecorder.ts:209 | **Recording empty** "No video data was produced." | **The recording is empty** Nothing was saved. Play something, then record again. |
| O12 | useRecorder.ts:211 | **Recording not saved** [error] | **The recording was not saved** Check that the folder exists and has free space. +details |
| O13 | useRecorder.ts:221 | **Recording format mismatch** "Encoder returned [type] instead of [type]. No mislabeled file was saved." | **The recording was not saved** It came out in the wrong file format. Try another format. +details |
| O14 | useRecorder.ts:275, 280, 291 | **Nothing to export** three messages | Keep |
| O15 | useRecorder.ts:298 | **Screenshot failed** [error] | **The screenshot was not taken** Start a scene, then try again. +details |

**Keep:** useRecorder.ts:200, 207, 208 (recording stopped, saved, kept).

## Show Manager and PixGrid decks

| # | Source | Now | Proposed |
| --- | --- | --- | --- |
| S1 | PixGridDeckBuilder.tsx:160 · PixGridDeckPopover.tsx:192 | **Deck upload failed** [error] | **The image was not added to the deck** {cause} Upload it again. +details |
| S2 | PixGridDeckBuilder.tsx:161 · PixGridDeckPopover.tsx:193 | **Deck upload warning** [warning] | **The image was added with a problem** then the warning in plain words. |
| S3 | PixGridDeckBuilder.tsx:330 · PixGridDeckPopover.tsx:173 | **Deck name** "Deck name is required." | **Name your deck** Type a name before saving. |
| S4 | PixGridDeckBuilder.tsx:561 · PixGridDeckPopover.tsx:423 | **Deck compiler error** [error] | **The deck could not be built** then which image or setting is the problem. +details |
| S5 | PixGridDeckBuilder.tsx:578 · PixGridDeckPopover.tsx:429 | **Exported** [message] | Title becomes **Deck exported**. Message kept. |
| S6 | PixGridDeckBuilder.tsx:579 · PixGridDeckPopover.tsx:430 | **Export failed** [error] | **The deck was not exported** {cause} +details |
| S7 | ShowManagerView.tsx:2424 | **Canvas authoring failed** several messages, for example "That shared media item is unavailable. Refresh the Media Library and try again." | Title names the action: **Media was not added**, **Show was not deleted**, and so on. Keep the messages. |
| S8 | ShowManagerView.tsx:3026 | **Show Track Map** "Linked-track analysis is unavailable. [error]" and similar | **The show's track sections are not ready** STAGELESS is still analyzing the linked track, or could not. +details |
| S9 | ShowManagerView.tsx:2592 | **PixGrid document · OK** "No blocking PixGrid issues detected." | Remove (D2). |
| S10 | ShowManagerView.tsx:2613 | **Show Track Map · linked audio** "Section order and count come from this Show’s linked-track analysis…" | Remove (D2). This is help text, not a notice. |
| S11 | ShowManagerView.tsx:2662 | **Section fixture ownership · READY** "2 fixtures owned by this section. Select a fixture on the grid to edit its Part 1 controls." | Remove (D2). "Part 1" is internal wording. |
| S12 | PixGridReactivityWorkspace.tsx:828, 835 | **VALID** / **ACTION REQUIRED** [summary] and **Configuration valid** "Smart groups, routes, fallbacks, performance program, and migration metadata are structurally valid." | Remove the two "valid" cards (D2). Keep the problem card as **PixGrid settings need fixing** then what to fix. |
| S13 | LaserDmxShowDirectorInspector.tsx:771, 997 | **Scanner conversion preview** classification, confidence and counts | **Check this scanner conversion before applying** then the same numbers. |
| S14 | LaserDmxShowDirectorInspector.tsx:977 | **Scanner diagnostics** "WARNING: [message]" | **The scanner path has problems** then each message without the capital-letter label. |
| S15 | LaserDmxShowDirectorInspector.tsx:1058 | **Timing requirements** [notes] | **This timing needs more information** then the notes. |

**Keep:** ShowManagerView.tsx:285, 1262, 1572 (deletions).

## Performance Manager and Scene Manager

| # | Source | Now | Proposed |
| --- | --- | --- | --- |
| P1 | ConfirmDialog.tsx:118 | **[dialog's title]** or **Action failed** [notice] | Every dialog passes its own title, so "Action failed" is never used. |
| P2 | SceneThumbnailCapture.tsx:29, 34, 37, 46 | **Capture failed** [error] · **Thumbnail not replaced** / **not restored** "This device could not store the change." | **The thumbnail was not captured** The preview could not be read. Try again. +details. **The thumbnail was not replaced** Free some space on this device, then capture again. |

**Done in phase 1:** PresetManagerView.tsx:155 (scene details).

**Keep:** PerformanceManagerView.tsx:83 (linking a pad), usePerformanceManagerPads.tsx:29 and usePerformancePadActions.tsx:58 (all pad cards: linked, cleared, cancelled, could not be linked).

## Lyrics and Track Manager

| # | Source | Now | Proposed |
| --- | --- | --- | --- |
| L1 | LyricManagerView.tsx:2327 | **Track Manager error** / **Track Manager status** [error or status] | Title is the message itself: **Lyrics saved**, **Version renamed**, **The track could not be loaded**, then {cause} +details for errors. |
| L2 | LyricTrackBrowser.tsx:287 | **Track browser error** [error] | **Your tracks could not be loaded** {cause} Press Retry. +details |
| L3 | AiLyricExtractor.tsx:933 | **Vocal source offset** "Source begins with an offset. Provider timestamps will be shifted once into the full-mix timeline." | **The vocal file starts late** STAGELESS shifts the lyric times to match the full song. No action needed. |
| L4 | AiLyricExtractor.tsx:938 | **Source incompatible** / **Source compatibility warning** / **Source compatibility** [reason] | **This vocal file does not match the song** (or **may not match**) then the reason. |
| L5 | AiLyricExtractor.tsx:1035 | **Extraction paused** "This extraction has not changed for a while. Background polling is paused to avoid unnecessary traffic." | **Lyric extraction seems stuck** STAGELESS stopped checking it. Press Refresh status. |
| L6 | AiLyricExtractor.tsx:1056 | **Extraction warning** [notice] | Title matches the notice: **Extraction cancelled**, **Retry queued**, **Extraction recovered**. |
| L7 | AiLyricExtractor.tsx:1057 | **Extraction failed** [error] | **Lyrics were not extracted** {cause} Press Retry. +details |
| L8 | AiLyricExtractor.tsx:1081 | **Provider review warnings** "Review warning: [label]" | **Check these lyrics before using them** then each point. |
| L9 | JsonLyricImporter.tsx:186 | **Import ready** / **Import needs review** / **Import failed** [status], for example "Parse error — 2 issues" | **Lyrics are ready to import** / **Check the import first** / **The lyric file could not be read**. |
| L10 | JsonLyricImporter.tsx:255 | **[error]** as title, "Correct this issue in the lyric JSON and parse it again before importing." | **Fix this in your lyric file** then [error], then the same instruction. |
| L11 | JsonLyricImporter.tsx:257 | **Import warnings** [warnings] | **The lyrics will import with these changes** then each point. |
| L12 | LyricPreviewPanel.tsx:140 | **[error]** as title, then how to fix it | **A lyric line has an error** then [error] and how to fix it. |
| L13 | LyricPreviewPanel.tsx:144 | **Validation warning** "[issue] [how to fix]" | **Check a lyric line** with the same message. |
| L14 | LyricCueInspector.tsx:141 | **Cue warnings** [messages] | **This lyric line needs a look** with the same messages. |

**Keep:** LyricManagerView.tsx:1471 (track deleted).

## Track Timeline window

| # | Source | Now | Proposed |
| --- | --- | --- | --- |
| T1 | TrackTimelineVisualizer.tsx:890 | **Arrangement intelligence** [error] | **Track sections could not be worked out** {cause} Run the analysis again. +details |
| T2 | TrackTimelineVisualizer.tsx:891 | **Motif analysis** [error] | **Repeating patterns could not be found** {cause} Press retry under Motif Intelligence. +details |
| T3 | TrackTimelineVisualizer.tsx:892 | **Motif analysis** [warning] | **Some repeating patterns were skipped** then why in plain words. |
| T4 | TrackTimelineVisualizer.tsx:893 | **Timeline export failed** [error] | **The timeline was not exported** {cause} +details |
| T5 | TrackTimelineVisualizer.tsx:895 | **Analysis Status** [status] | Success: remove (D2). Warning: **The analysis is incomplete** then what is missing. |
| T6 | TrackTimelineVisualizer.tsx:904 | **Analysis warning** [warning] | Title names the area, such as **Section results may be rough**, then the warning. |

## Settings, audio dock and every page

| # | Source | Now | Proposed |
| --- | --- | --- | --- |
| G1 | VyzualzAudioDock.tsx:517 | Rekordbox cards, for example **Rekordbox metadata unavailable** "Audio ready · Rekordbox metadata unavailable: [error]" | **Rekordbox details were not added** Your tracks still play. {cause} +details. Success cards: keep. |
| G2 | VyzualzAudioDock.tsx:547 | **No audio files added** "Those 3 files are not a supported audio file. Choose MP3, WAV, AIFF, M4A, OGG or FLAC." | **No audio files added** "None of those 3 files is a supported audio file. Choose MP3, WAV, AIFF, M4A, OGG or FLAC." |
| G3 | VyzualzAudioDock.tsx:1591 | **Show Manager audio locked** "Audio source changes are locked while a Show is open." | **Audio is locked to the open show** Close the show to change tracks. |
| G4 | VyzualzAudioDock.tsx:1603 | **Live Input selected** "Choose Track Input to restore track playback and Show Manager controls." | Keep |
| G5 | VyzualzAudioDock.tsx:1613 | **Track could not be played** '"[track]" could not be played: the file is missing or its format is not supported.' | Keep |
| G6 | VyzualzAudioDock.tsx:1625 | **Live Input unavailable** "Live Input access failed: [error]" and similar | **The microphone could not be used** Allow microphone access for STAGELESS, then select Live Input again. +details |
| G7 | DjSoftwareSettingsPanel.tsx:81 | **3 import warnings** first five warnings | **Some tracks were imported with problems** then the warnings. |
| G8 | DjSoftwareSettingsPanel.tsx:85 | **Import failed while [step]** "[error] Nothing on your USB was changed." | **The Rekordbox import stopped** It stopped while [step]. Your USB was not changed. {cause} +details |
| G9 | DjSoftwareSettingsPanel.tsx:121 | **Library not deleted** [error], or "Something went wrong." | **The library was not deleted** [item] is still in STAGELESS. {cause} +details |
| G10 | DjSoftwareSettingsPanel.tsx:324 | **Desktop app required** "Importing a Rekordbox library requires the STAGELESS desktop app." | Keep |
| G11 | DjSoftwareSettingsPanel.tsx:328 | **Rekordbox library unavailable** [error] | **Your Rekordbox library could not be read** {cause} +details |
| G12 | RekordboxSyncPrompt.tsx:37 | **Rekordbox sync failed** [error], for example "Could not save playlists" | **Your Rekordbox library was not synced** then the step that failed. {cause} +details |
| G13 | BrandKitAssetsEditor.tsx:140 | **Media library unavailable** [error] | **Your media could not be loaded** {cause} +details |
| G14 | BrandKitSettingsPanel.tsx:85 | **Palette analysis failed** "Your manual palette remains available and unchanged." | **Colors could not be read from the image** Your palette is unchanged. Try another image. |
| G15 | BrandKitSettingsPanel.tsx:129 | **Palette analysis warning** [warning] | **Check these colors** then the warning in plain words. |
| G16 | BrandKitSettingsPanel.tsx:633 | **Palette analysis updated** [notice] | Title becomes **Colors updated from your image**. |
| G17 | rendererRecovery.ts:103 | **Recovered from a graphics stall** "STAGELESS restarted its display because the display crashed…" | Keep |
| G18 | selfHealing.ts:19 | **Self-healing started: [system]** "[reason]. STAGELESS is fixing it automatically." | **[system] stopped working** STAGELESS is restarting it. No action needed. |
| G19 | selfHealing.ts:37 | **[system] needs attention** "[reason]. Automatic repair did not work." | **[system] could not be restarted** Quit STAGELESS and open it again. +details |

**Keep:** selfHealing.ts:28 ([system] is working again), BetaSupportPanel.tsx:71 (report sent), DjSoftwareSettingsPanel.tsx:79, 87, 120, RekordboxSyncPrompt.tsx:28, 39.

## Admin

| # | Source | Now | Proposed |
| --- | --- | --- | --- |
| A1 | IconsTab.tsx:79 | **Icons were not exported** [error] | Keep the title. {cause} +details |
| A2 | MessagesTab.tsx:152 | **Not saved** "[what failed] [error]" or "That did not work." | **The announcement was not saved** {cause} +details |
| A3 | MessagesTab.tsx:220 | **Announcements could not be loaded** [error] | Keep the title. {cause} Press Try again. +details |
| A4 | PackPane.tsx:66, 197, 248 | **Not saved** / **Artwork not saved** / **Not created** "… [error]" or "That did not work." | **Pack not saved** (or **artwork**, **not created**) naming the pack. {cause} +details |
| A5 | PresetCatalogPane.tsx:107 | **Not saved** [error] | **Scene changes were not saved** naming the scene. {cause} +details |
| A6 | TraitPane.tsx:63, 180, 195 | **Not saved** / **Not deleted** / **Not created** "… [error]" | **Trait not saved** (or **not deleted**, **not created**) naming the trait. {cause} +details |
| A7 | TraitPane.tsx:229 | **Traits are not available yet** "[reason] If the traits migration (0074) has not been applied to this database, apply it first." | Keep the title. "The database has not been updated for traits." Migration number goes to +details. |
| A8 | PresetsTab.tsx:185 | **The catalog could not be loaded** [error] | Keep the title. {cause} Press Try again. +details |
| A9 | UsersTab.tsx:89 | **Invites could not be loaded** / **Not saved** [error] | **Invites could not be loaded** / **The invite was not saved** {cause} +details |
| A10 | UsersTab.tsx:260 | **Users could not be loaded** [error] | Keep the title. {cause} Press Try again. +details |

**Keep:** UsersTab.tsx:259 (user deleted), PackPane.tsx:196, PresetCatalogPane.tsx:108, TraitPane.tsx:178, 194 (saved and deleted).

## Outside this list

- **How the list was built:** a script read every `NoticeCard`, `DrawerNotice`, `PostedNotice` and `ErrorNoticeCards` element and every `notify` call, plus the Track Timeline's fixed cards. A card raised through a differently named helper could be missing.
- **Error text:** the technical-message table covers the ones I traced. Text that comes from the server, the browser or a third-party library cannot be listed in advance, which is why D1 handles it by kind.
- **Not seen on screen:** this is from the code. I have not watched each card appear in the running app.

# Mobile app

Phones use the same sign-in screen and Supabase session as desktop. After sign-in, they get a dedicated mobile shell built with the desktop app's stores and components. Open [Mobile App Preview](mobile-preview-window.md) to run that shell in a phone-sized window from desktop.

## Who gets it
`src/components/vyzualz/mobile/mobileDevice.ts`, decided once per page load in `App.tsx`.
- Recognized phones use the mobile shell regardless of viewport size. Phone-sized touch screens can still be detected when the browser requests a desktop site; unknown touch-first devices use the short-viewport heuristic. iPads and Android tablets, including small ones 600 CSS px wide, stay on desktop.
- There is no user layout switch. Legacy `?view=` parameters and `drmvyz.mobile.viewPreference.v1` are ignored and removed on startup.
- The Mobile App Preview frame is always a phone, so a desktop can see the mobile screens.
- The shell is a lazy chunk (`MobileApp`), so desktop users never download it.

## Screens
`MobileApp.tsx` owns the shell: header (`RailWindowHeader` with a phone settings button and the real page-scoped Notifications bell), the page body, and the bottom navigation.
- **Show on a TV** (`MobileCastButton`, header): a guide to the phone's Screen Mirroring (a web page cannot start it) and a **Full screen** button.
- **Full screen** (`useMobileFullscreen`, `MobileFullscreenControls`): turning the phone sideways, or the button above, fills the screen with the visuals. It needs a loaded scene. A tap shows the pads and Exit, which hide after 5 seconds. The screen is kept awake while it is on. The browser's own bars are not removed.
- **Phone settings** (`MobileSettingsButton`): **Quality** (Auto, High, Medium, Low). It belongs to the device and is not synced with the account.
- **Perform** (`MobilePerformPage`): the production engine dropdown (all engines listed; only Cinema is selectable on mobile, the rest are disabled), then Presets and Controls tabs. Presets is the real `Cinema2PresetsPanel` (SYSTEM / USER, search; USER comes from the signed-in account's preset catalog). Controls is the real `Cinema2InspectorPanel` (Design and React surfaces) bound to the live runtime.
- **Pads** (`MobilePadsPage`): the real `ReactPerformancePads`, twelve a bank (Pads 1 and Pads 2). A pad whose destination is a Cinema preset loads that preset; pads for other engines (`isMobileUsablePad`) and pads whose scene no longer exists are disabled. Held sideways, a bank is two rows of six.
- **Visualizer** (`MobileVisualizerPage`, `MobileAudioPanel`): the live Cinema output, with a "Select preset to display" notice when no preset is loaded, and the audio source below it: Mic (Live Input) or Track. Track has a **Choose a file from this phone** button (the system file picker, one audio file at most 100 MB, played from the tap and not uploaded to the account) above the list of the user's saved tracks (loaded through `loadSavedTrackIntoEngine`). A saved track that is still loading is dropped if a file or the microphone is chosen first. If the browser refuses to play a track, the reason is shown and Play retries.
- **Remote**: a mockup (static list of example desktops, buttons disabled).

The stage is mounted by the shell, not by a page, and positioned over the Visualizer page's slot. It keeps its WebGL context while the user is on other pages (Perform's Controls needs the runtime), but rendering is suspended whenever neither the Visualizer page nor full screen is showing, or the tab is hidden. A pad press or preset choice writes to the shared store (`cinema2Workspace`), which is what the stage renders.

No preset is chosen for the user: the desktop auto-activates a default preset, the phone does not.

## Mobile microphone
Start listening requests the system-default microphone directly from the tap, resumes the shared Web Audio context and retries only unsupported capture constraints with basic audio capture. If access is denied, enable the browser and site microphone permissions before retrying. Audio analysis remains shared with desktop and microphone audio is not monitored through the speakers.

## Pad sync
Pad assignments follow the account (`docs/mobile-stage-links.md`, table `performance_pad_sets`). `usePerformancePadSync` runs for both apps once signed in; `PerformancePadSync` holds the rules.
- The cloud set has a revision. A device pushes unsynced edits (debounced 1.5 s) against the revision it last saw.
- If the cloud moved on, the cloud set wins and this device's unsynced pads are first written to `localStorage` key `drmvyz.padSync.backup.v1.<userId>`.
- A fresh device with the stock pads never pushes them, so a new phone cannot overwrite a desktop's custom pads.
- Refreshed on focus, when the page becomes visible, when the network returns, and every minute while visible.

## Not built yet
- STAGELESS Cast from the phone (stage links over WebRTC: `docs/mobile-stage-links.md`). AirPlay video streaming was tested and rejected: about 9 seconds behind through a stream server.
- Remote control of a desktop.
- Engines other than Cinema.

## Validation
`mobileDevice.test.ts`, `MobilePads.test.tsx` (banks, pad to preset, unusable pads, disabled engines), `PerformancePadSync.test.ts`. Rendered in Chromium at 393 × 852 with the real Cinema runtime (software GL): Perform, Controls, Pads, Visualizer, Remote, the empty Visualizer notice, a pad changing the loaded preset, and Live Input from a fake microphone. Not run on a real phone.

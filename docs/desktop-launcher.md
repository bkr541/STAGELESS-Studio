# Desktop development launcher

Run `launch.command` from Finder or the repository. It selects Node 22 and runs
`scripts/run-electron-dev.mjs` to start Vite and the isolated STAGELESS Electron shell.

The desktop icon is `electron/assets/app-icon.png`, generated from the supplied
`stageless_app_logo_1.png` (preserved as `electron/assets/app-icon-source.png`).
The icon follows Apple's macOS icon grid: the rounded tile fills 824px of a transparent 1024px square (about 100px of margin on every side) with a soft drop shadow, so it sits at the same size as other Dock icons. The artwork is not stretched.
Electron uses it for window icons and the macOS Dock;
electron-builder uses it for macOS, Windows and Linux packages. Restart the app
to update the running icon; installed application bundles need a new build.

The default server address is `http://127.0.0.1:5173`. If that port belongs to
another process, the launcher leaves the listener running and selects an
available port among the next 19 ports. It prints the selected address and uses
the same host/port for Vite, readiness checks and Electron. A configured
`DRMVYZ_VITE_DEV_SERVER_URL` supplies the preferred address instead.

Every launch checks for running STAGELESS before starting its replacement. On
macOS this includes packaged `STAGELESS.app`, isolated `STAGELESS Studio.app` instances (the earlier `STAGELESS Dev.app` / `DRMVYZ Dev.app` shells and legacy `STAGELESS` bundles are also closed),
and their helper processes, even outside this checkout. A stock Electron shell
is closed only when its executable and working directory identify this repo.
The launcher sends SIGTERM, waits, force-stops any remaining identified processes,
and confirms they exited before continuing. Failure to inspect or close them
stops startup rather than launching a second instance.

On macOS the isolated `STAGELESS Studio.app` (named `STAGELESS Dev.app` before 2026-12-22; the launcher deletes the old bundles) carries the STAGELESS icon (built from `electron/assets/app-icon.png`
into the shell's `electron.icns`), so a pinned Dock item and the first moments of a launch no longer show
Electron's icon; `app.dock.setIcon` in `electron/main.cjs` only applies once the app is ready. A shell built
before this still has Electron's icon and is rebuilt once on the next launch. If the icon cannot be built, the
launcher prints a message and the shell keeps Electron's icon (and is rebuilt on every launch). A Dock item
already pinned may show the old icon until it is removed and pinned again.

Stale STAGELESS Vite processes are stopped only when their working directory and
Vite command identify this repository. Vanished listeners are skipped; missing
process metadata no longer causes a fatal port-conflict error. The STAGELESS app check runs independently of which port is occupied. If no port is available in
the bounded search, startup reports an actionable error.

Validation: `node --test scripts/electron-dev-port.test.mjs` covers requested
and fallback ports, host/path preservation, exhaustion, TCP port limits,
unexpected socket errors, and a real occupied listener that remains running.

### Opening the shell from the Dock

The shell is a copy of Electron, so opening it without an application path (a pinned Dock item or Finder) used to show Electron's
"To run a local app, execute the following on the command line" page. `run-electron-dev.mjs` now patches the shell's
`Resources/default_app.asar`: only its welcome-page branch changes, and it calls `scripts/dev-shell/stageless-launcher.cjs`, which runs
`launch.command` detached (log: `~/Library/Logs/STAGELESS/dev-launch.log`; an error dialog appears if the launcher exits with an error).
The launcher then closes the shell, starts Vite and opens the real window from the same bundle, so the Dock keeps one STAGELESS Studio icon.
Electron's default app is also what loads `Electron .`, which is why it is patched and never replaced. If a future Electron changes that
file, the patch refuses to apply, the launcher prints a message and the shell keeps the stock page (and is rebuilt on each launch until fixed).
The shell records the checkout path it starts (`Resources/stageless-launcher.json`) and is rebuilt if the checkout moves.
The shell lives in `node_modules/.cache`, so `npm install` or a cache clean removes it; run `npm run electron:dev` once to rebuild it,
then pin it again if the Dock item shows a question mark. This only changes this checkout's shell. Other projects keep their own.

Process-selection checks: `node --test scripts/electron-dev-processes.test.mjs`.
They cover installed/development apps, helper processes, stock Electron ownership,
and exclusion of unrelated apps and similarly named paths.

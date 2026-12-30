# Running the private beta

Beta remediation packages 05 (authentication and beta access) and 06 (performance, output and beta operations).

## Before handing out a build

1. **Apply every migration, in order.** `supabase/migrations/` is the authority, not this guide. Run `supabase migration list` (local against remote) and `supabase db push --dry-run` to see exactly what is pending, take a backup, then `supabase db push`. The table below says what the recent ones are for; a test (`npm run test:release-docs`, part of CI) fails if a migration file is missing from it. Run the matching checks in `supabase/tests/` (`beta_invites_security.sql`, `beta_issue_reports_security.sql`, `account_email_identity_security.sql`) on a staging database first.

   | Migration | What it does | Rollback in `supabase/rollback/` |
   |---|---|---|
   | `0064_preset_catalog_off_switch` | Scene Catalog off-switch | yes |
   | `0065_beta_invites` | Invitation-only sign-up | yes |
   | `0066_beta_issue_reports` | Issue reports from Settings | yes |
   | `0067_retire_sound_drawing_catalog` | Retires the Sound Drawing catalog rows. **Deletes rows: back them up first.** | yes |
   | `0068_limit_break_user_preset` | LIMIT BREAK as an owner-only user preset | no |
   | `0069_account_email_identity_and_report_limit` | Account email identity; limits what users may update on their profile | yes |
   | `0070_limit_break_system_preset` | LIMIT BREAK becomes a system preset | yes |
   | `0071_media_upload_cleanup_display_name` | Names the media in an interrupted-upload cleanup card | yes |
   | `0072_rekordbox_library` | Rekordbox library tables and the `rekordbox-analysis` bucket | yes |
   | `0073_scene_category_3d_models` | Files the 3D-model scenes under the category "3D" | no |
   | `0074_scene_traits` | Scene traits master list and assignments | no |
   | `0075_cinema2_word_salad` | WORD SALAD preset and its text-library ownership constraints | no |
   | `0076_record_terms_acceptance` | Records the terms version agreed to at sign-up | no |
   | `0077_section_colors_sync` | Syncs Track Section colors across a user's devices | yes |
   | `0081_remove_laser_dmx` | Removes LaserDMX data. **Deletes rows; deploy the app first.** | no |
   | `0082_upload_details` | Adds description, tags and collections to audio tracks and a description to fonts, for the upload dialog. Adds columns only. | no |
   | `0083_delete_media_from_shows` | Deleting media now takes it out of the owner's Canvas Shows instead of being refused. Changes a trigger; no rows change until media is deleted. | no |

   Where there is no rollback, undo by writing a new forward migration. A migration that is already applied is also a deployment step: **Edge Functions** (`admin-delete-user`, `lyric-transcription`, `stage-link`, `web-cast`) are deployed separately with `supabase functions deploy <name>`.
2. **Supabase dashboard › Authentication:**
   - **Policies:** set the minimum password length to 10 (the app asks for 10; only the server enforces it).
   - **Emails › Templates:** paste `supabase/templates/recovery.html` into *Reset password*. The app's reset screen asks for the 6-digit code (`{{ .Token }}`); a template that only sends a link leaves testers stuck. Paste the other templates too (see `supabase/templates/README.md`).
   - Then try sign-up, email confirmation, password reset and the new password with a fresh test account. During the reset, switch to another window and back, and reload, on the Set New Password screen: it must stay until the new password is saved (or **Cancel and sign out** is chosen).
3. **Invite the testers:** Admin Console › User Accounts › **Invite user**. Add each tester's email (no email is sent; tell them yourself), and only then let them sign up.
4. **Bump the version** in `package.json` for every build you hand out (`1.0.0-beta.1`, `1.0.0-beta.2`, …) and commit before building, so the build reads as a clean commit.

## Signed-in release check (P0-08)

CI job `e2e-authenticated` signs in a dedicated **staging** test account and opens the real studio against a production build (`scripts/e2e/run-authenticated-e2e.mjs`, specs `authenticatedStudioEntry.spec.ts` and `floatingWorkspaceAuthenticated.spec.ts`). It runs on pushes to `main` and manual runs, not on pull requests. **It fails, rather than skipping, when its secrets are missing.** Set these repository secrets: `E2E_SUPABASE_URL` and `E2E_SUPABASE_ANON_KEY` (the staging project, never production), and `E2E_USER_EMAIL` and `E2E_USER_PASSWORD` (a confirmed account on that project that nobody uses for anything else). Locally: build with the same `VITE_SUPABASE_*` values, set the two `E2E_USER_*` variables and run `npm run test:e2e:authenticated`.

It proves a signed-in tester reaches the studio, stays signed in after a reload, and that the five floating workspaces keep their layout. It does **not** yet upload a track, activate a preset, save and reload state, or exercise output; those journeys still need to be written.

## Invitation-only sign-up (AUTH-01)

Migration 0065 adds `beta_invites` (admins only) and a trigger on `auth.users`: a sign-up through Supabase Auth is refused unless its email is invited (case and spaces aside), or the user was invited from the Supabase dashboard. The invite is then marked **Joined**. Existing accounts are unaffected. The app explains the refusal ("This email has not been invited to the beta"). There is no public check of whether an email is invited, so the list cannot be probed.

**Revoking access:** withdrawing an invite stops a future sign-up. To remove a tester who already has an account, delete or ban the user in Supabase › Authentication › Users. Accounts an admin adds by hand in the dashboard (rather than inviting) need an invite first.

## Terms and privacy (PRIV-01)

The sign-up form's **Terms & Privacy Policy** link opens `src/components/auth/BetaTermsDialog.tsx`, which shows the text in `src/components/auth/betaTerms.ts`: Terms of Service and Privacy Notice in plain language, written from what the app does (account data, uploads, public profile pictures, camera and microphone, lyric transcription, diagnostics, casting, who handles the data, deletion, responsibility). **It has not had legal review.** Before any public release have it reviewed, fill in `BETA_CONTACT_EMAIL` (empty today, so the dialog shows no contact line) and add the governing law.

Where each statement comes from: avatars are a public bucket (`0007_avatars_bucket.sql`); uploads are private buckets with own-folder policies (`0001`, `0013`, `0047`, `0072`); transcription goes to Groq by default (`supabase/functions/lyric-transcription`, 10 per 24 hours); casting uses STUN, plus a TURN relay only if its secrets are set (`stage-link`); issue reports are `0066`.

**Recording acceptance.** Change `BETA_TERMS_VERSION` (a date) whenever the text changes. Sign-up sends it as `terms_version` in the auth metadata, and the new-user trigger (migration `0076_record_terms_acceptance.sql`) stores it on `profiles.terms_version` with a server time in `profiles.terms_accepted_at`. Testers cannot edit those columns. Accounts created before 0076, and users invited from the Supabase dashboard, have no recorded acceptance (NULL). Nothing yet asks existing testers to agree to a new version. Apply 0076 with the other migrations (see the migration list below).

## Offline sign-in (AUTH-03)

Offline, the app opens only as the account the server last confirmed on this computer, and only for 14 days after that confirmation (`src/lib/offlineSessionFallback.ts`). Only a sign-in, token refresh or account update that the server issued renews it; a session read back from the saved copy at startup does not, because it may never have contacted the server. Signing out clears it. A tester who opens the app with a still-valid saved session is confirmed at the next token refresh, which happens while the app stays open online. At startup the app opens that account from this computer at once when the system reports no network, or after 4 seconds when Supabase has not answered (a network with no internet), instead of holding a blank screen while the token refresh retries.

A password reset (verifying the emailed code) leads only to **Set New Password** until the new password is saved or the user chooses **Cancel and sign out**; returning to the window, a token refresh, a reload or a restart all come back to that screen (`src/lib/authGateDecision.ts`, `src/lib/passwordRecoveryState.ts`).

If an account's saved work on this computer cannot be read when it signs in, the studio stays closed and shows **Saved Work Not Loaded** with **Try Again** and **Sign out**; nothing is written over that work while it shows (`src/lib/accountScopedPersistence.ts`). Admin pages and anything checked on the server stay unavailable until the app is back online. After this update, each tester needs one online start before offline use works.

## Recording (PERF-01)

- **Desktop app:** recordings are written to disk as they are made, in `Downloads/STAGELESS Recordings/` (`native/recording/recordingBridge.cjs`, `src/hooks/recordingSink.ts`). The file is `<name>.partial` while recording and gets its final name when recording stops. If the app or computer stops first, the `.partial` file keeps everything recorded so far (WebM plays as it is; rename it to `.webm`). Recording needs 2 GB free to start, and stops itself (keeping the file) if free space drops below 512 MB.
- **Browser:** recordings stay in memory and stop themselves at 1.5 GB (about 30 minutes at 8 Mbps), saving what was recorded. Use the desktop app for full sets.

## Google Cast (PERF-02)

The live stream's send queue is bounded (`src/components/vyzualz/react/output/castBackpressure.ts`). About 2 seconds behind, the performer is told the network is too slow. About 5 seconds behind (or 16 MB waiting), the cast ends with that reason rather than lagging further and using more memory, and it can be started again.

## Versions (DEP-03)

Every build carries its version, commit (with `-modified` if built from uncommitted changes) and build date (`src/lib/buildInfo.ts`, written by `vite.config.ts`). It is shown in Settings › **Beta & Support**, included in copied diagnostics and in every issue report, and the desktop log records `app.getVersion()` on start.

## Issue reports (UX-01)

Settings › **Beta & Support** › **Report an Issue**: a category, what happened, steps to reproduce, and **Include Diagnostics** (on by default). Diagnostics carry the build, platform, graphics, screen, what was active (engine and presets) and the last 150 log lines, with links reduced to their site, every absolute file path (user folders, external drives under `/Volumes`, Windows drives and network shares; file names with spaces included) replaced by `<path>` plus its file type, sign-in tokens, long identifiers and email addresses removed (`src/features/beta/issueReport.ts`). The log is cleared whenever the signed-in account changes or signs out, so a report never carries another account's activity. Media is never included. Each tester can send up to 20 reports a day; the database stamps each report's time itself (migration 0069), so the limit cannot be bypassed with a backdated report. Settings › System Settings › **Copy Diagnostics** uses the same clean-up.

Reports are in the `beta_issue_reports` table (Supabase › Table Editor). Testers can read their own; admins read all and can set `status` to `triaged`, `fixed` or `closed`.

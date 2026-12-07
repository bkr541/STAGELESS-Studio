# Admin Console (Phase 1)

Reached from the Admin button in the left navigation (above Profile), shown only to an account whose server-managed `app_metadata` has `role: 'admin'` (or `is_admin: true`). The same rule is enforced in the database by `public.is_admin()` (migration `0056_admin_console.sql`); hiding the button is a convenience. The check reads the JWT, so a newly granted admin must refresh the session once (the console retries once by itself).

Grant admin (Supabase SQL editor):

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'
where email = 'YOUR-EMAIL';
```

## Layout

A sidebar and a page (`AdminView.tsx`, `AdminPage.tsx`, styles in `admin.css`).

- **Sidebar:** **S / Admin**, then **Workspace** (User Accounts), **Scene Catalog** (Scenes, with Packs and Traits under it) and **Communications** (Message Center), with **Back to Studio** at the foot. Below 900px wide it shows icons only.
- **Page:** breadcrumb, title, one line of purpose and the page's main action (**Invite user**, **New pack**, **New trait**, **New announcement**; Scenes has none, because scenes ship with the app and cannot be created here), then status tabs, search, **Filters** and sort, the records, and a count line. A row, its name or its **···** opens the record.
- **Drawer:** slides over the page from the right with its own tabs and a footer. Close it with **×**, **Close**, Escape or the dimmed page. A pack, trait or announcement with unsaved changes asks before closing; scene edits are kept as drafts instead.

## User Accounts

Tabs: **All accounts**, **Active** (has an account) and **Invited** (beta invite, no account yet). Invited emails are rows in the same table, and **Invite user** adds one (see `beta-operations.md`). The drawer's tabs are **Overview**, **Access** (the beta invite and deletion) and **Activity**.

`admin_list_users()` joins `auth.users` to `profiles` (id, email, display name, artist name, avatar, created, last updated, last sign-in). The email is the account's login email (`auth.users.email`, migration 0069); users can no longer edit the profile's email copy, which the database keeps in step with the login email. Searchable (name, artist, email), sortable (every column), filterable by registration date (behind **Filters**), total shown; a row opens the profile. Profiles cannot be edited or suspended.

**Delete User** (drawer → Access → Danger Zone) permanently deletes the account through the `admin-delete-user` edge function (`supabase/functions/admin-delete-user`, rules in `_shared/adminDeleteUserCore.ts`). The admin types the user's email to confirm. The function checks the caller's token for admin `app_metadata` (the same rule as `is_admin()`), refuses self-deletion and admin accounts, and checks the typed email server-side. Then, in order:

1. Every object under the user's `<user id>/` folder in `audio-tracks`, `avatars`, `canvas-exports`, `font-assets`, `media-items`, `model-assets`, `rekordbox-analysis` and `ring-buffers` (admin buckets are untouched).
2. Rows whose user foreign key is `ON DELETE SET NULL` and would otherwise survive ownerless: `audio_tracks`, `ring_buffer_exports`, `canvas_exports`.
3. The auth user (hard delete), which cascades to `profiles` and every other user-owned table.
4. Optionally the email's beta invite (**Revoke Beta Invite**). Kept by default, so the same email can sign up again at once (testing, deletion requests); revoke it for terms-of-service removals.

Every step is idempotent: if one fails, nothing already removed is restored and running the deletion again finishes it. Deploy with `supabase functions deploy admin-delete-user`.

## Scene Catalog

`PresetCatalogPane.tsx`.

- **Table:** every scene in `PRESET_MANAGER_PRESETS` (all engines): a bulk-selection checkbox, thumbnail with name and "engine · category" (**Modified** while it has unsaved changes), engine, category, status, traits and **···**. The header checkbox selects or clears every scene shown. Status tabs: All scenes, Not set, Designing, Draft, Published, Archived, Switched Off. **Filters** holds engine, category, pack and trait; the arrow beside the sort dropdown flips the order; a button switches to the poster grid, where selection is a round toggle on each tile and a **Select all shown** button. Arrow keys move the highlighted row.
- **Row drawing:** every row is the same height and only the rows near the viewport are drawn (`useWindowedRows.ts`), because all the thumbnails at once made scrolling stall. A row draws its thumbnail after it has been on screen for a moment (200ms for a shipped image, 700ms for live PixGrid thumbnails).
- **Drawer tabs:** **Overview** (artwork with **Play live preview** for Cinema scenes, status, name, description, traits), **Metadata** (category, tags, display order, packs, store listing), **Publishing** (status, Switched Off, and the scene as users see it) and **Technical**. **Save changes** in the footer saves the open scene.
- **Drafts and saving:** edits are kept as a draft per scene, so the admin can move around. The app header carries icon-only actions: **Save changes (n)** (every edited scene; Ctrl/Cmd+S), **Publish** (the checked scenes, or the open one), **Reset to shipped** (the open scene, only when it has a saved change) and **Discard unsaved changes**. A scene with a change that cannot be saved is left out of Save all, and the notice names it.
- **Bulk editor:** check scenes, then **Edit selected** above the table. Every field starts on **Leave unchanged**. Status, Switched Off, Category and Display Order are set to one value on every checked scene; traits, packs and tags are added or removed, so each scene keeps what it already has. Name, description and the store listing stay per scene. **Apply to N scenes** saves everything at once, together with unsaved edits to those scenes, after one confirmation that lists the changes (one scene is changed straight away unless it is an archive). **Reset changes** puts every field back.
- **Bulk saves** run one after another, each on top of the rows the one before left. If one fails, the ones before it stay saved and the notice says how far it got.

- **Metadata** lives in `preset_catalog_metadata`, keyed `(engine_id, preset_key)` = a record's source and source id. Every column is an override (NULL = the shipped value), so a row only holds what an admin changed; **Reset to shipped** deletes it.
- **Applied in the app:** name, description, category, tags and display order, in the Preset Manager (`applyPresetMetadata`, `usePresetMetadata`); an admin's save updates the app's store at once and other users get it within minutes (the app reloads the metadata on focus, on reconnect and every five minutes). The Performance Manager and the per-engine preset browsers still show the shipped names. **Stored for the store:** store title and subtitle, artwork and preview references.
- **Publication status decides who can see and use a preset** (`src/features/presetCatalog/presetAvailability.ts`). **Published** or no status: everyone. **Designing** and **Draft**: admins only (migration `0060_preset_catalog_designing_status.sql` must be applied before Designing can be saved). **Archived**: nobody. A hidden preset is left out of every Presets tab, Preset Manager, Performance Manager and search, and cannot be started by a click, a pad, a Show cue, automation or a saved project.
- **Switched Off (emergency off switch):** Publishing › **Switched Off** takes a preset out of every app within minutes of saving, whatever its status (which is kept for when it is switched back on), with an optional **Note for Users** that the app shows anyone who tries to use it. A switched-off preset that is on stage is replaced by the one used before it (or a safe default; a LaserDMX Show Director performance stops, HEADLINER returns to Clean Playback) and the user is told why. The rows, tiles and drawer show an **Off** badge, and there is a **Switched Off** status tab. Requires migration `0064_preset_catalog_off_switch.sql` (with a rollback); apply it before saving preset metadata, since every save writes the switch. An app that is offline keeps its last-known list until it reconnects. Enforcement: `presetAvailabilityNotice.ts` (activation actions), `presetAvailabilityGuard.ts` (everything else and changes while on stage).
- **Packs** are `catalog_packs` + `catalog_pack_members`: named, ordered groups of presets the app already ships (create, rename, order, delete, add and remove presets, reorder inside a pack). They are not the store's `preset_packs` (0043), which hold releases (distributable files) and need one per member; packs are not shown to users yet. The **Packs** page is a grid of square artwork covers; a cover's title panel opens the pack in the drawer (**Overview** for its details, **Scenes** to add, remove and reorder), with **Save pack** and **Delete pack** as app-header icons. Scenes, Packs and Traits stay mounted, so moving between them never loses unsaved scene edits.
- **Traits** are short, visible characteristics of a scene (for example 3D World, Custom Text, Lyric Reactive), set by admins and later drawn as icons on scene thumbnails. They are not tags (free text users type) or the category (one value). Apply migration `0074_scene_traits.sql` first: it creates `preset_traits` (the master list: key, label, description, icon key, group, display order, shown-to-users switch) and `preset_trait_assignments` (which scene has which), and fills the list with 15 starting values. Until it is applied the catalog still opens and the **Traits** page says traits are unavailable.
  - **Master list (Traits page):** **New trait** adds a value (its key is made from the label, for example `build-and-drop`, and cannot be changed afterwards), edit its label, description, icon key, group, order and **Shown to Users**, or delete it. Deleting removes it from every scene; switching **Shown to Users** off keeps it on its scenes. **Save trait** and **Delete trait** are app-header icons. Check several traits (Shift + click for a range) to delete them together.
  - **Assigning (Scenes page):** the scene's **Traits** group lists its traits as chips (click × to remove) and has **Add Trait**. Unlike the other fields these save at once, as pack membership does, and the table shows the scene's traits. A scene can have any number.
  - **Finding scenes by trait:** the **Trait** dropdown under **Filters** on Scenes shows scenes with one trait, or **No Trait** for the ones not yet tagged, which is the quickest way to work through the list.
  - **Bulk assignment:** in the bulk editor choose traits to add or remove, then **Apply**. Several scenes ask first. Scenes already in the wanted state are left alone. Adding is one request; removing is one request per engine, so if one fails, what was removed before it stays removed.
  - The icons themselves are not drawn yet; `icon_key` only records which icon each trait will use.
- **Pack artwork:** apply migration `0063_catalog_pack_artwork.sql` before using the new controls. Every new (and existing unillustrated) pack has a blank square cover; click the artwork to upload or replace a JPEG, PNG or WebP (up to 5 MB). The optional subtitle is saved with the pack; if omitted, the cover displays its preset count. The private `catalog-pack-artwork` bucket is admin-only; `catalog_packs.thumbnail_path` holds the durable object reference. A failed upload does not change the existing cover. The cover is administrative artwork, not a published Store product.
- **Add Scene:** the pack drawer uses the same `VisualPresetSearch` component as React, including thumbnails, name/category/tag/collection matching, highlighted matches and keyboard selection. The admin picker searches all catalog engines (engine name is also searchable) and excludes current pack members; choose a result and click **Add**. The personal System/User toggle is intentionally omitted for this cross-engine admin catalog.
- **Technical** (read-only): preset id, source id, engine, activation type, camera, user media, 3D environment; version (Cinema revision) and compatibility (its required capabilities) where the app has them.

## Message Center

The table shows each announcement with its status, publish date and type (every announcement is in-app), with tabs for **Active**, **Scheduled** and **Inactive**, search, a publish-date range under **Filters**, and sort. The drawer's tabs are **Overview** (message, publish date, active, button label and a preview), **Scheduling** (which also shows the acknowledgment counts) and **Media & link**.

`announcements` + `announcement_acknowledgments`. Admins create, edit, activate and deactivate, and delete announcements (title, message, optional image upload or address, optional button, active, publish date) and read eligible / acknowledged / not-yet counts (`admin_announcement_stats()`, eligible = every registered user).

In the app (`AnnouncementPopover`, mounted in `App.tsx`): a signed-in user sees each active, published, unacknowledged announcement in the standard dialog, one after another, oldest first. **Got It** writes the user's acknowledgment (never shown again); **Close** hides it for the session only, so it returns at the next sign-in. Users can read only live announcements and write only their own acknowledgment.

The Admin Console uses the shared application header slot, logo/name/divider brand and standard header status controls. Its sidebar and pages sit in the content area without a duplicate window-title header.

Admin access (`useAdminAccessStatus` in `lib/adminAccess.ts`) is `checking`, `granted` or `denied`. Supabase fires auth events often (token refreshes, the window regaining focus) and each one re-verifies the user with the server; a verified admin stays `granted` through that routine re-check instead of dropping to "no access" for a moment, and only the server's answer, or a sign-out, takes access away. The app leaves the Admin page only on a settled `denied`, never while the answer is still being checked.

Dates in the Admin Console (the Registered from / to and Publish from / to filters, and the announcement Publish Date) use the shared date picker, not native date inputs; see `docs/date-picker.md`.

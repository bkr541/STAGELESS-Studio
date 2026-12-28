-- A scene's display name, chosen by the signed-in user in Scene Manager. It is what that user's scene cards show and what they can search for;
-- the scene's own name is unchanged and NULL means "show the scene's name". It lives beside the user's other scene details, so the existing
-- own-row policies on preset_organization already cover it.
alter table public.preset_organization
  add column if not exists display_name text;

alter table public.preset_organization
  drop constraint if exists preset_organization_display_name_check;

alter table public.preset_organization
  add constraint preset_organization_display_name_check
  check (display_name is null or length(btrim(display_name)) between 1 and 80);

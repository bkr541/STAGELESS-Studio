-- Track Section colors (Settings > Appearance > Track Section Colors), stored once per account so every device and session shows the same ones.
--
-- One jsonb object: {typeColors: {<section type>: "#rrggbb"}, names: [{id, name, color}], changedAt}. changedAt is when the colors were last
-- edited, so a device with older colors takes the account's and one with a later edit (made offline) uploads it. Null means never saved.
-- The app validates each value on read. The existing own-row policies on user_settings cover the new column.

alter table public.user_settings
  add column if not exists section_colors jsonb;

alter table public.user_settings
  drop constraint if exists user_settings_section_colors_check;

alter table public.user_settings
  add constraint user_settings_section_colors_check
  check (section_colors is null or (jsonb_typeof(section_colors) = 'object' and pg_column_size(section_colors) <= 65536));

comment on column public.user_settings.section_colors is
  'Track Section colors synced across devices: {typeColors, names, changedAt}. Null means never saved.';

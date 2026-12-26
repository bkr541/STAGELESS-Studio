-- Removes the account copy of Track Section colors. Each device keeps its own local copy.
alter table public.user_settings
  drop constraint if exists user_settings_section_colors_check;

alter table public.user_settings
  drop column if exists section_colors;

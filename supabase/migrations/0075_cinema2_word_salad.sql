-- WORD SALAD uses the existing account-owned text library. Preserve RLS, rows and composite ownership keys.
alter table public.cinema2_saved_text drop constraint cinema2_saved_text_preset_id_check;
alter table public.cinema2_saved_text add constraint cinema2_saved_text_preset_id_check
  check (preset_id in ('drmvyz.cinema2.say-it','drmvyz.cinema2.marquee','drmvyz.cinema2.nightshift','drmvyz.cinema2.submerge','drmvyz.cinema2.orbital','drmvyz.cinema2.crate-paradox-weave','drmvyz.cinema2.word-salad'));
alter table public.cinema2_text_pools drop constraint cinema2_text_pools_preset_id_check;
alter table public.cinema2_text_pools add constraint cinema2_text_pools_preset_id_check
  check (preset_id in ('drmvyz.cinema2.say-it','drmvyz.cinema2.marquee','drmvyz.cinema2.nightshift','drmvyz.cinema2.submerge','drmvyz.cinema2.orbital','drmvyz.cinema2.crate-paradox-weave','drmvyz.cinema2.word-salad'));

insert into public.presets (engine_id, preset_key, name, scope)
values ('cinema2', 'drmvyz.cinema2.word-salad', 'WORD SALAD', 'system')
on conflict (engine_id, preset_key) do nothing;

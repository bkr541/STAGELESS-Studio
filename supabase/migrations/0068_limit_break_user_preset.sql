-- Owner-only Cinema 2.0 preset LIMIT BREAK (a duplicate of Overdrive), following 0062. Re-runnable.
-- Linked to the owner's account (Kody Robinson / DVYDRM) by id: the oldest profile is not the owner on this project.
INSERT INTO public.presets (engine_id, preset_key, name, scope)
VALUES ('cinema2', 'drmvyz.cinema2.limit-break', 'LIMIT BREAK', 'user')
ON CONFLICT (engine_id, preset_key) DO UPDATE SET name = EXCLUDED.name, scope = EXCLUDED.scope;

INSERT INTO public.user_presets (user_id, preset_id)
SELECT profiles.id, presets.id
FROM public.profiles
JOIN public.presets
  ON presets.engine_id = 'cinema2'
 AND presets.preset_key = 'drmvyz.cinema2.limit-break'
WHERE profiles.id = '5471910e-aae7-4836-a3af-b9ef83c4682f'
ON CONFLICT (user_id, preset_id) DO NOTHING;

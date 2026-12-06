-- Scene Catalog: file the scenes that use a 3D model file under the category "3D".
--
-- These twelve Cinema scenes load or accept a real 3D model (a model file or a model the user picks in Source). Scenes that are only built
-- from code-made 3D geometry are not included. Only the category changes: a row that already exists keeps its name, description, tags,
-- order, status and off switch, and a scene with no row gets one that sets only the category (NULL elsewhere = keep what the app ships).
-- Keys are engine 'cinema2' plus the scene id, as the Admin Console writes them. Safe to run more than once.

INSERT INTO public.preset_catalog_metadata (engine_id, preset_key, category)
VALUES
  ('cinema2', 'drmvyz.cinema2.chamber', '3D'),
  ('cinema2', 'drmvyz.cinema2.colossus', '3D'),
  ('cinema2', 'drmvyz.cinema2.crate-bass-sigil', '3D'),
  ('cinema2', 'drmvyz.cinema2.crystal-dust', '3D'),
  ('cinema2', 'drmvyz.cinema2.exoskeleton', '3D'),
  ('cinema2', 'drmvyz.cinema2.gravity-field', '3D'),
  ('cinema2', 'drmvyz.cinema2.ion-field', '3D'),
  ('cinema2', 'drmvyz.cinema2.monument', '3D'),
  ('cinema2', 'drmvyz.cinema2.user-model-dust', '3D'),
  ('cinema2', 'drmvyz.cinema2.user-model-hologram', '3D'),
  ('cinema2', 'drmvyz.cinema2.user-model-shatter', '3D'),
  ('cinema2', 'drmvyz.cinema2.user-model-slices', '3D')
ON CONFLICT (engine_id, preset_key) DO UPDATE SET category = EXCLUDED.category;

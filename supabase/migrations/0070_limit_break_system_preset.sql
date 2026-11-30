-- LIMIT BREAK becomes a system preset: shown to everyone under Cinema 2.0's SYSTEM sub-tab (it was the owner-only user preset of 0068).
--
--   * The catalog row's scope becomes 'system'. It is kept rather than deleted so its id, metadata and any holdings stay intact.
--   * The owner's user_presets row from 0068 is kept: for a system preset it only carries per-user state such as the favourite flag.
--   * A store preset must stay private (0043), so this stops if LIMIT BREAK has a store release, pack item, product or grant.
-- Re-runnable.

DO $$
DECLARE
  limit_break_id uuid;
BEGIN
  SELECT id INTO limit_break_id
  FROM public.presets
  WHERE engine_id = 'cinema2' AND preset_key = 'drmvyz.cinema2.limit-break';

  IF limit_break_id IS NULL THEN
    -- No row: the app already treats a preset without a catalog row as a system preset. Record it explicitly anyway.
    INSERT INTO public.presets (engine_id, preset_key, name, scope)
    VALUES ('cinema2', 'drmvyz.cinema2.limit-break', 'LIMIT BREAK', 'system');
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM public.preset_releases WHERE preset_id = limit_break_id)
     OR EXISTS (SELECT 1 FROM public.preset_pack_items WHERE preset_id = limit_break_id)
     OR EXISTS (SELECT 1 FROM public.store_products WHERE preset_id = limit_break_id)
     OR EXISTS (SELECT 1 FROM public.preset_entitlement_grants WHERE preset_id = limit_break_id) THEN
    RAISE EXCEPTION 'LIMIT BREAK is referenced by store history; a store preset must keep scope user'
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  UPDATE public.presets SET scope = 'system' WHERE id = limit_break_id AND scope <> 'system';
END
$$;

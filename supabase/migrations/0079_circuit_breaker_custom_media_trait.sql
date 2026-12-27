-- Gives Circuit Breaker the Custom Media trait (0074) now that it takes the user's own SVG, so its icon shows on the scene card.
-- Adds one assignment only: nothing is removed or changed, and running it again adds nothing.
-- The trait is matched by label, as in 0078, because its key is not fixed by a migration.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.preset_traits t WHERE lower(btrim(t.label)) = 'custom media') THEN
    RAISE EXCEPTION 'Missing scene trait: custom media. Create it on the admin Traits page first.';
  END IF;
END
$$;

INSERT INTO public.preset_trait_assignments (engine_id, preset_key, trait_id)
SELECT 'cinema2', 'drmvyz.cinema2.circuit-breaker', trait.id
FROM public.preset_traits trait
WHERE lower(btrim(trait.label)) = 'custom media'
ON CONFLICT (engine_id, preset_key, trait_id) DO NOTHING;

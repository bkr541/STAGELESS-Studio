-- Gives the Custom Text, Custom 3D Model and Custom Media traits (0074) to every shipped scene that takes that input, so their icons show on
-- the scene cards. Adds assignments only: nothing is removed or changed, and running it again adds nothing.
-- Traits are matched by label, because an admin created or renamed the media trait and its key is not fixed by a migration.

DO $$
DECLARE
  missing text;
BEGIN
  SELECT string_agg(wanted, ', ') INTO missing
  FROM unnest(ARRAY['custom text', 'custom 3d model', 'custom media']) AS wanted
  WHERE NOT EXISTS (SELECT 1 FROM public.preset_traits t WHERE lower(btrim(t.label)) = wanted);
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'Missing scene trait(s): %. Create them on the admin Traits page first.', missing;
  END IF;
END
$$;

INSERT INTO public.preset_trait_assignments (engine_id, preset_key, trait_id)
SELECT scene.engine_id, scene.preset_key, trait.id
FROM (VALUES
  ('cinema2', 'drmvyz.cinema2.afterburn', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.afterstreet', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.atl-hoe', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.crate-paradox-weave', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.crystal-dust', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.final-boss', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.graviton', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.gravity-field', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.ion-field', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.limit-break', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.livewire', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.loudmouth', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.marquee', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.metropolis', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.monument', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.nightshift', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.opendecks', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.orbital', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.overdrive', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.particle-dust', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.pop', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.redline', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.say-it', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.submerge', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.typefault', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.typepop', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.user-model-dust', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.user-model-shatter', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.user-model-slices', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.word-salad', 'custom text'),
  ('canvas', 'canvas-infiniform', 'custom text'),
  ('cinema2', 'drmvyz.cinema2.chamber', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.colossus', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.crate-bass-sigil', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.crossvault', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.crystal-dust', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.exoskeleton', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.gravity-field', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.ion-field', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.monument', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.particle-dust', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.typepop', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.user-model-dust', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.user-model-hologram', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.user-model-shatter', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.user-model-slices', 'custom 3d model'),
  ('cinema2', 'drmvyz.cinema2.canopy', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.cardstorm', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.corridor', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.electric-storm', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.everywhere', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.fracture', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.limit-break', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.loudmouth', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.metropolis', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.mosaic', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.overdrive', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.reactor', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.redline', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.refraction', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.shards', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.spectrum', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.transit', 'custom media'),
  ('cinema2', 'drmvyz.cinema2.vacancy', 'custom media'),
  ('canvas', 'canvas-particle-aura', 'custom media'),
  ('canvas', 'canvas-fractures', 'custom media'),
  ('canvas', 'canvas-laser-image-fx', 'custom media'),
  ('canvas', 'canvas-cutbank', 'custom media'),
  ('canvas', 'canvas-shiftgrid', 'custom media'),
  ('canvas', 'canvas-mutagen', 'custom media'),
  ('canvas', 'canvas-data-bleed', 'custom media'),
  ('canvas', 'canvas-phase-drag', 'custom media'),
  ('canvas', 'canvas-cellular', 'custom media'),
  ('canvas', 'canvas-terminal', 'custom media'),
  ('canvas', 'canvas-fluidity', 'custom media'),
  ('canvas', 'canvas-contour', 'custom media'),
  ('canvas', 'canvas-rift', 'custom media'),
  ('canvas', 'canvas-erode', 'custom media'),
  ('canvas', 'canvas-strata', 'custom media'),
  ('canvas', 'canvas-inlay', 'custom media'),
  ('canvas', 'canvas-membrane', 'custom media'),
  ('canvas', 'canvas-inflate', 'custom media'),
  ('canvas', 'canvas-morph', 'custom media'),
  ('canvas', 'canvas-singularity', 'custom media'),
  ('canvas', 'canvas-divinity', 'custom media'),
  ('canvas', 'canvas-vhs', 'custom media'),
  ('canvas', 'canvas-infiniform', 'custom media'),
  ('pixGrid', 'pix-grid-bass-beacon', 'custom media'),
  ('pixGrid', 'pix-grid-geometric-reactor', 'custom media'),
  ('pixGrid', 'pix-grid-pixel-parade', 'custom media'),
  ('headliner', 'virtual-backdrop', 'custom media')
) AS scene(engine_id, preset_key, trait_label)
JOIN public.preset_traits trait ON lower(btrim(trait.label)) = scene.trait_label
ON CONFLICT (engine_id, preset_key, trait_id) DO NOTHING;

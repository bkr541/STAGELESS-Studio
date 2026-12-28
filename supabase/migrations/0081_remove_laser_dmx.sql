-- Removes the data of the retired LaserDMX engine. The app no longer reads or writes it.
--
--   * Shows that only used LaserDMX are deleted. Shows that also used another engine keep the rest: the LaserDMX payload, engine id and
--     Track Map section assignments are removed.
--   * LaserDMX scene rows are deleted (scenes, user ownership and favorites, tags, traits, catalog details, pack membership).
--   * Performance pads that held a LaserDMX scene become empty pads. Brand Kit LaserDMX rules are removed.
--   * The Show tables no longer accept the 'laserDmx' engine id.
--
-- THIS DELETES DATA AND CANNOT BE UNDONE. Apply it only after the build without LaserDMX is deployed: an older build could not save a
-- LaserDMX Show afterwards.
--
-- It stops without changing anything if a LaserDMX scene was ever released, sold or granted through the Scene Store.

DO $$
DECLARE
  -- The scene ids LaserDMX shipped with. Needed where only the scene id is stored, without the engine.
  v_built_in text[] := ARRAY[
    'alternating-fan', 'aurora-canopy-drift', 'bass-fan', 'blue-snare-crossfire', 'build-ladder', 'cardinal-fan-reactor',
    'ceiling-scanner', 'center-out-chase', 'chromatic-chapter-stage', 'crimson-apex-protocol', 'cyan-mirror-cage', 'drop-burst-seq',
    'drop-starburst', 'dubstep-drop-lasers', 'dubstep-drop-lasers-performance', 'emerald-tunnel-relay', 'festival-front-beams',
    'festival-front-beams-performance', 'fog-cathedral', 'green-beat-pyramid', 'haze-co2-drops', 'haze-co2-drops-performance',
    'kick-snare-duel', 'laser-cage', 'led-bar-grid', 'led-bar-grid-performance', 'minimal-crossfire', 'moving-head-sweep',
    'moving-head-sweep-performance', 'outside-in-collapse', 'phrase-scanner', 'ping-pong-pulse', 'preset-laser-dmx-beam-matrix',
    'preset-laser-dmx-build-tunnel', 'preset-laser-dmx-constellation', 'preset-laser-dmx-default', 'preset-laser-dmx-drop-cage',
    'preset-laser-dmx-fan-sweep', 'preset-laser-dmx-vocal-skywriter', 'preset-red-club-crossfire', 'prism-cathedral',
    'prismatic-pulse-matrix', 'redline-bass-tunnel', 'rgb-reaction-split', 'scarlet-origami-lattice', 'small-club-rig',
    'small-club-rig-performance', 'snare-crossfire-seq', 'spectral-ribbon-singularity', 'strobe-blinder-hits',
    'strobe-blinder-hits-performance', 'violet-hourglass-orbit', 'vocal-eclipse-exchange', 'vocal-halo', 'white-vector-interlock'
  ];
  v_keys text[];
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.presets AS p
    WHERE p.engine_id = 'laserDmx'
      AND (
        EXISTS (SELECT 1 FROM public.preset_releases AS r WHERE r.preset_id = p.id)
        OR EXISTS (SELECT 1 FROM public.store_products AS s WHERE s.preset_id = p.id)
        OR EXISTS (SELECT 1 FROM public.preset_pack_items AS i WHERE i.preset_id = p.id)
        OR EXISTS (SELECT 1 FROM public.preset_entitlement_grants AS g WHERE g.preset_id = p.id)
      )
  ) THEN
    RAISE EXCEPTION 'A LaserDMX scene has Scene Store records. Nothing was changed; review them first.';
  END IF;

  -- Every LaserDMX scene id: the built-in ones and any other catalog row, leaving out an id another engine also uses.
  SELECT array_agg(DISTINCT candidate.key)
  INTO v_keys
  FROM (
    SELECT unnest(v_built_in) AS key
    UNION
    SELECT preset_key FROM public.presets WHERE engine_id = 'laserDmx'
  ) AS candidate
  WHERE NOT EXISTS (SELECT 1 FROM public.presets AS other WHERE other.preset_key = candidate.key AND other.engine_id <> 'laserDmx');

  -- Shows that only used LaserDMX. Their configs and media references cascade.
  DELETE FROM public.shows AS s
  WHERE s.engine_ids <@ ARRAY['laserDmx']::text[]
    AND cardinality(s.engine_ids) > 0
    AND NOT EXISTS (
      SELECT 1
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(s.track_map->'sections') = 'array' THEN s.track_map->'sections' ELSE '[]'::jsonb END) AS section
      WHERE section->>'engineId' IN ('pixGrid', 'canvas')
    );

  -- Shows that keep other engines. The new revision makes clients take this copy.
  UPDATE public.shows AS s
  SET engine_ids = array_remove(s.engine_ids, 'laserDmx'),
      track_map = CASE
        WHEN jsonb_typeof(s.track_map->'sections') = 'array' AND s.track_map->'sections' @> '[{"engineId":"laserDmx"}]'::jsonb THEN
          jsonb_set(s.track_map, '{sections}', (
            SELECT jsonb_agg(CASE WHEN section->>'engineId' = 'laserDmx' THEN section - 'engineId' ELSE section END ORDER BY position)
            FROM jsonb_array_elements(s.track_map->'sections') WITH ORDINALITY AS entry(section, position)
          ))
        ELSE s.track_map
      END,
      revision = s.revision + 1
  WHERE 'laserDmx' = ANY(s.engine_ids)
     OR s.track_map->'sections' @> '[{"engineId":"laserDmx"}]'::jsonb;

  DELETE FROM public.show_engine_configs WHERE engine_id = 'laserDmx';

  -- Performance pads. The new revision makes devices take the emptied pads.
  UPDATE public.performance_pad_sets AS set_row
  SET pads = (
        SELECT jsonb_agg(
          CASE
            WHEN pad->>'engine' = 'laserDmx' OR pad->'destination'->>'engineId' = 'laserDmx' OR pad->>'presetId' = ANY(v_keys)
              THEN pad || '{"presetId":null,"destination":null,"label":"Empty","color":"#3a4650","colorAssigned":false}'::jsonb
            ELSE pad
          END
          ORDER BY position
        )
        FROM jsonb_array_elements(set_row.pads) WITH ORDINALITY AS entry(pad, position)
      ),
      revision = set_row.revision + 1,
      updated_at = now()
  WHERE EXISTS (
    SELECT 1
    FROM jsonb_array_elements(set_row.pads) AS pad
    WHERE pad->>'engine' = 'laserDmx' OR pad->'destination'->>'engineId' = 'laserDmx' OR pad->>'presetId' = ANY(v_keys)
  );

  -- Scene rows. user_presets and user_preset_preferences cascade from presets.
  DELETE FROM public.preset_organization WHERE preset_key = ANY(v_keys);
  DELETE FROM public.preset_trait_assignments WHERE engine_id = 'laserDmx';
  DELETE FROM public.preset_catalog_metadata WHERE engine_id = 'laserDmx';
  DELETE FROM public.catalog_pack_members WHERE engine_id = 'laserDmx';
  DELETE FROM public.presets WHERE engine_id = 'laserDmx';

  UPDATE public.brand_kits
  SET engine_rules = engine_rules - 'laserDmx',
      preset_rules = preset_rules - v_keys
  WHERE engine_rules ? 'laserDmx' OR preset_rules ?| v_keys;
END
$$;

ALTER TABLE public.shows DROP CONSTRAINT IF EXISTS shows_engine_ids_check;
ALTER TABLE public.shows ADD CONSTRAINT shows_engine_ids_check CHECK (engine_ids <@ ARRAY['pixGrid', 'canvas']::text[]);

ALTER TABLE public.show_engine_configs DROP CONSTRAINT IF EXISTS show_engine_configs_engine_check;
ALTER TABLE public.show_engine_configs ADD CONSTRAINT show_engine_configs_engine_check CHECK (engine_id = 'canvas');

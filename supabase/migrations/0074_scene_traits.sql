-- Traits: a master list of short, visible characteristics, and which of them each scene has.
--
-- A trait says something a user can see or do with a scene ("3D World", "Custom Text", "Lyric Reactive"). Later each trait is drawn as an icon
-- on the scene's thumbnail. Traits are set by admins, not users, so they are not tags (free text a user types) or the category (one value).
--
--   * preset_traits             the master list. Admins add, edit, reorder and switch off values. Each value stores the key of its icon.
--   * preset_trait_assignments  which traits a scene has. A scene can have any number. Keyed like preset_catalog_metadata (0056): the engine
--                               and the scene id, so a scene can be given traits without a row in that table.
--
-- Same access as the other catalog tables (0056): every signed-in user reads (the scenes ship in the app), only admins write.
-- Deleting a trait from the master list also removes it from every scene; switching it off (active = false) keeps the assignments.

CREATE TABLE IF NOT EXISTS public.preset_traits (
  -- A short, stable key such as 'custom-text'. Code and assignments refer to it, so it is not renamed once in use.
  id text PRIMARY KEY,
  label text NOT NULL,
  -- One plain sentence shown beside the icon (a tooltip).
  description text,
  -- The icon drawn for this trait. The icons themselves are added later; the key is what they are looked up by.
  icon_key text NOT NULL,
  -- Lets the admin console and the scene page list related traits together (for example "Look" or "Bring your own").
  trait_group text,
  display_order integer NOT NULL DEFAULT 0,
  -- Switched off = kept in the list and on its scenes, but not shown to users.
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT preset_traits_id_check CHECK (id ~ '^[a-z][a-z0-9-]{0,39}$'),
  CONSTRAINT preset_traits_label_check CHECK (length(btrim(label)) BETWEEN 1 AND 40),
  CONSTRAINT preset_traits_description_check CHECK (description IS NULL OR length(description) <= 280),
  CONSTRAINT preset_traits_icon_key_check CHECK (icon_key ~ '^[a-z][a-z0-9-]{0,63}$'),
  CONSTRAINT preset_traits_group_check CHECK (trait_group IS NULL OR length(btrim(trait_group)) BETWEEN 1 AND 40),
  CONSTRAINT preset_traits_order_check CHECK (display_order BETWEEN -100000 AND 100000)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_preset_traits_label ON public.preset_traits (lower(btrim(label)));

DROP TRIGGER IF EXISTS trg_preset_traits_updated_at ON public.preset_traits;
CREATE TRIGGER trg_preset_traits_updated_at
  BEFORE UPDATE ON public.preset_traits
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.preset_trait_assignments (
  engine_id text NOT NULL,
  preset_key text NOT NULL,
  trait_id text NOT NULL REFERENCES public.preset_traits(id) ON DELETE CASCADE ON UPDATE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (engine_id, preset_key, trait_id),
  CONSTRAINT preset_trait_assignments_key_check CHECK (length(btrim(engine_id)) BETWEEN 1 AND 64 AND length(btrim(preset_key)) BETWEEN 1 AND 300)
);

CREATE INDEX IF NOT EXISTS idx_preset_trait_assignments_trait ON public.preset_trait_assignments(trait_id);

ALTER TABLE public.preset_traits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preset_trait_assignments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.preset_traits, public.preset_trait_assignments FROM anon;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['preset_traits', 'preset_trait_assignments'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || ': authenticated select', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (true)', t || ': authenticated select', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || ': admin insert', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (public.is_admin())', t || ': admin insert', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || ': admin update', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())', t || ': admin update', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || ': admin delete', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (public.is_admin())', t || ': admin delete', t);
  END LOOP;
END
$$;

-- The first 15 values. Run again, this adds only values that are missing: it never overwrites a label, description or icon an admin has changed.
INSERT INTO public.preset_traits (id, label, description, icon_key, trait_group, display_order) VALUES
  -- Look: how the scene reads on screen.
  ('shader',        'Shader',            'A flat, graphic look drawn by shaders rather than a 3D space.',                         'trait-shader',     'Look',             10),
  ('depth',         'Depth',             'Has 3D shapes and layers, but no space around them to move through.',                   'trait-depth',      'Look',             20),
  ('world',         '3D World',          'A real 3D space with a floor, a horizon and things at different distances.',           'trait-world',      'Look',             30),
  -- Bring your own: what the user can add or change.
  ('custom-text',   'Custom Text',       'Type your own words into the scene.',                                                    'trait-text',       'Bring your own',   40),
  ('custom-model',  'Custom 3D Model',   'Import your own 3D model into the scene.',                                               'trait-model',      'Bring your own',   50),
  ('custom-image',  'Custom Image',      'Use your own pictures in the scene.',                                                    'trait-image',      'Bring your own',   60),
  ('custom-video',  'Custom Video',      'Use your own video clips in the scene.',                                                 'trait-video',      'Bring your own',   70),
  ('custom-logo',   'Custom Logo',       'Swap in your own logo or vector artwork.',                                               'trait-logo',       'Bring your own',   80),
  -- Music: what the scene listens for beyond the beat.
  ('lyrics',        'Lyric Reactive',    'Responds to the words of the song when lyrics are available.',                           'trait-lyrics',     'Music',            90),
  ('vocals',        'Vocal Reactive',    'Responds when a voice comes in.',                                                        'trait-vocals',     'Music',           100),
  ('sections',      'Section Aware',     'Changes as the song moves between sections such as verse and chorus.',                   'trait-sections',   'Music',           110),
  ('build-drop',    'Build & Drop',      'Builds with the song and hits on the drop.',                                             'trait-build-drop', 'Music',           120),
  -- Motion and performance.
  ('camera',        'Camera Motion',     'The camera moves through or around the scene.',                                          'trait-camera',     'Motion',          130),
  ('lighting',      'Dynamic Lighting',  'Lights and shadows move and change with the music.',                                     'trait-lighting',   'Motion',          140),
  ('heavy',         'High GPU Load',     'Needs a strong graphics card to run smoothly.',                                          'trait-heavy',      'Performance',     150)
ON CONFLICT (id) DO NOTHING;

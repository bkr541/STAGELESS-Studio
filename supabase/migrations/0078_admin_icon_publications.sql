-- Which icons an admin has reviewed and marked for production use (Admin → Design → Icons, the Published column).
--
-- The icons themselves ship with the app, so only the mark is stored: a row means the icon is published, and no row means it is not.
-- icon_id is the console's catalog id (for example 'interface/delete'). Only admins can read or change the marks.

CREATE TABLE IF NOT EXISTS public.admin_icon_publications (
  icon_id text PRIMARY KEY,
  published_at timestamptz NOT NULL DEFAULT now(),
  published_by uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT admin_icon_publications_id_check CHECK (length(btrim(icon_id)) BETWEEN 1 AND 160)
);

ALTER TABLE public.admin_icon_publications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.admin_icon_publications FROM anon;

DROP POLICY IF EXISTS "admin_icon_publications: admin select" ON public.admin_icon_publications;
CREATE POLICY "admin_icon_publications: admin select" ON public.admin_icon_publications
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "admin_icon_publications: admin insert" ON public.admin_icon_publications;
CREATE POLICY "admin_icon_publications: admin insert" ON public.admin_icon_publications
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_icon_publications: admin delete" ON public.admin_icon_publications;
CREATE POLICY "admin_icon_publications: admin delete" ON public.admin_icon_publications
  FOR DELETE TO authenticated USING (public.is_admin());

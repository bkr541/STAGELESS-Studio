-- Records which version of the beta Terms & Privacy a tester agreed to, and when (audit P1-14).
-- ADDITIVE ONLY. Sign-up sends `terms_version` in the auth metadata (src/components/auth/AuthPage.tsx, text in betaTerms.ts); the new-user
-- trigger copies it to the profile and stamps the time on the server, so the time cannot be set by the client. Accounts created before this
-- migration, and users invited from the Supabase dashboard, have NULL here: they have no recorded acceptance.
-- Users cannot change these columns: 0069 limits their UPDATE grant to display_name, artist_name and avatar_url.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS terms_version text,
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_terms_version_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_terms_version_check CHECK (terms_version IS NULL OR length(terms_version) <= 64);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  agreed_version text := left(nullif(btrim(new.raw_user_meta_data ->> 'terms_version'), ''), 64);
BEGIN
  INSERT INTO public.profiles (id, email, display_name, artist_name, terms_version, terms_accepted_at)
  VALUES (
    new.id,
    new.email,
    new.raw_user_meta_data ->> 'display_name',
    new.raw_user_meta_data ->> 'artist_name',
    agreed_version,
    CASE WHEN agreed_version IS NULL THEN NULL ELSE now() END
  )
  ON CONFLICT (id) DO UPDATE
  SET
    email             = excluded.email,
    display_name      = coalesce(excluded.display_name, public.profiles.display_name),
    artist_name       = coalesce(excluded.artist_name,  public.profiles.artist_name),
    terms_version     = coalesce(excluded.terms_version, public.profiles.terms_version),
    terms_accepted_at = coalesce(excluded.terms_accepted_at, public.profiles.terms_accepted_at),
    updated_at        = now();

  RETURN new;
END;
$$;

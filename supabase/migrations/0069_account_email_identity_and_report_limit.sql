-- Account and support audit remediation (ACC-01, SUPPORT-07).
-- ADDITIVE ONLY: no rows are removed. Profiles keep every value; the profile email copy is brought back in step with the login email.

-- ---------------------------------------------------------------------------------------------------------------------------------
-- ACC-01: the login email is the account's identity.
-- `auth.users.email` is what the account signs in with. `public.profiles.email` is a display copy: until now a signed-in user could
-- overwrite it (the "own update" policy has no column limit), and the Admin Console showed that copy first, so a tester could appear under
-- any address. From here the copy is written only by the database, from the login email, and admins see the login email itself.
-- ---------------------------------------------------------------------------------------------------------------------------------

-- Users edit only their own display fields. (The updated_at trigger still runs; triggers need no column privilege.)
REVOKE UPDATE ON public.profiles FROM authenticated, anon;
GRANT UPDATE (display_name, artist_name, avatar_url) ON public.profiles TO authenticated;

-- Keep the copy in step when the login email changes (a confirmed email change, or one made from the Supabase dashboard).
CREATE OR REPLACE FUNCTION public.sync_profile_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.profiles SET email = NEW.email WHERE id = NEW.id AND email IS DISTINCT FROM NEW.email;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_profile_email() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sync_profile_email ON auth.users;
CREATE TRIGGER sync_profile_email
  AFTER UPDATE OF email ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_email();

-- Bring existing copies back in step (any edited or stale copy is replaced by the login email).
UPDATE public.profiles AS p
   SET email = u.email
  FROM auth.users AS u
 WHERE u.id = p.id AND p.email IS DISTINCT FROM u.email;

-- Admins see the login email. Same signature and access as 0056; only the email column changes.
CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE (
  id uuid,
  email text,
  display_name text,
  artist_name text,
  avatar_url text,
  created_at timestamptz,
  updated_at timestamptz,
  last_sign_in_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'admin access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT u.id,
           coalesce(u.email, p.email)::text,
           p.display_name,
           p.artist_name,
           p.avatar_url,
           u.created_at,
           coalesce(p.updated_at, u.updated_at),
           u.last_sign_in_at
      FROM auth.users AS u
      LEFT JOIN public.profiles AS p ON p.id = u.id
     ORDER BY u.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;

-- ---------------------------------------------------------------------------------------------------------------------------------
-- SUPPORT-07: the daily report limit holds.
-- The limit counted reports by `created_at`, which the client could set: a backdated report was never counted. The database now stamps
-- every new report with the time it arrives, and reports from one account are counted one at a time, so simultaneous submissions cannot
-- all pass the count together.
-- ---------------------------------------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.limit_beta_issue_reports()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.created_at := now();
  -- Serialise this account's submissions for the rest of the transaction.
  PERFORM pg_advisory_xact_lock(hashtextextended('beta_issue_reports:' || NEW.user_id::text, 0));
  IF (SELECT count(*) FROM public.beta_issue_reports WHERE user_id = NEW.user_id AND created_at > now() - interval '1 day') >= 20 THEN
    RAISE EXCEPTION 'Daily issue report limit reached' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.limit_beta_issue_reports() FROM PUBLIC, anon, authenticated;
-- The trigger from 0066 already calls this function before every insert; it is not recreated.

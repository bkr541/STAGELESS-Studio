-- Rollback for 0069_account_email_identity_and_report_limit.sql. Removes no data: profile email copies stay as 0069 left them.

-- Users may again update every profile column (the original table-level grant).
GRANT UPDATE ON public.profiles TO authenticated;

DROP TRIGGER IF EXISTS sync_profile_email ON auth.users;
DROP FUNCTION IF EXISTS public.sync_profile_email();

-- The admin user list as 0056 defined it (profile email copy first).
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
           coalesce(p.email, u.email)::text,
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

-- The daily report limit as 0066 defined it.
CREATE OR REPLACE FUNCTION public.limit_beta_issue_reports()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT count(*) FROM public.beta_issue_reports WHERE user_id = NEW.user_id AND created_at > now() - interval '1 day') >= 20 THEN
    RAISE EXCEPTION 'Daily issue report limit reached' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.limit_beta_issue_reports() FROM PUBLIC, anon, authenticated;

-- Name the media behind an interrupted-upload cleanup card.
--
-- An upload_rollback cleanup job (0024) records only storage paths such as `<user>/uploads/<operation>/original.mp4`, so the Media
-- Manager's "Interrupted upload needs cleanup" card could not say which file it is about. The app now records the file's display name
-- (its title, or else its file name) right after begin_media_upload.
--
--   * media_cleanup_jobs.display_name: nullable. Jobs created before this migration, or by an older app, keep NULL and the card falls back
--     to the upload's start date and file type.
--   * set_media_upload_display_name(operation, name): sets it on the caller's own upload_rollback job. Writes still go through
--     SECURITY DEFINER functions only; the table stays read-only to clients.
--
-- list_pending_media_cleanup returns to_jsonb(row), so it includes the new column without being redefined. Re-runnable.

ALTER TABLE public.media_cleanup_jobs ADD COLUMN IF NOT EXISTS display_name text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'media_cleanup_jobs_display_name_check' AND conrelid = 'public.media_cleanup_jobs'::regclass
  ) THEN
    ALTER TABLE public.media_cleanup_jobs
      ADD CONSTRAINT media_cleanup_jobs_display_name_check CHECK (display_name IS NULL OR length(display_name) BETWEEN 1 AND 512);
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.set_media_upload_display_name(p_operation_id uuid, p_display_name text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_name text := left(nullif(btrim(p_display_name), ''), 512);
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('status', 'authorization_failure', 'message', 'Authentication is required to name an upload.');
  END IF;
  IF v_name IS NULL THEN
    RETURN jsonb_build_object('status', 'validation_failure', 'message', 'An upload name must not be empty.');
  END IF;

  UPDATE public.media_cleanup_jobs
  SET display_name = v_name
  WHERE user_id = v_user_id
    AND upload_operation_id = p_operation_id
    AND kind = 'upload_rollback';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_found', 'message', 'No upload cleanup record exists for this operation.');
  END IF;
  RETURN jsonb_build_object('status', 'success');
END;
$$;

REVOKE ALL ON FUNCTION public.set_media_upload_display_name(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_media_upload_display_name(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_media_upload_display_name(uuid, text) TO authenticated;

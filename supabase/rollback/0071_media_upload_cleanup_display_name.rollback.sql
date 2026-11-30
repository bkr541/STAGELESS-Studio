-- Rollback for 0071_media_upload_cleanup_display_name.sql. Drops the recorded upload names; cleanup jobs are otherwise unchanged.
-- An app that still calls set_media_upload_display_name keeps working: it ignores a failed naming call and falls back to the date.
DROP FUNCTION IF EXISTS public.set_media_upload_display_name(uuid, text);
ALTER TABLE public.media_cleanup_jobs DROP CONSTRAINT IF EXISTS media_cleanup_jobs_display_name_check;
ALTER TABLE public.media_cleanup_jobs DROP COLUMN IF EXISTS display_name;

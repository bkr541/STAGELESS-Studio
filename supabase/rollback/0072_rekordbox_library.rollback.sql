-- Rollback for 0072_rekordbox_library.sql. Drops the imported Rekordbox library (rows only; the USBs are untouched and a
-- re-import rebuilds it). Waveform objects in the rekordbox-analysis bucket must be emptied before the bucket row can go.
DROP POLICY IF EXISTS "rekordbox analysis: own select" ON storage.objects;
DROP POLICY IF EXISTS "rekordbox analysis: own insert" ON storage.objects;
DROP POLICY IF EXISTS "rekordbox analysis: own update" ON storage.objects;
DROP POLICY IF EXISTS "rekordbox analysis: own delete" ON storage.objects;
DELETE FROM storage.buckets WHERE id = 'rekordbox-analysis' AND NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'rekordbox-analysis');
DROP TABLE IF EXISTS public.rekordbox_imports;
DROP TABLE IF EXISTS public.rekordbox_playlist_tracks;
DROP TABLE IF EXISTS public.rekordbox_playlists;
DROP TABLE IF EXISTS public.rekordbox_track_sources;
DROP TABLE IF EXISTS public.rekordbox_tracks;
DROP TABLE IF EXISTS public.rekordbox_sources;

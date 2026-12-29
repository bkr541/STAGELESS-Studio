-- Deleting media removes it from the owner's Canvas Shows instead of being refused while a Show uses it.
CREATE OR REPLACE FUNCTION public.remove_deleted_media_from_shows()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  -- A Show names library media either by its row id or by the app's "db-" id.
  v_ids text[] := ARRAY[OLD.id::text, 'db-' || OLD.id::text];
BEGIN
  IF OLD.lifecycle_status = 'complete' AND NEW.lifecycle_status = 'deletion_pending' THEN
    UPDATE public.show_engine_configs AS config
    SET payload = jsonb_set(config.payload, '{mediaElements}', COALESCE((
      SELECT jsonb_agg(element.value ORDER BY element.ordinality)
      FROM jsonb_array_elements(config.payload->'mediaElements') WITH ORDINALITY AS element(value, ordinality)
      WHERE COALESCE(element.value->>'mediaId', '') <> ALL (v_ids)
    ), '[]'::jsonb))
    FROM public.shows AS owned_show
    WHERE owned_show.id = config.show_id
      AND owned_show.user_id = OLD.user_id
      AND config.engine_id = 'canvas'
      AND jsonb_typeof(config.payload->'mediaElements') = 'array'
      AND EXISTS (
        SELECT 1
        FROM jsonb_array_elements(config.payload->'mediaElements') AS used(value)
        WHERE used.value->>'mediaId' = ANY (v_ids)
      );

    DELETE FROM public.show_media_refs WHERE media_item_id = OLD.id;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.remove_deleted_media_from_shows() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_media_items_show_delete_guard ON public.media_items;
DROP FUNCTION IF EXISTS public.assert_media_item_not_used_by_show();

DROP TRIGGER IF EXISTS trg_media_items_remove_from_shows ON public.media_items;
CREATE TRIGGER trg_media_items_remove_from_shows
  BEFORE UPDATE OF lifecycle_status ON public.media_items
  FOR EACH ROW EXECUTE FUNCTION public.remove_deleted_media_from_shows();

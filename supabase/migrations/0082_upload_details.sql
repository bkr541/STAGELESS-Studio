-- The upload dialog asks every media type for a description, tags and collections. Audio tracks had nowhere to keep
-- them and fonts had nowhere for a description. Adds columns only; existing rows keep empty values.

alter table public.audio_tracks
  add column if not exists description text,
  add column if not exists tags text[] not null default array[]::text[],
  add column if not exists collection_ids uuid[] not null default array[]::uuid[];

alter table public.font_assets
  add column if not exists description text;

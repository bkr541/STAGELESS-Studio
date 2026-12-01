-- Rekordbox library: one merged library of each user's Rekordbox tracks, imported from Rekordbox-prepared USBs by the
-- desktop app (Settings → DJ Software). A track's identity_key is its Rekordbox master-library id when the USB has one
-- (m:<masterDbId>:<masterContentId>), so the same track exported to several USBs is one row. Each USB is a source with
-- its own playlists and device paths. Plain waveforms live in the private rekordbox-analysis bucket under <user id>/.

create table if not exists public.rekordbox_sources (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null references public.profiles(id) on delete cascade,
  source_key          text not null check (char_length(source_key) between 1 and 64),
  root_name           text not null check (char_length(root_name) between 1 and 255),
  device_name         text,
  parser_mode         text not null check (parser_mode in ('device-library', 'export-pdb', 'analysis-only')),
  db_version          text,
  db_created_date     text,
  master_db_id        bigint,
  export_modified_at  timestamptz,
  track_count         integer not null default 0 check (track_count >= 0),
  playlist_count      integer not null default 0 check (playlist_count >= 0),
  last_synced_at      timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (user_id, source_key)
);
select add_updated_at_trigger('rekordbox_sources');

create table if not exists public.rekordbox_tracks (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null references public.profiles(id) on delete cascade,
  identity_key        text not null check (char_length(identity_key) between 3 and 600),
  master_db_id        bigint,
  master_content_id   bigint,
  title               text not null,
  artist              text,
  remixer             text,
  original_artist     text,
  album               text,
  genre               text,
  label               text,
  musical_key         text,
  color               text,
  bpm                 numeric(7,2),
  duration_sec        numeric(10,3),
  rating              smallint,
  comment             text,
  release_year        integer,
  date_added          text,
  file_name           text,
  file_size           bigint,
  file_type           integer,
  bitrate             integer,
  bit_depth           integer,
  sample_rate         integer,
  isrc                text,
  cues                jsonb not null default '[]'::jsonb check (jsonb_typeof(cues) = 'array'),
  beat_grid           jsonb check (beat_grid is null or jsonb_typeof(beat_grid) = 'object'),
  phrases             jsonb not null default '[]'::jsonb check (jsonb_typeof(phrases) = 'array'),
  pssi_integrity      jsonb check (pssi_integrity is null or jsonb_typeof(pssi_integrity) = 'object'),
  waveform_preview    text,
  waveform_path       text,
  fingerprint         text not null,
  import_format       smallint not null default 1,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (user_id, identity_key)
);
select add_updated_at_trigger('rekordbox_tracks');

-- Where a track sits on each USB (a track exported to two USBs has two rows).
create table if not exists public.rekordbox_track_sources (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null references public.profiles(id) on delete cascade,
  source_id           uuid not null references public.rekordbox_sources(id) on delete cascade,
  track_id            uuid not null references public.rekordbox_tracks(id) on delete cascade,
  content_id          integer,
  device_path         text,
  analysis_path       text,
  created_at          timestamptz not null default now(),
  unique (source_id, track_id)
);

create table if not exists public.rekordbox_playlists (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null references public.profiles(id) on delete cascade,
  source_id           uuid not null references public.rekordbox_sources(id) on delete cascade,
  source_playlist_id  integer not null,
  parent_source_playlist_id integer,
  name                text not null,
  sort_order          integer not null default 0,
  attribute           integer not null default 0,
  is_folder           boolean not null default false,
  created_at          timestamptz not null default now(),
  unique (source_id, source_playlist_id)
);

create table if not exists public.rekordbox_playlist_tracks (
  playlist_id         uuid not null references public.rekordbox_playlists(id) on delete cascade,
  user_id             uuid not null references public.profiles(id) on delete cascade,
  track_id            uuid not null references public.rekordbox_tracks(id) on delete cascade,
  position            integer not null,
  primary key (playlist_id, position)
);

-- One row per import attempt, for the Settings summary and support.
create table if not exists public.rekordbox_imports (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null references public.profiles(id) on delete cascade,
  source_id           uuid references public.rekordbox_sources(id) on delete set null,
  status              text not null default 'running' check (status in ('running', 'succeeded', 'failed')),
  stage               text,
  counts              jsonb not null default '{}'::jsonb check (jsonb_typeof(counts) = 'object'),
  warnings            jsonb not null default '[]'::jsonb check (jsonb_typeof(warnings) = 'array'),
  error               text,
  started_at          timestamptz not null default now(),
  finished_at         timestamptz
);

create index if not exists idx_rekordbox_tracks_user_master on public.rekordbox_tracks(user_id, master_db_id, master_content_id) where master_content_id is not null;
create index if not exists idx_rekordbox_track_sources_track on public.rekordbox_track_sources(track_id);
create index if not exists idx_rekordbox_track_sources_user on public.rekordbox_track_sources(user_id);
create index if not exists idx_rekordbox_playlists_user on public.rekordbox_playlists(user_id);
create index if not exists idx_rekordbox_playlist_tracks_track on public.rekordbox_playlist_tracks(track_id);
create index if not exists idx_rekordbox_playlist_tracks_user on public.rekordbox_playlist_tracks(user_id);
create index if not exists idx_rekordbox_imports_user_started on public.rekordbox_imports(user_id, started_at desc);

alter table public.rekordbox_sources enable row level security;
alter table public.rekordbox_tracks enable row level security;
alter table public.rekordbox_track_sources enable row level security;
alter table public.rekordbox_playlists enable row level security;
alter table public.rekordbox_playlist_tracks enable row level security;
alter table public.rekordbox_imports enable row level security;

create policy "rekordbox sources: own all" on public.rekordbox_sources for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "rekordbox tracks: own all" on public.rekordbox_tracks for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "rekordbox track sources: own all" on public.rekordbox_track_sources for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.rekordbox_sources s where s.id = source_id and s.user_id = auth.uid())
    and exists (select 1 from public.rekordbox_tracks t where t.id = track_id and t.user_id = auth.uid())
  );
create policy "rekordbox playlists: own all" on public.rekordbox_playlists for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and exists (select 1 from public.rekordbox_sources s where s.id = source_id and s.user_id = auth.uid()));
create policy "rekordbox playlist tracks: own all" on public.rekordbox_playlist_tracks for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.rekordbox_playlists p where p.id = playlist_id and p.user_id = auth.uid())
    and exists (select 1 from public.rekordbox_tracks t where t.id = track_id and t.user_id = auth.uid())
  );
create policy "rekordbox imports: own all" on public.rekordbox_imports for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and (source_id is null or exists (select 1 from public.rekordbox_sources s where s.id = source_id and s.user_id = auth.uid())));

-- Private bucket for plain waveforms: <user id>/waveforms/<sha1(identity key)>.gz (gzip of Rekordbox PWV3 bytes).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rekordbox-analysis', 'rekordbox-analysis', false, 2097152, array['application/gzip'])
on conflict (id) do nothing;

drop policy if exists "rekordbox analysis: own select" on storage.objects;
create policy "rekordbox analysis: own select" on storage.objects for select to authenticated
  using (bucket_id = 'rekordbox-analysis' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "rekordbox analysis: own insert" on storage.objects;
create policy "rekordbox analysis: own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'rekordbox-analysis' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "rekordbox analysis: own update" on storage.objects;
create policy "rekordbox analysis: own update" on storage.objects for update to authenticated
  using (bucket_id = 'rekordbox-analysis' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'rekordbox-analysis' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "rekordbox analysis: own delete" on storage.objects;
create policy "rekordbox analysis: own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'rekordbox-analysis' and (storage.foldername(name))[1] = auth.uid()::text);

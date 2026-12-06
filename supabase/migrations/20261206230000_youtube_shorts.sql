-- YouTube Shorts : connexion de la chaîne (même principe que tiktok_connection) et suivi des envois par vidéo de la Fabrique.
create table if not exists public.youtube_connection (
  id integer primary key default 1,
  channel_id text, channel_title text, scope text,
  access_token text, refresh_token text, access_expires_at timestamptz,
  last_error text, updated_at timestamptz default now()
);
alter table public.youtube_connection enable row level security;
alter table public.video_proposals add column if not exists youtube_at timestamptz;
alter table public.video_proposals add column if not exists youtube_video_id text;
alter table public.video_proposals add column if not exists youtube_error text;
alter table public.video_proposals add column if not exists youtube_tries integer default 0;

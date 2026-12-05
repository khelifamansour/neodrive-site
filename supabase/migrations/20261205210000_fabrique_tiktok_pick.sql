-- Fabrique : famille d'accroche (anti-répétition) et sélection quotidienne « À publier sur TikTok » (3 à 4 vidéos par jour).
alter table if exists public.video_proposals add column if not exists hook_family text;
alter table if exists public.video_proposals add column if not exists tiktok_pick boolean not null default false;
alter table if exists public.video_proposals add column if not exists tiktok_rank integer;
create index if not exists video_proposals_tiktok_pick_idx on public.video_proposals (day desc) where tiktok_pick;

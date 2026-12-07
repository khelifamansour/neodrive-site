-- Studio : « Les vidéos du jour ». Chaque jour (heure de Paris), 5 vidéos voix off (son d'origine coupé) choisies une seule fois :
-- daily_date = jour où elle est montrée, daily_rank = 1 à 5 (les rangs 1 à 4 partent dans la boîte de réception TikTok).
-- daily_candidate = proposition écrite spécialement pour la liste du jour (texte débat + prix, appel à demander son prix).
alter table public.video_proposals add column if not exists daily_date date;
alter table public.video_proposals add column if not exists daily_rank integer;
alter table public.video_proposals add column if not exists daily_candidate boolean not null default false;
create unique index if not exists video_proposals_daily_slot on public.video_proposals (daily_date, daily_rank) where daily_date is not null;
create index if not exists video_proposals_daily_date on public.video_proposals (daily_date desc) where daily_date is not null;

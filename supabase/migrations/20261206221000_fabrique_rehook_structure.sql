-- Fabrique : relance à mi-vidéo (re-hook) et structure de script suivie.
alter table public.video_proposals add column if not exists rehook text;
alter table public.video_proposals add column if not exists structure text;

-- Dernière erreur de connexion TikTok (renouvellement du jeton), en texte lisible.
alter table public.tiktok_connection add column if not exists last_error text;

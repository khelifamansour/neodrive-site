-- Fabrique : file de réécriture, thématiques, version de rendu (2 = son d'origine coupé sous la voix off),
-- clé anti-doublon extrait + accroche, envoi automatique dans la boîte de réception TikTok.
alter table video_proposals
  add column if not exists regen_reason text,
  add column if not exists thematique text,
  add column if not exists render_v int,
  add column if not exists combo_key text,
  add column if not exists tiktok_inbox_at timestamptz,
  add column if not exists tiktok_inbox_error text,
  add column if not exists tiktok_inbox_tries int default 0;

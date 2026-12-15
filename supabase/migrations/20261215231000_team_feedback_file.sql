-- « 💬 Mes remarques sur le CRM » : un fichier joint possible (PDF, Word .docx, image jpg/png, txt ; 4 Mo max), gardé en base (lisible en SQL).
alter table public.team_feedback add column if not exists file_name text;
alter table public.team_feedback add column if not exists file_type text;
alter table public.team_feedback add column if not exists file_b64 text;
alter table public.team_feedback add column if not exists file_size int;

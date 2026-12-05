-- Verrous (tâche planifiée toutes les 5 min) et rapport complet unique au fondateur.
alter table public.recruit_import_jobs add column if not exists locked_until timestamptz;
alter table public.recruit_auto_settings add column if not exists run_lock_until timestamptz;
alter table public.recruit_auto_settings add column if not exists report_pending boolean not null default false;

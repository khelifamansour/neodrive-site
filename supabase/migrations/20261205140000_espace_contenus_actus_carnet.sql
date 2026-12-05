-- Espaces client / pro : contenus gérés par le fondateur (/espaces-admin), actualités et rappels, carnet d'entretien par VIN.
-- Rien n'est envoyé automatiquement (ni SMS ni e-mail) : tout s'affiche dans les applications.

-- Contenus : guide (sections), vidéos (lien ou vidéo de la bibliothèque), FAQ, documents (PDF), documents pro (kit marketing).
-- Corps du guide : 1re ligne = introduction, lignes « - … » = étapes, ligne « 💡 … » = conseil.
create table if not exists public.espace_contents (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('guide', 'video', 'faq', 'doc', 'pro_doc')),
  audience text not null default 'both' check (audience in ('client', 'pro', 'both')),
  icon text,
  title text not null,
  body text,
  url text,
  video_id text,             -- identifiant video_library (servie par lien signé, jamais publique)
  sort integer not null default 100,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists espace_contents_kind_idx on public.espace_contents (kind, sort);

-- Actualités / mises à jour / rappels techniques.
create table if not exists public.espace_news (
  id bigint generated always as identity primary key,
  type text not null default 'info' check (type in ('info', 'nouveaute', 'piece', 'promo', 'rappel')),
  title text not null,
  body text,
  url text,
  audience text not null default 'all' check (audience in ('all', 'client', 'pro', 'account', 'vin')),
  account_id bigint references public.espace_accounts(id) on delete cascade,
  vin_prefix text,           -- audience vin : VIN commençant par… (plage de numéros)
  model text,                -- audience vin : modèle contenant… (ex. Confort)
  requires_ack boolean not null default false,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists espace_news_created_idx on public.espace_news (created_at desc);

create table if not exists public.espace_news_reads (
  news_id bigint not null references public.espace_news(id) on delete cascade,
  account_id bigint not null references public.espace_accounts(id) on delete cascade,
  read_at timestamptz not null default now(),
  ack_status text check (ack_status in ('rdv', 'fait')),
  ack_at timestamptz,
  primary key (news_id, account_id)
);

-- Carnet d'entretien : événements par VIN (livraison, SAV, pièces, rappels, entretien).
create table if not exists public.espace_vehicle_events (
  id bigint generated always as identity primary key,
  vin text not null,
  reservation_id bigint references public.reservations(id) on delete set null,
  type text not null default 'autre' check (type in ('livraison', 'sav', 'pieces', 'rappel', 'entretien', 'autre')),
  title text not null,
  note text,
  event_date date not null default current_date,
  created_by text not null default 'fondateur',
  ref text,                  -- clé anti-doublon (ex. sav:SAV-2026-…, rappel:12)
  created_at timestamptz not null default now(),
  unique (vin, ref)
);
create index if not exists espace_vehicle_events_vin_idx on public.espace_vehicle_events (vin, event_date desc);

alter table public.espace_contents enable row level security;
alter table public.espace_news enable row level security;
alter table public.espace_news_reads enable row level security;
alter table public.espace_vehicle_events enable row level security;

-- Contenu de départ (repris de lib/espace-guide.ts), seulement si la table est vide.
insert into public.espace_contents (kind, audience, icon, title, body, url, sort) select * from (values
('guide','client','🚗','Premiers pas','Les gestes de base pour prendre en main votre NeoDrive en toute sécurité.
- Réglez le siège et les rétroviseurs avant de démarrer.
- Mettez la clé sur ON et attendez que l''écran s''allume complètement.
- Appuyez sur la pédale de frein, puis sélectionnez D (marche avant) ou R (marche arrière).
- Desserrez le frein à main et accélérez doucement.
- À l''arrêt : sélectionnez N, serrez le frein à main, puis mettez la clé sur OFF.
💡 Les premiers kilomètres, roulez sur un parking ou une rue calme pour vous habituer au freinage et à la direction.',null,10),
('guide','client','🔌','Recharger la batterie','Votre NeoDrive se recharge sur une prise domestique 220 V classique.
- Branchez d''abord le câble sur une prise 220 V reliée à la terre, puis sur la voiture.
- Évitez les rallonges trop longues ou enroulées ; si besoin, utilisez une rallonge adaptée (section 2,5 mm²).
- Une charge complète prend plusieurs heures : idéalement la nuit.
- Rechargez régulièrement, sans attendre que la batterie soit complètement vide.
- Débranchez d''abord côté voiture, puis côté prise.
💡 En hiver, l''autonomie baisse : rechargez plus souvent et garez la voiture à l''abri si possible.',null,20),
('guide','client','🪞','Montage des rétroviseurs','Pour le transport, les rétroviseurs peuvent être livrés démontés. Le montage prend quelques minutes.
- Repérez le rétroviseur gauche et le rétroviseur droit (forme du support).
- Présentez le rétroviseur sur son support, côté portière.
- Vissez les vis fournies sans forcer, puis serrez fermement.
- Réglez l''angle en position assise, avant de rouler.
💡 Une vidéo de montage sera ajoutée ici. En cas de doute, appelez-nous : nous vous guidons au téléphone.',null,30),
('guide','client','🧰','Entretien courant','Quelques vérifications simples gardent votre voiture en bon état.
- Vérifiez la pression des pneus une fois par mois (valeur indiquée dans le manuel).
- Contrôlez le bon fonctionnement des feux, clignotants et essuie-glace.
- Nettoyez la carrosserie à l''eau et au savon doux ; pas de nettoyeur haute pression près des parties électriques.
- Faites contrôler les freins si vous entendez un bruit ou sentez une différence au freinage.
💡 Pour toute pièce d''usure, consultez le catalogue des pièces détachées dans votre espace.',null,40),
('guide','client','⚠️','Sécurité','Les bons réflexes en cas de problème.
- En cas de fumée, d''odeur de brûlé ou de chaleur anormale : arrêtez la voiture, coupez le contact et éloignez-vous.
- Ne démontez jamais la batterie ni les câbles électriques.
- En cas de voyant ou de code d''erreur à l''écran, notez-le et faites une demande SAV avec une photo.',null,50),
('video','both','🎬','Prise en main en 3 minutes',null,null,10),
('video','both','🎬','Recharger sa NeoDrive',null,null,20),
('video','both','🎬','Monter les rétroviseurs',null,null,30),
('video','both','🎬','Toutes nos vidéos de livraison et d''essai',null,'/videos',40),
('doc','both','📚','Manuel d''utilisation (PDF)',null,'/manuel-utilisateur-neodrive.pdf',10),
('doc','both','📚','Guide de la batterie (PDF)',null,'/guide-batterie-neodrive.pdf',20),
('doc','both','📚','Diagnostic rapide (PDF)',null,'/Guide-SAV-et-diagnostic-rapide.pdf',30),
('pro_doc','pro','📘','Catalogue NeoDrive 2026 (PDF)','À remettre à vos clients','/catalogue-neodrive-2026.pdf',10),
('pro_doc','pro','🗂️','Catalogue pro en ligne','Versions, équipements, photos','/catalogue-pro',20),
('pro_doc','pro','📸','Photos de livraisons (ZIP)','Pour vos annonces et réseaux sociaux','/photos_livraisons_neodrive.zip',30),
('pro_doc','pro','🎬','Vidéos réelles','Essais, livraisons, intérieur','/videos',40),
('pro_doc','pro','📖','Manuel d''utilisation (PDF)','À remettre à chaque client','/manuel-utilisateur-neodrive.pdf',50),
('pro_doc','pro','🛠️','Guide SAV et diagnostic (PDF)','Pour votre atelier','/Guide-SAV-et-diagnostic-rapide.pdf',60)
) v(kind, audience, icon, title, body, url, sort) where not exists (select 1 from public.espace_contents);

-- Espace RH (/rh) : informations administratives, pièces et contrat des membres de l'équipe.
-- Tables additives. Fichiers dans le bucket privé « team-docs » (dossier rh/<member_id>/…), URL signées uniquement.
-- Le contrat est accepté par le membre lui-même (nom saisi, date, IP) ; une ligne acceptée ne peut plus être modifiée.

create table if not exists team_rh_profiles (
  member_id bigint primary key references team_members(id) on delete cascade,
  nom text, prenom text, date_naissance date, lieu_naissance text, adresse text,
  telephone text, email text, nif text,
  paiement_mode text, paiement_identifiant text,
  docs_notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table team_rh_profiles enable row level security;

create table if not exists team_rh_documents (
  id bigserial primary key,
  member_id bigint not null references team_members(id) on delete cascade,
  kind text not null check (kind in ('identite_recto','identite_verso','domicile','auto_entrepreneur','paiement','autre')),
  path text not null unique,
  filename text, mime text, size_bytes integer,
  uploaded_at timestamptz not null default now()
);
create index if not exists team_rh_documents_member on team_rh_documents (member_id, kind, uploaded_at desc);
alter table team_rh_documents enable row level security;

-- statut : brouillon (visible du fondateur seul) | publie (visible du membre, à accepter) | accepte | archive.
create table if not exists team_contracts (
  id bigserial primary key,
  member_id bigint not null references team_members(id) on delete cascade,
  version integer not null default 1,
  title text not null default 'Contrat de prestation de services',
  body text not null,
  note text,
  status text not null default 'brouillon' check (status in ('brouillon','publie','accepte','archive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  accepted_at timestamptz, accepted_name text, accepted_ip text, accepted_ua text,
  accepted_text text, accepted_sha256 text
);
create index if not exists team_contracts_member on team_contracts (member_id, id desc);
alter table team_contracts enable row level security;

create or replace function team_contracts_freeze() returns trigger language plpgsql as $$
begin
  if old.status = 'accepte' then raise exception 'Contrat accepté : il ne peut plus être modifié ni supprimé.'; end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists team_contracts_freeze on team_contracts;
create trigger team_contracts_freeze before update or delete on team_contracts for each row execute function team_contracts_freeze();

-- Membre 5 : ajoute la section « rh » (garde les autres).
update team_members set sections = array_append(sections, 'rh') where id = 5 and not ('rh' = any(sections));

-- Projet de contrat pour le membre 5 (brouillon, non publié) : à relire par le fondateur dans /rh.
insert into team_contracts (member_id, version, body, note, status)
select 5, 1, $c$PROJET À RELIRE PAR LE FONDATEUR (supprimez cette ligne pour pouvoir publier)

CONTRAT DE PRESTATION DE SERVICES

ENTRE LES SOUSSIGNÉS

MK HOLDING, société par actions simplifiée (SAS), dont le siège est situé 31 rue Jean Nougaro, 31600 Muret, France, immatriculée sous le numéro SIREN 908 645 393, exploitant la marque NeoDrive, représentée par M. Mansour Khelifa,
ci-après « NeoDrive » ou « le Client »,

ET

Mme {{NOM_COMPLET}}, née le {{DATE_NAISSANCE}} à {{LIEU_NAISSANCE}}, demeurant {{ADRESSE}}, exerçant sous le statut d'auto-entrepreneur, NIF / carte d'auto-entrepreneur n° {{NIF}}, téléphone {{TELEPHONE}}, e-mail {{EMAIL}},
ci-après « la Prestataire ».

Ensemble « les Parties ».

ARTICLE 1 – OBJET

NeoDrive confie à la Prestataire, qui l'accepte, une mission de prospection téléphonique et de vente (closing) de voitures sans permis de la marque NeoDrive auprès de particuliers résidant en France.

Au démarrage, la mission comprend aussi un rôle polyvalent : suivi des livraisons auprès des clients et quelques tâches administratives simples liées aux ventes (relances, mise à jour des dossiers, informations aux clients).

ARTICLE 2 – INDÉPENDANCE ET TÉLÉTRAVAIL

La Prestataire exerce sa mission en toute indépendance, à distance (télétravail), depuis le lieu de son choix.

Il n'existe aucun lien de subordination entre les Parties : la Prestataire organise librement son temps et ses méthodes de travail. NeoDrive lui indique les objectifs de la mission, les informations sur les produits et les règles commerciales à respecter (article 10), sans lui imposer d'horaires.

Le présent contrat n'est pas un contrat de travail.

ARTICLE 3 – RÉMUNÉRATION

3.1 Rémunération forfaitaire : la Prestataire perçoit une rémunération forfaitaire de 365 € (trois cent soixante-cinq euros) par mois.

3.2 Commission : la Prestataire perçoit une commission de 20 € (vingt euros) pour chaque vente conclue par elle et payée par le client. Une vente est « conclue par la Prestataire » lorsque c'est elle qui a suivi et convaincu le client (prospection, appels, closing). Les ventes passées directement sur le site internet sans son intervention ne donnent pas lieu à commission. Les commissions ne sont pas plafonnées. Une commission est due pour le mois au cours duquel le client a payé.

3.3 Participation aux cotisations : NeoDrive verse à la Prestataire une participation forfaitaire de 15 € (quinze euros) par mois pour ses cotisations sociales.

3.4 Espace de coworking : NeoDrive prend en charge l'abonnement de la Prestataire à un espace de coworking en open space, à hauteur de 19 500 DA (dix-neuf mille cinq cents dinars algériens) par mois maximum, sur présentation du reçu mensuel.

ARTICLE 4 – FACTURATION ET PAIEMENT

Chaque mois, la Prestataire établit une facture (ou un relevé) récapitulant la rémunération forfaitaire, les commissions du mois, la participation aux cotisations et la prise en charge du coworking, accompagnée du reçu de coworking.

NeoDrive paie les sommes dues chaque mois, en euros, par le moyen de paiement convenu ({{MOYEN_PAIEMENT}}), à réception de la facture ou du relevé.

ARTICLE 5 – OBLIGATIONS SOCIALES ET FISCALES

La Prestataire reste seule responsable de ses déclarations fiscales et sociales et du paiement de ses impôts et cotisations, conformément à la réglementation qui s'applique à son statut d'auto-entrepreneur. Elle s'engage à garder son statut à jour pendant toute la durée du contrat.

ARTICLE 6 – DURÉE, PÉRIODE D'ESSAI ET RÉSILIATION

Le contrat commence le jour de son acceptation par la Prestataire. Il comprend une période d'essai d'un mois, pendant laquelle chaque Partie peut y mettre fin à tout moment, sans préavis.

À l'issue de la période d'essai, le contrat se poursuit pour une durée indéterminée. Chaque Partie peut alors y mettre fin à tout moment par écrit (e-mail ou message), en respectant un préavis de 15 jours.

En cas de faute grave (par exemple : manquement à la confidentialité, fausse promesse à un client, signature à la place d'un client), le contrat peut être résilié immédiatement, sans préavis.

Les sommes dues jusqu'à la date de fin du contrat restent payées.

ARTICLE 7 – CONFIDENTIALITÉ ET PROTECTION DES DONNÉES CLIENTS

La Prestataire garde strictement confidentielles toutes les informations auxquelles elle a accès dans le cadre de sa mission : informations sur NeoDrive, ses prix, ses fournisseurs, ses méthodes et, surtout, les données de ses clients et prospects.

Conformément au Règlement général sur la protection des données (RGPD), la Prestataire s'engage à :
- ne jamais copier, exporter, photographier ou enregistrer les données des clients en dehors des outils fournis par NeoDrive ;
- n'utiliser ces données que pour les besoins de la mission ;
- ne jamais partager ces données avec qui que ce soit ;
- signaler sans attendre à NeoDrive toute perte ou fuite de données.

Cette obligation de confidentialité continue de s'appliquer après la fin du contrat.

ARTICLE 8 – MATÉRIEL

En tant que prestataire indépendante, la Prestataire utilise son propre matériel, à ses frais : ordinateur, connexion internet et téléphone (un casque-micro est recommandé pour les appels). NeoDrive fournit uniquement l'accès à ses outils (CRM, NeoDrive Academy, etc.).

ARTICLE 9 – OUTILS ET ACCÈS

Les outils, accès, comptes, codes, fichiers et documents mis à disposition par NeoDrive restent sa propriété. Ils sont personnels et ne doivent pas être partagés. À la fin du contrat, la Prestataire cesse de les utiliser et restitue ou supprime tout ce qui lui a été confié. NeoDrive peut couper les accès à tout moment.

ARTICLE 10 – RESPECT DU DISCOURS COMMERCIAL NEODRIVE

La Prestataire respecte le discours commercial et les informations fournis par NeoDrive. Elle s'engage notamment à :
- ne jamais faire de fausse promesse à un client (prix, délais, équipements, financement, garanties) ;
- donner uniquement des informations exactes et, en cas de doute, vérifier auprès de NeoDrive ;
- ne jamais signer, valider ou accepter un document, une commande ou un paiement à la place d'un client.

ARTICLE 11 – FORMATION

La Prestataire suit la formation NeoDrive Academy mise à sa disposition en ligne, afin de bien connaître les produits, le discours commercial et les règles de vente.

ARTICLE 12 – LOI APPLICABLE ET LITIGES

Le présent contrat est soumis au droit français.

En cas de désaccord, les Parties s'engagent d'abord à chercher ensemble une solution amiable. À défaut d'accord, le litige sera porté devant les tribunaux compétents.

ARTICLE 13 – ACCEPTATION ÉLECTRONIQUE

La Prestataire accepte le présent contrat en ligne, depuis son Espace RH NeoDrive, en saisissant son nom complet et en cliquant sur « J'ai lu et j'accepte ». La date, l'heure et l'adresse IP de l'acceptation sont enregistrées. NeoDrive est engagée par la publication du contrat dans l'Espace RH.$c$, $c$Projet rédigé automatiquement, à relire avant publication. Points à vérifier :
- Article 3.4 : le coworking est en dinars (19 500 DA) mais le paiement est en euros (article 4) : préciser le taux de conversion (taux du jour du paiement ?) si besoin.
- Article 3.2 : la commission est due « le mois où le client a payé » : acompte ou paiement complet ? À préciser si besoin.
- Article 6 : date de début = date d'acceptation. Mettre une date fixe si vous préférez.
- Article 12 : tribunal compétent non désigné (ex. Toulouse) : à ajouter si vous le souhaitez.
- NIF / carte d'auto-entrepreneur : facultatif au départ. S'il n'est pas renseigné, le contrat affiche « en cours d'obtention ». Si elle l'obtient après l'acceptation, publiez une nouvelle version si vous voulez qu'il figure au contrat.
- Les champs entre accolades sont remplis automatiquement avec le profil RH de la prestataire.
Pour publier : supprimez la première ligne « PROJET À RELIRE… », puis « Publier ».$c$, 'brouillon'
where not exists (select 1 from team_contracts where member_id = 5);

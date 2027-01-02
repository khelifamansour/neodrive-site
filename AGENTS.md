<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Annonces Leboncoin
Toujours utiliser le modèle `docs/marketing/MODELE-ANNONCE-LEBONCOIN.txt` mot pour mot : ne remplacer que la ville, les communes voisines et le département. Ne jamais réécrire le texte sans demande explicite du fondateur. Vérifier la table `leboncoin_villes` avant de proposer une ville.
# Réponses aux clients Leboncoin
Quand le fondateur demande « le message pour répondre aux clients Leboncoin », redonner mot pour mot `docs/marketing/MODELE-REPONSE-LEBONCOIN.txt` (numéro en premier, « Appelez-nous », pas de « écrivez-nous »).
# Rangement automatique des informations (règle du fondateur, 13/12)
Tout document ou information donné par le fondateur (facture, devis, photo, capture, message, tarif, contact) est lu, extrait et rangé dans la base SANS attendre qu'il le demande :
- Prestataire / contact → `logistics_partners` (status, contact_name, role, email, phone).
- Prix / devis / offre → `logistics_tariffs` (partner_id, service, unité, prix, HT, conditions, source, date).
- Facture → `receipts` (ou adresse compta@factures.easydrive-auto.fr), rattachée à `partner_id`, `shipment_id`, `cost_kind` ; vue des coûts par dossier : `v_logistics_costs`.
- Conteneur / commande / documents usine → `shipments`, `shipment_docs`, `shipment_followups`.
- Décision, fait logistique ou stratégie → `logistics_journal` / `strategie_journal` (jamais « fait » s'il ne l'a pas dit clairement).
Ensuite, dire en une ligne ce qui a été rangé et signaler l'écart avec les tarifs connus (facture plus chère que le tarif enregistré).
# Fiche partenaire (règle du fondateur, 13/12)
Chaque contact (nom, rôle, e-mail, téléphone, périmètre, absences) va dans `partner_contacts`, jamais seulement dans `logistics_partners.note`. Toute livraison confiée à un partenaire : `reservations.livraison_partner_id` (+ `livraison_cout_ht`). Chaque échange ou mail envoyé : `logistics_journal` avec `partner_id`. Avoirs / crédits chez un partenaire : `logistics_partners.avoir_note`. Vue tout-en-un : `v_partner_fiche` (contacts, tarifs, livraisons, factures, historique).
# Compter les réservations (règle du fondateur, 17/12)
Dans toute statistique, une « réservation » = une vraie commande d'achat encore en vie (statut autre que « Annulée »). Ne jamais compter les annulées, les demandes de crédit, les tests ni les clients jugés non fiables. Donner le nombre réel d'abord, avec les noms si la période est courte.
# Clients qui ont réservé : l'équipe ne les appelle pas (règle du fondateur, 31/12)
Dès qu'une personne a une réservation en vie (statut autre que « Annulée »), l'espace équipe ne reçoit plus son numéro et n'affiche aucun bouton appeler, SMS ou WhatsApp : mention « ⛔ NE PAS APPELER : la direction s'occupe du client, vous organisez la logistique » (`lib/team-reserved.ts`, appliqué dans `app/api/equipe/*` et `app/api/credit`). Ne jamais demander à l'équipe de rappeler quelqu'un qui a réservé (pas d'« appel de confirmation »). Le numéro reste visible au fondateur, qui le transmet au transporteur retenu.
# Code REVOLUT (règle du fondateur, 31/12)
Dès qu'il parle du dossier Revolut, ranger les factures et documents envoyés ou fournis dans le dossier de conformité n° 1 (`compliance_requests` id 1, `compliance_docs.request_id` 1), noter ce qui est envoyé et ce qui manque. Rien d'inventé : chiffres vérifiés sur les pièces.
# Carte grise dès le paiement (règle du fondateur, 02/01/2027)
Dès qu'une vente est payée (case « payé » ou le fondateur le dit) : le dossier complet part chez NK Services et le suivi est confié à Djina, qui appelle NK (`lib/carte-grise-auto.ts`, passé toutes les heures). Quand le fondateur le dit à l'oral, renseigner `reservations.paiement_confirme_at`.
# Vidéos : vérifier avant de publier (règle du fondateur, 02/01/2027)
Une vidéo de son téléphone n'est publiée que si elle porte l'étiquette `ok-publication` dans `video_library.tags`. Ne la poser qu'après lecture de la transcription et de la description : faite pour le public, aucun message personnel adressé à quelqu'un, aucune vidéo d'un client, prix à jour (5 990 €), pas de mot interdit. Dans le doute, demander.

/**
 * Modèle de « Contrat de prestation de services » (closer indépendante en télétravail, pour la marque NeoDrive).
 * Les champs {{...}} sont remplis à l'affichage depuis le profil RH de la prestataire (lib/rh.ts, fillContract).
 * Les mentions entre crochets [ … ] (société contractante, loi, juridiction) sont à remplir par le fondateur :
 * la publication est refusée tant qu'il en reste une (app/api/rh, admin_contract_save), de même que la première ligne (DRAFT_MARKER).
 */
export const CONTRACT_TEMPLATE = `PROJET À RELIRE PAR LE FONDATEUR (supprimez cette ligne pour pouvoir publier)

CONTRAT DE PRESTATION DE SERVICES

ENTRE LES SOUSSIGNÉS

[DÉNOMINATION SOCIÉTÉ BULGARE], [FORME], dont le siège est situé [ADRESSE DU SIÈGE], Bulgarie, immatriculée sous le numéro EIK [EIK], numéro de TVA [N° TVA], représentée par [REPRÉSENTANT], agissant pour la marque NeoDrive,
ci-après « la Société »,

ET

Mme {{NOM_COMPLET}}, née le {{DATE_NAISSANCE}} à {{LIEU_NAISSANCE}}, demeurant {{ADRESSE}}, exerçant sous le statut d'auto-entrepreneur, NIF / carte d'auto-entrepreneur n° {{NIF}}, téléphone {{TELEPHONE}}, e-mail {{EMAIL}},
ci-après « la Prestataire ».

Ensemble « les Parties ».

ARTICLE 1 – OBJET ET MISSIONS

1.1 La Société confie à la Prestataire, qui l'accepte, une mission commerciale pour la marque NeoDrive (voitures sans permis électriques vendues en France). La Prestataire agit au nom de la marque NeoDrive auprès des clients et prospects.

1.2 La mission comprend :
- le rappel et le suivi des contacts particuliers (Leboncoin, site internet, réseaux sociaux), y compris les contacts plus anciens, jusqu'à la vente (closing) ;
- la prise des appels entrants en direct ;
- la prospection de revendeurs professionnels (garages, concessions, magasins de motos et de scooters), par téléphone et par e-mail ;
- ponctuellement, un appui à l'organisation : suivi des conteneurs, du stock et des livraisons.

1.3 La Société peut préciser ou faire évoluer les priorités de la mission par écrit (e-mail, message ou outils NeoDrive), dans le cadre de cet objet.

ARTICLE 2 – INDÉPENDANCE

La Prestataire exerce sa mission en toute indépendance, à distance (télétravail), depuis le lieu de son choix. Elle organise librement son temps, ses méthodes et ses moyens de travail.

Il n'existe aucun lien de subordination entre les Parties. La Société lui communique les objectifs de la mission, les informations sur les produits et les règles commerciales à respecter (article 10), sans lui imposer d'horaires.

Le présent contrat n'est pas un contrat de travail.

ARTICLE 3 – DISPONIBILITÉ ET NIVEAU DE SERVICE

3.1 La Prestataire organise elle-même son temps de travail.

3.2 Les appels avec les clients se passent en direct, avec des particuliers et des professionnels en France. Les Parties conviennent donc ensemble de plages indicatives de disponibilité pour les appels en direct, par exemple du lundi au vendredi, de 9 h à 18 h (heure de Paris). Ces plages sont fixées d'un commun accord et peuvent être modifiées par simple message.

3.3 Pendant ces plages, la Prestataire s'engage à répondre aux appels entrants ou à rappeler rapidement les personnes qui ont laissé un message.

3.4 La Prestataire prévient la Société à l'avance de ses absences (congés, indisponibilités), pour que les appels puissent être pris en charge.

3.5 Les objectifs sont exprimés en résultats et en indicateurs d'activité (contacts traités, rappels, rendez-vous, ventes), et non en heures de travail.

3.6 La Prestataire fait chaque semaine un court compte rendu de son activité dans le CRM NeoDrive.

ARTICLE 4 – OUTILS ET ACCÈS

La Société met à la disposition de la Prestataire ses outils : CRM, NeoDrive Academy, espace de prospection, Espace RH et, le cas échéant, une ligne téléphonique.

Les codes et accès sont personnels et ne doivent jamais être transmis à une autre personne. Les outils, comptes, fichiers et documents restent la propriété de la Société. La Société peut suspendre ou couper un accès à tout moment.

ARTICLE 5 – MATÉRIEL

En tant que prestataire indépendante, la Prestataire utilise son propre matériel, à ses frais : ordinateur, connexion internet et téléphone. Un casque-micro est conseillé pour les appels.

ARTICLE 6 – FORMATION

La Prestataire suit la formation NeoDrive Academy, mise à sa disposition en ligne, pour bien connaître les produits, le discours commercial et les règles de vente.

ARTICLE 7 – RÉMUNÉRATION

7.1 Rémunération forfaitaire : 365 € (trois cent soixante-cinq euros) par mois.

7.2 Commission : 20 € (vingt euros) par vente conclue par la Prestataire et intégralement payée par le client.
- Une vente est « conclue par la Prestataire » lorsque c'est elle qui a suivi et convaincu le client (appels, relances, closing).
- Les ventes faites sans son intervention (par exemple une commande passée directement sur le site) ne donnent pas lieu à commission.
- La commission est due pour le mois au cours duquel le client a payé l'intégralité du prix.
- Si la vente est annulée ou remboursée, la commission n'est pas due. Si elle a déjà été versée, elle est déduite du paiement du mois suivant.
- Les commissions ne sont pas plafonnées.
- Chaque mois, la Société communique à la Prestataire le relevé des ventes retenues pour le calcul des commissions.

7.3 Participation aux cotisations : la Société verse une participation forfaitaire de 15 € (quinze euros) par mois pour les cotisations sociales de la Prestataire.

7.4 Espace de coworking : la Société prend en charge l'abonnement de la Prestataire à un espace de coworking en open space, dans la limite de 19 500 DA (dix-neuf mille cinq cents dinars algériens) par mois, sur présentation du reçu mensuel. Ce montant est converti en euros au taux convenu entre les Parties ; à défaut d'accord, il est payé sous la forme d'un forfait de 71 € (soixante et onze euros) par mois.

ARTICLE 8 – FACTURATION ET PAIEMENT

Avant le 5 de chaque mois, la Prestataire envoie une facture (ou un relevé) pour le mois précédent : rémunération forfaitaire, commissions, participation aux cotisations et coworking, avec le reçu de coworking.

La Société paie les sommes dues en euros, avant le 10 du mois, par le moyen de paiement convenu ({{MOYEN_PAIEMENT}}).

ARTICLE 9 – OBLIGATIONS FISCALES ET SOCIALES

La Prestataire est seule responsable de ses déclarations fiscales et sociales et du paiement de ses impôts et cotisations, selon les règles de son statut d'auto-entrepreneur. Elle s'engage à garder ce statut à jour pendant toute la durée du contrat.

ARTICLE 10 – ÉTHIQUE COMMERCIALE

La Prestataire respecte le discours commercial et les informations fournis par NeoDrive. Elle s'engage à :
- donner uniquement des informations exactes et, en cas de doute, vérifier auprès de la Société ;
- ne jamais faire de fausse promesse (prix, délais, équipements, financement, garanties) ;
- ne jamais mettre de pression sur un client ou un prospect ;
- ne jamais signer, valider ou accepter un document, une commande ou un paiement à la place d'un client ;
- rester courtoise et professionnelle en toutes circonstances.

ARTICLE 11 – CONFIDENTIALITÉ

La Prestataire garde strictement confidentielles toutes les informations auxquelles elle a accès pour la mission : prix, conditions, fournisseurs, méthodes, chiffres, données des clients, des prospects et des revendeurs.

La rémunération de la Prestataire et les conditions financières du présent contrat sont également confidentielles. La Prestataire ne les communique à personne, et notamment pas aux autres personnes qui travaillent avec ou pour NeoDrive, sauf obligation légale ou pour ses propres démarches administratives et fiscales.

Cette obligation s'applique pendant toute la durée du contrat et pendant 2 ans après sa fin.

ARTICLE 12 – PROTECTION DES DONNÉES (RGPD)

Conformément au Règlement général sur la protection des données (RGPD), la Prestataire s'engage à :
- utiliser les données des clients et prospects uniquement pour la mission ;
- ne jamais copier, exporter, photographier ou enregistrer ces données en dehors des outils fournis par la Société ;
- ne jamais partager ces données avec qui que ce soit ;
- prévenir la Société sans attendre en cas de perte ou de fuite de données ;
- supprimer, à la fin du contrat, toute donnée qu'elle détiendrait encore.

ARTICLE 13 – NON-SOLLICITATION

Pendant 12 mois après la fin du contrat, la Prestataire s'interdit de démarcher, pour son compte ou pour un tiers, les clients et revendeurs NeoDrive qu'elle a connus pendant la mission, dans le but de leur vendre des voitures sans permis.

ARTICLE 14 – NON-CONCURRENCE ET NON-EXCLUSIVITÉ

14.1 La Prestataire est libre de travailler pour d'autres clients, à condition qu'ils ne soient pas concurrents de NeoDrive.

14.2 Pendant la durée du contrat uniquement, elle s'interdit de vendre ou de promouvoir des voitures sans permis d'autres marques. Cette restriction prend fin avec le contrat.

ARTICLE 15 – PROPRIÉTÉ INTELLECTUELLE

Les scripts, messages, modèles, fichiers et contenus produits par la Prestataire pour la mission appartiennent à la Société, qui peut les utiliser librement. La marque NeoDrive et ses contenus restent la propriété de leurs titulaires ; la Prestataire ne les utilise que pour la mission.

ARTICLE 16 – DURÉE, PÉRIODE D'ESSAI ET RÉSILIATION

16.1 Le contrat commence le jour de son acceptation par la Prestataire, pour une durée indéterminée.

16.2 Il comprend une période d'essai d'un mois, pendant laquelle chaque Partie peut y mettre fin à tout moment, sans préavis.

16.3 Après la période d'essai, chaque Partie peut mettre fin au contrat à tout moment, par écrit (e-mail ou message), en respectant un préavis de 15 jours.

16.4 En cas de faute grave, le contrat peut être résilié immédiatement, sans préavis. Sont notamment des fautes graves : une fausse promesse faite à un client, une signature à la place d'un client, la divulgation de données ou d'informations confidentielles, le dénigrement de NeoDrive ou de ses produits.

16.5 Les sommes dues jusqu'à la date de fin du contrat restent payées.

ARTICLE 17 – FIN DU CONTRAT ET RESTITUTION

À la fin du contrat, pour quelque raison que ce soit, la Prestataire cesse d'utiliser les outils et accès de la Société, restitue ou supprime tous les documents et données qui lui ont été confiés, et ne se présente plus comme agissant pour NeoDrive.

ARTICLE 18 – RESPONSABILITÉ

Chaque Partie est responsable des dommages qu'elle cause par sa faute à l'autre Partie. La Prestataire est responsable des informations qu'elle donne aux clients en dehors du discours fourni par NeoDrive. La Société reste responsable des produits vendus et des conditions de vente.

ARTICLE 19 – INTÉGRALITÉ ET MODIFICATION

Le présent contrat contient l'ensemble de l'accord entre les Parties sur son objet. Toute modification doit être faite par écrit et acceptée par les deux Parties (par exemple, une nouvelle version acceptée dans l'Espace RH).

ARTICLE 20 – LOI APPLICABLE ET LITIGES

Le présent contrat est soumis au droit [LOI APPLICABLE].

En cas de désaccord, les Parties cherchent d'abord ensemble une solution amiable. À défaut d'accord dans un délai de 30 jours, le litige est porté devant [JURIDICTION COMPÉTENTE].

ARTICLE 21 – ACCEPTATION ÉLECTRONIQUE

La Prestataire accepte le présent contrat en ligne, depuis son Espace RH NeoDrive, en tapant son nom complet et en cliquant sur « J'ai lu et j'accepte ». La date, l'heure et l'adresse IP de l'acceptation sont enregistrées, avec le texte exact accepté. La Société est engagée par la publication du contrat dans l'Espace RH.`;

/** Note interne au fondateur (jamais montrée à la prestataire). */
export const CONTRACT_NOTE = `Projet rédigé automatiquement, à relire avant publication (idéalement par un conseil juridique). Points à compléter ou vérifier :
- Mentions entre crochets à remplir (la publication est bloquée tant qu'il en reste) : [DÉNOMINATION SOCIÉTÉ BULGARE], [FORME], [ADRESSE DU SIÈGE], [EIK], [N° TVA], [REPRÉSENTANT], [LOI APPLICABLE] (par ex. « bulgare » ou « français »), [JURIDICTION COMPÉTENTE] (par ex. « les tribunaux de Sofia »).
- Article 3.2 : plages de disponibilité indicatives (lundi–vendredi 9 h–18 h, heure de Paris) à confirmer avec la prestataire. Ne pas les transformer en horaires imposés (risque de requalification en salariat).
- Article 7.4 : coworking 19 500 DA, converti en euros au taux convenu ou forfait de 71 €.
- Article 16.1 : date de début = date d'acceptation. Mettre une date fixe si vous préférez.
- NIF / carte d'auto-entrepreneur : facultatif au départ (« en cours d'obtention » s'il est vide).
- Les champs entre accolades sont remplis automatiquement avec le profil RH de la prestataire.
Pour publier : remplissez les crochets, supprimez la première ligne « PROJET À RELIRE… », puis « Publier ».`;

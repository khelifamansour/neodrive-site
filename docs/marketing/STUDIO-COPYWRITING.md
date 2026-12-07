# Studio vidéo : principes d'écriture des vidéos courtes

Ces principes sont appliqués automatiquement par la Fabrique (`lib/fabrique.ts`, bloc `COPY_RULES`) et contrôlés par
`lib/social-rules.ts` (`weakOpening`, `toneCheck`, `ctaKinds`, `STRUCTURES`, `HOOK_BANK`, `REHOOKS`, `CTA_BANK`).
Les règles du fondateur passent toujours avant : « dès 3 990 € » (avec l'espace), jamais Noël, jamais Google, jamais
de stock « en région parisienne », pas de « STOP », « vente directe, en direct de l'usine, sans intermédiaire » mais jamais
« notre usine » ni « nous fabriquons », aucune marque concurrente, ton subtil et rassurant.

## Principes adoptés

1. **Les 3 premières secondes décident.** TikTok recommande de présenter la proposition dans les 3 premières secondes
   (et de soigner l'accroche jusqu'à 6 s), et de mettre du texte à l'écran pour donner le contexte. Accroche de 3 à 12 mots,
   affichée en gros et dite dès la 1re seconde ; compréhensible sans le son ; pas de salutation, pas de logo, jamais la marque
   en premier mot.
2. **Écart de curiosité honnête (curiosity gap / boucle ouverte).** La curiosité naît d'un manque d'information précis
   (Loewenstein, 1994). L'accroche ouvre une question concrète, la vidéo y répond vraiment avant la fin. Une promesse
   exagérée (piège à clics) détruit la confiance : interdite.
3. **Rupture de schéma et spécificité.** Une phrase inattendue ou une comparaison décalée (permis B, scooter + assurance,
   smartphone…) arrête le défilement ; un fait concret (« prise 220 V », « 2 places, 45 km/h », « dès 3 990 € ») vaut mieux
   qu'un adjectif. Une seule idée par vidéo.
4. **Structures variées, adaptées au public.** PAS adouci (problème → nuance → solution) pour un public qui connaît déjà
   le problème, AIDA pour un public froid, Avant / Après / Pont pour montrer une transformation, plus « idée reçue → réalité »,
   « boucle ouverte → 3 indices → réponse », « le vrai calcul » et « 3 raisons ». Deux vidéos qui se suivent n'ont jamais la
   même structure ; chaque temps du script a son type de plan (accroche, détail produit, route, livraison, preuve, plan de fin).
5. **Rythme de montage et relance.** Phrases de 4 à 10 mots, une image par phrase, coupes toutes les 1,5 à 3,5 s, sous-titres
   lisibles sans le son ; une relance (« re-hook ») vers 45 % de la vidéo, dite et affichée 2 s, rouvre la curiosité au moment
   où l'attention baisse.
6. **Un seul appel à l'action.** À la fin : le site (prix livré, réservation sans acompte) OU une question pour les
   commentaires, jamais les deux (contrôlé par `ctaKinds`).
7. **Preuve sociale réelle, aversion à la perte avec douceur.** Seulement ce qui se voit dans les images (livraison filmée,
   voiture réelle) ; aucun avis, nombre de clients ou citation inventés. L'aversion à la perte (Kahneman et Tversky, 1979)
   s'utilise en « ce que ça coûte vraiment, frais compris », « la question à poser avant de signer » ; jamais d'urgence
   artificielle (« dernière chance », « plus que 2 »), qui use la confiance.
8. **Ton subtil et rassurant, normes françaises.** Tutoiement possible, français oral ; jamais « arnaque », « voleurs »,
   « scandale », « danger », « mortel » ; aucune promesse de sécurité (« 100 % sûre », « sécurité maximale ») ; jamais
   d'incitation à conduire après avoir bu ; publicité comparative : aucune marque concurrente identifiée (Code de la
   consommation, art. L122-1 et suivants), seulement des faits génériques nuancés (« souvent », « environ »).

## Ouvertures interdites (contrôle `weakOpening`)

« Salut / Bonjour / Hey », « Aujourd'hui je vais… », « Dans cette vidéo », « Tu savais que », « Regarde… », « Voici »,
« Petit rappel », « Attention / Alerte / Urgent », « Incroyable », « Vous ne devinerez jamais », « NeoDrive… » en premier mot.

## Exemples d'accroches de la banque

- « Le prix d'un permis B… ou une voiture neuve ? » (comparaison)
- « Il manque quelqu'un dans cette vente. Et c'est voulu. » (vente directe, boucle ouverte)
- « Sur la remorque ce matin. Devant chez elle ce soir. » (avant / après)

## Sources

- TikTok for Business, *Creative best practices for performance ads* : https://ads.tiktok.com/help/article/creative-best-practices
- TikTok for Business, *SMB Creative Playbook* : https://ads.tiktok.com/business/library/SMB_Creative_Playbook.pdf
- TikTok, *Creative Codes* : https://ads.tiktok.com/business/library/Creative_Codes_ENG.pdf
- Golman, Loewenstein et al., *The demand for, and avoidance of, information* (théorie du manque d'information, Loewenstein 1994) : https://www.cmu.edu/dietrich/sds/docs/golman/the-demand-for__and-avoidance-of__information.pdf
- Copyblogger, *Curiosity copywriting* : https://copyblogger.com/curiosity-copywriting/
- Content Marketing Institute, *Curiosity gap vs clickbait* : https://contentmarketinginstitute.com/2021/07/curiosity-gap-clickbait-content/
- Buffer, *Copywriting formulas* (AIDA, PAS, BAB) : https://buffer.com/library/copywriting-formulas/
- Fluxnote, *How to script video ads that convert* (PAS / AIDA / BAB et durées) : https://fluxnote.io/guides/how-to-script-video-ads-that-convert
- Sendible, *Video hook ideas* : https://www.sendible.com/insights/video-hook-ideas
- OSF preprint sur les accroches TikTok virales (ton, rhétorique, normes de catégorie) : https://sciety.org/articles/activity/10.31235/osf.io/rj2mz_v1
- EBSCO Research Starters, *Loss aversion* (Kahneman et Tversky, 1979) : https://www.ebsco.com/research-starters/social-sciences-and-humanities/loss-aversion
- ActiveCampaign, *Loss aversion marketing* (limites et usage éthique) : https://activecampaign.com/blog/loss-aversion-marketing
- Légifrance, Code de la consommation (publicité comparative, art. L122-1 et suivants) : https://www.legifrance.gouv.fr/codes/id/LEGITEXT000006069565/

## « Les vidéos du jour » (Studio, depuis le 7 décembre 2026)

Chaque jour (heure de Paris), 5 vidéos neuves en haut du Studio, jamais montrées un autre jour (`video_proposals.daily_date`, `daily_rank`) :

- **Rangs 1 à 4, grand public** : voix off de synthèse, son d'origine coupé, aucun plan du fondateur face caméra. Accroche « débat » avec un prix ou une comparaison de prix (« Pourquoi payer plus de 8 000 € ? Elle : dès 3 990 € »), « dès 3 990 € » dans le script, un seul appel : demander son prix (« Demande ton prix livré sur easydrive-auto.fr : on te rappelle. »). La légende lance le débat (question). Déposées dans la boîte de réception TikTok, une par passage (9 h 05, 13 h 05, 16 h 05, 19 h 05 à Paris l'hiver).
- **Rang 5, revendeurs (B2B)** : garages et concessions, plans de stock / lots autorisés (jamais de conteneur), aucun prix ni montant, jamais « fabricant » ni « entrepôt » (« récupérer les voitures par lots »), appel : « Contactez-nous sur easydrive-auto.fr, rubrique Devenir partenaire. » Facebook / Instagram seulement. Thème qui tourne chaque jour (marges et volume, qualité, accompagnement et pièces détachées, récupération par lots, marché qui grandit, vente directe).
- Contrôle : `dailyCopyIssue` (lib/fabrique.ts) en plus de toutes les règles habituelles (`publicCheck`, `toneCheck`, `checkText`).

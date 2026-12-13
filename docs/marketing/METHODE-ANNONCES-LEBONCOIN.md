# Méthode annonces Leboncoin (validée par Mansour le 13/12/2026)

## Suivi (la mémoire, c'est la table `leboncoin_villes`)
- Chaque fois que Mansour dit qu'une annonce est publiée : `statut='publiée'`, `published_at` = date du jour, `departement` rempli, `villes_autour` = communes mises dans le texte.
- Une annonce expirée ou supprimée : `statut='expirée'` + date dans `note`.
- Une ville proposée mais pas faite : `statut='préparée'` + `lot` (date du lot).
- Une ville écartée : `statut='réserve'` (plus tard) ou `'à ne pas faire'` (jamais), avec la raison dans `note`.
- Chaque donnée, observation ou décision du fondateur va dans la table `strategie_journal` (domaine, type, contenu, chiffres).
- Chaque semaine : comparer l'export des contacts Leboncoin et le filtre « Performances » (Faibles / Sans contact) avec la table.

## Choix des villes
Les gens cherchent surtout par département ou par région, puis la ville voisine.
1. Une seule annonce par département. Si le département a déjà une annonce publiée, on n'en fait pas d'autre.
2. Priorité aux départements :
   - où on a déjà vendu, ou voisins ;
   - avec beaucoup de villages, peu de transports en commun (voiture obligatoire) ;
   - avec de l'argent (frontaliers, tourisme, zones résidentielles) ;
   - peuplés, avec beaucoup de familles.
3. La ville de l'annonce = la plus grande ville du département. Le texte liste 15 à 20 communes autour.
4. Vérifier avant de publier : filtre Localisation de « Mes annonces » avec le numéro du département.
5. Pas de remontée payante : la remontée de Beauvais n'a donné aucun contact.

## Texte
Modèle `MODELE-ANNONCE-LEBONCOIN.txt` mot pour mot. Mots-clés autorisés : voiture sans permis, voiturette, VSP, électrique, neuve, pas chère, permis AM. Jamais « occasion », jamais de liste de marques.

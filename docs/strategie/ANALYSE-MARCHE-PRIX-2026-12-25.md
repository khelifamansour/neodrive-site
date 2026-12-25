# Analyse du marché et des prix — 25 décembre 2026

Travail fait le 25/12/2026 au soir avec le fondateur. **Rien n'est décidé** : ce document sert à reprendre la réflexion.
Résumé aussi dans la base : `strategie_journal` n° 320 à 326. Chiffres réglables de la grille revendeurs : `finance_settings`, clé `revendeurs_2027`
(page interne `/strategie-revendeurs-2027`, page revendeur fermée `/offre-revendeurs-2027`).

## 1. Le constat : les commandes baissent depuis la mi-décembre

| Semaine du | Vraies commandes | Formulaires | Nouveaux contacts | Visites page de réservation |
|---|---|---|---|---|
| 16/11 | 9 | 20 | 160 | 303 |
| 23/11 | 4 | 7 | 151 | 457 |
| 30/11 | 7 | 16 | 160 | 342 |
| 07/12 | 5 | 11 | 203 | 326 |
| 14/12 | 2 | 6 | 221 | 325 |
| 21/12 | 1 | 2 | 102 | 173 |

- Semaine du 14/12 : autant de visiteurs devant le formulaire, deux fois moins de commandes.
- Visites venant de Google : 1 115 → 884 → 733 → 558 → 298 par semaine depuis fin novembre.
- Leboncoin : 108 annonces publiées entre le 4 et le 13/12, plus aucune ensuite ; contacts Leboncoin 86 → 76 → 31 par semaine.
- Causes possibles, non départagées : les fêtes ; le total affiché plus haut (349 € entrés dans les totaux vers le 13/12, tarif du 24/12) ; l'arrêt des publications Leboncoin.
- Avis du fondateur : sur Leboncoin, une annonce ne marche ni à 6 490 € ni à 5 990 €. En novembre, à 4 990 € affichés, les clients payaient 5 789 à 6 129 € livrés.

## 2. Le marché

- Neuf : immatriculations de voitures sans permis −21 % en 2025 (24 977), −29 % sur janvier-février 2026 ; électrique +19 % en 2025, thermique −57 %. Cause citée : fin du bonus de 900 € fin 2024.
- Prix neufs : Citroën Ami 8 190 € ; Aixam Minauto et Ligier-Microcar 8 999 € ; Fiat Topolino 9 890 € (7 990 € en promotion fin 2025).
- Occasions (L'argus, comptage complet du 25/12, annonces de professionnels) : 2 027 annonces.

| | Total | ≤ 4 990 € | ≤ 5 990 € | ≤ 6 490 € |
|---|---|---|---|---|
| Toutes marques | 2 027 | 55 | 155 | 219 |
| Citroën Ami | 299 | 1 | 59 | 92 |
| Diesel | – | 54 | 96 | 120 |

- Ami à 6 490 € ou moins : 2021 à 2023, 21 000 km en médiane. Diesel : année médiane 2013, 60 000 km. Aucune Topolino sous 6 990 €.
- Leboncoin (non lisible par robot) : environ 4 800 à 4 950 annonces en France, soit environ 2,4 fois L'argus.
- Qui vend les 219 : 150 vendeurs ; 173 voitures chez des petits garages ou marchands indépendants, 25 chez des spécialistes sans permis, 14 dans le réseau Citroën.
- Détail : `docs/strategie/donnees/occasions-sans-permis-6490-2026-12-25.json` (marque, prix, année, km, ville, vendeur).

### Par région (L'argus, annonces à 6 490 € ou moins)

| Région | Toutes | dont Ami |
|---|---|---|
| Auvergne-Rhône-Alpes | 38 | 21 |
| Nouvelle-Aquitaine | 30 | 6 |
| Occitanie | 27 | 8 |
| Provence-Alpes-Côte d'Azur | 25 | 14 |
| Hauts-de-France | 23 | 11 |
| Île-de-France | 18 | 5 |
| Normandie | 15 | 12 |
| Pays de la Loire | 14 | 6 |
| Bretagne | 11 | 4 |
| Centre-Val de Loire | 9 | 4 |
| Grand Est | 6 | 1 |
| Bourgogne-Franche-Comté | 3 | 0 |

## 3. Autour de nos clients (rayon de 50 km)

Calcul sur les 45 vraies commandes depuis octobre, annonces de professionnels à 6 490 € ou moins.

| Situation autour du client | Clients |
|---|---|
| Aucune occasion à ce prix | 8 |
| Une ou deux | 16 |
| Trois à neuf | 8 |
| Dix et plus | 13 |

- Médiane : 2 occasions et 1 Ami. 16 clients sur 45 n'ont aucune Ami à 50 km ; 21 n'ont rien à 4 990 € ou moins.
- Zones encombrées : Lyon (21 dont 14 Ami), Lille (21 dont 11), Aix-Marseille (9 à 17), région parisienne (6 à 14), Toulouse (11 à 12, presque sans Ami), Toulon (8 à 11).
- Zones vides : Moselle, Alsace, Bourgogne, Bretagne, Haute-Savoie, Auvergne, Limousin, Landes, Gironde hors Bordeaux.
- Lecture : la majorité des acheteurs vit là où il n'y a rien à acheter. L'atout principal est la voiture neuve livrée à domicile, plus que le prix.
- Limite : les particuliers de Leboncoin ne sont pas comptés ; 45 clients est un petit nombre.

## 4. Les annonces Leboncoin

- Annonces publiées (100 villes) : 57 en zone vide (0 à 2 occasions à 50 km), 26 en zone moyenne, 17 en zone encombrée.
- 13 annonces prêtes, ordre proposé : Belfort, Châteauroux, Charleville-Mézières, Brive, Chalon-sur-Saône (aucune occasion) ; Épinal, Nevers, Roanne, Cherbourg, Besançon, Aire-sur-l'Adour, Blois (1 à 3) ; Caen en dernier (12 dont 10 Ami).
- 19 villes en réserve : d'abord Sélestat, Poitiers, Aurillac, Concarneau, Carhaix, Millau, Chambéry, Cluses, Annemasse, Thonon, Quimperlé, Manosque ; plus tard Bourgoin-Jallieu (22 dont 15 Ami), La Seyne, Le Puy, Istres, Hyères, Draguignan, Pontivy.
- Mettre en avant « neuve, livrée chez vous ». Prix affiché : non décidé. Les annonces actuelles restent inchangées.

## 5. Les coûts et les marges (coût de revient donné par le fondateur : 2 700 € HT)

Coûts constatés (table `logistics_tariffs`) : livraison à domicile d'une voiture 356 à 667 € HT, environ 450 € en moyenne ; transport groupé 295 € par voiture (lot de 3) ou 173 à 186 € (camion complet) ; carte grise environ 115 € ; préparation 20 € ; stockage 15 à 45 € par mois.
**Écart** : la livraison est facturée 350 € TTC (292 € HT) et coûte environ 450 € HT, soit environ 160 € perdus par livraison.

| Mode de vente | Encaissé HT | Marge par voiture |
|---|---|---|
| Vente directe livrée à 6 490 € | 5 408 € | environ 2 090 € |
| Point de vente, commission 300 € | 5 408 € | environ 1 990 € |
| Point de vente, commission 400 € | 5 408 € | environ 1 890 € |
| Proposition 4 990 € + forfait 1 190 € (6 180 € livrée) | 5 150 € | environ 1 835 € |
| Ancien tarif (6 029 € livrée) | 5 024 € | environ 1 710 € |
| Revendeur, lot de 3 (3 990 € HT) | 3 990 € | environ 1 240 € |
| Revendeur, lot de 13 (3 750 € HT) | 3 750 € | environ 1 000 € |

Par semaine : novembre, 6 ventes × 1 710 € ≈ 10 000 € ; aujourd'hui, 1 à 2 ventes × 2 090 € ≈ 3 100 €. Le tarif actuel ne gagne qu'à partir de 5 ventes par semaine.

## 6. Les pistes de prix pour la vente directe (non décidé)

1. Garder 5 990 € + 500 € = 6 490 € : meilleure marge, mais le fondateur estime que l'annonce ne marche pas à ce prix.
2. Offre à 5 990 € livrée : écartée par l'assistant, les Ami d'occasion sont justement entre 5 000 et 5 990 €.
3. Revenir à 4 990 € affichés avec un forfait unique « livraison, préparation et carte grise » de 1 190 €, soit 6 180 € partout : proposition de l'assistant, en attente.
4. Test possible sans risque : publier les annonces prêtes à deux prix et comparer le nombre de messages par annonce.

## 7. Les revendeurs

- Règle proposée : les campagnes en direct, les villes aux revendeurs (en ville le client veut voir la voiture).
- Autour des revendeurs intéressés (occasions à 6 490 € ou moins, 50 km) : Grenoble 1 seule (une Ami à 5 990 € à Voiron) ; Fresse-sur-Moselle aucune ; Nîmes 4 dont 3 Ami à partir de 5 990 € ; Fréjus 6 dont 3 Ami à partir de 5 590 €.
- Stratégie de prix 2027 proposée : voir `/strategie-revendeurs-2027` (grille en cumul annuel 3 990 / 3 870 / 3 750 / 3 650 € HT ; formule A, voiture d'exposition achetée puis 400 € par vente ; formule B, dépôt, 300 € par vente, reprise après 60 jours ; apporteur 150 € ; zone protégée de 50 km ; prix conseillé 6 490 € TTC).
- Frein du fondateur sur les points de vente : l'argent immobilisé dans les voitures en dépôt.

## 8. Les décisions à prendre

1. Le prix de la vente directe et le prix affiché sur Leboncoin.
2. La reprise des publications Leboncoin, et dans quelles villes.
3. La protection de zone des revendeurs (50 km).
4. Les points de vente à commission : formule A, formule B, ou les deux.
5. Le forfait de livraison (350 € facturés pour 450 € de coût).
6. Revoir les chiffres le 18 janvier 2027 : 3 ventes par semaine ou plus, le prix tient.

## Sources

L'argus Occasion (pages Aixam, Ligier, Microcar, Chatenet, Citroën Ami, Casalini, Fiat Topolino), Autoscout24, Leparking, Journal de l'Automobile, Automobile Propre, Caradisiac, CCFA, The Shift Project ; base NeoDrive (reservations, leads, seo_daily_metrics, leboncoin_villes, logistics_tariffs).

## 9. Stratégie Leboncoin proposée pour le premier trimestre 2027 (non décidée)

Données connues : une annonce coûte environ 60 € et dure environ 2 mois ; un pack de 1 000 € donne 1 150 € de crédit, soit 19 annonces ; les remontées payantes n'apportent rien ; 108 annonces en ligne, publiées du 4 au 13/12, donc **toutes à renouveler entre le 4 et le 13 février** ; environ 330 contacts Leboncoin par mois ; les jours qui suivent une publication donnent le plus de contacts (29 le 12/12, 32 le 17/12).

- **Maintenant (un pack, 1 000 €, 19 annonces)** : les 12 annonces prêtes en zone vide (Belfort, Châteauroux, Charleville-Mézières, Brive, Chalon-sur-Saône, Épinal, Nevers, Roanne, Cherbourg, Besançon, Aire-sur-l'Adour, Blois) et 7 villes de réserve (Sélestat, Poitiers, Aurillac, Concarneau, Carhaix, Millau, Chambéry). Caen attend.
- **Début février (renouvellement)** : ne pas tout renouveler. Garder les annonces qui ont amené des commandes ou beaucoup de contacts, abandonner les villes encombrées sans résultat. Cible : environ 60 annonces renouvelées, soit 3 packs (3 000 €).
- **Rythme** : étaler les publications, environ 10 par semaine, au lieu de 100 le même jour, pour avoir toujours des annonces fraîches et des échéances réparties.
- **Volume cible** : environ 80 à 90 annonces actives, soit environ 2 500 € par mois.
- **Mesure** : coût par vraie commande, pas par contact. Noter le département de chaque contact Leboncoin (aujourd'hui 360 sur 365 n'en ont pas) et exporter les contacts par annonce toutes les deux semaines.
- **Prix affiché** : à décider ; test possible en publiant la moitié des nouvelles annonces à chaque prix.

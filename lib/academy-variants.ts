/**
 * NeoDrive Academy : questions variantes pour la révision espacée (répétition « à la Pimsleur »).
 * Pour chaque notion clé d’un module prioritaire, 2 variantes (autre formulation, autre situation client) de la question du QCM.
 * Clé : la clé du module, puis le texte EXACT de la question d’origine (vérifié au chargement par lib/academy.ts : une question
 * renommée sans mettre à jour ce fichier fait échouer le démarrage, comme un module inconnu dans un parcours).
 * Les identifiants des questions (`${moduleKey}#${index}`) et la progression enregistrée ne changent pas : la révision tire
 * simplement une variante différente de la même notion (voir pickVariant dans lib/academy-exercises.ts).
 * Mêmes règles de contenu que les modules : marque toulousaine, paiement par virement instantané à la livraison, aucun acompte,
 * Confort en 1 à 4 semaines, recharge environ 6 heures, aucun chiffre inventé.
 */
import type { QuestionVariant } from "./academy";

const v = (q: string, options: string[], why: string): QuestionVariant => ({ q, options, answer: 0, why });

export const QUESTION_VARIANTS: Record<string, Record<string, QuestionVariant[]>> = {
  /* ───────────── Techniques de closing */
  closing: {
    "Le client demande : « Vous livrez quand chez moi ? » C’est…": [
      v("Une cliente demande : « Et je paie comment, le jour où vous me l’amenez ? » Que faites-vous ?", ["J’y vois un signal d’achat : je réponds simplement, puis je passe au closing", "Je recommence ma présentation depuis le début", "Je lui dis d’attendre la fin de l’appel", "Je change de sujet"], "Paiement, délai, couleur, carte grise : le client se voit déjà avec la voiture."),
      v("Laquelle de ces phrases est un signal d’achat ?", ["« Mon fils pourra la conduire à 14 ans ? »", "« Je ne suis pas intéressé. »", "« Vous pouvez me rappeler l’année prochaine ? »", "« Je n’ai pas le temps. »"], "Le client se projette : on arrête d’argumenter et on conclut."),
    ],
    "À quoi sert la « question test » (« À ce stade, qu’est-ce que vous en pensez ? ») ?": [
      v("Avant de demander la réservation, quelle question pose-t-on pour savoir où en est le client ?", ["« Est-ce que la Confort correspond à ce que vous cherchiez ? »", "« Vous signez maintenant ? »", "« Vous avez votre RIB sous la main ? »", "« Vous voulez une remise ? »"], "La question test vérifie que le client est prêt ; sinon, on découvre ce qui bloque."),
      v("À la question test, le client répond : « Oui, mais je ne sais pas… » Que faites-vous ?", ["Je découvre ce qui bloque avant de demander la réservation", "Je demande la réservation tout de suite, sans écouter", "Je raccroche", "Je baisse le prix"], "Réponse positive : on conclut ; réponse hésitante : on cherche le frein."),
    ],
    "Quel est un bon closing par alternative ?": [
      v("Lequel de ces choix est une alternative honnête ?", ["« Vous préférez que je vous rappelle demain matin ou demain soir, avec votre fils ? »", "« Je vous livre samedi à 9 h, c’est sûr. »", "« Vous la prenez aujourd’hui ou jamais ? »", "« Vous voulez la rouge ? » sans avoir vérifié"], "Deux choix vrais qui avancent tous les deux, sans promesse impossible."),
      v("Pourquoi le closing par alternative marche-t-il ?", ["Le client choisit entre deux options qui avancent, au lieu de se demander « oui ou non »", "Parce qu’il oblige le client à payer", "Parce qu’il cache le prix", "Parce qu’il évite de parler de la voiture"], "On propose deux étapes possibles : les deux font avancer."),
    ],
    "Que contient un closing récapitulatif ?": [
      v("Fin d’appel avec un senior qui a tout validé. Que dites-vous ?", ["Un récapitulatif : son besoin, la Confort, le total tout compris, le paiement à la livraison, puis « On la réserve ? »", "Rien : je lui dis de réfléchir", "La liste de tous nos concurrents", "Une remise de fin d’appel"], "On résume, puis on pose la question de la réservation."),
      v("Dans un récapitulatif, qu’est-ce qu’on ne doit pas oublier ?", ["Le total tout compris et le paiement uniquement à la livraison", "Le prix revendeur", "Une date de livraison promise", "Un acompte à verser"], "Le total clair et le paiement à la livraison rassurent avant la question finale."),
    ],
    "Après avoir posé la question de closing, que faites-vous ?": [
      v("Vous avez annoncé le prix total. Le client ne dit rien pendant 4 secondes. Vous…", ["Laissez le silence : il réfléchit", "Parlez tout de suite d’une remise", "Répétez le prix plus fort", "Changez de sujet"], "Le silence laisse le client décider ; avec un senior, c’est du temps de réflexion."),
      v("Le silence dure vraiment longtemps après votre question. Que dites-vous ?", ["Une question douce : « Qu’est-ce que vous en pensez ? »", "« Allô ? Vous êtes là ? Décidez-vous ! »", "« Il ne reste qu’une voiture. »", "« Je vous fais 10 %. »"], "Après avoir compté jusqu’à 5, une question douce relance sans presser."),
    ],
    "Lequel de ces arguments est une « urgence honnête » ?": [
      v("Une mère dit que sa fille commence son apprentissage dans 5 semaines. Que pouvez-vous dire ?", ["« La Confort est en stock, livrée en 1 à 4 semaines : elle peut être chez vous à temps. »", "« Il n’en reste qu’une, décidez ce soir. »", "« Le prix augmente lundi. »", "« Je vous garantis la livraison demain. »"], "On ne s’appuie que sur des faits vrais : le calendrier du client et le délai réel."),
      v("Laquelle de ces phrases est une FAUSSE urgence, interdite ?", ["« Cette offre est réservée aux 10 premiers. »", "« Ajouter le RIB en bénéficiaire peut prendre jusqu’à 48 h selon les banques. »", "« La Confort est en stock. »", "« Vous m’avez dit que vous reprenez le travail en janvier. »"], "On ne fabrique jamais d’urgence : pas de « dernier jour », pas de stock limité inventé."),
    ],
    "La réservation est faite. Peut-on programmer la livraison tout de suite ?": [
      v("Un client vient de réserver en ligne. Quelle est l’étape suivante avant de fixer la livraison ?", ["La confirmation ferme (les 3 questions)", "Demander un acompte", "Envoyer le transporteur sans appeler", "Rien, c’est fini"], "Réservation ne veut pas dire livraison programmée."),
      v("Un client a réservé mais dit « normalement je serai là ». Vous…", ["Ne programmez pas encore : ce n’est pas un oui clair, vous fixez un rappel", "Programmez la livraison", "Annulez sa réservation", "Lui demandez un chèque de garantie"], "La confirmation ferme demande des réponses claires."),
    ],
    "Le client vient de dire oui. Que faites-vous ?": [
      v("Après le « oui », qu’est-ce qu’on évite ?", ["Relancer un sujet déjà réglé ou continuer à argumenter", "Remercier le client", "Expliquer la suite", "Écrire le compte-rendu"], "Après le oui, on rassure et on explique la suite, on n’argumente plus."),
      v("Le client a dit oui. Quelle phrase dire ?", ["« Très bon choix, vous allez vous régaler. Je vous explique la suite. »", "« Vous êtes sûr ? Réfléchissez encore. »", "« Prenez aussi la Confort Plus. »", "« Envoyez-moi vos coordonnées bancaires. »"], "On félicite simplement, puis on explique la réservation et la suite."),
    ],
    "Avec un client senior, quelle attitude adopter pour conclure ?": [
      v("Un monsieur de 78 ans hésite et parle lentement. Comment conclure ?", ["Phrases courtes, répéter le total, proposer qu’un proche soit présent au prochain appel ou à la livraison", "Parler vite pour ne pas le fatiguer", "Le presser de décider seul", "Lui envoyer seulement un lien sans explication"], "Calme, clarté et confiance."),
      v("Qu’est-ce qu’on met en avant avec un senior ?", ["Simple à conduire, chauffage, livrée et expliquée à domicile", "La vitesse de pointe", "Le prix revendeur", "Les options de tuning"], "Ce qui rassure un senior : simplicité, confort, accompagnement."),
    ],
    "Pour NeoDrive, quand une vente est-elle vraiment faite ?": [
      v("Votre client a réservé hier. Est-ce une vente ?", ["Pas encore : une vente, c’est signé ET livré ET payé", "Oui, c’est terminé", "Oui, dès qu’il a dit oui", "Oui, s’il a fait une simulation"], "Une réservation n’est qu’une étape : vous restez son interlocuteur jusqu’à la livraison."),
      v("Jusqu’à quand restez-vous l’interlocuteur du client ?", ["Jusqu’à la livraison payée", "Jusqu’à la réservation seulement", "Jusqu’à la fin de l’appel", "Jamais : c’est Hana"], "Signé, livré, payé : c’est là que la vente est faite."),
    ],
  },

  /* ───────────── Répondre aux objections */
  objections: {
    "Le client dit : « Je vais réfléchir. » Que faites-vous en premier ?": [
      v("Une cliente termine par « Bon, je vais y penser ». Votre réflexe ?", ["Demander calmement ce qui l’empêche d’avancer aujourd’hui", "Lui dire au revoir et raccrocher", "Lui dire que l’offre se termine ce soir", "Lui proposer une remise"], "On cherche le vrai frein (prix, paiement, délai, peur, avis d’un proche)."),
      v("Le client veut vraiment en parler à un proche. Que faites-vous ?", ["Je fixe un rappel à une date précise, sans programmer de livraison", "Je programme la livraison quand même", "Je le relance toutes les heures", "J’abandonne le dossier"], "Un rappel daté, noté dans le CRM."),
    ],
    "Un client demande : « Je peux payer en plusieurs fois ? » Votre réponse ?": [
      v("« Je n’ai pas toute la somme d’un coup. » Que proposez-vous ?", ["Un crédit : il fait sa demande lui-même, par exemple à la Macif via la page Financement ; NeoDrive ne fait pas de paiement en plusieurs fois", "Un paiement NeoDrive en 4 fois", "Un acompte puis le reste plus tard", "Rien, il faut tout l’argent"], "On oriente vers un crédit, sans taux ni mensualité, sans promettre l’accord."),
      v("Qui décide d’accorder un crédit au client ?", ["L’organisme prêteur (par exemple la Macif), pas NeoDrive", "Le commercial", "Le livreur", "Hana"], "On ne promet jamais l’acceptation."),
    ],
    "« C’est long ? » Quel délai annoncez-vous pour la Confort ?": [
      v("« Il me la faut vite, ma voiture est en panne. » Que dites-vous ?", ["La Confort est en stock : en général 1 à 4 semaines, parfois plus rapide, sans date ferme avant confirmation du transporteur", "Demain matin, c’est garanti", "6 à 8 mois", "Je ne sais pas"], "Délai réel, honnête, sans promesse de date."),
      v("Un client veut l’Essentielle à 3 990 €. Quel délai lui annoncer ?", ["Fabriquée sur commande : 6 à 8 mois environ", "1 à 4 semaines, comme la Confort", "48 heures", "Elle n’existe pas"], "Seule la Confort est en stock."),
    ],
    "« Je veux l’essayer avant d’acheter. » Quelle est la bonne réponse ?": [
      v("« Je peux venir la voir chez vous à Toulouse ? » Vous répondez…", ["Nous n’avons pas d’accueil du public : on vous la livre, vous l’essayez chez vous et vous ne payez qu’à ce moment-là", "Oui, venez au magasin", "Oui, avec un acompte", "Non, l’essai est impossible"], "L’essai se fait chez le client, le jour de la livraison, avant de payer."),
      v("Pourquoi l’essai à la livraison rassure-t-il le client ?", ["Il voit et essaie la voiture avant de payer : aucun risque pour lui", "Parce qu’il a déjà payé", "Parce qu’il peut garder la voiture sans payer", "Parce qu’il n’y a pas de garantie"], "Paiement uniquement après avoir vu et essayé la voiture."),
    ],
    "« Il n’y a pas de garage près de chez moi, et s’il y a un problème ? » Que répondez-vous ?": [
      v("Un client à la campagne a peur de rester bloqué en cas de souci. Vous lui dites…", ["Garantie 2 ans ; en cas de problème on envoie un technicien chez lui, et pour une petite pièce on la lui envoie", "Il faudra ramener la voiture à Toulouse", "Ça n’arrive jamais, c’est garanti à vie", "Qu’il se débrouille avec un garage"], "Pour un cas précis, c’est Mansour qui décide : on ne promet ni date ni prise en charge."),
      v("Un client demande si un souci précis sera pris en charge. Vous…", ["Ne promettez rien : c’est Mansour qui décide selon le cas", "Promettez que tout est couvert", "Promettez un technicien demain", "Dites que rien n’est couvert"], "On rassure sur les solutions, sans promettre pour un cas précis."),
    ],
    "Un client cherche une occasion moins chère. Vous…": [
      v("« Je préfère une sans permis qui a déjà roulé, c’est moins cher. » Quelle réponse ?", ["Neuve dès 3 990 €, garantie 2 ans, première main, sans prononcer le mot « occasion »", "« Allez sur Leboncoin. »", "« Je vous reprends votre ancienne. »", "« Elle gardera toute sa valeur à la revente. »"], "Jamais de renvoi vers une voiture qui a déjà roulé, pas de reprise, pas de promesse de revente."),
      v("Un client demande si vous reprenez son ancienne voiture. Vous…", ["Expliquez qu’il n’y a pas de reprise : le mieux est de la vendre de son côté", "Lui promettez une reprise à bon prix", "Lui proposez de déduire sa voiture du prix", "Raccrochez"], "Pas de reprise chez NeoDrive."),
    ],
    "« La carte grise, c’est en plus ? » Pour une nouvelle commande, vous répondez…": [
      v("« Je dois faire la carte grise moi-même ? » Que répondez-vous ?", ["Non : la ligne « Carte grise » (150 €) est comprise dans le total, nous faisons les démarches", "Oui, à la préfecture", "Oui, avec un garage", "Elle n’est pas obligatoire"], "Le client n’a aucune démarche à faire."),
      v("« Je l’aurai quand, ma carte grise définitive ? » Vous…", ["Ne promettez pas de délai : c’est l’administration qui l’envoie ; il roule avec le certificat provisoire", "Dites « sous 48 h »", "Dites « le jour de la livraison »", "Dites « dans un an »"], "On ne promet jamais de date de carte grise."),
    ],
    "« Elle vient de Chine ? » Quelle réponse est correcte ?": [
      v("« Elle est fabriquée où, votre voiture ? » Vous répondez…", ["« NeoDrive est une marque toulousaine » ; puis les faits rassurants ; s’il insiste, Mansour le rappelle", "« En France »", "Le pays et la ville de fabrication", "« Nous l’importons »"], "Ni pays, ni lieu de fabrication, ni importation."),
      v("Un client doute de la qualité. Quels faits pouvez-vous donner ?", ["Homologuée L6e avec son certificat de conformité, neuve, garantie 2 ans, structure et carrosserie en acier", "Des chiffres de durée de vie inventés", "« Elle est fabriquée en France »", "« Nous sommes le fabricant »"], "On rassure avec des faits vérifiés."),
    ],
    "L’assureur du client lui demande des informations pour le devis. Que lui donnez-vous ?": [
      v("« Et l’assurance, ça coûte combien ? » Vous…", ["Ne donnez aucun prix : elle est à sa charge, chez l’assureur de son choix ; je lui donne les informations pour le devis", "Donnez un prix de mémoire", "Dites qu’elle est comprise", "Dites qu’elle n’est pas obligatoire"], "On ne donne jamais de prix d’assurance."),
      v("L’assurance est-elle obligatoire avant de rouler ?", ["Oui, à la charge du client", "Non, jamais", "Seulement le week-end", "Seulement pour les jeunes"], "Obligatoire, à sa charge, assureur au choix."),
    ],
    "« Je peux donner un acompte de 1 000 € pour la bloquer ? » Que répondez-vous ?": [
      v("Un client propose de payer tout de suite pour être sûr d’avoir la voiture. Vous…", ["Le remerciez : ce n’est pas nécessaire, il paie uniquement le jour de la livraison par virement instantané", "Acceptez avec plaisir", "Lui envoyez un RIB tout de suite", "Lui demandez un chèque"], "Aucun acompte, pour aucune version."),
      v("Un client veut payer en espèces le jour J. Que répondez-vous ?", ["Le paiement se fait uniquement par virement instantané à la livraison ; je l’aide à le préparer", "D’accord pour les espèces", "Par chèque si possible", "Par carte au livreur"], "Ni espèces, ni chèque, ni carte."),
    ],
  },

  /* ───────────── La gamme et les prix */
  gamme: {
    "Quel est le prix de la Confort ?": [
      v("Une cliente demande le prix de la version en stock. Vous répondez…", ["5 990 € pour la Confort, soit 6 490 € avec la livraison et préparation et la carte grise", "3 990 € tout compris", "4 990 €", "Je ne sais pas"], "Confort 5 990 €, Essentielle 3 990 €, Confort Plus 6 990 €."),
      v("Dans les annonces, on lit « dès 3 990 € ». C’est le prix de…", ["L’Essentielle, fabriquée sur commande", "La Confort en stock", "La Confort Plus", "La livraison"], "En pratique, on vend la Confort à 5 990 €."),
    ],
    "Quel modèle est en stock et livré en général en 1 à 4 semaines ?": [
      v("Un client veut rouler avant la fin du mois prochain. Quelle version lui conseiller ?", ["La Confort, en stock, livrée en général en 1 à 4 semaines", "L’Essentielle", "La Confort Plus", "Aucune"], "Les deux autres versions sont fabriquées sur commande."),
      v("Pourquoi oriente-t-on vers la Confort ?", ["Meilleur équilibre prix, équipement, autonomie, et la seule disponible tout de suite", "Parce que c’est la plus chère", "Parce qu’on n’a pas le droit de vendre les autres", "Parce qu’elle va à 80 km/h"], "Si le client veut une version sur commande, on respecte son choix."),
    ],
    "Quelle autonomie annoncez-vous pour la Confort ?": [
      v("« Elle fait combien de kilomètres avec une charge ? » Vous répondez…", ["Jusqu’à 70 km, selon la température, les côtes et la conduite", "50 km", "150 km", "Autant qu’on veut"], "On dit toujours « jusqu’à 70 km »."),
      v("Pourquoi dit-on « jusqu’à » 70 km ?", ["Parce que l’autonomie réelle dépend du froid, des côtes, du poids et de la conduite", "Pour cacher la vérité", "Parce qu’on ne sait pas", "Parce que c’est la loi"], "L’autonomie réelle varie : on reste honnête."),
    ],
    "Lequel de ces équipements n’est PAS sur l’Essentielle mais est sur la Confort ?": [
      v("Pour 2 000 € de plus que l’Essentielle, que gagne le client avec la Confort ?", ["Plus d’autonomie (jusqu’à 70 km au lieu de 15), chauffage, caméra et radar de recul, assistance en côte, radio Bluetooth, toit ouvrant, alarme…", "Rien de plus", "Une vitesse de 80 km/h", "Une deuxième batterie gratuite"], "Et il roule dans quelques semaines au lieu d’attendre 6 à 8 mois."),
      v("Un senior demande si la voiture est chauffée l’hiver. Vous répondez…", ["Oui, la Confort a le chauffage", "Non, aucune version", "Seulement en option à 1 000 €", "Je ne sais pas"], "Le chauffage fait partie de l’équipement de la Confort."),
    ],
    "Combien coûte la ligne « Carte grise » pour une nouvelle commande ?": [
      v("« C’est quoi, ces 150 € de carte grise ? » Que répondez-vous ?", ["Les démarches d’immatriculation faites pour lui et le certificat provisoire pour rouler tout de suite, dont 100 € de taxes", "La préparation de la voiture par un technicien", "Des frais offerts", "Une marge cachée"], "On explique ce que le client reçoit."),
      v("Un client demande qu’on lui offre les 150 € de carte grise. Vous…", ["Expliquez ce qu’ils comprennent : ce n’est ni offert ni négociable", "Les offrez", "Faites moitié prix", "Les retirez du total"], "Pas de remise : on explique la valeur du travail."),
    ],
    "Un client du 31 (Haute-Garonne) veut une Confort. Combien coûte la ligne « Livraison et préparation » ?": [
      v("Une cliente habite dans le Tarn (81). Quel est le total de la Confort ?", ["6 490 € (5 990 + 350 + 150)", "5 990 €", "5 789 €", "6 590 €"], "Un seul total partout en France métropolitaine : 6 490 €."),
      v("Un client habite dans le Lot (46) et veut une Confort. Combien coûte la ligne « Livraison et préparation » ?", ["350 €, comme partout en France métropolitaine", "690 €", "450 €", "890 €"], "Les zones (450, 690, 790, 890 €) ne valent plus que pour l’Essentielle."),
    ],
    "Un client habite à Paris (75) et veut une Confort. Quel est le total tout compris ?": [
      v("Un client du Rhône (69) veut la Confort. Quel total lui annoncer ?", ["6 490 €", "6 129 €", "6 229 €", "5 990 €"], "5 990 € + 350 € + 150 € = 6 490 €."),
      v("Un client du Nord (59) veut la Confort. Quel total lui annoncer ?", ["6 490 € (5 990 + 350 + 150)", "6 229 €", "7 229 €", "5 990 €"], "Le même total que partout en France métropolitaine : livraison et préparation 350 €, carte grise 150 €."),
    ],
    "Comment se recharge la voiture ?": [
      v("« Il faut installer une borne chez moi ? » Vous répondez…", ["Non : une prise électrique classique de la maison suffit, environ 6 heures, la nuit", "Oui, obligatoirement", "Oui, une borne à 2 000 €", "Il faut aller à la station-service"], "Branchée le soir, prête le matin."),
      v("Combien de temps dure une recharge de la Confort, commercialement ?", ["Environ 6 heures", "30 minutes", "24 heures", "3 jours"], "On dit toujours « environ 6 heures »."),
    ],
    "Un client demande une petite remise. Que répondez-vous ?": [
      v("« Vous me faites un geste si je réserve aujourd’hui ? » Vous répondez…", ["Le prix est déjà au plus juste grâce à la vente directe, sans intermédiaire", "Oui, 5 %", "Je vous offre la livraison", "Attendez les soldes"], "Pas de remise sans accord écrit de Mansour."),
      v("Pourquoi les prix de NeoDrive sont-ils bas ?", ["Vente directe de la marque au particulier, sans intermédiaire ni concession", "Parce que les voitures ont déjà roulé", "Parce qu’il n’y a pas de garantie", "Parce que c’est une promotion"], "Le client est le premier propriétaire de sa voiture neuve."),
    ],
    "Quand le client paie-t-il une Essentielle ?": [
      v("Un client réserve une Confort en stock. Doit-il payer quelque chose à la réservation ?", ["Non : il paie le jour de la livraison, par virement instantané, aucun acompte", "Oui, 30 %", "Oui, la moitié", "Oui, 1 000 €"], "La Confort se règle à la livraison, sans acompte."),
      v("Quelle est la règle de paiement de la Confort ?", ["Virement instantané le jour de la livraison, aucun acompte", "Chèque à la commande", "Carte bancaire sur le site", "Espèces au livreur"], "La Confort se règle à la livraison, par virement instantané."),
    ],
  },

  /* ───────────── Paiement, financement et livraison */
  paiement: {
    "Comment le client paie-t-il la Confort ?": [
      v("Un senior demande : « Je fais un chèque au livreur ? » Vous répondez…", ["Non : le paiement se fait par virement instantané le jour de la livraison, après avoir vu et essayé la voiture", "Oui, un chèque suffit", "Oui, en espèces aussi", "Par carte au livreur"], "Ni chèque, ni espèces, ni carte, aucun acompte."),
      v("À quel moment exact le client paie-t-il ?", ["Le jour de la livraison, après avoir vu et essayé la voiture", "À la réservation", "Une semaine avant", "Un mois après"], "Pour le client, c’est zéro risque."),
    ],
    "Quelles sont les 3 choses à faire par le client avant la livraison ?": [
      v("Pour que le virement passe le jour J, que conseillez-vous au client ?", ["Prévenir sa banque, ajouter le RIB en bénéficiaire quelques jours avant, vérifier son plafond de virement instantané", "Retirer de l’argent liquide", "Préparer un chèque de banque", "Rien"], "Sans ça, la banque peut bloquer le virement."),
      v("Pourquoi ajouter le RIB en bénéficiaire quelques jours avant ?", ["Selon les banques, cela peut prendre jusqu’à 48 h", "Pour payer un acompte", "Pour recevoir un cadeau", "Ce n’est pas utile"], "On prépare le paiement à l’avance."),
    ],
    "Un client veut payer en 10 fois. Que répondez-vous ?": [
      v("« Vous faites le paiement en 3 fois sans frais ? » Vous répondez…", ["NeoDrive ne fait pas de paiement en plusieurs fois ; il peut demander un crédit, par exemple à la Macif via la page Financement", "Oui, en 3 fois", "Oui, avec un acompte", "Non, et il n’y a aucune solution"], "On oriente vers un crédit, sans taux ni mensualité."),
      v("Un client à crédit demande : « Vous me livrez avant l’accord de la Macif ? » Vous…", ["Expliquez que sans accord du crédit, il n’y a pas de livraison", "Livrez quand même", "Lui demandez un acompte en garantie", "Faites le crédit vous-même"], "La livraison se programme quand le prêt est accepté et le virement prêt."),
    ],
    "Un client vous demande le taux du crédit. Que faites-vous ?": [
      v("« Ça me fera combien par mois avec la Macif ? » Vous…", ["Ne donnez ni taux ni mensualité : il fait sa demande à la Macif, qui lui répond", "Donnez une mensualité de tête", "Dites « 0 % »", "Inventez un chiffre rassurant"], "On ne donne jamais de taux ni de mensualité."),
      v("Quelle mention rappeler quand on parle de crédit ?", ["« Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager. »", "« Le crédit est gratuit. »", "« Vous êtes sûr d’être accepté. »", "Aucune"], "Mention obligatoire."),
    ],
    "Quelle phrase utiliser pour une voiture pas encore livrée ?": [
      v("Un client demande où est sa voiture en attendant la livraison. Vous répondez…", ["« Votre voiture est en cours de préparation. Nous vous appelons pour fixer le jour. »", "« Elle est dans notre entrepôt. »", "« Elle est sur un bateau. »", "« Je ne sais pas. »"], "On ne parle jamais d’entrepôt, de port ni de conteneur au client."),
      v("Lequel de ces mots ne dit-on jamais au client ?", ["« Entrepôt »", "« Préparation »", "« Livraison »", "« Garantie »"], "On dit « en cours de préparation »."),
    ],
    "Que fait le livreur à la remise ?": [
      v("Le jour de la livraison, qu’est-ce que le client reçoit ?", ["Le déchargement, la vérification avec lui et l’explication de la prise en main", "Une voiture laissée au bout de la rue", "Un colis à monter", "Rien, il doit venir la chercher"], "Livraison sur plateau jusqu’à sa porte."),
      v("Que doit prévoir le client pour la livraison ?", ["Être présent (ou une personne de confiance) avec un endroit facile d’accès pour décharger", "Une remorque", "Une borne de recharge", "Un chèque"], "La présence est vérifiée à la confirmation ferme."),
    ],
    "Un client commande la Confort cette semaine. Quand peut-il être livré ?": [
      v("« Vous pouvez me livrer samedi prochain, c’est sûr ? » Vous répondez…", ["La Confort est en stock, en général 1 à 4 semaines ; on ne promet pas de date ferme avant la confirmation du transporteur", "Oui, c’est garanti", "Non, 6 mois minimum", "On ne sait jamais"], "On appelle le client à l’avance pour fixer le jour et l’heure."),
      v("Qui annonce la date de livraison au client ?", ["Le commercial, quand la logistique la lui transmet après confirmation du transporteur", "Le client la choisit seul", "Hana, au hasard", "Personne"], "Pas de date ferme avant la confirmation."),
    ],
    "Quelle page du site envoyer au client avant sa livraison ?": [
      v("Un client a réservé et demande comment se préparer. Quelle page lui envoyer ?", ["« Préparer ma livraison » : paiement, prise en main, carte grise", "La page recrutement", "La page revendeur", "Aucune"], "5 minutes de lecture avant le jour J."),
      v("Où le client trouve-t-il le RIB de MK HOLDING ?", ["Il le reçoit quelques jours avant la livraison, et il figure sur la page « Préparer ma livraison »", "Par SMS d’un numéro inconnu", "Sur Leboncoin", "Il le demande au livreur"], "Un seul RIB : celui de MK HOLDING."),
    ],
  },
};

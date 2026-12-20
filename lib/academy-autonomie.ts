/**
 * NeoDrive Academy — deux modules ajoutés le 20/12/2026 à la demande du fondateur :
 * 1) « Démarrer en autonomie » : une nouvelle personne démarre sans prendre le temps du fondateur (un seul point de 20 minutes).
 * 2) « Le client qui a besoin d’un financement » : l’accompagner jusqu’à la réponse de l’organisme (consigne du 19/12/2026).
 * Sources : consignes du fondateur (strategie_journal du 19 et du 20/12/2026), lib/academy-fondateur.ts (mensualités),
 * app/financement (Macif), lib/academy-support.ts (rôle). Aucune donnée client, aucun taux ni mensualité.
 */
import type { Module } from "./academy";
import { CREDIT_WARNING } from "./neodrive-finance";

const AUTONOMIE_MODULE: Module = {
  key: "autonomie",
  audience: ["support", "logistique"],
  icon: "🚀",
  title: "Démarrer en autonomie : votre première semaine",
  summary: "Comment démarrer sans attendre le fondateur : où trouver chaque réponse, quoi faire jour par jour, ce que vous décidez seule, et comment préparer votre point de 20 minutes.",
  lessons: [
    {
      title: "La règle du jeu",
      text: [
        "Le fondateur livre les voitures, reçoit les conteneurs et dirige l’entreprise. Son temps est ce qui manque le plus à NeoDrive.",
        "Votre arrivée doit lui en rendre, pas lui en prendre. Tout ce qu’il faut pour démarrer est dans cet espace : la formation, les réponses officielles, les exercices, vos outils.",
        "Vous avez un point de 20 minutes avec lui à votre arrivée. Le reste du temps, vous avancez seule avec la méthode ci-dessous.",
      ],
    },
    {
      title: "Où trouver une réponse : 4 étapes, dans cet ordre",
      list: [
        "1. Le module « Les réponses officielles : tout ce que sait Hana » : prix, paiement, livraison, autonomie, batterie, SAV.",
        "2. Le bouton « ❓ Poser une question » sur la page d’accueil de la formation : l’assistant répond avec les règles de NeoDrive. S’il ne sait pas, il le dit et transmet la question au fondateur à votre place.",
        "3. La recherche dans vos outils : la fiche du client, l’historique, l’onglet Logistique.",
        "4. Seulement ensuite : votre liste de questions pour le fondateur (voir plus bas).",
      ],
    },
    {
      title: "Face à un client : quand vous ne savez pas",
      text: [
        "Vous n’inventez jamais. La phrase à dire : « Je n’ai pas cette information avec certitude, je vérifie et je vous rappelle. »",
        "Vous notez la question dans la fiche du client, avec une date de rappel. Vous cherchez la réponse avec les 4 étapes, puis vous rappelez le client à la date prévue.",
      ],
    },
    {
      title: "Votre première semaine, jour par jour",
      list: [
        "Jour 1 : ce module, puis le tronc commun 1 (le discours, les objections, le closing). Un entraînement aux objections avec l’IA. Vous ouvrez chaque onglet de votre espace pour savoir où sont les choses.",
        "Jour 2 : le tronc commun 2 et 3 (NeoDrive, le marché, la livraison, le client). Vos premières phrases dans « ✍️ Mon script de vente ».",
        "Jour 3 : la vente intensive (rappeler un client et conclure). Deux entraînements aux objections.",
        "Jour 4 : les modules de votre poste. Premières tâches réelles avec les fiches et les modèles validés.",
        "Jour 5 : révisions, fin des modules en retard, et votre bilan de la semaine dans le compte rendu.",
        "Chaque jour : le compte rendu de fin de journée, dans votre espace. C’est lui que le fondateur lit.",
      ],
    },
    {
      title: "Ce que vous décidez seule",
      list: [
        "L’ordre de vos tâches dans la journée, dans le respect des priorités de votre poste.",
        "Répondre à un client avec une réponse officielle ou un modèle validé, mot pour mot.",
        "Rappeler un client, noter le résultat, fixer la prochaine date de rappel.",
        "Demander un devis ou une information à un prestataire, sans engager NeoDrive.",
        "Signaler un problème d’outil dans « 💬 Retours et suggestions ».",
      ],
    },
    {
      title: "Ce qui demande l’accord du fondateur",
      list: [
        "Toute promesse à un client : date de livraison ferme, remise, remboursement, prise en charge d’une réparation.",
        "Tout nouveau message type envoyé à des clients.",
        "Toute commande ou dépense auprès d’un prestataire.",
        "Tout envoi d’un dossier de carte grise.",
        "Tout ce qui touche au prix des professionnels et des revendeurs.",
      ],
    },
    {
      title: "Vos questions au fondateur : une seule liste par jour",
      text: [
        "Vous ne lui écrivez pas à chaque question. Vous les notez au fil de la journée, puis vous envoyez une seule liste en fin de journée, dans votre compte rendu.",
        "Une bonne question est courte, dit ce que vous avez déjà cherché, et propose une réponse : « Client du 31 qui demande une livraison un dimanche. Je n’ai rien trouvé dans les réponses officielles. Je propose de lui répondre que nous livrons en semaine. D’accord ? »",
        "Il lui suffit alors de répondre « oui » ou de corriger en une ligne.",
      ],
    },
    {
      title: "Ce qui ne peut pas attendre le soir",
      list: [
        "Une livraison en cours qui est bloquée (client absent, voiture abîmée, paiement qui ne passe pas).",
        "Un client déjà livré dont la voiture est immobilisée.",
        "Dans ces deux cas seulement, vous prévenez le fondateur tout de suite, avec le nom du client, sa ville et le problème en une phrase.",
      ],
    },
    {
      title: "Préparer votre point de 20 minutes",
      list: [
        "Avant : le tronc commun est validé, vous avez fait au moins un entraînement aux objections, et vous avez ouvert tous vos onglets.",
        "Vous arrivez avec 5 questions au maximum, écrites, les plus importantes d’abord.",
        "Pendant : vous notez les réponses. Après : vous les écrivez dans votre compte rendu, pour ne pas les redemander.",
      ],
    },
  ],
  say: [
    "« Je n’ai pas cette information avec certitude, je vérifie et je vous rappelle. »",
    "Au fondateur, le soir : « 3 questions du jour. 1) … J’ai cherché dans les réponses officielles, rien. Je propose de répondre … D’accord ? »",
    "Au fondateur, en urgence : « Livraison bloquée : M. Durand, Albi, le virement instantané ne passe pas. »",
  ],
  never: [
    "Inventer une réponse pour ne pas déranger.",
    "Écrire au fondateur à chaque question dans la journée.",
    "Poser une question sans avoir cherché dans les réponses officielles et avec l’assistant.",
    "Promettre une date, une remise, un remboursement ou une réparation sans son accord.",
    "Attendre le soir pour signaler une livraison bloquée ou un client immobilisé.",
  ],
  quiz: [
    { q: "Un client vous pose une question dont vous ne connaissez pas la réponse. Que dites-vous ?", options: ["« Je n’ai pas cette information avec certitude, je vérifie et je vous rappelle. »", "Une réponse probable, pour ne pas perdre le client", "« Je ne sais pas », puis je raccroche", "« Appelez le fondateur »"], answer: 0, why: "On n’invente jamais : on vérifie, puis on rappelle à la date notée." },
    { q: "Où cherchez-vous une réponse en premier ?", options: ["Dans le module des réponses officielles", "J’écris tout de suite au fondateur", "Sur un forum Internet", "Je demande au client ce qu’il en pense"], answer: 0, why: "Les réponses officielles d’abord, puis l’assistant, puis vos outils, et seulement ensuite le fondateur." },
    { q: "L’assistant « Poser une question » ne connaît pas la réponse. Que se passe-t-il ?", options: ["Il le dit et transmet la question au fondateur", "Il invente une réponse", "Il faut appeler le fondateur tout de suite", "La question est perdue"], answer: 0, why: "L’assistant ne répond qu’avec les règles de NeoDrive ; le reste est transmis au fondateur." },
    { q: "Vous avez 4 questions pour le fondateur dans la journée. Comment les envoyez-vous ?", options: ["En une seule liste, le soir, dans mon compte rendu", "Une par une, au fil de la journée", "Par téléphone, à chaque fois", "Je ne les pose pas"], answer: 0, why: "Une seule liste par jour : il répond en quelques lignes." },
    { q: "Quelle question est la mieux posée ?", options: ["« Client qui veut une livraison un dimanche. Rien trouvé dans les réponses officielles. Je propose de répondre que nous livrons en semaine. D’accord ? »", "« Qu’est-ce que je dis au client ? »", "« Vous pouvez m’appeler ? »", "« J’ai un problème. »"], answer: 0, why: "Courte, avec ce que vous avez cherché et une proposition : il répond par oui ou corrige." },
    { q: "Laquelle de ces situations ne peut pas attendre le soir ?", options: ["Une livraison en cours bloquée", "Une question sur la couleur d’une voiture", "Une idée de nouveau message", "Un doute sur un module de formation"], answer: 0, why: "Livraison bloquée ou client livré immobilisé : on prévient tout de suite." },
    { q: "Un client vous demande une remise. Que faites-vous ?", options: ["Je ne promets rien : toute remise demande l’accord du fondateur", "J’accorde 100 € pour conclure", "Je promets une remise à la livraison", "Je lui dis de négocier avec le livreur"], answer: 0, why: "Aucune promesse (remise, date, remboursement, réparation) sans son accord." },
    { q: "Que pouvez-vous décider seule ?", options: ["Rappeler un client, noter le résultat et fixer la prochaine date", "Envoyer un nouveau message type à tous les clients", "Passer une commande à un transporteur", "Envoyer un dossier de carte grise"], answer: 0, why: "Le suivi des clients est à vous ; messages types, dépenses et cartes grises demandent son accord." },
    { q: "Que préparez-vous pour votre point de 20 minutes ?", options: ["5 questions au maximum, écrites, les plus importantes d’abord", "Rien, le fondateur explique tout", "Toutes les questions qui me passent par la tête", "Une présentation de mon parcours"], answer: 0, why: "20 minutes passent vite : cinq questions préparées, pas plus." },
    { q: "Que lit le fondateur chaque jour pour suivre votre travail ?", options: ["Mon compte rendu de fin de journée", "Mes messages WhatsApp personnels", "Rien", "Mon historique de navigation"], answer: 0, why: "Le compte rendu de fin de journée, dans votre espace, est le lien avec lui." },
  ],
};

const FINANCEMENT_MODULE: Module = {
  key: "financement-suivi",
  audience: ["support", "logistique"],
  icon: "💶",
  title: "Le client qui a besoin d’un financement : l’accompagner jusqu’au bout",
  summary: "Beaucoup de clients demandent à payer en plusieurs fois et presque aucun ne va au bout. Votre rôle : les suivre pas à pas jusqu’à la réponse de l’organisme, et trouver de nouveaux partenaires de crédit.",
  lessons: [
    {
      title: "Pourquoi ce module",
      text: [
        "Près d’un client sur cinq qui nous écrit parle de crédit ou de paiement en plusieurs fois. Presque aucun ne réserve.",
        "Ces clients veulent la voiture. Ce qui les arrête, c’est la démarche : ils ne savent pas qui appeler, quoi dire, quels papiers fournir. Laissés seuls, ils abandonnent.",
        "Consigne du fondateur (19/12/2026) : ces clients sont suivis de près, jusqu’à la réponse de l’organisme.",
      ],
    },
    {
      title: "Ce que NeoDrive fait, et ne fait pas",
      list: [
        "NeoDrive ne fait pas de paiement en plusieurs fois. Le crédit vient d’un organisme : la banque du client, ou par exemple la Macif.",
        "L’organisme est indépendant de NeoDrive. C’est lui qui accepte ou refuse, et il traite directement avec le client.",
        "NeoDrive ne reçoit pas la réponse : il faut la demander au client.",
        "Une fois le prêt versé sur le compte du client, il règle sa voiture par virement instantané le jour de la livraison, comme tous les clients.",
      ],
    },
    {
      title: "Les 5 étapes du suivi",
      list: [
        "1. Repérer : le client parle de crédit, de mensualités, de « payer en plusieurs fois », de budget serré. Vous le notez dans sa fiche : « Frein : financement ».",
        "2. Expliquer : le crédit passe par un organisme, vous allez l’aider à faire la démarche. Vous faites avec lui la simulation sur la page Financement du site.",
        "3. Orienter : il appelle sa banque, ou la Macif au numéro affiché sur la page Financement, et demande un prêt pour l’achat d’un véhicule. Vous lui dites quoi demander et quels papiers préparer (pièce d’identité, justificatif de domicile, justificatifs de revenus : la liste exacte est donnée par l’organisme).",
        "4. Suivre : vous fixez une date de rappel, 2 jours plus tard. « Avez-vous pu les joindre ? Qu’ont-ils répondu ? Que vous manque-t-il ? »",
        "5. Conclure : crédit accepté, vous envoyez le lien de réservation. Crédit refusé, vous proposez un autre organisme de la liste des partenaires, ou sa propre banque.",
      ],
    },
    {
      title: "Aider sans faire à sa place",
      list: [
        "Vous pouvez : expliquer la démarche, faire la simulation avec lui, lui donner le numéro, lui dire quoi demander, le rappeler pour savoir où il en est.",
        "Vous pouvez appeler un organisme pour demander comment fonctionne son offre, sans donner le nom ni les informations d’un client.",
        "Vous ne faites jamais la demande de crédit à la place du client, vous ne remplissez pas son dossier, vous ne signez rien pour lui.",
        "Vous ne demandez jamais ses revenus, ses relevés ou ses codes : ces informations vont du client à l’organisme, pas à NeoDrive.",
      ],
    },
    {
      title: "Ce que vous ne dites jamais",
      list: [
        "Un taux ou une mensualité de mémoire : la mensualité exacte s’affiche dans la simulation, et c’est l’organisme qui la confirme.",
        "« Votre crédit sera accepté » : personne ne peut le promettre.",
        "« On peut payer en 3 ou 4 fois chez nous » : c’est faux.",
        `La mention à rappeler à chaque fois : « ${CREDIT_WARNING} »`,
      ],
    },
    {
      title: "Trouver de nouveaux partenaires de crédit",
      text: [
        "Dans l’onglet Logistique, rubrique Prestataires, cherchez « financement » : la liste des organismes à contacter y est, avec les questions à poser.",
        "À chaque organisme, les 5 questions :",
      ],
      list: [
        "1. Financez-vous une voiture sans permis électrique neuve, entre 5 000 et 6 500 €, pour un particulier ?",
        "2. Avez-vous une offre pour les vendeurs partenaires, avec une réponse en 24 à 48 heures ?",
        "3. Quelles sont les conditions pour le client : durée, apport, pièces demandées ?",
        "4. Y a-t-il des frais ou une commission pour NeoDrive ?",
        "5. Le nom, l’e-mail et la ligne directe du conseiller chargé des professionnels.",
        "Vous notez chaque réponse dans la fiche du prestataire. Vous ne signez rien et vous n’engagez pas NeoDrive : la décision d’un partenariat revient au fondateur.",
      ],
    },
    {
      title: "Votre objectif",
      list: [
        "Chaque client « financement » a une date de rappel dans sa fiche : aucun n’est laissé sans suite.",
        "Chaque semaine, dans votre compte rendu : combien de clients suivis, combien ont appelé un organisme, combien acceptés, combien refusés.",
        "Chaque semaine : au moins deux organismes de la liste contactés, réponses notées.",
      ],
    },
  ],
  say: [
    "« Beaucoup de nos clients passent par un crédit. Je vous explique la démarche, et je vous rappelle dans deux jours pour voir où vous en êtes. »",
    "« On fait la simulation ensemble sur notre page Financement ? Vous verrez la mensualité exacte. »",
    "« C’est l’organisme qui décide, et il vous répond directement. Dès que vous avez sa réponse, dites-le-moi et je vous envoie le lien de réservation. »",
    `« ${CREDIT_WARNING} »`,
  ],
  never: [
    "Donner un taux ou une mensualité de mémoire.",
    "Promettre que le crédit sera accepté.",
    "Dire que NeoDrive fait le paiement en plusieurs fois.",
    "Faire la demande, remplir le dossier ou signer à la place du client.",
    "Demander au client ses revenus, ses relevés ou ses codes.",
    "Laisser un client « financement » sans date de rappel.",
  ],
  quiz: [
    { q: "Un client dit : « Je ne peux pas payer d’un coup. » Que faites-vous ?", options: ["Je lui explique le crédit par un organisme, on fait la simulation ensemble et je fixe un rappel", "Je lui dis que c’est impossible", "Je lui propose de payer en 4 fois chez NeoDrive", "Je lui donne une mensualité de mémoire"], answer: 0, why: "Le crédit passe par un organisme ; vous accompagnez la démarche et vous suivez." },
    { q: "Qui accepte ou refuse le crédit ?", options: ["L’organisme de crédit, directement avec le client", "NeoDrive", "Le fondateur", "La personne qui suit le client"], answer: 0, why: "L’organisme est indépendant de NeoDrive et décide seul." },
    { q: "Comment savez-vous si le crédit du client est accepté ?", options: ["Je le demande au client : NeoDrive ne reçoit pas la réponse", "L’organisme m’écrit", "C’est affiché dans le CRM automatiquement", "Je le devine"], answer: 0, why: "L’organisme répond au client, pas à NeoDrive : d’où le rappel." },
    { q: "Le client vous demande de remplir sa demande de crédit à sa place. Vous…", options: ["Refusez gentiment et lui expliquez chaque étape", "La remplissez pour gagner du temps", "Lui demandez ses relevés bancaires", "Signez pour lui"], answer: 0, why: "On aide, on ne fait jamais la demande à la place du client." },
    { q: "Quand rappelez-vous un client à qui vous avez expliqué la démarche ?", options: ["Deux jours plus tard, à la date notée dans sa fiche", "Jamais, c’est à lui de revenir", "Dans un mois", "Dix fois par jour"], answer: 0, why: "Sans rappel, le client abandonne : la date est dans la fiche." },
    { q: "Le crédit est refusé. Que proposez-vous ?", options: ["Un autre organisme de la liste des partenaires, ou sa propre banque", "Rien, le dossier est fermé", "Un paiement en espèces", "Une remise"], answer: 0, why: "Un refus d’un organisme n’est pas un refus de tous." },
    { q: "Le crédit est accepté. Comment le client paie-t-il sa voiture ?", options: ["Par virement instantané le jour de la livraison, comme tous les clients", "L’organisme paie NeoDrive directement, toujours", "Par chèque", "En espèces"], answer: 0, why: "Le prêt est versé au client, qui règle par virement instantané à la livraison." },
    { q: "Où est la liste des organismes de crédit à contacter ?", options: ["Onglet Logistique, rubrique Prestataires, recherche « financement »", "Dans mes notes personnelles", "Sur Leboncoin", "Elle n’existe pas"], answer: 0, why: "La liste et les 5 questions à poser sont dans les prestataires." },
    { q: "Un organisme vous propose de signer un partenariat. Vous…", options: ["Notez sa proposition : la décision revient au fondateur", "Signez tout de suite", "Refusez sans noter", "Donnez les coordonnées de nos clients"], answer: 0, why: "Vous ne signez rien et vous n’engagez pas NeoDrive." },
    { q: "Quelle phrase rappelez-vous à chaque client qui parle de crédit ?", options: [`« ${CREDIT_WARNING} »`, "« Votre crédit sera accepté. »", "« Le taux est de 3 %. »", "« C’est sans risque. »"], answer: 0, why: "C’est la mention à rappeler à chaque fois ; ni taux, ni promesse d’acceptation." },
  ],
};

export const AUTONOMIE_MODULES: Module[] = [AUTONOMIE_MODULE, FINANCEMENT_MODULE];

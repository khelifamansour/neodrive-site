/**
 * NeoDrive Academy : exercices guidés « comme dans l'outil » (règle du fondateur, 21/12/2026).
 * Chaque exercice montre un extrait de l'espace de travail (un écran, ses vrais boutons) et demande de cliquer au bon endroit.
 * Tout se passe dans la page de formation : rien n'est envoyé, rien n'est enregistré dans les dossiers.
 * But : qu'une nouvelle personne commence seule, guidée par le système, sans attendre le fondateur.
 * Aucune donnée client : les situations sont inventées.
 */
import type { Track } from "./academy";

export type PracticeStep = {
  /** Nom de l'écran imité (ex. « Messagerie »). */
  screen: string;
  /** Ce que l'écran affiche (message reçu, phrase du client, réponse d'un prestataire). */
  lines: string[];
  /** La consigne. */
  ask: string;
  /** Les boutons de l'extrait (libellés de l'outil quand ils existent). */
  buttons: string[];
  /** Indice du bon bouton. */
  good: number;
  /** Explication affichée quand c'est juste. */
  ok: string;
  /** Aide affichée quand c'est faux. */
  hint: string;
};
export type Practice = { key: string; tracks: Track[]; icon: string; title: string; intro: string; minutes: number; steps: PracticeStep[]; after: string };

const ALL: Track[] = ["closer", "support", "pros", "logistique"];

export const PRACTICES: Practice[] = [
  {
    key: "reserver-site", tracks: ALL, icon: "🛒", title: "Réserver sur le site, comme un client", minutes: 6,
    intro: "Avant d'appeler, mettez-vous à la place du client. Ouvrez d'abord le site dans un autre onglet (https://www.easydrive-auto.fr , puis le catalogue et « Réserver »), regardez les modèles et les prix, puis faites cet exercice. Ici, rien n'est envoyé.",
    steps: [
      { screen: "Site · le catalogue", lines: ["Essentielle : 3 990 €, sur commande, 6 à 8 mois, payée à la commande.", "Confort : 5 990 €, en stock, livrée en 1 à 4 semaines.", "Confort Plus : 6 990 €, sur commande."], ask: "Le client veut sa voiture le mois prochain. Quel modèle lui proposez-vous ?", buttons: ["Essentielle, parce qu'elle est la moins chère", "Confort : elle est en stock et bien équipée", "Confort Plus, parce qu'elle est la plus chère"], good: 1, ok: "La Confort est le modèle recommandé : en stock, livrée en 1 à 4 semaines. L'Essentielle est le prix d'appel, mais elle se commande et arrive en 6 à 8 mois.", hint: "Il la veut le mois prochain : une seule est en stock." },
      { screen: "Formulaire de réservation · le prix", lines: ["Modèle : Confort, 5 990 €", "Livraison et préparation : 350 €", "Carte grise : 150 €"], ask: "Quel est le prix tout compris à annoncer au client ?", buttons: ["5 990 €", "6 340 €", "6 490 €"], good: 2, ok: "5 990 + 350 + 150 = 6 490 €. On annonce toujours le total tout compris : le client ne doit avoir aucune surprise ensuite.", hint: "Il faut additionner les trois lignes." },
      { screen: "Formulaire de réservation · livraison et préparation", lines: ["Le client : « C'est quoi, ces 350 € ? »"], ask: "Que répondez-vous ?", buttons: ["« Ce sont des frais de dossier. »", "« C'est la livraison jusqu'à votre porte et la préparation de la voiture par un technicien avant de vous la remettre. »", "« Je ne sais pas, c'est écrit comme ça. »"], good: 1, ok: "Les 350 € couvrent la livraison et la préparation de la voiture. C'est le même prix partout en France métropolitaine, pour la Confort et la Confort Plus. La carte grise est une ligne à part : 150 €.", hint: "Deux choses sont comprises : le transport jusqu'à chez lui et un travail fait sur la voiture avant qu'elle parte." },
      { screen: "Formulaire de réservation · une autre région", lines: ["Modèle : Confort, 5 990 €", "Livraison et préparation : 350 €", "Carte grise : 150 €"], ask: "Ce client habite à l'autre bout de la France métropolitaine. Quel est le total ici ?", buttons: ["6 490 €", "6 229 €", "6 990 €"], good: 0, ok: "5 990 + 350 + 150 = 6 490 €. Depuis le 24 décembre 2026, le total d'une Confort est le même partout en France métropolitaine. Les prix de livraison selon la région ne valent plus que pour l'Essentielle.", hint: "Le total d'une Confort ne dépend plus de la région." },
      { screen: "Formulaire de réservation · envoyer", lines: ["Le client hésite : « Si je réserve, je dois payer tout de suite ? »"], ask: "Que répondez-vous pour une Confort ?", buttons: ["« Oui, il faut verser un acompte. »", "« Non. Réserver ne coûte rien : vous réglez à la livraison, après avoir vu et essayé la voiture. »", "« Oui, la totalité par carte bancaire. »"], good: 1, ok: "Pour la Confort, aucun acompte : la réservation ne coûte rien et le client règle à la livraison, après avoir vu et essayé la voiture.", hint: "C'est l'argument le plus rassurant que vous ayez : le client ne paie rien avant de voir la voiture." },
      { screen: "Le jour de la livraison", lines: ["Le client : « Je peux vous faire un chèque ? Ou payer en espèces ? »"], ask: "Que répondez-vous ?", buttons: ["« Oui, comme vous voulez. »", "« Le règlement se fait par virement instantané, le jour de la livraison. Pas de chèque, pas d'espèces, pas de carte. »", "« Par carte bancaire uniquement. »"], good: 1, ok: "Un seul moyen de paiement : le virement instantané, à la livraison. Conseillez au client de vérifier le plafond de virement de sa banque avant le jour J.", hint: "Il n'y a qu'un moyen de paiement accepté." },
    ],
    after: "Vous savez maintenant ce que le client voit et ce qu'il paie : 5 990 € la Confort, 350 € de livraison et préparation, 150 € de carte grise, soit 6 490 € partout en France métropolitaine. Ces chiffres reviendront à chaque appel.",
  },
  {
    key: "ou-noter", tracks: ALL, icon: "🧭", title: "Où je trouve, où je note", minutes: 4,
    intro: "Votre espace a deux présentations, à choisir tout en haut : « 🏠 Accueil » (de grandes cases, une chose à la fois, et un bouton pour revenir) et « 📋 Mode développé » (tout sur une page). Commencez par l'accueil simple. Le premier réflexe à prendre : chaque information a une seule place. Si elle est notée au bon endroit, le travail continue même quand vous n'êtes pas là.",
    steps: [
      { screen: "Votre espace · le matin", lines: ["Vous venez de vous connecter. Plusieurs onglets sont devant vous."], ask: "Par quoi commencez-vous votre journée ?", buttons: ["📝 NeoDrive Academy, sans regarder le reste", "📅 Ma journée, puis la messagerie", "Je cherche un collègue pour lui demander quoi faire"], good: 1, ok: "« Ma journée » donne vos repères du jour, la messagerie donne ce qui est arrivé pour vous. Ensuite seulement, la formation ou les appels.", hint: "Le système vous dit quoi faire : regardez d'abord votre journée et vos messages." },
      { screen: "Fiche client · après un appel", lines: ["Vous venez de raccrocher avec un client."], ask: "Où notez-vous ce qu'il a dit ?", buttons: ["Sur un papier, pour plus tard", "Dans la fiche du client : résultat de l'appel et note", "Dans un message WhatsApp personnel"], good: 1, ok: "Le résultat et la note vont dans la fiche du client, tout de suite. C'est ce que la personne suivante lira.", hint: "Une information qui n'est pas dans la fiche du client n'existe pas pour l'équipe." },
      { screen: "Outil · quelque chose ne marche pas", lines: ["Un bouton affiche une erreur, ou une page vous semble compliquée."], ask: "Que faites-vous ?", buttons: ["Je laisse tomber", "💬 Mes remarques sur le CRM : j'écris où j'étais et ce que je faisais", "J'attends que quelqu'un s'en aperçoive"], good: 1, ok: "Vos remarques sont lues et servent à corriger l'outil. Dites où vous étiez et ce que vous faisiez.", hint: "Il y a un endroit prévu pour cela, toujours en haut de votre espace." },
      { screen: "Fiche client · il faut l'aide d'un autre service", lines: ["Le client a une demande qui ne relève pas de vous (par exemple une date de livraison)."], ask: "Comment passez-vous l'information ?", buttons: ["Je demande le numéro personnel d'un collègue", "➡️ Passer à… : je choisis le service et j'écris la demande", "Je donne au client le numéro d'un collègue"], good: 1, ok: "On transmet par le système, à un service, jamais à une personne. Chacun travaille de façon indépendante et la demande reste tracée.", hint: "On ne s'échange pas de contacts personnels : la demande passe par le système, vers un service." },
      { screen: "Un client vous pose une question technique", lines: ["« Elle pèse combien exactement, la voiture ? »", "Vous n'avez pas la réponse sous les yeux."], ask: "Que répondez-vous ?", buttons: ["Un chiffre qui vous semble logique", "« Je vérifie et je vous rappelle », puis ❓ Poser une question dans la formation", "« Je ne sais pas », et vous raccrochez"], good: 1, ok: "On n'invente jamais une caractéristique. On vérifie, puis on rappelle le client avec la bonne réponse.", hint: "Une réponse inventée coûte une vente ou crée un litige. Il y a un bouton pour poser la question." },
    ],
    after: "Vous connaissez les cinq places : ma journée, la messagerie, la fiche du client, « Passer à… » et vos remarques.",
  },
  {
    key: "apres-appel", tracks: ALL, icon: "📞", title: "Après un appel : le bon résultat en un clic", minutes: 4,
    intro: "Après chaque appel, un clic sur le bon résultat. C'est ce qui range le client au bon endroit et prépare le rappel suivant.",
    steps: [
      { screen: "Fiche client · client d'exemple, Lyon", lines: ["Le client : « Ça m'intéresse, j'en parle à ma femme ce week-end. »"], ask: "Quel résultat choisissez-vous ?", buttons: ["🟢 Intéressé", "🟡 Réfléchit", "📵 Pas répondu", "❌ Pas intéressé"], good: 1, ok: "Il réfléchit : le client sera à rappeler. Ajoutez dans la note ce qui le fait hésiter et quand le rappeler (ici, lundi).", hint: "Il ne dit pas non, mais il ne dit pas oui non plus : il veut en parler chez lui." },
      { screen: "Fiche client · client d'exemple, Nantes", lines: ["Ça sonne, puis la messagerie. Vous laissez un message vocal court."], ask: "Quel résultat choisissez-vous ?", buttons: ["📭 Messagerie, message vocal laissé", "❌ Mauvais numéro", "🙅 Pas intéressé", "✅ Le client a réservé / confirmé"], good: 0, ok: "Messagerie avec message laissé. Le client reste dans votre liste pour un nouvel essai, à une autre heure.", hint: "Le numéro est bon et le client n'a rien refusé : il n'a simplement pas décroché." },
      { screen: "Fiche client · client d'exemple, Lille", lines: ["Le client : « Je la veux, mais il me faut un crédit. »"], ask: "Que faites-vous ?", buttons: ["Je lui promets que le crédit sera accepté", "Je note la demande de financement dans la fiche et je le suis jusqu'à la réponse de l'organisme", "Je lui dis de rappeler quand il aura l'argent"], good: 1, ok: "On ne promet jamais un accord de crédit : c'est l'organisme qui décide. On note, on accompagne, on relance.", hint: "Ce client veut acheter. On ne le laisse pas partir, mais on ne promet pas à la place de la banque." },
      { screen: "Fiche client · client d'exemple, Toulouse", lines: ["Le client : « Je l'ai déjà achetée chez un autre. »"], ask: "Quel résultat choisissez-vous ?", buttons: ["🛒 Déjà acheté ailleurs", "🟡 Réfléchit", "📵 Pas répondu"], good: 0, ok: "Déjà acheté ailleurs : il sort des relances. Si vous le pouvez, notez chez qui et à quel prix, c'est utile.", hint: "Ce client ne doit plus être relancé : il faut le résultat qui le sort de la liste." },
      { screen: "Fiche client · client d'exemple, Rennes", lines: ["Le client : « Rappelez-moi jeudi après 18 heures. »"], ask: "Que faites-vous ?", buttons: ["⏰ Rappeler plus tard, avec la date et l'heure dans l'agenda", "Je m'en souviendrai", "🙅 Pas intéressé"], good: 0, ok: "Le rappel va dans l'agenda avec le jour et l'heure. Le système vous le rappellera le moment venu.", hint: "Il a donné un jour et une heure : cela doit être écrit quelque part qui vous le rappellera." },
    ],
    after: "Un appel, un résultat, une note. Vous pouvez commencer vos premiers appels.",
  },
  {
    key: "resa-livraison", tracks: ["logistique", "support"], icon: "🚚", title: "Une réservation arrive : organiser la livraison", minutes: 6,
    intro: "Une nouvelle commande vient d'arriver. Voici le chemin complet, de l'alerte jusqu'au transporteur retenu.",
    steps: [
      { screen: "Messagerie", lines: ["🚚 Nouvelle réservation à livrer : 69003 Lyon", "Une voiture est à livrer. Aucun transporteur n'est encore choisi."], ask: "Que faites-vous en premier ?", buttons: ["✓ J'ai lu, et je passe à autre chose", "J'ouvre Logistique › 📨 Cotations pour demander des prix", "J'appelle le client pour lui promettre une date"], good: 1, ok: "On demande des prix tout de suite : l'urgence coûte cher. Et on ne promet jamais une date au client avant qu'un transporteur l'ait confirmée.", hint: "Pas de date promise sans transporteur. La première chose à obtenir, ce sont des prix." },
      { screen: "Cotations · 1. Le besoin", lines: ["Une case : « En une phrase : 3 voitures de Gennevilliers vers Grenoble avant le 31 décembre »"], ask: "Comment remplissez-vous la demande le plus vite ?", buttons: ["✨ Remplir pour moi, après avoir écrit « 1 voiture de Gennevilliers vers Lyon »", "Je rédige un long e-mail à la main", "J'envoie sans rien remplir"], good: 0, ok: "Une phrase suffit : le système remplit les cases. Vous vérifiez le départ, l'arrivée, le nombre de voitures et la date.", hint: "Le formulaire sait lire une phrase simple." },
      { screen: "Cotations · 3. Envoyer", lines: ["Le message est prêt. Il commence par « MERCI DE RÉPONDRE À TOUS »."], ask: "Qu'est-ce qui ne doit jamais figurer dans ce message ?", buttons: ["La ville de livraison", "Le nom et l'adresse du client", "Le nombre de voitures"], good: 1, ok: "Le transporteur reçoit la ville, jamais le nom ni l'adresse. L'adresse exacte ne va qu'au transporteur retenu, au moment de la livraison.", hint: "Le transporteur a besoin de savoir où et combien, pas qui." },
      { screen: "Cotations · réponses reçues", lines: ["Prestataire A : 420 € HT par voiture, tout compris, sous 5 jours.", "Prestataire B : 390 € HT par voiture, plus 8 % de surcharge gazole, sous 10 jours."], ask: "Quel est le vrai prix du prestataire B ?", buttons: ["390 € HT", "421,20 € HT", "398 € HT"], good: 1, ok: "390 € plus 8 % = 421,20 € HT. B paraît moins cher, mais il est un peu plus cher que A et deux fois plus lent. On note 421,20 avec « ✏️ Noter le prix ».", hint: "Il faut ajouter le supplément : 390 × 1,08." },
      { screen: "Cotations · un prestataire ne répond pas", lines: ["Prestataire D : en attente de réponse depuis deux jours.", "Un bouton vert affiche son numéro."], ask: "Que faites-vous ?", buttons: ["J'attends une semaine de plus", "📞 Je l'appelle, puis 🔔 Relancer les silencieux", "Je le supprime de la liste"], good: 1, ok: "Un appel obtient souvent le prix en deux minutes. La relance par e-mail part ensuite d'un clic, une seule fois par prestataire.", hint: "Le téléphone va plus vite que l'e-mail : le numéro est sur la ligne." },
      { screen: "Cotations · décision", lines: ["Vous cliquez sur « ✅ Retenir » pour le prestataire A."], ask: "Que se passe-t-il ensuite ?", buttons: ["Je confirme la date au transporteur et au client immédiatement", "Mansour valide le choix, puis la date est confirmée", "Rien, c'est terminé"], good: 1, ok: "Votre choix est enregistré « à valider ». Après l'accord de Mansour, on fixe la date avec le transporteur, puis seulement on la donne au client.", hint: "Vous proposez, le responsable valide, ensuite on confirme." },
    ],
    after: "Passez maintenant à la pratique dans l'outil : Logistique › 📨 Cotations › « 🎓 S'entraîner ». Rien ne part, et le corrigé s'affiche.",
  },
  {
    key: "mail-prestataire", tracks: ["logistique", "support"], icon: "✉️", title: "Écrire à un prestataire et noter sa réponse", minutes: 4,
    intro: "Vous écrivez aux prestataires depuis votre messagerie. Vous n'avez besoin d'aucune adresse personnelle : le système s'occupe des copies et des réponses.",
    steps: [
      { screen: "Messagerie", lines: ["Vous devez demander une information à un transporteur."], ask: "Sur quel bouton cliquez-vous ?", buttons: ["✉️ Écrire un mail", "✓ Tout marquer comme lu", "📝 Ouvrir la fiche du client"], good: 0, ok: "« Écrire un mail » ouvre le formulaire : vous choisissez le prestataire dans la liste, l'objet, le texte.", hint: "Il y a un bouton fait pour cela en haut de la messagerie." },
      { screen: "Messagerie · nouveau mail", lines: ["Le formulaire est ouvert. Vous avez choisi le prestataire."], ask: "Devez-vous ajouter Mansour en copie et écrire « merci de répondre à tous » ?", buttons: ["Oui, à la main, à chaque fois", "Non : le système le fait tout seul sur chaque mail", "Non, ce n'est pas utile"], good: 1, ok: "Chaque mail part avec le responsable en copie et « MERCI DE RÉPONDRE À TOUS » en tête. Vous n'avez rien à ajouter.", hint: "C'est une règle de l'entreprise, donc le système l'applique pour vous." },
      { screen: "Messagerie · deux jours plus tard", lines: ["Le prestataire a répondu à votre mail."], ask: "Où lisez-vous sa réponse ?", buttons: ["Dans ma boîte e-mail personnelle", "Dans ma messagerie, ici", "Je dois la demander à Mansour"], good: 1, ok: "La réponse revient dans votre messagerie. Mansour la reçoit aussi, puisqu'il est en copie.", hint: "Vous n'utilisez jamais votre boîte personnelle : tout revient dans l'espace." },
      { screen: "Logistique › Prestataires & tarifs · fiche d'un transporteur", lines: ["Au téléphone, il vous annonce : « 450 € HT par voiture pour la Bretagne. »"], ask: "Où rangez-vous ce prix ?", buttons: ["➕ Tarif / devis reçu", "➕ Contact", "Nulle part, je m'en souviendrai"], good: 0, ok: "Un prix va dans les tarifs de la fiche, avec la date et les conditions. Il servira à comparer la prochaine fois.", hint: "C'est un prix : il a sa case sur la fiche du prestataire." },
      { screen: "Logistique › Prestataires & tarifs · fiche d'un transporteur", lines: ["Il ajoute : « Notre exploitation est fermée du 24 décembre au 2 janvier. »"], ask: "Où notez-vous cette information ?", buttons: ["➕ Note au journal", "➕ Tarif", "Dans un SMS à un collègue"], good: 0, ok: "Tout échange utile va au journal de la fiche. La personne suivante saura pourquoi il ne répond pas pendant les fêtes.", hint: "Ce n'est pas un prix, c'est un fait à retenir sur ce prestataire." },
    ],
    after: "Un mail depuis la messagerie, la réponse au même endroit, le prix dans les tarifs, le reste au journal.",
  },
  {
    key: "financement-agence", tracks: ["support", "logistique"], icon: "🏦", title: "Appeler une agence pour le crédit d'un client", minutes: 5,
    intro: "Beaucoup de clients ont besoin d'un crédit. Votre but : savoir quelles agences prêtent pour une voiture sans permis, et le noter pour que tout le monde en profite.",
    steps: [
      { screen: "Logistique › Prestataires & tarifs", lines: ["Vous cherchez une agence à appeler."], ask: "Comment trouvez-vous la liste ?", buttons: ["Je cherche « financement » dans les prestataires", "Je cherche sur Internet au hasard", "Je demande à un collègue"], good: 0, ok: "Les organismes et les agences locales sont déjà rangés dans la catégorie « financement », avec le téléphone et la question à poser.", hint: "La liste existe déjà dans l'outil, avec les numéros." },
      { screen: "Au téléphone avec une agence", lines: ["Le conseiller décroche."], ask: "Quelle question posez-vous ?", buttons: ["« Vous faites des crédits ? »", "« Votre crédit auto finance-t-il un quadricycle léger électrique neuf, 5 000 à 6 500 €, sur bon de commande ? Faut-il être client chez vous ? »", "« Pouvez-vous garantir un accord à nos clients ? »"], good: 1, ok: "Une question précise donne une réponse utile : le type de véhicule, le montant, le document demandé, et s'il faut être client ou sociétaire.", hint: "Plus la question est précise, plus la réponse sert. Et personne ne garantit un accord." },
      { screen: "Au téléphone avec une agence", lines: ["Le conseiller : « Notre prêt auto ne couvre pas les voitures sans permis. »"], ask: "Que répondez-vous ?", buttons: ["« Très bien, au revoir. »", "« Et avec un prêt personnel, est-ce possible ? À quelles conditions ? »", "« Vous avez tort, c'est une voiture. »"], good: 1, ok: "Beaucoup d'organismes refusent en prêt auto mais acceptent en prêt personnel. C'est la bonne question de rebond.", hint: "Un refus sur un produit n'est pas un refus sur tout : il existe un autre type de prêt." },
      { screen: "Fiche de l'agence", lines: ["Vous avez la réponse : prêt personnel possible, réponse sous 48 heures, il faut être client."], ask: "Où la notez-vous ?", buttons: ["➕ Note au journal, sur la fiche de l'agence", "Dans ma tête", "Dans la fiche d'un client au hasard"], good: 0, ok: "La réponse va sur la fiche de l'agence. Le prochain client de cette ville en profitera sans nouvel appel.", hint: "L'information concerne l'agence, pas un client en particulier." },
      { screen: "Au téléphone avec un client", lines: ["Le client : « Donc mon crédit va passer ? »"], ask: "Que répondez-vous ?", buttons: ["« Oui, c'est sûr. »", "« C'est l'organisme qui décide. Je vous indique où faire la demande et je vous suis jusqu'à la réponse. »", "« Non, probablement pas. »"], good: 1, ok: "On ne promet ni un accord ni un refus. On indique où demander, on aide à préparer le dossier et on relance.", hint: "Ni promesse ni découragement : ce n'est pas nous qui décidons." },
    ],
    after: "Vous pouvez commencer les appels aux agences : la liste est dans les prestataires, catégorie « financement ».",
  },
];

/** Exercices proposés à un parcours, dans l'ordre. */
export const practicesFor = (track: Track) => PRACTICES.filter(p => p.tracks.includes(track));
export const findPractice = (key: string) => PRACTICES.find(p => p.key === key);

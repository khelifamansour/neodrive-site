/**
 * NeoDrive Academy : contenu de la formation (leçons, phrases clés, QCM, argumentaire), en quatre parcours :
 * « closer » (commercial particuliers, team_members.role = 'closer'), « pros » (commercial professionnels et revendeurs, role = 'pros'),
 * « support » (coordinatrice commerciale et support, role = 'support') et « logistique » (coordinatrice logistique, role = 'logistique').
 * Chaque module a un public (audience) : un parcours, une liste de parcours, ou both (module commun, ouvert à tous les parcours) ;
 * PARCOURS_TRACKS donne l'ordre de chaque parcours. Les modules communs à tous (vente, client mécontent, marché, système, produit,
 * objections) sont dans lib/academy-commun.ts ; ceux des pros et de la logistique dans lib/academy-pros.ts et lib/academy-logistique.ts.
 * Partagé par la page /academy (affichage) et la route /api/academy (correction des QCM côté serveur).
 * Règles du fondateur (prioritaires sur tout texte plus ancien) : paiement uniquement par virement instantané le jour de la
 * livraison, aucun acompte ; « dès 3 990 € » ; « marque toulousaine » seulement (ni pays ni lieu de fabrication, ni importation) ;
 * Confort livrée en 1 à 4 semaines ; aucun chiffre inventé ; jamais « entrepôt », « pardon », « comme convenu », « occasion ».
 * Objections réelles : messages WhatsApp reçus par Hana du 05/11 au 14/12/2026 (environ 400 clients), reformulés, sans donnée personnelle.
 * Sources : connaissances de Hana (supabase/functions/neodrive-whatsapp-agent), lib/neodrive-pricing.ts,
 * lib/reservation-confirm.ts, /cgv, /produit, /financement, /livraison, /preparer-ma-livraison, /sav, /equipe, lib/shipments.ts,
 * et les consignes du fondateur. Ne rien ajouter qui ne soit pas vérifié.
 */

import { FONDATEUR_ARGUMENTAIRE, FONDATEUR_MODULES } from "./academy-fondateur";
import { SUPPORT_CHECKLISTS, SUPPORT_MODULES } from "./academy-support";
import { COMMUN_MODULES } from "./academy-commun";
import { VENTE_INTENSIVE_MODULES } from "./academy-vente-intensive";
import { AUTONOMIE_MODULES } from "./academy-autonomie";
import { LOGISTIQUE_COUT_MODULE } from "./academy-logistique-cout";
import { PROS_CHECKLISTS, PROS_MODULES } from "./academy-pros";
import { LOGISTIQUE_CHECKLISTS, LOGISTIQUE_MODULES } from "./academy-logistique";
import { ATELIER_MODULE } from "./academy-atelier";
import { DEMARRAGE_MODULE } from "./academy-demarrage";
import { QUESTION_VARIANTS } from "./academy-variants";
import { REGISTRATION_DETAIL, REGISTRATION_PITCH, REGISTRATION_INCLUDES, DELIVERY_FLAT_DETAIL } from "./neodrive-pricing";

/** Texte vendeur de la ligne « Carte grise » (source unique : lib/neodrive-pricing). */
const CG_DETAIL = REGISTRATION_DETAIL.replace(/\.$/, "");
const CG_PITCH = REGISTRATION_PITCH;

export const PASS_MARK = 80;

/** Photo d'une leçon : uniquement des images déjà présentes dans /public (celles du catalogue et des pages produit / réservation). */
export type LessonImage = { src: string; alt: string; caption?: string; width: number; height: number };
export type Lesson = { title: string; text?: string[]; list?: string[]; image?: LessonImage | LessonImage[] };

/* Photos réelles de la NeoDrive SWITCH Confort (page /produit) et illustrations des versions (pages réservation et financement). */
const PHOTO = (file: string, alt: string, caption?: string): LessonImage => ({ src: `/neodrive-switch/photos/${file}`, alt, caption, width: 1536, height: 1152 });
const IMG = {
  confortAvant: PHOTO("confort-exterieur-avant.jpg", "Vue avant réelle de la NeoDrive SWITCH Confort", "NeoDrive SWITCH Confort, photo réelle"),
  confortArriere: PHOTO("confort-exterieur-arriere.jpg", "Vue arrière réelle de la NeoDrive SWITCH Confort", "Vue arrière, photo réelle"),
  confortTableau: PHOTO("confort-tableau-de-bord.jpg", "Tableau de bord réel de la NeoDrive SWITCH Confort", "Poste de conduite de la Confort"),
  confortSieges: PHOTO("confort-interieur-sieges.jpg", "Les deux sièges de la NeoDrive SWITCH Confort", "Deux places, au chaud et au sec"),
  confortCoffre: PHOTO("confort-interieur-coffre.jpg", "Habitacle et espace arrière de la NeoDrive SWITCH Confort", "L’espace arrière, pour les courses"),
  livraison: { src: "/neodrive-switch/photos/confort-transport-dechargement.jpg", alt: "NeoDrive SWITCH transportées sur plateau avant leur livraison", caption: "Transport sur plateau jusqu’à la porte du client", width: 1152, height: 1536 },
  essentielle: { src: "/reservation/essentielle.svg", alt: "Illustration de la NeoDrive Essentielle", caption: "Essentielle · dès 3 990 € (illustration)", width: 320, height: 190 },
  confort: { src: "/reservation/confort.svg", alt: "Illustration de la NeoDrive Confort", caption: "Confort · 5 990 € (illustration)", width: 320, height: 190 },
  confortPlus: { src: "/reservation/confort-plus.svg", alt: "Illustration de la NeoDrive Confort Plus", caption: "Confort Plus · 6 990 € (illustration)", width: 320, height: 190 },
} satisfies Record<string, LessonImage>;
/** Une formulation d'une question de QCM. */
export type QuestionVariant = { q: string; options: string[]; answer: number; why: string };
/** Question de QCM ; `variants` (facultatif) : la même notion posée autrement, tirée à tour de rôle dans les révisions (lib/academy-variants.ts). */
export type Question = QuestionVariant & { variants?: QuestionVariant[] };
/** A : techniques de vente générales · B : formation NeoDrive en interne. */
export type Part = "A" | "B";
export const PARTS: Record<Part, { title: string; summary: string }> = {
  A: { title: "Partie A · Techniques de vente générales", summary: "Les méthodes de vente reconnues et la psychologie du client, pour apprendre le métier en partant de zéro." },
  B: { title: "Partie B · Formation NeoDrive en interne", summary: "La parole du fondateur, puis l’entreprise, les produits, les objections et nos façons de travailler." },
};
/** Les quatre parcours de l'Academy. */
export type Track = "closer" | "pros" | "support" | "logistique";
/** Public d'un module : un parcours, une liste de parcours, ou « both » (module commun, ouvert à tous les parcours). */
export type Audience = Track | Track[] | "both";
/** true si un public (closer par défaut) inclut ce parcours. */
export const audienceIncludes = (aud: Audience | undefined, track: Track): boolean => {
  const a = aud || "closer";
  return a === "both" || a === track || (Array.isArray(a) && a.includes(track));
};
export type Module = {
  key: string;
  /** Partie de la formation (B par défaut). */
  part?: Part;
  /** Public du module (closer par défaut). */
  audience?: Audience;
  icon: string;
  title: string;
  summary: string;
  lessons: Lesson[];
  say: string[];
  never: string[];
  quiz: Question[];
};

const ALL_MODULES: Module[] = [
  // ═════════════════════════════ PARTIE A : techniques de vente générales
  // ───────────────────────────── A1
  {
    key: "bases",
    audience: "both",
    part: "A",
    icon: "🧭",
    title: "Les bases de la vente",
    summary: "Pour partir de zéro : l’attitude, les questions (méthode SPIN), l’écoute, la reformulation, parler en bénéfices et les principes de persuasion utilisés honnêtement.",
    lessons: [
      {
        title: "Vendre, c’est aider",
        text: [
          "Les grands formateurs en vente le répètent, à commencer par Zig Ziglar, l’un des plus connus : vendre, c’est aider quelqu’un à obtenir ce dont il a besoin. Si vous aidez assez de clients à trouver la bonne solution, les ventes viennent toutes seules.",
          "Un client achète quand il a confiance : confiance en vous, en l’entreprise, et dans le produit. Votre travail, c’est de construire cette confiance, appel après appel.",
        ],
      },
      {
        title: "L’attitude : la moitié du travail",
        list: [
          "Souriez au téléphone : ça s’entend dans la voix.",
          "Croyez à ce que vous proposez : une voiture neuve, garantie, payée à la livraison. Si vous y croyez, le client le sent.",
          "Restez calme et positif, même après plusieurs « non » : chaque appel est une nouvelle chance. Un « non » aujourd’hui est souvent un « pas encore ».",
          "Préparez-vous avant d’appeler : relire la fiche du client, ses questions, sa ville. On ne découvre pas le client en même temps que lui.",
          "Parlez simplement, sans jargon, à la vitesse du client.",
        ],
      },
      {
        title: "La méthode SPIN : poser les bonnes questions",
        text: [
          "SPIN est une méthode tirée d’une grande étude sur des milliers d’entretiens de vente (Neil Rackham). Elle montre que les meilleurs vendeurs posent plus de questions qu’ils ne parlent. Quatre types de questions, dans cet ordre :",
        ],
        list: [
          "S comme Situation : comprendre sa vie. « Pour qui serait la voiture ? », « Vous habitez où ? », « Vous vous déplacez comment aujourd’hui ? »",
          "P comme Problème : trouver ce qui le gêne. « Qu’est-ce qui est compliqué aujourd’hui pour vos déplacements ? », « Votre fils va au lycée comment ? »",
          "I comme Implication : faire sentir ce que ce problème lui coûte. « Et quand le bus ne passe pas, comment faites-vous pour le médecin ? », « Ça vous oblige à le conduire tous les matins ? »",
          "N comme Need-payoff (bénéfice) : lui faire dire ce que la solution lui apporterait. « Si vous pouviez faire vos courses seule, quand vous voulez, qu’est-ce que ça changerait pour vous ? »",
          "Quand le client dit lui-même le bénéfice (« je serais libre », « je serais tranquille »), il est prêt à entendre la solution : la Confort.",
        ],
      },
      {
        title: "Questions ouvertes, questions fermées",
        list: [
          "Question ouverte (on ne peut pas répondre par oui ou non) : pour découvrir. « Comment se passent vos déplacements aujourd’hui ? », « Qu’est-ce qui compte le plus pour vous ? »",
          "Question fermée (oui ou non) : pour confirmer et conclure. « C’est bien pour vous ? », « On la réserve ? »",
          "La règle : on ouvre au début, on ferme à la fin. Et une seule question à la fois, puis on écoute.",
        ],
      },
      {
        title: "L’écoute active et la reformulation",
        text: [
          "Écouter, c’est laisser le client finir ses phrases, noter ses mots, et montrer qu’on a compris (« d’accord », « je vois »). Le client parle au moins autant que vous.",
          "Reformuler, c’est redire avec ses mots ce que le client a dit. Il se sent compris, et on vérifie qu’on a bien compris.",
        ],
        list: [
          "« Si je comprends bien, c’est pour votre fils de 15 ans, pour aller au lycée à 8 km, et ce qui compte pour vous c’est la sécurité. C’est bien ça ? »",
          "« Vous me dites que le prix vous va, mais que vous avez peur d’acheter sans voir la voiture. C’est ça qui vous retient ? »",
          "Après une reformulation, on attend le « oui, c’est ça » du client avant de répondre.",
        ],
      },
      {
        title: "Parler en bénéfices, pas en caractéristiques",
        image: { src: "/neodrive-switch/photos/confort-tableau-de-bord.jpg", alt: "Tableau de bord réel de la NeoDrive SWITCH Confort", caption: "Une caméra de recul… pour se garer sans stress", width: 1536, height: 1152 },
        text: ["Une caractéristique dit ce qu’est la voiture. Un bénéfice dit ce qu’elle change pour le client. Le client achète des bénéfices. On relie toujours les deux avec « ce qui veut dire que… »."],
        list: [
          "« Caméra de recul, ce qui veut dire que vous vous garez sans stress, sans accrocher personne. »",
          "« Carrosserie en acier, ce qui veut dire plus de sécurité pour votre fils. »",
          "« Recharge sur une prise normale, ce qui veut dire pas besoin de borne : vous branchez le soir, c’est prêt le matin. »",
          "« Paiement à la livraison, ce qui veut dire que vous ne prenez aucun risque. »",
        ],
      },
      {
        title: "Les principes de persuasion, utilisés honnêtement",
        text: ["Le chercheur Robert Cialdini a décrit des principes qui font dire « oui ». Ils sont puissants : on ne les utilise qu’avec des faits vrais, jamais pour manipuler."],
        list: [
          "Réciprocité : donner d’abord. Envoyer une vidéo, calculer le prix exact, expliquer le financement, sans rien demander en échange.",
          "Engagement et cohérence : obtenir de petits « oui » (« C’est bien pour votre fils ? », « Le budget vous convient ? ») avant le grand oui.",
          "Preuve sociale : « La plupart de nos clients choisissent la Confort », les vidéos de vraies livraisons, les avis clients sur notre site.",
          "Autorité : des faits précis (garantie 2 ans, structure en acier, homologation L6e) dits avec assurance.",
          "Sympathie : être chaleureux, utiliser le prénom ou le nom du client, s’intéresser vraiment à son projet.",
          "Rareté : seulement si c’est vrai (la Confort est en stock, les autres versions sont fabriquées sur commande). Jamais de faux stock limité.",
        ],
      },
      {
        title: "« Ressentir, ressenti, découvert »",
        text: ["Une méthode simple et très utilisée pour accueillir une inquiétude sans la contredire :"],
        list: [
          "« Je comprends ce que vous ressentez… »",
          "« … beaucoup de nos clients ont ressenti la même chose avant de commander… »",
          "« … et ils ont découvert qu’en payant seulement à la livraison, ils ne prenaient aucun risque. »",
        ],
      },
    ],
    say: [
      "« Pour qui serait la voiture ? »",
      "« Si je comprends bien, ce qui compte pour vous, c’est… C’est bien ça ? »",
      "« Si vous pouviez vous déplacer seul(e), quand vous voulez, qu’est-ce que ça changerait pour vous ? »",
      "« Caméra de recul, ce qui veut dire que vous vous garez sans stress. »",
      "« Je comprends ce que vous ressentez ; beaucoup de nos clients ont ressenti la même chose, et ils ont découvert que… »",
    ],
    never: [
      "Parler plus que le client.",
      "Enchaîner plusieurs questions d’un coup ou couper la parole.",
      "Réciter une fiche technique sans dire ce qu’elle apporte au client.",
      "Utiliser un principe de persuasion avec un fait faux (faux stock, faux avis, fausse urgence).",
    ],
    quiz: [
      { q: "D’après les grands formateurs comme Zig Ziglar, qu’est-ce que vendre ?", options: ["Aider quelqu’un à obtenir ce dont il a besoin", "Parler le plus possible", "Forcer le client à signer", "Baisser le prix jusqu’au oui"], answer: 0, why: "Vendre, c’est aider ; la confiance fait le reste." },
      { q: "Que signifie le « S » de la méthode SPIN ?", options: ["Situation : comprendre la vie du client", "Signature : faire signer vite", "Silence : ne rien dire", "Stock : parler du stock"], answer: 0, why: "Situation, Problème, Implication, Need-payoff (bénéfice)." },
      { q: "Quelle question est une question d’implication (le « I » de SPIN) ?", options: ["« Et quand le bus ne passe pas, comment faites-vous pour aller chez le médecin ? »", "« Vous habitez où ? »", "« On la réserve ? »", "« Vous voulez la Confort ? »"], answer: 0, why: "L’implication fait sentir ce que le problème coûte au client." },
      { q: "Laquelle de ces questions est une question ouverte ?", options: ["« Comment se passent vos déplacements aujourd’hui ? »", "« Vous voulez la Confort ? »", "« Vous êtes d’accord ? »", "« C’est pour vous ? »"], answer: 0, why: "Une question ouverte ne se répond pas par oui ou non : elle sert à découvrir." },
      { q: "Quand utilise-t-on surtout les questions fermées ?", options: ["À la fin, pour confirmer et conclure", "Au tout début de l’appel", "Jamais", "Seulement par écrit"], answer: 0, why: "On ouvre au début, on ferme à la fin." },
      { q: "Qu’est-ce qu’une bonne reformulation ?", options: ["« Si je comprends bien, c’est pour votre fils, pour le lycée, et la sécurité compte avant tout. C’est bien ça ? »", "« Bon, alors, vous la prenez ? »", "Répéter le prix trois fois", "Lire la fiche technique au client"], answer: 0, why: "On redit le besoin avec ses mots, puis on attend la confirmation du client." },
      { q: "Quelle phrase présente un bénéfice, et pas seulement une caractéristique ?", options: ["« Caméra de recul, ce qui veut dire que vous vous garez sans stress. »", "« La voiture a une caméra. »", "« Le moteur fait 3 kW. »", "« Elle mesure 2,50 m. »"], answer: 0, why: "On relie la caractéristique à ce qu’elle change pour le client." },
      { q: "Quel usage du principe de « rareté » est autorisé ?", options: ["Dire que la Confort est en stock alors que les autres versions sont fabriquées sur commande", "« Il n’en reste qu’une, décidez ce soir »", "« L’offre se termine à minuit »", "« Le prix augmente demain »"], answer: 0, why: "Uniquement des faits vrais : jamais de faux stock ni de fausse échéance." },
      { q: "Quel est un bon exemple de « preuve sociale » ?", options: ["« La plupart de nos clients choisissent la Confort » et les vidéos de vraies livraisons", "Inventer un avis client", "Dire que la voiture est la moins chère du monde", "Critiquer les concurrents"], answer: 0, why: "Des faits vrais sur ce que font les autres clients." },
      { q: "Que veut dire « engagement et cohérence » ?", options: ["Obtenir de petits « oui » avant de demander la réservation", "Faire signer un engagement de 3 ans", "Demander un acompte", "Rappeler le client tous les jours"], answer: 0, why: "Les petits oui préparent le grand oui." },
      { q: "Complétez : « Je comprends ce que vous ressentez, beaucoup de nos clients ont ressenti la même chose, et… »", options: ["« … ils ont découvert qu’en payant seulement à la livraison, ils ne prenaient aucun risque. »", "« … ils ont quand même payé un acompte. »", "« … ils sont allés ailleurs. »", "« … ce n’est pas mon problème. »"], answer: 0, why: "Ressentir, ressenti, découvert : on accueille l’inquiétude puis on apporte un fait." },
      { q: "Avant d’appeler un client, que faites-vous ?", options: ["Je relis sa fiche : ses questions, sa ville, son besoin", "Rien, j’improvise", "Je prépare une remise", "Je lui envoie le RIB"], answer: 0, why: "Préparer l’appel fait partie de la bonne attitude." },
    ],
  },

  // ───────────────────────────── A : psychologie du client
  {
    key: "psychologie",
    audience: "both",
    part: "A",
    icon: "🧠",
    title: "Psychologie du client",
    summary: "Pourquoi les gens achètent, d’où vient la peur, les biais à connaître (utilisés honnêtement) et comment s’adapter à chaque profil d’acheteur.",
    lessons: [
      {
        title: "On achète avec ses émotions, on justifie avec la raison",
        text: [
          "Un client ne choisit pas une voiture sans permis pour ses 3 kW : il la choisit pour ce qu’elle va changer dans sa vie. La décision se prend d’abord avec l’émotion (être libre, être tranquille, faire plaisir), puis le client la justifie avec des faits (prix, garantie, autonomie).",
          "Votre rôle : trouver la motivation profonde avec vos questions, puis donner les faits qui permettent au client de se dire « j’ai fait le bon choix ».",
        ],
      },
      {
        title: "Les grandes motivations d’achat de nos clients",
        list: [
          "La sécurité : un parent qui veut son ado protégé (acier, caméra et radar de recul sur la Confort). « Ce qui compte pour vous, c’est qu’il soit en sécurité ? »",
          "La liberté : une personne sans permis qui ne veut plus dépendre des autres. « Qu’est-ce que ça changerait de pouvoir partir quand vous voulez ? »",
          "L’autonomie d’un proche âgé : un enfant qui cherche pour sa mère ou son père. « Elle pourrait aller seule au marché et chez le médecin. »",
          "Faire plaisir : un parent ou un grand-parent qui offre la voiture à un ado. « Il va être tellement content le jour de la livraison ! »",
          "L’économie : neuve dès 3 990 €, un coût d’utilisation bas, pas de contrôle technique pendant 5 ans.",
          "Repérez la motivation principale, et revenez-y au moment du closing.",
        ],
      },
      {
        title: "La peur de l’arnaque : un besoin de réassurance",
        text: [
          "La peur n’est pas un défaut du client : c’est une réaction normale quand on achète à distance, à une marque qu’on découvre, sans magasin. Le cerveau cherche à éviter le risque.",
          "On ne combat pas la peur, on la rassure : avec des faits simples et répétés. Paiement uniquement à la livraison, aucun acompte, vidéos détaillées sur le site, garantie 2 ans, marque toulousaine, livraison jusqu’à la porte.",
          "Un client rassuré écoute enfin vos arguments. Un client inquiet n’entend rien d’autre que sa peur.",
        ],
      },
      {
        title: "Les biais à connaître, utilisés honnêtement",
        text: ["Notre cerveau prend des raccourcis. Les connaître aide à mieux expliquer, jamais à tromper : on ne s’en sert qu’avec des faits vrais."],
        list: [
          "Aversion à la perte : on craint plus de perdre que de gagner. Honnête : « Avec le paiement à la livraison, vous ne risquez pas de perdre votre argent. » Interdit : faire peur au client.",
          "Preuve sociale : on se rassure en voyant ce que font les autres. Honnête : « La plupart de nos clients choisissent la Confort », les vidéos de vraies livraisons, les avis clients sur notre site. Interdit : inventer un avis ou un chiffre.",
          "Ancrage du prix : le premier prix entendu sert de repère. Honnête : annoncer d’abord le vrai prix de départ, « dès 3 990 € », puis le total exact livré chez le client. Interdit : un faux « prix barré », ou un prix inventé pour une autre marque.",
          "Effet de rareté : ce qui est rare paraît précieux. Honnête : la Confort est en stock, les autres versions sont fabriquées sur commande. Interdit : « il n’en reste qu’une » si ce n’est pas vrai.",
        ],
      },
      {
        title: "Les profils d’acheteurs et comment s’adapter",
        image: { src: "/neodrive-switch/photos/confort-interieur-sieges.jpg", alt: "Les deux sièges de la NeoDrive SWITCH Confort", caption: "Chaque client a sa propre raison d’acheter", width: 1536, height: 1152 },
        list: [
          "Le senior prudent : il a besoin de temps, de calme et de répétition. Parlez lentement, une idée à la fois, répétez le total et le paiement à la livraison. Proposez qu’un proche soit présent.",
          "Le parent pressé : il veut l’essentiel, vite. Allez droit au but : sécurité, délai (Confort en stock), total tout compris, permis AM et assurance. Proposez de remplir la réservation ensemble tout de suite.",
          "Le jeune enthousiaste : il aime l’équipement et le style. Partagez son enthousiasme (Bluetooth, caméra, toit ouvrant), mais vérifiez qui paie : c’est souvent le parent qu’il faut rassurer et conclure.",
          "Le comparateur rationnel : il veut des chiffres et des comparaisons. Donnez des faits précis (prix, équipement de série, garantie 2 ans, coût d’utilisation), sans exagérer. S’il pose une question technique que vous ne connaissez pas : « je fais vérifier ».",
        ],
      },
    ],
    say: [
      "« Ce qui compte le plus pour vous, c’est quoi : la sécurité, la liberté, le budget ? »",
      "« Avec le paiement à la livraison, vous ne risquez pas de perdre votre argent. »",
      "« La plupart de nos clients choisissent la Confort, c’est la voiture la plus équilibrée. »",
      "« Il va être tellement content le jour de la livraison ! »",
    ],
    never: [
      "Utiliser un biais avec un fait faux : faux avis, faux prix barré, faux stock limité.",
      "Faire peur au client pour le pousser à décider.",
      "Parler à un senior comme à un parent pressé : on s’adapte au rythme de chacun.",
      "Inventer un chiffre pour impressionner un comparateur : on fait vérifier.",
    ],
    quiz: [
      { q: "Comment un client prend-il le plus souvent sa décision ?", options: ["Avec ses émotions d’abord, puis il la justifie avec des faits", "Uniquement avec la fiche technique", "Au hasard", "Seulement en fonction de la couleur"], answer: 0, why: "Trouvez la motivation, puis donnez les faits qui confirment le bon choix." },
      { q: "Un parent cherche une voiture pour son ado. Quelle motivation est souvent la principale ?", options: ["La sécurité de son enfant", "La vitesse maximale", "La revente", "Le nombre de places"], answer: 0, why: "Acier, caméra et radar de recul : on répond à cette motivation." },
      { q: "Une fille cherche une voiture pour sa mère âgée. Quelle motivation mettre en avant ?", options: ["L’autonomie de sa mère : aller seule au marché ou chez le médecin", "Rouler sur l’autoroute", "Faire des courses de vitesse", "Transporter 4 personnes"], answer: 0, why: "L’autonomie d’un proche âgé est une motivation forte." },
      { q: "Comment répondre à la peur de l’arnaque ?", options: ["La rassurer avec des faits simples et répétés : paiement à la livraison, aucun acompte, vidéos, garantie", "La contredire : « vous avez tort d’avoir peur »", "L’ignorer", "Proposer une remise"], answer: 0, why: "On ne combat pas la peur, on la rassure." },
      { q: "Quelle utilisation de l’aversion à la perte est honnête ?", options: ["« Avec le paiement à la livraison, vous ne risquez pas de perdre votre argent. »", "« Si vous ne réservez pas ce soir, vous allez le regretter. »", "« Le prix augmente demain. »", "« Vous perdrez votre place. »"], answer: 0, why: "On rassure avec un fait vrai, on ne fait jamais peur." },
      { q: "Quel est un exemple honnête d’ancrage du prix ?", options: ["Annoncer d’abord le vrai prix de départ, « dès 3 990 € », puis le total exact livré chez le client", "Annoncer un faux prix barré à 9 990 €", "Inventer une promotion", "Ne jamais dire le prix"], answer: 0, why: "Le repère doit être un fait vérifiable." },
      { q: "Quel est un exemple honnête de preuve sociale ?", options: ["Les vidéos de vraies livraisons et les avis clients sur notre site", "Inventer « 10 000 clients satisfaits »", "Dire qu’un voisin a acheté sans le savoir", "Copier les avis d’une autre marque"], answer: 0, why: "Jamais de chiffre ni d’avis inventé." },
      { q: "Quel usage de l’effet de rareté est autorisé ?", options: ["Dire que la Confort est en stock et que les autres versions sont fabriquées sur commande", "« Il n’en reste qu’une » sans vérifier", "« Offre limitée aux 5 premiers »", "« Dernier jour » tous les jours"], answer: 0, why: "Uniquement ce qui est vrai." },
      { q: "Avec un senior prudent, que faites-vous ?", options: ["Parler lentement, une idée à la fois, répéter le total et le paiement à la livraison", "Aller très vite pour ne pas le fatiguer", "Lui donner toutes les infos d’un coup", "Le pousser à décider seul tout de suite"], answer: 0, why: "Calme, temps et répétition." },
      { q: "Avec un parent pressé, que faites-vous ?", options: ["Aller droit au but : sécurité, délai, total, et proposer de remplir la réservation ensemble", "Lui raconter l’histoire de l’entreprise pendant 20 minutes", "Le rappeler dans un mois", "Lui envoyer un long e-mail"], answer: 0, why: "L’essentiel, vite, puis on avance." },
      { q: "Un jeune enthousiaste adore la voiture. Qu’oubliez-vous pas ?", options: ["Vérifier qui paie : souvent, c’est le parent qu’il faut rassurer et conclure", "De lui vendre l’Essentielle", "De lui parler d’autoroute", "De lui demander un acompte"], answer: 0, why: "Celui qui décide et paie doit être rassuré." },
      { q: "Un comparateur rationnel pose une question technique que vous ne connaissez pas. Vous…", options: ["Dites « je fais vérifier » et revenez avec une réponse exacte", "Inventez un chiffre", "Changez de sujet", "Lui dites que ce n’est pas important"], answer: 0, why: "Ce profil teste votre sérieux : jamais d’invention." },
    ],
  },

  // ───────────────────────────── A : écoute active et émotions
  {
    key: "ecoute",
    audience: "both",
    part: "A",
    icon: "👂",
    title: "Écoute active et émotions",
    summary: "Écouter vraiment, montrer de l’empathie, entendre les signaux dans la voix, calmer un client méfiant ou agacé, créer la confiance en 2 minutes.",
    lessons: [
      {
        title: "L’écoute active",
        text: ["Écouter activement, c’est montrer au client qu’on l’a entendu, pas seulement attendre son tour de parler."],
        list: [
          "Laisser le client finir ses phrases, sans l’interrompre.",
          "Montrer qu’on écoute : « d’accord », « je vois », « oui ».",
          "Noter ses mots exacts (« pour aller au marché », « j’ai peur ») et les réutiliser.",
          "Reformuler : « Si je comprends bien… C’est bien ça ? »",
          "Poser une question qui prolonge ce qu’il vient de dire, plutôt que de changer de sujet.",
        ],
      },
      {
        title: "L’empathie : comprendre sans juger",
        text: [
          "L’empathie, c’est reconnaître ce que le client ressent avant de répondre. On ne dit pas « il ne faut pas avoir peur » : on dit « je comprends que ça vous inquiète ».",
          "Exemples : « Je comprends, acheter à distance, ce n’est pas évident. » « C’est normal de vouloir être sûr, c’est un vrai budget. » « Vous avez raison de poser la question. »",
        ],
      },
      {
        title: "Lire les signaux dans la voix",
        list: [
          "Une voix qui hésite, des silences, des « euh… » : le client doute. Posez une question douce : « Qu’est-ce qui vous fait hésiter ? »",
          "Une voix qui s’accélère, des questions précises (délai, paiement, couleur) : le client est intéressé. Passez au closing.",
          "Une voix sèche, des réponses courtes : le client est méfiant ou pressé. Ralentissez, rassurez, demandez s’il a un moment.",
          "Un ton plus fort, des reproches : le client est agacé. Restez calme et écoutez jusqu’au bout.",
          "Un « oui » mou n’est pas un vrai oui : vérifiez avec une question.",
        ],
      },
      {
        title: "Gérer un client méfiant ou agacé",
        text: ["La règle : écouter, reconnaître, rassurer, proposer. On ne se défend pas, on ne contredit pas, on ne hausse jamais le ton."],
        list: [
          "Écouter jusqu’au bout, sans couper.",
          "Reconnaître : « Je comprends que vous soyez agacé, et je vais vous aider. »",
          "Rassurer avec un fait : « Vous ne payez qu’à la livraison, aucun acompte. »",
          "Proposer une suite concrète : « Je vous envoie la vidéo d’une vraie livraison, et je vous rappelle demain à 18 h ? »",
          "Si le client est déjà livré et mécontent (SAV) : on écoute, on note, on ouvre la demande, et on transmet à Mansour. On ne promet rien.",
        ],
      },
      {
        title: "Rester calme",
        list: [
          "Respirez lentement avant de répondre.",
          "Baissez légèrement le volume et le rythme : le client suit souvent votre calme.",
          "Ne le prenez pas pour vous : le client est inquiet de la situation, pas fâché contre vous.",
          "Si un client devient insultant, restez poli, terminez l’appel calmement et notez-le dans la fiche.",
        ],
      },
      {
        title: "Construire la confiance en 2 minutes",
        list: [
          "0 – 15 secondes : un bonjour souriant, votre prénom, NeoDrive, et « vous avez deux minutes ? ».",
          "15 – 60 secondes : une question ouverte sur son projet, et on écoute.",
          "1 – 2 minutes : une reformulation, puis un fait rassurant adapté (paiement à la livraison, marque toulousaine, livraison jusqu’à sa porte).",
          "Le ton rassurant : voix posée, phrases courtes, sourire dans la voix, vouvoiement, le nom du client.",
        ],
      },
    ],
    say: [
      "« Je comprends, acheter à distance, ce n’est pas évident. »",
      "« Vous avez raison de poser la question. »",
      "« Je comprends que vous soyez agacé, et je vais vous aider. »",
      "« Qu’est-ce qui vous fait hésiter ? »",
    ],
    never: [
      "Couper la parole ou finir les phrases du client.",
      "Dire « il ne faut pas avoir peur » ou « vous vous trompez ».",
      "Hausser le ton ou se défendre face à un client agacé.",
      "Promettre quelque chose pour calmer un client (remboursement, date, prise en charge).",
    ],
    quiz: [
      { q: "Qu’est-ce que l’écoute active ?", options: ["Montrer au client qu’on l’a entendu : laisser finir, acquiescer, reformuler", "Attendre son tour pour parler", "Parler plus fort que le client", "Prendre des notes sans rien dire"], answer: 0, why: "On écoute, on montre qu’on a compris, on reformule." },
      { q: "Quelle phrase montre de l’empathie ?", options: ["« Je comprends, acheter à distance, ce n’est pas évident. »", "« Il ne faut pas avoir peur. »", "« Vous vous trompez. »", "« Tout le monde achète, pourquoi pas vous ? »"], answer: 0, why: "On reconnaît ce que ressent le client avant de répondre." },
      { q: "Le client hésite, fait des silences et des « euh… ». Que faites-vous ?", options: ["Une question douce : « Qu’est-ce qui vous fait hésiter ? »", "Je parle plus vite", "Je raccroche", "Je propose une remise"], answer: 0, why: "Ces signaux montrent un doute : on cherche ce qui bloque." },
      { q: "Le client pose des questions précises sur le délai et le paiement, d’une voix enjouée. C’est…", options: ["Un signal d’intérêt : on passe au closing", "Un signe qu’il va refuser", "Une plainte", "Sans importance"], answer: 0, why: "Il se voit déjà avec la voiture." },
      { q: "Un « oui » mou, sans conviction, c’est…", options: ["Un oui à vérifier avec une question", "Un oui ferme pour planifier la livraison", "Un non définitif", "Une demande de remise"], answer: 0, why: "Seuls les oui clairs comptent." },
      { q: "Quel est le bon ordre face à un client agacé ?", options: ["Écouter, reconnaître, rassurer, proposer une suite", "Se défendre, contredire, raccrocher", "Promettre un remboursement", "Hausser le ton pour reprendre la main"], answer: 0, why: "On ne se défend pas : on écoute et on aide." },
      { q: "Un client agacé exige un remboursement immédiat. Vous…", options: ["Écoutez, notez et transmettez à Mansour, sans rien promettre", "Promettez le remboursement pour le calmer", "Lui raccrochez au nez", "Lui dites que c’est impossible"], answer: 0, why: "On ne promet jamais pour calmer un client." },
      { q: "Comment rester calme face à un client tendu ?", options: ["Respirer, ralentir, baisser le volume, ne pas le prendre pour soi", "Parler plus fort", "Répondre du tac au tac", "Lui dire de se calmer"], answer: 0, why: "Le client suit souvent votre calme." },
      { q: "Que faire dans les 15 premières secondes d’un appel ?", options: ["Un bonjour souriant, son prénom, NeoDrive, et demander si le client a deux minutes", "Donner tout de suite le prix", "Parler du RIB", "Lire la fiche technique"], answer: 0, why: "C’est le début de la confiance." },
      { q: "Qu’est-ce qu’un ton rassurant ?", options: ["Voix posée, phrases courtes, sourire dans la voix, vouvoiement, le nom du client", "Voix rapide et forte", "Phrases longues et techniques", "Tutoiement direct"], answer: 0, why: "C’est ce qui met le client en confiance." },
      { q: "Pourquoi réutiliser les mots exacts du client ?", options: ["Il se sent écouté et compris", "Pour se moquer de lui", "Pour gagner du temps", "Ça ne sert à rien"], answer: 0, why: "« Pour aller au marché » : ses mots, son projet." },
    ],
  },

  // ───────────────────────────── A2
  {
    key: "closing",
    audience: "both",
    part: "A",
    icon: "🤝",
    title: "Techniques de closing",
    summary: "Le cœur de la formation : signaux d’achat, alternative, récapitulatif, silence, urgence honnête, demande de réservation, et des jeux de rôle complets.",
    lessons: [
      {
        title: "Conclure, c’est aider à décider",
        text: [
          "Le closing est la compétence la plus importante du poste. Un appel peut être sympathique et bien informé : s’il ne se termine pas par une décision (une réservation, ou un rappel daté), il n’a pas fait avancer le client.",
          "Le closing n’est pas un tour de passe-passe : c’est le moment où l’on aide le client à prendre une décision qui lui convient. Zig Ziglar a décrit des dizaines de façons de conclure ; elles reposent toutes sur la même idée : le client décide quand il a confiance et qu’on lui pose clairement la question.",
          "Nos clients sont souvent des seniors, des parents d’adolescents ou des personnes sans permis. Ils ont besoin de calme, de clarté et de confiance. Toutes les techniques ci-dessous se font avec douceur, une question à la fois, sans jamais forcer.",
        ],
      },
      {
        title: "Repérer les signaux d’achat",
        text: ["Certaines questions montrent que le client se voit déjà avec la voiture. Quand vous les entendez, arrêtez d’argumenter et passez au closing."],
        list: [
          "« Elle existe en quelle couleur ? »",
          "« Vous livrez quand, chez moi ? »",
          "« Comment je paie le jour de la livraison ? »",
          "« Et pour la carte grise, je dois faire quoi ? »",
          "« Mon fils pourra la conduire à 14 ans ? »",
        ],
      },
      {
        title: "La question test",
        text: ["Avant de demander la réservation, on vérifie où en est le client avec une question douce. Si la réponse est positive, on conclut ; sinon, on découvre ce qui bloque."],
        list: [
          "« À ce stade, qu’est-ce que vous en pensez ? »",
          "« Est-ce que la Confort correspond à ce que vous cherchiez ? »",
        ],
      },
      {
        title: "Le closing par alternative",
        image: { src: "/neodrive-switch/photos/confort-exterieur-avant.jpg", alt: "Vue avant réelle de la NeoDrive SWITCH Confort", caption: "La Confort : en stock, payée à la livraison", width: 1536, height: 1152 },
        text: ["On propose deux options qui avancent toutes les deux. Le client choisit, au lieu de se demander « oui ou non »."],
        list: [
          "« On fait la réservation ensemble maintenant au téléphone, ou je vous envoie le lien et vous la faites ce soir ? »",
          "« Pour la livraison, vous êtes plus disponible en semaine, ou plutôt en fin de semaine ? Je le note pour l’équipe. »",
          "« Vous préférez régler en une fois par virement le jour de la livraison, ou que je vous aide à faire la simulation de mensualités ? »",
          "Attention : on ne propose que des choix vrais. On note une préférence de livraison, on ne promet pas de date.",
        ],
      },
      {
        title: "Le closing récapitulatif",
        text: ["En fin d’appel, on résume en quelques phrases le besoin du client et la réponse NeoDrive, puis on pose la question de la réservation."],
        list: [
          "« Je récapitule : c’est pour vous, pour les courses et le médecin, à moins de 15 km. La Confort a le chauffage et la caméra de recul, elle se recharge sur une prise de la maison. Elle est en stock, et le total est de … € tout compris, livraison comprise. Vous ne payez qu’à la livraison, quand vous avez le sourire. On la réserve ? »",
        ],
      },
      {
        title: "Gérer le silence",
        text: [
          "Après le prix ou après la question de closing, on se tait. Le silence laisse le client réfléchir ; celui qui parle le premier relance souvent la discussion au mauvais endroit.",
          "Comptez tranquillement jusqu’à 5 dans votre tête. Si le silence dure, une question douce : « Qu’est-ce que vous en pensez ? »",
          "Avec un senior, le silence est souvent du temps de réflexion : on ne le comble pas, on ne presse pas.",
        ],
      },
      {
        title: "L’urgence honnête, sans pression",
        text: ["On ne fabrique jamais de fausse urgence (« dernier jour », « il n’en reste qu’une »). On utilise seulement des faits vrais, qui servent le client :"],
        list: [
          "Son propre calendrier : « Vous m’avez dit que votre fils commence son stage en janvier : la Confort est en stock, elle peut être chez vous à temps. »",
          "Le délai réel : la Confort est en stock, livrée en 1 à 4 semaines selon la région et la période ; les autres versions sont fabriquées sur commande.",
          "Le temps de préparer le paiement : ajouter le RIB en bénéficiaire peut prendre jusqu’à 48 h selon les banques.",
        ],
      },
      {
        title: "Demander la réservation, clairement",
        text: [
          "Beaucoup d’appels se perdent simplement parce qu’on n’a pas posé la question. Quand le client est prêt, on la pose, avec des mots simples : « On vous réserve la Confort ? »",
          "Rappelez que la réservation est gratuite, sans paiement : il ne paie qu’à la livraison, aucun acompte.",
          "Réservation ne veut pas dire livraison programmée : avant de programmer la livraison, on fait toujours la confirmation ferme (les 3 questions du module « Le premier appel »).",
        ],
      },
      {
        title: "Le closing par présomption, en douceur",
        text: ["Quand le client a dit oui à tout (le modèle, le prix, le paiement à la livraison), on parle naturellement de la suite, comme d’une évidence. Le client peut toujours dire non : on ne force rien, on lui facilite le oui."],
        list: [
          "« Parfait. Je prépare la réservation : elle serait à quel nom ? »",
          "« La livraison se ferait à quelle adresse exactement ? »",
        ],
      },
      {
        title: "Jeu de rôle 1 : une cliente senior",
        text: ["Entraînez-vous avec la simulation d’appel de la formation : elle joue la cliente, vous jouez le commercial."],
        list: [
          "Cliente : « Je ne sais pas trop, à mon âge, conduire une voiture électrique… »",
          "Commercial (reformulation) : « Si je comprends bien, vous avez peur que ce soit compliqué ? »",
          "Cliente : « Oui, voilà. »",
          "Commercial (bénéfice) : « Elle est très simple : on avance, on freine, c’est tout. Et le jour de la livraison, le livreur vous explique tout, chez vous. Ce qui veut dire que vous ne serez jamais seule devant la voiture. »",
          "Commercial (question test) : « Qu’est-ce que vous en pensez ? »",
          "Cliente : « Ça me rassure. Mais c’est cher… »",
          "Commercial (récapitulatif) : « Je récapitule : la Confort, avec le chauffage, livrée et expliquée chez vous, … € tout compris, et vous ne payez qu’à la livraison, quand vous avez le sourire. »",
          "Commercial (alternative) : « On fait la réservation ensemble maintenant, ou vous préférez que je vous rappelle demain avec votre fils ? »",
          "Puis : silence. On laisse la cliente répondre.",
        ],
      },
      {
        title: "Jeu de rôle 2 : un parent pour son adolescent",
        list: [
          "Parent : « C’est pour mon fils, il a 15 ans. Je veux surtout qu’il soit en sécurité. »",
          "Commercial (SPIN, implication) : « Aujourd’hui, il va au lycée comment ? Ça vous oblige à l’emmener tous les matins ? »",
          "Parent : « Oui, et c’est compliqué avec mon travail. »",
          "Commercial (bénéfice) : « La Confort a une structure et une carrosserie en acier, une caméra et un radar de recul, et une alarme. Ce qui veut dire qu’il est protégé, et vous, vous êtes tranquille. Il lui faut le permis AM, et pensez à l’assurance. »",
          "Parent (signal d’achat) : « Et vous livrez quand ? »",
          "Commercial : « Elle est en stock : en général en 1 à 4 semaines, parfois plus rapide. Vous êtes dans quel département ? Je vous donne le total exact. » … « On vous réserve la Confort ? »",
        ],
      },
      {
        title: "Jeu de rôle 3 : « Je vais réfléchir »",
        list: [
          "Client : « Bon, je vais réfléchir. »",
          "Commercial : « Bien sûr. Qu’est-ce qui vous empêche d’avancer aujourd’hui ? »",
          "Client : « J’ai peur de payer et de ne jamais voir la voiture. »",
          "Commercial (ressentir, ressenti, découvert) : « Je comprends ce que vous ressentez. Beaucoup de nos clients ont ressenti la même chose, et ils ont découvert qu’ils ne payaient qu’à la livraison, voiture devant eux. Aucun acompte. »",
          "Commercial (question test) : « Si c’est réglé, est-ce qu’il reste autre chose qui vous fait hésiter ? »",
          "Client : « Non, c’était surtout ça. »",
          "Commercial (demande claire) : « Alors on fait la réservation ensemble ? C’est gratuit, et vous signez vous-même avec le lien que je vous envoie. »",
        ],
      },
      {
        title: "Adapter le closing au profil",
        list: [
          "Senior : parler lentement, phrases courtes, répéter le total. Proposer qu’un proche soit présent au prochain appel ou à la livraison. Mettre en avant : simple à conduire, chauffage, livrée et expliquée à domicile.",
          "Parent d’adolescent : sécurité de l’acier, caméra et radar de recul, alarme ; permis AM dès 14 ans ; assurance à prévoir. Le parent paie : c’est lui qu’on conclut.",
          "Adulte sans permis : son trajet travail ou courses, l’autonomie jusqu’à 70 km, la recharge la nuit ; la liberté retrouvée.",
        ],
      },
      {
        title: "Après le « oui »",
        list: [
          "Remercier et féliciter simplement : « Très bon choix, vous allez vous régaler. »",
          "Garder en tête ce qu’est une vente chez NeoDrive : un client qui a signé ET une voiture livrée ET payée. Une réservation n’est qu’une étape : vous restez son seul interlocuteur jusqu’à la livraison.",
          "Expliquer la suite : réservation, appel pour fixer le jour et l’heure, page « Préparer ma livraison » (paiement, prise en main, carte grise).",
          "Ne plus argumenter : on ne relance pas un sujet déjà réglé.",
          "Écrire le compte-rendu de l’appel tout de suite.",
        ],
      },
    ],
    say: [
      "« À ce stade, qu’est-ce que vous en pensez ? »",
      "« On fait la réservation ensemble maintenant, ou je vous envoie le lien pour ce soir ? »",
      "« Je récapitule… Vous ne payez qu’à la livraison, quand vous avez le sourire. On la réserve ? »",
      "« On vous réserve la Confort ? »",
    ],
    never: [
      "Inventer une urgence ou un stock limité.",
      "Combler chaque silence ou couper la parole au client.",
      "Proposer une alternative fausse (une date de livraison promise, une couleur non vérifiée).",
      "Programmer une livraison sans la confirmation ferme.",
      "Continuer à argumenter après le « oui ».",
    ],
    quiz: [
      { q: "Le client demande : « Vous livrez quand chez moi ? » C’est…", options: ["Un signal d’achat : on passe au closing", "Une objection à combattre", "Une question sans importance", "Un refus poli"], answer: 0, why: "Délai, paiement, carte grise, couleur : le client se voit déjà avec la voiture." },
      { q: "À quoi sert la « question test » (« À ce stade, qu’est-ce que vous en pensez ? ») ?", options: ["À vérifier si le client est prêt avant de demander la réservation", "À terminer l’appel", "À changer de sujet", "À annoncer une remise"], answer: 0, why: "Réponse positive : on conclut ; sinon, on découvre ce qui bloque." },
      { q: "Quel est un bon closing par alternative ?", options: ["« On fait la réservation ensemble maintenant, ou je vous envoie le lien pour ce soir ? »", "« Vous la prenez ou pas ? »", "« Il faut décider aujourd’hui, sinon c’est trop tard. »", "« Je vous livre mardi à 10 h, c’est promis. »"], answer: 0, why: "Deux choix vrais qui avancent tous les deux, sans promesse de date." },
      { q: "Que contient un closing récapitulatif ?", options: ["Le besoin du client, la réponse NeoDrive, le total tout compris, le paiement à la livraison, puis « On la réserve ? »", "Une liste de tous les concurrents", "Une remise de fin d’appel", "Le RIB et la date de livraison exacte"], answer: 0, why: "On résume, puis on pose la question de la réservation." },
      { q: "Après avoir posé la question de closing, que faites-vous ?", options: ["Je me tais et je laisse le client réfléchir (compter jusqu’à 5)", "Je parle tout de suite pour éviter le blanc", "Je baisse le prix", "Je repose trois autres questions"], answer: 0, why: "Le silence laisse le client décider ; on ne le comble pas." },
      { q: "Lequel de ces arguments est une « urgence honnête » ?", options: ["« Votre fils commence en janvier : la Confort est en stock, elle peut être chez vous à temps. »", "« Il n’en reste qu’une, décidez ce soir. »", "« Le prix augmente demain. »", "« Cette offre est réservée aux 10 premiers. »"], answer: 0, why: "On ne s’appuie que sur des faits vrais : le calendrier du client et le délai réel." },
      { q: "La réservation est faite. Peut-on programmer la livraison tout de suite ?", options: ["Non : il faut d’abord la confirmation ferme (les 3 questions)", "Oui, toujours", "Oui, si le client a l’air sympathique", "Oui, après avoir demandé un acompte"], answer: 0, why: "Réservation ≠ livraison programmée : la confirmation ferme reste obligatoire." },
      { q: "Le client vient de dire oui. Que faites-vous ?", options: ["Je le remercie, j’explique la suite et j’arrête d’argumenter", "Je lui présente encore la Confort Plus", "Je lui demande ses coordonnées bancaires", "Je reprends tous les arguments depuis le début"], answer: 0, why: "Après le oui, on n’argumente plus : on rassure et on explique la suite." },
      { q: "Quelle est la compétence la plus importante du poste ?", options: ["Le closing : aider le client à prendre une décision", "Connaître tous les concurrents par cœur", "Parler vite", "Envoyer beaucoup de messages"], answer: 0, why: "Un appel qui ne se termine pas par une décision (réservation ou rappel daté) n’a pas fait avancer le client." },
      { q: "Avec un client senior, quelle attitude adopter pour conclure ?", options: ["Parler lentement, phrases courtes, répéter le total, proposer qu’un proche soit présent", "Parler vite pour ne pas le fatiguer", "Le presser de décider seul", "Éviter de répéter le prix"], answer: 0, why: "Calme, clarté et confiance : c’est ce qui fait décider un senior." },
      { q: "Pour un parent d’adolescent, qui faut-il convaincre et avec quoi ?", options: ["Le parent, qui paie : sécurité de l’acier, caméra et radar de recul, alarme, permis AM dès 14 ans", "L’adolescent seul, avec la vitesse", "Personne, il suffit d’envoyer le lien", "Le grand-père, avec une remise"], answer: 0, why: "Le parent décide et paie : on lui parle sécurité." },
      { q: "Pour NeoDrive, quand une vente est-elle vraiment faite ?", options: ["Quand le client a signé ET que la voiture est livrée ET payée", "Dès que le client dit oui au téléphone", "Dès que la réservation est remplie", "Dès que le client a fait une simulation de crédit"], answer: 0, why: "Signé, livré, payé : une réservation n’est qu’une étape vers la vente." },
    ],
  },

  // ───────────────────────────── A : mental du closer
  {
    key: "mental",
    audience: "both",
    part: "A",
    icon: "💪",
    title: "Mental du closer",
    summary: "Encaisser les « non », rester motivé, une routine quotidienne, s’auto-évaluer après chaque appel, avoir confiance en soi sans mettre de pression au client.",
    lessons: [
      {
        title: "Le « non » fait partie du métier",
        text: [
          "Tous les bons commerciaux entendent beaucoup de « non ». Un « non » n’est pas un échec personnel : souvent, c’est « pas maintenant », « pas encore rassuré » ou « pas le bon moment ».",
          "Après un non, on reste poli et chaleureux : « Je vous remercie pour votre temps. Si vous changez d’avis, je reste à votre disposition. » On note la fiche, et on passe à l’appel suivant avec la même énergie.",
          "Chaque non vous rapproche d’un oui : c’est le nombre d’appels de qualité qui fait les résultats.",
        ],
      },
      {
        title: "Rester motivé",
        list: [
          "Rappelez-vous pourquoi vous faites ce métier : vous aidez des gens à retrouver leur liberté, à rassurer un parent, à rendre un senior autonome.",
          "Fixez-vous des objectifs d’action (nombre d’appels, de comptes-rendus, de rappels faits), pas seulement de ventes : vous maîtrisez vos actions.",
          "Fêtez les petites victoires : un client rassuré, un rappel obtenu, une réservation.",
          "Écoutez ou relisez les vraies livraisons réussies : ce sont des clients contents.",
        ],
      },
      {
        title: "La routine quotidienne",
        list: [
          "Avant 10 h : relire les rappels du jour, les réservations à confirmer, préparer ses fiches.",
          "Dans les horaires d’appel : d’abord les appels manqués, puis les réservations à confirmer, les prospects chauds, les récents, le reste du fichier.",
          "Après chaque appel : le compte-rendu tout de suite.",
          "Une courte pause entre deux séries d’appels pour garder une voix fraîche.",
          "En fin de journée : le rapport du jour, et la liste des rappels du lendemain.",
        ],
      },
      {
        title: "S’auto-évaluer après chaque appel",
        text: ["Trente secondes après chaque appel important, posez-vous ces questions. C’est comme ça qu’on progresse vite."],
        list: [
          "Ai-je plus écouté que parlé ?",
          "Ai-je trouvé la vraie motivation et le vrai frein du client ?",
          "Ai-je rassuré avec des faits (paiement à la livraison, aucun acompte) ?",
          "Ai-je posé une question de closing claire ?",
          "Le compte-rendu est-il fait, avec la date du prochain rappel ?",
          "Qu’est-ce que je ferai mieux au prochain appel ?",
        ],
      },
      {
        title: "La confiance en soi",
        list: [
          "La confiance vient de la préparation : connaître les prix, le barème, les délais, les arguments du fondateur. Plus vous savez, plus vous êtes à l’aise.",
          "Croire au produit : neuve, garantie 2 ans, en acier, payée à la livraison. Vous proposez quelque chose de bien.",
          "Accepter de ne pas tout savoir : « je fais vérifier » est une réponse professionnelle.",
          "S’entraîner : les jeux de rôle du module closing, à deux, régulièrement.",
        ],
      },
      {
        title: "Pas de pression excessive sur le client",
        text: [
          "Un closer confiant n’a pas besoin de forcer. La pression fait fuir, surtout les seniors et les clients méfiants, et elle crée des livraisons annulées.",
          "On guide, on rassure, on demande clairement, puis on respecte la réponse. Un client qui décide sereinement est un client qui sera présent le jour de la livraison.",
        ],
      },
    ],
    say: [
      "« Je vous remercie pour votre temps. Si vous changez d’avis, je reste à votre disposition. »",
      "« Je préfère vous donner une information exacte : je fais vérifier et je vous rappelle. »",
      "« Prenez le temps d’en parler. Je vous rappelle jeudi à 18 h, ça vous va ? »",
    ],
    never: [
      "Prendre un « non » pour soi, ou le faire payer au client suivant.",
      "Mettre la pression pour compenser une mauvaise journée.",
      "Sauter le compte-rendu pour aller plus vite.",
      "Inventer une réponse pour paraître sûr de soi.",
    ],
    quiz: [
      { q: "Que signifie le plus souvent un « non » au téléphone ?", options: ["« Pas maintenant » ou « pas encore rassuré », pas un échec personnel", "Que vous êtes mauvais", "Qu’il faut insister 10 minutes", "Qu’il faut proposer une remise"], answer: 0, why: "On reste chaleureux, on note, on passe à la suite." },
      { q: "Que dire après un non clair ?", options: ["« Je vous remercie pour votre temps. Si vous changez d’avis, je reste à votre disposition. »", "« Vous faites une erreur. »", "« Je vous rappelle demain quand même. »", "Rien, on raccroche"], answer: 0, why: "On laisse toujours une bonne impression." },
      { q: "Quel type d’objectif vous aide le plus à rester motivé ?", options: ["Des objectifs d’action : appels, comptes-rendus, rappels faits", "Uniquement le nombre de ventes", "Aucun objectif", "Battre ses collègues à tout prix"], answer: 0, why: "Vous maîtrisez vos actions ; les ventes suivent." },
      { q: "Quelle est la première chose à faire en début de journée ?", options: ["Relire les rappels du jour et les réservations à confirmer, préparer ses fiches", "Appeler au hasard", "Lire les réseaux sociaux", "Attendre les appels entrants"], answer: 0, why: "La préparation fait la qualité des appels." },
      { q: "Dans quel ordre appeler ?", options: ["Appels manqués, réservations à confirmer, prospects chauds, récents, reste du fichier", "Le reste du fichier d’abord", "Au hasard", "Les plus anciens d’abord"], answer: 0, why: "C’est l’ordre des priorités de l’équipe." },
      { q: "Après chaque appel important, que faites-vous ?", options: ["Le compte-rendu, et 30 secondes d’auto-évaluation", "Rien, j’enchaîne", "J’appelle un ami", "J’efface la fiche"], answer: 0, why: "On progresse en s’évaluant." },
      { q: "Laquelle de ces questions fait partie de l’auto-évaluation ?", options: ["« Ai-je posé une question de closing claire ? »", "« Le client m’a-t-il trouvé drôle ? »", "« Ai-je parlé plus que lui ? Tant mieux. »", "« Ai-je donné une remise ? »"], answer: 0, why: "Écoute, vrai frein, réassurance, closing, compte-rendu, amélioration." },
      { q: "D’où vient surtout la confiance en soi d’un closer ?", options: ["De la préparation et de la connaissance des faits", "Du fait de parler fort", "De l’improvisation", "Des remises qu’il peut donner"], answer: 0, why: "Plus vous savez, plus vous êtes à l’aise." },
      { q: "Vous ne connaissez pas la réponse à une question. Vous…", options: ["Dites « je fais vérifier et je vous rappelle »", "Inventez une réponse pour paraître sûr", "Changez de sujet", "Raccrochez"], answer: 0, why: "C’est une réponse professionnelle." },
      { q: "Pourquoi éviter la pression excessive sur le client ?", options: ["Elle fait fuir, surtout les seniors et les méfiants, et elle crée des livraisons annulées", "Parce que c’est fatigant", "Ce n’est pas grave d’en mettre", "Parce que le client paie déjà un acompte"], answer: 0, why: "Un client serein est présent le jour de la livraison." },
      { q: "Vous venez d’avoir trois refus d’affilée. Que faites-vous ?", options: ["Une courte pause, puis l’appel suivant avec la même énergie, sans pression sur le client", "J’insiste beaucoup plus avec le client suivant", "J’arrête pour la journée", "Je promets une remise au suivant"], answer: 0, why: "Chaque appel est une nouvelle chance." },
    ],
  },

  // ═════════════════════════════ PARTIE B : formation NeoDrive en interne
  // ───────────────────────────── B0 : la parole du fondateur, toujours en tête de la partie B
  ...FONDATEUR_MODULES,

  // ───────────────────────────── B1
  {
    key: "decouvrir",
    audience: "both",
    icon: "🏠",
    title: "Découvrir NeoDrive",
    summary: "Qui nous sommes, ce que nous vendons, comment nous travaillons.",
    lessons: [
      {
        title: "NeoDrive en quelques mots",
        text: [
          "NeoDrive est une marque toulousaine de voitures sans permis 100 % électriques, neuves. La société qui porte la marque s’appelle MK HOLDING (SAS). Son fondateur et dirigeant est Mansour.",
          "Nous sommes une marque toulousaine : tout part de la région de Toulouse, en Haute-Garonne, et nous livrons partout en France métropolitaine.",
        ],
      },
      {
        title: "Notre modèle : la vente directe",
        image: IMG.livraison,
        text: [
          "NeoDrive fonctionne en vente directe de la marque au particulier. Il n’y a ni concession, ni magasin, ni intermédiaire, ni vendeur à payer en plus.",
          "C’est exactement ce qui nous permet d’avoir un des prix les plus bas du marché pour une voiture sans permis électrique neuve.",
          "En échange, c’est nous qui livrons la voiture chez le client, avec notre propre organisation, jusqu’à sa porte. Nous n’avons pas de point d’accueil du public : on ne propose pas au client de venir chercher la voiture.",
        ],
      },
      {
        title: "Ce qui rassure le client",
        image: IMG.confortAvant,
        text: ["Beaucoup de clients ont peur d’acheter à distance. Notre rôle est de les accompagner, pas de les pousser. Les faits qui rassurent :"],
        list: [
          "Pour la Confort (en stock) : le client voit et essaie la voiture à la livraison, et il ne paie qu’à ce moment-là. Aucun acompte.",
          "Une voiture neuve, garantie 2 ans.",
          "Une structure et une carrosserie en acier, pas en plastique : solide et rassurante.",
          "Des vidéos de vraies livraisons sur le site et sur nos réseaux (Facebook, Instagram, TikTok).",
          "Un service après-vente en ligne, avec un suivi de chaque demande.",
        ],
      },
      {
        title: "Nos clients",
        text: ["On rencontre surtout trois profils :"],
        list: [
          "Des parents qui cherchent une voiture pour leur adolescent (dès 14 ans) : on parle sécurité de l’acier, caméra de recul, alarme, au chaud et au sec.",
          "Des seniors : simple à conduire, se gare partout, chauffage, livrée et expliquée à domicile.",
          "Des adultes sans permis ou qui ont perdu leur permis, pour les trajets du quotidien (travail, courses).",
        ],
      },
      {
        title: "Les règles de la maison, à connaître par cœur",
        text: ["Ces règles viennent du fondateur. Elles passent avant tout ce que vous pourriez lire ailleurs (anciens messages, anciennes annonces, habitudes d’autres entreprises) :"],
        list: [
          "Paiement : uniquement par virement instantané, le jour de la livraison, après avoir vu et essayé la voiture. Jamais d’espèces, jamais de chèque, pas de carte bancaire, aucun acompte, pour toutes les versions.",
          "Conseil à donner au client : ajouter notre RIB en bénéficiaire quelques jours avant (cela peut prendre jusqu’à 48 h selon les banques) et vérifier son plafond de virement instantané.",
          "Prix : on dit « dès 3 990 € ». On ne parle jamais de prix revendeur, de prix usine, de prix d’achat ni de marge.",
          "Origine : « NeoDrive est une marque toulousaine », et c’est tout. Jamais « fabriquée en France », jamais un pays ou un lieu de fabrication, jamais d’importation, et on ne dit pas que nous sommes le fabricant. Si le client insiste, Mansour le rappelle.",
          "Délai de la Confort : 1 à 4 semaines, selon la région et la période. Jamais de date ferme avant la confirmation du transporteur.",
          "Chiffres : on n’invente jamais un chiffre (capacité, durée de vie ou prix de la batterie, prix de l’assurance, mensualité, taux). On dit : « un conseiller vous précise ».",
          "Mots interdits avec les clients : « entrepôt », « pardon », « comme convenu », « occasion ». On évite aussi « tout se fait à distance ». Pas de liste de marques concurrentes.",
          "Les messages automatiques et les modèles sont signés « L’équipe NeoDrive » (sauf le modèle de réponse Leboncoin, recopié mot pour mot).",
          "Une seule personne pour le client : le commercial, du premier contact à la livraison. On ne signe et on ne valide jamais rien à la place d’un client.",
        ],
      },
      {
        title: "Le bon ton",
        text: [
          "Nous parlons comme une conseillère de confiance : chaleureuse, simple, honnête. Une seule question utile à la fois (pour qui est la voiture, la ville ou le code postal, l’usage, pour quand).",
          "On préfère « acquérir votre voiture », « en direct de la marque », « sans intermédiaire », « nous vous la livrons » plutôt que « vendre », « vente » ou « achetez maintenant ».",
        ],
      },
    ],
    say: [
      "« NeoDrive est une marque toulousaine qui livre dans toute la France des voitures sans permis électriques neuves. »",
      "« C’est de la vente directe de la marque au particulier, sans intermédiaire : c’est pour ça que nos prix sont parmi les plus bas du marché. »",
      "« Nous vous livrons jusqu’à votre porte. Pour la Confort, vous la voyez, vous l’essayez, et vous payez seulement à la livraison. »",
    ],
    never: [
      "Dire qu’on a un magasin, une concession ou un point de retrait.",
      "Proposer au client de venir chercher la voiture.",
      "Inventer une information sur l’entreprise (chiffres, nombre de clients, etc.).",
      "Dire « fabriquée en France », citer un pays ou un lieu de fabrication, ou parler d’importation : on dit « marque toulousaine ».",
      "Accepter des espèces, un chèque, une carte bancaire ou un acompte.",
    ],
    quiz: [
      { q: "Qu’est-ce que NeoDrive ?", options: ["Une marque toulousaine de voitures sans permis électriques neuves", "Un garage qui vend des voitures sans permis d’occasion", "Un loueur de voitures", "Une concession multimarque"], answer: 0, why: "NeoDrive vend uniquement des voitures sans permis électriques neuves." },
      { q: "D’où part NeoDrive ?", options: ["De la région de Toulouse", "De Paris", "De Lyon", "De Marseille"], answer: 0, why: "NeoDrive est une marque toulousaine : tout part de la région de Toulouse." },
      { q: "Quelle est la société qui porte la marque NeoDrive ?", options: ["MK HOLDING", "Concentrix", "Aixam", "Citroën"], answer: 0, why: "La marque NeoDrive appartient à MK HOLDING (SAS)." },
      { q: "Pourquoi nos prix sont-ils si bas ?", options: ["Vente directe de la marque au particulier, sans concession ni intermédiaire", "Les voitures sont d’occasion", "Nous faisons des promotions permanentes", "Les voitures n’ont pas de garantie"], answer: 0, why: "Pas de concession, pas de magasin, pas d’intermédiaire : c’est ce qui fait le prix." },
      { q: "Un client veut venir chercher la voiture lui-même. Que répondez-vous ?", options: ["Ce n’est pas possible : nous n’avons pas d’accueil du public, nous la livrons jusqu’à sa porte", "Oui, il peut passer au magasin", "Oui, s’il paie un supplément", "Il doit aller chez un concessionnaire"], answer: 0, why: "Nous n’avons pas de point d’accueil : la livraison à domicile fait partie de notre modèle." },
      { q: "Pour la Confort, quand le client paie-t-il ?", options: ["À la livraison, après avoir vu la voiture", "À la réservation", "50 % à la commande, 50 % à la livraison", "Un mois après la livraison"], answer: 0, why: "La Confort est en stock : paiement uniquement à la livraison, aucun acompte." },
      { q: "Qui livre la voiture ?", options: ["NeoDrive, avec sa propre organisation, jusqu’à la porte du client", "La Poste", "Le client doit trouver un transporteur", "Un concessionnaire partenaire"], answer: 0, why: "La livraison est organisée par NeoDrive, partout en France métropolitaine." },
      { q: "En quoi est faite la structure de la voiture ?", options: ["En acier", "En plastique", "En bois", "En carton renforcé"], answer: 0, why: "Structure et carrosserie en acier : plus solide que beaucoup de concurrentes en plastique." },
      { q: "Quelle phrase correspond au bon ton NeoDrive ?", options: ["« Je vous accompagne : pour qui serait la voiture ? »", "« Achetez maintenant, il n’en reste plus beaucoup ! »", "« Il faut vous décider aujourd’hui. »", "« Je vous vends la voiture tout de suite. »"], answer: 0, why: "On accompagne avec une question douce. Jamais de fausse urgence." },
      { q: "Pour un parent qui cherche une voiture pour son ado, quels arguments mettre en avant ?", options: ["La sécurité de l’acier, la caméra de recul, l’alarme, au chaud et au sec", "La vitesse maximale sur autoroute", "La possibilité de transporter 4 personnes", "Le prix des pièces d’occasion"], answer: 0, why: "Pour un ado, les parents veulent avant tout la sécurité et le confort." },
      { q: "Un client demande où la voiture est fabriquée. Que répondez-vous ?", options: ["« NeoDrive est une marque toulousaine » ; s’il insiste, Mansour le rappelle", "« Elle est fabriquée en France »", "Le pays et la ville de l’usine", "« Nous l’importons nous-mêmes »"], answer: 0, why: "Origine : « marque toulousaine » seulement. Jamais de pays, de lieu de fabrication ni d’importation." },
      { q: "Comment le client paie-t-il, quelle que soit la version ?", options: ["Uniquement par virement instantané le jour de la livraison, aucun acompte", "En espèces au livreur", "Par chèque à la commande", "Par carte bancaire sur le site"], answer: 0, why: "Jamais d’espèces, jamais de chèque, pas de carte bancaire, aucun acompte." },
    ],
  },

  // ───────────────────────────── B2
  {
    key: "gamme",
    audience: "both",
    icon: "🚗",
    title: "La gamme et les prix",
    summary: "Les trois versions, leurs prix, leurs délais, et pourquoi on conseille la Confort.",
    lessons: [
      {
        title: "Une voiture, trois versions",
        image: [IMG.confortAvant, IMG.essentielle, IMG.confort, IMG.confortPlus],
        text: [
          "Notre voiture s’appelle la NeoDrive SWITCH. C’est une voiture sans permis électrique (catégorie L6e) : 45 km/h, 2 places, un grand coffre, un moteur électrique de 3 kW. Dimensions : 2,48 m de long, 1,30 m de large, 1,65 m de haut.",
          "Elle se recharge sur une prise électrique classique de la maison (220 V), en 6 h environ.",
        ],
        list: [
          "Confort — 5 990 € : jusqu’à 70 km d’autonomie. EN STOCK, livrée en général en 1 à 4 semaines (parfois plus rapide, selon le transporteur). Paiement à la livraison.",
          "Essentielle — 3 990 € : la plus simple, avec une batterie plus petite (jusqu’à 15 km, pour les tout petits trajets). Fabriquée sur commande : 6 à 8 mois environ.",
          "Confort Plus — 6 990 € : la plus complète, plus d’autonomie (jusqu’à 80 km) et une recharge plus rapide (3 à 4 h environ). Fabriquée sur commande : délai confirmé par un conseiller.",
          "Le paiement : la Confort se règle par virement instantané le jour de la livraison, aucun acompte. L’Essentielle, version d’appel sur commande, se règle à la commande.",
        ],
      },
      {
        title: "Notre objectif : orienter vers la Confort",
        image: IMG.confortArriere,
        text: [
          "La Confort est la version la plus demandée. C’est le meilleur équilibre entre le prix, l’équipement et l’autonomie, et c’est la seule disponible tout de suite.",
          "Si un client demande le délai de l’Essentielle ou de la Confort Plus, on répond honnêtement : elles sont fabriquées uniquement sur commande (Essentielle : 6 à 8 mois environ ; Confort Plus : délai confirmé par un conseiller). La Confort est produite à l’avance parce que c’est celle que la plupart de nos clients choisissent. Si le client veut quand même une version sur commande, on respecte son choix.",
        ],
      },
      {
        title: "Ce que la Confort a en plus de l’Essentielle",
        image: [IMG.confortTableau, IMG.confortSieges],
        text: ["Pour 2 000 € de plus, la Confort apporte :"],
        list: [
          "plus d’autonomie : jusqu’à 70 km, contre jusqu’à 15 km pour l’Essentielle (batterie plus petite, pour les tout petits trajets) ;",
          "le chauffage ;",
          "la caméra de recul et le radar de recul ;",
          "l’assistance en côte : dans une montée, par exemple à un feu rouge, la voiture se bloque pour ne pas reculer sur celle de derrière ;",
          "une alerte au siège si on oublie de couper le contact ;",
          "la radio, le Bluetooth et la prise USB ;",
          "le toit ouvrant avec ventilateurs ;",
          "les pare-soleil, le rétroviseur intérieur et les rétroviseurs réglables ;",
          "les enjoliveurs de roues intégrés ;",
          "l’alarme antivol.",
          "Au total, une dizaine d’équipements que l’Essentielle n’a pas. C’est cela, la différence, et c’est ce qui justifie le prix de la Confort.",
        ],
      },
      {
        title: "Autonomie, recharge, fiabilité",
        text: [
          "Autonomie : on dit toujours « jusqu’à 70 km » pour la Confort et « jusqu’à 80 km » pour la Confort Plus. L’Essentielle a une batterie plus petite : « jusqu’à 15 km, pour les tout petits trajets ». La plupart des trajets du quotidien font moins de 70 km, et on recharge la nuit ou à la maison, sur une simple prise.",
          "L’autonomie réelle dépend de la température, des côtes, du poids transporté et de la conduite : on dit « jusqu’à ».",
          "La voiture est extrêmement fiable : conception simple, peu de composants, structure en acier. On parle de solidité et de simplicité.",
          "Couleurs : selon disponibilité, souvent gris.",
        ],
      },
      {
        title: "Le prix tout compris",
        text: [
          "Depuis le 24 décembre 2026 : Confort 5 990 € + livraison et préparation 350 € + carte grise 150 € = 6 490 € partout en France métropolitaine. Un seul total, quel que soit le département. Pour la Confort Plus : 6 990 € + 350 € + 150 € = 7 490 €.",
          `La ligne « Carte grise » (150 €) : ${CG_DETAIL} ; dont 100 € de taxes d’immatriculation reversées à l’État. La ligne « Livraison et préparation » (350 €) : ${DELIVERY_FLAT_DETAIL}`,
          "Un client qui a commandé avant le 24 décembre 2026 garde l’ancien prix de son bon de commande : Confort 4 990 € + livraison selon sa zone + carte grise (349 € ou 150 € selon la date).",
          "Pour l’Essentielle seulement, la livraison dépend encore du département :",
        ],
        list: [
          "450 € : 31, 81, 82, 32, 09 (Toulouse et départements voisins).",
          "690 € : 11, 12, 46, 47, 33, 65, 66, 34, 30, 40, 24, 19, 87, 15.",
          "790 € : Île-de-France (75, 77, 78, 91, 92, 93, 94, 95), 13, 69, 63, 16, 17, 86.",
          "890 € : tous les autres départements de France métropolitaine.",
          "Corse et outre-mer : sur devis, Mansour s’en occupe.",
          "Exemples de totaux pour l’Essentielle (3 990 € + livraison de la zone + 150 € de carte grise) : 4 590 € (zone 450), 4 830 € (zone 690), 4 930 € (zone 790), 5 030 € (zone 890).",
        ],
      },
      {
        title: "Expliquer les lignes « Carte grise » (150 €) et « Livraison et préparation » (350 €)",
        text: [
          "En plus du prix de la voiture, le client voit deux lignes : « Carte grise » (150 €), pour toutes les démarches d’immatriculation, et « Livraison et préparation » (350 €), pour le transport jusqu’à sa porte et la préparation complète de la voiture par un technicien. Si on ne les explique pas, le client ne voit que des chiffres : expliquez ce qu’il reçoit.",
          `Phrase clé : « ${CG_PITCH} »`,
          "Sur les 150 € de carte grise, 100 € sont des taxes d’immatriculation reversées à l’État ; le reste couvre les démarches et la saisie du dossier. Les 350 € couvrent la livraison et environ 2 heures de technicien. Ce n’est pas une marge cachée : c’est un vrai travail sur SA voiture.",
          "Une commande passée avant le 24 décembre 2026 garde les lignes de son bon de commande (par exemple « Carte grise et mise à la route » à 349 €).",
          "Ce qu’on ne promet pas : des plaques, une voiture « déjà immatriculée » à la livraison, ou un délai pour la carte grise définitive (c’est l’administration qui l’envoie).",
        ],
        list: REGISTRATION_INCLUDES.flatMap(g => [`${g.title} :`, ...g.items.map(i => `• ${i}`)]),
      },
      {
        title: "Expliquer le prix de la livraison",
        text: [
          "Ce n’est pas un colis : c’est un vrai transport sur plateau (remorquage) depuis la région de Toulouse jusqu’à la porte du client, aller et retour, avec l’explication de la voiture à la remise. Pour la Confort et la Confort Plus, la ligne « Livraison et préparation » est à 350 € partout en France métropolitaine (Corse et outre-mer : sur devis).",
          "Même avec la livraison, le total reste très accessible : une voiture neuve, livrée chez vous, carte grise comprise, 6 490 € pour la Confort, partout en France métropolitaine.",
        ],
      },
    ],
    say: [
      "« La plupart de nos clients choisissent la Confort, c’est la voiture la plus équilibrée : elle est en stock, livrée chez vous en général en 1 à 4 semaines, et vous payez à la livraison. »",
      "« Pour 2 000 € de plus que l’Essentielle, vous avez plus d’autonomie (jusqu’à 70 km au lieu de 15), le chauffage, la caméra et le radar de recul, l’assistance en côte, la radio Bluetooth… et vous roulez dans quelques semaines au lieu d’attendre 6 à 8 mois. »",
      "« Elle a jusqu’à 70 km d’autonomie et se recharge sur une prise normale de la maison. »",
      "« Avec la livraison chez vous, la préparation et la carte grise, le total est de 6 490 € tout compris, partout en France métropolitaine. »",
      `« Les 150 €, c’est la carte grise. ${CG_PITCH} Dont 100 € de taxes reversées à l’État. »`,
      "« Les 350 €, c’est la livraison jusqu’à votre porte et la préparation de votre voiture par un technicien, avec un essai routier. »",
    ],
    never: [
      "Dire « 50 km » d’autonomie : on dit « jusqu’à 70 km ».",
      "Parler de « pannes » pendant la vente : la voiture est extrêmement fiable.",
      "Calculer un total au hasard : utiliser le barème (Confort 5 990 € + livraison et préparation 350 € + carte grise 150 € = 6 490 €).",
      "Inventer une caractéristique technique ou un chiffre (poids, pente, capacité, durée de vie ou prix de la batterie, pneus…) : « un conseiller vous précise ».",
      "Faire une remise : le prix est déjà au plus juste.",
      "Présenter les 150 € de carte grise ou les 350 € de livraison et préparation comme « offerts » ou négociables : on explique ce qu’ils comprennent (démarches, livraison, 2 heures de technicien, essai routier).",
      "Inventer une fausse urgence ou un faux stock limité.",
    ],
    quiz: [
      { q: "Quel est le prix de la Confort ?", options: ["5 990 €", "3 990 €", "4 990 €", "6 990 €"], answer: 0, why: "Confort 5 990 €, Essentielle 3 990 €, Confort Plus 6 990 €." },
      { q: "Quel modèle est en stock et livré en général en 1 à 4 semaines ?", options: ["La Confort", "L’Essentielle", "La Confort Plus", "Aucun"], answer: 0, why: "Seule la Confort est en stock. Les deux autres sont fabriquées sur commande." },
      { q: "Quel est le délai de l’Essentielle ?", options: ["6 à 8 mois, fabriquée sur commande", "1 à 4 semaines", "48 heures", "1 an"], answer: 0, why: "L’Essentielle est fabriquée sur commande : 6 à 8 mois. Pour la Confort Plus, le délai est confirmé par un conseiller." },
      { q: "Quand le client paie-t-il une Essentielle ?", options: ["À la commande : c’est la version d’appel, fabriquée sur commande", "Le jour de la livraison, comme la Confort", "Jamais", "En 10 fois"], answer: 0, why: "L’Essentielle se règle à la commande. La Confort, en stock, se règle à la livraison, par virement instantané, sans acompte." },
      { q: "Quelle autonomie annoncez-vous pour la Confort ?", options: ["Jusqu’à 70 km", "50 km", "150 km", "Illimitée"], answer: 0, why: "On dit toujours « jusqu’à 70 km », jamais « 50 km »." },
      { q: "Que fait l’assistance en côte ?", options: ["Dans une montée, la voiture se bloque pour ne pas reculer (par exemple à un feu rouge)", "Elle accélère toute seule dans les côtes", "Elle permet de rouler à 60 km/h", "Elle recharge la batterie en descente"], answer: 0, why: "Elle retient la voiture dans une montée pour ne pas reculer sur la voiture de derrière." },
      { q: "Lequel de ces équipements n’est PAS sur l’Essentielle mais est sur la Confort ?", options: ["La caméra et le radar de recul", "Les deux places", "Le chargeur 220 V", "La batterie"], answer: 0, why: "Caméra et radar de recul, chauffage, radio Bluetooth, toit ouvrant… sont réservés à la Confort." },
      { q: "Combien coûte la ligne « Carte grise » pour une nouvelle commande ?", options: ["150 €", "349 €", "Gratuit", "990 €"], answer: 0, why: `150 € : ${CG_DETAIL}.` },
      { q: "Que comprend la ligne « Livraison et préparation » (350 €) ?", options: ["La livraison devant chez le client, environ 2 heures de préparation et de contrôles par un technicien et un essai routier", "Seulement le transport", "Les plaques et l’assurance", "La carte grise"], answer: 0, why: "350 € partout en France métropolitaine pour la Confort et la Confort Plus. La carte grise est une ligne à part : 150 €." },
      { q: "Un client du 31 (Haute-Garonne) veut une Confort. Combien coûte la ligne « Livraison et préparation » ?", options: ["350 €, comme partout en France métropolitaine", "450 €", "790 €", "890 €"], answer: 0, why: "Confort et Confort Plus : 350 € partout en France métropolitaine. Les zones (450 à 890 €) ne valent plus que pour l’Essentielle." },
      { q: "Un client habite à Paris (75) et veut une Confort. Quel est le total tout compris ?", options: ["6 490 €", "6 129 €", "5 990 €", "6 830 €"], answer: 0, why: "5 990 € + 350 € (livraison et préparation) + 150 € (carte grise) = 6 490 €, comme partout en France métropolitaine." },
      { q: "Comment se recharge la voiture ?", options: ["Sur une prise électrique classique de la maison, en 6 h environ", "Uniquement sur une borne rapide", "À la station-service", "Il faut changer la batterie"], answer: 0, why: "Recharge sur une prise 220 V classique, environ 6 h." },
      { q: "Un client demande une petite remise. Que répondez-vous ?", options: ["Le prix est déjà au plus juste grâce à la vente directe, sans intermédiaire", "Oui, je vous fais 10 %", "Je vous offre la livraison", "Revenez demain, il y aura une promotion"], answer: 0, why: "Pas de remise. Jamais de promesse sans l’accord écrit de Mansour." },
    ],
  },

  // ───────────────────────────── B3
  {
    key: "loi",
    audience: "both",
    icon: "⚖️",
    title: "Ce que dit la loi",
    summary: "Qui peut conduire, l’assurance, la carte grise, la garantie et le droit de rétractation.",
    lessons: [
      {
        title: "Qui peut conduire une voiture sans permis ?",
        text: [
          "Une voiture sans permis (quadricycle léger, catégorie L6e) peut être conduite dès 14 ans en France.",
          "Les personnes nées après le 1er janvier 1988 doivent avoir au minimum le permis AM (l’ancien BSR). Les personnes nées avant 1988 n’ont pas besoin de titre de conduite pour ce type de véhicule.",
          "Une voiture sans permis ne peut pas rouler sur l’autoroute.",
          "C’est au client de vérifier qu’il remplit les conditions pour conduire. En cas de doute sur un cas particulier, on ne s’avance pas : on dit qu’on fait vérifier.",
        ],
      },
      {
        title: "L’assurance",
        text: ["L’assurance est obligatoire avant de rouler. Elle est à la charge du client et n’est pas comprise dans le prix. Le client choisit librement son assureur."],
      },
      {
        title: "La carte grise et le COC",
        text: [
          `Nouvelles commandes : « Carte grise » 150 € — ${CG_DETAIL}. Les clients qui ont commandé avant le 24 décembre 2026 gardent le montant de leur bon de commande (150 € ou 349 € selon la date). Les formalités sont faites par un partenaire extérieur. La carte grise définitive est envoyée par l’administration (ANTS / Imprimerie nationale) : nous ne maîtrisons pas ses délais. On ne promet ni plaques ni voiture « déjà immatriculée » à la livraison : le dossier part après la livraison, avec le COC et le mandat signé.`,
          "Le COC (certificat de conformité) est la « carte d’identité » du véhicule. L’original est remis au client à la livraison, avec la voiture, parce qu’il porte le numéro de châssis (VIN) de cette voiture précise. Sans le COC, pas de carte grise.",
          "Pour la carte grise, le client prépare : sa pièce d’identité, un justificatif de domicile de moins de 6 mois, le COC original, et son permis AM ou BSR s’il en a un.",
        ],
      },
      {
        title: "La garantie : 2 ans",
        text: [
          "La « garantie 2 ans » correspond à la garantie légale de conformité : elle couvre le véhicule pendant 2 ans à partir de la livraison, sans frais pour le client. Il y a aussi la garantie légale des vices cachés.",
          "En plus, NeoDrive garantit le châssis et la structure de la carrosserie contre les défauts de fabrication pendant 2 ans.",
          "La garantie ne couvre pas les dégâts après la livraison (accident, choc, surcharge, mauvaise utilisation, modification) ni l’usure normale (pneus, plaquettes de frein, ampoules, fusibles, essuie-glaces).",
          "Attention : savoir si un problème précis est couvert, c’est une décision de Mansour, jamais du closer.",
        ],
      },
      {
        title: "Le droit de rétractation : 14 jours",
        text: [
          "Comme pour tout achat à distance, le client a 14 jours pour se rétracter, sans donner de raison. Le délai commence le jour où il prend possession du véhicule.",
          "Il informe NeoDrive par une déclaration claire (e-mail ou courrier). Le retour du véhicule est à ses frais. NeoDrive rembourse au plus tard 14 jours après avoir été informée, et peut attendre d’avoir récupéré le véhicule.",
          "Tout cela est écrit dans nos conditions générales de vente (page /cgv du site). En cas de question précise, on renvoie vers les CGV et vers Mansour.",
        ],
      },
      {
        title: "Propriété de la voiture",
        text: ["La voiture reste la propriété de MK HOLDING jusqu’au paiement complet. Les clés et les documents sont remis une fois le paiement reçu."],
      },
    ],
    say: [
      "« La voiture sans permis se conduit dès 14 ans. Si vous êtes né après 1988, il faut le permis AM, l’ancien BSR. »",
      "« Pensez à assurer la voiture avant de rouler : c’est obligatoire. »",
      "« À la livraison, on vous remet le COC original, la carte d’identité de la voiture : c’est avec lui que se fait la carte grise. »",
      "« La voiture est garantie 2 ans. »",
    ],
    never: [
      "Promettre qu’un problème sera pris en charge par la garantie : c’est Mansour qui décide.",
      "Dire que l’assurance est comprise dans le prix.",
      "Promettre un délai pour la carte grise définitive.",
      "Donner un avis juridique sur un cas compliqué : on fait vérifier.",
    ],
    quiz: [
      { q: "À partir de quel âge peut-on conduire une voiture sans permis ?", options: ["14 ans", "16 ans", "18 ans", "12 ans"], answer: 0, why: "Dès 14 ans en France." },
      { q: "Une personne née en 2005 veut conduire la voiture. De quoi a-t-elle besoin ?", options: ["Du permis AM (ancien BSR) au minimum", "De rien du tout", "Du permis B obligatoirement", "D’un permis poids lourd"], answer: 0, why: "Nées après le 1er janvier 1988 : permis AM au minimum." },
      { q: "L’assurance de la voiture est-elle obligatoire ?", options: ["Oui, avant de rouler, à la charge du client", "Non, pas pour une voiture sans permis", "Oui, et elle est comprise dans le prix", "Seulement pour les jeunes"], answer: 0, why: "L’assurance est obligatoire et reste à la charge du client." },
      { q: "Qu’est-ce que le COC ?", options: ["Le certificat de conformité, la « carte d’identité » du véhicule, avec son numéro de châssis", "Un bon de réduction", "Le contrat d’assurance", "La facture de la livraison"], answer: 0, why: "Le COC porte le VIN de la voiture : il est indispensable pour la carte grise." },
      { q: "Quand le client reçoit-il le COC original ?", options: ["À la livraison, avec la voiture", "Par e-mail, à la réservation", "Un an après", "Jamais, NeoDrive le garde"], answer: 0, why: "L’original est remis avec le véhicule, car il porte son VIN." },
      { q: "Combien de temps dure la garantie légale de conformité ?", options: ["2 ans à partir de la livraison", "6 mois", "10 ans", "Elle n’existe pas pour les voitures sans permis"], answer: 0, why: "2 ans à partir de la livraison, sans frais pour le client." },
      { q: "Combien de jours le client a-t-il pour se rétracter après un achat à distance ?", options: ["14 jours", "7 jours", "30 jours", "Aucun"], answer: 0, why: "14 jours, à partir de la prise de possession du véhicule." },
      { q: "Une voiture sans permis peut-elle rouler sur l’autoroute ?", options: ["Non", "Oui", "Oui, la nuit seulement", "Oui, sur la voie de droite"], answer: 0, why: "Un véhicule L6e ne peut pas circuler sur l’autoroute." },
      { q: "Un client demande si son problème de pneu usé est couvert par la garantie. Que faites-vous ?", options: ["Je ne promets rien : l’usure normale n’est en général pas couverte, et c’est Mansour qui décide", "Je lui dis oui, tout est couvert", "Je lui promets un remboursement", "Je lui envoie des pneus neufs"], answer: 0, why: "Les pièces d’usure ne sont pas couvertes, et la décision appartient à Mansour." },
      { q: "Que doit préparer le client pour la carte grise ?", options: ["Pièce d’identité, justificatif de domicile de moins de 6 mois, COC original, permis AM ou BSR s’il en a un", "Seulement son RIB", "Une photo de la voiture", "Rien du tout"], answer: 0, why: "Ce sont les documents demandés sur la page « Préparer ma livraison »." },
    ],
  },

  // ───────────────────────────── B4
  {
    key: "paiement",
    audience: "both",
    icon: "💳",
    title: "Paiement, financement et livraison",
    summary: "Comment le client paie, comment il peut financer, comment se passe la livraison.",
    lessons: [
      {
        title: "Le paiement : à la livraison, par virement instantané",
        text: [
          "Le client paie le jour de la livraison, uniquement par virement instantané, après avoir vu et essayé la voiture. Jamais d’espèces, jamais de chèque, pas de carte bancaire, aucun acompte.",
          "Les coordonnées bancaires (RIB) de MK HOLDING lui sont envoyées quelques jours avant la livraison. Elles figurent aussi sur la page « Préparer ma livraison » du site.",
          "Pour que le virement passe sans souci le jour J, le client doit faire 3 choses à l’avance :",
        ],
        list: [
          "prévenir sa banque qu’il va payer un véhicule à la livraison ;",
          "ajouter le RIB de NeoDrive comme bénéficiaire dans son application, quelques jours avant (cela peut prendre jusqu’à 48 h selon les banques) ;",
          "vérifier son plafond de virement instantané et l’augmenter au moins au prix total (l’augmentation est souvent temporaire : vérifier les dates).",
        ],
      },
      {
        title: "Les versions sur commande",
        text: [
          "L’Essentielle (6 à 8 mois environ) et la Confort Plus (délai confirmé par un conseiller) sont fabriquées sur commande. L’Essentielle se règle à la commande ; la Confort, en stock, se règle par virement instantané le jour de la livraison, aucun acompte.",
          "Des clients proposent souvent de payer avant (« Je peux payer en avance ? », « J’ai un acompte de 1 500 € »). Pour une Confort, on les remercie et on répète : rien n’est payé avant la livraison.",
        ],
      },
      {
        title: "Financement",
        text: [
          "NeoDrive ne fait pas elle-même de paiement en plusieurs fois. Mais le commercial propose les mensualités grâce à un crédit : un prêt de la banque du client ou de son assureur (par exemple la Macif, vers qui le fondateur oriente les clients ; à vérifier avec le client et son organisme). La Macif traite directement avec le client : NeoDrive ne reçoit pas sa réponse, il faut la lui demander.",
          "Le plus simple : faire la simulation avec le client sur la page Financement du site, puis il dépose son dossier en ligne ; c’est l’organisme prêteur qui décide.",
          "On ne donne jamais soi-même un taux ni une mensualité, et on ne promet jamais l’acceptation. Mention à rappeler : « Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager. »",
          "Publicité : une annonce, un SMS, un e-mail ou une publication qui parle de crédit ou de mensualités doit contenir un exemple représentatif (montant, durée, taux, coût total) et cette mention. Jamais « dès XX €/mois » seul, et rien n’est publié sans l’accord du fondateur.",
        ],
      },
      {
        title: "La livraison",
        text: [
          "La voiture est livrée sur plateau, jusqu’à la porte du client, partout en France métropolitaine. Le livreur décharge la voiture, la vérifie avec le client et lui explique la prise en main (recharge, commandes, autonomie).",
          "Délai de la Confort (en stock) : 1 à 4 semaines selon la région et la période, et ça peut être plus rapide : une commande passée cette semaine peut être livrée la semaine suivante, sous réserve de la disponibilité du transporteur et d’un créneau de livraison.",
          "Le commercial appelle le client à l’avance pour fixer le jour et l’heure : c’est lui qui annonce la date, la logistique la lui transmet. On ne promet jamais une date ferme avant la confirmation du transporteur. Les dates peuvent varier un peu selon les conditions de route : on le dit honnêtement au client.",
          "Le client doit être présent (ou une personne de confiance), avec un endroit facile d’accès pour décharger.",
          "En attendant la livraison, on dit au client : « Votre voiture est en cours de préparation. »",
        ],
      },
      {
        title: "La page à envoyer au client",
        text: ["Avant la livraison, on envoie au client la page « Préparer ma livraison » du site : paiement, prise en main de la voiture, carte grise. Ça prend 5 minutes à lire."],
      },
    ],
    say: [
      "« Le jour de la livraison, vous payez par virement instantané, après avoir vu et essayé la voiture. Aucun acompte avant. »",
      "« Ajoutez notre RIB en bénéficiaire quelques jours avant : selon les banques, cela peut prendre jusqu’à 48 h. »",
      "« Pensez à prévenir votre banque, à ajouter notre RIB en bénéficiaire et à vérifier votre plafond de virement instantané. »",
      "« Pour étaler le paiement, le plus simple est de demander un prêt à votre banque ou à votre assureur. Vous pouvez aussi regarder notre page Financement. »",
      "« Votre voiture est en cours de préparation. Nous vous appelons à l’avance pour fixer le jour et l’heure. »",
    ],
    never: [
      "Dire « entrepôt » ou « les voitures arrivent dans notre entrepôt » au client.",
      "Proposer un paiement en plusieurs fois NeoDrive : il n’existe pas.",
      "Proposer ou accepter des espèces, un chèque, une carte bancaire ou un acompte.",
      "Annoncer « dès XX €/mois » sans exemple représentatif de crédit.",
      "Donner un taux de crédit ou une mensualité.",
      "Promettre une date de livraison ferme avant la confirmation du transporteur (et sans l’accord de Mansour).",
      "Demander des coordonnées bancaires au client, ou envoyer un autre RIB que celui de MK HOLDING.",
    ],
    quiz: [
      { q: "Comment le client paie-t-il la Confort ?", options: ["Par virement instantané le jour de la livraison, devant le livreur", "Par carte bancaire sur le site à la réservation", "En espèces un mois plus tard", "Par chèque à la commande"], answer: 0, why: "Paiement à la livraison, par virement instantané, après avoir vu la voiture." },
      { q: "Quelles sont les 3 choses à faire par le client avant la livraison ?", options: ["Prévenir sa banque, ajouter le RIB en bénéficiaire, vérifier son plafond de virement instantané", "Acheter une borne, un câble et des pneus", "Envoyer un acompte, une photo et sa carte vitale", "Rien du tout"], answer: 0, why: "Sans ça, la banque peut bloquer le virement le jour J." },
      { q: "Quand le client reçoit-il le RIB ?", options: ["Quelques jours avant la livraison", "Jamais", "Le jour de la réservation par SMS d’un autre numéro", "Après la livraison"], answer: 0, why: "Le RIB est envoyé quelques jours avant la livraison, pour avoir le temps de l’ajouter." },
      { q: "Un client veut payer en 10 fois. Que répondez-vous ?", options: ["Nous ne faisons pas de paiement en plusieurs fois ; il peut demander un prêt à sa banque ou à son assureur, ou voir la page Financement", "Oui, je vous fais 10 fois sans frais", "Oui, mais avec 5 % de frais", "Impossible d’acheter sans tout l’argent"], answer: 0, why: "Pas de paiement en plusieurs fois NeoDrive : on oriente vers sa banque, son assureur ou la page Financement." },
      { q: "Un client vous demande le taux du crédit. Que faites-vous ?", options: ["Je ne donne pas de taux : il fait sa simulation sur la page Financement ou demande à sa banque", "Je lui donne un taux de mémoire", "Je lui dis 0 %", "Je lui invente une mensualité"], answer: 0, why: "On ne donne jamais soi-même un taux ni une mensualité." },
      { q: "Quelle phrase utiliser pour une voiture pas encore livrée ?", options: ["« Votre voiture est en cours de préparation. »", "« Votre voiture est dans notre entrepôt. »", "« Les voitures arrivent dans notre entrepôt la semaine prochaine. »", "« On ne sait pas où est votre voiture. »"], answer: 0, why: "On ne parle jamais d’« entrepôt » au client." },
      { q: "La date de livraison peut-elle changer un peu ?", options: ["Oui, selon les conditions de route ; on appelle le client à l’avance pour fixer le jour et l’heure", "Non, elle est garantie à la minute", "Oui, de plusieurs mois", "On ne prévient jamais le client"], answer: 0, why: "Les dates peuvent varier légèrement : on prévient et on fixe le rendez-vous ensemble." },
      { q: "Que fait le livreur à la remise ?", options: ["Il décharge, vérifie la voiture avec le client et explique la prise en main", "Il laisse la voiture devant la porte sans rien dire", "Il demande au client de venir la chercher au camion, au bout de la rue", "Il repart avec les clés"], answer: 0, why: "Livraison sur plateau, inspection avec le client et explication de la voiture." },
      { q: "Quelle page du site envoyer au client avant sa livraison ?", options: ["« Préparer ma livraison »", "La page recrutement", "La page d’un concurrent", "Aucune"], answer: 0, why: "Elle explique le paiement, la prise en main et la carte grise." },
      { q: "Quand se paie une Confort ?", options: ["Le jour de la livraison, par virement instantané : aucun acompte", "À la commande", "Six mois après", "Elle est gratuite"], answer: 0, why: "La Confort se règle à la livraison, après avoir vu et essayé la voiture : aucun acompte." },
      { q: "Un client commande la Confort cette semaine. Quand peut-il être livré ?", options: ["En général 1 à 4 semaines, parfois dès la semaine suivante selon le transporteur et les créneaux, sans date ferme avant confirmation", "Demain, c’est garanti", "Dans 6 à 8 mois", "On ne sait jamais"], answer: 0, why: "La Confort est en stock ; la date est fixée quand le transporteur confirme." },
      { q: "Un client veut payer en espèces le jour de la livraison. Que répondez-vous ?", options: ["Le paiement se fait uniquement par virement instantané à la livraison ; je l’aide à le préparer (RIB en bénéficiaire, plafond)", "D’accord pour les espèces", "Il peut payer par chèque", "Il peut payer par carte bancaire au livreur"], answer: 0, why: "Jamais d’espèces, jamais de chèque, pas de carte bancaire." },
    ],
  },

  // ───────────────────────────── B5
  {
    key: "appel",
    audience: "both",
    icon: "📞",
    title: "Le premier appel et la confirmation ferme",
    summary: "Se présenter, écouter, comprendre le besoin, puis confirmer fermement avant toute livraison.",
    lessons: [
      {
        title: "Le déroulé d’un premier appel",
        list: [
          "Se présenter : « Bonjour, je suis [votre prénom], conseillère chez NeoDrive. Vous nous avez contactés au sujet d’une voiture sans permis électrique. Vous avez deux minutes ? »",
          "Écouter : laisser le client parler. Pour qui est la voiture ? Pour quel usage (travail, courses, lycée) ? Combien de kilomètres par jour ? Dans quelle ville ou quel code postal ? Pour quand ?",
          "Répondre au besoin avec 1 ou 2 arguments, pas plus.",
          "Présenter la Confort, donner le prix tout compris (6 490 € partout en France métropolitaine).",
          "Proposer la suite : réservation gratuite sur le site, ou un rappel à une date précise.",
          "Noter tout dans le compte-rendu de l’appel.",
        ],
        text: ["Un bon appel, c’est surtout écouter. Une seule question à la fois."],
      },
      {
        title: "La confirmation ferme : les 3 questions",
        text: ["Avant de programmer une livraison, on pose toujours ces 3 questions, et on attend 3 « oui » clairs :"],
        list: [
          "1. « Je vous confirme : c’est bien la NeoDrive Confort, pour un total de … € tout compris, livraison et carte grise incluses ? »",
          "2. « C’est bien vous qui serez présent à la livraison et qui ferez le paiement ? »",
          "3. « Votre virement instantané est prêt : votre banque est prévenue et votre plafond est suffisant ? »",
        ],
      },
      {
        title: "Hésitation = pas de livraison programmée",
        text: [
          "Si le client hésite (« je dois demander à ma fille », « on verra », « je ne sais pas encore »), on ne programme PAS la livraison. On note « À rappeler » avec une date, et on garde le contact chaleureux.",
          "Nous livrons uniquement des clients sûrs. Une livraison annulée sur place, c’est un aller-retour sur plateau perdu.",
        ],
      },
    ],
    say: [
      "« Pour qui serait la voiture ? »",
      "« Vous feriez combien de kilomètres par jour, à peu près ? »",
      "« Dans quelle ville se ferait la livraison ? Je vous calcule le prix tout compris. »",
      "« Pas de souci, prenez le temps d’en parler. Je vous rappelle jeudi à 18 h, ça vous va ? »",
    ],
    never: [
      "Programmer une livraison sans les 3 « oui » clairs.",
      "Parler sans écouter, ou enchaîner les questions.",
      "Mettre la pression ou inventer une urgence.",
    ],
    quiz: [
      { q: "Quelle est la première chose à faire dans un premier appel ?", options: ["Se présenter et demander si le client a un moment", "Donner tout de suite le RIB", "Parler 10 minutes de la voiture sans s’arrêter", "Demander un acompte"], answer: 0, why: "On se présente, puis on écoute." },
      { q: "Quelle est la qualité la plus importante dans un premier appel ?", options: ["Écouter le besoin du client", "Parler vite", "Insister jusqu’à la réservation", "Raccrocher vite"], answer: 0, why: "Un bon appel, c’est surtout écouter, une question à la fois." },
      { q: "Quelle est la 1re question de la confirmation ferme ?", options: ["Confirmer le modèle et le prix total", "Demander son signe astrologique", "Demander son salaire", "Demander s’il connaît un concurrent"], answer: 0, why: "1) modèle et prix total, 2) qui sera présent et paiera, 3) virement prêt." },
      { q: "Quelle est la 2e question de la confirmation ferme ?", options: ["Est-ce bien vous qui serez présent et qui paierez ?", "Avez-vous un garage ?", "Quelle couleur préférez-vous ?", "Avez-vous déjà eu une voiture ?"], answer: 0, why: "La personne présente doit être celle qui paie." },
      { q: "Quelle est la 3e question de la confirmation ferme ?", options: ["Le virement instantané est-il prêt, la banque prévenue ?", "Voulez-vous un café ?", "Pouvez-vous payer en espèces ?", "Voulez-vous une remise ?"], answer: 0, why: "Sans virement prêt, la livraison risque d’échouer." },
      { q: "Le client dit : « Je dois d’abord demander à ma fille. » Que faites-vous ?", options: ["Je ne programme pas la livraison, je note « À rappeler » avec une date", "Je programme quand même la livraison", "Je lui dis qu’il doit décider maintenant", "Je raccroche"], answer: 0, why: "Toute hésitation = pas de livraison programmée. On ne livre que des clients sûrs." },
      { q: "Pourquoi ne livre-t-on que des clients sûrs ?", options: ["Une livraison annulée sur place, c’est un aller-retour sur plateau perdu", "Parce que c’est la loi", "Parce que le livreur n’aime pas attendre", "Ce n’est pas important"], answer: 0, why: "Chaque livraison coûte cher à organiser." },
      { q: "Combien d’arguments donner à la fois ?", options: ["1 ou 2, selon le besoin du client", "Tous, d’un coup", "Aucun", "Au moins 10"], answer: 0, why: "Un ou deux arguments qui répondent au besoin du client." },
      { q: "Le client dit « on verra ». C’est…", options: ["Une hésitation : pas de livraison programmée", "Un oui ferme", "Un non définitif", "Une demande de remise"], answer: 0, why: "« On verra » n’est pas un oui clair." },
      { q: "Que proposez-vous à un client intéressé mais pas encore décidé ?", options: ["Un rappel à une date précise, ou la réservation gratuite sans paiement", "Un paiement immédiat", "Une remise de 20 %", "D’aller voir un concurrent"], answer: 0, why: "On garde le lien sans pression." },
    ],
  },

  // ───────────────────────────── B6
  {
    key: "objections",
    audience: "both",
    icon: "🛡️",
    title: "Répondre aux objections",
    summary: "Les vraies objections de nos clients, de la plus fréquente à la plus rare : pourquoi ils le disent, quoi répondre, quelle question poser ensuite.",
    lessons: [
      {
        title: "La méthode",
        text: [
          "Une objection n’est pas un refus : c’est une question. On écoute jusqu’au bout, on reformule (« Si je comprends bien, vous avez peur de… »), on répond avec un fait, puis on pose une question de closing.",
          "Si le client refuse vraiment, on le remercie poliment et on s’arrête.",
        ],
      },
      {
        title: "En premier : « J’ai peur » (arnaque, achat en ligne)",
        list: [
          "Pourquoi il le dit : NeoDrive n’existe qu’en ligne, sans concession ; il a souvent vu l’annonce près de chez lui puis découvert que nous sommes à Toulouse.",
          "Réponse : on reprend les arguments du module 1 « Enlever la peur ». Vente directe, en direct de la marque, sans intermédiaire ni concession : c’est ce qui permet un prix dès 3 990 €. Marque toulousaine, les voitures partent de Toulouse et nous livrons jusqu’à sa porte (« Vous êtes à Brest ? On livre à Brest. »). Des vidéos détaillées sur le site pour tout voir. Et surtout : paiement uniquement à la livraison, aucun acompte, il l’essaie le jour de la livraison.",
          "Phrase clé : « Vous ne payez qu’à la livraison, quand vous avez le sourire. »",
          "Question de closing : « Si vous voyez la voiture chez vous et que vous ne payez qu’à ce moment-là, qu’est-ce qui vous retiendrait encore ? »",
        ],
      },
      {
        title: "En premier aussi : « Je vais réfléchir »",
        list: [
          "On ne raccroche pas. On demande calmement : « Bien sûr. Qu’est-ce qui vous empêche d’avancer aujourd’hui ? »",
          "On écoute la réponse en entier : c’est là qu’est le vrai frein (le prix, le paiement, le délai, la peur, l’avis d’un proche…). On traite ce frein précis avec la fiche ci-dessous.",
          "Puis on propose de réserver : « La réservation est gratuite, et vous ne payez qu’à la livraison, aucun acompte. On la fait ensemble ? »",
          "Si le client veut vraiment en parler à un proche : on fixe un rappel à une date précise, sans programmer de livraison.",
        ],
      },
      {
        title: "Ce que nos clients disent vraiment",
        text: [
          "Nous avons relu les messages WhatsApp reçus par notre assistante Hana du 5 novembre au 14 décembre 2026 (environ 1 800 messages, 400 clients différents) et compté combien de clients ont soulevé chaque sujet. Voici le classement, du plus fréquent au plus rare (chiffres arrondis) :",
        ],
        list: [
          "1. Payer en plusieurs fois, crédit, mensualités (« Je peux payer en plusieurs fois ? », « Je n’ai pas autant d’argent d’un coup ») : environ 80 clients.",
          "2. Délai et disponibilité (« Quel est le délai pour la Confort ? », « Il me la faut pour la fin de la semaine », « Possible avant Noël ? ») : environ 70.",
          "3. Prix (« C’est combien ? », « Pourquoi c’est pas cher ? », « Je veux le moins cher ») : environ 65.",
          "4. Livraison (« Ça fait très cher, la livraison », « Je peux la récupérer à Toulouse ? ») : environ 60.",
          "5. Autonomie, batterie, recharge (« La batterie, ça dure combien de temps ? ») : environ 60.",
          "6. Garantie, SAV, pièces, garage près de chez moi : environ 40.",
          "7. Confiance (« Vous êtes où ? », « On peut la voir quelque part ? », « C’est sérieux ou c’est encore une arnaque ? ») : environ 35.",
          "8. Carte grise et plaques : 20. 9. Neuf ou d’occasion, reprise : 17. 10. Permis et âge : 15. 11. Couleurs : 15.",
          "12. Origine (« Ça vient de Chine ? ») : 13. 13. Acompte (« Je peux payer en avance ? ») : 12. 14. Assurance : 11. 15. Espèces, chèque ou carte : 9.",
          "À retenir : les clients parlent surtout d’argent (crédit, prix, livraison) et de délai. Préparez ces réponses par cœur.",
        ],
      },
      {
        title: "Leurs mots exacts, et quoi répondre",
        text: ["Des phrases réellement écrites par nos clients (reformulées, sans nom), avec la réponse qui respecte les règles du fondateur :"],
        list: [
          "« J’ai 1 500 € d’apport et le reste en crédit, c’est possible ? » / « Une mensualité de 110 €, ça passe ? » → On ne calcule jamais de mensualité : le client fait sa simulation sur la page Financement ou demande à sa banque ou à la Macif. Rien n’est versé à NeoDrive avant la livraison.",
          "« Je peux payer en avance ? » / « Je peux donner un acompte de 1 000 € ? » → « C’est gentil, mais ce n’est pas nécessaire : vous payez uniquement le jour de la livraison, par virement instantané, après l’avoir vue et essayée. »",
          "« Payer comment le jour de la livraison ? » / « La livraison, je la paie en liquide ? » → Uniquement par virement instantané. Jamais d’espèces, de chèque ni de carte. Conseil : RIB en bénéficiaire quelques jours avant (jusqu’à 48 h selon les banques), plafond vérifié.",
          "« Il me la faut pour la fin de la semaine » / « Possible avant Noël ? » → « La Confort est en stock : la livraison prend 1 à 4 semaines selon votre région et la période. Dès que le transporteur confirme, nous vous appelons pour fixer le jour. » Aucune date promise.",
          "« La livraison est gratuite ? J’ai vu sur TikTok que tout était gratuit. » / « Ça fait cher, Bordeaux n’est pas si loin de Toulouse. » → Pour la Confort, la ligne « Livraison et préparation » est à 350 € partout en France métropolitaine : c’est un vrai transport sur plateau jusqu’à sa porte, avec la préparation de la voiture. On donne le total exact, sans rien promettre de gratuit.",
          "« Je peux la récupérer à Toulouse ? Je viendrai avec une remorque. » → Nous n’avons pas de point d’accueil : nous livrons jusqu’à sa porte, et il la voit et l’essaie avant de payer.",
          "« La batterie, elle dure combien de temps ? » / « Elle coûte combien à changer ? » / « Une batterie pour 140 km, c’est possible ? » → On n’invente aucun chiffre : « Un conseiller vous précise. » On rappelle seulement l’autonomie annoncée (jusqu’à 70 km pour la Confort) et la recharge sur une prise normale.",
          "« Le garage près de chez moi saura la réparer ? » / « Il y a des concessionnaires dans mon département ? » → Garantie 2 ans ; en cas de problème, un technicien se déplace ; pour une petite pièce, on l’envoie. Pour un cas précis, c’est Mansour qui décide.",
          "« C’est sérieux ou c’est encore une arnaque ? » / « Je ne veux pas envoyer mes papiers sur n’importe quel site. » → Paiement uniquement à la livraison, aucun acompte, aucune coordonnée bancaire demandée ; des vidéos de vraies livraisons et des avis clients.",
          "« Vous êtes où ? On peut la voir quelque part ? » → « Nous sommes une marque toulousaine et nous livrons partout en France. Les vidéos du site montrent tout, et vous l’essayez le jour de la livraison. »",
          "« Vous avez des voitures d’occasion ? » / « Le neuf au prix de l’occasion ? » → On ne reprend pas le mot : « Nous proposons uniquement des voitures neuves, dès 3 990 €, garanties 2 ans. »",
          "« Elle est fabriquée où ? Ça vient de Chine ? » → « NeoDrive est une marque toulousaine. » Puis les faits : neuve, homologuée, garantie 2 ans, en acier. S’il insiste, Mansour le rappelle.",
          "« L’assurance, ça coûte combien ? » / « Je ne trouve pas NeoDrive dans la liste de mon assureur. » → Aucun prix d’assurance. On donne les caractéristiques pour le devis (voiture sans permis électrique L6e, 2 places, 45 km/h, moteur de 3 kW) ; s’il manque une information, on la fait vérifier.",
          "« Elle roule à combien ? » → 45 km/h, pas d’autoroute. « Le BSR suffit ? » / « Mon fils aura 14 ans en juin » → Dès 14 ans, avec le permis AM (l’ancien BSR est valable).",
          "« Vous l’avez en rouge ? En noir ? » → Selon la disponibilité : on fait vérifier, on ne promet jamais une couleur.",
          "« Je préfère parler à une vraie personne. » → On appelle le client, tout simplement : c’est le commercial qui conclut.",
        ],
      },
      {
        title: "1. « Je peux payer en plusieurs fois ? »",
        list: [
          "Pourquoi il le dit : beaucoup de clients n’ont pas la somme d’un coup (« je n’ai pas autant d’argent », « je ne peux pas la régler en une fois »). Certains ont un apport et cherchent à financer le reste.",
          "Réponse : on propose les mensualités grâce à un crédit. NeoDrive ne fait pas elle-même de paiement en plusieurs fois, mais le client peut passer par un prêt de sa banque ou de son assureur (par exemple la Macif, à vérifier avec lui), ou faire la simulation sur la page Financement du site et déposer son dossier en ligne (il peut indiquer un apport). C’est l’organisme prêteur qui décide. On ne donne jamais de taux ni de mensualité, et on rappelle : « Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager. »",
          "Question de closing : « Je vous envoie le lien de la page Financement, et pendant ce temps je vous réserve la Confort gratuitement ? »",
        ],
      },
      {
        title: "2. « Quand est-ce que je l’aurai ? » / « C’est long ? »",
        list: [
          "Pourquoi il le dit : il a souvent besoin de la voiture vite (voiture en panne, travail, rentrée de l’ado), ou il a lu qu’il fallait attendre plusieurs mois.",
          "Réponse : la Confort est en stock : en général 1 à 4 semaines, et ça peut être plus rapide (une commande passée cette semaine peut être livrée la semaine suivante, sous réserve de la disponibilité du transporteur et d’un créneau). On ne promet jamais de date ferme avant la confirmation du transporteur. L’Essentielle est fabriquée sur commande (6 à 8 mois environ), la Confort Plus aussi (délai confirmé par un conseiller). Nous l’appelons pour fixer le jour et l’heure. Une couleur précise : selon disponibilité (souvent gris), on fait vérifier.",
          "Question de closing : « Vous en auriez besoin pour quand ? La Confort est en stock : on peut vous la livrer rapidement. On la réserve ? »",
        ],
      },
      {
        title: "3. « 70 km, ce n’est pas assez » / « Comment je la recharge ? »",
        list: [
          "Pourquoi il le dit : il ne connaît pas encore ses vrais besoins, ou il a peur de tomber en panne de batterie. Certains n’ont pas de prise à la maison.",
          "Réponse : jusqu’à 70 km pour la Confort, jusqu’à 80 km pour la Confort Plus. L’Essentielle a une batterie plus petite : jusqu’à 15 km, pour les tout petits trajets. La plupart des trajets du quotidien font moins. Elle se recharge sur une prise classique de la maison (220 V), en 6 h environ, la nuit. L’autonomie réelle dépend du froid, des côtes, du poids et de la conduite. Pour une question précise (borne publique, panneaux solaires, durée de vie ou prix de la batterie…), on n’invente rien : « un conseiller vous précise ».",
          "Question de closing : « Vous faites combien de kilomètres par jour, à peu près ? » Puis : « Alors la Confort couvre largement vos trajets. On la réserve ? »",
        ],
      },
      {
        title: "4. « Je peux la voir ? L’essayer ? Ce n’est pas une arnaque ? »",
        image: { src: "/neodrive-switch/photos/confort-transport-dechargement.jpg", alt: "NeoDrive SWITCH transportées sur plateau avant leur livraison", caption: "Livraison sur plateau, essai chez le client", width: 1152, height: 1536 },
        list: [
          "Pourquoi il le dit : il n’y a pas de magasin ; il veut toucher la voiture avant de s’engager. Certains proposent de venir la chercher à Toulouse.",
          "Réponse : nous n’avons pas d’accueil du public, c’est ce qui permet nos prix. Des vidéos détaillées sur notre site lui montrent tout. Pour l’essayer : on la lui livre et il ne paie qu’à la livraison ; le jour J, il l’essaie avant de payer. Droit de rétractation de 14 jours. On ne demande jamais de coordonnées bancaires, et la réservation est gratuite.",
          "Question de closing : « Le plus simple, c’est que vous la découvriez chez vous et que vous ne payiez qu’à ce moment-là. On réserve votre livraison ? »",
        ],
      },
      {
        title: "5. « Et s’il y a un problème ? Il n’y a pas de garage près de chez moi. »",
        list: [
          "Pourquoi il le dit : il n’a pas de concession NeoDrive près de chez lui et a peur de rester bloqué ; certains ont déjà eu une sans permis que personne ne savait réparer.",
          "Réponse : la voiture est très fiable (zéro panne sur les 12 derniers mois, sauf un cas dû au non-respect des consignes) et repose sur 3 composants principaux : moteur, contrôleur, onduleur. Elle est garantie 2 ans. En cas de problème, nous envoyons un technicien chez le client qui répare la voiture ; pour une petite pièce (une ampoule), on lui envoie la pièce. Les pièces sont disponibles sur notre site, et le SAV s’ouvre en ligne avec un suivi.",
          "Pour un cas précis (est-ce couvert, quand passe le technicien), c’est Mansour qui décide : on ne promet ni date ni prise en charge.",
          "Question de closing : « Avec un technicien qui se déplace et les pièces disponibles en ligne, est-ce que ça vous rassure pour avancer ? »",
        ],
      },
      {
        title: "6. « C’est trop cher » / « La livraison est chère »",
        list: [
          "Pourquoi il le dit : il compare avec une sans permis qui a déjà roulé, ou il découvre le prix de la livraison depuis Toulouse.",
          "Réponse : le client économise 3 000 à 4 000 €, voire plus, par rapport au circuit classique : pas d’intermédiaire, pas de budget publicitaire de grande marque, pas de réseau de revendeurs ; c’est de la vente directe, en direct de la marque. Neuve dès 3 990 €, la Confort à 5 990 € avec un excellent équipement de série. Pas de remise : le prix est déjà au plus juste. On ne cite pas les prix d’autres marques.",
          "La livraison : c’est un vrai transport en camion depuis Toulouse jusque chez lui (le carburant, le chauffeur qui lui amène la voiture), avec la prise en main expliquée. Et même livraison comprise, le coût total reste bien plus bas qu’ailleurs.",
          "Le coût d’utilisation aussi est bas : pas de contrôle technique pendant 5 ans, pas d’entretien comme sur un diesel.",
          "Question de closing : « Je vous calcule le prix exact tout compris, livré chez vous ? Vous êtes dans quel département ? »",
        ],
      },
      {
        title: "7. « Vous avez de l’occasion ? Vous reprenez mon ancienne voiture ? Et à la revente ? »",
        list: [
          "Pourquoi il le dit : il cherchait une voiture qui a déjà roulé, moins chère, ou il veut se débarrasser de son ancien véhicule, ou il pense à la valeur future.",
          "Réponse : on ne reprend jamais le mot « occasion ». Nous proposons uniquement des voitures neuves, dès 3 990 €, garanties 2 ans. Par rapport à une vieille sans permis qui a déjà beaucoup roulé : garantie, zéro frais, pas de contrôle technique pendant 5 ans, environ 2 000 € d’économies sur 3 ans, la voiture est quasiment remboursée par les économies. Pas de reprise : le mieux est de vendre l’ancien véhicule de son côté. On ne promet jamais de valeur de revente ; on rappelle ce qui garde une voiture en bon état : carrosserie en acier qui ne se fissure pas, conception simple, pièces disponibles.",
          "Question de closing : « Pour un budget très raisonnable, vous avez une voiture neuve et garantie. On regarde le total livré chez vous ? »",
        ],
      },
      {
        title: "8. « Et la carte grise ? »",
        list: [
          "Pourquoi il le dit : il ne sait pas qui s’en occupe ni combien ça coûte ; après livraison, certains s’inquiètent du délai de la carte grise définitive.",
          `Réponse : la ligne « Carte grise » (150 € pour une nouvelle commande) est comprise dans le prix total. « ${CG_PITCH} » Concrètement : démarches faites pour lui, certificat provisoire (CPI) pour rouler en attendant la carte grise définitive, taxes d’immatriculation comprises. La préparation de la voiture par un technicien est dans la ligne « Livraison et préparation » (350 €). Le COC original est remis à la livraison. La carte grise définitive est envoyée par l’administration : on ne promet pas de délai.`,
          "Question de closing : « Tout est compris dans le total que je vous ai donné. On passe à la réservation ? »",
        ],
      },
      {
        title: "9. « Elle vient de Chine ? C’est de la qualité ? »",
        image: { src: "/neodrive-switch/photos/confort-exterieur-arriere.jpg", alt: "Vue arrière réelle de la NeoDrive SWITCH Confort", caption: "Structure et carrosserie en acier", width: 1536, height: 1152 },
        list: [
          "Pourquoi il le dit : il a peur que la voiture soit fragile, ou il veut savoir si elle est conforme.",
          "Réponse (règle du fondateur) : « NeoDrive est une marque toulousaine. » On ne parle jamais d’un pays ni d’un lieu de fabrication, jamais d’importation, et on ne dit pas que nous sommes le fabricant. On rassure avec les faits : homologuée en voiture sans permis (catégorie L6e), livrée avec son certificat de conformité (COC), neuve, garantie 2 ans, structure et carrosserie en acier, conception simple, zéro panne sur les 12 derniers mois sauf un cas dû au non-respect des consignes. Si le client insiste, on propose que Mansour le rappelle.",
          "Question de closing : « Avec la garantie 2 ans et le paiement à la livraison, vous ne prenez aucun risque. On la réserve ? »",
        ],
      },
      {
        title: "10. « Et l’assurance ? »",
        list: [
          "Pourquoi il le dit : il veut connaître le coût total, ou son assureur lui demande des informations pour le devis.",
          "Réponse : l’assurance est obligatoire avant de rouler, à la charge du client, et il choisit librement son assureur. On ne donne jamais de prix d’assurance. Pour le devis : voiture sans permis électrique, catégorie L6e, 2 places, 45 km/h, moteur électrique de 3 kW. S’il manque une information à l’assureur, on fait vérifier et on la lui envoie.",
          "Question de closing : « Vous pouvez faire votre devis tranquillement pendant que je vous réserve la voiture : la réservation est gratuite. On y va ? »",
        ],
      },
      {
        title: "Quand le client parle d’une autre marque",
        list: [
          "On ne fait jamais de liste de marques concurrentes et on ne critique personne.",
          "Si le client cite lui-même un modèle, on revient à nos faits : neuve dès 3 990 €, structure et carrosserie en acier, équipement de série sur la Confort (chauffage, caméra et radar de recul, radio Bluetooth, alarme), garantie 2 ans, paiement uniquement à la livraison.",
          "Pour la Citroën Ami seulement, quand le client en parle, on peut reprendre les faits de notre page comparative (voir le module du fondateur).",
        ],
        text: ["Et on ne renvoie jamais un client vers un concurrent, vers une voiture qui a déjà roulé ou vers Leboncoin."],
      },
    ],
    say: [
      "« Vous ne payez qu’à la livraison, quand vous avez le sourire. »",
      "« Bien sûr. Qu’est-ce qui vous empêche d’avancer aujourd’hui ? »",
      "« Nous ne faisons pas de paiement en plusieurs fois, mais vous pouvez faire une simulation sur notre page Financement, ou demander à votre banque. »",
      "« La Confort est en stock : livrée chez vous en général en 1 à 4 semaines, parfois plus rapide. »",
      "« Vous faites combien de kilomètres par jour, à peu près ? »",
      "« En cas de problème, nous envoyons un technicien chez vous ; pour une petite pièce, on vous l’envoie. »",
      "« Vous pouvez réserver gratuitement sur le site, sans aucun paiement. »",
    ],
    never: [
      "Raccrocher sur un « je vais réfléchir » sans avoir demandé ce qui bloque.",
      "Critiquer une autre marque ou dire du mal d’un concurrent avec autre chose que des faits.",
      "Envoyer un client vers une voiture qui a déjà roulé, Leboncoin ou un concurrent.",
      "Citer une liste de marques concurrentes, ou dire le mot « occasion » au client.",
      "Donner un chiffre absent de la formation (batterie, assurance, mensualité, taux) : « un conseiller vous précise ».",
      "Parler d’un pays ou d’un lieu de fabrication, ou d’importation.",
      "Promettre une remise, une valeur de revente, un taux de crédit ou une date de carte grise.",
      "Promettre, pour un cas précis, une prise en charge ou une date de passage du technicien : c’est Mansour qui décide.",
      "Insister quand le client a clairement dit non.",
    ],
    quiz: [
      { q: "Le client dit : « Je vais réfléchir. » Que faites-vous en premier ?", options: ["Je ne raccroche pas et je demande calmement : « Qu’est-ce qui vous empêche d’avancer aujourd’hui ? »", "Je dis « d’accord, au revoir » et je raccroche", "Je lui propose une remise pour décider tout de suite", "Je lui dis que l’offre se termine ce soir"], answer: 0, why: "On cherche le vrai frein, on le traite, puis on propose de réserver." },
      { q: "D’après les conversations de Hana, quel sujet revient le plus souvent ?", options: ["Le paiement en plusieurs fois et le crédit", "L’assurance", "La couleur de la voiture", "La vitesse maximale"], answer: 0, why: "Crédit et paiement en plusieurs fois (environ 80 clients), puis le délai (environ 70) et le prix (environ 65)." },
      { q: "Un client demande : « Je peux payer en plusieurs fois ? » Votre réponse ?", options: ["Je propose des mensualités par un crédit : sa banque ou son assureur, ou la simulation et le dossier sur la page Financement", "Oui, en 4 fois sans frais", "Oui, avec un acompte de 30 %", "Non, il faut avoir tout l’argent, tant pis"], answer: 0, why: "On oriente vers la banque, l’assureur ou la page Financement, sans jamais donner de taux." },
      { q: "« C’est long ? » Quel délai annoncez-vous pour la Confort ?", options: ["En stock : en général 1 à 4 semaines, parfois dès la semaine suivante, sans date ferme avant confirmation du transporteur", "6 à 8 mois", "Livraison garantie le lendemain", "Je ne sais pas"], answer: 0, why: "Seule la Confort est en stock ; les deux autres versions sont sur commande (6 à 8 mois)." },
      { q: "« Je veux l’essayer avant d’acheter. » Quelle est la bonne réponse ?", options: ["On vous la livre, vous ne payez qu’à la livraison : le jour J, vous l’essayez avant de payer", "Venez l’essayer dans notre magasin de Toulouse", "Payez un acompte et on vous prête la voiture une semaine", "L’essai n’est pas possible"], answer: 0, why: "Pas d’accueil du public : l’essai se fait chez le client, le jour de la livraison." },
      { q: "« Il n’y a pas de garage près de chez moi, et s’il y a un problème ? » Que répondez-vous ?", options: ["Voiture très fiable, garantie 2 ans ; en cas de problème on envoie un technicien chez vous, et pour une petite pièce on vous l’envoie", "Il faudra ramener la voiture à Toulouse", "Débrouillez-vous avec un garage", "Il n’y aura jamais de problème, c’est garanti à vie"], answer: 0, why: "Technicien chez le client ou envoi de la pièce ; pour un cas précis, Mansour décide." },
      { q: "Un client cherche une occasion moins chère. Vous…", options: ["Rappelez le neuf dès 3 990 €, garanti 2 ans, et environ 2 000 € d’économies sur 3 ans face à une vieille sans permis qui a déjà beaucoup roulé, sans prononcer le mot « occasion »", "Lui conseillez Leboncoin", "Lui proposez une reprise de son ancienne voiture", "Lui promettez une bonne valeur de revente"], answer: 0, why: "Pas d’occasion, pas de reprise, pas de promesse de revente, jamais de renvoi vers l’occasion." },
      { q: "« La carte grise, c’est en plus ? » Pour une nouvelle commande, vous répondez…", options: ["La ligne « Carte grise » (150 €) est comprise dans le prix total", "Oui, elle coûte 1 000 € en plus", "Le client doit tout faire seul, sans COC", "Elle est gratuite et arrive en 24 h"], answer: 0, why: "150 € compris dans le total ; on ne promet pas le délai de la carte grise définitive." },
      { q: "« Elle vient de Chine ? » Quelle réponse est correcte ?", options: ["« NeoDrive est une marque toulousaine » ; puis les faits : homologuée L6e avec son COC, garantie 2 ans, en acier ; s’il insiste, Mansour le rappelle", "« Non, elle est entièrement fabriquée en France »", "Donner le pays et la ville de l’usine", "« Oui, nous l’importons nous-mêmes »"], answer: 0, why: "Ni pays, ni lieu de fabrication, ni importation : « marque toulousaine », puis des faits rassurants." },
      { q: "L’assureur du client lui demande des informations pour le devis. Que lui donnez-vous ?", options: ["Voiture sans permis électrique L6e, 2 places, 45 km/h, moteur de 3 kW ; et on fait vérifier s’il manque quelque chose", "Un tarif d’assurance inventé", "On lui dit que l’assurance est comprise", "On lui dit que l’assurance n’est pas obligatoire"], answer: 0, why: "L’assurance est obligatoire, à sa charge, chez l’assureur de son choix." },
      { q: "Après avoir répondu à une objection, que faites-vous ?", options: ["Je pose une question de closing (par exemple : « On la réserve ? »)", "Je raccroche", "J’enchaîne sur un autre sujet sans rien demander", "Je répète l’objection du client"], answer: 0, why: "Chaque réponse se termine par une question qui fait avancer." },
      { q: "Le client dit clairement « non merci, ça ne m’intéresse pas ». Vous…", options: ["Le remerciez poliment et vous arrêtez", "Le rappelez tous les jours", "Lui proposez une remise", "Insistez encore 10 minutes"], answer: 0, why: "Un « je vais réfléchir » se travaille ; un non clair se respecte." },
      { q: "« Je peux donner un acompte de 1 000 € pour la bloquer ? » Que répondez-vous ?", options: ["Ce n’est pas nécessaire : il paie uniquement le jour de la livraison, par virement instantané, après l’avoir vue et essayée", "Oui, merci, je vous envoie le RIB", "Oui, mais en espèces", "Oui, l’acompte accélère la livraison"], answer: 0, why: "Aucun acompte, pour aucune version." },
      { q: "« La batterie, elle dure combien d’années ? » Vous…", options: ["Ne donnez aucun chiffre : « un conseiller vous précise »", "Dites « 10 ans » pour rassurer", "Dites « à vie »", "Inventez un prix de remplacement"], answer: 0, why: "On n’invente jamais un chiffre (durée de vie, capacité, prix de la batterie)." },
    ],
  },

  // ───────────────────────────── B : sécuriser la vente
  {
    key: "securiser",
    audience: "both",
    icon: "🔒",
    title: "Méthodologie : sécuriser la vente",
    summary: "Ne planifier une livraison qu’avec un client vraiment engagé : vérifier, confirmer, prendre la commande avec lui, lui faire signer lui-même.",
    lessons: [
      {
        title: "Le risque : un camion pour rien",
        image: { src: "/neodrive-switch/photos/confort-transport-dechargement.jpg", alt: "NeoDrive SWITCH transportées sur plateau avant leur livraison", caption: "Chaque livraison mobilise un camion et un chauffeur", width: 1152, height: 1536 },
        text: [
          "Pour chaque livraison, nous organisons un vrai transport en camion depuis Toulouse, avec un chauffeur. Si le client se désiste le jour de la livraison, tout ce déplacement est perdu : c’est très coûteux pour l’entreprise.",
          "Notre règle : on ne planifie une livraison qu’avec un client clairement engagé. Ce n’est pas de la méfiance envers le client : c’est ce qui nous permet de garder des prix bas pour tout le monde.",
        ],
      },
      {
        title: "Vérifier que le client est vraiment prêt",
        text: ["Avant de planifier, on vérifie calmement chaque point. Si un seul point est flou, on ne planifie pas encore."],
        list: [
          "Le budget : le client a bien le montant total, ou son financement est accepté par écrit par l’organisme.",
          "L’adresse : l’adresse exacte de livraison, avec un endroit facile d’accès pour décharger.",
          "La date : un créneau où il est sûr d’être disponible (on ne promet pas de date avant la confirmation du transporteur).",
          "Qui sera présent : le client lui-même (ou une personne de confiance), et c’est bien la personne qui paie.",
          "Le mode de paiement à la livraison : virement instantané prêt (banque prévenue, RIB ajouté en bénéficiaire, plafond suffisant).",
        ],
      },
      {
        title: "Confirmer clairement l’engagement",
        text: ["On termine par les 3 questions de la confirmation ferme, et on attend 3 « oui » clairs :"],
        list: [
          "« Je vous confirme : c’est bien la NeoDrive Confort, pour un total de … € tout compris, livraison et carte grise incluses ? »",
          "« C’est bien vous qui serez présent à la livraison et qui ferez le paiement ? »",
          "« Votre virement instantané est prêt : votre banque est prévenue et votre plafond est suffisant ? »",
          "Un « je pense », « normalement » ou « on verra » n’est pas un oui : on note « À rappeler » avec une date, et on ne planifie pas.",
        ],
      },
      {
        title: "Prendre la commande avec le client, au téléphone",
        text: [
          "N’hésitez pas à prendre la commande directement avec le client pendant l’appel, sur notre site de réservation : vous l’aidez à remplir chaque étape, ensemble, pendant qu’il est décidé.",
          "MAIS la signature est toujours faite par le client lui-même. Vous lui envoyez le lien, et c’est lui qui signe, de sa main, sur son téléphone ou son ordinateur. Le commercial ne signe jamais et ne valide jamais rien à la place du client (réservation, confirmation, formulaire, document), même s’il le demande.",
        ],
        list: [
          "« Je vous accompagne pour la réservation : on la remplit ensemble, ça prend quelques minutes. »",
          "« Je vous envoie le lien : c’est vous qui signez, directement sur votre téléphone. Dites-moi quand c’est fait. »",
        ],
      },
      {
        title: "Après la signature",
        list: [
          "Vérifier que la réservation signée est bien arrivée.",
          "Envoyer la page « Préparer ma livraison » (paiement, prise en main, carte grise).",
          "Noter dans le CRM : modèle, total, adresse, qui sera présent, mode de paiement, préférences de créneau.",
          "Rappeler le client quelques jours avant la livraison pour reconfirmer que tout est prêt.",
        ],
      },
    ],
    say: [
      "« Pour que tout se passe bien le jour J, je vérifie trois petites choses avec vous. »",
      "« Je vous accompagne pour la réservation : on la remplit ensemble. »",
      "« Je vous envoie le lien : c’est vous qui signez, directement sur votre téléphone. »",
    ],
    never: [
      "Planifier une livraison sans les 3 « oui » clairs.",
      "Planifier une livraison si le budget, l’adresse, la date, la personne présente ou le paiement ne sont pas clairs.",
      "Signer ou valider quoi que ce soit à la place du client, même s’il le demande.",
      "Présenter cette vérification comme de la méfiance : on l’explique avec le sourire, c’est pour que tout se passe bien.",
    ],
    quiz: [
      { q: "Pourquoi faut-il sécuriser la vente avant de planifier une livraison ?", options: ["Un désistement le jour J fait perdre un transport en camion avec chauffeur, très coûteux", "Parce que la loi l’impose", "Pour pouvoir demander un acompte", "Ce n’est pas important"], answer: 0, why: "Chaque livraison mobilise un camion et un chauffeur depuis Toulouse." },
      { q: "Quels points vérifier avant de planifier ?", options: ["Budget, adresse, date, qui sera présent, mode de paiement à la livraison", "La couleur préférée et le signe astrologique", "Seulement le prénom", "Rien, on planifie et on verra"], answer: 0, why: "Si un seul point est flou, on ne planifie pas encore." },
      { q: "Le client dit : « Normalement je serai là. » Vous…", options: ["Considérez que ce n’est pas un oui clair : vous fixez un rappel et ne planifiez pas encore", "Planifiez la livraison", "Lui demandez un acompte", "Annulez sa réservation"], answer: 0, why: "« Normalement », « je pense », « on verra » ne sont pas des oui." },
      { q: "Le client paie avec un crédit. Quand peut-on planifier ?", options: ["Quand le financement est accepté par écrit par l’organisme", "Dès qu’il a fait la simulation", "Dès qu’il en a parlé à sa banque", "Jamais"], answer: 0, why: "Le budget doit être sûr avant de mobiliser un transport." },
      { q: "Peut-on prendre la commande avec le client au téléphone, sur le site de réservation ?", options: ["Oui, on la remplit ensemble, mais c’est le client qui signe lui-même via le lien", "Non, jamais", "Oui, et le commercial signe à sa place", "Oui, si le client paie d’abord"], answer: 0, why: "On accompagne, le client signe." },
      { q: "Le client vous dit : « Signez pour moi, je vous fais confiance. » Que faites-vous ?", options: ["Je refuse gentiment et je lui envoie le lien : c’est lui qui signe", "Je signe pour lui", "Je demande à un collègue de signer", "Je signe et je le préviens après"], answer: 0, why: "Le commercial ne signe jamais à la place du client." },
      { q: "Quelle est la 3e question de la confirmation ferme ?", options: ["« Votre virement instantané est prêt : banque prévenue et plafond suffisant ? »", "« Vous avez un garage ? »", "« Vous préférez quelle couleur ? »", "« Vous connaissez un concurrent ? »"], answer: 0, why: "1) modèle et total, 2) présent et paie, 3) virement prêt." },
      { q: "Après la signature, que faites-vous ?", options: ["Vérifier la réservation, envoyer « Préparer ma livraison », tout noter dans le CRM, rappeler avant la livraison", "Rien, c’est fini", "Lui proposer la Confort Plus", "Lui demander son code bancaire"], answer: 0, why: "Le suivi après signature évite les mauvaises surprises le jour J." },
      { q: "Comment présenter ces vérifications au client ?", options: ["Avec le sourire : « Pour que tout se passe bien le jour J, je vérifie trois petites choses »", "« Je ne vous fais pas confiance »", "« Si vous annulez, vous paierez »", "On ne lui dit rien"], answer: 0, why: "On rassure, on ne fait jamais peur." },
      { q: "À qui doit-on livrer ?", options: ["À un client clairement engagé, présent, qui a préparé son paiement", "À tous ceux qui ont rempli le formulaire", "À n’importe quelle personne à l’adresse", "Aux clients qui n’ont pas répondu"], answer: 0, why: "Nous livrons uniquement des clients sûrs." },
    ],
  },

  // ───────────────────────────── B : suivi des clients
  {
    key: "suivi",
    audience: "both",
    icon: "📅",
    title: "Suivi des clients",
    summary: "Quand rappeler, combien de fois sans harceler, quoi noter dans le CRM, et comment écrire une relance courte et rassurante.",
    lessons: [
      {
        title: "Pourquoi le suivi fait la vente",
        text: [
          "Très peu de clients décident au premier appel. La plupart réservent après un deuxième ou un troisième échange, quand ils ont eu le temps d’en parler et de se rassurer. Un client bien suivi, c’est un client qui revient vers nous plutôt que vers un autre.",
          "Le bon suivi est régulier, utile et respectueux : on rappelle quand c’est prévu, on apporte une réponse ou une information, et on n’insiste jamais lourdement.",
        ],
      },
      {
        title: "Quand rappeler",
        list: [
          "Un nouveau contact : le jour même ou le lendemain. Plus on rappelle vite, plus le client se souvient de nous.",
          "Un client qui a demandé un rappel : exactement au jour et à l’heure convenus. C’est une promesse.",
          "Un client qui doit « en parler » à un proche : on fixe ensemble la date du rappel avant de raccrocher (« Je vous rappelle jeudi à 18 h, ça vous va ? »).",
          "Un client qui a réservé : quelques jours avant la livraison, pour reconfirmer que tout est prêt.",
          "Toujours dans les horaires (heure de France) : 10 h – 13 h et 14 h – 20 h, jamais entre 13 h et 14 h. Les anciens contacts : du lundi au vendredi seulement. Le samedi : uniquement les clients qui ont demandé à être appelés. Jamais le dimanche ni les jours fériés.",
        ],
      },
      {
        title: "Combien de fois, sans harceler",
        list: [
          "Pas plus d’un appel par jour au même client.",
          "Injoignable : 3 essais sur une semaine, à des moments différents (matin, début d’après-midi, fin de journée), puis un message écrit court.",
          "Après le message, si rien ne revient : on laisse le client tranquille et on note la fiche. Il peut revenir vers nous quand il veut.",
          "Avant d’écrire, regardez l’historique de la fiche : Hana envoie déjà au plus 2 relances WhatsApp automatiques par prospect. On ne double pas une relance.",
          "Un client qui a réservé ou acheté n’est plus suivi par Hana : c’est vous, son seul interlocuteur, qui le suivez jusqu’à la livraison.",
          "STOP, « ne me rappelez plus » ou un non clair : on arrête tout de suite et définitivement, et on le note.",
        ],
      },
      {
        title: "Que noter dans le CRM après chaque appel",
        text: ["Le compte-rendu est court, mais complet : un collègue doit pouvoir reprendre le client sans rien lui redemander."],
        list: [
          "Le résultat de l’appel (Injoignable, Messagerie, À rappeler, Intéressé, Devis envoyé, Réservation, Pas intéressé, Mauvais numéro).",
          "Pour qui est la voiture, l’usage, la ville ou le département.",
          "Le modèle qui l’intéresse et le total tout compris annoncé.",
          "Son vrai frein (paiement, délai, peur, avis d’un proche…) et ce que vous avez répondu.",
          "La date et l’heure du prochain rappel.",
          "Exemple : « Mme D., 64 ans, Albi (81). Pour elle, courses et médecin. Confort, total 6 490 €. Frein : veut l’avis de son fils. Rappel jeudi 18 h. »",
        ],
      },
      {
        title: "Les relances écrites : courtes et rassurantes",
        text: ["Un message de relance tient en 3 ou 4 phrases : un rappel du contexte, un fait rassurant, une seule question. Vouvoiement, sans faute, jamais de pression."],
        list: [
          "« Bonjour Madame Durand, c’est Julie de NeoDrive. Je reviens vers vous au sujet de la Confort : pour rappel, vous ne payez qu’à la livraison, aucun acompte. Avez-vous pu en parler à votre fils ? Je reste à votre disposition. »",
          "« Bonjour Monsieur Martin, je n’ai pas réussi à vous joindre. La Confort est en stock et je peux vous calculer le prix exact livré chez vous. Quel moment vous arrange pour un appel ? »",
          "Si la fenêtre WhatsApp de 24 h est fermée, on ne peut pas écrire librement : on appelle.",
        ],
      },
    ],
    say: [
      "« Je vous rappelle jeudi à 18 h, ça vous va ? »",
      "« Avez-vous pu en parler à votre fils ? »",
      "« Quel moment vous arrange pour un appel ? »",
      "« C’est noté, nous ne vous recontacterons plus. Bonne journée. »",
    ],
    never: [
      "Appeler le même client plusieurs fois dans la journée.",
      "Relancer quelqu’un qui a dit STOP ou non clairement.",
      "Oublier un rappel promis.",
      "Écrire un long message, ou un message qui met la pression.",
      "Laisser une fiche sans compte-rendu ni date de rappel.",
    ],
    quiz: [
      { q: "Quand rappeler un nouveau contact ?", options: ["Le jour même ou le lendemain", "Dans un mois", "Jamais, il rappellera", "Le dimanche matin"], answer: 0, why: "Plus on rappelle vite, plus le client se souvient de nous." },
      { q: "Un client a demandé à être rappelé mardi à 17 h. Vous…", options: ["Le rappelez exactement mardi à 17 h", "Le rappelez quand vous avez le temps", "Attendez qu’il rappelle", "Lui envoyez 5 SMS"], answer: 0, why: "Un rappel convenu est une promesse." },
      { q: "Combien d’appels par jour au même client, au maximum ?", options: ["Un seul", "Cinq", "Autant qu’il faut", "Dix"], answer: 0, why: "On suit sans harceler." },
      { q: "Un client est injoignable. Quelle méthode suivre ?", options: ["3 essais sur une semaine à des moments différents, puis un message écrit court", "Appeler toutes les heures", "Abandonner au premier essai", "Appeler le samedi"], answer: 0, why: "Varier les horaires, puis écrire, puis laisser le client tranquille." },
      { q: "Avant d’écrire une relance WhatsApp, que vérifiez-vous ?", options: ["L’historique de la fiche : Hana a peut-être déjà envoyé une relance automatique", "La météo", "Rien", "Le compte Instagram du client"], answer: 0, why: "On ne double pas une relance automatique." },
      { q: "Le client dit « ne me rappelez plus ». Vous…", options: ["Arrêtez tout de suite et définitivement, et vous le notez", "Le rappelez dans une semaine", "Lui écrivez sur WhatsApp à la place", "Lui proposez une remise"], answer: 0, why: "Le refus se respecte, immédiatement et pour toujours." },
      { q: "Que doit contenir le compte-rendu CRM ?", options: ["Résultat, pour qui et usage, ville, modèle et total, vrai frein, date du prochain rappel", "Seulement « RAS »", "Les coordonnées bancaires du client", "Rien si l’appel était court"], answer: 0, why: "Un collègue doit pouvoir reprendre le client sans rien lui redemander." },
      { q: "Quelle est une bonne relance écrite ?", options: ["3 ou 4 phrases : le contexte, un fait rassurant, une seule question", "Un long texte avec tous les arguments", "« Dernière chance, décidez-vous ! »", "Un message sans formule de politesse"], answer: 0, why: "Courte, rassurante, une seule question." },
      { q: "Quels sont les horaires d’appel des particuliers ?", options: ["10 h – 13 h et 14 h – 20 h (heure de France) ; le samedi, seulement ceux qui ont demandé à être appelés", "Tous les jours, 8 h – 22 h", "Le week-end uniquement", "La nuit"], answer: 0, why: "Jamais le dimanche ni les jours fériés, jamais entre 13 h et 14 h." },
      { q: "Le client a réservé. Quel suivi faire ?", options: ["Le rappeler quelques jours avant la livraison pour reconfirmer que tout est prêt", "Plus aucun contact", "L’appeler tous les jours", "Lui proposer une autre voiture"], answer: 0, why: "La reconfirmation sécurise la livraison." },
    ],
  },

  // ───────────────────────────── B7
  {
    key: "ecrit",
    audience: "both",
    icon: "💬",
    title: "WhatsApp, SMS et écrit",
    summary: "Écrire un message clair et poli, les horaires d’appel, ce qu’on ne promet jamais.",
    lessons: [
      {
        title: "Un bon message",
        list: [
          "Vouvoiement, poli, chaleureux.",
          "Court : 3 à 6 phrases, une seule idée importante, une seule question.",
          "Sans faute : on se relit avant d’envoyer.",
          "Précis : modèle, prix total, ville. Jamais de chiffre approximatif.",
          "On termine simplement : « Je reste à votre disposition. »",
        ],
        text: ["Le client lit souvent sur son téléphone : il faut qu’il comprenne en 10 secondes."],
      },
      {
        title: "Les mots à éviter",
        text: [
          "On ne dit jamais « pardon ». On préfère « excusez-moi » ou « merci pour votre patience ».",
          "On évite les mots qui font peur comme « vendre », « vente », « achetez maintenant ». On dit « acquérir votre voiture », « nous vous la livrons ».",
          "On ne parle pas d’« entrepôt » : « votre voiture est en cours de préparation ».",
          "Jamais « comme convenu » (on dit « suite à notre échange »), jamais « occasion » (on dit « neuve », « qui a déjà roulé »), et on évite « tout se fait à distance » (on dit « nous vous la livrons chez vous »).",
        ],
      },
      {
        title: "Signature et modèles validés",
        list: [
          "Les messages automatiques et les modèles écrits sont signés « L’équipe NeoDrive ».",
          "Réponse aux messages Leboncoin et TikTok : on recopie mot pour mot le modèle du fondateur (le numéro en premier, « Le plus simple est de nous appeler… »). Nous préférons le téléphone : on n’invite jamais le client à « nous écrire ».",
          "Aucun nouveau message type n’est envoyé à des clients sans la validation du fondateur.",
        ],
      },
      {
        title: "Ce qu’on ne promet jamais",
        text: ["Sans l’accord écrit de Mansour, on ne promet jamais :"],
        list: ["un remboursement ;", "une remise ou un geste commercial ;", "une date de livraison précise ;", "une prise en charge par le SAV ou la garantie."],
      },
      {
        title: "Respecter le client",
        list: [
          "Si le client répond STOP ou ne veut plus être contacté : on arrête tout de suite, on ne le relance plus jamais, et on le note.",
          "Horaires d’appel pour les particuliers en France : du lundi au vendredi, de 10 h à 13 h et de 14 h à 20 h. Pas d’appel le samedi, le dimanche ni les jours fériés.",
          "Attention au décalage horaire : ce sont les heures de France qui comptent.",
          "WhatsApp : si le client n’a pas écrit depuis plus de 24 h, WhatsApp ne permet pas de lui écrire librement. On l’appelle.",
          "On ne demande jamais de coordonnées bancaires par message.",
        ],
      },
    ],
    say: [
      "« Bonjour Madame Martin, merci pour votre message. La NeoDrive Confort vous revient à 6 490 € tout compris, livrée chez vous. Je reste à votre disposition. »",
      "« Excusez-moi pour l’attente, je reviens vers vous avec la réponse. »",
      "« C’est noté, nous ne vous recontacterons plus. Bonne journée. »",
    ],
    never: [
      "Dire « pardon », « comme convenu », « entrepôt » ou « occasion ».",
      "Promettre un remboursement, une remise, une date ou une prise en charge SAV sans l’accord écrit de Mansour.",
      "Relancer quelqu’un qui a dit STOP.",
      "Appeler un particulier le dimanche, un jour férié, en dehors de 10 h–13 h / 14 h–20 h, ou le samedi s’il n’a pas demandé à être appelé.",
    ],
    quiz: [
      { q: "Quels sont les horaires d’appel autorisés pour les particuliers ?", options: ["10 h–13 h et 14 h–20 h ; anciens contacts du lundi au vendredi, le samedi seulement ceux qui ont demandé", "Tous les jours de 8 h à 22 h", "Le samedi et le dimanche seulement", "À n’importe quelle heure"], answer: 0, why: "Heure de France, jamais le dimanche ni les jours fériés, jamais entre 13 h et 14 h." },
      { q: "Peut-on appeler un particulier le samedi ?", options: ["Seulement s’il a demandé à être appelé (nouveau client, rappel demandé)", "Oui, tous les anciens contacts", "Non, jamais", "Seulement s’il est d’accord par SMS"], answer: 0, why: "Le samedi, on rappelle ceux qui ont demandé ; pas d’ancien contact. Jamais le dimanche ni les jours fériés." },
      { q: "Un client répond « STOP ». Que faites-vous ?", options: ["J’arrête tout de suite, je ne le relance plus et je le note", "Je le rappelle pour comprendre", "Je lui envoie une promotion", "J’attends une semaine et je réécris"], answer: 0, why: "STOP est respecté immédiatement et définitivement." },
      { q: "Quel mot ne doit-on jamais utiliser ?", options: ["« Pardon »", "« Merci »", "« Bonjour »", "« Je reste à votre disposition »"], answer: 0, why: "On dit plutôt « excusez-moi » ou « merci pour votre patience »." },
      { q: "Un client demande à être remboursé de la livraison. Vous…", options: ["Ne promettez rien et transmettez à Mansour", "Lui promettez le remboursement", "Lui faites un virement", "Lui dites que c’est impossible pour toujours"], answer: 0, why: "Aucune promesse de remboursement sans l’accord écrit de Mansour." },
      { q: "Un client veut une date de livraison précise. Vous…", options: ["Ne promettez pas de date sans l’accord de Mansour ; on l’appelle à l’avance pour fixer le jour", "Lui donnez une date au hasard", "Lui promettez demain", "Lui dites qu’on ne livre pas"], answer: 0, why: "Les dates sont fixées par NeoDrive, pas promises au hasard." },
      { q: "Quelle longueur pour un message WhatsApp ?", options: ["Court : 3 à 6 phrases, une seule question", "Le plus long possible", "Un seul mot", "Une page entière"], answer: 0, why: "Le client doit comprendre en quelques secondes." },
      { q: "Le client n’a pas écrit sur WhatsApp depuis plus de 24 h. Que faites-vous ?", options: ["Je l’appelle : WhatsApp ne permet pas de lui écrire librement", "Je lui envoie 5 messages", "Je lui écris par e-mail son RIB", "J’abandonne le contact"], answer: 0, why: "Hors fenêtre de 24 h, on appelle." },
      { q: "Quelle formule est la bonne ?", options: ["« Votre voiture est en cours de préparation. »", "« Votre voiture est à l’entrepôt. »", "« Achetez maintenant ! »", "« Pardon pour le retard. »"], answer: 0, why: "Pas d’« entrepôt », pas de pression, pas de « pardon »." },
      { q: "Peut-on promettre qu’une réparation sera prise en charge ?", options: ["Non, jamais sans l’accord écrit de Mansour", "Oui, toujours", "Oui, si le client insiste", "Oui, si c’est le week-end"], answer: 0, why: "La prise en charge est une décision de Mansour." },
      { q: "Comment est signé un message automatique ou un modèle écrit ?", options: ["« L’équipe NeoDrive »", "Avec son prénom et son numéro personnel", "« Le service commercial de l’usine »", "Sans signature"], answer: 0, why: "Signature des messages automatiques : « L’équipe NeoDrive »." },
      { q: "Quelle formule ne doit-on jamais écrire à un client ?", options: ["« Comme convenu, … »", "« Suite à notre échange, … »", "« Merci pour votre message. »", "« Votre voiture est en cours de préparation. »"], answer: 0, why: "Jamais « comme convenu », « pardon », « entrepôt » ni « occasion »." },
    ],
  },

  // ───────────────────────────── B8
  {
    key: "sav",
    audience: "both",
    icon: "🛠️",
    title: "Service après-vente (1er niveau)",
    summary: "Rassurer, comprendre le problème, ouvrir un ticket, suivre, transmettre à Mansour.",
    lessons: [
      {
        title: "Votre rôle",
        text: [
          "Quand un client qui a déjà sa NeoDrive appelle pour un problème, vous êtes le premier niveau : vous rassurez, vous comprenez, vous ouvrez un ticket, vous suivez. Les décisions techniques (pièce, réparation, prise en charge) appartiennent à Mansour.",
          "Avec un client SAV, on ne fait pas la présentation commerciale : on dit bonjour, qu’on va l’aider, et on commence à comprendre le problème. Une question à la fois.",
        ],
      },
      {
        title: "Les cas fréquents",
        list: [
          "Autonomie plus faible que prévu : on demande un test précis. Recharger complètement pendant 12 h sur une prise classique (sans rallonge enroulée), noter le kilométrage au départ, rouler normalement jusqu’à ce que la voiture ralentisse, noter le kilométrage à l’arrivée, et nous envoyer les deux chiffres. Le froid, les côtes, le poids et des pneus mal gonflés réduisent l’autonomie : c’est normal.",
          "La vitesse baisse dans les côtes ou quand la batterie est basse : c’est normal, la voiture protège sa batterie et son moteur. On demande le niveau de charge affiché, et si cela arrive aussi batterie pleine sur du plat.",
          "La voiture ne charge pas : vérifier la prise avec un autre appareil, éviter les rallonges, vérifier que le câble est bien enfoncé des deux côtés, regarder le voyant de charge. Demander une photo du tableau de bord pendant la charge.",
          "Autre problème : quels symptômes, depuis quand, y a-t-il un message ou un voyant au tableau de bord ?",
        ],
        text: [],
      },
      {
        title: "Sécurité d’abord",
        text: ["Freins qui fonctionnent mal, mouvement imprévu, fumée, odeur de brûlé, batterie abîmée ou fils visibles : le client arrête immédiatement d’utiliser la voiture, ne la recharge pas, et on ouvre un ticket. On ne guide que des contrôles visuels, voiture à l’arrêt, sans démontage."],
      },
      {
        title: "Ouvrir et suivre un ticket",
        list: [
          "Le ticket s’ouvre sur la page SAV du site (/sav).",
          "On rassemble : nom, téléphone, e-mail, numéro de série de la voiture (VIN, sur la carte grise case E), une description claire, et des photos ou une courte vidéo (environ 30 secondes).",
          "Le client reçoit une référence (SAV-…). Avec cette référence et son e-mail, il suit sa demande en ligne.",
          "On rappelle le client pour faire le point, on note tout, et on transmet à Mansour dès qu’il faut une pièce ou un avis technique.",
        ],
        text: [],
      },
      {
        title: "Les pièces détachées : 15 ans",
        list: [
          "Les pièces détachées sont disponibles pendant 15 ans. Ne dites jamais « 2 ans » : 2 ans, c’est la durée de la garantie, pas celle des pièces.",
          "Toutes les pièces sont sur le site, avec les prix : /pieces. Le client peut les acheter à tout moment, pendant ou après la garantie. Envoyez-lui le lien.",
          "Pendant la garantie de 2 ans, une pièce défaillante est remplacée gratuitement. Après la garantie, ou si le client casse quelque chose, il achète la pièce sur le site.",
        ],
        text: [],
      },
      {
        title: "Accident, litige, remboursement",
        text: ["Ces dossiers sont repris directement par Mansour. Vous écoutez, vous notez, vous transmettez."],
      },
    ],
    say: [
      "« Je suis là pour vous aider. Pouvez-vous me décrire ce qui se passe ? »",
      "« Pouvez-vous m’envoyer une photo ou une petite vidéo de 30 secondes ? »",
      "« J’ouvre votre demande : un technicien l’étudie et revient vers vous. »",
      "« Par sécurité, n’utilisez plus la voiture et ne la rechargez pas pour le moment. »",
    ],
    never: [
      "Promettre, pour un cas précis, une prise en charge, un remboursement, un délai ou la date de passage d’un technicien : c’est Mansour qui organise.",
      "Guider un démontage ou une manipulation électrique.",
      "Prendre une décision technique à la place de Mansour.",
      "Envoyer le client vers l’outil NeoDiag (pas encore disponible).",
    ],
    quiz: [
      { q: "Un client demande combien de temps les pièces détachées seront disponibles. Vous répondez…", options: ["15 ans, et toutes les pièces sont sur le site (/pieces)", "2 ans, comme la garantie", "Je ne sais pas", "Tant que la voiture est neuve"], answer: 0, why: "Pièces : 15 ans. Garantie : 2 ans. Ne confondez pas les deux." },
      { q: "Un client SAV appelle. Par quoi commencez-vous ?", options: ["Le rassurer et comprendre le problème, une question à la fois", "Lui présenter la Confort Plus", "Lui promettre un remboursement", "Lui dire de rappeler plus tard"], answer: 0, why: "Pas de présentation commerciale : on aide, on comprend." },
      { q: "Où s’ouvre un ticket SAV ?", options: ["Sur la page SAV du site (/sav)", "Sur Leboncoin", "Par courrier uniquement", "Chez un concessionnaire"], answer: 0, why: "La page /sav crée le ticket et donne une référence de suivi." },
      { q: "Que faut-il rassembler pour le ticket ?", options: ["Nom, contact, VIN, description claire, photos ou vidéo", "Seulement le prénom", "Le RIB du client", "Rien, Mansour devinera"], answer: 0, why: "Plus la demande est précise, plus la réponse est rapide." },
      { q: "Où trouver le numéro de série (VIN) ?", options: ["Sur la carte grise, case E", "Sur le pneu", "Sur la clé", "Sur la facture d’électricité"], answer: 0, why: "Le VIN figure en case E de la carte grise (et sur le COC)." },
      { q: "Un client sent une odeur de brûlé. Que lui dites-vous ?", options: ["Arrêter d’utiliser la voiture, ne pas la recharger, et on ouvre un ticket", "Continuer à rouler", "Démonter la batterie", "Mettre de l’eau dessus"], answer: 0, why: "Sécurité d’abord : arrêt immédiat, pas de recharge." },
      { q: "Un client trouve que l’autonomie est faible. Que demandez-vous ?", options: ["Un test : charge complète de 12 h, km au départ et à l’arrivée", "De changer la batterie lui-même", "D’acheter une autre voiture", "Rien, c’est normal"], answer: 0, why: "Le test donne des chiffres précis pour le technicien." },
      { q: "La vitesse baisse dans une forte côte. C’est…", options: ["Normal : la voiture protège sa batterie et son moteur", "Forcément un défaut grave", "Interdit par la loi", "Causé par la radio"], answer: 0, why: "C’est le fonctionnement normal ; on vérifie quand même le niveau de charge." },
      { q: "Le client demande si la réparation sera gratuite. Vous…", options: ["Ne promettez rien : c’est Mansour qui décide", "Dites oui", "Dites non", "Lui demandez de payer d’avance"], answer: 0, why: "Jamais de promesse de prise en charge." },
      { q: "La voiture ne charge pas. Première vérification ?", options: ["Tester la prise avec un autre appareil, éviter les rallonges", "Ouvrir le moteur", "Changer le câble par un câble de téléphone", "Attendre un mois"], answer: 0, why: "Souvent, le problème vient de la prise ou de la rallonge." },
      { q: "Un client a eu un accident et parle de litige. Vous…", options: ["Écoutez, notez et transmettez à Mansour", "Réglez le litige vous-même", "Lui promettez une voiture neuve", "Lui raccrochez au nez"], answer: 0, why: "Accident, litige, remboursement : Mansour reprend le dossier." },
    ],
  },

  // ───────────────────────────── B9
  {
    key: "outils",
    icon: "🧰",
    title: "Les outils NeoDrive",
    summary: "L’espace équipe (prospects), QuickTalk pour appeler, les comptes-rendus, le rapport du jour, les priorités.",
    lessons: [
      {
        title: "L’espace équipe (prospects)",
        text: [
          "Vous vous connectez avec votre code personnel sur l’espace Organisation, puis vous ouvrez « Prospects ». Votre code est strictement personnel et confidentiel.",
          "Vous voyez uniquement les contacts qui vous sont attribués. Des filtres vous aident : Tous, À rappeler, Nouveaux, Chauds.",
          "Votre activité est enregistrée (connexion, fiches ouvertes, appels, messages). Il est interdit de copier, photographier ou transmettre les informations des clients.",
        ],
      },
      {
        title: "Appeler avec QuickTalk",
        text: [
          "Les appels passent par QuickTalk, l’outil d’appel de l’entreprise. Dans l’espace équipe, vous copiez le numéro du client en un clic, vous l’appelez depuis QuickTalk, puis vous revenez sur sa fiche pour faire le compte-rendu.",
          "Vous n’appelez jamais un client avec votre numéro personnel.",
        ],
        list: [
          "1. Dans l’espace équipe, copiez le numéro du client.",
          "2. Appelez-le depuis QuickTalk.",
          "3. Juste après l’appel, faites le compte-rendu sur sa fiche (résultat, note, date de rappel si besoin).",
        ],
      },
      {
        title: "Le compte-rendu d’appel",
        text: ["Après chaque appel, vous choisissez un résultat et vous écrivez une note courte (ce que le client a dit, ses questions, son budget, sa ville). Si besoin, vous fixez la date du prochain rappel."],
        list: [
          "Injoignable : ça ne répond pas.",
          "Messagerie : vous avez laissé un message.",
          "À rappeler : le client demande à être rappelé (mettez la date).",
          "Intéressé : le client est intéressé.",
          "Devis envoyé : le client a reçu un devis.",
          "Réservation : le client a réservé.",
          "Pas intéressé : le client ne veut pas.",
          "Mauvais numéro : le numéro n’est pas le bon.",
        ],
      },
      {
        title: "Le rapport du jour",
        text: ["En fin de journée, vous envoyez votre rapport dans l’espace équipe : ce que vous avez fait, les clients prometteurs, les difficultés, vos questions."],
      },
      {
        title: "L’ordre des priorités",
        list: [
          "1. Les appels manqués : on rappelle d’abord les clients qui ont essayé de nous joindre.",
          "2. Les réservations à confirmer (les 3 questions de la confirmation ferme).",
          "3. Les prospects chauds.",
          "4. Les prospects récents.",
          "5. Le reste du fichier.",
        ],
        text: [],
      },
    ],
    say: [
      "Note de compte-rendu claire : « Mme Durand, 64 ans, Albi (81). Pour elle, courses et médecin. Intéressée par la Confort, total 6 490 €. Doit en parler à son fils. Rappel jeudi 18 h. »",
    ],
    never: [
      "Copier, photographier ou transmettre les données des clients.",
      "Prêter votre code d’accès à quelqu’un.",
      "Appeler un client avec votre téléphone personnel.",
      "Oublier le compte-rendu après un appel.",
    ],
    quiz: [
      { q: "Avec quoi appelez-vous les clients ?", options: ["QuickTalk, l’outil d’appel de l’entreprise, avec le numéro copié depuis l’espace équipe", "Mon téléphone personnel", "Skype", "Un téléphone public"], answer: 0, why: "Toujours QuickTalk, jamais le téléphone personnel ; puis le compte-rendu sur la fiche." },
      { q: "Quelle est la 1re priorité de la journée ?", options: ["Les appels manqués", "Le reste du fichier", "Les prospects anciens", "Le rapport du jour"], answer: 0, why: "Ordre : appels manqués, réservations à confirmer, chauds, récents, reste du fichier." },
      { q: "Quelle est la 2e priorité ?", options: ["Les réservations à confirmer", "Les prospects pas intéressés", "Les mauvais numéros", "Les réseaux sociaux"], answer: 0, why: "Juste après les appels manqués." },
      { q: "Le client n’a pas décroché et vous n’avez pas laissé de message. Quel résultat choisir ?", options: ["Injoignable", "Réservation", "Intéressé", "Pas intéressé"], answer: 0, why: "Injoignable = ça ne répond pas." },
      { q: "Vous avez laissé un message vocal. Quel résultat choisir ?", options: ["Messagerie", "Mauvais numéro", "Réservation", "Devis envoyé"], answer: 0, why: "Messagerie = message laissé." },
      { q: "Le client demande à être rappelé demain. Que faites-vous ?", options: ["« À rappeler » avec la date et l’heure du rappel", "« Pas intéressé »", "Rien", "« Réservation »"], answer: 0, why: "On met toujours la date du prochain rappel." },
      { q: "Que doit contenir le rapport du jour ?", options: ["Ce que vous avez fait, les clients prometteurs, les difficultés, vos questions", "Seulement « RAS »", "Les numéros de téléphone des clients", "Une photo de l’écran"], answer: 0, why: "C’est ce qui est demandé dans l’espace équipe." },
      { q: "Pouvez-vous faire une capture d’écran d’une fiche client pour la garder ?", options: ["Non, c’est interdit", "Oui", "Oui, si c’est pour vous", "Oui, le week-end"], answer: 0, why: "Il est interdit de copier, photographier ou transmettre les informations clients." },
      { q: "Qui voit les contacts de l’espace prospects ?", options: ["Vous voyez uniquement les contacts qui vous sont attribués", "Tout le monde sur internet", "Vos amis", "Personne"], answer: 0, why: "Chaque membre voit ses contacts attribués." },
      { q: "Après chaque appel, que faut-il faire ?", options: ["Enregistrer un compte-rendu (résultat + note)", "Rien", "Envoyer un SMS au fondateur", "Supprimer la fiche"], answer: 0, why: "Le compte-rendu permet à toute l’équipe de suivre le client." },
    ],
  },

  // ───────────────────────────── B10
  {
    key: "conteneurs",
    audience: "both",
    icon: "🚢",
    title: "Administratif et suivi des conteneurs",
    summary: "Comprendre un dossier conteneur et garder les papiers en ordre : une information interne, jamais racontée au client.",
    lessons: [
      {
        title: "Pourquoi des conteneurs ?",
        text: ["Nos voitures sont fabriquées en usine puis arrivent en France par bateau, dans des conteneurs. Chaque conteneur a son dossier, qu’il faut suivre et garder bien rangé. Pour le commercial, c’est une tâche pour le temps libre, si Mansour ouvre l’accès « Conteneurs » ; pour la chargée de support, c’est un suivi régulier. Dans tous les cas, c’est une information interne : au client, on dit seulement que NeoDrive est une marque toulousaine et que sa voiture est en cours de préparation."],
      },
      {
        title: "Ce que contient un dossier conteneur",
        list: [
          "La facture commerciale de l’usine.",
          "La liste de colisage (packing list), avec les numéros de série (VIN) des voitures.",
          "Les certificats de conformité (COC), un par voiture.",
          "Le connaissement (B/L, bill of lading) : le document du transport maritime.",
          "Selon les cas : facture de transport, assurance, avis d’arrivée, documents de douane, photos du chargement.",
        ],
        text: [],
      },
      {
        title: "Le transitaire",
        text: ["Le transitaire est le prestataire qui s’occupe des formalités à l’arrivée (douane, dédouanement) pour le compte de NeoDrive. On lui envoie le dossier complet quand l’usine a déposé tous ses documents."],
      },
      {
        title: "Les étapes d’un conteneur",
        text: ["Dans l’outil Conteneurs, chaque dossier avance par étapes :"],
        list: ["commandé → en production → prêt usine → documents complets → en mer → avis d’arrivée → frais de débarquement payés → dédouané → livré au dépôt → dépoté → en stock."],
      },
      {
        title: "Bien tenir les dossiers",
        list: [
          "Vérifier que chaque document est bien classé dans le bon dossier.",
          "Vérifier que les VIN de la liste de colisage correspondent aux COC.",
          "Suivre la date d’arrivée prévue et signaler un retard à Mansour.",
          "Ne jamais transmettre un document à l’extérieur sans l’accord de Mansour : ces documents sont confidentiels.",
        ],
        text: [],
      },
    ],
    say: ["« Le dossier du conteneur est complet : facture, liste de colisage, COC et B/L. » (pour faire le point avec Mansour)"],
    never: [
      "Envoyer un document d’import à quelqu’un sans l’accord de Mansour.",
      "Parler des conteneurs, des arrivages ou d’« entrepôt » à un client.",
      "Modifier un document officiel.",
    ],
    quiz: [
      { q: "Comment nos voitures arrivent-elles en France ?", options: ["Par bateau, dans des conteneurs", "Par avion", "Elles roulent depuis l’usine", "Par la poste"], answer: 0, why: "Elles voyagent par bateau, en conteneurs." },
      { q: "Qu’est-ce que la liste de colisage (packing list) ?", options: ["La liste du contenu du conteneur, avec les VIN des voitures", "Le contrat d’assurance du client", "La liste des clients", "Le menu du livreur"], answer: 0, why: "Elle détaille le contenu, avec les numéros de série." },
      { q: "Qu’est-ce que le B/L ?", options: ["Le connaissement : le document du transport maritime", "Le bon de livraison du client", "Le bulletin de salaire", "Une marque de voiture"], answer: 0, why: "B/L = bill of lading, le connaissement." },
      { q: "Combien de COC dans un dossier ?", options: ["Un par voiture", "Un seul pour tout le conteneur", "Aucun", "Un par client"], answer: 0, why: "Chaque voiture a son certificat de conformité, avec son VIN." },
      { q: "Quel est le rôle du transitaire ?", options: ["Il s’occupe des formalités à l’arrivée (douane) pour NeoDrive", "Il vend les voitures", "Il répare les voitures", "Il fait la carte grise du client"], answer: 0, why: "Le transitaire gère les formalités d’import." },
      { q: "Quelle étape vient juste après « en mer » ?", options: ["Avis d’arrivée", "Commandé", "En production", "En stock"], answer: 0, why: "… en mer → avis d’arrivée → frais de débarquement payés → dédouané…" },
      { q: "Que vérifier entre la liste de colisage et les COC ?", options: ["Que les VIN correspondent", "Que les couleurs sont jolies", "Que les prix sont les mêmes que sur le site", "Rien"], answer: 0, why: "Chaque VIN doit avoir son COC." },
      { q: "Un contact extérieur vous demande une copie d’une facture usine. Vous…", options: ["Ne l’envoyez pas sans l’accord de Mansour", "L’envoyez tout de suite", "La publiez sur les réseaux", "La modifiez avant"], answer: 0, why: "Ces documents sont confidentiels." },
      { q: "Peut-on dire à un client « votre voiture est dans le conteneur qui arrive à l’entrepôt » ?", options: ["Non : on dit « votre voiture est en cours de préparation »", "Oui", "Oui, avec le numéro du conteneur", "Oui, s’il insiste"], answer: 0, why: "On ne parle ni de conteneur ni d’entrepôt au client." },
      { q: "Un client demande d’où vient sa voiture et quand arrive le bateau. Que répondez-vous ?", options: ["« Votre voiture est en cours de préparation » ; on ne parle ni de conteneur, ni de bateau, ni d’origine", "Le numéro du conteneur et le port d’arrivée", "Le nom de l’usine", "« Elle est importée, elle arrive en janvier »"], answer: 0, why: "Les conteneurs sont un suivi interne : origine = « marque toulousaine », rien de plus." },
    ],
  },

  // ───────────────────────────── B : le parcours client de A à Z
  {
    key: "parcours-client",
    audience: "both",
    icon: "🗺️",
    title: "Le parcours du client, de A à Z",
    summary: "Toutes les étapes, du premier contact à l’après-livraison : savoir où en est le client et ce qui vient ensuite.",
    lessons: [
      {
        title: "Les étapes dans l’ordre",
        list: [
          "1. Le premier contact : Leboncoin, le site, WhatsApp (Hana), les réseaux, un appel. Le client arrive dans le CRM.",
          "2. Le premier appel : écouter, rassurer, présenter la Confort, donner le total tout compris (6 490 € partout en France métropolitaine).",
          "3. La réservation : gratuite, sur le site, signée par le client lui-même. Elle peut se faire ensemble au téléphone.",
          "4. La confirmation ferme : les 3 questions (modèle et total, présent et payeur, virement prêt), avant de planifier.",
          "5. La préparation : le commercial appelle pour fixer le jour et l’heure quand le transporteur confirme (la logistique lui donne les dates) ; le client reçoit le RIB quelques jours avant et la page « Préparer ma livraison ».",
          "6. La livraison : sur plateau, jusqu’à sa porte. Le livreur décharge, vérifie la voiture avec le client et explique la prise en main. Le client l’essaie, puis paie par virement instantané. Il reçoit les clés, les documents et le COC original.",
          "7. La carte grise : faite grâce au COC ; la carte grise définitive est envoyée par l’administration (on ne promet pas de délai).",
          "8. L’après-vente : un appel de satisfaction quelques jours après, une demande d’avis Google à tous les clients livrés, garantie 2 ans, demande SAV sur la page /sav avec un suivi ; technicien chez le client ou envoi de la pièce selon le cas.",
        ],
      },
      {
        title: "Une seule personne pour le client, et ce qu’est une vente",
        list: [
          "Le commercial est l’interlocuteur unique du client, du premier contact jusqu’à la livraison : c’est ce qui crée la confiance.",
          "La logistique (conteneurs, transporteurs, planning) travaille en coulisses : elle donne les dates au commercial, qui les annonce au client. Elle ne contacte le client que pour du pratique (créneau du jour J, papiers).",
          "Une vente, c’est un client qui a signé, une voiture livrée et payée. Une réservation annulée ou une livraison qui n’a pas lieu n’est pas une vente.",
          "Hana, l’assistante WhatsApp, ne fait plus de commercial avec un client qui a réservé ou acheté : elle transmet ses questions à l’équipe.",
          "Personne ne signe ni ne valide quoi que ce soit à la place d’un client.",
        ],
      },
      {
        title: "Pourquoi connaître tout le parcours",
        text: [
          "Un client rassuré, c’est un client qui sait ce qui va se passer. Quand vous lui expliquez simplement les étapes, la peur baisse et la décision devient facile.",
          "Phrase utile : « Je vous explique comment ça se passe : vous réservez gratuitement, on vous appelle pour fixer le jour, on vous livre chez vous, vous l’essayez, et vous ne payez qu’à ce moment-là. »",
        ],
      },
      {
        title: "Où en est mon client ?",
        list: [
          "Il n’a pas encore réservé : votre objectif est la réservation (ou un rappel daté).",
          "Il a réservé : votre objectif est la confirmation ferme.",
          "Il est confirmé : votre objectif est qu’il soit prêt le jour J (banque prévenue, RIB ajouté, plafond vérifié).",
          "Il est livré : on l’appelle quelques jours après pour savoir si tout va bien, on l’accompagne (carte grise, SAV), et on demande un avis Google à TOUS les clients livrés (Google interdit de ne le demander qu’aux clients contents). S’il y a un souci, on le règle d’abord, puis on demande l’avis.",
        ],
      },
    ],
    say: [
      "« Je vous explique comment ça se passe : vous réservez gratuitement, on vous appelle pour fixer le jour, on vous livre chez vous, vous l’essayez, et vous ne payez qu’à ce moment-là. »",
    ],
    never: [
      "Sauter une étape (planifier sans confirmation ferme, promettre une date avant le transporteur).",
      "Promettre un délai de carte grise définitive.",
      "Ne demander un avis Google qu’aux clients contents, ou offrir quelque chose en échange d’un avis.",
    ],
    quiz: [
      { q: "Quelle étape vient juste après la réservation ?", options: ["La confirmation ferme (les 3 questions)", "La livraison immédiate", "Le paiement", "La carte grise définitive"], answer: 0, why: "On confirme avant de planifier." },
      { q: "Qui signe la réservation ?", options: ["Le client lui-même, avec le lien", "Le commercial à sa place", "Le livreur", "Personne"], answer: 0, why: "On peut la remplir ensemble, mais le client signe." },
      { q: "Quand le client reçoit-il le RIB ?", options: ["Quelques jours avant la livraison", "Au premier appel", "Jamais", "Après la livraison"], answer: 0, why: "Pour avoir le temps de l’ajouter en bénéficiaire." },
      { q: "Le jour de la livraison, dans quel ordre ?", options: ["Déchargement, vérification avec le client, prise en main, essai, puis paiement", "Paiement, puis déchargement", "Paiement la veille", "Le client vient chercher la voiture"], answer: 0, why: "Il voit et essaie avant de payer." },
      { q: "Quel document original est remis à la livraison ?", options: ["Le COC (certificat de conformité)", "La carte grise définitive", "Le contrat d’assurance", "Une facture d’entrepôt"], answer: 0, why: "Le COC porte le VIN : il sert pour la carte grise." },
      { q: "Qui envoie la carte grise définitive ?", options: ["L’administration ; on ne promet pas de délai", "Le livreur", "Le commercial", "La banque"], answer: 0, why: "Nous ne maîtrisons pas ses délais." },
      { q: "Le client a réservé. Quel est votre objectif ?", options: ["La confirmation ferme", "Lui revendre une Confort Plus", "Rien, c’est fini", "Lui demander un acompte"], answer: 0, why: "Chaque étape a son objectif." },
      { q: "Un client livré a un souci. Où s’ouvre sa demande ?", options: ["Sur la page /sav, avec un suivi", "Sur Leboncoin", "Par courrier uniquement", "Il n’y a pas de SAV"], answer: 0, why: "Garantie 2 ans et demande SAV suivie en ligne." },
      { q: "Pourquoi expliquer les étapes au client ?", options: ["Un client qui sait ce qui va se passer a moins peur et décide plus facilement", "Pour remplir le temps", "Ce n’est pas utile", "Pour justifier un acompte"], answer: 0, why: "La clarté rassure." },
      { q: "Quand fixe-t-on le jour de livraison avec le client ?", options: ["Quand le transporteur confirme, par un appel au client", "Dès le premier appel, avec une date ferme", "Jamais, le livreur arrive sans prévenir", "Après le paiement"], answer: 0, why: "Pas de date ferme avant la confirmation du transporteur." },
      { q: "Qui annonce la date de livraison au client ?", options: ["Le commercial, son interlocuteur unique : la logistique lui transmet les dates", "Le transporteur, directement", "Hana, sur WhatsApp", "Personne, le client attend"], answer: 0, why: "Un seul interlocuteur du premier contact à la livraison." },
      { q: "À quels clients livrés demande-t-on un avis Google ?", options: ["À tous ; s’il y a un souci, on le règle d’abord, puis on demande l’avis", "Seulement aux clients très contents", "À personne", "À ceux qui acceptent une remise en échange"], answer: 0, why: "Google interdit de ne solliciter que les clients satisfaits." },
    ],
  },

  // ───────────────────────────── B : d'où viennent nos clients
  {
    key: "sources",
    audience: "both",
    icon: "📣",
    title: "D’où viennent nos clients",
    summary: "Leboncoin, Facebook et Instagram, TikTok, le site, Hana sur WhatsApp, les appels : comment chaque contact arrive et comment le prendre.",
    lessons: [
      {
        title: "Leboncoin",
        list: [
          "NeoDrive publie une annonce par ville, toujours avec le même modèle validé par le fondateur (« Voiture sans permis électrique neuve dès 3 990 € – [ville] »). Les villes publiées sont suivies dans un registre.",
          "Le client répond par la messagerie Leboncoin ou appelle le numéro indiqué dans l’annonce.",
          "Réponse écrite aux messages Leboncoin : le modèle du fondateur, mot pour mot (le numéro en premier, « Le plus simple est de nous appeler… »). Nous préférons le téléphone : on n’écrit jamais « écrivez-nous ».",
          "Les contacts Leboncoin sont importés dans le CRM avec la source « leboncoin ». Ils reçoivent automatiquement un SMS de bienvenue et des e-mails avec le catalogue.",
          "Un contact Leboncoin récent (moins de 2 jours) est prioritaire dans la liste d’appels du matin : il faut l’appeler vite, pendant qu’il se souvient de l’annonce.",
          "Ce qu’il pense souvent : « l’annonce était près de chez moi ». Réponse du fondateur : marque toulousaine, les voitures partent de Toulouse, et nous livrons jusqu’à sa porte.",
        ],
      },
      {
        title: "Facebook et Instagram (Meta)",
        list: [
          "Nous publions régulièrement des photos et des vidéos (vraies livraisons, la voiture en détail) sur Facebook et Instagram.",
          "Le client nous écrit en message privé, sur WhatsApp, ou va sur le site pour réserver ou demander à être rappelé.",
          "À vérifier avec Mansour : quand une publicité avec formulaire est en cours, comment ses contacts arrivent dans le CRM.",
        ],
      },
      {
        title: "TikTok",
        text: ["Nos vidéos TikTok (livraisons, présentation de la voiture) touchent beaucoup de jeunes et de parents. Le contact arrive ensuite par WhatsApp ou par le site. Souvent, c’est un jeune enthousiaste : vérifiez qui paie et rassurez le parent. Aux messages TikTok, on répond avec le modèle du fondateur, mot pour mot (le numéro en premier, « Appelez-nous »). Certains ont cru que « tout était gratuit » : on donne le total exact, sans rien promettre de gratuit."],
      },
      {
        title: "Le site",
        list: [
          "La réservation et le devis en ligne : le client choisit sa version et reçoit son prix ; la réservation est gratuite et signée par le client.",
          "« Être rappelé » : le client demande un rappel en un geste. Sa fiche passe « Chaud », phase « À rappeler », et le fondateur reçoit une alerte. À rappeler en priorité.",
          "La page Financement : simulation et dépôt de dossier.",
          "Un appel manqué sur la ligne NeoDrive crée aussi une fiche « Chaud » à rappeler.",
        ],
      },
      {
        title: "Hana, l’assistante WhatsApp",
        list: [
          "Hana répond automatiquement aux messages WhatsApp, à toute heure : elle présente NeoDrive, donne les prix, rassure, et propose un rappel.",
          "Quand un client est chaud, demande à être rappelé ou a besoin d’un humain, Hana alerte l’équipe.",
          "Hana envoie au plus 2 relances WhatsApp automatiques par prospect : avant d’écrire vous-même, regardez l’historique de la fiche.",
          "Lisez la conversation avec Hana avant d’appeler : vous saurez déjà ce que le client a demandé.",
          "Hana ne fait pas de commercial avec un client qui a déjà réservé ou acheté : elle transmet ses questions à l’équipe, et c’est le commercial qui le suit.",
        ],
      },
    ],
    say: [
      "« Vous avez vu notre annonce sur Leboncoin, c’est bien ça ? Je vous appelle pour répondre à vos questions. »",
      "« Vous avez échangé avec Hana, notre assistante : je reprends votre demande pour vous calculer le prix exact. »",
    ],
    never: [
      "Réécrire ou modifier l’annonce Leboncoin sans la demande du fondateur.",
      "Appeler sans avoir regardé la source et l’historique de la fiche.",
      "Laisser attendre un contact « être rappelé » ou un appel manqué.",
    ],
    quiz: [
      { q: "Comment est rédigée l’annonce Leboncoin ?", options: ["Toujours le même modèle validé par le fondateur, on ne change que la ville et les villes autour", "Chaque commercial écrit la sienne", "Au hasard", "Avec un prix différent par ville"], answer: 0, why: "Le modèle est fixe et validé par le fondateur." },
      { q: "Comment un contact Leboncoin arrive-t-il dans le CRM ?", options: ["Il est importé avec la source « leboncoin » et reçoit un SMS de bienvenue et des e-mails", "Il n’arrive jamais", "Par courrier", "Il faut le recopier à la main sur papier"], answer: 0, why: "Puis il est appelé en priorité s’il est récent." },
      { q: "Pourquoi appeler vite un contact Leboncoin récent ?", options: ["Il se souvient encore de l’annonce : il est prioritaire (moins de 2 jours)", "Parce qu’il va payer un acompte", "Ce n’est pas utile", "Parce que l’annonce expire"], answer: 0, why: "C’est un des critères de la liste d’appels du matin." },
      { q: "« L’annonce était près de chez moi, mais vous êtes à Toulouse ? » Votre réponse ?", options: ["Marque toulousaine, les voitures partent de Toulouse, et nous livrons jusqu’à votre porte", "Nous avons un magasin dans votre ville", "C’est une erreur", "Il faut venir à Toulouse"], answer: 0, why: "C’est la réponse du fondateur." },
      { q: "Un client a demandé « être rappelé » sur le site. Que se passe-t-il ?", options: ["Sa fiche passe « Chaud », phase « À rappeler », le fondateur est alerté : on le rappelle en priorité", "Rien", "Il reçoit une facture", "Il est supprimé"], answer: 0, why: "C’est un client chaud." },
      { q: "Un appel manqué sur la ligne NeoDrive…", options: ["Crée une fiche à rappeler en priorité", "Est ignoré", "Est envoyé à la concurrence", "Bloque le client"], answer: 0, why: "Les appels manqués sont la priorité n° 1 de la journée." },
      { q: "Que fait Hana ?", options: ["Elle répond sur WhatsApp à toute heure, rassure, donne les prix et alerte l’équipe quand un client est chaud", "Elle livre les voitures", "Elle signe les réservations", "Elle fixe les remises"], answer: 0, why: "Hana prépare le terrain ; l’humain conclut." },
      { q: "Avant d’appeler un client qui a parlé à Hana, vous…", options: ["Lisez la conversation pour savoir ce qu’il a déjà demandé", "Ne regardez rien", "Lui demandez de tout répéter", "Lui envoyez 3 relances"], answer: 0, why: "Le client se sent suivi et compris." },
      { q: "Combien de relances WhatsApp automatiques Hana envoie-t-elle au maximum par prospect ?", options: ["2", "10", "Aucune limite", "Une par jour"], answer: 0, why: "Vérifiez l’historique avant d’écrire vous-même." },
      { q: "Un jeune a vu nos vidéos TikTok et veut la voiture. À quoi pensez-vous ?", options: ["Vérifier qui paie et rassurer le parent", "Lui demander un acompte", "Lui vendre l’Essentielle sans parler aux parents", "Ne pas lui répondre"], answer: 0, why: "Souvent, c’est le parent qui décide." },
    ],
  },

  // ───────────────────────────── B : le CRM pas à pas
  {
    key: "crm-pas-a-pas",
    icon: "🗂️",
    title: "Le CRM pas à pas",
    summary: "Comment les prospects vous sont attribués, les statuts, la fiche, l’appel, le compte-rendu, WhatsApp et la confirmation ferme dans l’espace équipe.",
    lessons: [
      {
        title: "Ouvrir l’espace Prospects",
        list: [
          "Connectez-vous avec votre code personnel sur l’espace Organisation, puis ouvrez « Prospects ».",
          "Vous voyez uniquement les prospects qui vous sont attribués par Mansour. Il vous en attribue un nombre choisi, selon leur statut.",
          "Quatre filtres : Tous, À rappeler (rappel prévu dans les prochaines heures), Nouveaux, Chauds.",
          "Le nombre de fiches que vous pouvez ouvrir par heure est limité : travaillez fiche par fiche, sans ouvrir tout le fichier.",
          "TODO (captures d’écran à ajouter avec des données de démonstration uniquement) : la liste des prospects, une fiche, le compte-rendu.",
        ],
      },
      {
        title: "Les statuts d’un prospect",
        list: [
          "Nouveau : jamais contacté.",
          "Contacté : on lui a parlé ou laissé un message.",
          "Chaud : intéressé, devis envoyé, a demandé un rappel.",
          "Réfléchit : hésite ; à relancer avec la bonne information.",
          "Livraison : la livraison est en préparation.",
          "Client : il a réservé ou il est livré.",
          "Perdu : pas intéressé ou mauvais numéro.",
        ],
      },
      {
        title: "La fiche et l’appel",
        list: [
          "La fiche montre le prénom, la ville, le département, le modèle qui l’intéresse, la source (Leboncoin, site…), l’historique et les messages.",
          "Pour appeler : copiez le numéro du client depuis sa fiche, appelez-le depuis QuickTalk, puis revenez sur la fiche pour le compte-rendu.",
          "Lisez l’historique avant d’appeler : derniers échanges, conversation avec Hana, notes des collègues.",
        ],
      },
      {
        title: "Le compte-rendu : il met à jour le statut",
        text: ["Après chaque appel, choisissez un résultat, écrivez une note courte et la date du prochain rappel. Le résultat change le statut automatiquement :"],
        list: [
          "Intéressé ou Devis envoyé → Chaud.",
          "Réservation → Client.",
          "Pas intéressé ou Mauvais numéro → Perdu.",
          "Injoignable, Messagerie, À rappeler → le prospect passe de Nouveau à Contacté.",
          "La date de rappel range la fiche dans « À rappeler » au bon moment.",
        ],
      },
      {
        title: "WhatsApp depuis la fiche",
        list: [
          "Vous pouvez écrire au client sur WhatsApp depuis sa fiche, si le client vous a écrit dans les dernières 24 h. Sinon, WhatsApp ne permet pas de message libre : appelez.",
          "Un bouton peut vous proposer un brouillon de message : relisez-le et corrigez-le toujours avant d’envoyer.",
          "Un client qui a refusé les messages ne peut plus recevoir de WhatsApp.",
        ],
      },
      {
        title: "La confirmation ferme dans la fiche",
        list: [
          "Quand le client a une réservation ouverte, elle s’affiche dans sa fiche avec le formulaire de confirmation ferme.",
          "Vous répondez aux 3 questions (modèle et prix total, présent et payeur, paiement prêt) et ajoutez une note.",
          "Trois oui : la réservation passe « Confirmée ». Un seul non : elle n’est pas confirmée, et c’est noté dans l’historique.",
        ],
      },
    ],
    say: [
      "Note claire : « Mme D., 64 ans, Albi (81), source Leboncoin. Pour elle, courses et médecin. Confort, total 6 490 €. Frein : avis de son fils. Rappel jeudi 18 h. »",
    ],
    never: [
      "Copier, photographier ou transmettre les données d’un client.",
      "Envoyer un brouillon de message sans le relire.",
      "Valider la confirmation ferme sans avoir eu les 3 oui du client.",
      "Laisser une fiche sans résultat ni date de rappel.",
    ],
    quiz: [
      { q: "Quels prospects voyez-vous dans l’espace Prospects ?", options: ["Uniquement ceux que Mansour vous a attribués", "Tous les prospects de NeoDrive", "Ceux de vos collègues", "Aucun"], answer: 0, why: "Chaque membre voit ses prospects attribués." },
      { q: "Que montre le filtre « À rappeler » ?", options: ["Les fiches dont le rappel est prévu dans les prochaines heures", "Les clients perdus", "Les clients livrés", "Les mauvais numéros"], answer: 0, why: "D’où l’importance de toujours mettre une date de rappel." },
      { q: "Quel statut a un prospect jamais contacté ?", options: ["Nouveau", "Chaud", "Client", "Perdu"], answer: 0, why: "Nouveau → Contacté → Chaud / Réfléchit → Livraison → Client (ou Perdu)." },
      { q: "Vous choisissez le résultat « Intéressé ». Le statut devient…", options: ["Chaud", "Perdu", "Nouveau", "Livraison"], answer: 0, why: "Intéressé et Devis envoyé passent la fiche en Chaud." },
      { q: "Vous choisissez « Réservation ». Le statut devient…", options: ["Client", "Perdu", "Réfléchit", "Nouveau"], answer: 0, why: "Réservation → Client." },
      { q: "Vous choisissez « Mauvais numéro ». Le statut devient…", options: ["Perdu", "Chaud", "Client", "Livraison"], answer: 0, why: "Pas intéressé et Mauvais numéro → Perdu." },
      { q: "Avec quoi appelez-vous un prospect de votre liste ?", options: ["QuickTalk, avec le numéro copié depuis l’espace équipe", "Votre téléphone personnel", "Skype", "Un fax"], answer: 0, why: "Jamais de téléphone personnel." },
      { q: "Le client ne vous a pas écrit depuis 3 jours. Pouvez-vous lui envoyer un WhatsApp libre depuis la fiche ?", options: ["Non : hors 24 h, WhatsApp ne le permet pas, il faut l’appeler", "Oui, sans limite", "Oui, si le message est court", "Oui, la nuit"], answer: 0, why: "La fenêtre WhatsApp est de 24 h." },
      { q: "Le CRM vous propose un brouillon de message. Vous…", options: ["Le relisez et le corrigez avant d’envoyer", "L’envoyez sans le lire", "L’envoyez à tous vos prospects", "Le copiez sur votre téléphone"], answer: 0, why: "Vous restez responsable de chaque message." },
      { q: "Dans la confirmation ferme de la fiche, que se passe-t-il avec 3 oui ?", options: ["La réservation passe « Confirmée »", "La voiture est livrée le lendemain", "Le client est facturé", "Rien"], answer: 0, why: "Un seul non : pas de confirmation, et c’est noté." },
      { q: "Pourquoi le nombre de fiches ouvertes par heure est-il limité ?", options: ["Pour protéger les données des clients : on travaille fiche par fiche", "Pour vous ralentir sans raison", "Parce que le site est lent", "Ce n’est pas limité"], answer: 0, why: "Les données des clients sont confidentielles." },
    ],
  },
];

export type Step = { title: string; modules: string[] };

/**
 * TRONC COMMUN (règle du fondateur, 15/12/2026 : « on est une entreprise commerciale ») : tout le monde, quel que soit son poste,
 * suit d’abord le même socle, surtout tourné vers la vente : (1) vendre (discours, objections dont Leboncoin, prix et location, closing),
 * (2) NeoDrive, le marché, le minimum de logistique et qui fait quoi, (3) le client : paiement, peur de l’arnaque, droit, savoir-être.
 * Les parcours support, pros et logistique commencent par ces étapes ; le parcours commercial (closer) garde l’ordre du Parcours 10 jours
 * (Démarrage express le jour 1) et contient les mêmes modules. Vérifié au chargement : chaque parcours contient tout le tronc commun.
 */
export const TRONC_COMMUN: Step[] = [
  { title: "Tronc commun 1 · Vendre : le discours, les objections, le closing", modules: ["demarrage", "commun-psychologie-vente", "closing", "commun-objections"] },
  { title: "Tronc commun 2 · NeoDrive, le marché, la livraison et qui fait quoi", modules: ["commun-systeme", "commun-espace-equipe", "commun-site", "commun-marche", "commun-marche-vsp", "commun-livraison-essentiel"] },
  { title: "Tronc commun 3 · Le client : paiement, confiance, droit et savoir-être", modules: ["commun-confiance-droit", "commun-client-mecontent", "commun-savoir-etre"] },
];

/** Les quatre parcours : chacun est une suite d’étapes, chaque étape regroupe un ou plusieurs modules. */
export const PARCOURS_TRACKS: Record<Track, Step[]> = {
  /** Parcours du commercial (closer) : ordre du Parcours 10 jours ; le tronc commun y est réparti (Démarrage express le jour 1). */
  closer: [
    { title: "Jour 1 · Démarrage express : opérationnel dès aujourd’hui", modules: ["demarrage"] },
    { title: "Techniques de vente, psychologie et closing", modules: ["vente-rappel", "savoir-hana", "bases", "psychologie", "commun-psychologie-vente", "ecoute", "closing", "atelier-closing", "mental", "commun-client-mecontent", "commun-savoir-etre"] },
    { title: "Présentation de NeoDrive, le client et le marché", modules: ["fondateur", "commun-systeme", "commun-espace-equipe", "commun-site", "commun-confiance-droit", "commun-marche", "commun-marche-vsp", "commun-livraison-essentiel", "decouvrir", "parcours-client"] },
    { title: "Les produits, les équipements et la loi", modules: ["gamme", "commun-produit", "loi"] },
    { title: "Prix, livraison, paiement et financement", modules: ["fondateur-valeur", "paiement"] },
    { title: "Les objections", modules: ["commun-objections", "objections"] },
    { title: "Sécuriser la vente", modules: ["appel", "securiser"] },
    { title: "Le suivi des clients", modules: ["suivi", "ecrit"] },
    { title: "D’où viennent nos clients, le CRM, les outils et le SAV", modules: ["sources", "crm-pas-a-pas", "outils", "sav", "conteneurs"] },
  ],
  /** Parcours de la chargée marketing et support commercial (support). */
  support: [
    /* Consigne du fondateur (20/12/2026) : une nouvelle personne démarre seule, sans prendre le temps du fondateur. */
    { title: "Avant tout · Démarrer en autonomie", modules: ["autonomie"] },
    ...TRONC_COMMUN,
    /* Consigne du fondateur (19/12/2026) : toute l’équipe est formée à rappeler un client et à conclure. */
    { title: "Vente intensive · Rappeler un client et conclure", modules: ["vente-rappel", "savoir-hana", "bases", "psychologie", "atelier-closing", "mental", "appel", "securiser", "suivi"] },
    { title: "Votre rôle et la parole du fondateur", modules: ["support-role", "fondateur", "decouvrir", "parcours-client"] },
    { title: "Les produits, les prix, le paiement et la loi", modules: ["gamme", "commun-produit", "fondateur-valeur", "paiement", "loi"] },
    /* Consigne du fondateur (19/12/2026) : les clients qui demandent un crédit sont suivis jusqu’à la réponse de l’organisme. */
    { title: "Le client qui a besoin d’un financement", modules: ["financement-suivi"] },
    { title: "Écouter, répondre aux objections, écrire", modules: ["ecoute", "objections", "ecrit"] },
    { title: "Leboncoin, réseaux sociaux et sources de clients", modules: ["sources", "support-leboncoin"] },
    { title: "Préparer le commercial, satisfaction et SAV", modules: ["support-terrain", "sav"] },
    { title: "Logistique, marketing et administratif", modules: ["conteneurs", "support-pilotage"] },
  ],
  /** Parcours du commercial professionnels et revendeurs (pros) : la méthode pro arrive juste après le tronc commun (premiers jours). */
  pros: [
    /* Semaine 1 (consigne du fondateur, 15/12/2026) : la formation vente aux particuliers d’abord ; il s’entraîne sur des contacts particuliers pour connaître le produit et les objections. */
    { title: "Semaine 1 · Vendre aux particuliers : démarrage, objections, closing", modules: ["demarrage", "vente-rappel", "savoir-hana", "commun-psychologie-vente", "closing", "atelier-closing", "commun-objections", "objections"] },
    { title: "Semaine 1 · Le produit, la gamme et l’entreprise", modules: ["commun-produit", "gamme", "commun-systeme", "commun-espace-equipe", "commun-site", "fondateur"] },
    { title: "Semaine 1 · Le marché, la livraison, le client et le droit", modules: ["commun-marche", "commun-marche-vsp", "commun-livraison-essentiel", "commun-confiance-droit", "commun-client-mecontent", "commun-savoir-etre"] },
    /* Semaine 2 et suivantes : les professionnels. */
    { title: "Semaine 2 · Vendre aux professionnels : ce qui compte pour un revendeur, la stratégie, la prospection, le suivi", modules: ["pros-offre", "pros-prospection", "pros-suivi"] },
    { title: "Semaine 2 et suivantes · Techniques de vente avancées", modules: ["bases", "ecoute", "mental"] },
    { title: "Semaine 2 et suivantes · Prix, paiement, loi et SAV", modules: ["fondateur-valeur", "loi", "paiement", "parcours-client", "sav"] },
  ],
  /** Parcours de la coordinatrice logistique (logistique). */
  logistique: [
    ...TRONC_COMMUN,
    /* Consigne du fondateur (19/12/2026) : toute l’équipe est formée à rappeler un client et à conclure. */
    { title: "Vente intensive · Rappeler un client et conclure", modules: ["vente-rappel", "savoir-hana", "bases", "psychologie", "atelier-closing", "mental", "appel", "securiser", "suivi"] },
    { title: "La parole du fondateur et le parcours du client", modules: ["fondateur", "parcours-client"] },
    { title: "Le réseau logistique, les arrivées et les transporteurs", modules: ["logistique-flux", "logistique-reseau", "conteneurs", "logistique-missions", "logistique-methode", "logistique-cout"] },
    { title: "Sécuriser chaque livraison et le paiement", modules: ["logistique-securite", "paiement"] },
    { title: "Les pièces détachées et le service après-vente", modules: ["logistique-pieces", "sav"] },
    { title: "Le produit, les prix et la loi", modules: ["gamme", "commun-produit", "fondateur-valeur", "loi"] },
    { title: "Écouter le client", modules: ["ecoute"] },
    /* Ajoutés en fin de parcours le 20/12/2026 pour ne pas bloquer un parcours déjà commencé. */
    { title: "Autonomie et suivi des clients en financement", modules: ["autonomie", "financement-suivi"] },
  ],
};
/* Chaque parcours contient tout le tronc commun (erreur visible dès le chargement sinon). */
for (const [t, steps] of Object.entries(PARCOURS_TRACKS)) {
  const keys = steps.flatMap(st => st.modules);
  for (const k of TRONC_COMMUN.flatMap(st => st.modules)) if (!keys.includes(k)) throw new Error(`Tronc commun : module ${k} absent du parcours ${t}`);
  if (new Set(keys).size !== keys.length) throw new Error(`Parcours ${t} : module en double`);
}
/** Parcours du commercial (compatibilité). */
export const PARCOURS: Step[] = PARCOURS_TRACKS.closer;

export const TRACKS: Record<Track, { label: string; welcome: string; focus: string }> = {
  closer: {
    label: "Commercial",
    welcome: "Voici votre formation de commercial NeoDrive.",
    focus: "Le closing est la compétence la plus importante du poste. Toute la formation vous y prépare : les techniques d’abord (partie A), puis tout ce qu’il faut savoir sur NeoDrive (partie B). Le tronc commun de toute l’équipe (vente, marché, livraison, confiance et droit du client) est inclus dans votre parcours.",
  },
  pros: {
    label: "Pros",
    welcome: "Voici votre formation de commercial professionnels et revendeurs NeoDrive.",
    focus: "Votre objectif : ouvrir des revendeurs et des clients professionnels partout en France. Semaine 1 : la formation vente aux particuliers (Démarrage express, objections, closing, produit) et des appels d’entraînement à des contacts particuliers, avec vos phrases dans « ✍️ Mon script ». Semaine 2 et suivantes : les professionnels (ce qui compte pour un revendeur, stratégie, prospection, suivi) et « ✍️ Ma stratégie pros ». Les prix revendeurs ne sont jamais donnés à un particulier.",
  },
  support: {
    label: "Support",
    welcome: "Voici votre formation de chargée marketing et support commercial NeoDrive.",
    focus: "Votre objectif : aucun client ne passe à travers. Comme toute l’équipe, vous commencez par le tronc commun (vente, NeoDrive et livraison, le client et le droit) : nous sommes une entreprise commerciale. Vous connaissez l’entreprise et le produit sur le bout des doigts, vous préparez le terrain du commercial, vous prenez soin des clients livrés et vous faites tourner le système. Pas d’appel à froid, pas de vente : les clients chauds vont au commercial.",
  },
  logistique: {
    label: "Logistique",
    welcome: "Voici votre formation de coordinatrice logistique NeoDrive.",
    focus: "Votre objectif : chaque voiture arrive chez le bon client, au bon moment, au meilleur coût, sans risque. Comme toute l’équipe, vous commencez par le tronc commun (vente, NeoDrive et livraison, le client et le droit). Vous connaissez l’entreprise, le produit et la vente comme toute l’équipe, et vous maîtrisez le réseau, les transporteurs, les tarifs, le contrôle des factures et la sécurité de chaque livraison.",
  },
};

const ALL: Module[] = [...ALL_MODULES, DEMARRAGE_MODULE, ATELIER_MODULE, ...COMMUN_MODULES, ...VENTE_INTENSIVE_MODULES, ...AUTONOMIE_MODULES, ...SUPPORT_MODULES, ...PROS_MODULES, ...LOGISTIQUE_MODULES, LOGISTIQUE_COUT_MODULE];
/* Questions variantes des modules prioritaires : rattachées par le texte exact de la question (erreur au chargement si elle a changé). */
for (const [key, byText] of Object.entries(QUESTION_VARIANTS)) {
  const m = ALL.find(x => x.key === key);
  if (!m) throw new Error(`Variantes Academy : module inconnu ${key}`);
  for (const [text, variants] of Object.entries(byText)) {
    const q = m.quiz.find(x => x.q === text);
    if (!q) throw new Error(`Variantes Academy : question introuvable dans ${key} : ${text}`);
    q.variants = [...(q.variants || []), ...variants];
  }
}
/** Les modules d’un parcours, dans l’ordre. Un module n’entre dans un parcours que si son public le permet. */
function buildTrack(track: Track): Module[] {
  return PARCOURS_TRACKS[track].flatMap(step => step.modules.map(key => {
    const m = ALL.find(x => x.key === key);
    if (!m) throw new Error(`Module Academy inconnu dans le parcours : ${key}`);
    if (!audienceIncludes(m.audience, track)) throw new Error(`Module Academy ${key} hors du parcours ${track}`);
    return m;
  }));
}
const TRACK_MODULES: Record<Track, Module[]> = { closer: buildTrack("closer"), pros: buildTrack("pros"), support: buildTrack("support"), logistique: buildTrack("logistique") };
/** Les modules d’un parcours, dans l’ordre du parcours. */
export const trackModules = (track: Track): Module[] => TRACK_MODULES[track];
/** Parcours d’un membre selon son rôle (team_members.role) : « pros », « support » ou « logistique » → ce parcours, sinon closer. */
export const trackFor = (role?: string | null): Track => (role === "support" || role === "pros" || role === "logistique" ? role : "closer");
/** Lit un parcours envoyé par la page (aperçu du fondateur) : closer par défaut. */
export const parseTrack = (v: unknown): Track => (v === "support" || v === "pros" || v === "logistique" ? v : "closer");

/** Tous les modules (parcours commercial, puis les modules propres aux autres parcours) : pour retrouver une question ou un module par sa clé. */
export const MODULES: Module[] = (["closer", "pros", "support", "logistique"] as Track[]).flatMap(t => TRACK_MODULES[t]).filter((m, i, all) => all.indexOf(m) === i);

/** Récapitulatif final, à garder sous les yeux (audience : closer par défaut). */
export const CHECKLISTS: { title: string; items: string[]; audience?: Audience }[] = [
  {
    title: "Avant chaque appel",
    items: [
      "Je souris, je suis calme et positif.",
      "J’ai relu la fiche : pour qui, la ville, les questions déjà posées, le dernier compte-rendu.",
      "Je connais le total tout compris : 6 490 € pour la Confort, partout en France métropolitaine (5 990 € + 350 € + 150 €).",
      "Je suis dans les horaires : 10 h – 13 h ou 14 h – 20 h (heure de France) ; le samedi, seulement un client qui a demandé à être appelé.",
      "J’ai en tête mes arguments « Enlever la peur » et ma question de closing.",
      "J’appelle avec QuickTalk (numéro copié depuis l’espace équipe), jamais avec mon téléphone personnel, et je fais le compte-rendu sur la fiche juste après.",
    ],
  },
  {
    title: "Avant de planifier une livraison",
    items: [
      "Le client a donné 3 « oui » clairs : le modèle et le total, il sera présent et paiera, son virement instantané est prêt.",
      "Le budget est sûr (ou le financement accepté par écrit).",
      "L’adresse exacte et l’accès pour décharger sont notés.",
      "La réservation est signée par le client lui-même, avec le lien envoyé.",
      "La page « Préparer ma livraison » lui a été envoyée.",
      "Aucune date ferme promise avant la confirmation du transporteur.",
      "Tout est noté dans le CRM.",
    ],
  },
  {
    title: "Les règles de la maison",
    audience: "both",
    items: [
      "Paiement uniquement par virement instantané le jour de la livraison, après avoir vu et essayé la voiture : ni espèces, ni chèque, ni carte, aucun acompte.",
      "« Dès 3 990 € » ; jamais de prix usine, de prix revendeur ni de marge.",
      "« Marque toulousaine » : ni pays, ni lieu de fabrication, ni importation.",
      "Confort livrée en 1 à 4 semaines ; aucune date ferme avant le transporteur.",
      "Aucun chiffre inventé : « un conseiller vous précise ».",
      "Jamais « entrepôt », « pardon », « comme convenu », « occasion ».",
      "Personne ne signe ni ne valide à la place d’un client.",
    ],
  },
  ...SUPPORT_CHECKLISTS,
  ...PROS_CHECKLISTS,
  ...LOGISTIQUE_CHECKLISTS,
];

export type ArgItem = { theme: string; objection: string; reponse: string };

/** Argumentaire rapide, à garder ouvert pendant les appels. */
export const ARGUMENTAIRE: ArgItem[] = [
  ...FONDATEUR_ARGUMENTAIRE,
  { theme: "Confiance", objection: "« C’est une arnaque ? C’est trop beau. »", reponse: "Je comprends. Pour la Confort, vous ne payez rien avant la livraison : vous voyez la voiture chez vous, vous l’essayez, et vous payez à ce moment-là. Je peux vous envoyer la vidéo d’une vraie livraison." },
  { theme: "Confiance", objection: "« Je n’ose pas acheter à distance. »", reponse: "C’est normal, beaucoup de nos clients nous l’ont dit. Aucun acompte, paiement à la livraison pour la Confort, garantie 2 ans, et vous avez 14 jours de rétractation comme pour tout achat à distance." },
  { theme: "Confiance", objection: "« C’est chinois ? » / « Elle est fabriquée où ? »", reponse: "NeoDrive est une marque toulousaine. La voiture est neuve, homologuée, garantie 2 ans, avec une structure et une carrosserie en acier, pas en plastique. (Jamais de pays, de lieu de fabrication ni d’importation : s’il insiste, Mansour le rappelle.)" },
  { theme: "Confiance", objection: "« La voiture est à [ville] sur Leboncoin ? » / « Pourquoi autant d’annonces ? »", reponse: "Très bonne question. Nous sommes NeoDrive, une marque toulousaine, et nous livrons partout en France. Si l’annonce indique votre ville, c’est justement parce que nous livrons chez vous : la voiture arrive sur une remorque jusqu’à votre porte, et le prix est le même partout en France métropolitaine. Nous mettons une annonce dans chaque ville pour que chacun nous trouve près de chez lui. Pour la Confort, le total est de 6 490 €, livrée chez vous, carte grise comprise. Vous êtes dans quel département ?" },
  { theme: "Prix", objection: "« Pourquoi vous êtes moins chers ? »", reponse: "C’est une très bonne question. Il n’y a pas d’intermédiaire : pas de concession, pas de garage entre la marque et vous. C’est de la vente directe de la marque au particulier, première main. Tout est optimisé, et nous travaillons sur le volume plutôt que sur la marge. Vous payez la voiture, pas la concession : neuve dès 3 990 €, garantie 2 ans. (Ton calme et sûr, jamais « pas cher » ni « bas de gamme ».)" },
  { theme: "Confiance", objection: "« Vous êtes où ? On peut la voir quelque part ? »", reponse: "Nous sommes une marque toulousaine et nous livrons partout en France, jusqu’à votre porte. Les vidéos du site montrent tout, et vous l’essayez le jour de la livraison, avant de payer." },
  { theme: "Confiance", objection: "« Je ne veux pas envoyer mes papiers sur n’importe quel site. »", reponse: "Vous avez raison d’être prudent. Nous ne demandons aucune coordonnée bancaire, et vous ne payez rien avant la livraison : vous voyez la voiture, vous l’essayez, puis vous payez par virement instantané." },
  { theme: "Prix", objection: "« C’est trop cher. »", reponse: "Je comprends. Vous économisez 3 000 à 4 000 €, voire plus, par rapport au circuit classique : vente directe, sans intermédiaire ni concession. Neuve dès 3 990 €, la Confort à 5 990 € avec chauffage, caméra et radar de recul, Bluetooth et alarme, garantie 2 ans. Je vous calcule le total exact livré chez vous ?" },
  { theme: "Prix", objection: "« Vous pouvez me faire une remise ? »", reponse: "Le prix est déjà au plus juste, grâce à la vente directe, sans intermédiaire. Par contre, je peux vous calculer le prix exact tout compris, livré chez vous." },
  { theme: "Prix", objection: "« 150 € pour la carte grise, c’est cher ! »", reponse: `${CG_PITCH} Concrètement : ${CG_DETAIL}. Et 100 € de cette somme sont des taxes reversées à l’État.` },
  { theme: "Prix", objection: "« C’est quoi, la préparation ? »", reponse: `Elle est comprise dans la ligne « Livraison et préparation » (350 €). Environ 2 heures de travail d’un technicien sur votre voiture avant de vous la remettre : ${REGISTRATION_INCLUDES[1].items.join(", ").toLowerCase()}. Vous la recevez prête à rouler.` },
  { theme: "Prix", objection: "« Je peux venir la chercher ? »", reponse: "Nous n’avons pas d’accueil du public : c’est justement ce qui nous permet d’avoir des prix très bas. En échange, nous vous la livrons chez vous, et vous la voyez avant de payer." },
  { theme: "Paiement", objection: "« Je peux payer en plusieurs fois ? »", reponse: "Nous ne faisons pas nous-mêmes de paiement en plusieurs fois, mais vous pouvez payer en mensualités avec un crédit : votre banque, votre assureur (par exemple la Macif, à vérifier), ou la simulation sur notre page Financement. Un crédit vous engage et doit être remboursé ; vérifiez vos capacités de remboursement avant de vous engager." },
  { theme: "Paiement", objection: "« Comment je paie ? »", reponse: "Uniquement par virement instantané, le jour de la livraison, après avoir vu et essayé la voiture. Pensez à ajouter notre RIB en bénéficiaire quelques jours avant (jusqu’à 48 h selon les banques) et à vérifier votre plafond de virement instantané." },
  { theme: "Paiement", objection: "« Je peux payer en espèces ? Par chèque ? Par carte ? »", reponse: "Le paiement se fait uniquement par virement instantané le jour de la livraison. Je peux vous aider à le préparer : RIB en bénéficiaire quelques jours avant, et plafond vérifié avec votre banque." },
  { theme: "Paiement", objection: "« Je peux verser un acompte ? Payer en avance ? »", reponse: "C’est gentil, mais ce n’est pas nécessaire : aucun acompte. Vous payez uniquement le jour de la livraison, quand vous avez vu et essayé la voiture." },
  { theme: "Produit", objection: "« 70 km, ce n’est pas assez. »", reponse: "Vous faites combien de kilomètres par jour ? La plupart des trajets du quotidien font moins de 70 km, et vous rechargez la nuit, à la maison, sur une simple prise." },
  { theme: "Produit", objection: "« Ça se recharge comment ? »", reponse: "Sur une prise électrique normale de la maison, en 6 h environ. Pas besoin de borne." },
  { theme: "Produit", objection: "« La batterie dure combien de temps ? Elle coûte combien ? »", reponse: "Je préfère vous donner une information exacte : un conseiller vous précise. Ce que je peux vous dire : jusqu’à 70 km d’autonomie pour la Confort, une recharge sur une prise normale, et une voiture garantie 2 ans." },
  { theme: "Produit", objection: "« Vous l’avez en rouge ? En noir ? »", reponse: "Les couleurs dépendent de la disponibilité : je fais vérifier pour vous, sans vous promettre une couleur avant d’être sûr." },
  { theme: "Produit", objection: "« Pourquoi la Confort plutôt que l’Essentielle ? »", reponse: "Pour 2 000 € de plus : plus d’autonomie (jusqu’à 70 km au lieu de 15), chauffage, caméra et radar de recul, assistance en côte, alerte au siège, radio Bluetooth USB, toit ouvrant avec ventilateurs, pare-soleil, enjoliveurs, alarme. Et elle est en stock : livrée en général en 1 à 4 semaines au lieu de 6 à 8 mois." },
  { theme: "Produit", objection: "« C’est solide ? »", reponse: "Structure et carrosserie en acier, pas en plastique : c’est robuste et rassurant. Et une conception simple avec peu de composants : la voiture est extrêmement fiable." },
  { theme: "Produit", objection: "Question technique que je ne connais pas (poids, pente, puissance…)", reponse: "« Je préfère vous donner une information exacte : je fais vérifier et je vous rappelle. » Puis demander à Mansour." },
  { theme: "Délai", objection: "« Quand est-ce que je l’aurai ? »", reponse: "La Confort est en stock : la livraison prend 1 à 4 semaines selon votre région et la période, parfois dès la semaine suivante. Nous vous appelons pour fixer le jour et l’heure dès que le transporteur confirme." },
  { theme: "Délai", objection: "« Je veux l’Essentielle (ou la Confort Plus). »", reponse: "Avec plaisir. Elle est fabriquée sur commande (Essentielle : 6 à 8 mois environ ; Confort Plus : délai confirmé par un conseiller), et vous payez aussi à la livraison. La Confort, elle, est disponible tout de suite. Si vous préférez quand même attendre, je respecte votre choix." },
  { theme: "Délai", objection: "« Il me la faut pour la fin de la semaine. » / « Avant Noël ? »", reponse: "Je comprends. La Confort est en stock : 1 à 4 semaines selon votre région et la période. Je ne peux pas vous promettre une date avant la confirmation du transporteur, mais nous vous appelons dès qu’elle est confirmée." },
  { theme: "Livraison", objection: "« La livraison est gratuite ? J’ai vu que tout était gratuit. »", reponse: "La livraison et la préparation sont à 350 € pour la Confort, partout en France métropolitaine : c’est un vrai transport sur plateau jusqu’à votre porte. Le total est de 6 490 €, livrée chez vous, carte grise comprise." },
  { theme: "Hésitation", objection: "« Je vais réfléchir. »", reponse: "Bien sûr. Qu’est-ce qui vous fait hésiter : le prix, le délai, ou autre chose ? (Répondre à ce point.) Vous pouvez aussi réserver gratuitement sur le site, sans aucun paiement." },
  { theme: "Hésitation", objection: "« Je dois demander à ma fille. »", reponse: "Bien sûr, c’est important. Je vous rappelle quel jour, après en avoir parlé ? (Noter « À rappeler » avec la date : pas de livraison programmée.)" },
  { theme: "Concurrents", objection: "Le client cite lui-même une autre marque", reponse: "On ne critique personne et on ne cite pas d’autres marques. On revient à nos faits : neuve dès 3 990 €, structure et carrosserie en acier, chauffage, caméra et radar de recul, Bluetooth et alarme sur la Confort, garantie 2 ans, paiement uniquement à la livraison." },
  { theme: "Loi", objection: "« Mon fils a 14 ans, il peut conduire ? »", reponse: "Oui, dès 14 ans, avec le permis AM (l’ancien BSR). Pensez aussi à l’assurance, obligatoire avant de rouler." },
  { theme: "Produit", objection: "« Vous avez les pièces détachées ? Et après les 2 ans de garantie ? »", reponse: "Oui, les pièces détachées sont disponibles pendant 15 ans. Elles sont toutes sur notre site, avec les prix, et vous pouvez les acheter à tout moment. Pendant la garantie, une pièce défaillante est remplacée gratuitement ; après, ou en cas de casse, vous commandez la pièce. Je vous envoie le lien." },
  { theme: "Loi", objection: "« C’est garanti ? »", reponse: "Oui, la voiture est garantie 2 ans à partir de la livraison. Pour un problème, le client ouvre une demande sur la page SAV et un technicien l’étudie." },
  { theme: "Reprise", objection: "« Vous reprenez mon ancienne voiture ? »", reponse: "Nous ne faisons pas de reprise. Le mieux est de vendre votre ancien véhicule de votre côté." },
  { theme: "Reprise", objection: "« Vous avez des voitures d’occasion ? »", reponse: "Nous proposons uniquement des voitures neuves, dès 3 990 €, garanties 2 ans, sans contrôle technique pendant 5 ans. (On ne reprend pas le mot « occasion ».)" },
  { theme: "Loi", objection: "« L’assurance, ça coûte combien ? »", reponse: "Je ne peux pas vous donner de prix : cela dépend de votre assureur. Pour votre devis : voiture sans permis électrique, catégorie L6e, 2 places, 45 km/h, moteur de 3 kW." },
];

/**
 * « 📩 Messages types » de la fiche client (espace équipe) : textes fixes, envoyés par le serveur sans texte libre.
 * Règles clients : vouvoiement, court, signé « L'équipe NeoDrive », pas de « STOP », pas de paiement dans un premier SMS,
 * jamais « importation / usine / entrepôt / occasion ». Garde-fous appliqués côté serveur (app/api/equipe, action « message_type ») :
 * 1 message type par client sur 7 jours, jamais aux fiches STOP / Perdu / « Pas intéressé » / « Déjà acheté ailleurs » / mauvais numéro,
 * jamais au 06 76 19 22 34, 30 par membre et par jour, de 8 h à 20 h (Paris) du lundi au samedi, après un compte rendu d'appel sur la fiche.
 * Fichier sans dépendance serveur : l'écran affiche l'aperçu exact.
 */

export const NEODRIVE_CALLBACK_PHONE = "06 89 78 17 10";

export const MESSAGE_TYPES = {
  suite_appel: {
    emoji: "🤝",
    label: "Suite à notre appel",
    hint: "Après un appel où le client a répondu : catalogue + lien de réservation.",
    afterResults: ["À rappeler", "Intéressé", "Devis envoyé", "Réservation"],
    text: "Bonjour, merci pour notre échange. Découvrez nos voitures sans permis électriques : https://www.easydrive-auto.fr/catalogue et réservez la vôtre ici : https://www.easydrive-auto.fr/reservation-devis . L'équipe NeoDrive",
  },
  injoignable: {
    emoji: "📵",
    label: "Je n'ai pas réussi à vous joindre",
    hint: "Après un appel sans réponse (injoignable, messagerie).",
    afterResults: ["Injoignable", "Messagerie"],
    text: `Bonjour, nous avons essayé de vous joindre au sujet de votre demande de voiture sans permis électrique. Vous pouvez nous rappeler au ${NEODRIVE_CALLBACK_PHONE}. L'équipe NeoDrive`,
  },
} as const;
export type MessageTypeKey = keyof typeof MESSAGE_TYPES;
export const isMessageType = (k: unknown): k is MessageTypeKey => typeof k === "string" && k in MESSAGE_TYPES;

export const MSG_TYPE_LIMITS = { perLeadDays: 7, perMemberDay: 30, fromHour: 8, toHour: 20 } as const;
/** Fiches à ne jamais relancer par un message type. */
export const MSG_TYPE_BLOCKED_PHASES = ["Pas intéressé", "Déjà acheté ailleurs", "Mauvais numéro"];

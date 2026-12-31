import { CHROME_MENTION } from "./neodrive-finance";

/**
 * Suivi des demandes de crédit (table financement_etudes).
 * NeoDrive n'est ni prêteur ni courtier : le client laisse ses coordonnées, reçoit le lien du comparateur,
 * remplit et envoie lui-même sa demande. Nous ne recueillons pas ses justificatifs et ne le conseillons pas
 * sur le prêt ; nous l'appelons pour savoir où il en est.
 */
export const CREDIT_STATUTS = ["devis", "demande envoyée", "accepté", "refusé", "vendu", "abandon"] as const;
export type CreditStatut = typeof CREDIT_STATUTS[number];
/** Les lignes créées à partir du devis portent encore l'ancien libellé « En étude Macif ». */
export const statutOf = (s: unknown): CreditStatut => (CREDIT_STATUTS as readonly string[]).includes(String(s)) ? s as CreditStatut : "devis";

const SITE = "https://www.easydrive-auto.fr";
/** Lien court et personnel vers le comparateur : il permet de savoir que le client l'a ouvert. */
export const shortCode = (row: { id: number | string; token: string }) => `${row.id}-${row.token.slice(0, 10)}`;
export const shortLink = (row: { id: number | string; token: string }) => `${SITE}/c/${shortCode(row)}`;

/** Numéro mobile français au format +33…, sinon null (les SMS automatiques ne partent que vers ceux-là). */
export function frMobile(v: unknown): string | null {
  const d = String(v ?? "").replace(/[^\d+]/g, "").replace(/^\+/, "00");
  const m = d.match(/^(?:0033|33|0)([67]\d{8})$/);
  return m ? "+33" + m[1] : null;
}

/** SMS qui accompagne le lien. Le crédit ne concerne que la Confort. */
export function creditSms(prenom: string, link: string, montant: number, confort = true) {
  const start = confort
    ? `Bonjour ${prenom}, c'est NeoDrive. Votre demande de crédit pour la Confort se fait ici, demandez ${montant.toLocaleString("fr-FR").replace(/\u202f/g, " ")} € : ${link} .`
    : `Bonjour ${prenom}, c'est NeoDrive. Le crédit est possible seulement sur la Confort, en stock. Si elle vous intéresse : ${link} .`;
  return `${start} ${CHROME_MENTION} 06 89 78 17 10`;
}

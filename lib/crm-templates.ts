/**
 * « ✉️ Contacter » (espace équipe, carte et fiche client) : messages types validés par le fondateur.
 * Mail, SMS ou WhatsApp, toujours à partir d'un modèle ci-dessous : le membre ne peut PAS modifier le texte.
 *
 * ✏️ POUR MODIFIER UN MESSAGE : changer seulement `label`, `description`, `subject` ou `body` dans la liste TEMPLATES.
 *   Mots remplacés automatiquement dans `subject` et `body` :
 *     {bonjour}     « Bonjour Julie, » (ou « Bonjour, » si le prénom du client est inconnu)
 *     {conseiller}  prénom du membre qui envoie (ex. « Adam »)
 *     {tel}         numéro à rappeler (ligne du membre, sinon le numéro NeoDrive)
 *     {jour} {heure} date et heure du rendez-vous (heure de Paris), ex. « mardi 16 décembre » et « 14 h 30 »
 *   Dans un mail : une ligne vide = nouveau paragraphe ; une ligne qui commence par « • » = puce.
 *   `button` (mails) : gros bouton orange vers une page du site.
 *
 * Règles d'écriture (vérifiées par CONTACT_BANNED) : jamais importation / usine / fabriquée en France / occasion / entrepôt (dire « dépôt »)
 * / pardon / comme convenu / « tout se fait à distance » / STOP. Prix « dès 3 990 € », délai « 1 à 4 semaines », paiement par virement
 * instantané à la livraison, sans acompte pour les particuliers (seulement dans les mails). SMS : 2 SMS au plus.
 * Fichier sans dépendance serveur : l'écran affiche l'aperçu exact, le serveur envoie le même texte (app/api/equipe, action contact_send).
 */

export const SITE_URL = "https://www.easydrive-auto.fr";
/** Numéro de rappel NeoDrive (le même que les messages types, lib/team-message-types.ts). */
export const NEODRIVE_PHONE = "06 89 78 17 10";

export type ContactChannel = "mail" | "sms" | "whatsapp";
export type ContactTemplate = {
  id: string;
  label: string;
  description: string;
  emoji: string;
  /** Canaux possibles pour ce modèle. */
  channels: ContactChannel[];
  /** Objet du mail (mails uniquement). */
  subject?: string;
  body: string;
  /** Texte du mail s'il diffère du SMS / WhatsApp (sinon `body`). */
  mailBody?: string;
  /** Bouton du mail (page existante du site). */
  button?: { label: string; href: string };
  /** Liens en plus sous le bouton (mails). */
  links?: { label: string; href: string }[];
  /** true : date et heure du rendez-vous obligatoires. */
  needsDate?: boolean;
};

export const TEMPLATES: ContactTemplate[] = [
  {
    id: "infos_appel",
    emoji: "💡",
    label: "Infos après notre appel",
    description: "Après un appel : ce qu'est NeoDrive, le prix, la livraison, le paiement.",
    channels: ["mail"],
    subject: "Suite à notre appel : votre voiture sans permis NeoDrive",
    body: `{bonjour}

Merci pour notre échange au téléphone. Comme promis, voici l'essentiel sur NeoDrive.

NeoDrive est une marque toulousaine de voitures sans permis 100 % électriques, dès 3 990 €. C'est de la vente directe de la marque au particulier, sans intermédiaire : votre voiture est en première main.

• Livraison à domicile en 1 à 4 semaines
• Paiement par virement instantané, le jour de la livraison
• Aucun acompte à verser pour les particuliers

Découvrez tous nos modèles dans le catalogue ci-dessous.

Une question ? Appelez-moi au {tel}, je vous réponds avec plaisir.

{conseiller}, de l'équipe NeoDrive`,
    button: { label: "Voir les modèles NeoDrive", href: `${SITE_URL}/catalogue` },
  },
  {
    id: "catalogue",
    emoji: "📘",
    label: "Catalogue",
    description: "Le catalogue NeoDrive : les modèles, à feuilleter ou en PDF.",
    channels: ["mail", "sms", "whatsapp"],
    subject: "Le catalogue NeoDrive",
    body: `{bonjour} voici le catalogue NeoDrive, nos voitures sans permis électriques dès 3 990 € : www.easydrive-auto.fr/catalogue
Une question ? Appelez-moi au {tel}.
{conseiller}, de l'équipe NeoDrive`,
    mailBody: `{bonjour}

Comme promis, voici le catalogue NeoDrive : nos voitures sans permis 100 % électriques, dès 3 990 €, en 3 versions, avec tous leurs équipements.

Vous pouvez le feuilleter en ligne ou le télécharger en PDF avec les liens ci-dessous.

Une question ? Appelez-moi au {tel}, je vous réponds avec plaisir.

{conseiller}, de l'équipe NeoDrive`,
    button: { label: "Feuilleter le catalogue", href: `${SITE_URL}/catalogue` },
    links: [{ label: "Télécharger le catalogue en PDF", href: `${SITE_URL}/catalogue-neodrive-2026.pdf` }],
  },
  {
    id: "reserver",
    emoji: "🚗",
    label: "Réserver ma voiture",
    description: "Le client veut réserver : le lien de réservation et le paiement à la livraison.",
    channels: ["mail", "sms"],
    subject: "Réserver votre NeoDrive, c'est simple",
    body: `{bonjour} pour réserver votre NeoDrive, sans acompte, paiement à la livraison : https://www.easydrive-auto.fr/reservation-devis . Une question ? Appelez le {tel}.
{conseiller}, de l'équipe NeoDrive`,
    mailBody: `{bonjour}

Pour réserver votre voiture sans permis électrique NeoDrive, choisissez votre modèle et entrez votre code postal : le prix livré chez vous s'affiche tout de suite, puis vous validez votre réservation en quelques minutes.

Bon à savoir :
• Pour les particuliers, rien à payer avant la livraison : aucun acompte
• Le paiement se fait par virement instantané, le jour de la livraison
• Livraison à domicile en 1 à 4 semaines

Je reste disponible au {tel} pour vous accompagner à chaque étape.

{conseiller}, de l'équipe NeoDrive`,
    button: { label: "Réserver ma NeoDrive", href: `${SITE_URL}/reservation-devis` },
  },
  {
    id: "financement",
    emoji: "💳",
    label: "Financement",
    description: "Le client veut payer avec un crédit (NeoDrive Confort uniquement).",
    channels: ["mail", "sms"],
    subject: "Payer votre NeoDrive Confort avec un crédit",
    body: `{bonjour} un crédit est possible pour la NeoDrive Confort : https://www.easydrive-auto.fr/financement . Un crédit vous engage et doit être remboursé.
{conseiller}, NeoDrive, {tel}`,
    mailBody: `{bonjour}

La NeoDrive Confort peut être financée par un crédit. Notre page Financement vous indique les solutions et comment faire votre demande, avec votre devis.

• Vous faites votre demande vous-même auprès de l'organisme de votre choix
• La livraison se programme une fois votre accord obtenu
• Le paiement se fait par virement instantané, le jour de la livraison

Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager.

Une question ? Appelez-moi au {tel}.

{conseiller}, de l'équipe NeoDrive`,
    button: { label: "Voir les solutions de financement", href: `${SITE_URL}/financement` },
  },
  {
    id: "rdv",
    emoji: "📅",
    label: "Confirmation de rendez-vous",
    description: "Confirme au client le jour et l'heure où vous le rappelez.",
    channels: ["sms", "mail", "whatsapp"],
    needsDate: true,
    subject: "Notre rendez-vous téléphonique du {jour} à {heure}",
    body: `{bonjour} c'est noté : je vous rappelle le {jour} à {heure}. Si ce moment ne vous convient plus, appelez-moi au {tel}.
{conseiller}, de l'équipe NeoDrive`,
    mailBody: `{bonjour}

C'est noté : je vous rappelle le {jour} à {heure}.

Si ce moment ne vous convient plus, appelez-moi au {tel} et nous trouverons un autre créneau.

À très bientôt,
{conseiller}, de l'équipe NeoDrive`,
  },
  {
    id: "injoignable",
    emoji: "📵",
    label: "Je n'ai pas réussi à vous joindre",
    description: "Après un appel sans réponse : le client peut vous rappeler.",
    channels: ["sms", "whatsapp"],
    body: `{bonjour} je n'ai pas réussi à vous joindre au sujet de votre demande NeoDrive. Vous pouvez me rappeler au {tel} quand vous le souhaitez.
{conseiller}, de l'équipe NeoDrive`,
  },
  {
    id: "relance_douce",
    emoji: "🌿",
    label: "Relance douce",
    description: "Quelques jours après un appel : avez-vous encore des questions ?",
    channels: ["mail"],
    subject: "Avez-vous encore des questions ?",
    body: `{bonjour}

Nous avons échangé il y a quelques jours au sujet de votre voiture sans permis électrique NeoDrive, et je voulais prendre de vos nouvelles.

Avez-vous encore des questions ? Je suis là pour y répondre : appelez-moi au {tel}, ce sera avec plaisir.

Belle journée,
{conseiller}, de l'équipe NeoDrive`,
    button: { label: "Revoir nos modèles", href: `${SITE_URL}/catalogue` },
  },
];

/** Mots interdits dans les messages clients (contrôle des modèles, voir scripts de test). */
export const CONTACT_BANNED = /import|usine|fabriqu[ée]+ en france|occasion|entrep[ôo]t|pardon|comme convenu|à distance|\bSTOP\b/i;

export const CHANNEL_LABEL: Record<ContactChannel, string> = { mail: "Mail", sms: "SMS", whatsapp: "WhatsApp" };
export const CHANNEL_EMOJI: Record<ContactChannel, string> = { mail: "✉️", sms: "📱", whatsapp: "💬" };
export const contactTemplate = (id: unknown) => TEMPLATES.find(t => t.id === id) || null;
export const templatesFor = (ch: ContactChannel) => TEMPLATES.filter(t => t.channels.includes(ch));

/** Limites (serveur) : par membre et par jour, par client sur 24 h. */
export const CONTACT_LIMITS = { mailPerDay: 40, smsPerDay: 30, perLeadHours: 24, emailReserve: 50 } as const;

/** Prénom du client utilisable dans « Bonjour Julie, » : premier mot du nom s'il ressemble à un prénom, sinon rien. */
export function clientFirstName(nom: unknown): string {
  const w = String(nom || "").trim().split(/\s+/)[0] || "";
  if (!/^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'-]{1,19}$/.test(w) || /^(client|madame|monsieur|mme|mr|m)$/i.test(w)) return "";
  return w.toLowerCase().replace(/(^|[-'])(\S)/g, (_, a: string, c: string) => a + c.toUpperCase());
}

/** « mardi 16 décembre » et « 14 h 30 », heure de Paris. */
export function parisWhen(iso: string | null | undefined): { jour: string; heure: string } | null {
  if (!iso) return null; const d = new Date(iso); if (isNaN(d.getTime())) return null;
  const jour = d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" });
  const [h, m] = d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hour12: false }).split(":");
  return { jour, heure: `${Number(h)} h${m && m !== "00" ? ` ${m}` : ""}` };
}

/** SMS : caractères hors alphabet GSM remplacés (sinon le SMS passe en Unicode et coûte 2 à 3 fois plus). */
export function gsmSafe(s: string) {
  const map: Record<string, string> = { "â": "a", "ê": "e", "î": "i", "ô": "o", "û": "u", "ë": "e", "ï": "i", "ç": "c", "œ": "oe", "Â": "A", "Ê": "E", "Î": "I", "Ô": "O", "Û": "U", "’": "'", "‘": "'", "«": "\"", "»": "\"", "–": "-", "—": "-", "…": "...", " ": " ", " ": " " };
  return s.replace(/[âêîôûëïçœÂÊÎÔÛ’‘«»–—…  ]/g, c => map[c] ?? c);
}
/** Nombre de SMS (alphabet GSM 7 bits : 160, puis 153 par SMS). */
/** Longueur GSM : les caractères de l'extension (€ [ ] { } ^ ~ | \\) comptent double. */
export const smsLength = (s: string) => s.length + (s.match(/[€\[\]{}^~|\\]/g) || []).length;
export const smsParts = (s: string) => { const n = smsLength(s); return n <= 160 ? 1 : Math.ceil(n / 153); };

export type RenderCtx = { client: string; conseiller: string; tel: string; when?: string | null };
export type Rendered = { channel: ContactChannel; subject: string; text: string; html: string; parts: number };

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Remplit le modèle. Renvoie null si une date est requise et absente. */
export function renderTemplate(t: ContactTemplate, channel: ContactChannel, ctx: RenderCtx, unsubscribe = "#"): Rendered | null {
  const w = parisWhen(ctx.when);
  if (t.needsDate && !w) return null;
  const prenom = clientFirstName(ctx.client);
  const vars: Record<string, string> = { bonjour: `Bonjour${prenom ? ` ${prenom}` : ""},`, conseiller: ctx.conseiller || "L'équipe", tel: ctx.tel || NEODRIVE_PHONE, jour: w?.jour || "", heure: w?.heure || "" };
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
  const body = fill(channel === "mail" && t.mailBody ? t.mailBody : t.body);
  if (channel !== "mail") {
    const flat = body.replace(/\n{2,}/g, "\n").trim();
    const text = channel === "sms" ? gsmSafe(flat) : flat;
    return { channel, subject: "", text, html: "", parts: smsParts(text) };
  }
  const subject = fill(t.subject || t.label);
  const paras = body.trim().split(/\n{2,}/).map(p => {
    const lines = p.split("\n");
    if (lines.some(l => l.startsWith("• "))) return lines.map(l => l.startsWith("• ") ? `<div style="margin:4px 0 4px 4px">✔ ${esc(l.slice(2))}</div>` : `<p style="margin:0 0 6px">${esc(l)}</p>`).join("");
    return `<p style="margin:0 0 14px">${lines.map(esc).join("<br>")}</p>`;
  });
  const btn = t.button ? `<p style="text-align:center;margin:22px 0"><a href="${esc(t.button.href)}" style="background:#f97316;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">${esc(t.button.label)}</a></p>` : "";
  // Le bouton se place après le premier bloc de puces, sinon avant la signature.
  const at = paras.findIndex(p => p.includes("✔")); const pos = at >= 0 ? at + 1 : Math.max(1, paras.length - 1);
  const links = (t.links || []).map(l => `<p style="text-align:center;margin:-8px 0 18px">📄 <a href="${esc(l.href)}" style="color:#0b1b33;font-weight:bold">${esc(l.label)}</a></p>`).join("");
  if (btn || links) paras.splice(pos, 0, btn + links);
  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 0"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#0b1b33;padding:18px 24px"><span style="font-size:24px;font-weight:bold;color:#ffffff">Neo<span style="color:#f97316">Drive</span></span><br><span style="font-size:11px;letter-spacing:2px;color:#cbd5e1">VOITURES SANS PERMIS ÉLECTRIQUES</span></td></tr>
<tr><td style="padding:24px;font-size:15px;line-height:1.55">${paras.join("\n")}</td></tr>
<tr><td style="padding:16px 24px;background:#f8fafc;font-size:12px;color:#64748b">NeoDrive, marque toulousaine de voitures sans permis électriques (SIREN 908 645 393). Vous recevez ce message suite à votre échange avec notre équipe.<br><a href="${esc(unsubscribe)}" style="color:#64748b">Ne plus recevoir de messages de NeoDrive</a></td></tr>
</table></td></tr></table></body></html>`;
  const link = (l: { label: string; href: string }) => `\n👉 ${l.label} : ${l.href.replace(/^https:\/\//, "")}`;
  const text = `${body.trim()}${t.button || t.links?.length ? "\n" : ""}${t.button ? link(t.button) : ""}${(t.links || []).map(link).join("")}`;
  return { channel, subject, text, html, parts: 0 };
}

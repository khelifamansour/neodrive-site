/**
 * Prospection revendeurs (/prospection) : règles partagées entre la page et l'API.
 * - Liste de la semaine : WEEKLY_SIZE prospects par membre et par semaine ISO (heure de Paris), préparée à la première ouverture de la semaine.
 * - Priorité : petites structures de mobilité susceptibles de revendre (motos-scooters, petits garages multimarques / VO, magasins de mobilité),
 *   bonne note, pas contactées récemment ; puis les autres (réseaux de garages).
 * - Concurrents (revendeurs de voitures sans permis d'autres marques) : marqués `competitor`, jamais listés.
 * - E-mails : présentation puis une seule relance (au moins RELANCE_AFTER_DAYS jours après), via Brevo, plafonds ci-dessous.
 */
import { PRO_OFFERS, RESALE, PARTS_DISCOUNT, DEFECT_PARTS_DISCOUNT, DEPOSIT_RATE, TVA, transportZone } from "./pro-pricing";
import { departmentFromPostalCode } from "./neodrive-pricing";

export const WEEKLY_SIZE = 30;
export const MEMBER_DAILY_EMAILS = 15;
export const RELANCE_AFTER_DAYS = 5;
export const POOL_ALERT = 60;
/** Un prospect contacté depuis moins de RECENT_DAYS jours n'entre pas dans une nouvelle liste (sauf rappel prévu). */
export const RECENT_DAYS = 21;

export const SITE_URL = "https://www.easydrive-auto.fr";
export const CATALOGUE_URL = `${SITE_URL}/catalogue-revendeurs-neodrive.pdf`;
export const PRO_PAGE_URL = `${SITE_URL}/devenir-partenaire`;
export const FOUNDER_EMAIL = "khelifamansour@hotmail.fr";

export const KINDS = ["moto-scooter", "multimarque", "VO", "mobilité", "marchand", "réseau franchise", "autre"] as const;

/** Résultats rapides : statut enregistré et prochaine action par défaut (jours). */
export const RESULTS = {
  "pas de réponse": { label: "📵 Pas de réponse", nextDays: 2, needsDate: false, final: false },
  "à rappeler": { label: "📅 À rappeler", nextDays: 0, needsDate: true, final: false },
  "intéressé": { label: "👍 Intéressé", nextDays: 3, needsDate: false, final: false },
  "devis envoyé": { label: "📄 Devis envoyé", nextDays: 5, needsDate: false, final: false },
  "pas intéressé": { label: "👎 Pas intéressé", nextDays: null, needsDate: false, final: true },
  "client": { label: "🎉 Client", nextDays: null, needsDate: false, final: true },
} as const;
export type ResultKey = keyof typeof RESULTS;
export const isResult = (r: unknown): r is ResultKey => typeof r === "string" && r in RESULTS;
/** Statuts qui sortent un prospect des listes. */
export const CLOSED_STATUSES = ["client", "pas intéressé", "concurrent", "en négociation"];
/** Statuts « en cours » : le prospect reste dans la liste de la personne qui le suit. */
export const FOLLOW_STATUSES = ["à rappeler", "intéressé", "devis envoyé", "pas de réponse", "contacté (e-mail)", "qualifié"];
/** Fiche de qualification avant de passer un prospect au commercial pros (Djina → Chakib). */
export const QUALIF_FIELDS = [
  { key: "avis", label: "Avis Google", ph: "Ex. : 4,6 ★ sur 120 avis, clients satisfaits du SAV" },
  { key: "anciennete", label: "Ancienneté", ph: "Ex. : ouvert depuis 2012, 3 salariés" },
  { key: "decideur", label: "Décideur", ph: "Ex. : M. Martin, gérant, joignable le matin" },
  { key: "interet", label: "Intérêt", ph: "Ex. : vend déjà des scooters électriques, veut le catalogue, rappel jeudi" },
] as const;
export const QUALIF_STATUS = "qualifié";

export const fold = (s: unknown) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const COMPETITOR_BRANDS = /(aixam|ligier|microcar|chatenet|bellier|casalini|\bjdm\b|topolino|citroen ami|minauto|grecav|voltango)/;
const COMPETITOR_SHOP = /(sans.?permis|\bvsp\b|\bami\b)/;
/** Raison si le prospect semble être un revendeur d'une marque concurrente de voitures sans permis, sinon null. */
export function competitorReason(p: { name?: string | null; brand_network?: string | null; website?: string | null; notes?: string | null }) {
  const id = fold(`${p.name || ""} ${p.brand_network || ""} ${p.website || ""}`);
  const all = `${id} ${fold(p.notes)}`;
  const m = all.match(COMPETITOR_BRANDS);
  if (m) return `Mot-clé concurrent : ${m[1]}`;
  const s = id.match(COMPETITOR_SHOP);
  if (s) return `Mot-clé concurrent : ${s[1]}`;
  return null;
}

export type Prospect = {
  id: number; name: string; kind: string | null; brand_network: string | null; city: string | null; postal_code: string | null; department: string | null;
  region: string | null; address: string | null; phone: string | null; email: string | null; website: string | null; rating: number | string | null;
  reviews_count: number | null; source: string | null; notes: string | null; priority: number | null; status: string | null; contacted_at: string | null;
  competitor: boolean; competitor_reason: string | null; competitor_checked: boolean; next_action_at: string | null; last_result: string | null; created_at: string;
};

const MOBILITY = /(mobilit|scooter|2 ?roues|deux.?roues|velo|trottinette|quad|cycles?|moto)/;
/** Score de priorité (plus haut = en premier). */
export function prospectScore(p: Prospect, now = Date.now()) {
  let s = 0;
  const kind = fold(p.kind);
  s += kind.includes("moto") || kind.includes("mobilit") ? 40 : kind.includes("multimarque") ? 30 : kind === "vo" ? 25 : kind.includes("marchand") ? 20 : kind.includes("reseau") ? 5 : 10;
  if (MOBILITY.test(fold(`${p.name} ${p.notes || ""}`))) s += 10;
  const reviews = Number(p.reviews_count) || 0;
  if (reviews && reviews < 150) s += 8; else if (reviews > 400) s -= 5;
  const r = Number(p.rating);
  s += !p.rating ? 3 : r >= 4.5 ? 15 : r >= 4 ? 10 : r >= 3.8 ? 4 : -5;
  if (p.phone) s += 6; else s -= 25;
  if (p.email) s += 5;
  s += p.priority === 1 ? 10 : p.priority === 2 ? 5 : 0;
  if (!p.contacted_at) s += 10; else if (now - new Date(p.contacted_at).getTime() > 60 * 86400e3) s += 5;
  return s;
}

/** Semaine ISO à l'heure de Paris : « 2026-W50 ». */
export function isoWeek(d = new Date()) {
  const [y, m, day] = d.toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" }).split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, day));
  const dow = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dow);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const w = Math.ceil(((t.getTime() - y0.getTime()) / 86400e3 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(w).padStart(2, "0")}`;
}

/** Mots interdits dans les e-mails (règles de marque). */
const FORBIDDEN = [/notre usine/i, /nous fabriquons/i, /fabricant/i, /entrep[oô]t/i, /r[ée]gion parisienne/i, /le moins cher/i, /la moins ch[eè]re/i, /urgent/i, /derni[eè]re chance/i, /attention/i, /danger/i, /risque/i, /litige/i, /panne/i];
export function brandCheck(text: string) {
  const plain = text.replace(/<[^>]+>/g, " ");
  const hit = FORBIDDEN.find(r => r.test(plain));
  if (hit) throw new Error(`Texte refusé (mot interdit : ${hit.source})`);
}

const eur = (n: number) => `${Math.round(n).toLocaleString("fr-FR").replace(/ | /g, " ")} €`;
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export type EmailTemplate = "presentation" | "relance";
export const TEMPLATE_LABEL: Record<EmailTemplate, string> = { presentation: "Présentation de l'offre revendeur", relance: "Relance" };
const CLOSING = "MERCI DE RÉPONDRE À TOUS ET DE M'ÉCRIRE SUR KHELIFAMANSOUR@HOTMAIL.FR";

/** E-mail B2B prêt à envoyer (sujet, HTML, texte brut pour l'aperçu). Aucun prix d'achat usine : uniquement le barème revendeur. */
export function buildEmail(template: EmailTemplate, p: Pick<Prospect, "name" | "city" | "postal_code" | "department">, firstSentAt?: string | null) {
  const name = String(p.name || "").trim();
  const city = String(p.city || "").trim();
  const N = esc(name), Ci = esc(city);
  const dept = p.department || (p.postal_code ? departmentFromPostalCode(String(p.postal_code)) : null);
  const zone = transportZone(dept);
  const lot3 = PRO_OFFERS[0];
  const transport = zone?.priceHT ?? null;
  const mLow = RESALE.lowTTC / (1 + TVA) - lot3.priceHT - (transport || 0);
  const mHigh = RESALE.highTTC / (1 + TVA) - lot3.priceHT - (transport || 0);
  const lots = PRO_OFFERS.map(o => `${o.label} : ${eur(o.priceHT)} HT par voiture${o.note ? ` (${o.note.toLowerCase()})` : ""}`);
  let subject: string; let paras: (string | string[])[];
  if (template === "presentation") {
    subject = `Voitures sans permis électriques neuves pour ${name} : offre revendeur NeoDrive`;
    paras = [
      "Bonjour,",
      `Nous contactons ${N}${city ? `, à ${Ci},` : ""} car nous recherchons des revendeurs pour la NeoDrive Confort, une voiture sans permis électrique neuve, dès 14 ans avec le permis AM.`,
      "NeoDrive pratique la vente directe : les voitures arrivent en direct de l'usine, sans intermédiaire, ce qui vous permet d'acheter à un prix revendeur clair et de garder une belle marge.",
      ["<b>Prix revendeur, par lot</b>", ...lots],
      `<b>Revente conseillée</b> : ${eur(RESALE.lowTTC)} à ${eur(RESALE.highTTC)} TTC, soit une marge d'environ ${eur(mLow)} à ${eur(mHigh)} HT par voiture${transport ? ", transport compris" : " avant transport"}.`,
      transport ? `<b>Transport</b> : environ ${eur(transport)} HT par voiture jusqu'à ${Ci || "chez vous"} en camion complet, ou enlèvement gratuit à notre dépôt.` : "<b>Transport</b> : livraison par notre transporteur (tarif selon la distance), ou enlèvement gratuit à notre dépôt.",
      `<b>Commande</b> : acompte de ${Math.round(DEPOSIT_RATE * 100)} % à la commande, solde avant le départ du camion.`,
      `<b>SAV et pièces</b> : pièces détachées à −${Math.round(PARTS_DISCOUNT * 100)} % pour nos revendeurs, et pièces défectueuses à −${Math.round(DEFECT_PARTS_DISCOUNT * 100)} % pendant 2 ans après la vente au client final. Notre équipe vous accompagne pour l'entretien et les réparations.`,
      `Le catalogue revendeurs (PDF) : <a href="${CATALOGUE_URL}">${CATALOGUE_URL}</a><br>La page revendeurs : <a href="${PRO_PAGE_URL}">${PRO_PAGE_URL}</a>`,
      "Seriez-vous disponible pour un court échange téléphonique cette semaine ? Il suffit de répondre à cet e-mail avec un créneau et un numéro.",
    ];
  } else {
    const when = firstSentAt ? ` le ${new Date(firstSentAt).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}` : "";
    subject = `Offre revendeur NeoDrive pour ${name} : avez-vous pu regarder ?`;
    paras = [
      "Bonjour,",
      `Nous revenons vers vous au sujet de l'offre revendeur NeoDrive envoyée${when} à ${N}${city ? ` (${Ci})` : ""}.`,
      `En résumé : la NeoDrive Confort, voiture sans permis électrique neuve, en lots dès ${eur(lot3.priceHT)} HT par voiture, revente conseillée ${eur(RESALE.lowTTC)} à ${eur(RESALE.highTTC)} TTC, pièces à −${Math.round(PARTS_DISCOUNT * 100)} %.`,
      `Le catalogue revendeurs : <a href="${CATALOGUE_URL}">${CATALOGUE_URL}</a><br>La page revendeurs : <a href="${PRO_PAGE_URL}">${PRO_PAGE_URL}</a>`,
      "Un appel de 10 minutes vous conviendrait-il ? Répondez simplement à cet e-mail avec un créneau qui vous arrange.",
    ];
  }
  paras.push("Bien cordialement,<br>L'équipe NeoDrive");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#141414;max-width:620px">${paras.map(x => Array.isArray(x) ? `<p style="margin:0 0 6px">${x[0]}</p><ul style="margin:0 0 14px;padding-left:20px">${x.slice(1).map(li => `<li>${esc(li)}</li>`).join("")}</ul>` : `<p style="margin:0 0 14px">${x}</p>`).join("")}<p style="margin:18px 0 0;font-weight:700">${CLOSING}</p></div>`;
  const text = html.replace(/<br>/g, "\n").replace(/<\/(p|li)>/g, "\n").replace(/<li>/g, "• ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\n{3,}/g, "\n\n").trim();
  brandCheck(subject + " " + text);
  return { subject, html, text };
}

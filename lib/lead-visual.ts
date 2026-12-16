/**
 * Code couleur + symbole de chaque client (espace équipe : cartes, fiche, agenda). Le même partout.
 * Calculé à partir de ce qui existe déjà (statut, dernier résultat d'appel, température, désinscription, rappel) :
 * aucune nouvelle valeur de statut. Fichier sans dépendance serveur.
 */
export type VisualKey = "desinscrit" | "client" | "perdu" | "rappeler" | "injoignable" | "interesse" | "reflechit" | "nouveau" | "contacte";
export type Visual = { key: VisualKey; emoji: string; label: string; hint: string; color: string; bg: string; line: string };

/** Ordre de la légende (en haut de la liste). */
export const VISUALS: Record<VisualKey, Visual> = {
  interesse: { key: "interesse", emoji: "🟢", label: "Intéressé", hint: "intéressé, chaud ou devis envoyé", color: "#15803d", bg: "#e9f8ee", line: "#a7dcb9" },
  reflechit: { key: "reflechit", emoji: "🟡", label: "Réfléchit", hint: "réfléchit, tiède, à rappeler plus tard", color: "#a16207", bg: "#fff7e0", line: "#f0d27a" },
  nouveau: { key: "nouveau", emoji: "🔵", label: "Nouveau", hint: "jamais appelé", color: "#1d4ed8", bg: "#eaf2ff", line: "#b9cff7" },
  rappeler: { key: "rappeler", emoji: "⏰", label: "À rappeler", hint: "rappel prévu aujourd'hui ou en retard", color: "#c2410c", bg: "#ffedd5", line: "#fdba74" },
  injoignable: { key: "injoignable", emoji: "📵", label: "Injoignable", hint: "ne répond pas (messagerie, sonne dans le vide)", color: "#7e22ce", bg: "#f5edff", line: "#d8b9f5" },
  client: { key: "client", emoji: "✅", label: "Client", hint: "a réservé", color: "#047857", bg: "#e3f7ef", line: "#8fd9bb" },
  perdu: { key: "perdu", emoji: "❌", label: "Perdu", hint: "n'achète pas, déjà acheté, mauvais numéro", color: "#b91c1c", bg: "#fdecec", line: "#f5c2c2" },
  desinscrit: { key: "desinscrit", emoji: "🚫", label: "Désinscrit", hint: "ne veut plus de messages", color: "#57534e", bg: "#efedea", line: "#d6d1ca" },
  contacte: { key: "contacte", emoji: "⚪", label: "Contacté", hint: "déjà appelé, sans suite notée", color: "#57534e", bg: "#f3f1ee", line: "#e2ddd6" },
};
export const LEGEND: VisualKey[] = ["interesse", "reflechit", "nouveau", "rappeler", "injoignable", "client", "perdu", "desinscrit"];

const LOST = ["Pas intéressé", "Déjà acheté ailleurs", "Mauvais numéro"];

/** Symbole d'un client. `rappel` : prochain rappel (ISO) ; `optout` : désinscrit. */
export function leadVisual(l: { statut?: string | null; phase?: string | null; temp?: string | null; optout?: boolean | null; rappel?: string | null }, now = Date.now()): Visual {
  const st = String(l.statut || ""), ph = String(l.phase || ""), t = String(l.temp || "");
  if (l.optout) return VISUALS.desinscrit;
  if (st === "Client" || ph === "Réservation") return VISUALS.client;
  if (st === "Perdu" || LOST.includes(ph)) return VISUALS.perdu;
  if (l.rappel) { const end = new Date(now); end.setHours(23, 59, 59, 999); if (new Date(l.rappel).getTime() <= end.getTime()) return VISUALS.rappeler; }
  if (ph === "Injoignable" || ph === "Messagerie") return VISUALS.injoignable;
  if (ph === "Intéressé" || ph === "Devis envoyé" || st === "Chaud" || t === "chaud") return VISUALS.interesse;
  if (ph === "À rappeler" || ph === "Rappel demandé" || ph === "Réfléchit" || st === "Réfléchit" || t === "tiede") return VISUALS.reflechit;
  if (!st || st === "Nouveau") return VISUALS.nouveau;
  return VISUALS.contacte;
}

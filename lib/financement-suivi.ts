/**
 * « 💳 Financements à suivre » (demande du fondateur, 31/12) : chaque demande de crédit a une prochaine action et une date.
 * Voie conseillée selon trois questions ; le client fait sa demande lui-même (aucune pièce déposée chez nous).
 * Données pures et règles de dates : aucune lecture de base ici, rien n'est envoyé.
 */

export const DAILY_FIRST_CALLS = 10;
export const LINK_PAGE = "https://www.easydrive-auto.fr/financement";

export const RESULTS = [
  { key: "repondu", label: "✅ Répondu" },
  { key: "messagerie", label: "📭 Messagerie" },
  { key: "pas_interesse", label: "✋ Pas intéressé" },
  { key: "accepte", label: "🎉 Crédit accepté" },
  { key: "refuse", label: "❌ Crédit refusé" },
] as const;
export type Result = typeof RESULTS[number]["key"];
export const isResult = (v: unknown): v is Result => RESULTS.some(r => r.key === v);

export const CONTACTS = [
  { nom: "Demande en ligne", detail: LINK_PAGE, href: LINK_PAGE },
  { nom: "Macif", detail: "09 69 39 49 49 (dire « demande de crédit » au menu vocal)", href: "tel:+33969394949" },
  { nom: "Maif", detail: "09 72 72 15 15", href: "tel:+33972721515" },
  { nom: "Matmut", detail: "02 35 03 68 68", href: "tel:+33235036868" },
  { nom: "Votre banque", detail: "avec le devis NeoDrive", href: "" },
] as const;

export type Situation = { credits?: "oui" | "non"; societaire?: "macif" | "maif" | "matmut" | "banque" | "aucun"; emploi?: "cdi" | "autre_salarie" | "retraite" | "compte" | "autre" };
export const SITUATION_FIELDS = {
  credits: [["", "Crédits en cours ?"], ["non", "Pas de crédit en cours"], ["oui", "A des crédits en cours"]],
  societaire: [["", "Sociétaire / banque ?"], ["macif", "Macif"], ["maif", "Maif"], ["matmut", "Matmut"], ["banque", "Sa banque"], ["aucun", "Aucun des trois"]],
  emploi: [["", "Situation ?"], ["cdi", "Salarié en CDI"], ["autre_salarie", "Salarié (CDD, intérim)"], ["retraite", "Retraité"], ["compte", "À son compte"], ["autre", "Autre"]],
} as const;

export function cleanSituation(v: unknown): Situation {
  const x = (v && typeof v === "object" ? v : {}) as Record<string, unknown>; const out: Record<string, string> = {};
  for (const [k, opts] of Object.entries(SITUATION_FIELDS)) { const val = String(x[k] ?? ""); if (val && opts.some(([o]) => o === val)) out[k] = val; }
  return out as Situation;
}

/** Une seule voie conseillée ; les autres restent possibles en second. */
export function voie(s: Situation): { key: "trustiway" | "mutuelle" | "enligne" | "inconnue"; label: string; detail: string } {
  if (s.credits === "oui") return { key: "trustiway", label: "Trustiway (crédits en cours)", detail: "Demandez son accord pour transmettre ses coordonnées à Trustiway, notez-le : la direction transmet. Trustiway réunit les pièces." };
  if (s.societaire === "macif" || s.societaire === "maif" || s.societaire === "matmut" || s.societaire === "banque") {
    const who = { macif: "la Macif", maif: "la Maif", matmut: "la Matmut", banque: "sa banque" }[s.societaire];
    return { key: "mutuelle", label: `Demande auprès de ${who}`, detail: `Le client appelle ${who} avec notre devis.` };
  }
  if (s.societaire === "aucun" || s.credits === "non") return { key: "enligne", label: "Demande en ligne", detail: "Le client fait sa demande lui-même depuis la page Financement." };
  return { key: "inconnue", label: "À qualifier", detail: "Demandez : crédits en cours ? Macif, Maif, Matmut ou quelle banque ? salarié, retraité, autre ?" };
}

/** « AAAA-MM-JJ » dans n jours ouvrés (lundi à vendredi), à partir d'aujourd'hui (heure de Paris). */
export function inBusinessDays(n: number, today: string) {
  const d = new Date(`${today}T12:00:00Z`); let left = n;
  while (left > 0) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) left--; }
  return d.toISOString().slice(0, 10);
}

export type Journal = { at: string; by?: string; by_id?: number; text?: string; result?: Result };
export type FinRow = { id: number; created_at: string; statut: string; relance_le: string | null; lien_envoye_at: string | null; demande_declaree_at: string | null; journal: Journal[] | null };

/** Demande déjà prise en charge par une personne (compte rendu d'appel ou note), et pas seulement par le site. */
export const contacted = (r: FinRow) => (r.journal || []).some(j => j.result || (j.by && !["Site", "Client", "Assistant"].includes(j.by)));
export const isOpen = (statut: string) => !["accepté", "refusé", "vendu", "abandon"].includes(statut);

export function nextAction(r: FinRow) {
  if (!contacted(r)) return "Appeler et poser les trois questions";
  const last = [...(r.journal || [])].reverse().find(j => j.result);
  if (last?.result === "refuse") return "Proposer une autre voie (ou un co-emprunteur)";
  if (last?.result === "messagerie") return "Rappeler";
  if (r.statut === "demande envoyée" || r.demande_declaree_at) return "Prendre la réponse de l'organisme";
  if (!r.lien_envoye_at) return "Envoyer le lien (à sa demande)";
  return "Relancer : la demande est-elle partie ?";
}

/** En retard : date de relance dépassée, ou nouvelle demande (7 jours) pas appelée en 24 h. L'ancien stock n'est pas « en retard ». */
export function isLate(r: FinRow, today: string, now = Date.now()) {
  if (contacted(r)) return Boolean(r.relance_le && r.relance_le < today);
  const age = now - Date.parse(r.created_at);
  return age > 86400e3 && age < 7 * 86400e3;
}

/** Ce que le résultat d'un appel change : statut, prochaine date. */
export function applyResult(r: FinRow, result: Result, sent: boolean, today: string): { statut: string; relance_le: string | null } {
  if (result === "pas_interesse") return { statut: "abandon", relance_le: null };
  if (result === "accepte") return { statut: "accepté", relance_le: null };
  if (result === "refuse") {
    // Premier refus : on propose la voie suivante. Second refus : on ferme.
    const already = (r.journal || []).some(j => j.result === "refuse");
    return already ? { statut: "refusé", relance_le: null } : { statut: "devis", relance_le: inBusinessDays(1, today) };
  }
  if (result === "messagerie") return { statut: r.statut, relance_le: inBusinessDays(1, today) };
  if (sent || r.statut === "demande envoyée") return { statut: "demande envoyée", relance_le: inBusinessDays(5, today) };
  return { statut: r.statut, relance_le: inBusinessDays(2, today) };
}

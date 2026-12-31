/**
 * Qualification rapide d'un client (quelques touches après l'appel). Utilisé par l'écran et par le serveur.
 * Volontairement aucune question sur la santé, le handicap ou les allocations.
 */
export const QUALIF_FIELDS = [
  { key: "situation", label: "Situation", options: [["cdi", "CDI"], ["retraite", "Retraité"], ["compte", "À son compte"], ["cdd", "CDD / intérim"], ["autre", "Autre"]] },
  { key: "paiement", label: "Paiement", options: [["comptant", "Comptant"], ["credit", "Crédit"], ["pas_maintenant", "Pas pour l'instant"]] },
  { key: "budget", label: "Budget", options: [["oui", "Oui"], ["partie", "En partie"], ["non", "Non"]] },
  { key: "quand", label: "Quand", options: [["maintenant", "Maintenant"], ["1_3_mois", "1 à 3 mois"], ["plus_tard", "Plus tard"]] },
  { key: "frein", label: "Frein ou raison du non", options: [["prix", "Prix"], ["budget", "Budget"], ["autonomie", "Autonomie"], ["delai", "Délai"], ["mefiance", "Méfiance"], ["ailleurs", "Acheté ailleurs"], ["plus_besoin", "Plus besoin"]] },
] as const;

export type QualifKey = (typeof QUALIF_FIELDS)[number]["key"];
export type Qualif = Partial<Record<QualifKey, string>> & { non_solvable?: boolean; non_solvable_at?: string | null; relances?: string[]; at?: string; by?: string };

export const isQualifValue = (field: string, value: string) =>
  value === "" || QUALIF_FIELDS.some(f => f.key === field && f.options.some(([v]) => v === value));

/** « Pas de budget » ou « pas pour l'instant » : sorti de la liste d'appels, relancé par e-mail à 3 puis 6 mois. */
export const isNonSolvable = (q: Qualif | null | undefined) => Boolean(q && (q.budget === "non" || q.paiement === "pas_maintenant"));

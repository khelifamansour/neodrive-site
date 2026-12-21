/**
 * Espace équipe : chaque membre travaille séparément. Un collègue n'est jamais nommé à un autre,
 * il apparaît par sa fonction (« Service client », « Logistique », « Vente »…). Seul Mansour est nommé.
 */
export const ROLE_LABELS: Record<string, string> = { support: "Service client", logistique: "Logistique", closer: "Vente", pros: "Vente professionnels", livreur: "Livraison" };
export const roleLabel = (role: unknown) => ROLE_LABELS[String(role || "")] || "Équipe";

type M = { id: number | string; name: string | null; role?: string | null };
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isFounder = (n: string) => /^mansour\b/i.test(n.trim());

/** Renvoie une fonction qui remplace, dans un texte libre (historique, notes), le nom des collègues par leur fonction. */
export function colleagueScrubber(team: M[], selfId: number) {
  const rules: Array<[RegExp, string]> = [];
  for (const m of team) {
    const full = String(m.name || "").trim().replace(/\s+/g, " ");
    if (!full || Number(m.id) === Number(selfId) || isFounder(full)) continue;
    const label = roleLabel(m.role); const first = full.split(" ")[0];
    if (full.includes(" ")) rules.push([new RegExp(esc(full).replace(/ /g, "\\s+"), "gi"), label]);
    // Prénom seul : uniquement là où le système l'écrit (début de ligne d'historique, passation, « par … »).
    if (first.length >= 3) rules.push([new RegExp(`(^|\\]\\s|➡️\\s|→\\s|\\bpar\\s)${esc(first)}(?![\\p{L}\\p{N}])`, "giu"), `$1${label}`]);
  }
  return (text: unknown) => { let s = String(text ?? ""); if (s) for (const [re, to] of rules) s = s.replace(re, to); return s; };
}

/** Pour un champ « qui » (prénom écrit par le système : « par … », auteur d'un message) : fonction du collègue, ou le texte tel quel. */
export function colleagueWho(team: M[], selfId: number) {
  const map = new Map<string, string>();
  for (const m of team) {
    const full = String(m.name || "").trim().replace(/\s+/g, " ");
    if (!full || Number(m.id) === Number(selfId) || isFounder(full)) continue;
    map.set(full.toLowerCase(), roleLabel(m.role)); map.set(full.split(" ")[0].toLowerCase(), roleLabel(m.role));
  }
  return (who: unknown) => { const s = String(who ?? "").trim(); return map.get(s.toLowerCase()) || s; };
}

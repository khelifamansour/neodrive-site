/**
 * Tableau de bord ludique du closer (espace équipe, onglet CRM) : progression du jour, série de jours, record, badges.
 * Calcul pur à partir de team_activity (actions « call_result », « reservation_confirmed ») : rien de public, pas de classement entre membres.
 * Le repère 50–60 comptes rendus par jour est indicatif (prestataire indépendant), jamais imposé.
 */

export const CALLS_REPERE = { min: 50, max: 60 } as const;

export type GameAct = { action: string; at: string; detail?: { result?: string; note?: string; temp?: string | null } | null; lead_id?: number | null };
export type Badge = { key: string; emoji: string; label: string; hint: string; got: boolean };
export type GameStats = {
  today: { calls: number; reached: number; reservations: number; hot: number };
  repere: { min: number; max: number };
  streak: number; record: { calls: number; day: string | null }; total: number; badges: Badge[];
};

const parisDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
const NO_ANSWER = ["Injoignable", "Messagerie", "Mauvais numéro"];
const weekday = (s: string) => { const w = new Date(`${s}T12:00:00Z`).getUTCDay(); return w >= 1 && w <= 5; };
const prevDay = (s: string) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };

/** acts : activité du membre (au moins 90 jours pour la série et le record). isWorkday : jours ouvrés (fériés exclus si fourni). */
export function gameStats(acts: GameAct[], today: string, isWorkday: (s: string) => boolean = weekday): GameStats {
  const calls = acts.filter(a => a.action === "call_result");
  const resas = acts.filter(a => (a.action === "call_result" && a.detail?.result === "Réservation") || a.action === "reservation_confirmed");
  const byDay = new Map<string, number>();
  for (const c of calls) { const d = parisDay(c.at); byDay.set(d, (byDay.get(d) || 0) + 1); }
  const todayCalls = calls.filter(c => parisDay(c.at) === today);
  // Série : jours ouvrés consécutifs avec au moins un compte rendu d'appel ; aujourd'hui compte dès le premier, sinon la série part d'hier.
  let streak = 0; let d = today;
  if (!byDay.get(today)) d = prevDay(today);
  for (let i = 0; i < 120; i++) {
    if (isWorkday(d)) { if (byDay.get(d)) streak++; else break; }
    d = prevDay(d);
  }
  let record = { calls: 0, day: null as string | null };
  for (const [day, n] of byDay) if (n > record.calls) record = { calls: n, day };
  const hotDone = new Set(calls.filter(c => c.detail?.temp === "chaud").map(c => c.lead_id)).size;
  const total = calls.length;
  const badges: Badge[] = [
    { key: "premier", emoji: "🎬", label: "Premier appel", hint: "1er compte rendu d'appel", got: total >= 1 },
    { key: "dix", emoji: "🔟", label: "10 appels", hint: "10 comptes rendus", got: total >= 10 },
    { key: "cinquante", emoji: "🚀", label: "50 appels", hint: "50 comptes rendus", got: total >= 50 },
    { key: "cent", emoji: "💯", label: "100 appels", hint: "100 comptes rendus", got: total >= 100 },
    { key: "chauds5", emoji: "🔥", label: "5 fiches chaudes", hint: "5 fiches 🔥 traitées", got: hotDone >= 5 },
    { key: "resa1", emoji: "🏆", label: "1re réservation", hint: "Un client a réservé", got: resas.length >= 1 },
    { key: "repere", emoji: "🎯", label: "Journée repère", hint: `${CALLS_REPERE.min} comptes rendus en un jour`, got: record.calls >= CALLS_REPERE.min },
    { key: "serie3", emoji: "📅", label: "3 jours d'affilée", hint: "3 jours ouvrés de suite avec des appels", got: streak >= 3 },
    { key: "serie5", emoji: "🌟", label: "Semaine complète", hint: "5 jours ouvrés de suite", got: streak >= 5 },
  ];
  return {
    today: { calls: todayCalls.length, reached: todayCalls.filter(c => !NO_ANSWER.includes(String(c.detail?.result || ""))).length, reservations: resas.filter(r => parisDay(r.at) === today).length, hot: new Set(todayCalls.filter(c => c.detail?.temp === "chaud").map(c => c.lead_id)).size },
    repere: { ...CALLS_REPERE }, streak, record, total, badges,
  };
}

/** Petit mot d'encouragement selon l'avancement (jamais culpabilisant). */
export function cheer(calls: number): string {
  if (calls === 0) return "C'est parti : un premier appel et la journée est lancée ☕";
  if (calls < 10) return "Belle mise en route, on garde le rythme 💪";
  if (calls < 30) return "Ça avance bien, chaque appel compte 👏";
  if (calls < CALLS_REPERE.min) return "Super journée, le repère n'est plus très loin 🚀";
  return "Repère atteint, bravo ! 🎉";
}

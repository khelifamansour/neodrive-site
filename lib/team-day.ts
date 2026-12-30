/** Espace équipe : « Ma journée » (jour de mission, formation du jour, objectifs indicatifs). Serveur uniquement. */
import * as Prog from "./academy-programme";

export type DayTraining = { title: string; training: string[]; callsTarget: number | null; source: "programme" | "semaine" | "repli" };

/** Début de la journée à Paris (instant UTC). */
export const parisDayStart = (d = new Date()) => { const p = new Date(d.toLocaleString("en-US", { timeZone: "Europe/Paris" })); const off = d.getTime() - p.getTime(); p.setHours(0, 0, 0, 0); return new Date(p.getTime() + off); };
/** Date du jour à Paris, AAAA-MM-JJ. */
export const parisDate = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });

const utc = (s: string) => new Date(`${s}T12:00:00Z`);
/** Jours de la plage convenue (0 = dimanche) : conseiller particuliers du mardi au samedi (décision 14/12), les autres du lundi au vendredi. */
export const workdaysFor = (role?: string | null) => role === "closer" ? [2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];
/** Plage indicative affichée dans « Ma journée ». */
/** `plage` : horaires convenus avec la personne (team_members.pay_terms.plage), sinon ceux de son rôle. */
export const plageFor = (role?: string | null, plage?: string | null) => plage ? plage : role === "closer" ? "du mardi au samedi, de 10 h à 13 h et de 14 h à 19 h" : "du lundi au vendredi, de 9 h à 12 h 30 et de 13 h 30 à 18 h";

/**
 * Jour de mission : J1 = date de début, puis un jour par jour de la plage convenue (days, par défaut lundi au vendredi).
 * Un jour de repos, on renvoie le prochain jour de mission (weekend = true).
 */
export function missionDay(start: string | null, today = parisDate(), days: number[] = [1, 2, 3, 4, 5]) {
  const isWorkday = (d: Date) => days.includes(d.getUTCDay());
  if (!start || !/^\d{4}-\d{2}-\d{2}/.test(start)) return null;
  const s = utc(start.slice(0, 10)); const t = utc(today);
  const calendarDays = Math.round((t.getTime() - s.getTime()) / 86400e3);
  if (calendarDays < 0) return { day: 0, before: true, weekend: false, calendarDays, month: 1, start: start.slice(0, 10) };
  let n = 0; for (let d = new Date(s); d <= t; d.setUTCDate(d.getUTCDate() + 1)) if (isWorkday(d)) n++;
  const weekend = !isWorkday(t);
  return { day: weekend ? n + 1 : Math.max(1, n), before: false, weekend, calendarDays, month: Math.floor(calendarDays / 30) + 1, start: start.slice(0, 10) };
}

/** Formation du jour : programmeDay(n) de lib/academy-programme.ts s'il existe, sinon le programme de la semaine, sinon un texte simple. */
export function trainingForDay(n: number): DayTraining {
  const P = Prog as unknown as Record<string, unknown>;
  const f = P["programmeDay"];
  if (typeof f === "function") {
    try {
      const r = (f as (n: number) => unknown)(n) as { title?: unknown; training?: unknown; callsTarget?: unknown } | null;
      if (r && typeof r.title === "string") return { title: r.title, training: Array.isArray(r.training) ? r.training.map(String) : [], callsTarget: Number(r.callsTarget) > 0 ? Number(r.callsTarget) : null, source: "programme" };
    } catch { /* repli ci-dessous */ }
  }
  const w = (Array.isArray(P["PROGRAMME_WEEK"]) ? P["PROGRAMME_WEEK"] as { day: number; title: string; focus?: string[]; tip?: string }[] : []).find(d => d.day === n);
  if (w) return { title: w.title, training: [...(w.focus || []).map(x => `Technique du jour : ${x}`), ...(w.tip ? [w.tip] : [])], callsTarget: null, source: "semaine" };
  return { title: "Formation du jour", training: ["Révision du jour et un exercice (script corrigé ou jeu de rôle) sur la NeoDrive Academy, 30 à 60 minutes, le matin avant les appels."], callsTarget: null, source: "repli" };
}

export type Objective = { month: number; calls_per_day: number | null; sales_target: number | null; note: string | null; member_id: number | null };
/** Objectif indicatif du mois de mission : valeur propre au membre si elle existe, sinon valeur par défaut (member_id null) du mois le plus proche. */
export function pickObjective(rows: Objective[], memberId: number, month: number): Objective | null {
  const best = (list: Objective[]) => list.filter(r => r.month <= month).sort((a, b) => b.month - a.month)[0] || null;
  return best(rows.filter(r => Number(r.member_id) === memberId)) || best(rows.filter(r => r.member_id == null));
}

/** Compte rendu de prestation quotidien de l'espace équipe : règles, enregistrement et « coaching du jour » (IA). Serveur uniquement. */
import OpenAI from "openai";
import { crmDatabase } from "./crm-agent";
import { trackFor, trackModules } from "./academy";
import { parisDate, parisDayStart } from "./team-day";
import { ACTION_FR, ROLES } from "./team";

type Db = ReturnType<typeof crmDatabase>;
type M = { id: number; name: string; role: string; sections?: string[] | null; is_test?: boolean | null; view_as?: number | null; start_date?: string | null };

export const CR_MIN = { done: 80, objectives: 40, improve: 20 } as const;

const noon = (s: string) => new Date(`${s}T12:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
export const isWorkday = (s: string) => { const w = noon(s).getUTCDay(); return w >= 1 && w <= 5; };
/** Jour ouvré (lundi–vendredi) précédant la date AAAA-MM-JJ. */
export function prevWorkday(s: string) { const d = noon(s); do d.setUTCDate(d.getUTCDate() - 1); while (d.getUTCDay() === 0 || d.getUTCDay() === 6); return iso(d); }
/** Bornes (instants UTC) d'une journée de Paris. */
export function dayBounds(s: string) { const n = noon(s); n.setUTCDate(n.getUTCDate() + 1); return { from: parisDayStart(noon(s)), to: parisDayStart(n) }; }

/** Comptes jamais concernés : compte de test du fondateur (view_as, is_test, « test » dans le nom) et livreurs. */
export const isTestMember = (m: M) => Boolean(m.is_test || m.view_as || /test/i.test(m.name || ""));
export const crConcerned = (m: M) => !isTestMember(m) && m.role !== "livreur" && (m.sections || []).some(s => s === "crm" || s === "prospection" || s === "logistique");

/**
 * Règle du compte rendu, un par jour ouvré (day = jour couvert) :
 * - un jour ouvré T, le membre doit avoir rendu le compte rendu du jour ouvré précédent P : soit le soir même de P (« soir », day = P),
 *   soit le matin de T (« matin », day = P). Un compte rendu du soir déjà envoyé pour T suffit aussi.
 * - pas de blocage le week-end, ni le premier jour du membre : il faut que P soit un jour de mission (P ≥ start_date)
 *   ou, sans date de début, que P ait eu de l'activité dans l'espace équipe.
 * - jamais pour les comptes de test (view_as) ni les livreurs.
 */
export async function crStatus(db: Db, m: M, now = new Date()) {
  const today = parisDate(now); const prev = prevWorkday(today);
  const { data: reps } = await db.from("team_reports").select("day,kind,created_at").eq("member_id", m.id).in("day", [prev, today]);
  const has = (d: string) => (reps || []).some(r => r.day === d);
  const base = { today, prev, prevDone: has(prev), todayDone: has(today), workday: isWorkday(today), concerned: crConcerned(m) };
  if (!base.concerned || !base.workday || base.prevDone || base.todayDone) return { ...base, required: false };
  let worked = false;
  const start = String(m.start_date || "").slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(start)) worked = prev >= start;
  if (!worked) { const b = dayBounds(prev); const { count } = await db.from("team_activity").select("id", { count: "exact", head: true }).eq("member_id", m.id).neq("action", "login_failed").gte("at", b.from.toISOString()).lt("at", b.to.toISOString()); worked = (count || 0) > 0; }
  return { ...base, required: worked };
}

const dayLabel = (s: string) => noon(s).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
/** Texte lisible du compte rendu (copié dans team_reports.body et dans le fil de messages). */
export function crBody(kind: "matin" | "soir", day: string, f: { done: string; objectives: string; improve: string; question: string }) {
  return [`📝 Compte rendu de prestation – ${dayLabel(day)} (${kind === "soir" ? "envoyé le soir" : "envoyé le lendemain matin"})`, "", `✅ Ce que j'ai fait :\n${f.done}`, "", `🎯 Mes objectifs ${kind === "soir" ? "pour demain" : "aujourd'hui"} :\n${f.objectives}`, "", `🛠 Ce qui n'a pas marché / ce que je veux améliorer :\n${f.improve}`, ...(f.question ? ["", `❓ Question pour Mansour :\n${f.question}`] : [])].join("\n");
}

/** Résumé de l'activité d'un membre sur une journée (pour le coaching). */
async function daySummary(db: Db, memberId: number, day: string) {
  const b = dayBounds(day);
  const { data: acts } = await db.from("team_activity").select("action,detail").eq("member_id", memberId).gte("at", b.from.toISOString()).lt("at", b.to.toISOString()).order("at", { ascending: true }).limit(500);
  const counts: Record<string, number> = {}; const results: Record<string, number> = {}; const samples: string[] = [];
  for (const a of acts || []) {
    counts[a.action] = (counts[a.action] || 0) + 1;
    const d = (a.detail || {}) as { result?: string; note?: string; text?: string };
    if ((a.action === "call_result" || a.action === "pro_result") && d.result) results[d.result] = (results[d.result] || 0) + 1;
    const txt = d.note || (a.action === "whatsapp" ? d.text : "");
    if (txt && samples.length < 15) samples.push(`${ACTION_FR[a.action] || a.action}${d.result ? ` (${d.result})` : ""} : ${String(txt).slice(0, 220)}`);
  }
  const lines = Object.entries(counts).filter(([k]) => !["login", "logout"].includes(k)).map(([k, v]) => `${ACTION_FR[k] || (k === "copy_number" ? "Numéro copié (appel QuickTalk)" : k === "note" ? "Commentaire sur fiche" : k)} : ${v}`);
  return { lines, results, samples };
}

/** « Coaching du jour » : un conseil court et bienveillant + éventuellement un module Academy existant. Même modèle que l'évaluation du pilotage. */
export async function coaching(db: Db, m: M, activityMemberId: number, day: string, f: { done: string; objectives: string; improve: string; question: string }) {
  if (!process.env.OPENAI_API_KEY) return null;
  const mods = trackModules(trackFor(m.role)).map(x => x.title);
  const s = await daySummary(db, activityMemberId, day);
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const r = await client.responses.create({ model: "gpt-4.1-mini", max_output_tokens: 400, text: { format: { type: "json_object" } },
    instructions: "Tu es le coach de l'équipe NeoDrive (voitures sans permis électriques, vente à distance en France). Les membres sont des prestataires indépendants : tu ne parles jamais d'horaires, de présence ni de sanctions, seulement de la qualité du travail livré. À partir de leur compte rendu de prestation et de leur activité de la journée, donne un « coaching du jour » : bienveillant, concret, tutoiement interdit (vouvoiement), 120 mots maximum, une seule idée actionnable dès aujourd'hui (une phrase à dire, une façon de noter, une priorité), en t'appuyant sur ce qu'ils ont écrit. Si un module de formation de la liste fournie aide vraiment, donne son titre EXACT, sinon null. Réponds en json : {\"conseil\": \"...\", \"module\": \"titre exact ou null\"}",
    input: `Réponds en json.\nRôle : ${ROLES[m.role] || m.role}\nJournée couverte : ${day}\nCe qu'il a fait : ${f.done}\nSes objectifs : ${f.objectives}\nCe qu'il veut améliorer : ${f.improve}${f.question ? `\nSa question : ${f.question}` : ""}\n\nActivité enregistrée ce jour-là :\n${s.lines.join("\n") || "aucune action enregistrée dans l'espace équipe"}\nRésultats d'appel : ${Object.entries(s.results).map(([k, v]) => `${k} ${v}`).join(", ") || "—"}\nExemples de commentaires :\n${s.samples.join("\n") || "—"}\n\nModules Academy disponibles :\n${mods.join("\n")}` }).catch(() => null);
  try {
    const j = JSON.parse(r?.output_text || "null") as { conseil?: string; module?: string | null } | null;
    if (!j?.conseil) return null;
    const words = String(j.conseil).trim().split(/\s+/);
    return { conseil: words.length > 130 ? words.slice(0, 120).join(" ") + "…" : words.join(" "), module: j.module && mods.includes(j.module) ? j.module : null };
  } catch { return null; }
}

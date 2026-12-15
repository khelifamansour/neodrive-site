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
/** Jours fériés en France métropolitaine (année donnée), AAAA-MM-JJ : fixes + lundi de Pâques, Ascension, lundi de Pentecôte. */
export function frenchHolidays(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  const easter = Date.UTC(y, month - 1, day, 12); const plus = (n: number) => iso(new Date(easter + n * 86400e3));
  return new Set([`${y}-01-01`, plus(1), `${y}-05-01`, `${y}-05-08`, plus(39), plus(50), `${y}-07-14`, `${y}-08-15`, `${y}-11-01`, `${y}-11-11`, `${y}-12-25`]);
}
export const isHoliday = (s: string) => frenchHolidays(Number(s.slice(0, 4))).has(s.slice(0, 10));
/** Jour ouvré : lundi au vendredi, hors jours fériés. */
export const isWorkday = (s: string) => { const w = noon(s).getUTCDay(); return w >= 1 && w <= 5 && !isHoliday(s); };
/** Jour de la plage convenue du membre (conseiller particuliers : mardi au samedi), hors jours fériés. */
export const isWorkdayFor = (role: string | null | undefined, s: string) => { const w = noon(s).getUTCDay(); return (role === "closer" ? w >= 2 && w <= 6 : w >= 1 && w <= 5) && !isHoliday(s); };
/** Jour ouvré précédant la date AAAA-MM-JJ (selon la plage du rôle si fourni). */
export function prevWorkday(s: string, role?: string | null) { const d = noon(s); do d.setUTCDate(d.getUTCDate() - 1); while (!isWorkdayFor(role, iso(d))); return iso(d); }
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
  const today = parisDate(now); const prev = prevWorkday(today, m.role);
  const { data: reps } = await db.from("team_reports").select("day,kind,created_at").eq("member_id", m.id).in("day", [prev, today]);
  const has = (d: string) => (reps || []).some(r => r.day === d);
  const base = { today, prev, prevDone: has(prev), todayDone: has(today), workday: isWorkdayFor(m.role, today), concerned: crConcerned(m) };
  if (!base.concerned || !base.workday || base.prevDone || base.todayDone) return { ...base, required: false };
  let worked = false;
  const start = String(m.start_date || "").slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(start)) worked = prev >= start;
  if (!worked) { const b = dayBounds(prev); const { count } = await db.from("team_activity").select("id", { count: "exact", head: true }).eq("member_id", m.id).neq("action", "login_failed").gte("at", b.from.toISOString()).lt("at", b.to.toISOString()); worked = (count || 0) > 0; }
  return { ...base, required: worked };
}

const dayLabel = (s: string) => noon(s).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
/** Texte lisible du compte rendu (copié dans team_reports.body et dans le fil de messages). */
export function crBody(kind: "matin" | "soir", day: string, f: { done: string; objectives: string; improve: string; question: string; suggestion?: string }) {
  return [`📝 Compte rendu de prestation – ${dayLabel(day)} (${kind === "soir" ? "envoyé le soir" : "envoyé le lendemain matin"})`, "", `✅ Ce que j'ai fait :\n${f.done}`, "", `🎯 Mes objectifs ${kind === "soir" ? "pour demain" : "aujourd'hui"} :\n${f.objectives}`, "", `🛠 Ce qui n'a pas marché / ce que je veux améliorer :\n${f.improve}`, ...(f.question ? ["", `❓ Question pour Mansour :\n${f.question}`] : []), ...(f.suggestion ? ["", `💡 Suggestion pour la plateforme / le CRM :\n${f.suggestion}`] : [])].join("\n");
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

/** Dernière activité d'un membre en clair : « hier 18 h 12 », « vendredi 18 h 12 », « le 3 décembre ». */
export function lastSeenLabel(at: string | null, now = new Date()) {
  if (!at) return "aucune activité enregistrée";
  const d = new Date(at); const day = parisDate(d); const t = d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).replace(":", " h ");
  const diff = Math.round((noon(parisDate(now)).getTime() - noon(day).getTime()) / 86400e3);
  if (diff === 0) return `aujourd'hui ${t}`; if (diff === 1) return `hier ${t}`;
  if (diff < 7) return `${noon(day).toLocaleDateString("fr-FR", { weekday: "long", timeZone: "UTC" })} ${t}`;
  return `le ${noon(day).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" })}`;
}

/**
 * Alerte au FONDATEUR (jamais au membre : prestataires indépendants) si un membre commercial actif n'a aucune activité à 11 h (Paris), un jour ouvré.
 * Membres visés : actifs, non expirés, sections crm / prospection / logistique, hors livreurs et comptes de test ; avec start_date ≤ aujourd'hui,
 * ou sans start_date mais actifs dans l'espace au cours des 7 derniers jours. Une alerte par membre et par jour (team_alerts).
 * send : fonction d'envoi (WhatsApp au fondateur) ; dry = true pour simuler sans rien envoyer.
 */
export async function inactivityAlerts(db: Db, send: (text: string) => Promise<string | null>, opts: { now?: Date; dry?: boolean } = {}) {
  const now = opts.now || new Date(); const today = parisDate(now);
  if (!isWorkdayFor(null, today) && !isWorkdayFor("closer", today)) return { skipped: "jour non ouvré", alerts: [] as string[] };
  const { data: ms } = await db.from("team_members").select("id,name,role,sections,is_test,view_as,start_date,active,expires_at,revoked_at").eq("active", true).is("revoked_at", null);
  const since = dayBounds(today).from; const out: string[] = [];
  for (const m of (ms || []) as (M & { expires_at: string | null })[]) {
    if (!crConcerned(m) || (m.expires_at && new Date(m.expires_at) < now) || !isWorkdayFor(m.role, today)) continue;
    const start = String(m.start_date || "").slice(0, 10);
    if (start && start > today) continue;
    const { data: last } = await db.from("team_activity").select("at").eq("member_id", m.id).neq("action", "login_failed").order("at", { ascending: false }).limit(1);
    const lastAt = last?.[0]?.at || null;
    if (lastAt && new Date(lastAt) >= since) continue; // actif ce matin
    const { count: live } = await db.from("team_sessions").select("id", { count: "exact", head: true }).eq("member_id", m.id).gte("last_seen_at", since.toISOString());
    if (live) continue; // espace ouvert ce matin (session commencée la veille)
    if (!start && (!lastAt || now.getTime() - new Date(lastAt).getTime() > 7 * 86400e3)) continue; // sans date de début : seulement s'il travaillait récemment
    const { data: done } = await db.from("team_alerts").select("id").eq("member_id", m.id).eq("day", today).eq("kind", "inactif_11h").limit(1);
    if (done?.length) continue;
    const text = `NeoDrive équipe : ${m.name.split(/\s+/)[0]} ne s'est pas connecté ce matin (dernière activité : ${lastSeenLabel(lastAt, now)}).`;
    out.push(text);
    if (opts.dry) continue;
    const { error } = await db.from("team_alerts").insert({ member_id: m.id, day: today, kind: "inactif_11h", text });
    if (error) continue; // déjà enregistrée par une exécution parallèle
    const channel = await send(text).catch(() => null);
    await db.from("team_alerts").update({ channel }).eq("member_id", m.id).eq("day", today).eq("kind", "inactif_11h");
  }
  return { alerts: out };
}

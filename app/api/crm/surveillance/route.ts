import { NextResponse } from "next/server";
import { applyStoredSecrets, isAuthorized } from "../../../../lib/integrations";
import { brevoReady, marketingEmailGate, OWNER_EMAIL, sendEmail, SITE, unsubscribeUrl } from "../../../../lib/brevo";
import { crmDatabase } from "../../../../lib/crm-agent";
import { computeAlerts, opsMembers, type OpsAlert, type OpsMember } from "../../../../lib/surveillance";
import { parisDate, parisDayStart } from "../../../../lib/team-day";
import type { SupabaseClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const DAY = 86400e3;
/** Pas de remontée au fondateur pendant la coupure du 30/12 au 3/01. */
// Aucun e-mail de rappel avant la fin de la coupure de fin d'année (les bandeaux à l'écran, eux, sont actifs tout de suite).
const MAILS_FROM = "2027-01-04";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const list = (alerts: OpsAlert[]) => `<ul>${alerts.map(a => `<li style="margin:6px 0">${a.level === "rouge" ? "🔴" : "🟠"} <b>${esc(a.title)}</b><br>${esc(a.detail)}</li>`).join("")}</ul>`;

/** Relance groupée d'un membre : points ouverts depuis plus de 2 h, 2 e-mails par jour au plus, à 4 h d'écart. */
async function remindMember(db: SupabaseClient, m: OpsMember, alerts: OpsAlert[], dry: boolean) {
  const due = alerts.filter(a => Date.now() - new Date(a.since).getTime() > 2 * 3600e3);
  if (!due.length || !m.email || (!dry && parisDate() < MAILS_FROM)) return null;
  // Envois du jour notés dans les réglages (pas dans l'activité du membre : un e-mail automatique n'est pas du travail).
  const key = `surveillance_mail_${m.id}`;
  const { data: row } = await db.from("marketing_settings").select("value").eq("key", key).maybeSingle();
  const sent = (((row?.value as Row | undefined)?.sent || []) as string[]).filter(t => Date.parse(t) >= parisDayStart().getTime());
  if (sent.length >= 2 || (sent.length && Date.now() - Date.parse(sent[sent.length - 1]) < 4 * 3600e3)) return null;
  const red = due.filter(a => a.level === "rouge").length;
  if (dry) return { member: m.name, points: due.length, red };
  const html = `<p>Bonjour ${esc(m.name)},</p><p>Voici les points à traiter aujourd'hui pour que rien ne se perde :</p>${list(due.slice(0, 20))}<p><a href="${SITE}/equipe">Ouvrir mon espace</a></p><p>Bon courage, chaque client rappelé compte.<br>L'équipe NeoDrive</p>`;
  await sendEmail(m.email, m.name, `${red ? "🔴" : "🟠"} ${due.length} point${due.length > 1 ? "s" : ""} à traiter dans votre espace`, html, undefined, { label: "alerte-equipe" });
  await db.from("marketing_settings").upsert({ key, value: { sent: [...sent, new Date().toISOString()] }, description: `Relances des points en retard envoyées à ${m.name}`, updated_at: new Date().toISOString() });
  return { member: m.name, points: due.length, red };
}

/** Remontée au fondateur : points rouges ouverts depuis plus de 24 h, un e-mail par jour au plus. */
async function escalate(db: SupabaseClient, alerts: OpsAlert[], members: OpsMember[], dry: boolean) {
  const today = parisDate();
  if (today < MAILS_FROM) return null;
  const due = alerts.filter(a => a.level === "rouge" && Date.now() - new Date(a.since).getTime() > DAY);
  if (!due.length) return null;
  const { data: last } = await db.from("marketing_settings").select("value").eq("key", "surveillance_fondateur").maybeSingle();
  if ((last?.value as Row | undefined)?.day === today) return null;
  if (dry) return { points: due.length };
  const who = (id: number | null) => id === null ? "vous" : members.find(m => m.id === id)?.name || "l'équipe";
  const html = `<p>Points rouges encore ouverts depuis plus de 24 h :</p>${list(due.slice(0, 25).map(a => ({ ...a, detail: `${a.detail} (à faire par ${who(a.member_id)})` })))}<p><a href="${SITE}/equipe-admin">Voir les opérations bloquées</a></p>`;
  await sendEmail(OWNER_EMAIL, "Mansour", `🔴 ${due.length} opération${due.length > 1 ? "s" : ""} bloquée${due.length > 1 ? "s" : ""}`, html, undefined, { label: "alerte-fondateur" });
  await db.from("marketing_settings").upsert({ key: "surveillance_fondateur", value: { day: today }, description: "Dernière remontée des opérations bloquées au fondateur", updated_at: new Date().toISOString() });
  return { points: due.length };
}

/** Clients sans budget : un e-mail à 3 mois puis un à 6 mois, avec désinscription en un clic. */
async function longFollowups(db: SupabaseClient, dry: boolean) {
  const { data } = await db.from("leads").select("id,nom,email,statut,qualif").eq("qualif->>non_solvable", "true").is("opted_out_at", null).not("email", "is", null).limit(500);
  const due = ((data || []) as Row[]).filter(l => {
    if (l.statut === "Client" || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(l.email || "").trim())) return false;
    const n = (l.qualif?.relances || []).length; const since = Date.parse(l.qualif?.non_solvable_at || "");
    return Number.isFinite(since) && n < 2 && Date.now() - since > (n + 1) * 90 * DAY;
  }).slice(0, 5);
  if (dry || !due.length) return { due: due.length, sent: 0 };
  const gate = marketingEmailGate("relance-long-terme"); let sent = 0;
  for (const l of due) {
    if (!(await gate.take())) break;
    const prenom = String(l.nom || "").trim().split(/\s+/)[0];
    const html = `<p>Bonjour${prenom ? ` ${esc(prenom)}` : ""},</p><p>Vous vous étiez renseigné sur nos voitures sans permis électriques. Si le moment est devenu plus favorable, voici l'essentiel : voiture neuve, garantie 2 ans, 5 990 € en stock ; livraison et préparation 350 € ; carte grise 150 €. Paiement à la livraison, sans acompte.</p><p><a href="${SITE}">Voir les modèles</a> · 06 89 78 17 10</p><p>L'équipe NeoDrive</p><p style="font-size:12px;color:#666"><a href="${unsubscribeUrl(Number(l.id))}">Ne plus recevoir ces messages</a></p>`;
    await sendEmail(String(l.email).trim(), prenom, "Votre projet de voiture sans permis", html, undefined, { label: "relance-long-terme" });
    await db.from("leads").update({ qualif: { ...l.qualif, relances: [...(l.qualif?.relances || []), new Date().toISOString()] }, updated_at: new Date().toISOString() }).eq("id", l.id);
    sent++;
  }
  return { due: due.length, sent };
}

/**
 * Second opérateur (réglage marketing_settings « crm_second_operateur », désactivé par défaut) :
 * 3 appels sans réponse, ou rappel en retard de 7 jours, après l'activation seulement. Jamais après un non ou un STOP.
 */
async function secondOperator(db: SupabaseClient, members: OpsMember[], dry: boolean) {
  const { data: st } = await db.from("marketing_settings").select("value").eq("key", "crm_second_operateur").maybeSingle();
  const v = (st?.value || {}) as { enabled?: boolean; since?: string };
  if (!v.enabled || !v.since) return { enabled: false, moved: 0 };
  const crm = members.filter(m => m.sections.includes("crm"));
  if (crm.length < 2) return { enabled: true, moved: 0, reason: "un seul opérateur actif" };
  const ids = crm.map(m => String(m.id));
  const { data: acts } = await db.from("team_activity").select("lead_id,at,detail").eq("action", "call_result").gte("at", v.since).order("at", { ascending: true }).limit(5000);
  const tries = new Map<number, { n: number; reached: boolean }>();
  for (const a of (acts || []) as Row[]) {
    const id = Number(a.lead_id); if (!id) continue;
    const t = tries.get(id) || { n: 0, reached: false };
    if (["Injoignable", "Messagerie"].includes(String(a.detail?.result))) t.n++; else t.reached = true;
    tries.set(id, t);
  }
  const noAnswer = [...tries].filter(([, t]) => t.n >= 3 && !t.reached).map(([id]) => id);
  const cols = "id,assigned_to,statut,historique,opted_out_at";
  const [a, b] = await Promise.all([
    noAnswer.length ? db.from("leads").select(cols).in("id", noAnswer.slice(0, 200)).in("assigned_to", ids).is("opted_out_at", null) : Promise.resolve({ data: [] as Row[] }),
    db.from("leads").select(cols).in("assigned_to", ids).is("opted_out_at", null).gte("next_followup_at", v.since).lt("next_followup_at", new Date(Date.now() - 7 * DAY).toISOString()).limit(100),
  ]);
  const pool = new Map<number, Row>(); for (const l of [...((a.data || []) as Row[]), ...((b.data || []) as Row[])]) pool.set(Number(l.id), l);
  const open = [...pool.values()].filter(l => !["Perdu", "Client"].includes(String(l.statut || "")));
  if (!open.length) return { enabled: true, moved: 0 };
  const { data: done } = await db.from("lead_transfers").select("lead_id").in("lead_id", open.map(l => Number(l.id))).like("note", "Second opérateur%");
  const already = new Set((done || []).map(d => Number(d.lead_id)));
  const todo = open.filter(l => !already.has(Number(l.id))).slice(0, 10);
  if (dry) return { enabled: true, moved: 0, would: todo.length };
  let moved = 0;
  for (const l of todo) {
    const from = Number(l.assigned_to);
    const counts = await Promise.all(crm.filter(m => m.id !== from).map(async m => ({ m, n: (await db.from("leads").select("id", { count: "exact", head: true }).eq("assigned_to", String(m.id)).or("statut.is.null,statut.not.in.(Perdu,Client)")).count || 0 })));
    const to = counts.sort((x, y) => x.n - y.n)[0]?.m; if (!to) continue;
    const note = "Second opérateur : sans réponse ou rappel en retard, à vous de le repêcher (lisez l'historique).";
    const { error } = await db.from("lead_transfers").insert({ lead_id: l.id, from_member: from, to_member: to.id, reason: "autre", note });
    if (error) continue;
    const stamp = new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
    await db.from("leads").update({ assigned_to: String(to.id), next_followup_at: new Date().toISOString(), historique: `${l.historique ? l.historique + "\n" : ""}[${stamp}] ➡️ Second opérateur (automatique) : sans réponse ou rappel en retard`, updated_at: new Date().toISOString() }).eq("id", l.id);
    moved++;
  }
  return { enabled: true, moved };
}

/** Remarques du système sur les tâches en retard, écrites dans l'historique : deux par jour au plus, à 3 h d'écart. */
async function lateRemarks(db: SupabaseClient) {
  const { data: tasks } = await db.from("team_suivis").select("id,member_id,due_at").in("status", ["en_cours", "attente"]).lt("due_at", new Date().toISOString()).limit(100);
  if (!tasks?.length) return 0;
  const { data: ev } = await db.from("team_suivi_events").select("suivi_id,member_id,author,created_at").in("suivi_id", tasks.map(t => t.id)).gte("created_at", parisDayStart().toISOString()).limit(1000);
  let n = 0;
  for (const t of tasks as Row[]) {
    const mine = ((ev || []) as Row[]).filter(e => e.suivi_id === t.id);
    if (mine.some(e => Number(e.member_id) === Number(t.member_id))) continue;
    const said = mine.filter(e => e.author === "⏰ Système").map(e => Date.parse(e.created_at));
    if (said.length >= 2 || (said.length && Date.now() - Math.max(...said) < 3 * 3600e3)) continue;
    const h = Math.round((Date.now() - Date.parse(t.due_at)) / 3600e3);
    const body = `${said.length ? "Toujours en retard" : "Échéance dépassée"}${h >= 1 ? ` de ${h} h` : ""}. Notez maintenant ce qui est fait, ce qui bloque et pour quelle heure ce sera terminé.`;
    const { error } = await db.from("team_suivi_events").insert({ suivi_id: t.id, member_id: null, author: "⏰ Système", kind: "commentaire", body });
    if (!error) n++;
  }
  return n;
}

/** Tâche planifiée toutes les 30 minutes, de 9 h à 19 h (Paris), jamais le dimanche. ?dry=1 : simulation, rien n'est envoyé ni modifié. */
export async function GET(req: Request) {
  await applyStoredSecrets();
  if (!isAuthorized(req)) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const sp = new URL(req.url).searchParams; const dry = sp.has("dry");
  const paris = (o: Intl.DateTimeFormatOptions) => new Date().toLocaleString("en-GB", { ...o, timeZone: "Europe/Paris" });
  const hour = Number(paris({ hour: "2-digit", hour12: false }));
  if (!dry && (hour < 9 || hour >= 19 || paris({ weekday: "short" }) === "Sun")) return NextResponse.json({ ok: true, skipped: "nuit ou dimanche" });
  try {
    const db = crmDatabase();
    const members = await opsMembers(db);
    const remarks = dry ? 0 : await lateRemarks(db).catch(e => { console.error("[SURVEILLANCE] remarques", e); return 0; });
    const alerts = await computeAlerts(db, members);
    const mail = dry || brevoReady();
    const reminders = [] as unknown[];
    if (mail) for (const m of members) { const r = await remindMember(db, m, alerts.filter(a => a.member_id === m.id), dry).catch(e => ({ member: m.name, error: String((e as Error).message) })); if (r) reminders.push(r); }
    const founder = mail ? await escalate(db, alerts, members, dry).catch(e => ({ error: String((e as Error).message) })) : null;
    const long = mail ? await longFollowups(db, dry).catch(e => ({ error: String((e as Error).message) })) : null;
    const second = await secondOperator(db, members, dry).catch(e => ({ error: String((e as Error).message) }));
    const result = { alerts: alerts.length, red: alerts.filter(a => a.level === "rouge").length, reminders, founder, long, second, remarks };
    console.log("[SURVEILLANCE]", JSON.stringify(result));
    return NextResponse.json({ ok: true, dry, ...result, ...(dry ? { detail: alerts } : {}) });
  } catch (e) {
    console.error("[SURVEILLANCE]", e);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

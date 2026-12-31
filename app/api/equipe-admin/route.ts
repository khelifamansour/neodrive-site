import { NextResponse } from "next/server";
import OpenAI from "openai";
import { applyStoredSecrets, isAuthorized } from "../../../lib/integrations";
import { computeAlerts, opsMembers, weeklyAnalysis } from "../../../lib/surveillance";
import { crmDatabase } from "../../../lib/crm-agent";
import { brevoReady, sendEmail, OWNER_EMAIL } from "../../../lib/brevo";
import { ACTION_FR, ROLES, endSessions, newCode, sha } from "../../../lib/team";
import { SECTIONS, isSection } from "../../../lib/access";
import { MODULES } from "../../../lib/academy";
import { crConcerned, inactivityAlerts, isTestMember, isWorkday, isWorkdayFor } from "../../../lib/team-report";
import { whatsappOwner } from "../../../lib/package-sender";
import { notifyOwner } from "../../../lib/import-notify";
import { FEEDBACK_CAT } from "../../../lib/team-feedback";
import { parisDate } from "../../../lib/team-day";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const clean = (v: unknown, n = 200) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const parisDayStart = (d = new Date()) => { const p = new Date(d.toLocaleString("en-US", { timeZone: "Europe/Paris" })); const off = d.getTime() - p.getTime(); p.setHours(0, 0, 0, 0); return new Date(p.getTime() + off); };
const pickSections = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).filter(isSection))];
type Det = { result?: string; note?: string; text?: string };
const hm = (s: number) => `${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, "0")}`;

/** Statistiques d'un membre depuis une date. */
async function stats(memberId: number, since: Date) {
  const db = crmDatabase();
  const [{ data: sess }, { data: acts }] = await Promise.all([
    db.from("team_sessions").select("started_at,last_seen_at,ended_at,active_seconds").eq("member_id", memberId).gte("last_seen_at", since.toISOString()),
    db.from("team_activity").select("action,at,lead_id,detail").eq("member_id", memberId).gte("at", since.toISOString()).order("at", { ascending: true }),
  ]);
  const count = (a: string) => (acts || []).filter(x => x.action === a).length;
  const first = (sess || []).map(s => s.started_at).sort()[0] || null; const last = (sess || []).map(s => s.ended_at || s.last_seen_at).sort().pop() || null;
  const results: Record<string, number> = {}; (acts || []).filter(a => a.action === "call_result").forEach(a => { const r = String((a.detail as Det)?.result || "?"); results[r] = (results[r] || 0) + 1; });
  const proResults: Record<string, number> = {}; (acts || []).filter(a => a.action === "pro_result").forEach(a => { const r = String((a.detail as Det)?.result || "?"); proResults[r] = (proResults[r] || 0) + 1; });
  // Commentaires : comptes-rendus d'appel avec un texte et notes libres sur les fiches.
  const notes = (acts || []).filter(a => (a.action === "call_result" || a.action === "note" || a.action === "pro_result") && String((a.detail as Det)?.note || "").trim());
  const work = (acts || []).filter(a => !["login", "logout", "login_failed"].includes(a.action));
  const other: Record<string, number> = {}; for (const a of work) if (!["view_lead", "call", "call_result", "note", "whatsapp", "copy_number", "report", "blocked", "academy_module_passed", "academy_quiz"].includes(a.action)) other[a.action] = (other[a.action] || 0) + 1;
  return { active: (sess || []).reduce((t, s) => t + (s.active_seconds || 0), 0), first, last, sessions: (sess || []).length, firstAct: work[0]?.at || null, lastAct: work[work.length - 1]?.at || null, views: count("view_lead"), calls: count("call"), copies: count("copy_number"), results: count("call_result"), byResult: results, proResults, notes: notes.length, noteSamples: notes.slice(-3).map(a => `${(a.detail as Det)?.result ? `${(a.detail as Det)?.result} : ` : ""}${String((a.detail as Det)?.note).slice(0, 140)}`), messages: count("whatsapp"), blocked: count("blocked"), other, acts: acts || [] };
}

/** Évaluation par l'IA de la qualité des échanges (comptes-rendus d'appel et messages WhatsApp). */
async function evaluate(name: string, acts: { action: string; detail: unknown }[]) {
  const items = acts.filter(a => a.action === "call_result" || a.action === "whatsapp").slice(-60).map(a => a.action === "whatsapp" ? `WhatsApp envoyé : ${(a.detail as Det)?.text || ""}` : `Appel – ${(a.detail as Det)?.result}${(a.detail as Det)?.note ? ` : ${(a.detail as Det).note}` : ""}`);
  if (!items.length || !process.env.OPENAI_API_KEY) return null;
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const r = await client.responses.create({ model: "gpt-4.1-mini", max_output_tokens: 500, text: { format: { type: "json_object" } },
    instructions: "Tu es responsable commercial chez NeoDrive (voitures sans permis électriques, vente à distance en France). Évalue le travail d'un conseiller à partir de ses comptes-rendus d'appel et de ses messages WhatsApp de la journée. Sois factuel et bref. Réponds en json : {\"score\": 0-100, \"resume\": \"2-3 phrases\", \"points_forts\": [\"...\"], \"a_ameliorer\": [\"...\"], \"alertes\": [\"propos inappropriés, promesses non autorisées (prix, délais, remises), données clients demandées hors cadre… ou vide\"]}",
    input: `Réponds en json. Conseiller : ${name}\n${items.join("\n")}` }).catch(() => null);
  try { return JSON.parse(r?.output_text || "null"); } catch { return null; }
}

export async function PUT(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, any>;
  if (!isAuthorized(req, String(b.passcode || ""))) return NextResponse.json({ ok: false, error: "Code incorrect" }, { status: 401 });
  const db = crmDatabase(); const id = Number(b.id) || 0;

  // « 🚨 Opérations bloquées » : points en retard, analyse de la semaine et réglage du second opérateur.
  if (b.action === "ops") {
    const members = await opsMembers(db);
    const [alerts, week, { data: st }] = await Promise.all([computeAlerts(db, members), weeklyAnalysis(db, members), db.from("marketing_settings").select("value").eq("key", "crm_second_operateur").maybeSingle()]);
    const who = (m: number | null) => m === null ? "à vous" : members.find(x => x.id === m)?.name || "équipe";
    return NextResponse.json({ ok: true, alerts: alerts.map(a => ({ key: a.key, level: a.level, title: a.title, detail: a.detail, who: who(a.member_id) })), week, second: Boolean((st?.value as { enabled?: boolean } | undefined)?.enabled) });
  }
  if (b.action === "second_operator") {
    const enabled = b.enabled === true; const at = new Date().toISOString();
    const { error } = await db.from("marketing_settings").upsert({ key: "crm_second_operateur", value: { enabled, since: at }, description: "Passage automatique d'une fiche sans réponse à un second opérateur (activé par le fondateur)", updated_at: at });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, enabled });
  }

  if (b.action === "list") {
    const { data: members } = await db.from("team_members").select("id,name,role,phone,email,active,expires_at,revoked_at,last_seen_at,can_see_numbers,ringover_number,max_views_per_hour,note,created_at,sections").order("created_at", { ascending: false });
    const since = parisDayStart();
    const out = await Promise.all((members || []).map(async m => {
      const { count } = await db.from("leads").select("id", { count: "exact", head: true }).eq("assigned_to", String(m.id));
      const { data: open } = await db.from("team_sessions").select("id").eq("member_id", m.id).is("ended_at", null).gte("last_seen_at", new Date(Date.now() - 3 * 60e3).toISOString());
      const s = await stats(m.id, since);
      return { ...m, assigned: count || 0, online: Boolean(open?.length), today: { ...s, acts: undefined } };
    }));
    const { count: free } = await db.from("leads").select("id", { count: "exact", head: true }).is("assigned_to", null);
    // Messages non lus (membre → fondateur) par membre, et date du dernier message.
    const { data: tm } = await db.from("team_messages").select("member_id,direction,read_at,created_at").order("created_at", { ascending: false }).limit(2000);
    const unread: Record<number, number> = {}; const lastMsg: Record<number, string> = {};
    for (const x of tm || []) { if (!lastMsg[x.member_id]) lastMsg[x.member_id] = x.created_at; if (x.direction === "membre" && !x.read_at) unread[x.member_id] = (unread[x.member_id] || 0) + 1; }
    for (const m of out as Record<string, any>[]) { m.unread = unread[m.id] || 0; m.last_message_at = lastMsg[m.id] || null; }
    const { count: fbUnread } = await db.from("team_feedback").select("id", { count: "exact", head: true }).is("read_at", null);
    return NextResponse.json({ ok: true, members: out, roles: ROLES, sections: SECTIONS, freeLeads: free || 0, feedbackUnread: fbUnread || 0 });
  }

  if (b.action === "create") {
    const name = clean(b.name, 80); if (name.length < 2) return NextResponse.json({ ok: false, error: "Nom manquant" }, { status: 400 });
    const days = Math.min(Math.max(Number(b.days) || 7, 1), 365); const code = newCode();
    const { data, error } = await db.from("team_members").insert({ name, role: ROLES[b.role] ? b.role : "closer", phone: clean(b.phone, 30) || null, email: clean(b.email, 160) || null, code_hash: sha(code), expires_at: new Date(Date.now() + days * 86400e3).toISOString(), can_see_numbers: Boolean(b.can_see_numbers), ringover_number: clean(b.ringover_number, 30) || null, max_views_per_hour: Math.min(Math.max(Number(b.max_views) || 60, 5), 500), note: clean(b.note, 500) || null, sections: pickSections(b.sections) }).select("id").single();
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, id: data.id, code });
  }

  // 💬 Retours et suggestions de l'équipe (plateforme / CRM, entreprise, avis sur l'entreprise) : ouvrir = lu.
  if (b.action === "feedback") {
    const { data, error } = await db.from("team_feedback").select("id,member_id,category,body,rating,created_at,read_at").order("created_at", { ascending: false }).limit(200);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    const { data: ms } = await db.from("team_members").select("id,name");
    const names = new Map((ms || []).map(m => [m.id, m.name]));
    if (b.mark_read !== false) await db.from("team_feedback").update({ read_at: new Date().toISOString() }).is("read_at", null);
    return NextResponse.json({ ok: true, labels: FEEDBACK_CAT, items: (data || []).map(x => ({ ...x, name: names.get(x.member_id) || `#${x.member_id}` })) });
  }

  // 📊 Rapports : 14 derniers jours par membre (comptes rendus de prestation + compteurs clés). Hors livreurs et comptes de test.
  if (b.action === "reports") {
    const days = Math.min(Math.max(Number(b.days) || 14, 1), 31);
    const { data: ms } = await db.from("team_members").select("id,name,role,sections,is_test,view_as,start_date,active").eq("active", true).order("id");
    const list = (ms || []).filter(m => !isTestMember(m) && m.role !== "livreur");
    const since = new Date(Date.now() - days * 86400e3); const dates: string[] = [];
    for (let i = 0; i < days; i++) dates.push(parisDate(new Date(Date.now() - i * 86400e3)));
    const ids = list.map(m => m.id);
    const [{ data: acts }, { data: reps }, { data: sess }, { data: fbs }] = await Promise.all([
      db.from("team_activity").select("member_id,action,at,detail").in("member_id", ids.length ? ids : [0]).gte("at", since.toISOString()).limit(20000),
      db.from("team_reports").select("member_id,day,kind,created_at,done,objectives,improve,question,suggestion,body,ai_feedback,ai_module,ai_score,ai_summary").in("member_id", ids.length ? ids : [0]).gte("created_at", new Date(since.getTime() - 86400e3).toISOString()).order("created_at", { ascending: true }),
      db.from("team_sessions").select("member_id,started_at,active_seconds").in("member_id", ids.length ? ids : [0]).gte("started_at", since.toISOString()),
      db.from("team_feedback").select("member_id,created_at").in("member_id", ids.length ? ids : [0]).gte("created_at", since.toISOString()),
    ]);
    const pd = (t: string) => parisDate(new Date(t));
    const rows = list.map(m => ({ id: m.id, name: m.name, role: m.role, concerned: crConcerned(m), days: dates.map(d => {
      const a = (acts || []).filter(x => x.member_id === m.id && pd(x.at) === d);
      const n = (k: string) => a.filter(x => x.action === k).length;
      const res: Record<string, number> = {}; a.filter(x => x.action === "call_result" || x.action === "pro_result").forEach(x => { const r = String((x.detail as Det)?.result || "?"); res[r] = (res[r] || 0) + 1; });
      const rep = (reps || []).filter(r => r.member_id === m.id && (r.day || pd(r.created_at)) === d).pop() || null;
      const ss = (sess || []).filter(x => x.member_id === m.id && pd(x.started_at) === d);
      return { day: d, workday: isWorkdayFor(m.role, d), active: ss.reduce((t, x) => t + (x.active_seconds || 0), 0), sessions: ss.length, views: n("view_lead"), results: n("call_result") + n("pro_result"), byResult: res, notes: a.filter(x => ["call_result", "note", "pro_result"].includes(x.action) && String((x.detail as Det)?.note || "").trim()).length, whatsapp: n("whatsapp"), copies: n("copy_number"), academy: n("academy_module_passed"), transfers: n("lead_transfer") + n("pro_transfer"), feedback: (fbs || []).filter(x => x.member_id === m.id && pd(x.created_at) === d).length, work: a.filter(x => !["login", "logout", "login_failed"].includes(x.action)).length, report: rep };
    }) }));
    return NextResponse.json({ ok: true, members: rows });
  }

  if (!id) return NextResponse.json({ ok: false, error: "Membre manquant" }, { status: 400 });

  if (b.action === "revoke") { await db.from("team_members").update({ active: false, revoked_at: new Date().toISOString() }).eq("id", id); await endSessions(id); return NextResponse.json({ ok: true }); }
  if (b.action === "reactivate") { const days = Math.min(Math.max(Number(b.days) || 7, 1), 365); await db.from("team_members").update({ active: true, revoked_at: null, expires_at: new Date(Date.now() + days * 86400e3).toISOString() }).eq("id", id); return NextResponse.json({ ok: true }); }
  if (b.action === "new_code") { const code = newCode(); await db.from("team_members").update({ code_hash: sha(code) }).eq("id", id); await endSessions(id); return NextResponse.json({ ok: true, code }); }
  if (b.action === "settings") {
    const patch: Record<string, unknown> = {};
    if ("can_see_numbers" in b) patch.can_see_numbers = Boolean(b.can_see_numbers);
    if ("ringover_number" in b) patch.ringover_number = clean(b.ringover_number, 30) || null;
    if ("max_views" in b) patch.max_views_per_hour = Math.min(Math.max(Number(b.max_views) || 60, 5), 500);
    await db.from("team_members").update(patch).eq("id", id); return NextResponse.json({ ok: true });
  }
  // Sections visibles par le membre (page /organisation et outils autorisés). Effet immédiat, sans reconnexion.
  if (b.action === "sections") { const sections = pickSections(b.sections); const { error } = await db.from("team_members").update({ sections }).eq("id", id); if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 }); return NextResponse.json({ ok: true, sections }); }
  if (b.action === "assign") {
    const n = Math.min(Math.max(Number(b.n) || 20, 1), 200);
    // source (ex. « leboncoin ») et ordre (« anciens » : les plus anciens d'abord) facultatifs.
    let q = db.from("leads").select("id").is("assigned_to", null).is("opted_out_at", null).order("created_at", { ascending: b.order === "anciens" }).limit(n);
    if (b.statut) q = q.eq("statut", String(b.statut));
    if (b.source) q = q.eq("source", clean(b.source, 40));
    const { data } = await q; const ids = (data || []).map(x => x.id);
    if (ids.length) await db.from("leads").update({ assigned_to: String(id) }).in("id", ids);
    return NextResponse.json({ ok: true, assigned: ids.length });
  }
  if (b.action === "unassign") { await db.from("leads").update({ assigned_to: null }).eq("assigned_to", String(id)); return NextResponse.json({ ok: true }); }

  if (b.action === "detail") {
    const days = Math.min(Math.max(Number(b.days) || 7, 1), 60);
    const { data: sess } = await db.from("team_sessions").select("started_at,last_seen_at,ended_at,active_seconds,ip,ua").eq("member_id", id).gte("started_at", new Date(Date.now() - days * 86400e3).toISOString()).order("started_at", { ascending: false });
    const { data: acts } = await db.from("team_activity").select("at,action,lead_id,detail").eq("member_id", id).order("at", { ascending: false }).limit(300);
    const { data: reports } = await db.from("team_reports").select("created_at,day,kind,body,ai_summary,ai_score,ai_feedback").eq("member_id", id).order("created_at", { ascending: false }).limit(30);
    return NextResponse.json({ ok: true, sessions: sess || [], activity: (acts || []).map(a => ({ ...a, label: ACTION_FR[a.action] || a.action })), reports: reports || [] });
  }

  // Fil de messages avec un membre (messages, rapports, remarques sur le contrat) : ouvert = lu.
  if (b.action === "thread") {
    const { data, error } = await db.from("team_messages").select("id,direction,kind,body,created_at,read_at").eq("member_id", id).or("source.is.null,source.eq.fondateur").order("created_at", { ascending: true }).limit(300);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    await db.from("team_messages").update({ read_at: new Date().toISOString() }).eq("member_id", id).eq("direction", "membre").is("read_at", null);
    return NextResponse.json({ ok: true, messages: data || [] });
  }
  if (b.action === "reply") {
    const body = clean(b.body, 4000); if (body.length < 1) return NextResponse.json({ ok: false, error: "Message vide" }, { status: 400 });
    const { error } = await db.from("team_messages").insert({ member_id: id, direction: "fondateur", kind: "message", body });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (b.action === "evaluate") {
    await applyStoredSecrets(); const { data: m } = await db.from("team_members").select("name").eq("id", id).single();
    const s = await stats(id, parisDayStart()); const ev = await evaluate(m?.name || "", s.acts);
    return NextResponse.json({ ok: true, evaluation: ev, stats: { ...s, acts: undefined } });
  }

  return NextResponse.json({ ok: false, error: "Action inconnue" }, { status: 400 });
}

/** Rapport journalier envoyé au fondateur (cron, 19 h 40 à Paris) : UN seul e-mail par jour, un bloc par membre (hors livreurs et comptes de test). */
export async function GET(req: Request) {
  if (!isAuthorized(req)) return NextResponse.json({ ok: false }, { status: 401 });
  await applyStoredSecrets(); const db = crmDatabase();
  // Alerte inactivité à 11 h (Paris), au fondateur uniquement : cron « ?inactivity=1 » à 9 h et 10 h UTC (11 h de Paris été comme hiver).
  const url = new URL(req.url);
  if (url.searchParams.get("inactivity")) {
    const hour = Number(new Date().toLocaleString("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hour12: false }));
    const dry = url.searchParams.get("dry") === "1";
    if (hour !== 11 && !dry) return NextResponse.json({ ok: true, skipped: `il est ${hour} h à Paris` });
    const r = await inactivityAlerts(db, async text => (await whatsappOwner(text, "Équipe : inactivité").catch(() => false)) ? "whatsapp" : (await notifyOwner(text)).sms ? "sms" : null, { dry });
    return NextResponse.json({ ok: true, ...r });
  }
  const since = parisDayStart(); const today = parisDate();
  const { data: all } = await db.from("team_members").select("id,name,role,active,expires_at,sections,is_test,view_as,start_date").eq("active", true).order("id");
  const members = (all || []).filter(m => !isTestMember(m) && m.role !== "livreur");
  const title = new Map(MODULES.map(x => [x.key, x.title]));
  const fmt = (d: string | null) => d ? new Date(d).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }) : "—";
  const br = (t: unknown) => esc(t).replace(/\n/g, "<br>");
  const blocks: string[] = []; const missing: string[] = []; const suggestions: string[] = [];
  for (const m of members) {
    const s = await stats(m.id, since);
    // Comptes rendus : celui du soir sur aujourd'hui et/ou celui envoyé ce matin sur le jour ouvré précédent.
    const { data: reps } = await db.from("team_reports").select("id,day,kind,body,done,objectives,improve,question,suggestion,ai_feedback,ai_module,created_at").eq("member_id", m.id).or(`day.eq.${today},created_at.gte.${since.toISOString()}`).order("created_at", { ascending: true });
    const { data: ac } = await db.from("academy_progress").select("module_key,read_at,passed_at,best_score,updated_at").eq("member_id", m.id).gte("updated_at", since.toISOString());
    const acad = (ac || []).map(a => `${title.get(a.module_key) || a.module_key}${a.passed_at && new Date(a.passed_at) >= since ? ` ✅ validé (${a.best_score} %)` : a.read_at && new Date(a.read_at) >= since ? " (lu)" : " (en cours)"}`);
    const repHtml = (reps || []).length ? (reps || []).map(r => r.done ? `<div style="background:#fffaf6;border:1px solid #f8c8b0;border-radius:8px;padding:8px;margin:6px 0"><b>📝 Compte rendu ${r.kind === "soir" ? "du soir (aujourd'hui)" : `du matin (sur le ${esc(r.day)})`}</b><br><b>Fait :</b> ${br(r.done)}<br><b>Objectifs :</b> ${br(r.objectives)}<br><b>À améliorer :</b> ${br(r.improve)}${r.question ? `<br><b style="color:#b45309">❓ Question pour vous :</b> ${br(r.question)}` : ""}${r.ai_feedback ? `<br><i style="color:#555">💡 Coaching envoyé : ${esc(r.ai_feedback)}${r.ai_module ? ` · 🎓 ${esc(r.ai_module)}` : ""}</i>` : ""}</div>` : `<p><b>Rapport :</b><br>${br(r.body)}</p>`).join("") : "";
    for (const r of reps || []) if (r.suggestion) suggestions.push(`<li><b>${esc(m.name)}</b> : ${br(r.suggestion)}</li>`);
    const hasToday = (reps || []).some(r => r.day === today);
    if (!hasToday && crConcerned(m)) missing.push(m.name);
    const crLine = repHtml || "<p>❌ Pas de compte rendu</p>";
    if (!s.active && !s.acts.length) { blocks.push(`<h3>${esc(m.name)} <span style="font-weight:400;color:#666">· ${esc(ROLES[m.role] || m.role)}</span></h3><p>❌ Pas connecté aujourd'hui.</p>${crLine}`); continue; }
    const ev = await evaluate(m.name, s.acts);
    if (ev && (reps || []).length) await db.from("team_reports").update({ ai_summary: ev.resume, ai_score: ev.score }).in("id", (reps || []).map(r => r.id));
    const kv = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${esc(k)} ${v}`).join(", ");
    blocks.push(`<h3>${esc(m.name)} <span style="font-weight:400;color:#666">· ${esc(ROLES[m.role] || m.role)}</span></h3><ul>
<li>Première / dernière action : <b>${fmt(s.firstAct)} → ${fmt(s.lastAct)}</b> · ${s.sessions} session${s.sessions > 1 ? "s" : ""} (${fmt(s.first)} → ${fmt(s.last)}), temps actif ${hm(s.active)}</li>
<li>${s.views} fiches ouvertes · <b>${s.copies} numéros copiés</b> (appels QuickTalk) · ${s.results} résultats d'appel · ${s.messages} WhatsApp envoyés</li>
<li>Résultats : ${kv(s.byResult) || "—"}${Object.keys(s.proResults).length ? ` · Revendeurs : ${kv(s.proResults)}` : ""}</li>
<li>${s.notes} commentaire${s.notes > 1 ? "s" : ""}${s.noteSamples.length ? ` – ex. : ${s.noteSamples.map(x => `« ${esc(x)} »`).join(" ; ")}` : ""}</li>
${Object.keys(s.other).length ? `<li>Autres : ${Object.entries(s.other).map(([k, v]) => `${esc(ACTION_FR[k] || k)} ${v}`).join(", ")}</li>` : ""}
<li>🎓 Academy aujourd'hui : ${acad.length ? acad.map(esc).join(" · ") : "—"}</li>
${s.blocked ? `<li>⚠️ Bloqué ${s.blocked} fois (trop de fiches ouvertes)</li>` : ""}</ul>${ev ? `<p><b>Qualité (IA) : ${ev.score}/100</b> – ${esc(ev.resume)}</p>${ev.points_forts?.length ? `<p>👍 ${ev.points_forts.map(esc).join(" · ")}</p>` : ""}${ev.a_ameliorer?.length ? `<p>🛠 ${ev.a_ameliorer.map(esc).join(" · ")}</p>` : ""}${ev.alertes?.length ? `<p style="color:#b91c1c">⚠️ ${ev.alertes.map(esc).join(" · ")}</p>` : ""}` : ""}${crLine}`);
  }
  // Retours envoyés aujourd'hui (boîte permanente) et avis sur l'entreprise (résumé le jour de l'envoi). Hors comptes de test.
  const { data: fb } = await db.from("team_feedback").select("member_id,category,body,rating").gte("created_at", since.toISOString()).order("created_at", { ascending: true });
  const memberName = new Map(members.map(m => [m.id, m.name]));
  for (const f of fb || []) { const n = memberName.get(f.member_id); if (!n) continue; suggestions.push(f.category === "avis_entreprise" ? `<li><b>${esc(n)}</b> · 🗣 avis sur l'entreprise${f.rating ? ` (${f.rating}/5)` : ""} :<br>${br(f.body)}</li>` : `<li><b>${esc(n)}</b> · ${esc(FEEDBACK_CAT[f.category] || f.category)} : ${br(f.body)}</li>`); }
  const sugg = suggestions.length ? `<div style="background:#f3f8ff;border:1px solid #bcd3f5;border-radius:8px;padding:8px 12px;margin-bottom:12px"><b>💡 Suggestions de l'équipe</b><ul style="margin:6px 0">${suggestions.join("")}</ul></div>` : "";
  const head = sugg + (isWorkday(today) && missing.length ? `<p>Compte rendu du soir pas encore envoyé : ${missing.map(esc).join(", ")} (il leur sera demandé demain à l'ouverture de l'espace).</p>` : "");
  if (blocks.length && brevoReady()) await sendEmail(OWNER_EMAIL, "Mansour", `Équipe NeoDrive – rapport du ${new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}`, `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5">${head}${blocks.join("<hr>")}<p><a href="https://www.easydrive-auto.fr/equipe-admin">Ouvrir l'espace équipe (📊 Rapports sur 14 jours)</a></p></div>`);
  return NextResponse.json({ ok: true, members: blocks.length });
}

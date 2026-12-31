import { NextResponse } from "next/server";
import { applyStoredSecrets } from "../../../lib/integrations";
import { crmDatabase, generateCommercialReply, normalizePhone } from "../../../lib/crm-agent";
import { CONFIRM_QUESTIONS } from "../../../lib/team-pay";
import { brevoReady, sendEmail, OWNER_EMAIL } from "../../../lib/brevo";
import { leadAlerts, leadThread, markSeen } from "../../../lib/team-conversations";
import { missionDay, parisDayStart, plageFor, workdaysFor, pickObjective, trainingForDay, type Objective } from "../../../lib/team-day";
import { CR_MIN, coaching, crBody, crStatus, isTestMember, isWorkdayFor, prevWorkday } from "../../../lib/team-report";
import { parisDate } from "../../../lib/team-day";
import { feedbackAction } from "../../../lib/team-feedback";
import { TRANSFER_REASONS, isTransferReason, roleDay } from "../../../lib/team-roles";
import { suiviAllowed } from "../../../lib/reservation-suivi";
import { computeAlerts } from "../../../lib/surveillance";
import { isNonSolvable, isQualifValue, type Qualif } from "../../../lib/lead-qualif";
import { CALL_RESULTS, TEAM_COOKIE, endSessions, firstName, logActivity, maskEmail, maskPhone, newToken, sha, teamSession } from "../../../lib/team";
import { colleagueScrubber, roleLabel } from "../../../lib/team-anon";
import { mailboxForRole } from "../../../lib/team-mailbox";
import { INBOUND_DOMAIN } from "../../../lib/compta-server";
import { contactSend, contactState } from "../../../lib/crm-contact";
import { waChatResume, waChatSend, waChatState } from "../../../lib/crm-wa-chat";
import { buildQueue, crmDashboard, crmFilterList, messageTypeState, sendMessageType } from "../../../lib/equipe-crm";
import { NE_PAS_APPELER, reservedIndex, scrubResponse, type Reserved } from "../../../lib/team-reserved";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const clean = (v: unknown, n = 2000) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);
const deny = (error = "Session expirée : reconnectez-vous.") => { const r = NextResponse.json({ ok: false, error, logout: true }, { status: 401 }); r.cookies.set(TEAM_COOKIE, "", { path: "/", maxAge: 0 }); return r; };
const OPEN_RES = ["Nouvelle", "Confirmée", "Planifiée"];
const STATUT: Record<string, string> = { "Intéressé": "Chaud", "Devis envoyé": "Chaud", "Réservation": "Client", "Pas intéressé": "Perdu", "Déjà acheté ailleurs": "Perdu", "Mauvais numéro": "Perdu" };

/** Message d'origine écrit par le client (Leboncoin, import de fichier) : rangé dans leads.commentaire par l'import / la réception des demandes. */
const clientMsg = (l: Record<string, any>) => { const c = String(l.commentaire || "").trim(); if (!c) return ""; const imported = /leboncoin|import/i.test(String(l.source || "")) || (Array.isArray(l.history) && l.history.some((h: { type?: string }) => h?.type === "import")); return imported ? c : ""; };
/** Liste publique minimale de la fiche (pas de numéro ni d'e-mail en clair). */
const card = (l: Record<string, any>) => ({ msg: clientMsg(l).replace(/\s+/g, " ").slice(0, 240), id: l.id, nom: String(l.nom || "").trim() ? firstName(l.nom) : l.source === "appel_fondateur" ? "Client transmis par Mansour" : "Client", ville: l.ville || "", departement: l.departement || "", modele: l.modele_interesse || "", statut: l.statut, phase: l.phase || "", rappel: l.next_followup_at, dernier: l.last_contact_at, tel: maskPhone(l.telephone), email: maskEmail(l.email), source: l.source || "", annonce: String(l.annonce || "").slice(0, 160), arrive: l.created_at || null, temp: l.temperature || null, temp_reason: l.temperature_reason || "", optout: Boolean(l.opted_out_at) });

/** Après un appel sans issue définitive, un prochain rappel est toujours daté : lendemain sans réponse, sinon à 2 jours, à 10 h (jamais le dimanche). */
function defaultNext(result: string, now: Date) {
  if (["Pas intéressé", "Déjà acheté ailleurs", "Mauvais numéro", "Réservation"].includes(result)) return null;
  const d = new Date(parisDayStart(now).getTime() + (["Injoignable", "Messagerie"].includes(result) ? 1 : 2) * 86400e3 + 12 * 3600e3);
  if (d.getUTCDay() === 0) d.setTime(d.getTime() + 86400e3);
  return new Date(parisDayStart(d).getTime() + 10 * 3600e3).toISOString();
}

type Db = ReturnType<typeof crmDatabase>;
type TM = { id: number; name: string; role: string; sections: string[] | null; active: boolean; revoked_at: string | null; expires_at: string | null; start_date: string | null; is_test: boolean | null; view_as: number | null };
/** Membres à qui l'on peut passer une fiche client : actifs, section « crm », ni livreur ni compte de test, mission commencée. Ceux qui arrivent plus tard sont dans « later ». */
async function transferTargets(db: Db, ownerId: number, today = parisDate()) {
  const { data } = await db.from("team_members").select("id,name,role,sections,active,revoked_at,expires_at,start_date,is_test,view_as");
  const ok = ((data || []) as TM[]).filter(m => m.active && !m.revoked_at && (!m.expires_at || new Date(m.expires_at).getTime() > Date.now()) && (m.sections || []).includes("crm") && m.role !== "livreur" && !isTestMember(m) && Number(m.id) !== ownerId);
  const short = (m: TM) => ({ id: Number(m.id), name: roleLabel(m.role), role: m.role });
  return { targets: ok.filter(m => !m.start_date || String(m.start_date).slice(0, 10) <= today).map(short), later: ok.filter(m => m.role === "support" && m.start_date && String(m.start_date).slice(0, 10) > today).map(m => ({ ...short(m), from: String(m.start_date).slice(0, 10) })) };
}
const TRANSFER_DAYS = 14;
/** Liste « Mes clients » : valeurs acceptées pour les filtres et le tri (tout le reste est ignoré). */
const LIST_STATUTS = ["Nouveau", "Contacté", "Chaud", "Réfléchit", "Perdu", "Client"];
const LIST_PHASES = ["À contacter", "Attente réponse", "Rappel demandé", "Réfléchit", ...CALL_RESULTS];
const LIST_SOURCES: Record<string, string> = { leboncoin: "source.ilike.%leboncoin%", whatsapp: "source.eq.whatsapp", pub: "source.eq.pub_meta,source.ilike.%tiktok%,source.ilike.%facebook%,source.ilike.%instagram%", appel: "source.ilike.%appel%,source.eq.telephone,source.eq.sms", revendeur: "source.eq.revendeur" };
const LIST_SORTS = new Set(["recents", "anciens", "rappel", "contact", "contact_old", "nom", "chaleur", "melange"]);

/** Formulaire avec fichier (remarque sur le CRM + pièce jointe) : champs texte + fichier { name, type, size, b64 } (4 Mo au plus). */
async function formBody(req: Request) {
  const fd = await req.formData().catch(() => null); const out: Record<string, unknown> = {};
  if (!fd) return out;
  for (const [k, v] of fd.entries()) {
    if (typeof v === "string") out[k] = v;
    else if (v.size > 0 && v.size <= 4 * 1024 * 1024) out[k] = { name: v.name, type: v.type, size: v.size, b64: Buffer.from(await v.arrayBuffer()).toString("base64") };
    else if (v.size > 0) out[k] = { name: v.name, type: v.type, size: v.size, b64: "", tooBig: true };
  }
  return out;
}

/** Fiche d'une personne qui a réservé : aucun numéro ni e-mail ne part vers l'équipe. */
const guard = <T extends Record<string, unknown>>(reserved: Reserved, l: Record<string, any>, out: T) => reserved.has(l) ? { ...out, tel: "", email: "", reserve: true } : out;

export async function POST(req: Request) {
  const db = crmDatabase();
  return scrubResponse(await handle(req, db), db);
}

async function handle(req: Request, db: ReturnType<typeof crmDatabase>): Promise<Response> {
  const b = (String(req.headers.get("content-type") || "").includes("multipart/form-data") ? await formBody(req) : await req.json().catch(() => ({}))) as Record<string, any>;
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim().slice(0, 60); const ua = (req.headers.get("user-agent") || "").slice(0, 200);

  if (b.action === "login") {
    const code = String(b.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length < 8) return NextResponse.json({ ok: false, error: "Code incorrect." }, { status: 401 });
    const withDash = `${code.slice(0, 5)}-${code.slice(5)}`;
    const { data: m } = await db.from("team_members").select("*").eq("code_hash", sha(withDash)).maybeSingle();
    if (!m) return NextResponse.json({ ok: false, error: "Code incorrect." }, { status: 401 });
    if (!m.active || m.revoked_at) { await logActivity(m.id, "login_failed", null, { reason: "coupé", ip }); return NextResponse.json({ ok: false, error: "Cet accès a été désactivé." }, { status: 403 }); }
    if (m.expires_at && new Date(m.expires_at).getTime() < Date.now()) { await logActivity(m.id, "login_failed", null, { reason: "expiré", ip }); return NextResponse.json({ ok: false, error: "Cet accès a expiré." }, { status: 403 }); }
    await endSessions(m.id); // une seule session à la fois
    const token = newToken();
    await db.from("team_sessions").insert({ member_id: m.id, token_hash: sha(token), ip, ua });
    await db.from("team_members").update({ last_seen_at: new Date().toISOString() }).eq("id", m.id);
    await logActivity(m.id, "login", null, { ip, ua: ua.slice(0, 80) });
    const r = NextResponse.json({ ok: true });
    r.cookies.set(TEAM_COOKIE, token, { path: "/", httpOnly: true, secure: true, sameSite: "strict", maxAge: 14 * 3600 });
    return r;
  }

  const ctx = await teamSession(req); if (!ctx) return deny();
  const { member, session } = ctx; const now = new Date();

  if (b.action === "logout") { await db.from("team_sessions").update({ ended_at: now.toISOString() }).eq("id", session.id); await logActivity(member.id, "logout"); return deny("Déconnecté."); }

  // Battement de cœur : compte le temps actif (onglet visible) par tranches de 90 s maximum.
  if (b.action === "ping") {
    const gap = Math.min(90, Math.max(0, Math.round((now.getTime() - new Date(session.last_seen_at).getTime()) / 1000)));
    await db.from("team_sessions").update({ last_seen_at: now.toISOString(), active_seconds: session.active_seconds + (b.visible ? gap : 0) }).eq("id", session.id);
    await db.from("team_members").update({ last_seen_at: now.toISOString() }).eq("id", member.id);
    return NextResponse.json({ ok: true });
  }

  // Compte de test du fondateur : voit les fiches d'un membre (view_as).
  const owner = String((member as { view_as?: number | null }).view_as || member.id);
  // Chaque membre travaille séparément : dans tout texte renvoyé, un collègue apparaît par sa fonction, jamais par son nom.
  const { data: allTeam } = await db.from("team_members").select("id,name,role");
  const sc = colleagueScrubber(((allTeam || []) as { id: number; name: string; role: string }[]).filter(m => Number(m.id) !== Number(owner)), member.id);
  const mine = () => db.from("leads").select("*").eq("assigned_to", owner);
  // Conversations Hana / client (lecture seule) et alertes : réservées aux membres qui ont la section « crm ».
  const hasCrm = ((member as { sections?: string[] }).sections || []).includes("crm");
  const reserved = await reservedIndex(db);

  if (b.action === "alerts" || b.action === "seen_all") {
    if (!hasCrm) return NextResponse.json({ ok: true, alerts: [] });
    const { data: ls } = await db.from("leads").select("id,nom,ville,statut,telephone").eq("assigned_to", owner).limit(3000);
    const leads = (ls || []) as Record<string, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
    const alerts = await leadAlerts(db, member.id, leads);
    if (b.action === "seen_all") { await markSeen(db, member.id, alerts.map(a => a.id)); return NextResponse.json({ ok: true, alerts: [] }); }
    const byId = new Map(leads.map(l => [Number(l.id), l]));
    return NextResponse.json({ ok: true, alerts: alerts.slice(0, 50).map(a => { const l = byId.get(a.id) || {}; return { ...a, nom: firstName(l.nom), ville: l.ville || "", statut: l.statut || "" }; }), total: alerts.length });
  }

  if (b.action === "me") {
    const today = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Paris" })); today.setHours(0, 0, 0, 0);
    const { count } = await db.from("leads").select("id", { count: "exact", head: true }).eq("assigned_to", owner);
    const { data: acts } = await db.from("team_activity").select("action").eq("member_id", member.id).gte("at", new Date(Date.now() - 16 * 3600e3).toISOString());
    const secs = ((member as { sections?: string[] }).sections || []);
    const { data: tl } = await db.from("team_tools").select("id,label,url,login,password,sections").eq("active", true).order("position");
    const tools = (tl || []).filter(t => (t.sections || []).some((x: string) => secs.includes(x))).map(t => ({ id: t.id, label: t.label, url: t.url, login: t.login, password: t.password }));
    // Compte rendu de prestation : bloquant si celui du jour ouvré précédent manque (jamais pour le compte de test ni les livreurs).
    const cr = await crStatus(db, member as Parameters<typeof crStatus>[1], now).catch(() => null);
    const tt = hasCrm ? await transferTargets(db, Number(owner)) : { targets: [], later: [] };
    const { count: received } = hasCrm ? await db.from("lead_transfers").select("id", { count: "exact", head: true }).eq("to_member", Number(owner)).is("seen_at", null).gte("created_at", new Date(Date.now() - TRANSFER_DAYS * 86400e3).toISOString()) : { count: 0 };
    return NextResponse.json({ ok: true, tools, cr, transfer: { ...tt, received: received || 0 }, member: { name: member.name, role: member.role, expires_at: member.expires_at }, crm: hasCrm, total: count || 0, results: CALL_RESULTS, has_pay: !!(member as { pay_terms?: unknown }).pay_terms, academy: ((member as { sections?: string[] }).sections || []).includes("academy"), logistique: secs.includes("logistique") || Boolean((member as { view_as?: number | null }).view_as), suivi: suiviAllowed({ role: member.role, sections: secs, view_as: (member as { view_as?: number | null }).view_as }), today: { calls: (acts || []).filter(a => a.action === "call_result").length, messages: (acts || []).filter(a => a.action === "whatsapp").length } });
  }

  // « 🚨 À traiter » : les points en retard du membre connecté (lib/surveillance.ts).
  if (b.action === "alertes_ops") {
    const all = await computeAlerts(db);
    return NextResponse.json({ ok: true, alerts: all.filter(a => a.member_id === Number(owner)).map(a => ({ key: a.key, level: a.level, title: a.title, detail: sc(a.detail), reservation_id: a.reservation_id || null })) });
  }

  // « Ma journée » : jour de mission, formation, objectifs indicatifs, contrat et messages. Compte de test : ceux du membre view_as.
  if (b.action === "journee") {
    const oid = Number(owner);
    const since = parisDayStart();
    const { data: om } = oid === member.id ? { data: member as Record<string, any> } : await db.from("team_members").select("id,name,role,start_date,pay_terms").eq("id", oid).maybeSingle();
    const omRole = String((om as { role?: string } | null)?.role || "");
    const md = missionDay((om as { start_date?: string | null } | null)?.start_date || null, undefined, workdaysFor(omRole));
    const { data: objs } = await db.from("team_objectives").select("member_id,month,calls_per_day,sales_target,note");
    const obj = pickObjective((objs || []) as Objective[], oid, md?.month || 1);
    const training = md && !md.before ? trainingForDay(md.day) : null;
    const monthStart = md && !md.before ? new Date(new Date(`${md.start}T00:00:00+01:00`).getTime() + (md.month - 1) * 30 * 86400e3) : since;
    const { data: acts } = await db.from("team_activity").select("action,at,detail").eq("member_id", oid).in("action", ["call_result", "report"]).gte("at", (monthStart < since ? monthStart : since).toISOString());
    const todayActs = (acts || []).filter(a => new Date(a.at) >= since);
    const calls = todayActs.filter(a => a.action === "call_result");
    const sales = (acts || []).filter(a => a.action === "call_result" && (a.detail as { result?: string } | null)?.result === "Réservation" && new Date(a.at) >= monthStart).length;
    const { data: cs } = await db.from("team_contracts").select("id,title,status,version,published_at,accepted_at").eq("member_id", oid).order("id", { ascending: false });
    const c = (cs || []).find(x => x.status === "publie" || x.status === "accepte") || null;
    const contract = c ? { title: c.title, status: c.status, version: c.version, published_at: c.published_at, accepted_at: c.accepted_at } : { title: null, status: (cs || []).length ? "preparation" : "aucun" };
    // Mission par rôle (organisation conseillée) : arrivée de Sandra (rôle support) et première semaine de Chakib (rôle pros).
    const role = String((om as { role?: string } | null)?.role || "");
    const { data: sup } = await db.from("team_members").select("start_date").eq("role", "support").eq("active", true).not("start_date", "is", null).order("start_date", { ascending: true }).limit(1);
    const sf = String(sup?.[0]?.start_date || "").slice(0, 10);
    // Semaine 1 (apprentissage) = les 5 premiers jours ouvrés depuis la date de début (à défaut, la première connexion) ; pas encore commencé → semaine 1.
    let start = String((om as { start_date?: string | null } | null)?.start_date || "").slice(0, 10);
    if (!start) { const { data: fl } = await db.from("team_activity").select("at").eq("member_id", oid).eq("action", "login").order("at", { ascending: true }).limit(1); start = fl?.[0]?.at ? parisDate(new Date(fl[0].at)) : ""; }
    const md1 = start ? missionDay(start, undefined, workdaysFor(role)) : null;
    const week1 = !md1 || md1.before || md1.day <= 5;
    const prosWeek1 = role === "pros" && week1;
    const role_day = roleDay(role, { supportFrom: sf && sf > parisDate(now) ? sf : null, prosWeek1, learnWeek: week1 });
    return NextResponse.json({ ok: true, role, role_day, plage: plageFor(role, (om as { pay_terms?: { plage?: string } | null } | null)?.pay_terms?.plage), mission: md, training, objective: obj ? { month: obj.month, calls_per_day: training?.callsTarget || obj.calls_per_day, sales_target: obj.sales_target, note: obj.note } : null, today: { calls: calls.length, with_note: calls.filter(a => String((a.detail as { note?: string } | null)?.note || "").trim().length >= 30).length, report_sent: todayActs.some(a => a.action === "report") }, month: { sales }, contract });
  }

  // Compte rendu de prestation (5 minutes) : « matin » = sur le jour ouvré précédent, « soir » = sur aujourd'hui. Un par jour ouvré.
  if (b.action === "cr_submit") {
    const kind = b.kind === "soir" ? "soir" : "matin";
    const today = parisDate(now);
    if (kind === "soir" && !isWorkdayFor(member.role, today)) return NextResponse.json({ ok: false, error: `Le compte rendu du soir se fait un jour de votre plage (${plageFor(member.role, (member as { pay_terms?: { plage?: string } | null }).pay_terms?.plage).split(", de")[0]}).` }, { status: 400 });
    const day = kind === "soir" ? today : prevWorkday(today, member.role);
    const f = { done: clean(b.done, 3000), objectives: clean(b.objectives, 2000), improve: clean(b.improve, 2000), question: clean(b.question, 1000), suggestion: clean(b.suggestion, 1500) };
    if (f.done.length < CR_MIN.done) return NextResponse.json({ ok: false, error: `« Ce que j'ai fait » : au moins ${CR_MIN.done} caractères (ici ${f.done.length}). Appels, résultats, clients prometteurs…` }, { status: 400 });
    if (f.objectives.length < CR_MIN.objectives) return NextResponse.json({ ok: false, error: `« Mes objectifs » : au moins ${CR_MIN.objectives} caractères (ici ${f.objectives.length}).` }, { status: 400 });
    if (f.improve.length < CR_MIN.improve) return NextResponse.json({ ok: false, error: `« Ce qui n'a pas marché / à améliorer » : au moins ${CR_MIN.improve} caractères (ici ${f.improve.length}).` }, { status: 400 });
    const test = isTestMember(member as Parameters<typeof isTestMember>[0]);
    if (!test) { const { data: ex } = await db.from("team_reports").select("id").eq("member_id", member.id).eq("day", day).limit(1); if (ex?.length) return NextResponse.json({ ok: false, error: "Le compte rendu de ce jour est déjà envoyé. Merci !" }, { status: 409 }); }
    const body = crBody(kind, day, f);
    const { data: rep, error } = await db.from("team_reports").insert({ member_id: member.id, day, kind, body, ...f, question: f.question || null, suggestion: f.suggestion || null }).select("id").single();
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    await db.from("team_messages").insert({ member_id: Number(owner), direction: "membre", kind: "rapport", body });
    await logActivity(member.id, "report", null, { day, kind });
    await applyStoredSecrets();
    const c = await coaching(db, member as Parameters<typeof coaching>[1], member.id, day, f).catch(() => null);
    if (c) await db.from("team_reports").update({ ai_feedback: c.conseil, ai_module: c.module }).eq("id", rep.id);
    return NextResponse.json({ ok: true, day, kind, coaching: c });
  }

  // Retours et suggestions (boîte permanente) et avis sur l'entreprise : lib/team-feedback.ts.
  if (String(b.action || "").startsWith("fb_")) { const r = await feedbackAction(db, member as Parameters<typeof feedbackAction>[1], b); return NextResponse.json(r.body, { status: r.status }); }

  // « 🔴 Mes étapes du jour » : le dernier plan écrit par le fondateur pour ce membre (team_messages, source « etapes »), affiché en rouge tout en haut.
  if (b.action === "etapes") {
    const { data } = await db.from("team_messages").select("id,title,body,created_at").eq("member_id", Number(owner)).eq("direction", "fondateur").eq("source", "etapes").order("created_at", { ascending: false }).limit(1);
    return NextResponse.json({ ok: true, etapes: data?.[0] || null });
  }

  if (b.action === "messages") {
    const oid = Number(owner);
    // Fil avec le fondateur uniquement (les notifications Hana / système sont dans « 📬 Messagerie »). Lu = ouvert dans la messagerie.
    const { data } = await db.from("team_messages").select("id,direction,kind,body,created_at,read_at").eq("member_id", oid).or("source.is.null,source.eq.fondateur").order("created_at", { ascending: true }).limit(200);
    return NextResponse.json({ ok: true, messages: data || [] });
  }

  // « 📬 Messagerie » : messages du fondateur, notifications Hana et système (team_messages, direction « fondateur »), non lus en gras.
  if (b.action === "inbox" || b.action === "inbox_read") {
    const oid = Number(owner); const real = oid === member.id;
    // Compte de test : voit la messagerie du membre suivi (lecture seule) et la sienne (lecture marquée).
    const ids = [...new Set([oid, member.id])];
    if (b.action === "inbox_read") {
      let u = db.from("team_messages").update({ read_at: now.toISOString() }).eq("member_id", member.id).eq("direction", "fondateur").is("read_at", null);
      if (b.id !== "all") u = u.eq("id", Number(b.id) || 0);
      const { error } = await u; if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true });
    }
    // Récapitulatif du matin (une fois par jour, à la première ouverture après 7 h) : clients à rappeler aujourd'hui.
    const hour = Number(now.toLocaleString("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hour12: false }));
    if (real && hasCrm && hour >= 7) {
      const start = parisDayStart().toISOString();
      const { count: had } = await db.from("team_messages").select("id", { count: "exact", head: true }).eq("member_id", oid).eq("source", "systeme").like("title", "⏰%").gte("created_at", start);
      if (!had) {
        const end = new Date(parisDayStart().getTime() + 86400e3).toISOString();
        const { count: due } = await db.from("leads").select("id", { count: "exact", head: true }).eq("assigned_to", owner).is("opted_out_at", null).not("statut", "in", "(Perdu,Client)").or(`and(next_followup_at.gte.${start},next_followup_at.lt.${end}),phase.in.("À rappeler","Rappel demandé")`);
        if (due) await db.from("team_messages").insert({ member_id: oid, direction: "fondateur", kind: "message", source: "systeme", title: `⏰ ${due} client${due > 1 ? "s" : ""} à rappeler aujourd'hui`, body: "Ils sont dans « 🎯 À appeler » et « ⏰ À rappeler ». Commencez par les rappels demandés : le client attend votre appel." });
      }
    }
    // Logistique : une alerte par nouvelle réservation à livrer (3 derniers jours, sans transporteur), pour lancer les demandes de prix tout de suite.
    if (real && ((member as { sections?: string[] }).sections || []).includes("logistique")) {
      const since3 = new Date(now.getTime() - 3 * 86400e3).toISOString();
      const { data: rs } = await db.from("reservations").select("id,prenom,ville,code_postal,modele").in("statut", ["Nouvelle", "Confirmée"]).is("livre_at", null).is("livraison_partner_id", null).gte("created_at", since3).order("id").limit(20);
      if (rs?.length) {
        const { data: had } = await db.from("team_messages").select("title").eq("member_id", oid).like("title", "🚚%").gte("created_at", new Date(now.getTime() - 10 * 86400e3).toISOString()).limit(200);
        const seen = new Set((had || []).map(h => (String(h.title).match(/\[resa_(\d+)\]$/) || [])[1]));
        for (const r of rs) if (!seen.has(String(r.id))) await db.from("team_messages").insert({ member_id: oid, direction: "fondateur", kind: "message", source: "systeme", title: `🚚 Nouvelle réservation à livrer : ${[r.code_postal, r.ville].filter(Boolean).join(" ") || "ville à préciser"} [resa_${r.id}]`, body: `Une nouvelle réservation attend son transport (${String(r.prenom || "client").split(/\s+/)[0]}, ${[r.code_postal, r.ville].filter(Boolean).join(" ")}${r.modele ? `, ${r.modele}` : ""}).\n\nÀ faire maintenant :\n1. Onglet « 🚚 Logistique » puis « 📨 Cotations ».\n2. Cochez cette réservation : le message se prépare tout seul.\n3. Envoyez la demande aux transporteurs.\n4. Sans réponse le lendemain : relancez par téléphone (le numéro est à côté de chaque transporteur).` });
      }
    }
    const { data, error } = await db.from("team_messages").select("id,member_id,kind,title,body,source,lead_id,created_at,read_at").in("member_id", ids).eq("direction", "fondateur").order("created_at", { ascending: false }).limit(60);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    const items = (data || []).map(m => ({ id: m.id, title: String(m.title || "").replace(/\s*\[[a-z_0-9]+\]$/, "") || (m.kind === "contrat" ? "📄 Contrat" : `✉️ ${String(m.body || "").replace(/\s+/g, " ").slice(0, 80)}`), body: m.body, source: m.source || "fondateur", lead_id: m.lead_id, created_at: m.created_at, read_at: m.read_at, mine: Number(m.member_id) === member.id }));
    return NextResponse.json({ ok: true, items, unread: items.filter(m => !m.read_at).length });
  }

  // Destinataires proposés pour « ✉️ Écrire un mail » : prestataires (logistique) et clients d'une réservation en cours (adresse jamais affichée).
  if (b.action === "mail_targets") {
    const secs = ((member as { sections?: string[] }).sections || []);
    const logi = secs.includes("logistique");
    const [{ data: parts }, { data: cs }, { data: rs }] = await Promise.all([
      logi ? db.from("logistics_partners").select("id,name,email,phone,city").neq("status", "doublon").order("name").limit(1000) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
      logi ? db.from("partner_contacts").select("partner_id,name,email,phone,active").limit(2000) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
      db.from("reservations").select("id,prenom,ville,code_postal,email,statut").in("statut", ["Nouvelle", "Confirmée", "Planifiée"]).is("livre_at", null).order("id", { ascending: false }).limit(100),
    ]);
    const okMail = (e: unknown) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(e || "").trim());
    const partners = [] as { key: string; label: string; phone: string }[];
    for (const p of parts || []) {
      const mails = new Map<string, string>();
      for (const e of String(p.email || "").split(/[\s,;]+/)) if (okMail(e)) mails.set(e.toLowerCase(), "");
      for (const c of (cs || []).filter(c => Number(c.partner_id) === Number(p.id) && c.active !== false)) if (okMail(c.email)) mails.set(String(c.email).toLowerCase(), String(c.name || ""));
      for (const [e, n] of mails) partners.push({ key: e, label: `${p.name}${n ? ` (${n})` : ""}${p.city ? ` · ${String(p.city).slice(0, 30)}` : ""}`, phone: String(p.phone || "") });
    }
    const clients = (rs || []).filter(r => okMail(r.email)).map(r => ({ id: r.id, label: `${String(r.prenom || "Client").split(/\s+/)[0]} · ${[r.code_postal, r.ville].filter(Boolean).join(" ")} · ${r.statut}` }));
    const box = mailboxForRole(String((member as { role?: string }).role || ""));
    return NextResponse.json({ ok: true, partners, clients, address: box ? `${box}@${INBOUND_DOMAIN()}` : null });
  }

  // Nouveau mail écrit depuis la messagerie (prestataire, client d'une réservation ou autre adresse) : part du système, fondateur en copie,
  // « MERCI DE RÉPONDRE À TOUS » en tête, la réponse revient dans la messagerie du membre. 30 par jour et par membre.
  if (b.action === "mail_new") {
    const text = String(b.text || "").replace(/[<>]/g, "").trim().slice(0, 4000); const subject = clean(b.subject, 160);
    if (subject.length < 4 || text.length < 10) return NextResponse.json({ ok: false, error: "Écrivez un objet et un message." }, { status: 400 });
    let to = String(b.to || "").trim().toLowerCase(); let toName = ""; let shown = to; const rid = Number(b.reservation_id) || 0;
    if (rid) {
      const { data: r } = await db.from("reservations").select("id,prenom,email,ville").eq("id", rid).maybeSingle();
      if (!r?.email) return NextResponse.json({ ok: false, error: "Pas d'adresse mail pour ce client." }, { status: 400 });
      to = String(r.email).trim().toLowerCase(); toName = String(r.prenom || ""); shown = `client de la réservation n° ${r.id} (${String(r.prenom || "").split(/\s+/)[0]}, ${r.ville || ""})`;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return NextResponse.json({ ok: false, error: "Adresse mail invalide." }, { status: 400 });
    const since = parisDayStart().toISOString();
    const { count } = await db.from("team_activity").select("id", { count: "exact", head: true }).eq("member_id", member.id).eq("action", "mail_new").gte("at", since);
    if ((count || 0) >= 30) return NextResponse.json({ ok: false, error: "Limite atteinte : 30 mails par jour. Reprenez demain ou demandez à Mansour." }, { status: 429 });
    await applyStoredSecrets();
    if (!brevoReady()) return NextResponse.json({ ok: false, error: "L'envoi de mails n'est pas disponible pour l'instant." }, { status: 503 });
    const box = mailboxForRole(String((member as { role?: string }).role || ""));
    const e = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5"><b>MERCI DE RÉPONDRE À TOUS</b><br><br>${e(text).replace(/\n/g, "<br>")}<br><br>L'équipe NeoDrive<br>06 89 78 17 10<br>www.easydrive-auto.fr</div>`;
    try { await sendEmail(to, toName, subject, html, undefined, { cc: [OWNER_EMAIL], ...(box ? { replyTo: `${box}@${INBOUND_DOMAIN()}` } : {}), label: "mail-messagerie" }); }
    catch (err) { return NextResponse.json({ ok: false, error: `Le mail n'est pas parti : ${(err as Error).message}` }, { status: 502 }); }
    await logActivity(member.id, "mail_new", null, { to: rid ? `reservation ${rid}` : to, subject });
    await db.from("team_messages").insert({ member_id: member.id, direction: "fondateur", kind: "message", source: "systeme", title: `📤 Mail envoyé : ${subject}`.slice(0, 200), body: `À : ${shown}\nCopie : Mansour\n\n${text}`, read_at: now.toISOString() });
    if (!rid) {
      const { data: pc } = await db.from("partner_contacts").select("partner_id").ilike("email", to).limit(1);
      const { data: lp } = pc?.length ? { data: null } : await db.from("logistics_partners").select("id").ilike("email", `%${to}%`).limit(1);
      const pid = pc?.[0]?.partner_id || lp?.[0]?.id || null;
      if (pid) await db.from("logistics_journal").insert({ partner_id: pid, partner: to, kind: "mail", event_at: now.toISOString(), title: `Mail envoyé depuis la messagerie d'équipe : ${subject}`.slice(0, 250), summary: text.slice(0, 3000), note: `Envoyé par ${member.name}, copie fondateur` });
    } else await db.from("logistics_journal").insert({ reservation_id: rid, kind: "mail", event_at: now.toISOString(), title: `Mail au client envoyé depuis la messagerie d'équipe : ${subject}`.slice(0, 250), summary: text.slice(0, 3000), note: `Envoyé par ${member.name}, copie fondateur` });
    return NextResponse.json({ ok: true, message: "✅ Mail envoyé, Mansour est en copie. La réponse arrivera dans votre messagerie." });
  }

  // Réponse à un mail reçu dans la messagerie (boîte d'équipe ou réponse d'un prestataire) : part du système, copie au fondateur,
  // la réponse du correspondant revient dans la messagerie. Le membre n'a jamais besoin d'une boîte mail personnelle.
  if (b.action === "mail_reply") {
    const text = String(b.text || "").trim().slice(0, 4000);
    if (text.length < 5) return NextResponse.json({ ok: false, error: "Écrivez votre réponse." }, { status: 400 });
    const { data: m } = await db.from("team_messages").select("id,member_id,title,body").eq("id", Number(b.id) || 0).eq("direction", "fondateur").maybeSingle();
    if (!m || Number(m.member_id) !== member.id) return NextResponse.json({ ok: false, error: "Message introuvable." }, { status: 404 });
    const to = (String(m.body || "").match(/^De : .*?([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/m) || [])[1];
    if (!to) return NextResponse.json({ ok: false, error: "Ce message ne vient pas d'un mail : pas d'adresse pour répondre." }, { status: 400 });
    await applyStoredSecrets();
    if (!brevoReady()) return NextResponse.json({ ok: false, error: "L'envoi de mails n'est pas disponible pour l'instant." }, { status: 503 });
    const box = mailboxForRole(String((member as { role?: string }).role || "")) || "logistique";
    const title = String(m.title || "");
    const subject = /^📧/.test(title) ? `Re: ${title.replace(/^📧 [^:]+ : /, "")}`.slice(0, 180) : "Votre proposition – NeoDrive";
    const e = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5"><b>MERCI DE RÉPONDRE À TOUS</b><br><br>${e(text).replace(/\n/g, "<br>")}<br><br>Service ${box === "rh" ? "recrutement" : "logistique"} – NeoDrive<br>06 89 78 17 10</div>`;
    try { await sendEmail(to, "", subject, html, undefined, { cc: [OWNER_EMAIL], replyTo: `${box}@${INBOUND_DOMAIN()}`, label: "reponse-messagerie" }); }
    catch (err) { return NextResponse.json({ ok: false, error: `Le mail n'est pas parti : ${(err as Error).message}` }, { status: 502 }); }
    const stamp = now.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
    await db.from("team_messages").update({ body: `${m.body}\n\n———\n↩️ Votre réponse du ${stamp} :\n${text}`.slice(0, 8000), read_at: now.toISOString() }).eq("id", m.id);
    const { data: pc } = await db.from("partner_contacts").select("partner_id").ilike("email", to).limit(1);
    const { data: lp } = pc?.length ? { data: null } : await db.from("logistics_partners").select("id").ilike("email", to).limit(1);
    const pid = pc?.[0]?.partner_id || lp?.[0]?.id || null;
    await db.from("logistics_journal").insert({ partner_id: pid, partner: to, kind: "mail", event_at: now.toISOString(), title: `Réponse envoyée depuis la messagerie d'équipe : ${subject}`.slice(0, 250), summary: text.slice(0, 3000), note: `Envoyé par ${member.name} (${box}@), copie fondateur` });
    return NextResponse.json({ ok: true, to });
  }

  // Message au fondateur, rapport de la journée ou remarque sur le contrat (le contrat lui-même n'est jamais modifié ici).
  if (b.action === "send_message") {
    const kind = ["message", "rapport", "contrat"].includes(String(b.kind)) ? String(b.kind) : "message";
    const body = clean(b.body, 4000);
    if (body.length < (kind === "rapport" ? 10 : 2)) return NextResponse.json({ ok: false, error: kind === "rapport" ? "Écrivez quelques lignes sur votre journée." : "Message vide." }, { status: 400 });
    const oid = Number(owner);
    const { error } = await db.from("team_messages").insert({ member_id: oid, direction: "membre", kind, body });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    if (kind === "rapport") { await db.from("team_reports").insert({ member_id: member.id, body }); await logActivity(member.id, "report"); }
    else await logActivity(member.id, kind === "contrat" ? "contract_comment" : "team_message", null, { text: body.slice(0, 500) });
    if (kind !== "rapport" && brevoReady()) { await applyStoredSecrets(); const e = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); await sendEmail(OWNER_EMAIL, "Mansour", `💬 Espace équipe : ${kind === "contrat" ? "remarque sur le contrat" : "message"} de ${member.name}`, `<p>${e(member.name)} a écrit${kind === "contrat" ? " une remarque sur son contrat" : ""} :</p><blockquote style="white-space:pre-wrap">${e(body)}</blockquote><p><a href="https://www.easydrive-auto.fr/equipe-admin">Répondre dans le pilotage de l'équipe</a></p>`, undefined, { label: "message-equipe" }).catch(() => null); }
    return NextResponse.json({ ok: true });
  }

  // Tableau de bord du closer (file « 🎯 À appeler maintenant », températures, progression du jour) : lib/equipe-crm.ts.
  if (b.action === "dashboard") { const d = await crmDashboard(db, owner, member.id, (d: string) => isWorkdayFor(member.role, d)); return NextResponse.json({ ok: true, ...d }); }
  // En tête de liste : « 📞 Transmis par Mansour » (clients qui ont appelé le fondateur, sans compte rendu d'appel) et rappels demandés / appels manqués.
  if (b.action === "priority") {
    if (!hasCrm) return NextResponse.json({ ok: true, transmis: [], rappels: [] });
    const fmt = (t: unknown) => { const d = String(t || "").replace(/\D/g, "").replace(/^33/, "0"); return d.length === 10 ? d.replace(/(\d{2})(?=\d)/g, "$1 ") : String(t || ""); };
    const row = (l: Record<string, any>) => guard(reserved, l, { ...card(l), tel: member.can_see_numbers ? fmt(l.telephone) : card(l).tel, last_note: sc(l.historique).trim().split("\n").pop()?.slice(0, 160) || "" }); // eslint-disable-line @typescript-eslint/no-explicit-any
    const { data: tr } = await mine().eq("source", "appel_fondateur").is("opted_out_at", null).order("created_at", { ascending: false }).limit(100);
    const tids = (tr || []).map(l => Number(l.id));
    const { data: done } = tids.length ? await db.from("team_activity").select("lead_id").eq("action", "call_result").in("lead_id", tids) : { data: [] };
    const called = new Set((done || []).map(a => Number(a.lead_id)));
    const transmis = (tr || []).filter(l => !called.has(Number(l.id))).map(l => ({ ...row(l), notes: sc(l.notes).slice(0, 400) }));
    const q = (await buildQueue(db, owner, member.id)).filter(x => x.kind === "rappel" && !tids.includes(x.id)).slice(0, 30);
    const { data: rr } = q.length ? await mine().in("id", q.map(x => x.id)) : { data: [] };
    const byId = new Map((rr || []).map(l => [Number(l.id), l]));
    const rappels = q.map(x => byId.get(x.id)).filter(Boolean).map(l => row(l!));
    return NextResponse.json({ ok: true, transmis, rappels });
  }

  // 🔎 Recherche : nom, ou n'importe quelle partie du numéro (« 39 », « 0650 ») si le membre voit les numéros.
  if (b.action === "list" && String(b.q || "").trim().length >= 2) {
    const raw = String(b.q).trim().slice(0, 60);
    const norm = (s: unknown) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const words = norm(raw).replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
    const digits = raw.replace(/\D/g, "");
    const { data: all } = await db.from("leads").select("id,nom,telephone,created_at").eq("assigned_to", owner).order("created_at", { ascending: false }).limit(5000);
    const hits = (all || []).filter(l => {
      const n = norm(l.nom);
      if (words.length && words.every(w => n.includes(w))) return true;
      if (!member.can_see_numbers || digits.length < 2 || digits.length !== raw.replace(/[\s.+-]/g, "").length) return false;
      const d = String(l.telephone || "").replace(/\D/g, ""); const nat = d.replace(/^0033/, "0").replace(/^33(?=\d{9}$)/, "0");
      return d.includes(digits) || nat.includes(digits) || nat.includes(digits.replace(/^0033|^33/, "0"));
    }).slice(0, 40);
    const rows = hits.length ? ((await mine().in("id", hits.map(h => h.id))).data || []) : [];
    const byId = new Map(rows.map(l => [Number(l.id), l]));
    const fmt = (t: unknown) => { const d = String(t || "").replace(/\D/g, "").replace(/^33/, "0"); return d.length === 10 ? d.replace(/(\d{2})(?=\d)/g, "$1 ") : String(t || ""); };
    const leads = hits.map(h => byId.get(Number(h.id))).filter(Boolean).map(l => guard(reserved, l!, { ...card(l!), tel: member.can_see_numbers ? fmt(l!.telephone) : card(l!).tel, last_note: sc(l!.historique).trim().split("\n").pop()?.slice(0, 160) || "" }));
    return NextResponse.json({ ok: true, leads, page: 0, more: false, total: leads.length });
  }
  // « 🎯 À appeler » : file du plus urgent au moins urgent (lib/equipe-crm.ts), sans tri ni filtre en plus.
  if (b.action === "list" && b.filter === "file") {
    const page = Math.max(0, Number(b.page) || 0);
    const r = await crmFilterList(db, owner, member.id, "file", page);
    const fmt = (t: unknown) => { const d = String(t || "").replace(/\D/g, "").replace(/^33/, "0"); return d.length === 10 ? d.replace(/(\d{2})(?=\d)/g, "$1 ") : String(t || ""); };
    return NextResponse.json({ ok: true, leads: r.leads.map(({ row: l, file }) => guard(reserved, l, { ...card(l), tel: member.can_see_numbers ? fmt(l.telephone) : card(l).tel, last_note: sc(l.historique).trim().split("\n").pop()?.slice(0, 160) || "", ...(file ? { file } : {}) })), page, more: r.more, total: r.total });
  }

  // Onglets « Mes clients » (un seul affiché à la fois) : chaque vue = une requête simple sur les fiches du membre.
  // Les perdus (statut « Perdu » ou désinscrits) ne sont que dans « ❌ Perdus » et « Tous ».
  const recusOf = async () => {
    const recus = new Map<number, { from: string; reason: string; note: string | null; at: string; seen: boolean }>();
    const { data: tr } = await db.from("lead_transfers").select("lead_id,from_member,reason,note,created_at,seen_at").eq("to_member", Number(owner)).gte("created_at", new Date(Date.now() - TRANSFER_DAYS * 86400e3).toISOString()).order("created_at", { ascending: false }).limit(500);
    if (!tr?.length) return recus;
    const { data: tm } = await db.from("team_members").select("id,role,active,revoked_at");
    // Un collègue n'est jamais nommé : sa fonction ; un ancien membre (accès coupé) : « Équipe ».
    const nm = new Map((tm || []).map(m => [Number(m.id), m.active && !m.revoked_at ? roleLabel(m.role) : "Équipe"]));
    for (const t of tr) if (!recus.has(Number(t.lead_id))) recus.set(Number(t.lead_id), { from: nm.get(Number(t.from_member)) || "Mansour", reason: TRANSFER_REASONS[t.reason as keyof typeof TRANSFER_REASONS]?.label || t.reason, note: t.note, at: t.created_at, seen: Boolean(t.seen_at) });
    return recus;
  };
  // Clients qui ont écrit à Hana ces 3 derniers jours (numéro → premier et dernier message).
  const hanaWriters = async () => {
    const { data: w } = await db.from("whatsapp_ai_processed").select("phone,created_at").not("user_text", "is", null).gte("created_at", new Date(Date.now() - 3 * 86400e3).toISOString()).order("created_at", { ascending: true }).limit(2000);
    const first = new Map<string, string>(), last = new Map<string, string>();
    for (const r of w || []) { const k = String(r.phone || ""); if (!first.has(k)) first.set(k, r.created_at); last.set(k, r.created_at); }
    return { first, last };
  };
  /** Fiches du membre qui ont écrit à Hana (id → premier message des 3 derniers jours), premier arrivé d'abord. */
  const hanaIds = async () => {
    const { first, last } = await hanaWriters();
    const phones = [...first.keys()];
    const hl = phones.length ? (await db.from("leads").select("id,telephone").eq("assigned_to", owner).in("telephone", phones).limit(500)).data || [] : [];
    const m = new Map<number, string>(); const lastAt = new Map<number, string>();
    for (const l of [...hl].sort((a, x) => (first.get(String(a.telephone)) || "").localeCompare(first.get(String(x.telephone)) || ""))) { m.set(Number(l.id), first.get(String(l.telephone)) || ""); lastAt.set(Number(l.id), last.get(String(l.telephone)) || ""); }
    return { first: m, last: lastAt };
  };
  type Q = ReturnType<typeof mine>;
  const dayEnd = new Date(parisDayStart().getTime() + 86400e3).toISOString();
  /** Conditions de chaque onglet (et des anciennes vues, gardées pour « 🎯 À appeler » du tableau de bord). */
  const viewWhere = <T extends Q>(x: T, view: string, ids: { recus: number[]; hana: number[] }): T => {
    const active = (y: T) => y.is("opted_out_at", null).or("statut.is.null,statut.neq.Perdu") as T;
    switch (view) {
      case "transmis": return active(x.or(`source.eq.appel_fondateur${ids.recus.length ? `,id.in.(${ids.recus.join(",")})` : ""}`) as T);
      case "rappel": return active(x.or(`next_followup_at.lt.${dayEnd},phase.in.("À rappeler","Rappel demandé")`) as T);
      case "hana": return active(x.in("id", ids.hana.length ? ids.hana : [0]) as T);
      case "jamais": return active(x.or("statut.is.null,statut.eq.Nouveau") as T);
      case "contactes": return active(x.in("statut", ["Contacté", "Réfléchit", "Chaud", "Client"]) as T);
      case "perdus": return x.or("statut.eq.Perdu,opted_out_at.not.is.null") as T;
      case "recues": return x.in("id", ids.recus.length ? ids.recus : [0]) as T;
      case "nouveaux": return x.eq("statut", "Nouveau") as T;
      case "chauds": return x.or("temperature.eq.chaud,statut.eq.Chaud") as T;
      case "tiedes": return x.eq("temperature", "tiede") as T;
      case "froids": return x.eq("temperature", "froid") as T;
      case "arrives": return x.gte("created_at", new Date(Date.now() - 3 * 86400e3).toISOString()) as T;
      case "a_rappeler": return x.lte("next_followup_at", new Date(Date.now() + 12 * 3600e3).toISOString()) as T;
      default: return x;
    }
  };

  // Nombre de clients de chaque onglet (requêtes « count » seules, en parallèle).
  if (b.action === "counts") {
    const [recus, hana] = await Promise.all([recusOf(), hanaIds()]);
    const ids = { recus: [...recus.keys()], hana: [...hana.first.keys()] };
    const views = ["transmis", "rappel", "hana", "jamais", "contactes", "perdus", "tous"];
    const res = await Promise.all(views.map(v => viewWhere(db.from("leads").select("id", { count: "exact", head: true }).eq("assigned_to", owner) as unknown as Q, v, ids)));
    return NextResponse.json({ ok: true, counts: Object.fromEntries(views.map((v, i) => [v, (res[i] as { count: number | null }).count || 0])) });
  }

  if (b.action === "list") {
    const page = Math.max(0, Number(b.page) || 0); const per = 15;
    const filter = String(b.filter || "tous");
    // Filtres en plus (liste blanche) : statut, dernier résultat d'appel, source, température. Tri : « sort » (vide = ordre conseillé de l'onglet).
    const statut = LIST_STATUTS.includes(String(b.statut)) ? String(b.statut) : "";
    const phase = LIST_PHASES.includes(String(b.phase)) ? String(b.phase) : "";
    const source = Object.prototype.hasOwnProperty.call(LIST_SOURCES, String(b.source)) ? String(b.source) : "";
    const temp = ["chaud", "tiede", "froid"].includes(String(b.temp)) ? String(b.temp) : "";
    const legacy = b.order === "anciens" || b.order === "melange" ? String(b.order) : "";
    const sort = LIST_SORTS.has(String(b.sort)) ? String(b.sort) : legacy;
    const extra = Boolean(statut || phase || source || temp);
    const recus = ["transmis", "recues"].includes(filter) ? await recusOf() : new Map<number, { from: string; reason: string; note: string | null; at: string; seen: boolean }>();
    const hv = filter === "hana" ? await hanaIds() : { first: new Map<number, string>(), last: new Map<number, string>() };
    const ids = { recus: [...recus.keys()], hana: [...hv.first.keys()] };
    const hana = new Map<number, string>(filter === "hana" ? hv.first : []);
    /** Requête de l'onglet + filtres en plus ; `count` = nombre total de fiches de la liste. */
    const base = () => {
      let x = viewWhere(db.from("leads").select("*", { count: "exact" }).eq("assigned_to", owner) as unknown as Q, filter, ids);
      if (statut) x = x.eq("statut", statut);
      if (phase) x = x.eq("phase", phase);
      if (temp) x = x.eq("temperature", temp);
      if (source) x = x.or(LIST_SOURCES[source]);
      return x;
    };
    // Ordre conseillé de chaque onglet quand le membre n'a pas choisi de tri.
    // Règle du fondateur (16/12) : « 🆕 Plus récents » par défaut partout, sauf « ⏰ À rappeler » (le plus en retard d'abord).
    const eff = sort || ({ rappel: "rappel", a_rappeler: "rappel", chauds: "chaleur", tiedes: "chaleur", froids: "chaleur", recues: "ids" } as Record<string, string>)[filter] || "recents";
    // Clients qui ont écrit (agent IA, WhatsApp, mail) remontés en tête : ordre conseillé ou « Plus récents », sans filtre en plus.
    const promote = page === 0 && (!sort || sort === "recents") && !extra;
    let data: Record<string, any>[] = []; let total = 0;
    if (eff === "ids") {
      // Reçues : ordre des passations ; Hana : premier message d'abord. Pagination sur la liste d'ids filtrée.
      const order = filter === "hana" ? ids.hana : ids.recus;
      const { data: all, count } = await base().limit(1000);
      const byId = new Map((all || []).map(l => [Number(l.id), l]));
      const kept = order.filter(i => byId.has(i)); total = count ?? kept.length;
      data = kept.slice(page * per, page * per + per).map(i => byId.get(i)!);
    } else if (eff === "melange") {
      // Mélange : un récent, un ancien, un récent… (8 récents + 7 anciens par page).
      const [r, o] = await Promise.all([base().order("created_at", { ascending: false }).range(page * 8, page * 8 + 7), base().order("created_at", { ascending: true }).range(page * 7, page * 7 + 6)]);
      const seen = new Set<number>();
      for (let i = 0; i < 8; i++) for (const l of [r.data?.[i], o.data?.[i]]) if (l && !seen.has(l.id)) { seen.add(l.id); data.push(l); }
      total = r.count || 0;
    } else {
      let x = base();
      if (eff === "anciens") x = x.order("created_at", { ascending: true }).order("id", { ascending: true });
      else if (eff === "rappel") x = x.order("next_followup_at", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false });
      else if (eff === "contact") x = x.order("last_contact_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false });
      else if (eff === "contact_old") x = x.order("last_contact_at", { ascending: true, nullsFirst: true }).order("created_at", { ascending: true });
      else if (eff === "nom") x = x.order("nom", { ascending: true, nullsFirst: false }).order("id", { ascending: true });
      else if (eff === "chaleur") x = x.order("temperature_score", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).order("id", { ascending: false });
      else x = x.order("created_at", { ascending: false }).order("id", { ascending: false });
      const r = await x.range(page * per, page * per + per - 1);
      data = (r.data || []) as Record<string, any>[]; total = r.count || 0;
    }
    // Règle du fondateur (16/12) : fiches marquées « 🚨 URGENT » par Mansour tout en haut (page 1, tous onglets sauf Perdus), jusqu'au compte rendu d'appel.
    if (page === 0 && filter !== "perdus") {
      const { data: urg } = await mine().not("urgent_at", "is", null).is("opted_out_at", null).order("urgent_at", { ascending: false }).limit(20);
      if (urg?.length) { const uid = new Set(urg.map(l => Number(l.id))); data = [...urg, ...data.filter(l => !uid.has(Number(l.id)))]; }
    }
    // Règle du fondateur (15/12) : les clients qui ont écrit à Hana (3 derniers jours) passent en tête, le premier arrivé d'abord,
    // tant que ce membre n'a pas noté d'appel sur la fiche depuis leur dernier message. Page 1, ordre conseillé, sans filtre en plus ;
    // seulement ceux qui appartiennent à l'onglet affiché (« Ont écrit à Hana » les montre déjà tous ; jamais dans « Perdus »).
    const waReply = new Set<number>();
    if (promote && !["hana", "perdus", "recues"].includes(filter)) {
      const hw = await hanaIds();
      const hids = [...hw.first.keys()];
      const inView = hids.length ? (((await viewWhere(mine().is("opted_out_at", null).in("id", hids) as Q, filter, ids).limit(200)).data || []) as Record<string, any>[]) : [];
      // Traité = appel noté OU réponse du membre dans « 💬 Conversation WhatsApp » après le dernier message du client.
      const calls = inView.length ? (await db.from("team_activity").select("lead_id,at").eq("member_id", member.id).in("action", ["call_result", "wa_chat"]).in("lead_id", inView.map(l => Number(l.id)))).data || [] : [];
      const lastCall = new Map<number, string>(); for (const c of calls) if ((lastCall.get(Number(c.lead_id)) || "") < c.at) lastCall.set(Number(c.lead_id), c.at);
      const todo = inView.filter(l => (lastCall.get(Number(l.id)) || "") < (hw.last.get(Number(l.id)) || "")).sort((a, x) => (hw.first.get(Number(a.id)) || "").localeCompare(hw.first.get(Number(x.id)) || ""));
      for (const l of todo) hana.set(Number(l.id), hw.last.get(Number(l.id)) || hw.first.get(Number(l.id)) || "");
      // Ceux à qui un membre a écrit depuis le CRM (7 jours) : « 💬 A répondu sur WhatsApp » plutôt que « A écrit à l'agent IA ».
      if (todo.length) { const { data: tm } = await db.from("crm_messages").select("lead_id").in("lead_id", todo.map(l => Number(l.id))).eq("direction", "outbound").eq("channel", "whatsapp").not("sent_by", "is", null).gte("created_at", new Date(Date.now() - 7 * 86400e3).toISOString()).limit(500); for (const m of tm || []) waReply.add(Number(m.lead_id)); }
      if (todo.length) data = [...todo, ...data.filter(l => !hana.has(Number(l.id)))];
    }
    // Clients qui ont répondu à un mail (3 derniers jours, lib/crm-replies.ts) : tout en haut, tant qu'aucun appel n'est noté depuis leur réponse.
    const mailAt = new Map<number, string>();
    if (promote && !["perdus", "recues"].includes(filter)) {
      const { data: rp } = await db.from("crm_messages").select("lead_id,created_at").eq("direction", "inbound").eq("channel", "email").gte("created_at", new Date(Date.now() - 3 * 86400e3).toISOString()).order("created_at", { ascending: true }).limit(500);
      const last = new Map<number, string>(); for (const r of rp || []) last.set(Number(r.lead_id), r.created_at);
      const rids = [...last.keys()];
      const inView = rids.length ? (((await viewWhere(mine().is("opted_out_at", null).in("id", rids) as Q, filter, ids).limit(200)).data || []) as Record<string, any>[]) : [];
      const calls = inView.length ? (await db.from("team_activity").select("lead_id,at").eq("member_id", member.id).eq("action", "call_result").in("lead_id", inView.map(l => Number(l.id)))).data || [] : [];
      const lastCall = new Map<number, string>(); for (const c of calls) if ((lastCall.get(Number(c.lead_id)) || "") < c.at) lastCall.set(Number(c.lead_id), c.at);
      const todo = inView.filter(l => (lastCall.get(Number(l.id)) || "") < (last.get(Number(l.id)) || "")).sort((a, x) => (last.get(Number(x.id)) || "").localeCompare(last.get(Number(a.id)) || ""));
      for (const l of todo) mailAt.set(Number(l.id), last.get(Number(l.id)) || "");
      if (todo.length) data = [...todo, ...data.filter(l => !mailAt.has(Number(l.id)))];
    }
    const fmt = (t: unknown) => { const d = String(t || "").replace(/\D/g, "").replace(/^33/, "0"); return d.length === 10 ? d.replace(/(\d{2})(?=\d)/g, "$1 ") : String(t || ""); };
    // Une personne qui a réservé ne revient jamais dans une liste d'appels.
    if (["rappel", "jamais", "transmis"].includes(filter)) data = data.filter(l => !reserved.has(l));
    return NextResponse.json({ ok: true, leads: data.map(l => guard(reserved, l, { ...card(l), tel: member.can_see_numbers ? fmt(l.telephone) : card(l).tel, last_note: sc(l.historique).trim().split("\n").pop()?.slice(0, 160) || "", ...(l.source === "appel_fondateur" && l.notes ? { notes: String(l.notes).slice(0, 300) } : {}), ...(recus.has(Number(l.id)) ? { recu: recus.get(Number(l.id)) } : {}), ...(hana.has(Number(l.id)) ? { hana_at: hana.get(Number(l.id)), ...(waReply.has(Number(l.id)) ? { wa_reply: true } : {}) } : {}), ...(mailAt.has(Number(l.id)) ? { mail_at: mailAt.get(Number(l.id)) } : {}), ...(l.urgent_at ? { urgent_at: l.urgent_at, urgent_note: String(l.urgent_note || "").slice(0, 300) } : {}) })), page, total, more: total > page * per + per });
  }

  // 📅 Agenda (tous les membres) : rendez-vous et notes du membre connecté (team_agenda, member_id) ;
  // avec « Mes clients » : rappels de ses fiches (leads.next_followup_at) et rendez-vous rattachés à un client.
  if (String(b.action || "").startsWith("agenda_")) {
    const iso = (v: unknown) => { const s = String(v || ""); if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return null; const d = new Date(s); return isNaN(d.getTime()) ? null : d; };
    const fmt = (t: unknown) => { const d = String(t || "").replace(/\D/g, "").replace(/^33/, "0"); return d.length === 10 ? d.replace(/(\d{2})(?=\d)/g, "$1 ") : String(t || ""); };
    const lastNote = (l: Record<string, any>) => sc(l.historique).trim().split("\n").pop()?.slice(0, 200) || "";
    /** Infos client montrées dans l'agenda : mêmes règles que la liste (numéro en clair seulement si can_see_numbers). */
    const who = (l: Record<string, any>) => ({ nom: card(l).nom, ville: l.ville || "", reserve: reserved.has(l), tel: reserved.has(l) ? "" : member.can_see_numbers ? fmt(l.telephone) : maskPhone(l.telephone), temp: l.temperature || null, last_note: lastNote(l), statut: l.statut || "", phase: l.phase || "", optout: Boolean(l.opted_out_at), rappel: l.next_followup_at || null });
    const cb = (l: Record<string, any>) => ({ id: Number(l.id), at: l.next_followup_at, ...who(l) });
    const CB_COLS = "id,nom,ville,telephone,next_followup_at,historique,statut,phase,temperature,source,opted_out_at";
    // Mêmes conditions que l'onglet « À rappeler aujourd'hui » : ni désinscrit, ni perdu.
    const activeCb = <T extends { is: (c: string, v: null) => T; or: (f: string) => T }>(x: T) => x.is("opted_out_at", null).or("statut.is.null,statut.neq.Perdu");
    const none = Promise.resolve({ data: [] as Record<string, any>[] });
    if (b.action === "agenda_list") {
      const from = iso(b.from), to = iso(b.to);
      if (!from || !to || to <= from || to.getTime() - from.getTime() > 45 * 86400e3) return NextResponse.json({ ok: false, error: "Période invalide." }, { status: 400 });
      const withLate = hasCrm && from.getTime() <= Date.now() && Date.now() < to.getTime();
      const [en, cbs, late] = await Promise.all([
        db.from("team_agenda").select("id,title,starts_at,ends_at,note,lead_id,reminder,done_at").eq("member_id", member.id).gte("starts_at", from.toISOString()).lt("starts_at", to.toISOString()).order("starts_at", { ascending: true }).limit(500),
        hasCrm ? activeCb(db.from("leads").select(CB_COLS).eq("assigned_to", owner)).gte("next_followup_at", from.toISOString()).lt("next_followup_at", to.toISOString()).order("next_followup_at", { ascending: true }).limit(500) : none,
        withLate ? activeCb(db.from("leads").select(CB_COLS).eq("assigned_to", owner)).lt("next_followup_at", new Date(parisDayStart().getTime()).toISOString()).order("next_followup_at", { ascending: false }).limit(50) : none,
      ]);
      const entries = (en.data || []) as Record<string, any>[];
      const lids = hasCrm ? [...new Set(entries.map(e => Number(e.lead_id)).filter(Boolean))] : [];
      const leads = lids.length ? new Map((((await mine().in("id", lids)).data || []) as Record<string, any>[]).map(l => [Number(l.id), who(l)])) : new Map<number, ReturnType<typeof who>>();
      return NextResponse.json({ ok: true, crm: hasCrm, entries: entries.map(e => ({ ...e, lead_id: e.lead_id && leads.has(Number(e.lead_id)) ? Number(e.lead_id) : null, client: e.lead_id ? leads.get(Number(e.lead_id)) || null : null })), callbacks: ((cbs.data || []) as Record<string, any>[]).map(cb), late: ((late.data || []) as Record<string, any>[]).map(cb) });
    }
    // Bandeau de rappel : ce qui arrive dans les 15 prochaines minutes (rendez-vous avec rappel, non faits, et rappels clients).
    if (b.action === "agenda_due") {
      const a = new Date(Date.now() - 5 * 60e3).toISOString(), z = new Date(Date.now() + 15 * 60e3).toISOString();
      const [en, cbs] = await Promise.all([
        db.from("team_agenda").select("id,title,starts_at,lead_id").eq("member_id", member.id).eq("reminder", true).is("done_at", null).gte("starts_at", a).lte("starts_at", z).limit(20),
        hasCrm ? activeCb(db.from("leads").select("id,nom,ville,next_followup_at,source").eq("assigned_to", owner)).gte("next_followup_at", a).lte("next_followup_at", z).limit(20) : none,
      ]);
      return NextResponse.json({ ok: true, due: [...((en.data || []) as Record<string, any>[]).map(e => ({ key: `e${e.id}:${e.starts_at}`, kind: "entry", id: Number(e.id), lead_id: hasCrm && e.lead_id ? Number(e.lead_id) : null, label: e.title, at: e.starts_at })), ...((cbs.data || []) as Record<string, any>[]).map(l => ({ key: `c${l.id}:${l.next_followup_at}`, kind: "callback", id: Number(l.id), lead_id: Number(l.id), label: `📞 Rappeler ${card(l).nom}${l.ville ? ` (${l.ville})` : ""}`, at: l.next_followup_at }))].sort((x, y) => String(x.at).localeCompare(String(y.at))) });
    }
    if (b.action === "agenda_save") {
      const title = clean(b.title, 200); const start = iso(b.starts_at); const end = b.ends_at ? iso(b.ends_at) : null;
      if (title.length < 2) return NextResponse.json({ ok: false, error: "Donnez un titre (2 caractères au moins)." }, { status: 400 });
      if (!start || start.getTime() < Date.now() - 400 * 86400e3 || start.getTime() > Date.now() + 400 * 86400e3) return NextResponse.json({ ok: false, error: "Date ou heure invalide." }, { status: 400 });
      if (b.ends_at && (!end || end <= start || end.getTime() - start.getTime() > 24 * 3600e3)) return NextResponse.json({ ok: false, error: "L'heure de fin doit être après l'heure de début (le même jour)." }, { status: 400 });
      const eid = Number(b.id) || 0;
      if (b.id !== undefined && b.id !== null && (!Number.isInteger(eid) || eid <= 0)) return NextResponse.json({ ok: false, error: "Rendez-vous introuvable." }, { status: 404 });
      const lid = Number(b.lead_id) || 0;
      let lead: Record<string, any> | null = null;
      if (lid) {
        if (!hasCrm) return NextResponse.json({ ok: false, error: "Section « Mes clients » non ouverte." }, { status: 403 });
        lead = (await mine().eq("id", lid).maybeSingle()).data as Record<string, any> | null;
        if (!lead) return NextResponse.json({ ok: false, error: "Ce client ne vous est pas attribué." }, { status: 403 });
      }
      const row = { title, starts_at: start.toISOString(), ends_at: end ? end.toISOString() : null, note: clean(b.note, 1000) || null, lead_id: lead ? lid : null, reminder: b.reminder !== false };
      let prev: string | null = null; let newId = eid;
      if (eid) {
        const { data: ex } = await db.from("team_agenda").select("id,starts_at").eq("id", eid).eq("member_id", member.id).maybeSingle();
        if (!ex) return NextResponse.json({ ok: false, error: "Rendez-vous introuvable." }, { status: 404 });
        prev = ex.starts_at;
        const { error } = await db.from("team_agenda").update(row).eq("id", eid).eq("member_id", member.id);
        if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      } else {
        const { data: ins, error } = await db.from("team_agenda").insert({ ...row, member_id: member.id }).select("id").maybeSingle();
        if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
        newId = Number(ins?.id) || 0;
      }
      // Rendez-vous client : une ligne dans l'historique de la fiche (création, ou changement d'heure), au format habituel.
      let line = "";
      if (lead && (!eid || !prev || new Date(prev).getTime() !== start.getTime())) {
        const stamp = now.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
        line = `[${stamp}] ${member.name} – 📅 ${eid ? "Rendez-vous déplacé" : "Rendez-vous prévu"}${row.note ? ` : ${row.note}` : ""} (rdv ${start.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })})`;
        await db.from("leads").update({ historique: `${lead.historique ? lead.historique + "\n" : ""}${line}`, operateur: member.name, updated_at: now.toISOString() }).eq("id", lid);
      }
      await logActivity(member.id, "agenda_save", lead ? lid : null, { title, at: row.starts_at, id: newId || undefined });
      // « Envoyer la confirmation au client par SMS » (case cochée) : modèle « Confirmation de rendez-vous », mêmes garde-fous que « ✉️ Contacter ».
      let sms: { ok: boolean; error?: string; line?: string } | undefined;
      if (b.confirm_sms === true && lead && reserved.has(lead)) sms = { ok: false, error: NE_PAS_APPELER };
      else if (b.confirm_sms === true && lead) {
        if (line) lead.historique = `${lead.historique ? lead.historique + "\n" : ""}${line}`;
        const r = await contactSend(db, member as Parameters<typeof contactSend>[1], lead, { channel: "sms", template: "rdv", at: row.starts_at });
        sms = r.body.simulated ? { ok: false, error: "compte de test, rien n'est envoyé au client" } : r.body.ok ? { ok: true, line: r.body.line } : { ok: false, error: r.body.error };
      }
      return NextResponse.json({ ok: true, id: newId, line, ...(sms ? { sms } : {}) });
    }
    if (b.action === "agenda_delete" || b.action === "agenda_done") {
      const eid = Number(b.id); if (!Number.isInteger(eid) || eid <= 0) return NextResponse.json({ ok: false, error: "Rendez-vous introuvable." }, { status: 404 });
      const { data: ex } = await db.from("team_agenda").select("id").eq("id", eid).eq("member_id", member.id).maybeSingle();
      if (!ex) return NextResponse.json({ ok: false, error: "Rendez-vous introuvable." }, { status: 404 });
      const { error } = b.action === "agenda_delete" ? await db.from("team_agenda").delete().eq("id", eid).eq("member_id", member.id) : await db.from("team_agenda").update({ done_at: b.done === false ? null : now.toISOString() }).eq("id", eid).eq("member_id", member.id);
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      await logActivity(member.id, b.action, null, { id: eid });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: false, error: "Action inconnue" }, { status: 400 });
  }

  const id = Number(b.id); if (!id) return NextResponse.json({ ok: false, error: "Fiche manquante" }, { status: 400 });
  const { data: lead } = await mine().eq("id", id).maybeSingle();
  if (!lead) return NextResponse.json({ ok: false, error: "Cette fiche ne vous est pas attribuée." }, { status: 403 });
  // Personne qui a réservé : aucun appel, message ou confirmation depuis l'espace équipe (la direction s'occupe du client).
  const isReserved = reserved.has(lead);
  if (isReserved && ["call", "copy_number", "contact_send", "wa_chat_send", "wa_chat_resume", "message_type", "whatsapp", "draft", "confirm_reservation"].includes(String(b.action))) return NextResponse.json({ ok: false, error: NE_PAS_APPELER }, { status: 409 });

  if (b.action === "lead") {
    // Garde-fou : nombre de fiches ouvertes par heure.
    const { count } = await db.from("team_activity").select("id", { count: "exact", head: true }).eq("member_id", member.id).eq("action", "view_lead").gte("at", new Date(Date.now() - 3600e3).toISOString());
    if ((count || 0) >= member.max_views_per_hour) {
      await logActivity(member.id, "blocked", id, { count });
      const { count: already } = await db.from("team_activity").select("id", { count: "exact", head: true }).eq("member_id", member.id).eq("action", "blocked").gte("at", new Date(Date.now() - 3600e3).toISOString());
      if ((already || 0) <= 1 && brevoReady()) { await applyStoredSecrets(); await sendEmail(OWNER_EMAIL, "Mansour", `⚠️ Équipe : ${member.name} a ouvert ${count} fiches en 1 heure`, `<p>${member.name} a atteint la limite de ${member.max_views_per_hour} fiches par heure. L'ouverture de nouvelles fiches est bloquée pendant une heure.</p><p><a href="https://www.easydrive-auto.fr/equipe-admin">Voir l'activité / couper l'accès</a></p>`, undefined, { priority: true, label: "alerte-securite-equipe" }).catch(() => null); }
      return NextResponse.json({ ok: false, error: "Limite de fiches atteinte pour cette heure. Terminez vos appels en cours." }, { status: 429 });
    }
    await logActivity(member.id, "view_lead", id);
    const { data: messages } = await db.from("crm_messages").select("direction,body,created_at,channel").eq("lead_id", id).order("created_at", { ascending: true }).limit(40);
    const within = lead.last_inbound_at && Date.now() - new Date(lead.last_inbound_at).getTime() < 24 * 3600e3;
    const thread = hasCrm ? await leadThread(db, lead) : null;
    if (thread) for (const it of thread.items) if (it.from === "equipe") it.who = sc(it.who);
    if (hasCrm) await markSeen(db, member.id, [id]);
    const { data: resas } = await db.from("reservations").select("id,modele,couleur,total,statut,created_at,date_promise").eq("lead_id", id).in("statut", OPEN_RES).order("created_at", { ascending: false }).limit(5);
    // Dernière passation de cette fiche vers ce membre : bandeau « 📥 Reçue de… » ; vue = marquée lue (pas par le compte de test).
    const { data: lt } = await db.from("lead_transfers").select("id,from_member,reason,note,created_at").eq("lead_id", id).eq("to_member", Number(owner)).order("created_at", { ascending: false }).limit(1);
    let recu: { from: string; reason: string; note: string | null; at: string } | null = null;
    if (lt?.[0]) {
      const { data: fm } = lt[0].from_member ? await db.from("team_members").select("role").eq("id", lt[0].from_member).maybeSingle() : { data: null };
      recu = { from: fm ? roleLabel(fm.role) : "Mansour", reason: TRANSFER_REASONS[lt[0].reason as keyof typeof TRANSFER_REASONS]?.label || lt[0].reason, note: lt[0].note, at: lt[0].created_at };
      if (Number(owner) === member.id) await db.from("lead_transfers").update({ seen_at: now.toISOString() }).eq("lead_id", id).eq("to_member", member.id).is("seen_at", null);
    }
    return NextResponse.json({ ok: true, recu, lead: guard(reserved, lead, { ...card(lead), qualif: lead.qualif || {}, historique: sc(lead.historique).slice(-3000), commentaire: sc(lead.commentaire).slice(0, 1500), msg_full: clientMsg(lead).slice(0, 3000) }), messages: messages || [], canWhatsapp: !isReserved && Boolean(within) && !lead.opted_out_at, tel: !isReserved && member.can_see_numbers ? lead.telephone : null, reservations: resas || [], thread });
  }

  // « ➡️ Passer à… » : la fiche change de propriétaire (Adam → Sandra, Djina → Adam…), avec une raison et une note pour la suite.
  if (b.action === "transfer") {
    if (!hasCrm) return NextResponse.json({ ok: false, error: "Section « Mes clients » non ouverte." }, { status: 403 });
    const reason = String(b.reason || ""); if (!isTransferReason(reason)) return NextResponse.json({ ok: false, error: "Choisissez la raison." }, { status: 400 });
    const note = clean(b.note, 800);
    if (reason === "autre" && note.length < 10) return NextResponse.json({ ok: false, error: "« Autre » : expliquez en une phrase pourquoi vous passez la fiche (10 caractères min.)." }, { status: 400 });
    const to = Number(b.to);
    const { targets } = await transferTargets(db, Number(owner));
    const t = targets.find(x => x.id === to);
    if (!t) return NextResponse.json({ ok: false, error: "Ce membre ne peut pas recevoir de fiche pour l'instant." }, { status: 400 });
    const oid = Number(owner);
    const fromName = String(oid === member.id ? member.name : ((await db.from("team_members").select("name").eq("id", oid).maybeSingle()).data?.name || member.name)).split(/\s+/)[0];
    const { error: te } = await db.from("lead_transfers").insert({ lead_id: id, from_member: oid, to_member: to, reason, note: note || null });
    if (te) return NextResponse.json({ ok: false, error: te.message }, { status: 500 });
    const stamp = now.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
    const line = `[${stamp}] ➡️ ${fromName} → ${t.name} : ${TRANSFER_REASONS[reason].label}${note ? ` – ${note}` : ""}`;
    const { error } = await db.from("leads").update({ assigned_to: String(to), historique: `${lead.historique ? lead.historique + "\n" : ""}${line}`, operateur: member.name, updated_at: now.toISOString() }).eq("id", id);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    await logActivity(member.id, "lead_transfer", id, { to, to_name: t.name, reason, note: note || undefined });
    return NextResponse.json({ ok: true, to: t.name });
  }

  // « ✉️ Contacter » : mail / SMS / WhatsApp à partir d'un modèle (lib/crm-templates.ts), garde-fous dans lib/crm-contact.ts.
  if (b.action === "contact_templates" || b.action === "contact_send") {
    if (!hasCrm) return NextResponse.json({ ok: false, error: "Section « Mes clients » non ouverte." }, { status: 403 });
    const m = member as Parameters<typeof contactSend>[1];
    if (b.action === "contact_templates") return NextResponse.json({ ok: true, ...(await contactState(db, m, lead)) });
    const r = await contactSend(db, m, lead, { channel: b.channel, template: b.template, at: b.at });
    return NextResponse.json(r.body, { status: r.status });
  }

  // « 💬 Conversation WhatsApp (numéro NeoDrive) » : fil, message libre (24 h), message d'ouverture, rendre la main à l'agent IA (lib/crm-wa-chat.ts).
  if (b.action === "wa_chat" || b.action === "wa_chat_send" || b.action === "wa_chat_resume") {
    if (!hasCrm) return NextResponse.json({ ok: false, error: "Section « Mes clients » non ouverte." }, { status: 403 });
    const m = member as Parameters<typeof waChatSend>[1];
    if (b.action === "wa_chat") { const st = await waChatState(db, m, lead); for (const it of st.items || []) if (it.from === "equipe") it.who = sc(it.who); return NextResponse.json({ ok: true, ...st }); }
    const r = b.action === "wa_chat_send" ? await waChatSend(db, m, lead, { kind: b.kind, text: b.text }) : await waChatResume(db, m, lead);
    return NextResponse.json(r.body, { status: r.status });
  }

  // Qualification rapide (quelques touches) : une case à la fois.
  if (b.action === "qualif") {
    const field = String(b.field || ""); const value = String(b.value || "");
    if (!isQualifValue(field, value)) return NextResponse.json({ ok: false, error: "Choix inconnu." }, { status: 400 });
    const q: Qualif = { ...((lead.qualif || {}) as Qualif), at: now.toISOString(), by: member.name };
    if (value) (q as Record<string, unknown>)[field] = value; else delete (q as Record<string, unknown>)[field];
    const was = Boolean(q.non_solvable); q.non_solvable = isNonSolvable(q);
    if (q.non_solvable && !was) q.non_solvable_at = now.toISOString();
    if (!q.non_solvable) q.non_solvable_at = null;
    // Sans budget : sorti de la liste d'appels (relance à 3 mois) ; budget revenu : remis dans la liste dès demain.
    const patch: Record<string, unknown> = { qualif: q, updated_at: now.toISOString() };
    if (q.non_solvable && !was) patch.next_followup_at = new Date(now.getTime() + 90 * 86400e3).toISOString();
    if (!q.non_solvable && was) patch.next_followup_at = defaultNext("Injoignable", now);
    const { error } = await db.from("leads").update(patch).eq("id", id);
    if (error) return NextResponse.json({ ok: false, error: `Pas enregistré : ${error.message}` }, { status: 500 });
    await logActivity(member.id, "qualif", id, { field, value });
    return NextResponse.json({ ok: true, qualif: q, rappel: patch.next_followup_at ?? lead.next_followup_at });
  }

  // Numéro copié (pour appeler depuis QuickTalk) : tracé.
  if (b.action === "copy_number") { await logActivity(member.id, "copy_number", id); return NextResponse.json({ ok: true }); }

  // « 📩 Messages types » : textes fixes envoyés par le serveur (garde-fous dans lib/equipe-crm.ts), jamais de texte libre.
  if (b.action === "message_type_state") return NextResponse.json({ ok: true, ...(await messageTypeState(db, lead, member.id)) });
  if (b.action === "message_type") { const r = await sendMessageType(db, member, lead, b); return NextResponse.json(r.body, { status: r.status }); }

  // « 📅 À rappeler » (carte, fiche, agenda) : date du prochain rappel (ou effacée) + ligne dans l'historique. Le client apparaît dans l'agenda et « À rappeler aujourd'hui ».
  if (b.action === "rappel") {
    if (!hasCrm) return NextResponse.json({ ok: false, error: "Section « Mes clients » non ouverte." }, { status: 403 });
    const s = String(b.at || "");
    const at = s ? (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s) ? new Date(s) : null) : null;
    if (s && (!at || isNaN(at.getTime()) || at.getTime() < Date.now() - 86400e3 || at.getTime() > Date.now() + 366 * 86400e3)) return NextResponse.json({ ok: false, error: "Date de rappel invalide." }, { status: 400 });
    const note = clean(b.note, 500);
    const stamp = now.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
    // Même format que « Ajouter une info » / compte rendu : « … – 📅 À rappeler : note (rappel jj/mm/aaaa hh:mm) ».
    const when = at ? at.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" }) : "";
    const line = `[${stamp}] ${member.name} – 📅 ${at ? "À rappeler" : "Rappel retiré"}${note ? ` : ${note}` : ""}${at ? ` (rappel ${when})` : ""}`;
    const { error } = await db.from("leads").update({ next_followup_at: at ? at.toISOString() : null, historique: `${lead.historique ? lead.historique + "\n" : ""}${line}`, operateur: member.name, updated_at: now.toISOString() }).eq("id", id);
    if (error) return NextResponse.json({ ok: false, error: `Rappel non enregistré : ${error.message}` }, { status: 500 });
    await logActivity(member.id, "rappel_set", id, { at: at ? at.toISOString() : null, note: note || undefined });
    return NextResponse.json({ ok: true, line, rappel: at ? at.toISOString() : null });
  }

  // Commentaire libre sur la fiche, sans résultat d'appel.
  if (b.action === "note") {
    const note = clean(b.note, 1500); if (note.length < 3) return NextResponse.json({ ok: false, error: "Commentaire vide." }, { status: 400 });
    const next = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(b.next || "")) ? new Date(String(b.next)).toISOString() : undefined;
    const stamp = now.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
    const line = `[${stamp}] ${member.name} – 📝 ${note}${next ? ` (rappel ${new Date(next).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })})` : ""}`;
    await db.from("leads").update({ historique: `${lead.historique ? lead.historique + "\n" : ""}${line}`, operateur: member.name, updated_at: now.toISOString(), ...(next ? { next_followup_at: next } : {}) }).eq("id", id);
    await logActivity(member.id, "note", id, { note });
    return NextResponse.json({ ok: true, line });
  }

  if (b.action === "call") {
    await applyStoredSecrets(); await logActivity(member.id, "call", id);
    const key = process.env.RINGOVER_API_KEY; const to = "+" + normalizePhone(lead.telephone);
    // Avec une clé Ringover : la plateforme lance l'appel depuis la ligne du membre, le numéro reste masqué.
    if (key && member.ringover_number) {
      const r = await fetch("https://public-api.ringover.com/v2/callback", { method: "POST", headers: { Authorization: key, "Content-Type": "application/json" }, body: JSON.stringify({ from_number: Number(String(member.ringover_number).replace(/\D/g, "")), to_number: Number(to.replace(/\D/g, "")), timeout: 30, device: "ALL" }) }).catch(() => null);
      if (r?.ok) return NextResponse.json({ ok: true, mode: "ringover", message: "Appel lancé : décrochez sur Ringover." });
    }
    // Sinon : lien d'appel direct (ouvert par Ringover ou le téléphone) ; le numéro n'est pas affiché à l'écran.
    return NextResponse.json({ ok: true, mode: "lien", href: `tel:${to}` });
  }

  if (b.action === "call_result") {
    const result = String(b.result || ""); if (!(CALL_RESULTS as readonly string[]).includes(result)) return NextResponse.json({ ok: false, error: "Choisissez un résultat." }, { status: 400 });
    const note = clean(b.note, 1500);
    // Un commentaire à chaque appel : court si le client n'a pas répondu, détaillé sinon.
    // Seuils abaissés le 15/12 (les comptes rendus d'Adam ne passaient pas) : 3 caractères sans réponse, 10 si le client a été joint.
    // La règle de paie (échange = 30 caractères, lib/team-pay-server.ts) ne change pas : l'écran l'indique au membre.
    if (["Injoignable", "Messagerie", "Mauvais numéro"].includes(result) && note.trim().length < 3) return NextResponse.json({ ok: false, error: "Ajoutez un commentaire, même court (ex. : « sonne dans le vide », « messagerie, message laissé »)." }, { status: 400 });
    if (result === "Réservation" && note.trim().length < 15) return NextResponse.json({ ok: false, error: "Réservation / confirmation : décrivez ce qui s'est dit (15 caractères au moins) : modèle, couleur, date, paiement… C'est ce qui vous attribue la vente." }, { status: 400 });
    if (!["Injoignable", "Messagerie", "Mauvais numéro"].includes(result) && note.trim().length < 10) return NextResponse.json({ ok: false, error: "Écrivez au moins une courte phrase (10 caractères) : ce que le client a dit, la suite prévue." }, { status: 400 });
    const chosen = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(b.next || "")) ? new Date(String(b.next)).toISOString() : null;
    const next = chosen || (isNonSolvable(lead.qualif as Qualif | null) ? null : defaultNext(result, now));
    const stamp = now.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
    const line = `[${stamp}] ${member.name} – ${result}${note ? ` : ${note}` : ""}${next ? ` (rappel ${new Date(next).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })})` : ""}`;
    const statut = STATUT[result] || (lead.statut === "Nouveau" ? "Contacté" : lead.statut);
    const historique = `${lead.historique ? lead.historique + "\n" : ""}${line}`;
    // Le compte rendu est aussi ajouté aux notes de la fiche (visibles dans la gestion du fondateur).
    const notes = `${lead.notes ? String(lead.notes) + "\n" : ""}${line}`.slice(-8000);
    const { error: ue } = await db.from("leads").update({ historique, notes, statut, phase: result, operateur: member.name, last_contact_at: now.toISOString(), next_followup_at: next, urgent_at: null, updated_at: now.toISOString() }).eq("id", id);
    if (ue) return NextResponse.json({ ok: false, error: `Enregistrement impossible : ${ue.message}. Réessayez.` }, { status: 500 });
    const { error: ae } = await db.from("team_activity").insert({ member_id: member.id, action: "call_result", lead_id: id, detail: { result, note, next, temp: lead.temperature || null } });
    if (ae) return NextResponse.json({ ok: false, error: `Compte rendu noté sur la fiche, mais pas dans le suivi : ${ae.message}.` }, { status: 500 });
    return NextResponse.json({ ok: true, line, statut, phase: result, rappel: next });
  }

  // Confirmation ferme d'une réservation existante (art. 7.3) : 3 questions, toutes à « oui » pour confirmer.
  if (b.action === "confirm_reservation") {
    const rid = Number(b.reservation_id);
    const { data: r } = await db.from("reservations").select("id,statut,modele,total,notes,lead_id").eq("id", rid).maybeSingle();
    if (!r || Number(r.lead_id) !== id) return NextResponse.json({ ok: false, error: "Réservation introuvable pour ce client." }, { status: 404 });
    if (!(OPEN_RES as string[]).includes(r.statut)) return NextResponse.json({ ok: false, error: `Cette réservation est « ${r.statut} » : plus rien à confirmer.` }, { status: 409 });
    const a = (b.answers || {}) as Record<string, unknown>;
    const answers = Object.fromEntries(CONFIRM_QUESTIONS.map(q => [q.key, a[q.key] === true ? true : a[q.key] === false ? false : null]));
    if (Object.values(answers).some(v => v === null)) return NextResponse.json({ ok: false, error: "Répondez aux 3 questions." }, { status: 400 });
    const ok = Object.values(answers).every(Boolean);
    const note = clean(b.note, 500);
    const stamp = now.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
    const no = CONFIRM_QUESTIONS.filter(q => !answers[q.key]).map(q => q.short);
    const txt = ok ? `✅ Confirmation ferme par ${member.name} : modèle et prix total confirmés${r.total ? ` (${Math.round(Number(r.total)).toLocaleString("fr-FR")} €)` : ""}, client présent et payeur, paiement prêt (banque prévenue)` : `⚠️ Confirmation refusée par ${member.name} : hésitation, ne pas planifier (non : ${no.join(", ")})`;
    const line = `[${stamp}] ${txt}${note ? ` – ${note}` : ""}`;
    const at = now.toISOString();
    const patch: Record<string, unknown> = { notes: [r.notes, `💬 ${stamp} : ${txt}${note ? ` – ${note}` : ""}`].filter(Boolean).join("\n"), updated_at: at };
    if (ok && r.statut === "Nouvelle") patch.statut = "Confirmée";
    const { error } = await db.from("reservations").update(patch).eq("id", rid);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    await db.from("leads").update({ historique: `${lead.historique ? lead.historique + "\n" : ""}${line}`, last_contact_at: at, operateur: member.name, updated_at: at }).eq("id", id);
    await logActivity(member.id, ok ? "reservation_confirmed" : "confirmation_refused", id, { reservation_id: rid, answers, note: note || undefined });
    return NextResponse.json({ ok: true, confirmed: ok });
  }

  if (b.action === "draft") {
    await applyStoredSecrets();
    const { data: messages } = await db.from("crm_messages").select("*").eq("lead_id", id).order("created_at", { ascending: true }).limit(30);
    const text = await generateCommercialReply(lead, "", messages || []).catch(() => "");
    return NextResponse.json({ ok: true, text });
  }

  // Ancienne réponse WhatsApp de la fiche : passe désormais par les mêmes règles que « 💬 Conversation WhatsApp » (numéro NeoDrive, 24 h, mots interdits).
  if (b.action === "whatsapp") {
    const r = await waChatSend(db, member as Parameters<typeof waChatSend>[1], lead, { kind: "text", text: b.text });
    return NextResponse.json(r.body, { status: r.status });
  }

  return NextResponse.json({ ok: false, error: "Action inconnue" }, { status: 400 });
}

/** Rapport de fin de journée (texte libre) : PUT { body }. Ancienne voie, gardée ; l'écran utilise l'action « send_message ». */
export async function PUT(req: Request) {
  const ctx = await teamSession(req); if (!ctx) return deny();
  const b = (String(req.headers.get("content-type") || "").includes("multipart/form-data") ? await formBody(req) : await req.json().catch(() => ({}))) as Record<string, any>;
  const body = clean(b.body, 4000); if (body.length < 10) return NextResponse.json({ ok: false, error: "Écrivez quelques lignes sur votre journée." }, { status: 400 });
  await ctx.db.from("team_reports").insert({ member_id: ctx.member.id, body });
  await ctx.db.from("team_messages").insert({ member_id: Number((ctx.member as { view_as?: number | null }).view_as || ctx.member.id), direction: "membre", kind: "rapport", body });
  await logActivity(ctx.member.id, "report");
  return NextResponse.json({ ok: true });
}

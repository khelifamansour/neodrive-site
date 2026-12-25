import { NextResponse } from "next/server";
import { authorizeSection, logSection, type Access } from "../../../lib/access";
import { applyStoredSecrets } from "../../../lib/integrations";
import { roleLabel } from "../../../lib/team-anon";
import { crmDatabase, normalizePhone } from "../../../lib/crm-agent";
import { brevoReady, marketingEmailGate, sendEmail, OWNER_EMAIL } from "../../../lib/brevo";
import { departmentFromPostalCode } from "../../../lib/neodrive-pricing";
import {
  CALL_AFTER_MAIL_DAYS, CLOSED_STATUSES, FOLLOW_STATUSES, MAIL_STATUS, MEMBER_DAILY_EMAILS, QUALIF_FIELDS, QUALIF_STATUS, POOL_ALERT, RECENT_DAYS, RELANCE_AFTER_DAYS, RESULTS, WEEKLY_SIZE,
  buildEmail, isParked, competitorReason, fold, isResult, isoWeek, prospectScore, type EmailTemplate, type Prospect,
} from "../../../lib/prospection";

/**
 * Prospection revendeurs (/prospection). POST { passcode?, action, ... }.
 * Membre : cookie d'équipe + section « prospection » ; ne voit que les prospects de ses listes.
 * Fondateur : code principal ; voit tout (vue d'ensemble, ajout, import CSV, concurrents).
 * Tables : supabase/sql/2026-12-07-prospection-revendeurs.sql.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Db = ReturnType<typeof crmDatabase>;
type Body = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Assignment = { id: number; member_id: number; prospect_id: number; week: string; origin: string; rank: number | null; assigned_at: string };
type EmailRow = { id: number; prospect_id: number; member_id: number | null; actor: string; template: string; to_email: string; subject: string; sent_at: string };

const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const clean = (v: unknown, n = 300) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);
const validEmail = (e: unknown) => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(String(e || "").trim());
const parisDayStart = (d = new Date()) => { const p = new Date(d.toLocaleString("en-US", { timeZone: "Europe/Paris" })); const off = d.getTime() - p.getTime(); p.setHours(0, 0, 0, 0); return new Date(p.getTime() + off); };
const stamp = () => new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
const actorOf = (a: Access) => a.who === "owner" ? { actor: "Mansour", member_id: null as number | null } : { actor: a.member.name, member_id: a.member.id };

async function must<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>) {
  const { data, error } = await p; if (error) throw new Error(error.message); return data as T;
}

/* ───────────── Liste de la semaine ───────────── */

/** Prépare la liste de la semaine d'un membre si elle n'existe pas : ses suivis en cours d'abord, puis les meilleurs prospects libres. */
async function ensureWeek(db: Db, memberId: number, week = isoWeek()) {
  // Les prospects reçus en « transfert » (qualifiés par un collègue) ne comptent pas : la liste de la semaine est quand même préparée.
  const { count } = await db.from("pro_prospect_assignments").select("id", { count: "exact", head: true }).eq("member_id", memberId).eq("week", week).neq("origin", "transfert");
  if (count) return 0;
  const [all, assigns] = await Promise.all([
    must<Prospect[]>(db.from("pro_prospects").select("*")),
    must<Assignment[]>(db.from("pro_prospect_assignments").select("*").order("assigned_at", { ascending: true })),
  ]);
  // Dernier membre qui a eu chaque prospect ; prospects déjà pris cette semaine.
  const owner = new Map<number, number>(); const takenThisWeek = new Set<number>();
  for (const a of assigns) { owner.set(a.prospect_id, a.member_id); if (a.week === week) takenThisWeek.add(a.prospect_id); }
  const now = Date.now(); const weekEnd = now + 7 * 86400e3;

  // Détection des concurrents (prospects ajoutés ou notes modifiées depuis) : marqués et jamais listés.
  const flagged: Prospect[] = [];
  for (const p of all) if (!p.competitor && !p.competitor_checked) { const r = competitorReason(p); if (r) { p.competitor = true; p.competitor_reason = r; flagged.push(p); } }
  for (const p of flagged) await db.from("pro_prospects").update({ competitor: true, competitor_reason: p.competitor_reason, ...(p.status === "à qualifier" ? { status: "concurrent" } : {}), updated_at: new Date().toISOString() }).eq("id", p.id);

  // Sans téléphone ni e-mail : listés en dernier (score bas), le membre retrouve le numéro avec « Carte et avis » et le complète.
  const open = all.filter(p => !p.competitor && !CLOSED_STATUSES.includes(String(p.status || "")) && !isParked(p.status) && !takenThisWeek.has(p.id));
  const follow = open.filter(p => owner.get(p.id) === memberId && FOLLOW_STATUSES.includes(String(p.status || "")))
    .sort((a, b) => new Date(a.next_action_at || 0).getTime() - new Date(b.next_action_at || 0).getTime()).slice(0, WEEKLY_SIZE);
  const followIds = new Set(follow.map(p => p.id));
  // « Le mail d'abord, l'appel ensuite » : ceux qui ont reçu le mail de campagne il y a au moins CALL_AFTER_MAIL_DAYS jours, avec un téléphone,
  // passent avant les nouveaux. L'appel s'ouvre sur ce mail (phrase affichée sur la fiche).
  const mailed = open.filter(p => p.status === MAIL_STATUS && p.phone && p.contacted_at && !followIds.has(p.id) && !owner.has(p.id)
    && now - new Date(p.contacted_at).getTime() >= CALL_AFTER_MAIL_DAYS * 86400e3)
    .sort((a, b) => prospectScore(b, now) - prospectScore(a, now)).slice(0, Math.max(0, WEEKLY_SIZE - follow.length));
  for (const p of mailed) followIds.add(p.id);
  const fresh = open.filter(p => !followIds.has(p.id) && p.status !== MAIL_STATUS
    && !(owner.has(p.id) && owner.get(p.id) !== memberId && FOLLOW_STATUSES.includes(String(p.status || ""))) // suivi par quelqu'un d'autre
    && (!p.contacted_at || now - new Date(p.contacted_at).getTime() > RECENT_DAYS * 86400e3 || (p.next_action_at && new Date(p.next_action_at).getTime() <= weekEnd)))
    .sort((a, b) => prospectScore(b, now) - prospectScore(a, now)).slice(0, Math.max(0, WEEKLY_SIZE - follow.length - mailed.length));
  const rows = [...follow.map(p => ({ p, origin: "suivi" })), ...mailed.map(p => ({ p, origin: "nouveau" })), ...fresh.map(p => ({ p, origin: "nouveau" }))]
    .map(({ p, origin }, i) => ({ member_id: memberId, prospect_id: p.id, week, origin, rank: p.status === QUALIF_STATUS ? 0 : i + 1 }));
  if (rows.length) await must(db.from("pro_prospect_assignments").upsert(rows, { onConflict: "week,prospect_id", ignoreDuplicates: true }).select("id"));
  return rows.length;
}

async function emailsOf(db: Db, ids: number[]) {
  if (!ids.length) return [] as EmailRow[];
  return must<EmailRow[]>(db.from("pro_prospect_emails").select("*").in("prospect_id", ids));
}
async function memberEmailsToday(db: Db, memberId: number) {
  const { count } = await db.from("pro_prospect_emails").select("id", { count: "exact", head: true }).eq("member_id", memberId).gte("sent_at", parisDayStart().toISOString());
  return count || 0;
}
const emailState = (emails: EmailRow[], id: number, p?: Pick<Prospect, "status" | "contacted_at">) => {
  const rec = emails.find(e => e.prospect_id === id && e.template === "presentation"); const rel = emails.find(e => e.prospect_id === id && e.template === "relance");
  const pres = rec || (p && p.status === MAIL_STATUS && p.contacted_at ? { sent_at: p.contacted_at } : undefined);
  return { presentation: pres?.sent_at || null, relance: rel?.sent_at || null, relanceFrom: pres ? new Date(new Date(pres.sent_at).getTime() + RELANCE_AFTER_DAYS * 86400e3).toISOString() : null };
};

async function weekList(db: Db, memberId: number, week = isoWeek()) {
  const as = await must<Assignment[]>(db.from("pro_prospect_assignments").select("*").eq("member_id", memberId).eq("week", week).order("rank", { ascending: true }));
  const ids = as.map(a => a.prospect_id);
  const [ps, emails] = await Promise.all([ids.length ? must<Prospect[]>(db.from("pro_prospects").select("*").in("id", ids)) : Promise.resolve([] as Prospect[]), emailsOf(db, ids)]);
  const byId = new Map(ps.map(p => [p.id, p]));
  // « Qualifié par … » : dernière passation (action « transfert ») de chaque prospect.
  // Chaque membre travaille séparément : un collègue n'est jamais nommé, il apparaît par sa fonction (« la logistique », « le service client »).
  const { data: team } = await db.from("team_members").select("name,role");
  const fn = new Map<string, string>(); for (const m of team || []) { const f = String(m.name || "").trim().split(/\s+/)[0].toLowerCase(); if (f && f !== "mansour") fn.set(f, roleLabel(m.role).toLowerCase()); }
  const byFn = (actor: unknown) => { const f = String(actor || "").trim().split(/\s+/)[0]; const l = fn.get(f.toLowerCase()); return l ? (/^(vente|livraison)/.test(l) ? `la ${l}` : l === "équipe" ? "l'équipe" : `le service ${l.replace(/^service /, "")}`.replace("le service logistique", "la logistique")) : f; };
  const qual = new Map<number, { by: string; note: string | null; at: string }>();
  if (ids.length) for (const t of await must<{ prospect_id: number; actor: string; note: string | null; created_at: string }[]>(db.from("pro_prospect_actions").select("prospect_id,actor,note,created_at").in("prospect_id", ids).eq("action", "transfert").order("created_at", { ascending: false })))
    if (!qual.has(t.prospect_id)) qual.set(t.prospect_id, { by: byFn(t.actor), note: t.note, at: t.created_at });
  return as.filter(a => byId.has(a.prospect_id) && !byId.get(a.prospect_id)!.competitor).map(a => ({ ...byId.get(a.prospect_id)!, origin: a.origin, assigned_at: a.assigned_at, emails: emailState(emails, a.prospect_id, byId.get(a.prospect_id)), qualified: qual.get(a.prospect_id) || null }))
    .sort((x, y) => Number(y.origin === "transfert") - Number(x.origin === "transfert"));
}

/** Membres à qui passer un prospect qualifié : actifs, section « prospection », ni livreur ni compte de test, mission commencée. */
async function proTargets(db: Db, selfId: number) {
  const today = new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
  const ms = await must<{ id: number; name: string; role: string; sections: string[] | null; active: boolean; revoked_at: string | null; start_date: string | null; is_test: boolean | null; view_as: number | null }[]>(db.from("team_members").select("id,name,role,sections,active,revoked_at,start_date,is_test,view_as"));
  return ms.filter(m => m.active && !m.revoked_at && (m.sections || []).includes("prospection") && m.role !== "livreur" && !m.is_test && !m.view_as && !/test/i.test(m.name) && Number(m.id) !== selfId && (!m.start_date || String(m.start_date).slice(0, 10) <= today))
    .map(m => ({ id: Number(m.id), name: String(m.name || "").split(/\s+/)[0], role: m.role }));
}

/* ───────────── Entrée ───────────── */

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Body;
  const who = await authorizeSection(req, b.passcode, "prospection");
  if (!who) return fail("Non connecté", 401);
  const db = crmDatabase();
  try {
    if (b.action === "me") {
      if (who.who === "owner") return NextResponse.json({ ok: true, me: { who: "owner", name: "Mansour" } });
      await ensureWeek(db, who.member.id);
      const [list, sentToday, targets] = await Promise.all([weekList(db, who.member.id), memberEmailsToday(db, who.member.id), proTargets(db, who.member.id)]);
      const weekStart = new Date(Date.now() - ((new Date().getDay() + 6) % 7) * 86400e3); weekStart.setHours(0, 0, 0, 0);
      const handed = await must<{ prospect_id: number; note: string | null; created_at: string }[]>(db.from("pro_prospect_actions").select("prospect_id,note,created_at").eq("member_id", who.member.id).eq("action", "transfert").gte("created_at", weekStart.toISOString()).order("created_at", { ascending: false }).limit(50));
      return NextResponse.json({ ok: true, me: { who: "member", name: who.member.name }, week: isoWeek(), list, emailsToday: sentToday, emailsMax: MEMBER_DAILY_EMAILS, targets, handed: handed.length });
    }
    if (who.who === "owner") { const r = await ownerAction(db, b); if (r) return r; }
    return await prospectAction(db, b, who, req);
  } catch (e) {
    console.error("[PROSPECTION]", e);
    return fail((e as Error).message || "Erreur serveur", 500);
  }
}

/** Actions sur un prospect (membre : seulement ceux de ses listes ; fondateur : tous). */
async function prospectAction(db: Db, b: Body, who: Access, req: Request) {
  void req;
  const id = Number(b.id) || 0; if (!id) return fail("Prospect manquant.");
  const p = await must<Prospect | null>(db.from("pro_prospects").select("*").eq("id", id).maybeSingle());
  if (!p) return fail("Prospect introuvable.", 404);
  if (who.who === "member") {
    const { count } = await db.from("pro_prospect_assignments").select("id", { count: "exact", head: true }).eq("member_id", who.member.id).eq("prospect_id", id);
    if (!count) return fail("Ce prospect n'est pas dans votre liste.", 403);
    if (p.competitor) return fail("Prospect retiré (concurrent).", 403);
  }
  const { actor, member_id } = actorOf(who);
  const at = new Date().toISOString();
  const history = (action: string, extra: { result?: string | null; note?: string | null; next_action_at?: string | null } = {}) => must(db.from("pro_prospect_actions").insert({ prospect_id: id, member_id, actor, action, ...extra }).select("id"));
  const appendNote = (line: string) => (p.notes ? `${p.notes}\n` : "") + `[${stamp()} ${actor}] ${line}`;

  if (b.action === "history") {
    const [acts, emails] = await Promise.all([must(db.from("pro_prospect_actions").select("actor,action,result,note,next_action_at,created_at").eq("prospect_id", id).order("created_at", { ascending: false }).limit(50)), emailsOf(db, [id])]);
    return NextResponse.json({ ok: true, actions: acts, emails: emails.map(e => ({ template: e.template, actor: e.actor, to_email: e.to_email, sent_at: e.sent_at })) });
  }

  // « ➡️ Passer à Chakib » : fiche de qualification obligatoire (avis, ancienneté, décideur, intérêt), statut « qualifié »,
  // et le prospect passe en tête de la liste de la semaine du destinataire (origine « transfert »).
  if (b.action === "transfer") {
    if (who.who !== "member") return fail("Réservé aux membres de l'équipe.");
    const q = (b.qualif || {}) as Record<string, unknown>;
    const parts = QUALIF_FIELDS.map(f => ({ ...f, v: clean(q[f.key], 300) }));
    const miss = parts.find(f => f.v.length < 3);
    if (miss) return fail(`Fiche de qualification : complétez « ${miss.label} ».`);
    const to = Number(b.to) || 0;
    const t = (await proTargets(db, who.member.id)).find(x => x.id === to);
    if (!t) return fail("Ce membre ne peut pas recevoir de prospect pour l'instant.");
    const extra = clean(b.note, 600);
    const note = `${parts.map(f => `${f.label} : ${f.v}`).join(" · ")}${extra ? ` · Note : ${extra}` : ""}`;
    const week = isoWeek();
    const { data: cur } = await db.from("pro_prospect_assignments").select("id").eq("week", week).eq("prospect_id", id).maybeSingle();
    if (cur) await must(db.from("pro_prospect_assignments").update({ member_id: to, origin: "transfert", rank: 0, assigned_at: at }).eq("id", cur.id).select("id"));
    else await must(db.from("pro_prospect_assignments").insert({ member_id: to, prospect_id: id, week, origin: "transfert", rank: 0 }).select("id"));
    await must(db.from("pro_prospects").update({ status: QUALIF_STATUS, next_action_at: at, updated_at: at, notes: appendNote(`✅ Qualifié, passé à ${t.name} : ${note}`) }).eq("id", id).select("id"));
    await history("transfert", { result: `→ ${t.name}`, note, next_action_at: at });
    await logSection(who, "pro_transfer", { prospect_id: id, to, to_name: t.name });
    return NextResponse.json({ ok: true, message: `✅ Prospect qualifié et passé à ${t.name} : il est en tête de sa liste de la semaine.` });
  }

  if (b.action === "call") {
    await history("appel");
    await logSection(who, "pro_call", { prospect_id: id });
    const to = normalizePhone(p.phone); if (!to) return fail("Numéro de téléphone manquant ou invalide.");
    if (who.who === "member" && who.member.ringover_number) {
      await applyStoredSecrets();
      const key = process.env.RINGOVER_API_KEY;
      if (key) {
        const r = await fetch("https://public-api.ringover.com/v2/callback", { method: "POST", headers: { Authorization: key, "Content-Type": "application/json" }, body: JSON.stringify({ from_number: Number(String(who.member.ringover_number).replace(/\D/g, "")), to_number: Number(to), timeout: 30, device: "ALL" }) }).catch(() => null);
        if (r?.ok) return NextResponse.json({ ok: true, mode: "ringover", message: "Appel lancé : décrochez sur Ringover." });
      }
    }
    return NextResponse.json({ ok: true, mode: "lien", href: `tel:+${to}` });
  }

  if (b.action === "result") {
    const result = String(b.result || ""); if (!isResult(result)) return fail("Choisissez un résultat.");
    const def = RESULTS[result]; const note = clean(b.note, 1500);
    let next: string | null = null;
    if (/^\d{4}-\d{2}-\d{2}/.test(String(b.next || ""))) { const d = new Date(String(b.next).length === 10 ? `${b.next}T09:00:00+01:00` : String(b.next)); if (!isNaN(d.getTime())) next = d.toISOString(); }
    if (def.needsDate && !next) return fail("Choisissez la date du rappel.");
    if (!next && def.nextDays) next = new Date(Date.now() + def.nextDays * 86400e3).toISOString();
    if (def.final) next = null;
    await must(db.from("pro_prospects").update({ status: result, last_result: result, contacted_at: at, next_action_at: next, updated_at: at, ...(note ? { notes: appendNote(`${result} : ${note}`) } : {}) }).eq("id", id).select("id"));
    await history("résultat", { result, note: note || null, next_action_at: next });
    await logSection(who, "pro_result", { prospect_id: id, result });
    return NextResponse.json({ ok: true });
  }

  if (b.action === "note") {
    const note = clean(b.note, 1500); if (note.length < 2) return fail("Note vide.");
    let next: string | null | undefined;
    if (/^\d{4}-\d{2}-\d{2}/.test(String(b.next || ""))) { const d = new Date(String(b.next).length === 10 ? `${b.next}T09:00:00+01:00` : String(b.next)); if (!isNaN(d.getTime())) next = d.toISOString(); }
    await must(db.from("pro_prospects").update({ notes: appendNote(note), updated_at: at, ...(next ? { next_action_at: next } : {}) }).eq("id", id).select("id"));
    await history("note", { note, next_action_at: next || null });
    return NextResponse.json({ ok: true });
  }

  if (b.action === "contact") {
    const phone = clean(b.phone, 30); const email = String(b.email || "").trim().toLowerCase();
    if (phone && normalizePhone(phone).length < 9) return fail("Numéro de téléphone invalide.");
    if (email && !validEmail(email)) return fail("Adresse e-mail invalide.");
    if (!phone && !email) return fail("Indiquez un téléphone ou un e-mail.");
    await must(db.from("pro_prospects").update({ ...(phone ? { phone } : {}), ...(email ? { email } : {}), updated_at: at }).eq("id", id).select("id"));
    await history("coordonnées", { note: [phone && `tél. ${phone}`, email && `e-mail ${email}`].filter(Boolean).join(", ") });
    return NextResponse.json({ ok: true, message: "✅ Coordonnées enregistrées." });
  }

  if (b.action === "next") {
    const d = new Date(String(b.next || "").length === 10 ? `${b.next}T09:00:00+01:00` : String(b.next || ""));
    if (isNaN(d.getTime())) return fail("Date invalide.");
    await must(db.from("pro_prospects").update({ next_action_at: d.toISOString(), updated_at: at }).eq("id", id).select("id"));
    await history("prochaine action", { next_action_at: d.toISOString() });
    return NextResponse.json({ ok: true });
  }

  if (b.action === "preview" || b.action === "email") {
    const template = String(b.template) as EmailTemplate;
    if (template !== "presentation" && template !== "relance") return fail("Modèle inconnu.");
    const to = String(p.email || "").trim().toLowerCase();
    if (!validEmail(to)) return fail("Ce prospect n'a pas d'adresse e-mail valide.");
    const emails = await emailsOf(db, [id]);
    if (emails.some(e => e.template === template)) return fail("Ce modèle a déjà été envoyé à ce prospect.");
    // Le mail de campagne (statut « contacté (mail marge) ») vaut présentation : pas de second envoi, et la relance part de sa date.
    const pres = emails.find(e => e.template === "presentation") || (p.status === MAIL_STATUS && p.contacted_at ? { sent_at: p.contacted_at } : undefined);
    if (template === "presentation" && pres) return fail("La présentation a déjà été envoyée à ce prospect.");
    if (template === "relance") {
      if (!pres) return fail("Envoyez d'abord la présentation.");
      if (Date.now() - new Date(pres.sent_at).getTime() < RELANCE_AFTER_DAYS * 86400e3) return fail(`La relance est possible ${RELANCE_AFTER_DAYS} jours après la présentation (à partir du ${new Date(new Date(pres.sent_at).getTime() + RELANCE_AFTER_DAYS * 86400e3).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}).`);
      if (["pas intéressé", "client"].includes(String(p.status))) return fail("Pas de relance : le prospect a déjà répondu.");
    }
    const mail = buildEmail(template, p, pres?.sent_at, clean(b.intro, 300));
    if (b.action === "preview") return NextResponse.json({ ok: true, to, subject: mail.subject, text: mail.text });

    if (who.who === "member" && (await memberEmailsToday(db, who.member.id)) >= MEMBER_DAILY_EMAILS) return fail(`Limite atteinte : ${MEMBER_DAILY_EMAILS} e-mails de prospection par jour. Reprenez demain.`);
    await applyStoredSecrets();
    if (!brevoReady()) return fail("L'envoi d'e-mails n'est pas disponible pour le moment.");
    // Réserve un créneau : la contrainte unique (prospect, modèle) empêche tout double envoi, même en cas de double clic.
    const { data: claim, error: claimErr } = await db.from("pro_prospect_emails").insert({ prospect_id: id, member_id, actor, template, to_email: to, subject: mail.subject }).select("id").single();
    if (claimErr || !claim) return fail(/duplicate|unique/i.test(claimErr?.message || "") ? "Ce modèle a déjà été envoyé à ce prospect." : claimErr?.message || "Erreur");
    const gate = marketingEmailGate("prospection-revendeurs");
    let messageId: string | null = null;
    try {
      if (!(await gate.take())) { await db.from("pro_prospect_emails").delete().eq("id", claim.id); await gate.finish(); return fail("Quota d'e-mails du jour presque atteint (réserve gardée pour le travail). Réessayez demain."); }
      messageId = await sendEmail(to, p.name, mail.subject, mail.html, undefined, { cc: [OWNER_EMAIL], replyTo: OWNER_EMAIL });
    } catch (e) {
      gate.giveBack(); await gate.finish();
      await db.from("pro_prospect_emails").delete().eq("id", claim.id);
      return fail(`Envoi impossible : ${(e as Error).message}`, 502);
    }
    await gate.finish();
    await db.from("pro_prospect_emails").update({ message_id: messageId }).eq("id", claim.id);
    const follow = template === "presentation" ? new Date(Date.now() + RELANCE_AFTER_DAYS * 86400e3).toISOString() : null;
    await db.from("pro_prospects").update({ contacted_at: at, updated_at: at, ...(p.status === "à qualifier" ? { status: "contacté (e-mail)" } : {}), ...(follow && (!p.next_action_at || new Date(p.next_action_at).getTime() < Date.now()) ? { next_action_at: follow } : {}) }).eq("id", id);
    await history("e-mail", { result: template, note: mail.subject });
    await logSection(who, "pro_email", { prospect_id: id, template });
    return NextResponse.json({ ok: true, message: "✅ E-mail envoyé (copie à Mansour)." });
  }

  return fail("Action inconnue.");
}

/* ───────────── Fondateur ───────────── */

function normKind(v: unknown) {
  const k = fold(v);
  if (!k) return "autre";
  if (/moto|scoot|2 ?roues|cycle/.test(k)) return "moto-scooter";
  if (/multi/.test(k)) return "multimarque";
  if (/^vo$|occasion/.test(k)) return "VO";
  if (/mobil/.test(k)) return "mobilité";
  if (/marchand|negoc/.test(k)) return "marchand";
  if (/reseau|franchis|concession/.test(k)) return "réseau franchise";
  return clean(v, 40);
}
function prospectRow(x: Body) {
  const postal = clean(x.postal_code, 10).replace(/\s/g, "");
  const row = {
    name: clean(x.name, 160), kind: normKind(x.kind), city: clean(x.city, 80) || null, postal_code: postal || null,
    department: postal ? departmentFromPostalCode(postal) : null, phone: clean(x.phone, 30) || null,
    email: validEmail(x.email) ? String(x.email).trim().toLowerCase() : null, website: clean(x.website, 300) || null,
    brand_network: clean(x.brand_network, 80) || null, notes: clean(x.notes, 1500) || null,
    rating: Number(String(x.rating || "").replace(",", ".")) || null, source: clean(x.source, 60) || "ajout manuel", added_by: "Mansour",
  };
  const reason = competitorReason(row);
  return { ...row, competitor: Boolean(reason), competitor_reason: reason, status: reason ? "concurrent" : "à qualifier" };
}

async function ownerAction(db: Db, b: Body) {
  if (b.action === "overview") {
    const week = isoWeek();
    const [ps, assigns, emails, members] = await Promise.all([
      must<Prospect[]>(db.from("pro_prospects").select("*").order("id", { ascending: true })),
      must<Assignment[]>(db.from("pro_prospect_assignments").select("*").order("assigned_at", { ascending: true })),
      must<EmailRow[]>(db.from("pro_prospect_emails").select("*").order("sent_at", { ascending: false })),
      must<{ id: number; name: string; sections: string[] | null; active: boolean }[]>(db.from("team_members").select("id,name,sections,active")),
    ]);
    const acts = await must<{ prospect_id: number; member_id: number | null; actor: string; action: string; result: string | null; created_at: string }[]>(db.from("pro_prospect_actions").select("prospect_id,member_id,actor,action,result,created_at").order("created_at", { ascending: false }).limit(2000));
    const names = new Map(members.map(m => [m.id, m.name]));
    const last = new Map<number, Assignment>(); for (const a of assigns) last.set(a.prospect_id, a);
    const ever = new Set(assigns.map(a => a.prospect_id));
    const open = ps.filter(p => !p.competitor && !CLOSED_STATUSES.includes(String(p.status || "")));
    const pool = { total: ps.length, competitors: ps.filter(p => p.competitor).length, open: open.length, unassigned: open.filter(p => !ever.has(p.id)).length, withEmail: open.filter(p => validEmail(p.email)).length, alert: POOL_ALERT };
    const dayStart = parisDayStart().getTime();
    const team = members.filter(m => (m.sections || []).includes("prospection")).map(m => {
      const mine = assigns.filter(a => a.member_id === m.id && a.week === week);
      const myActs = acts.filter(a => a.member_id === m.id && a.action === "résultat");
      const byResult: Record<string, number> = {}; for (const a of myActs) byResult[a.result || "?"] = (byResult[a.result || "?"] || 0) + 1;
      const myEmails = emails.filter(e => e.member_id === m.id);
      const treated = mine.filter(a => { const p = ps.find(x => x.id === a.prospect_id); return p?.contacted_at && new Date(p.contacted_at) >= new Date(a.assigned_at); }).length;
      return { id: m.id, name: m.name, active: m.active, week: mine.length, treated, byResult, emailsToday: myEmails.filter(e => new Date(e.sent_at).getTime() >= dayStart).length, emailsTotal: myEmails.length, emailsByTemplate: { presentation: myEmails.filter(e => e.template === "presentation").length, relance: myEmails.filter(e => e.template === "relance").length } };
    });
    const list = ps.map(p => { const a = last.get(p.id); return { ...p, assigned: a ? { member: names.get(a.member_id) || `#${a.member_id}`, member_id: a.member_id, week: a.week, current: a.week === week } : null, emails: emailState(emails, p.id, p) }; });
    return NextResponse.json({ ok: true, week, pool, team, prospects: list, emails: emails.slice(0, 60).map(e => ({ ...e, prospect: ps.find(p => p.id === e.prospect_id)?.name || "" })) });
  }

  if (b.action === "add") {
    const row = prospectRow(b);
    if (row.name.length < 2) return fail("Nom manquant.");
    if (!row.phone && !row.email) return fail("Indiquez au moins un téléphone ou un e-mail.");
    const { data, error } = await db.from("pro_prospects").insert(row).select("id").single();
    if (error) return fail(/duplicate|unique/i.test(error.message) ? "Ce prospect existe déjà (même nom et même ville)." : error.message);
    await db.from("pro_prospect_actions").insert({ prospect_id: data.id, actor: "Mansour", action: "ajout", note: row.competitor ? row.competitor_reason : null });
    return NextResponse.json({ ok: true, id: data.id, competitor: row.competitor, reason: row.competitor_reason });
  }

  if (b.action === "import") {
    const lines = String(b.csv || "").replace(/\r/g, "").split("\n").map(l => l.trim()).filter(Boolean).slice(0, 1000);
    if (!lines.length) return fail("Collez au moins une ligne.");
    const sep = lines[0].includes("\t") ? "\t" : (lines[0].split(";").length >= lines[0].split(",").length ? ";" : ",");
    const split = (l: string) => { const out: string[] = []; let cur = ""; let q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out.map(s => s.trim()); };
    let rows = lines.map(split);
    if (/^(name|nom)$/.test(fold(rows[0][0]))) rows = rows.slice(1);
    const cols = ["name", "kind", "city", "postal_code", "phone", "email", "website"];
    const prepared = rows.map(r => prospectRow(Object.fromEntries(cols.map((c, i) => [c, r[i] || ""])) as Body)).map(r => ({ ...r, source: "import CSV" }));
    const valid = prepared.filter(r => r.name.length >= 2 && (r.phone || r.email));
    const seen = new Set<string>(); const uniq = valid.filter(r => { const k = `${fold(r.name)}|${fold(r.city)}`; if (seen.has(k)) return false; seen.add(k); return true; });
    let inserted: { id: number; competitor: boolean }[] = [];
    if (uniq.length) inserted = await must(db.from("pro_prospects").upsert(uniq, { onConflict: "name,city", ignoreDuplicates: true }).select("id,competitor"));
    if (inserted.length) await db.from("pro_prospect_actions").insert(inserted.map(x => ({ prospect_id: x.id, actor: "Mansour", action: "import" })));
    return NextResponse.json({ ok: true, lines: rows.length, inserted: inserted.length, competitors: inserted.filter(x => x.competitor).length, skipped: rows.length - inserted.length });
  }

  if (b.action === "competitor") {
    const id = Number(b.id) || 0; const value = Boolean(b.value);
    const p = await must<Prospect | null>(db.from("pro_prospects").select("id,status").eq("id", id).maybeSingle());
    if (!p) return fail("Prospect introuvable.", 404);
    const status = value && p.status === "à qualifier" ? "concurrent" : !value && p.status === "concurrent" ? "à qualifier" : p.status;
    await must(db.from("pro_prospects").update({ competitor: value, competitor_checked: true, competitor_reason: value ? "Marqué concurrent par le fondateur" : null, status, updated_at: new Date().toISOString() }).eq("id", id).select("id"));
    if (value) await db.from("pro_prospect_assignments").delete().eq("prospect_id", id).eq("week", isoWeek());
    await db.from("pro_prospect_actions").insert({ prospect_id: id, actor: "Mansour", action: value ? "marqué concurrent" : "retiré des concurrents" });
    return NextResponse.json({ ok: true });
  }

  if (b.action === "prepare_week") {
    const mid = Number(b.member_id) || 0;
    const m = await must<{ id: number; sections: string[] | null } | null>(db.from("team_members").select("id,sections").eq("id", mid).maybeSingle());
    if (!m || !(m.sections || []).includes("prospection")) return fail("Ce membre n'a pas la section « prospection ».");
    const n = await ensureWeek(db, mid);
    return NextResponse.json({ ok: true, added: n });
  }

  return null;
}

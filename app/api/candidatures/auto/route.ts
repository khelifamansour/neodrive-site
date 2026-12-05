import { NextResponse } from "next/server";
import { applyStoredSecrets, isAuthorized } from "../../../../lib/integrations";
import { authorizeSection } from "../../../../lib/access";
import { crmDatabase } from "../../../../lib/crm-agent";
import { MESSAGES, backlog, digest, readSettings, recruitTemplateStatus, runAuto, saveSettings, t9, toGsm } from "../../../../lib/recruit-auto";
import { recruiterReply } from "../../../../lib/recruit-agent";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Recrutement automatique (voir lib/recruit-auto.ts).
 * GET : tâche planifiée (CRON_SECRET), toutes les 5 min. ?dry=1 : calcule les décisions et les messages prévus sans rien écrire ni envoyer.
 * PUT : réglages depuis /recrutement-admin (code d'accès, section « recrutement »).
 */
export async function GET(req: Request) {
  if (!isAuthorized(req)) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  await applyStoredSecrets();
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  try { return NextResponse.json({ ok: true, ...(await runAuto({ dry, budgetMs: 230_000 })) }); }
  catch (e) { console.error("[recrutement-auto]", e); return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 }); }
}

const SAMPLE = { id: 123, poste: "closer", full_name: "Amine Benali", phone: "213555000000", email: "candidat@example.com" };

export async function PUT(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const acc = await authorizeSection(req, b.passcode, "recrutement");
  if (!acc) return NextResponse.json({ ok: false, error: "Code incorrect" }, { status: 401 });
  const db = crmDatabase();
  const owner = acc.who === "owner";
  try {
    if (b.action === "settings") {
      const s = await readSettings(db);
      const [bl, { data: jobs }] = await Promise.all([backlog(db, s), db.from("recruit_import_jobs").select("id,name,status,next,total,imported,error,created_at").order("id", { ascending: false }).limit(5)]);
      const samples = Object.fromEntries((Object.keys(MESSAGES) as (keyof typeof MESSAGES)[]).map(k => [k, toGsm((k === "top" ? MESSAGES.top(SAMPLE, s.contact_wa) : MESSAGES[k](SAMPLE)).sms)]));
      return NextResponse.json({ ok: true, settings: s, backlog: bl.length, jobs: jobs || [], samples, whatsapp_sending: process.env.WHATSAPP_SENDING === "on" });
    }
    if (b.action === "save") {
      if (!owner) return NextResponse.json({ ok: false, error: "Réservé au fondateur." }, { status: 403 });
      return NextResponse.json({ ok: true, settings: await saveSettings(db, b.patch || {}) });
    }
    if (b.action === "pause") {
      const paused = b.paused !== false; const patch = { auto_paused: paused };
      if (b.inv_id) await db.from("job_invitations").update(patch).eq("id", Number(b.inv_id));
      if (b.app_id) await db.from("job_applications").update(patch).eq("id", Number(b.app_id));
      const who = (b.inv_id ? (await db.from("job_invitations").select("poste,phone,full_name").eq("id", Number(b.inv_id)).maybeSingle()).data : null) || (b.app_id ? (await db.from("job_applications").select("poste,phone,full_name").eq("id", Number(b.app_id)).maybeSingle()).data : null);
      if (who) await db.from("recruit_log").insert({ poste: who.poste, phone9: t9(who.phone), full_name: who.full_name, kind: "auto", note: paused ? `Automatisation mise en pause pour ce candidat (${acc.name})` : `Automatisation réactivée pour ce candidat (${acc.name})` });
      return NextResponse.json({ ok: true });
    }
    if (b.action === "backlog_invite") {
      if (!owner) return NextResponse.json({ ok: false, error: "Réservé au fondateur." }, { status: 403 });
      const s = await readSettings(db); const list = await backlog(db, s);
      const ids = list.slice(0, Math.max(1, Math.min(500, Number(b.limit) || list.length))).map(i => i.id);
      for (let k = 0; k < ids.length; k += 200) await db.from("job_invitations").update({ auto: true }).in("id", ids.slice(k, k + 200));
      await db.from("recruit_log").insert({ poste: "", phone9: "", full_name: "—", kind: "auto", note: `${ids.length} candidat(s) en attente passés en automatique (bouton « Inviter les candidats en attente ») : invitation puis 2 relances max, de 8 h à 20 h 30 (Alger), ${s.max_per_run} messages par passage au plus.` });
      return NextResponse.json({ ok: true, activated: ids.length });
    }
    if (b.action === "preview") { await applyStoredSecrets(); return NextResponse.json({ ok: true, ...(await runAuto({ dry: true, work: false, now: b.at ? new Date(String(b.at)) : undefined })) }); }
    if (b.action === "digest_now") {
      if (!owner) return NextResponse.json({ ok: false, error: "Réservé au fondateur." }, { status: 403 });
      await applyStoredSecrets(); const s = await readSettings(db);
      const { data: apps } = await db.from("job_applications").select("id,poste,full_name,phone,auto,auto_decision,auto_note,auto_digest_at,auto_slots");
      return NextResponse.json({ ok: true, ...(await digest(db, s, apps || [], new Date(), !!b.dry, true)) });
    }
    if (b.action === "wa_template") {
      if (!owner) return NextResponse.json({ ok: false, error: "Réservé au fondateur." }, { status: 403 });
      return NextResponse.json({ ok: true, template: await recruitTemplateStatus(!!b.create) });
    }
    if (b.action === "agent_test") {
      await applyStoredSecrets();
      return NextResponse.json({ ok: true, test: true, sent: false, ...(await recruiterReply(String(b.phone || ""), String(b.text || "").slice(0, 1000))) });
    }
    return NextResponse.json({ ok: false, error: "Action inconnue" }, { status: 400 });
  } catch (e) { return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 }); }
}

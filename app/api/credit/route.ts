import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { authorizeSection, logSection } from "../../../lib/access";
import { crmDatabase, normalizePhone } from "../../../lib/crm-agent";
import { applyStoredSecrets } from "../../../lib/integrations";
import { brevoReady, sendSms } from "../../../lib/brevo";
import { CONFORT_LOAN, loanFor } from "../../../lib/neodrive-finance";
import { NE_PAS_APPELER, reservedIndex, scrubResponse } from "../../../lib/team-reserved";
import { CREDIT_STATUTS, creditSms, shortLink, statutOf } from "../../../lib/credit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const isConfort = (modele: unknown) => /confort$/i.test(String(modele || "").trim());
const smsFor = (r: Record<string, any>) => creditSms(r.prenom, shortLink(r as { id: number; token: string }), isConfort(r.modele) && r.total ? loanFor(Number(r.total)) : CONFORT_LOAN, isConfort(r.modele));

/** Suivi des demandes de crédit : fondateur, ou membre ayant la section « financement ». */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, any>;
  const who = await authorizeSection(req, b.passcode, "financement");
  if (!who) return fail("Non connecté", 401);
  const db = crmDatabase();
  const res = await handle(b, who, db);
  // Membre de l'équipe : les numéros des personnes qui ont réservé ne lui sont pas envoyés (le fondateur voit tout).
  return who.who === "member" ? scrubResponse(res, db) : res;
}

async function handle(b: Record<string, any>, who: NonNullable<Awaited<ReturnType<typeof authorizeSection>>>, db: ReturnType<typeof crmDatabase>): Promise<Response> {
  const action = String(b.action || "list");

  if (action === "list") {
    const { data, error } = await db.from("financement_etudes").select("*").order("created_at", { ascending: false }).limit(300);
    if (error) return fail(error.message, 500);
    const rows = [];
    for (const r of data || []) {
      if (!r.token) {
        r.token = randomBytes(24).toString("hex");
        await db.from("financement_etudes").update({ token: r.token }).eq("id", r.id).is("token", null);
      }
      rows.push({
        id: String(r.id), created_at: r.created_at, prenom: r.prenom, nom: r.nom, telephone: r.telephone, email: r.email, code_postal: r.code_postal, ville: r.ville,
        modele: r.modele, confort: isConfort(r.modele), statut: statutOf(r.statut), relance_le: r.relance_le, lien_envoye_at: r.lien_envoye_at, lien_ouvert_at: r.lien_ouvert_at, demande_declaree_at: r.demande_declaree_at,
        journal: Array.isArray(r.journal) ? r.journal : [], link: shortLink(r), sms: smsFor(r),
      });
    }
    return NextResponse.json({ ok: true, rows, statuts: CREDIT_STATUTS, me: who.name });
  }

  const id = String(b.id || "");
  const { data } = await db.from("financement_etudes").select("*").eq("id", id).limit(1);
  const row = data?.[0];
  if (!row) return fail("Demande introuvable.", 404);
  const journal = Array.isArray(row.journal) ? row.journal : [];
  const note = (text: string) => [...journal, { at: new Date().toISOString(), by: who.name, text }].slice(-60);

  if (action === "update") {
    const patch: Record<string, unknown> = {};
    if ((CREDIT_STATUTS as readonly string[]).includes(b.statut)) { patch.statut = b.statut; patch.journal = note(`Statut : ${b.statut}`); }
    if (typeof b.note === "string" && b.note.trim()) patch.journal = note(b.note.trim().slice(0, 500));
    if (b.relance_le !== undefined) patch.relance_le = /^\d{4}-\d{2}-\d{2}$/.test(b.relance_le) ? b.relance_le : null;
    if (!Object.keys(patch).length) return fail("Rien à enregistrer.");
    const { error } = await db.from("financement_etudes").update(patch).eq("id", id);
    if (error) return fail(error.message, 500);
    await logSection(who, "credit_suivi", { id });
    return NextResponse.json({ ok: true });
  }
  if (action === "sms") {
    if (!row.token) return fail("Rechargez la page.");
    if (who.who === "member" && (await reservedIndex(db)).has({ telephone: row.telephone, email: row.email })) return fail(NE_PAS_APPELER, 409);
    const tel = normalizePhone(row.telephone);
    if (!tel) return fail("Numéro invalide.");
    const hour = Number(new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Paris" }).format(new Date()).slice(0, 2));
    if (hour < 9 || hour >= 20) return fail("SMS possibles entre 9 h et 20 h, heure de France.");
    const day = new Date(Date.now() - 864e5).toISOString();
    const [{ data: recent }, { data: black }] = await Promise.all([
      db.from("sms_log").select("id").eq("phone", tel).gte("sent_at", day).limit(1),
      db.from("whatsapp_blacklist").select("phone").ilike("phone", `%${tel.slice(-9)}`).limit(1),
    ]);
    if (black?.length) return fail("Ce numéro ne doit plus être contacté.");
    if (recent?.length) return fail("Ce client a déjà reçu un SMS depuis moins de 24 h.");
    await applyStoredSecrets();
    if (!brevoReady()) return fail("Envoi de SMS indisponible.", 503);
    await sendSms(tel, smsFor(row), "transactional", { force: true });
    await db.from("financement_etudes").update({ lien_envoye_at: new Date().toISOString(), journal: note("Lien envoyé par SMS") }).eq("id", id);
    await logSection(who, "credit_sms", { id });
    return NextResponse.json({ ok: true });
  }
  return fail("Action inconnue.");
}

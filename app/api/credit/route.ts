import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { authorizeSection, logSection } from "../../../lib/access";
import { crmDatabase, normalizePhone } from "../../../lib/crm-agent";
import { applyStoredSecrets } from "../../../lib/integrations";
import { brevoReady, sendSms } from "../../../lib/brevo";
import { CREDIT_STATUTS, analyse, readSituation, statutOf, type Doc } from "../../../lib/credit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const BUCKET = "erp-documents";
const KEEP_DAYS = 180;
const SITE = "https://www.easydrive-auto.fr";
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const link = (token: string) => `${SITE}/financement/dossier/${token}`;
const smsText = (prenom: string, token: string) => `Bonjour ${prenom}, c'est NeoDrive. Pour votre demande de financement, voici votre dossier personnel : ${link(token)} . Une question ? 06 89 78 17 10. L'équipe NeoDrive`;

/** Suivi des dossiers de crédit : fondateur, ou membre ayant la section « financement ». */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, any>;
  const who = await authorizeSection(req, b.passcode, "financement");
  if (!who) return fail("Non connecté", 401);
  const db = crmDatabase();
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
      let docs: Doc[] = Array.isArray(r.docs) ? r.docs : [];
      // Pièces conservées 6 mois au plus (engagement écrit au client).
      if (docs.length && r.docs_at && Date.now() - new Date(r.docs_at).getTime() > KEEP_DAYS * 864e5) {
        const { error: gone } = await db.storage.from(BUCKET).remove(docs.map(d => d.path));
        if (!gone) { docs = []; await db.from("financement_etudes").update({ docs: [] }).eq("id", r.id); }
      }
      const situation = readSituation(r.situation);
      const total = Number(r.total ?? (Number(r.prix_vehicule || 0) + Number(r.carte_grise || 0)));
      rows.push({
        id: r.id, ref: r.ref, created_at: r.created_at, prenom: r.prenom, nom: r.nom, telephone: r.telephone, email: r.email, adresse: r.adresse, code_postal: r.code_postal, ville: r.ville,
        modele: r.modele, total, statut: statutOf(r.statut), relance_le: r.relance_le, lien_envoye_at: r.lien_envoye_at, docs_at: r.docs_at, journal: Array.isArray(r.journal) ? r.journal : [],
        situation, docs: docs.map((d, i) => ({ i, key: d.key, name: d.name })), analyse: analyse(total, r.modele || "", situation, docs),
        link: link(r.token), sms: smsText(r.prenom, r.token),
      });
    }
    return NextResponse.json({ ok: true, rows, statuts: CREDIT_STATUTS, me: who.name });
  }

  const id = String(b.id || "");
  const { data } = await db.from("financement_etudes").select("*").eq("id", id).limit(1);
  const row = data?.[0];
  if (!row) return fail("Dossier introuvable.", 404);
  const docs: Doc[] = Array.isArray(row.docs) ? row.docs : [];
  const journal = Array.isArray(row.journal) ? row.journal : [];
  const note = (text: string) => [...journal, { at: new Date().toISOString(), by: who.name, text }].slice(-60);

  if (action === "view") {
    const doc = docs[Number(b.i)];
    if (!doc) return fail("Pièce introuvable.", 404);
    const { data: url } = await db.storage.from(BUCKET).createSignedUrl(doc.path, 600);
    if (!url?.signedUrl) return fail("Pièce introuvable.", 404);
    await logSection(who, "credit_piece_ouverte", { id, key: doc.key });
    return NextResponse.json({ ok: true, url: url.signedUrl });
  }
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
    await sendSms(tel, smsText(row.prenom, row.token), "transactional", { force: true });
    await db.from("financement_etudes").update({ lien_envoye_at: new Date().toISOString(), journal: note("Lien du dossier envoyé par SMS") }).eq("id", id);
    await logSection(who, "credit_sms", { id });
    return NextResponse.json({ ok: true });
  }
  if (action === "purge") {
    if (docs.length) {
      const { error } = await db.storage.from(BUCKET).remove(docs.map(d => d.path));
      if (error) return fail("Suppression impossible, réessayez.", 500);
    }
    const { error } = await db.from("financement_etudes").update({ docs: [], situation: null, journal: note("Pièces et situation supprimées") }).eq("id", id);
    if (error) return fail(error.message, 500);
    await logSection(who, "credit_suppression", { id });
    return NextResponse.json({ ok: true });
  }
  return fail("Action inconnue.");
}

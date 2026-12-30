import { NextResponse, after } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { brevoReady, OWNER_EMAIL, sendEmail, sendSms } from "../../../../lib/brevo";
import { FINANCE_MAX_FILE, FINANCE_TYPES } from "../../../../lib/neodrive-finance";
import { docsFor, readSituation, statutOf, type Doc } from "../../../../lib/credit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const BUCKET = "erp-documents";
const MAX_DOCS = 30;
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const safeName = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-60);
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

/** Dossier personnel du client, ouvert par son lien à jeton. Ne renvoie jamais ses fichiers ni ses revenus. */
async function load(token: unknown) {
  const t = String(token || "");
  if (!/^[a-f0-9]{48}$/.test(t)) return null;
  const { data } = await crmDatabase().from("financement_etudes").select("*").eq("token", t).limit(1);
  return data?.[0] || null;
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => null) as Record<string, any> | null;
  if (!b) return fail("Demande invalide.");
  const row = await load(b.token);
  if (!row) return fail("Ce lien n’est plus valable. Appelez-nous au 06 89 78 17 10.", 404);
  const docs: Doc[] = Array.isArray(row.docs) ? row.docs : [];
  const action = String(b.action || "get");

  if (action === "get") {
    return NextResponse.json({ ok: true, prenom: row.prenom, modele: row.modele, total: row.total, recues: [...new Set(docs.map(d => d.key))], situationRecue: !!row.situation });
  }
  if (["vendu", "abandon"].includes(statutOf(row.statut))) return fail("Ce dossier est clos. Appelez-nous au 06 89 78 17 10.");

  const db = crmDatabase();
  const folder = `financement/etudes/${row.id}-${row.token.slice(0, 16)}`;
  const situation = readSituation(b.situation) || readSituation(row.situation);

  if (action === "init") {
    const files = Array.isArray(b.files) ? b.files as { key: string; name: string; type: string; size: number }[] : [];
    if (!files.length || docs.length + files.length > MAX_DOCS) return fail("Trop de fichiers. Appelez-nous au 06 89 78 17 10.");
    const keys = new Set(docsFor({ profil: situation?.profil || "retraite", co: true }).map(d => d.key).concat(["pension", "salaire", "contrat", "impots2", "activite", "allocations"]));
    const uploads = [];
    for (const f of files) {
      if (!keys.has(f.key)) return fail("Document inconnu.");
      if (!(f.size > 0) || f.size > FINANCE_MAX_FILE) return fail(`${f.name} dépasse 10 Mo.`);
      if (f.type && !FINANCE_TYPES.includes(f.type)) return fail(`${f.name} : format non accepté (PDF ou photo).`);
      const path = `${folder}/${f.key}-${crypto.randomUUID().slice(0, 8)}-${safeName(f.name || "document")}`;
      const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error || !data) return fail("Envoi impossible pour le moment, réessayez.", 502);
      uploads.push({ key: f.key, path: data.path, token: data.token });
    }
    return NextResponse.json({ ok: true, bucket: BUCKET, uploads });
  }

  if (action === "save") {
    if (!b.consent) return fail("Cochez la case d’accord pour continuer.");
    if (!situation) return fail("Indiquez votre situation.");
    const sent = Array.isArray(b.files) ? b.files as { key: string; path: string; name: string }[] : [];
    const { data: listed, error: listError } = await db.storage.from(BUCKET).list(folder, { limit: 100 });
    if (listError) return fail("Envoi impossible pour le moment, réessayez.", 502);
    const there = new Set((listed || []).map(f => `${folder}/${f.name}`));
    const at = new Date().toISOString();
    const added: Doc[] = sent.filter(f => there.has(String(f.path)) && !docs.some(d => d.path === f.path)).map(f => ({ key: String(f.key).slice(0, 30), path: String(f.path), name: String(f.name || "document").slice(0, 120), at }));
    const all = [...docs, ...added].slice(0, MAX_DOCS);
    const statut = added.length && statutOf(row.statut) === "devis" ? "pièces reçues" : row.statut;
    const { error } = await db.from("financement_etudes").update({ situation, docs: all, statut, consent_at: row.consent_at || at, docs_at: at }).eq("id", row.id);
    if (error) return fail("Enregistrement impossible, réessayez.", 500);
    // Une alerte au plus toutes les 20 minutes pour le même dossier.
    const quiet = row.docs_at && Date.now() - new Date(row.docs_at).getTime() < 20 * 60000;
    if (!quiet) after(() => notify(row, added.length).catch(e => console.error("[CREDIT] alerte", e)));
    return NextResponse.json({ ok: true, recues: [...new Set(all.map(d => d.key))] });
  }
  return fail("Action inconnue.");
}

/** Prévient le fondateur (e-mail + SMS) et les membres chargés du crédit (e-mail). Aucune pièce jointe. */
async function notify(row: Record<string, any>, count: number) {
  await applyStoredSecrets();
  if (!brevoReady()) return;
  const who = `${row.prenom} ${row.nom}`;
  const { data: team } = await crmDatabase().from("team_members").select("email,name,sections").eq("active", true);
  const cc = (team || []).filter(m => m.email && !/test/i.test(m.name) && Array.isArray(m.sections) && m.sections.includes("financement")).map(m => String(m.email));
  const html = `<p><b>Dossier de crédit complété par le client.</b></p><p>${esc(who)} · ${esc(row.telephone)} · ${esc(row.modele)} · ${row.total ?? "sur devis"} €<br/>${count} pièce(s) envoyée(s).</p>
<p>À faire : ouvrir <a href="https://www.easydrive-auto.fr/credit">le suivi des dossiers</a>, vérifier les pièces et appeler le client.</p>`;
  await sendEmail(OWNER_EMAIL, "NeoDrive", `Dossier crédit : ${who}`, html, undefined, { label: "financement", cc: cc.length ? cc : undefined, replyTo: OWNER_EMAIL }).catch(e => console.error("[CREDIT] e-mail", e));
  await sendSms("33689781710", `NeoDrive crédit : ${who} (${row.telephone}) a envoyé son dossier, ${count} pièce(s). https://www.easydrive-auto.fr/credit .`, "transactional").catch(e => console.error("[CREDIT] sms", e));
}

import { NextResponse, after } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { applyStoredSecrets } from "../../../../lib/integrations";
import { brevoReady, OWNER_EMAIL, sendEmail } from "../../../../lib/brevo";
import { CONFORT_LOAN, loanFor } from "../../../../lib/neodrive-finance";
import { shortCode, statutOf } from "../../../../lib/credit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

/** Page personnelle du client, ouverte par son lien à jeton : le lien du comparateur et « j'ai envoyé ma demande ». */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null) as { token?: string; action?: string } | null;
  const t = String(b?.token || "");
  if (!/^[a-f0-9]{48}$/.test(t)) return fail("Ce lien n’est plus valable. Appelez-nous au 06 89 78 17 10.", 404);
  const db = crmDatabase();
  const { data } = await db.from("financement_etudes").select("*").eq("token", t).limit(1);
  const row = data?.[0];
  if (!row) return fail("Ce lien n’est plus valable. Appelez-nous au 06 89 78 17 10.", 404);
  if (["vendu", "abandon"].includes(statutOf(row.statut))) return fail("Ce dossier est clos. Appelez-nous au 06 89 78 17 10.");
  const confort = /confort$/i.test(String(row.modele || "").trim());

  if (b?.action !== "declare") {
    return NextResponse.json({ ok: true, prenom: row.prenom, confort, montant: confort && row.total ? loanFor(Number(row.total)) : CONFORT_LOAN, code: shortCode(row), declaree: !!row.demande_declaree_at });
  }
  if (row.demande_declaree_at) return NextResponse.json({ ok: true });
  const at = new Date().toISOString();
  const journal = Array.isArray(row.journal) ? row.journal : [];
  const statut = ["devis", "pièces reçues"].includes(statutOf(row.statut)) ? "demande envoyée" : row.statut;
  const { error } = await db.from("financement_etudes").update({ demande_declaree_at: at, statut, journal: [...journal, { at, by: "Client", text: "Dit avoir envoyé sa demande" }].slice(-60) }).eq("id", row.id);
  if (error) return fail("Enregistrement impossible, réessayez.", 500);
  after(async () => {
    await applyStoredSecrets();
    if (!brevoReady()) return;
    const who = `${row.prenom} ${row.nom}`;
    const { data: team } = await db.from("team_members").select("id,email,name,sections").eq("active", true);
    const suiveurs = (team || []).filter(m => !/test|mansour/i.test(m.name) && Array.isArray(m.sections) && m.sections.includes("financement"));
    for (const m of suiveurs) await db.from("team_agenda").insert({ member_id: m.id, title: `Crédit : ${who} a envoyé sa demande`.slice(0, 200), starts_at: new Date(Date.now() + 864e5).toISOString(), note: `${row.telephone}. Appelez pour connaître la réponse, puis notez-la sur https://www.easydrive-auto.fr/credit .`, reminder: true });
    const cc = suiveurs.map(m => String(m.email || "")).filter(Boolean);
    await sendEmail(OWNER_EMAIL, "NeoDrive", `Demande de crédit envoyée : ${who}`, `<p><b>${esc(who)}</b> (${esc(row.telephone)}) indique avoir envoyé sa demande de crédit.</p><p>Rien à faire maintenant : Hana répond aux questions sur WhatsApp. Le point sur la réponse se fait dans 1 à 2 jours : <a href="https://www.easydrive-auto.fr/credit">suivi des demandes</a>.</p>`, undefined, { label: "financement", cc: cc.length ? cc : undefined }).catch(e => console.error("[CREDIT] e-mail", e));
  });
  return NextResponse.json({ ok: true });
}

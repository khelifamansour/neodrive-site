import type { SupabaseClient } from "@supabase/supabase-js";
import { dossierPayState, findDossier, sendDossierToProvider } from "./carte-grise-server";
import { applyStoredSecrets } from "./integrations";

/**
 * Règle du fondateur (02/01/2027) : dès qu'une vente est marquée payée, le dossier carte grise part chez NK Services
 * et le suivi est confié à Djina (qui appelle NK). Envoi seulement si le dossier est complet et jamais déjà envoyé.
 * Les paiements antérieurs à la règle ne sont pas repris.
 */
const SINCE = "2027-01-02T00:00:00Z";
const DJINA = 10;

export async function launchPaidRegistrations(db: SupabaseClient) {
  const out = { sent: 0, followups: 0, errors: 0 };
  const { data: paid } = await db.from("reservations").select("id,prenom,nom,statut,suivi").gte("paiement_confirme_at", SINCE).neq("statut", "Annulée").limit(100);
  for (const r of paid || []) {
    try {
      const { data: ds } = await db.from("carte_grise_dossiers").select("id,ref,sent_to_provider_at,doc_check").eq("reservation_id", r.id).neq("status", "annulé").order("created_at", { ascending: false }).limit(1);
      const row = ds?.[0] as { id: number; ref: string; sent_to_provider_at: string | null; doc_check: { overall?: string } | null } | undefined;
      let sent = !!row?.sent_to_provider_at;
      let why = !row ? "aucun dossier : le client doit encore envoyer ses pièces" : "dossier incomplet ou pas encore contrôlé";
      if (row && !sent && row.doc_check && row.doc_check.overall !== "incomplet") {
        const d = await findDossier(db, { dossier_id: row.id });
        if (d && (await dossierPayState(db, d)).state === "payé") {
          await applyStoredSecrets();
          try {
            await sendDossierToProvider(db, d);
            sent = true; out.sent++;
            const suivi = { ...((r.suivi || {}) as Record<string, unknown>), cg_lance: { at: new Date().toISOString(), by: "Automatique", by_id: 0, detail: "Envoyé à NK dès le paiement (copie Mansour)" } };
            await db.from("reservations").update({ suivi }).eq("id", r.id);
          } catch (e) { why = e instanceof Error ? e.message : "envoi impossible"; out.errors++; }
        }
      }
      const title = `Carte grise ${[r.nom, r.prenom].filter(Boolean).join(" ")} (réservation ${r.id}) : suivre chez NK`;
      const details = sent
        ? `Payé : le dossier ${row!.ref} est chez NK Services.\nÀ faire : appeler NK, demander la date de la carte grise et noter la réponse ici.\nNe pas appeler le client.`
        : `Payé, mais le dossier n'est pas parti chez NK : ${why}.\nÀ faire : voir avec la direction. Ne pas appeler le client.`;
      const { data: old } = await db.from("team_suivis").select("id,details,status").eq("member_id", DJINA).eq("title", title).limit(1);
      if (!old?.length) {
        const { error } = await db.from("team_suivis").insert({ member_id: DJINA, title, details, status: "en_cours", next_on: new Date(Date.now() + 86400000).toISOString().slice(0, 10) });
        if (error) throw new Error(error.message);
        out.followups++;
      } else if (sent && String(old[0].details || "").startsWith("Payé, mais")) {
        await db.from("team_suivis").update({ details, updated_at: new Date().toISOString() }).eq("id", old[0].id);
      }
    } catch (e) { out.errors++; console.error("[carte-grise] envoi au paiement", r.id, e); }
  }
  return out;
}

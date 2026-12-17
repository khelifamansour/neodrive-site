/**
 * Filet de sécurité « closing » de Hana (demande du fondateur, 17/12) : Hana oublie souvent le lien de réservation.
 * Toutes les 15 minutes, pour chaque prospect à qui Hana vient de répondre et qui a écrit qu'il était intéressé
 * (acheter, réserver, commander, être livré…), si aucun message des dernières 24 h ne contient le lien de réservation,
 * on l'envoie nous-mêmes sur WhatsApp, une seule fois. Jamais aux clients qui ont déjà réservé ni aux professionnels.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendWhatsApp } from "./crm-agent";

const RES = "reservation-devis";
export const CLOSING_TEXT = "Pour réserver la vôtre, c'est ici, en 2 minutes : https://www.easydrive-auto.fr/reservation-devis . Pour la Confort, aucun acompte : vous réglez à la livraison. Une question ? Appelez directement Mansour, le responsable, au 06 89 78 17 10.";
const INTEREST = /(int[ée]ress|r[ée]serv|command|achet|je la veux|je (la |le )?prends|comment (faire|[çc]a se passe|proc[ée]der)|livr[ée]|je souhaite l)/i;
const EXCLUDED = ["676192234", "689781710", "628261446", "600000000"];
const last9 = (p: unknown) => String(p ?? "").replace(/\D/g, "").slice(-9);

type Row = { message_id: string; phone: string; status: string | null; created_at: string; user_text: string | null; assistant_text: string | null };

export async function hanaClosingNet(db: SupabaseClient, now = new Date(), dry = false) {
  const since24 = new Date(now.getTime() - 24 * 3600_000).toISOString();
  const { data } = await db.from("whatsapp_ai_processed").select("message_id,phone,status,created_at,user_text,assistant_text").gte("created_at", since24).order("created_at", { ascending: true }).limit(2000);
  const byPhone = new Map<string, Row[]>();
  for (const r of (data || []) as Row[]) { const a = byPhone.get(r.phone) || []; a.push(r); byPhone.set(r.phone, a); }
  const sent: string[] = []; const skipped: Record<string, number> = {};
  const skip = (k: string) => { skipped[k] = (skipped[k] || 0) + 1; };
  for (const [phone, rows] of byPhone) {
    const last = rows[rows.length - 1]; const age = now.getTime() - new Date(last.created_at).getTime();
    // Seulement les conversations actives : dernière réponse de Hana envoyée il y a 2 à 40 minutes (laisse Hana finir, ne réveille pas une vieille conversation).
    if (last.status !== "sent" || !last.assistant_text || age < 2 * 60_000 || age > 40 * 60_000) { skip("inactive"); continue; }
    if (EXCLUDED.includes(last9(phone))) { skip("exclu"); continue; }
    if (rows.some(r => (r.assistant_text || "").includes(RES))) { skip("lien déjà envoyé"); continue; }
    if (!rows.some(r => INTEREST.test(r.user_text || ""))) { skip("pas d'intérêt exprimé"); continue; }
    const n9 = last9(phone);
    const [{ data: pro }, { data: resa }, { data: conv }] = await Promise.all([
      db.from("logistics_wa").select("phone").eq("phone", phone).limit(1),
      db.from("reservations").select("id").ilike("telephone", `%${n9}`).neq("statut", "Annulée").limit(1),
      db.from("hana_conversations").select("*").eq("phone", phone).limit(1),
    ]);
    if (pro?.length) { skip("professionnel"); continue; }
    if (resa?.length) { skip("a déjà réservé"); continue; }
    // Conversation reprise par l'équipe ou coupée : on ne s'en mêle pas.
    const c = (conv?.[0] || {}) as Record<string, unknown>;
    if (c.handed_over_at || c.mode === "client") { skip("repris par l'équipe ou déjà client"); continue; }
    if (dry) { sent.push(n9.slice(-4) + " (simulation)"); continue; }
    try {
      await sendWhatsApp(phone, CLOSING_TEXT);
      await db.from("whatsapp_ai_processed").insert({ message_id: `closing-${phone}-${now.getTime()}`, phone, status: "sent", user_text: "", assistant_text: CLOSING_TEXT, skip_reason: "lien de réservation ajouté automatiquement" });
      sent.push(n9.slice(-4));
    } catch (e) { skip("envoi refusé : " + (e instanceof Error ? e.message : "erreur").slice(0, 60)); }
  }
  return { sent, skipped };
}

/** File « Financements à suivre » : lecture des demandes, sans les personnes qui ont réservé ni la liste noire. Serveur uniquement. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { parisDate } from "./team-day";
import { reservedIndex } from "./team-reserved";
import { DAILY_FIRST_CALLS, cleanSituation, contacted, isLate, isOpen, nextAction, voie, type FinRow, type Journal } from "./financement-suivi";

export const FIN_COLUMNS = "id,created_at,prenom,nom,telephone,email,ville,code_postal,total,statut,relance_le,lien_envoye_at,demande_declaree_at,lien_ouvert_at,journal,situation,token,reservation_id";
type Row = FinRow & { prenom: string; nom: string; telephone: string; email: string | null; ville: string | null; code_postal: string | null; total: number | null; lien_ouvert_at: string | null; situation: unknown; token: string | null; reservation_id: number | null };

const p9 = (v: unknown) => String(v ?? "").replace(/\D/g, "").slice(-9);
/** Fiche d'essai (prénom « TEST ») : montrée avec sa mention, jamais comptée. */
export const isTest = (r: { prenom?: string | null }) => /^test$/i.test(String(r.prenom || "").trim());

export async function financementQueue(db: SupabaseClient) {
  const today = parisDate();
  const [{ data, error }, reserved, { data: black }, { data: stop }] = await Promise.all([
    db.from("financement_etudes").select(FIN_COLUMNS).order("created_at", { ascending: false }).limit(1000),
    reservedIndex(db),
    db.from("whatsapp_blacklist").select("phone").limit(2000),
    db.from("leads").select("telephone").not("opted_out_at", "is", null).limit(3000),
  ]);
  if (error) throw new Error(error.message);
  const banned = new Set([...(black || []).map(b => p9(b.phone)), ...(stop || []).map(l => p9(l.telephone))].filter(n => n.length === 9));
  // Une seule fiche par personne : la plus récente ; si l'une de ses demandes est conclue ou réservée, on ne la suit plus.
  const rows = (data || []) as unknown as Row[];
  const done = new Set(rows.filter(r => ["accepté", "vendu"].includes(r.statut) || r.reservation_id).map(r => p9(r.telephone)));
  const seen = new Map<string, number>(); const keep: Row[] = [];
  for (const r of rows) {
    const k = p9(r.telephone) || `id${r.id}`;
    seen.set(k, (seen.get(k) || 0) + 1);
    if (seen.get(k)! > 1) continue;
    if (!isOpen(r.statut) || done.has(k) || banned.has(k) || reserved.has({ telephone: r.telephone, email: r.email })) continue;
    keep.push(r);
  }
  const doneToday = rows.filter(r => !isTest(r)).flatMap(r => r.journal || []).filter((j: Journal) => j.result && parisDate(new Date(j.at)) === today);
  const firstToday = rows.filter(r => !isTest(r)).filter(r => { const calls = (r.journal || []).filter(j => j.result); return calls.length && parisDate(new Date(calls[0].at)) === today; }).length;
  const followUps = keep.filter(r => contacted(r) && (!r.relance_le || r.relance_le <= today));
  const fresh = keep.filter(r => !contacted(r) && (!r.relance_le || r.relance_le <= today));
  const tests = fresh.filter(isTest);
  const firsts = fresh.filter(r => !isTest(r)).slice(0, Math.max(0, DAILY_FIRST_CALLS - firstToday));
  const item = (r: Row) => {
    const situation = cleanSituation(r.situation); const last = [...(r.journal || [])].reverse().find(j => j.text);
    return {
      id: r.id, prenom: r.prenom, nom: r.nom, tel: r.telephone, email: Boolean(r.email), ville: [r.code_postal, r.ville].filter(Boolean).join(" "), created_at: r.created_at,
      statut: r.statut, situation, voie: voie(situation), action: nextAction(r), due: r.relance_le, late: isLate(r, today), test: isTest(r), dup: seen.get(p9(r.telephone)) || 1,
      link_sent: r.lien_envoye_at, link_opened: r.lien_ouvert_at, last: last ? `${new Date(last.at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit" })} · ${last.text}`.slice(0, 220) : "",
    };
  };
  const items = [...followUps, ...tests, ...firsts].map(item).sort((a, b) => Number(b.late) - Number(a.late));
  return { items, late: items.filter(i => i.late && !i.test).length, done_today: doneToday.length };
}

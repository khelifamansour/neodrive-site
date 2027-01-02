/**
 * Surveillance des opérations (demande du fondateur, 30/12) : « rien ne doit se perdre ».
 * Calcule à la demande les points en retard (réservations, cartes grises, crédits, rappels, tâches)
 * et dit qui doit agir. Aucune table dédiée : tout vient des données existantes.
 * Serveur uniquement.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { parisDate, parisDayStart } from "./team-day";
import { reservedIndex } from "./team-reserved";
import { financementQueue } from "./financement-suivi-server";
import { dueToday, trainingPlan } from "./team-training";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export type OpsAlert = {
  key: string;
  level: "rouge" | "orange";
  /** Membre chargé ; null = le fondateur. */
  member_id: number | null;
  title: string;
  detail: string;
  since: string;
  reservation_id?: number;
};
export type OpsMember = { id: number; name: string; role: string; email: string | null; sections: string[]; start?: string | null };

/** Les règles sur les clients déjà livrés ne regardent que les livraisons récentes (pas tout l'historique). */
const LIVRAISONS_DEPUIS = "2026-12-15";
const AVIS_DEPUIS = "2026-12-20";
const DAY = 86400e3;

const hoursAgo = (iso: string) => (Date.now() - new Date(iso).getTime()) / 3600e3;
const dfr = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" });
const dueFr = (iso: string) => new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const prenom = (r: Row) => String(r.prenom || r.nom || "client").trim().split(/\s+/)[0] || "client";
const last9 = (p: unknown) => String(p || "").replace(/\D/g, "").slice(-9);

/** Membres actifs qui travaillent réellement (ni livreur, ni compte de test, mission commencée). */
export async function opsMembers(db: SupabaseClient): Promise<OpsMember[]> {
  const { data } = await db.from("team_members").select("id,name,role,email,sections,active,revoked_at,expires_at,start_date,is_test,view_as");
  const today = parisDate();
  return ((data || []) as Row[])
    .filter(m => m.active && !m.revoked_at && !m.is_test && !m.view_as && m.role !== "livreur"
      && (!m.expires_at || new Date(m.expires_at).getTime() > Date.now())
      && (!m.start_date || String(m.start_date).slice(0, 10) <= today))
    .map(m => ({ id: Number(m.id), name: String(m.name || "").split(/\s+/)[0], role: String(m.role || ""), email: m.email || null, sections: (m.sections || []) as string[], start: m.start_date ? String(m.start_date).slice(0, 10) : null }))
    .sort((a, b) => a.id - b.id);
}

export async function computeAlerts(db: SupabaseClient, members?: OpsMember[]): Promise<OpsAlert[]> {
  const team = members || await opsMembers(db);
  const logistique = team.find(m => m.role === "logistique") || team.find(m => m.sections.includes("logistique")) || null;
  const support = team.find(m => m.role === "support") || logistique;
  const finance = team.find(m => m.sections.includes("financement")) || support;
  const out: OpsAlert[] = [];
  const todayStart = parisDayStart().toISOString();
  const today = parisDate();

  // ── Réservations ──
  const { data: rs } = await db.from("reservations")
    .select("id,prenom,nom,ville,statut,created_at,date_promise,livre_at,paiement_confirme_at,livraison_partner_id,avis_demande_at,avis_google,avis_at,suivi")
    .neq("statut", "Annulée").or(`statut.neq.Livrée,livre_at.gte.${LIVRAISONS_DEPUIS}`).order("id", { ascending: true }).limit(500);
  const resas = (rs || []) as Row[];
  const ids = resas.map(r => Number(r.id));
  const { data: ds } = ids.length ? await db.from("carte_grise_dossiers").select("reservation_id,status,sent_to_provider_at,created_at").in("reservation_id", ids) : { data: [] as Row[] };
  const dossiers = new Map<number, Row[]>();
  for (const d of (ds || []) as Row[]) { const k = Number(d.reservation_id); dossiers.set(k, [...(dossiers.get(k) || []), d]); }

  for (const r of resas) {
    const rid = Number(r.id); const s = (r.suivi || {}) as Row;
    const who = `${prenom(r)}${r.ville ? ` (${r.ville})` : ""}, réservation n° ${rid}`;
    const delivered = r.statut === "Livrée" || Boolean(r.livre_at);
    const add = (kind: string, level: OpsAlert["level"], member_id: number | null, title: string, detail: string, since: string) =>
      out.push({ key: `${kind}:${rid}`, level, member_id, title, detail, since, reservation_id: rid });
    if (!delivered) {
      // Règle du 31/12 : l'équipe n'appelle pas un client qui a réservé ; cette alerte ne va qu'au fondateur.
      if (!s.appel && hoursAgo(r.created_at) > 24) add("appel", "rouge", null, "Client à rappeler par la direction", `${who} : réservé le ${dfr(r.created_at)}, pas encore rappelé.`, r.created_at);
      if (!r.livraison_partner_id && !s.transport && hoursAgo(r.created_at) > 48) add("transport", "orange", logistique?.id ?? null, "Transport à trouver", `${who} : aucun transporteur noté.`, r.created_at);
      if (r.date_promise && String(r.date_promise) < today) add("date", "rouge", logistique?.id ?? null, "Date de livraison dépassée", `${who} : promise le ${dfr(String(r.date_promise))}. La direction prévient le client et refixe une date.`, `${r.date_promise}T12:00:00Z`);
      continue;
    }
    const livre = String(r.livre_at || "");
    if (!r.paiement_confirme_at && livre && hoursAgo(livre) > 24) add("paiement", "rouge", null, "Paiement à valider", `${who} : livrée le ${dfr(livre)}, paiement non validé. La carte grise reste bloquée.`, livre);
    const list = dossiers.get(rid) || [];
    const live = list.filter(d => d.status !== "annulé");
    const sent = live.find(d => d.sent_to_provider_at || ["envoyé", "traité"].includes(d.status));
    if (r.paiement_confirme_at && live.length && !sent && hoursAgo(r.paiement_confirme_at) > 48) add("cg", "rouge", logistique?.id ?? null, "Carte grise à envoyer", `${who} : payé, dossier pas encore parti.`, r.paiement_confirme_at);
    const sentAt = String(sent?.sent_to_provider_at || "");
    if (sentAt && livre.slice(0, 10) >= AVIS_DEPUIS && !s.avis && !r.avis_demande_at && !r.avis_google && !r.avis_at && hoursAgo(sentAt) > 7 * 24)
      add("avis", "orange", null, "Appel satisfaction à faire (une semaine après la carte grise)", `${who} : content → demander un avis Google ; mécontent → résoudre et rappeler dans une semaine.`, new Date(new Date(sentAt).getTime() + 7 * DAY).toISOString());
  }

  // ── Financements : un seul point par jour (retards et dossiers traités), jamais un SMS ──
  const fin = await financementQueue(db).catch(e => { console.error("[surveillance] financements", e); return null; });
  if (fin && (fin.late || fin.done_today)) out.push({ key: "financements", level: fin.late ? "rouge" : "orange", member_id: finance?.id ?? null, title: `Financements : ${fin.late} en retard, ${fin.done_today} traité(s) aujourd'hui`, detail: "Bloc « 💳 Financements à suivre », en haut de l'espace.", since: todayStart });

  // ── Réclamations et suivis : une note par jour du membre chargé, jusqu'au résultat ──
  const { data: affaires } = await db.from("team_suivis").select("id,member_id,title,created_at,due_at").in("status", ["en_cours", "attente"]).limit(100);
  if (affaires?.length && new Date(`${parisDate()}T12:00:00Z`).getUTCDay() !== 0) {
    const { data: ev } = await db.from("team_suivi_events").select("suivi_id,member_id,kind,created_at").in("suivi_id", affaires.map(a => a.id)).order("id", { ascending: false }).limit(1000);
    for (const a of affaires as Row[]) {
      const last = ((ev || []) as Row[]).find(e => e.suivi_id === a.id && e.kind !== "creation" && Number(e.member_id) === Number(a.member_id));
      const lastDay = parisDate(new Date(last?.created_at || a.created_at));
      if (last && lastDay === parisDate()) continue;
      // Avec une échéance : rien avant l'heure, puis « en retard » en rouge.
      if (a.due_at) {
        if (Date.parse(a.due_at) < Date.now()) out.push({ key: `affaire:${a.id}`, level: "rouge", member_id: Number(a.member_id), title: "⏰ Tâche en retard", detail: `${a.title} : à finir depuis le ${dueFr(a.due_at)}.`, since: a.due_at });
        continue;
      }
      // Rouge après une journée ouvrée entière sans note (le dimanche ne compte pas).
      const prev = new Date(`${parisDate()}T12:00:00Z`); do prev.setUTCDate(prev.getUTCDate() - 1); while (prev.getUTCDay() === 0);
      const late = lastDay < prev.toISOString().slice(0, 10);
      out.push({ key: `affaire:${a.id}`, level: late ? "rouge" : "orange", member_id: Number(a.member_id), title: "Suivi du jour à faire", detail: `${a.title}${last ? `, dernière note le ${dfr(last.created_at)}` : ", jamais encore suivi"}.`, since: a.created_at });
    }
  }

  // ── Formation : une échéance par module ──
  for (const m of team.filter(x => x.sections.includes("academy"))) {
    const t = await trainingPlan(db, m).catch(e => { console.error("[surveillance] formation", e); return null; });
    if (!t?.next) continue;
    if (t.late) out.push({ key: `formation:${m.id}`, level: "rouge", member_id: m.id, title: `⏰ Formation en retard : ${t.late} module${t.late > 1 ? "s" : ""}`, detail: `À valider maintenant : « ${t.next.title} » (${t.done}/${t.total} validés).`, since: t.next.due_at });
    else if (dueToday(t.next.due_at)) out.push({ key: `formation:${m.id}`, level: "orange", member_id: m.id, title: "🎓 Formation à valider aujourd'hui", detail: `« ${t.next.title} », avant le ${dueFr(t.next.due_at)} (${t.done}/${t.total} validés).`, since: todayStart });
  }

  // ── Clients et tâches de chaque membre ──
  for (const m of team) {
    const open = () => db.from("leads").select("id", { count: "exact", head: true }).eq("assigned_to", String(m.id)).is("opted_out_at", null).or("statut.is.null,statut.not.in.(Perdu,Client)");
    const weekAgo = new Date(Date.now() - 7 * DAY).toISOString();
    const [late, hot, fresh, tasks] = await Promise.all([
      open().lt("next_followup_at", todayStart),
      open().eq("statut", "Chaud").is("next_followup_at", null),
      // created_at des fiches est enregistré sans fuseau (UTC).
      open().eq("statut", "Nouveau").gte("created_at", weekAgo).lt("created_at", new Date(Date.now() - DAY).toISOString()),
      db.from("team_agenda").select("id", { count: "exact", head: true }).eq("member_id", m.id).is("done_at", null).lt("starts_at", new Date(Date.now() - DAY).toISOString()),
    ]);
    const add = (kind: string, level: OpsAlert["level"], n: number | null, title: string, detail: string) => {
      if (n) out.push({ key: `${kind}:${m.id}`, level, member_id: m.id, title: `${n} ${title}`, detail, since: todayStart });
    };
    add("rappels", "rouge", late.count, "rappel(s) en retard", "Onglet « ⏰ À rappeler aujourd'hui » : commencez par les plus anciens.");
    add("chauds", "rouge", hot.count, "client(s) chaud(s) sans prochain rappel", "Onglet « 🔥 Chauds » : appelez et notez la date du prochain contact.");
    add("nouveaux", "orange", fresh.count, "nouveau(x) client(s) de plus de 24 h jamais appelé(s)", "Onglet « 🆕 Jamais contactés ».");
    add("taches", "orange", tasks.count, "tâche(s) de l'agenda en retard", "Onglet « 📅 Agenda » : faites-les ou cochez-les.");
  }

  return out.sort((a, b) => (a.level === b.level ? a.since.localeCompare(b.since) : a.level === "rouge" ? -1 : 1));
}

/** Analyse des 7 derniers jours, par membre : appels, résultats, part de refus, délai entre numéro copié et compte rendu. */
export async function weeklyAnalysis(db: SupabaseClient, members?: OpsMember[]) {
  const team = members || await opsMembers(db);
  const since = new Date(Date.now() - 7 * DAY).toISOString();
  const { data } = await db.from("team_activity").select("member_id,action,lead_id,at,detail").in("action", ["copy_number", "call_result"]).gte("at", since).order("at", { ascending: true }).limit(10000);
  const acts = (data || []) as Row[];
  return team.map(m => {
    const mine = acts.filter(a => Number(a.member_id) === m.id);
    const calls = mine.filter(a => a.action === "call_result");
    const results: Record<string, number> = {};
    for (const c of calls) { const r = String(c.detail?.result || "?"); results[r] = (results[r] || 0) + 1; }
    const reached = calls.filter(c => !["Injoignable", "Messagerie", "Mauvais numéro"].includes(String(c.detail?.result || "")));
    const refused = (results["Pas intéressé"] || 0) + (results["Déjà acheté ailleurs"] || 0);
    // Comptes rendus saisis moins de 40 s après le précédent : à vérifier (saisies en rafale).
    let burst = 0;
    for (let i = 1; i < calls.length; i++) if (new Date(calls[i].at).getTime() - new Date(calls[i - 1].at).getTime() < 40e3) burst++;
    const delays = calls.map(c => {
      const copy = [...mine].reverse().find(a => a.action === "copy_number" && a.lead_id === c.lead_id && a.at < c.at);
      return copy ? (new Date(c.at).getTime() - new Date(copy.at).getTime()) / 60000 : null;
    }).filter((x): x is number => x !== null && x < 240).sort((a, b) => a - b);
    return {
      member_id: m.id, name: m.name, calls: calls.length, reached: reached.length, results,
      refusal_share: reached.length ? Math.round((refused / reached.length) * 100) : null,
      median_report_min: delays.length ? Math.round(delays[Math.floor(delays.length / 2)] * 10) / 10 : null,
      burst,
      advice: reached.length >= 10 && refused / reached.length >= 0.5 ? "Beaucoup de refus : proposer le module « objections et conclusion » de l'Academy." : "",
    };
  });
}

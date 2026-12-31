/**
 * Liste d'appels du matin : chaque jour du lundi au samedi à 9 h (Paris), UN SMS au fondateur avec les 5 à 10 prospects
 * les plus chauds à appeler (nom, téléphone, ville, raison en 3 mots) + UN e-mail avec le classement complet.
 * Classement : rappel demandé > appel manqué non rappelé > réservation site non payée > prospect chaud > activité récente
 * > Leboncoin récent. Lecture seule sur le CRM ; aucun message au client.
 */
import { crmDatabase } from "./crm-agent";
import { brevoReady, OWNER_EMAIL, sendEmail, sendSms, SITE } from "./brevo";
import { whatsappOwner } from "./package-sender";
import { dataClient, readJson, writeJson } from "./datastore";
import { founderAlertPhones, parisHour, toGsm } from "./recruit-auto";
import { MOMENTS, isMoment, last9, prettyPhone, sourceLabel } from "./callback-request";

type Db = ReturnType<typeof crmDatabase>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
const DAY = 86400_000;
const NEODRIVE_PHONES = new Set(["676192234", "689781710", "628261446"]);
const STATE_PATH = "crm/appels-du-jour.json";

export type Signal = { label: string; points: number };
export type CallItem = { id: number; nom: string; tel: string; ville: string; source: string; score: number; reason: string; signals: string[]; detail: string };

const ts = (v: unknown) => { const t = v ? new Date(String(v)).getTime() : NaN; return Number.isFinite(t) ? t : 0; };
const hist = (l: Row): Row[] => (Array.isArray(l.history) ? l.history : []);
const evAt = (h: Row) => ts(h.at || h.sent_at);
const cleanName = (n: unknown) => { const s = String(n ?? "").replace(/\s+/g, " ").trim(); return /^(appel manqué|appel entrant|contact site|réservation)$/i.test(s) ? "" : s; };

/** Note d'un prospect : liste des signaux (le plus fort donne la raison). */
export function scoreLead(l: Row, res: Row | undefined, now = Date.now()): Signal[] {
  const out: Signal[] = [];
  const contacted = ts(l.last_contact_at);
  const h = hist(l);
  const cb = h.filter(x => x?.type === "callback_requested" && now - evAt(x) < 7 * DAY).sort((a, b) => evAt(b) - evAt(a))[0];
  if (cb && contacted < evAt(cb)) out.push({ label: "Rappel demandé", points: 100 });
  const wa = h.filter(x => x?.type === "callback_alert" && now - evAt(x) < 3 * DAY).sort((a, b) => evAt(b) - evAt(a))[0];
  if (wa && !cb) out.push({ label: "Veut être appelé", points: 85 });
  const missed = h.filter(x => x?.type === "missed_call" && now - evAt(x) < 5 * DAY).sort((a, b) => evAt(b) - evAt(a))[0];
  if (missed && contacted < evAt(missed)) out.push({ label: "Appel manqué", points: 75 });
  if (res) out.push({ label: "Réservation non payée", points: 65 });
  const rappel = ts(l.rappel);
  if (l.phase === "À rappeler" && (!rappel || rappel < now + DAY) && !cb && !wa) out.push({ label: "Rappel prévu", points: 45 });
  if (l.statut === "Chaud") out.push({ label: "Prospect chaud", points: 40 });
  const inbound = ts(l.last_inbound_at);
  if (inbound && now - inbound < DAY) out.push({ label: "A écrit hier", points: 35 });
  else if (inbound && now - inbound < 3 * DAY) out.push({ label: "A écrit récemment", points: 20 });
  if (/leboncoin/i.test(String(l.source || "")) && now - ts(String(l.created_at || "") + (String(l.created_at || "").match(/Z|[+-]\d\d:?\d\d$/) ? "" : "Z")) < 2 * DAY) out.push({ label: "Leboncoin récent", points: 25 });
  // Prospect « chaud » mais muet depuis longtemps : moins prioritaire.
  const lastActivity = Math.max(inbound, ...h.map(evAt));
  if (out.length && lastActivity && now - lastActivity > 21 * DAY && !res) out.push({ label: "inactif", points: -25 });
  return out.sort((a, b) => b.points - a.points);
}

export async function buildCallList(db: Db = crmDatabase(), now = new Date()) {
  const since = new Date(now.getTime() - 60 * DAY).toISOString();
  const [{ data: leads, error }, { data: resv }] = await Promise.all([
    db.from("leads").select("id,nom,telephone,ville,departement,annonce,source,statut,phase,rappel,history,created_at,updated_at,last_contact_at,last_inbound_at,modele_interesse,opted_out_at,assigned_to")
      .is("opted_out_at", null).not("telephone", "is", null).or("statut.is.null,statut.not.in.(Client,Perdu)").gte("updated_at", since).order("updated_at", { ascending: false }).limit(3000),
    db.from("reservations").select("id,telephone,lead_id,statut,modele,ville,created_at,paiement_confirme_at,acompte,source").gte("created_at", new Date(now.getTime() - 45 * DAY).toISOString()).limit(1000),
  ]);
  if (error) throw new Error(error.message);
  // Numéros déjà livrés / payés / annulés : jamais dans la liste.
  // Règle fondateur 23/12 : une réservation confirmée (livraison à organiser) n'est plus un appel de prospection.
  const { data: done } = await db.from("reservations").select("telephone").or("statut.in.(Livrée,Annulée,Confirmée),paiement_confirme_at.not.is.null").limit(5000);
  // Règle fondateur 15/12 puis 23/12 : les prospects confiés à un membre actif de l'équipe (Djina, Sandra…) sont appelés par lui, plus par le fondateur.
  const { data: closers } = await db.from("team_members").select("id").eq("active", true).in("role", ["closer", "logistique", "support"]).limit(50);
  const mine = new Set((closers || []).map(m => String(m.id)));
  const forFounder = (leads || []).filter(l => !mine.has(String(l.assigned_to ?? "")));
  return rankLeads(forFounder, resv || [], done || [], now);
}

/** Classement pur (sans base) : utilisé par la tâche planifiée et par les simulations. */
export function rankLeads(leads: Row[], resv: Row[], done: Row[], now = new Date()) {
  const closed = new Set(done.map(r => last9(r.telephone)));
  const unpaid = new Map<string, Row>();
  for (const r of resv) if (String(r.statut) === "Nouvelle" && !r.paiement_confirme_at && !(Number(r.acompte) > 0)) unpaid.set(last9(r.telephone), r);

  const seen = new Set<string>(); const items: CallItem[] = [];
  for (const l of leads) {
    const k = last9(l.telephone);
    if (k.length !== 9 || NEODRIVE_PHONES.has(k) || seen.has(k) || closed.has(k)) continue;
    seen.add(k);
    const res = unpaid.get(k);
    const sig = scoreLead(l, res, now.getTime());
    const score = sig.reduce((n, s) => n + s.points, 0);
    if (score <= 0 || !sig.length) continue;
    const cb = hist(l).filter(x => x?.type === "callback_requested").sort((a, b) => evAt(b) - evAt(a))[0];
    const detail = [
      cb && sig[0].label === "Rappel demandé" ? `préfère ${isMoment(cb.moment) ? MOMENTS[cb.moment as keyof typeof MOMENTS] : "n'importe quand"}${cb.question ? ` — « ${String(cb.question).slice(0, 120)} »` : ""}` : "",
      res ? `${res.modele || "réservation"} du ${new Date(res.created_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}` : "",
      l.annonce ? `annonce « ${String(l.annonce).slice(0, 60)} »` : "",
      l.modele_interesse && !res ? String(l.modele_interesse) : "",
    ].filter(Boolean).join(" · ");
    items.push({ id: l.id, nom: cleanName(l.nom), tel: prettyPhone(l.telephone), ville: String(l.ville || res?.ville || l.departement || ""), source: sourceLabel(l.source), score, reason: sig[0].label, signals: sig.filter(s => s.points > 0).map(s => s.label), detail });
  }
  items.sort((a, b) => b.score - a.score || b.id - a.id);
  // 5 à 10 appels : tous ceux avec un signal fort (≥ 60 points), au moins les 5 premiers, au plus 10.
  const strong = items.filter(i => i.score >= 60).length;
  const top = items.slice(0, Math.max(5, Math.min(10, strong)));
  return { top, all: items.slice(0, 60), total: items.length };
}

export function callListSms(top: CallItem[], now = new Date()) {
  const day = now.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "numeric" });
  const lines = top.map((i, n) => `${n + 1}. ${(i.nom || "Client").slice(0, 18)} ${i.tel.replace(/ /g, "")}${i.ville ? ` ${i.ville.slice(0, 14)}` : ""} - ${i.reason}`);
  return toGsm(`Appels du ${day} (${top.length}) :\n${lines.join("\n")}\nListe complete par e-mail.`);
}

export function callListHtml(r: ReturnType<typeof rankLeads>, now = new Date()) {
  const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch] as string));
  const day = now.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" });
  const row = (i: CallItem, n: number) => `<tr style="border-top:1px solid #eee${n < r.top.length ? ";background:#fff7f2" : ""}">
<td style="padding:8px 6px;vertical-align:top"><b>${n + 1}</b></td>
<td style="padding:8px 6px;vertical-align:top"><b>${esc(i.nom || "Client")}</b><br><a href="tel:${esc(i.tel.replace(/ /g, ""))}">${esc(i.tel)}</a>${i.ville ? `<br><span style="color:#666">${esc(i.ville)}</span>` : ""}</td>
<td style="padding:8px 6px;vertical-align:top"><b style="color:#b4410f">${esc(i.reason)}</b>${i.signals.length > 1 ? `<br><span style="color:#666;font-size:13px">${esc(i.signals.slice(1).join(" · "))}</span>` : ""}${i.detail ? `<br><span style="font-size:13px">${esc(i.detail)}</span>` : ""}</td>
<td style="padding:8px 6px;vertical-align:top;color:#666;font-size:13px">${esc(i.source)}<br>fiche ${i.id}<br>${i.score} pts</td></tr>`;
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.45;color:#111">
<h2 style="margin:0 0 4px">📞 Appels du ${esc(day)}</h2>
<p style="color:#555;margin:0 0 12px">Les ${r.top.length} premiers (fond orange) sont dans le SMS. ${r.total} prospects ont au moins un signal ; voici les ${r.all.length} premiers.</p>
<table style="border-collapse:collapse;width:100%">${r.all.map(row).join("")}</table>
<p style="margin-top:14px"><a href="${SITE}/crm" style="display:inline-block;background:#f05a28;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:bold">Ouvrir le CRM</a> &nbsp; <a href="${SITE}/rappel">Confier un rappel à l'équipe</a></p>
<p style="color:#888;font-size:12px">Classement : rappel demandé (100) · veut être appelé sur WhatsApp (85) · appel manqué non rappelé (75) · réservation site non payée (65) · rappel prévu (45) · prospect chaud (40) · a écrit dans les 24 h (35) / 72 h (20) · Leboncoin de moins de 48 h (25) · inactif depuis 3 semaines (−25).</p></div>`;
}

/** Tâche planifiée (lundi – samedi, 9 h Paris). force : ignore l'heure et le « déjà envoyé aujourd'hui ». */
export async function runMorningCalls(opts: { dry?: boolean; force?: boolean; now?: Date } = {}) {
  const now = opts.now || new Date();
  const wd = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", weekday: "short" }).format(now);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(now);
  if (!opts.force && !opts.dry) {
    if (wd === "Sun") return { skipped: "dimanche" };
    if (parisHour(now) !== 9) return { skipped: `il est ${parisHour(now)} h à Paris (envoi à 9 h)` };
  }
  const sb = dataClient();
  if (!opts.dry && !opts.force && sb) { const st = await readJson<{ day?: string }>(sb, STATE_PATH).catch(() => null); if (st?.day === day) return { skipped: "déjà envoyé aujourd'hui" }; }
  const r = await buildCallList(crmDatabase(), now);
  const sms = callListSms(r.top, now);
  if (opts.dry) return { dry: true, sms, smsLength: sms.length, top: r.top, total: r.total };
  if (!r.top.length) return { sent: 0, reason: "aucun prospect à appeler" };
  if (!brevoReady()) return { sent: 0, reason: "Brevo non connecté" };
  if (sb) await writeJson(sb, STATE_PATH, { day, at: now.toISOString() }).catch(() => {});
  let smsSent = 0, mailed = false;
  for (const p of founderAlertPhones()) { try { await sendSms(p, sms, "transactional"); smsSent++; } catch (e) { console.error("[APPELS-DU-JOUR] SMS", (e as Error).message); } }
  try { await whatsappOwner(sms, "Appels du jour"); } catch (e) { console.error("[APPELS-DU-JOUR] WhatsApp", (e as Error).message); }
  try { await sendEmail(OWNER_EMAIL, "Mansour", `📞 ${r.top.length} appels à passer aujourd'hui`, callListHtml(r, now)); mailed = true; } catch (e) { console.error("[APPELS-DU-JOUR] e-mail", (e as Error).message); }
  return { sms: smsSent, mailed, top: r.top.length, total: r.total };
}

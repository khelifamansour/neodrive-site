/**
 * Alertes de Hana (assistante WhatsApp) au fondateur, et résumé quotidien de 19 h.
 *
 * La fonction Supabase neodrive-whatsapp-agent met chaque alerte dans la table hana_alerts
 * (due_at reporté à 8 h quand elle arrive entre 22 h et 8 h, heure de Paris), puis appelle POST /api/crm/hana-alerts.
 * La tâche planifiée (GET, toutes les 15 min) rattrape ce qui reste et envoie le résumé du jour vers 19 h.
 *
 * Chaque alerte : 1 SMS transactionnel à chacun des numéros du fondateur (jamais le 06 76 19 22 34) + 1 e-mail,
 * sauf « client_commande » (client ayant réservé ou acheté, auquel Hana ne répond pas) : 1 seul SMS au 06 28 26 14 46.
 * Rien n'est jamais envoyé au client ici.
 */
import { crmDatabase } from "./crm-agent";
import { brevoReady, OWNER_EMAIL, sendEmail, sendSms, SITE } from "./brevo";
import { whatsappOwner } from "./package-sender";
import { toGsm } from "./recruit-auto";

type Db = ReturnType<typeof crmDatabase>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

const t9 = (p: unknown) => String(p ?? "").replace(/\D/g, "").slice(-9);
/** Numéros du fondateur pour les alertes Hana (le numéro de Hana, 06 76 19 22 34, est exclu). */
export const HANA_ALERT_PHONES = ["0689781710"].filter(p => t9(p) !== "676192234");
const MAX_PER_FLUSH = 15;

export const parisHour = (d = new Date()) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(d)) % 24;
export const quietHours = (d = new Date()) => { const h = parisHour(d); return h >= 22 || h < 8; };
export const parisDay = (d = new Date()) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
/** Minuit (Paris) du jour donné, en ISO. */
export function parisMidnightIso(d = new Date()) {
  const [y, m, day] = parisDay(d).split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, day, 0, 0));
  const off = new Date(guess.toLocaleString("en-US", { timeZone: "Europe/Paris" })).getTime() - new Date(guess.toLocaleString("en-US", { timeZone: "UTC" })).getTime();
  return new Date(guess.getTime() - off).toISOString();
}

const clean = (v: unknown, n = 120) => String(v ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch] as string));
const tel = (p: unknown) => { const d = String(p ?? "").replace(/\D/g, ""); return /^33\d{9}$/.test(d) ? `0${d.slice(2)}`.replace(/(\d{2})(?=\d)/g, "$1 ") : d ? `+${d}` : ""; };
const wa = (p: unknown) => `wa.me/${String(p ?? "").replace(/\D/g, "")}`;

const KIND: Record<string, { sms: string; subject: (n: string, p: Row) => string; title: string }> = {
  rappel: { sms: "A RAPPELER", subject: (n, p) => `URGENT : client à rappeler – ${n}${p.chaud ? " (CLIENT CHAUD)" : ""}`, title: "Ce client demande à être rappelé." },
  chaud: { sms: "CLIENT CHAUD", subject: n => `URGENT : CLIENT CHAUD – ${n}`, title: "CLIENT CHAUD : budget OK, besoin sous un mois, ville connue." },
  escalade_client: { sms: "CLIENT (deja commande) a rappeler", subject: n => `URGENT : client à rappeler – ${n} (déjà client)`, title: "Un client qui a déjà commandé a écrit à Hana : à traiter par l'équipe." },
  transfert: { sms: "Hana passe la main", subject: n => `URGENT : client à rappeler – ${n} (Hana passe la main)`, title: "Hana a passé la main à l'équipe (« je transmets à l'équipe »)." },
  panne: { sms: "Hana en panne, client sans reponse auto", subject: n => `URGENT : Hana en panne – ${n} attend une réponse`, title: "Hana n'a pas pu répondre (panne) : le client a reçu « je transmets à l'équipe »." },
  recrutement: { sms: "Candidat (WhatsApp) a traiter", subject: n => `Candidat à traiter (WhatsApp) – ${n}`, title: "Un candidat a écrit à Hana (mode recruteur) : question à traiter par le fondateur." },
};
/** Alertes enregistrées seulement (pas d'envoi) : elles figurent dans le résumé du soir. */
const LOG_ONLY = new Set(["panne_silencieuse", "transfert_info"]);

function details(p: Row) {
  const q: Row = p.qualif || {};
  return {
    ville: [q.ville, q.code_postal].filter(Boolean).join(" "),
    budget: [q.budget, q.paiement_comptant ? `paiement en une fois : ${q.paiement_comptant}` : "", q.budget_ok === true ? "budget OK" : q.budget_ok === false ? "budget insuffisant" : ""].filter(Boolean).join(", "),
    modele: q.modele || p.resa?.modele || "",
    delai: q.delai || "",
    usage: [q.usage, q.km_jour ? `${q.km_jour} km/jour` : "", q.temperature ? `prospect ${q.temperature}` : ""].filter(Boolean).join(", "),
    conducteur: [q.conducteur, q.age_conducteur ? `${q.age_conducteur}` : "", q.permis_am ? `permis AM : ${q.permis_am}` : ""].filter(Boolean).join(", "),
  };
}

/** Client ayant réservé ou acheté : Hana ne lui répond pas ; un seul SMS au 06 28 26 14 46 pour qu'il réponde lui-même. */
export const CLIENT_COMMANDE_PHONES = ["0689781710"].filter(p => t9(p) !== "676192234");
export function clientCommandeSms(a: Row, name: string) {
  const p: Row = a.payload || {};
  const texts: string[] = Array.isArray(p.texts) && p.texts.length ? p.texts : p.text ? [p.text] : [];
  const msg = clean(texts.join(" / "), 160);
  return toGsm(`CLIENT (a commande) ${clean(name, 40) || tel(a.phone) || "Client"} : « ${msg} » Repondre : ${wa(a.phone)}`).slice(0, 300);
}

export function alertSms(a: Row, name: string) {
  if (a.kind === "client_commande") return clientCommandeSms(a, name);
  const p: Row = a.payload || {}; const k = KIND[a.kind] || KIND.transfert; const d = details(p);
  return toGsm([
    `${k.sms}${a.kind === "rappel" && p.chaud ? " - CLIENT CHAUD" : ""} : ${clean(name, 30) || "Client"} ${tel(a.phone)}`,
    d.ville ? `, ${clean(d.ville, 30)}` : "",
    a.kind === "rappel" ? `. Pref : ${clean(p.creneau, 30) || "non precise"}` : "",
    d.budget ? `. Budget : ${clean(d.budget, 40)}` : a.kind === "rappel" || a.kind === "chaud" ? ". Budget : NON CONNU" : "",
    d.modele ? `. Modele : ${clean(d.modele, 20)}` : "",
    d.delai ? `. Pour : ${clean(d.delai, 25)}` : "",
    p.resa ? `. Commande ${p.resa.id} (${clean(p.resa.statut, 15)})` : "",
    p.reason ? `. ${clean(p.reason, 50)}` : "",
    p.resume ? `. ${clean(p.resume, 90).replace(/[.!\s]+$/, "")}` : p.text ? `. "${clean(p.text, 80)}"` : "",
    `. ${wa(a.phone)}`,
  ].join("")).slice(0, 400);
}

export function alertHtml(a: Row, name: string) {
  const p: Row = a.payload || {}; const k = KIND[a.kind] || KIND.transfert; const d = details(p);
  const row = (label: string, v: unknown) => v ? `<tr><td style="padding:4px 12px 4px 0;color:#666">${label}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>` : "";
  const digits = String(a.phone || "").replace(/\D/g, "");
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#111">
<p style="font-size:17px"><b>${esc(k.title)}</b>${a.kind === "rappel" && p.chaud ? ` <b style="color:#c0392b">CLIENT CHAUD</b>` : ""}</p>
<table>${row("Nom", name || "Client")}${row("Téléphone", tel(a.phone))}${row("Ville", d.ville)}${row("Budget", d.budget)}${row("Modèle", d.modele)}${row("Pour quand", d.delai)}${row("Usage", d.usage)}${row("Conducteur", d.conducteur)}${a.kind === "rappel" ? row("Moment préféré", p.creneau || "non précisé") : ""}${p.resa ? row("Commande", `n° ${p.resa.id} · ${p.resa.statut || ""}${p.resa.modele ? " · " + p.resa.modele : ""}`) : ""}${row("Raison", p.reason)}${row("Résumé", p.resume)}${row("Dernier message", p.text)}${row("Erreur", p.error)}</table>
<p>${digits ? `<a href="tel:+${digits}" style="display:inline-block;background:#f05a28;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Appeler ${esc(tel(a.phone))}</a> &nbsp; ` : ""}<a href="https://${wa(a.phone)}">Ouvrir WhatsApp (${esc(wa(a.phone))})</a></p>
<p><a href="${SITE}/crm">Ouvrir le CRM</a></p>
<p style="color:#888;font-size:12px">Alerte envoyée par Hana · L'équipe NeoDrive</p></div>`;
}

async function leadName(db: Db, phone: string) {
  const { data } = await db.from("leads").select("nom").ilike("telephone", `%${t9(phone)}`).order("id", { ascending: false }).limit(1);
  const n = String(data?.[0]?.nom || "").trim();
  return /^(contact whatsapp|appel|client)$/i.test(n) ? "" : n;
}

/** Envoie les alertes dues (jamais entre 22 h et 8 h, heure de Paris). */
export async function flushHanaAlerts(db: Db = crmDatabase(), now = new Date(), dry = false) {
  const { data, error } = await db.from("hana_alerts").select("*").eq("status", "pending").lte("due_at", now.toISOString()).order("id").limit(MAX_PER_FLUSH);
  if (error) throw new Error(error.message);
  const due = (data || []) as Row[];
  if (dry) return { pending: due.length, sms: await Promise.all(due.map(async a => alertSms(a, String(a.payload?.name || "") || await leadName(db, a.phone)))) };
  if (!due.length) return { pending: 0, sent: 0 };
  if (quietHours(now)) return { pending: due.length, sent: 0, skipped: "heures calmes (22 h – 8 h à Paris) : envoi à 8 h" };
  if (!brevoReady()) return { pending: due.length, sent: 0, skipped: "Brevo non connecté" };
  let sent = 0; const errors: string[] = [];
  for (const a of due) {
    const { data: claim } = await db.from("hana_alerts").update({ status: "sending", attempts: (a.attempts || 0) + 1 }).eq("id", a.id).eq("status", "pending").select("id");
    if (!claim?.length) continue;
    if (LOG_ONLY.has(a.kind)) { await db.from("hana_alerts").update({ status: "sent", sent_at: new Date().toISOString(), error: "enregistrée seulement (résumé du soir)" }).eq("id", a.id); continue; }
    const name = clean(a.payload?.name, 60) || await leadName(db, a.phone) || "";
    if (a.kind === "client_commande") {
      const errs: string[] = []; let sms = 0;
      for (const p of CLIENT_COMMANDE_PHONES) { try { await sendSms(p, clientCommandeSms(a, name), "transactional"); sms++; } catch (e) { errs.push(`SMS ${p} : ${(e as Error).message}`); } }
      try { if (await whatsappOwner(clientCommandeSms(a, name), "Client ayant commandé")) sms++; } catch (e) { errs.push(`WhatsApp : ${(e as Error).message}`); }
      await db.from("hana_alerts").update(sms ? { status: "sent", sent_at: new Date().toISOString(), error: null } : { status: (a.attempts || 0) + 1 >= 3 ? "failed" : "pending", error: errs.join(" ; ").slice(0, 500) }).eq("id", a.id);
      if (sms) sent++; else errors.push(...errs);
      continue;
    }
    const k = KIND[a.kind] || KIND.transfert;
    let sms = 0, mailed = false; const errs: string[] = [];
    const text = alertSms(a, name);
    for (const p of HANA_ALERT_PHONES) { try { await sendSms(p, text, "transactional"); sms++; } catch (e) { errs.push(`SMS ${p} : ${(e as Error).message}`); } }
    try { if (await whatsappOwner(text, "Alerte Hana")) sms++; } catch (e) { errs.push(`WhatsApp : ${(e as Error).message}`); }
    try { await sendEmail(OWNER_EMAIL, "Mansour", k.subject(name || tel(a.phone) || "Client", a.payload || {}), alertHtml(a, name), undefined, { priority: true, label: "alerte-hana" }); mailed = true; } catch (e) { errs.push(`e-mail : ${(e as Error).message}`); }
    const ok = sms > 0 || mailed;
    await db.from("hana_alerts").update(ok ? { status: "sent", sent_at: new Date().toISOString(), error: errs.length ? errs.join(" ; ").slice(0, 500) : null } : { status: (a.attempts || 0) + 1 >= 3 ? "failed" : "pending", error: errs.join(" ; ").slice(0, 500) }).eq("id", a.id);
    if (ok) sent++; else errors.push(...errs);
  }
  return { pending: due.length, sent, errors };
}

// ───────── résumé du soir ─────────
const filled = (v: unknown) => v !== null && v !== undefined && String(v).trim() !== "";
const isQualified = (q: Row) => (filled(q.ville) || filled(q.code_postal)) && [filled(q.budget) || filled(q.paiement_comptant) || typeof q.budget_ok === "boolean", filled(q.usage) || filled(q.conducteur) || filled(q.age_conducteur), filled(q.km_jour), filled(q.delai), filled(q.modele)].filter(Boolean).length >= 3;

export async function buildHanaDigest(db: Db = crmDatabase(), now = new Date()) {
  const since = parisMidnightIso(now);
  const [{ data: msgs }, { data: convs }, { data: alerts }] = await Promise.all([
    db.from("whatsapp_ai_processed").select("phone,status,skip_reason,created_at").gte("created_at", since).limit(5000),
    db.from("hana_conversations").select("phone,name,mode,qualif,resume,created_at,updated_at,rappel_creneau,handed_over_at,handover_reason").gte("updated_at", since).limit(2000),
    db.from("hana_alerts").select("id,phone,kind,payload,status,created_at").gte("created_at", since).neq("kind", "digest").order("id").limit(1000),
  ]);
  const M = (msgs || []) as Row[]; const C = (convs || []) as Row[]; const A = (alerts || []) as Row[];
  const phones = new Set(M.map(m => t9(m.phone)));
  const skipped: Record<string, number> = {};
  for (const m of M) if (m.status === "skipped") { const r = String(m.skip_reason || "autre").replace(/^transfert : .*/, "transfert"); skipped[r] = (skipped[r] || 0) + 1; }
  const qualified = C.filter(c => c.mode === "prospect" && isQualified(c.qualif || {}));
  const by = (k: string) => A.filter(a => a.kind === k);
  return {
    day: parisDay(now),
    conversations: phones.size,
    nouvelles: C.filter(c => c.created_at >= since).length,
    messages: M.length,
    repondus: M.filter(m => m.status === "sent").length,
    pannes: M.filter(m => m.status === "failed").length,
    sansReponse: skipped,
    clients: C.filter(c => c.mode === "client").length,
    candidats: C.filter(c => c.mode === "candidat").length,
    qualifies: qualified,
    rappels: by("rappel"),
    chauds: [...by("chaud"), ...by("rappel").filter(a => a.payload?.chaud)],
    escalades: [...by("client_commande"), ...by("escalade_client"), ...by("transfert"), ...by("transfert_info"), ...by("recrutement"), ...by("panne"), ...by("panne_silencieuse")],
  };
}

export function digestHtml(d: Awaited<ReturnType<typeof buildHanaDigest>>) {
  const line = (a: Row) => { const p = a.payload || {}; const q = p.qualif || {}; return `<li><b>${esc(p.name || "Client")}</b> ${esc(tel(a.phone))} — ${esc([q.ville || q.code_postal, q.modele, q.delai, p.creneau ? "rappel : " + p.creneau : "", p.reason].filter(Boolean).join(" · "))}${p.resume ? `<br><span style="color:#555">${esc(p.resume)}</span>` : ""} — <a href="https://${wa(a.phone)}">WhatsApp</a></li>`; };
  const list = (rows: Row[], f: (r: Row) => string) => rows.length ? `<ul>${rows.slice(0, 40).map(f).join("")}</ul>` : `<p style="color:#888">Aucun.</p>`;
  const KL: Record<string, string> = { client_commande: "a commandé (SMS au fondateur, Hana muette)", escalade_client: "déjà client", transfert: "Hana passe la main", transfert_info: "Hana passe la main (prospect non chaud, sans alerte)", recrutement: "candidat", panne: "panne", panne_silencieuse: "panne" };
  const silent = Object.entries(d.sansReponse).map(([k, v]) => `${esc(k)} : ${v}`).join(" · ") || "aucun";
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#111">
<h2 style="margin:0 0 8px">Hana — résumé du ${esc(d.day.split("-").reverse().join("/"))}</h2>
<p><b>${d.conversations}</b> conversation(s) (${d.nouvelles} nouvelle(s)), <b>${d.messages}</b> message(s) reçu(s), <b>${d.repondus}</b> réponse(s) envoyée(s)${d.pannes ? `, <b style="color:#c0392b">${d.pannes} panne(s)</b>` : ""}.<br>
Clients ayant commandé : ${d.clients} · candidats : ${d.candidats}.<br>
Messages sans réponse volontaire : ${silent}.</p>
<h3>📞 Rappels demandés (${d.rappels.length})</h3>${list(d.rappels, line)}
<h3>🔥 Clients chauds (${d.chauds.length})</h3>${list(d.chauds, line)}
<h3>✅ Prospects qualifiés (${d.qualifies.length})</h3>${list(d.qualifies, c => { const q = c.qualif || {}; return `<li><b>${esc(q.prenom || c.name || "Client")}</b> ${esc(tel(c.phone))} — ${esc([q.temperature, q.ville || q.code_postal, q.usage, q.km_jour ? q.km_jour + " km/j" : "", q.budget || (q.budget_ok ? "budget OK" : ""), q.modele, q.delai].filter(Boolean).join(" · "))}${c.resume ? `<br><span style="color:#555">${esc(c.resume)}</span>` : ""}</li>`; })}
<h3>⚠️ Escalades (${d.escalades.length})</h3>${list(d.escalades, a => line(a).replace("<li>", `<li>[${esc(KL[a.kind] || a.kind)}] `))}
<p><a href="${SITE}/crm">Ouvrir le CRM</a></p>
<p style="color:#888;font-size:12px">L'équipe NeoDrive · résumé automatique de Hana</p></div>`;
}

/** Résumé du jour (vers 19 h, heure de Paris), une seule fois par jour sauf force. */
export async function sendHanaDigest(db: Db = crmDatabase(), now = new Date(), opts: { force?: boolean; dry?: boolean } = {}) {
  const day = parisDay(now);
  if (!opts.force && parisHour(now) !== 19) return { digest: "pas encore l'heure (19 h)" };
  const { data: done } = await db.from("hana_alerts").select("id").eq("kind", "digest").gte("created_at", parisMidnightIso(now)).limit(1);
  if (done?.length && !opts.force) return { digest: "déjà envoyé aujourd'hui" };
  const d = await buildHanaDigest(db, now);
  if (opts.dry) return { digest: "simulation", resume: { ...d, qualifies: d.qualifies.length, rappels: d.rappels.length, chauds: d.chauds.length, escalades: d.escalades.length } };
  if (!brevoReady()) return { digest: "Brevo non connecté" };
  const { data: claim } = await db.from("hana_alerts").insert({ kind: "digest", status: "sending", payload: { day } }).select("id").single();
  try {
    await sendEmail(OWNER_EMAIL, "Mansour", `Hana aujourd'hui : ${d.conversations} conversation(s), ${d.rappels.length} rappel(s), ${d.chauds.length} chaud(s), ${d.escalades.length} escalade(s)`, digestHtml(d));
    if (claim) await db.from("hana_alerts").update({ status: "sent", sent_at: new Date().toISOString() }).eq("id", claim.id);
    return { digest: "envoyé", conversations: d.conversations };
  } catch (e) {
    if (claim) await db.from("hana_alerts").delete().eq("id", claim.id);
    return { digest: "échec", error: (e as Error).message };
  }
}

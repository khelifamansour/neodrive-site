"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CONFIRM_QUESTIONS } from "../../lib/team-pay";
import Dossier from "./Dossier";
import Factures from "./Factures";
import Logistique from "./Logistique";
import { MaJournee, Messages } from "./Journee";
import CompteRendu, { type CrStatus } from "./CompteRendu";
import { TRANSFER_REASONS, type TransferReason } from "../../lib/team-roles";
import CrmDashboard, { TempBadge, W as WARM, warmBtn, type Dash } from "./CrmDashboard";
import { MESSAGE_TYPES, MSG_TYPE_LIMITS, type MessageTypeKey } from "../../lib/team-message-types";
import type { QueueKind } from "../../lib/lead-temperature";
import Inbox from "./Inbox";

type Recu = { from: string; reason: string; note: string | null; at: string; seen?: boolean };
type Target = { id: number; name: string; role: string };
type Card = { notes?: string; hana_at?: string; recu?: Recu; last_note?: string; id: number; nom: string; ville: string; departement: string; modele: string; statut: string; phase: string; rappel: string | null; dernier: string | null; tel: string; email: string; source: string; annonce: string; arrive?: string | null; temp?: string | null; temp_reason?: string; file?: { kind: QueueKind; emoji: string; label: string } };
type Lead = Card & { historique: string; commentaire: string };
type Msg = { direction: string; body: string; created_at: string };
type TItem = { at: string; channel: string; from: "client" | "hana" | "neodrive" | "equipe" | "info"; who: string; body: string; status?: string };
type Thread = { items: TItem[]; resume: string; mode: string };
type Alert = { id: number; nom: string; ville: string; statut: string; client: number; hana: number; last_at: string; last_from: "client" | "hana"; preview: string };
type MtState = { blocked: string | null; sent_at: string | null; whatsapp: boolean; last_result: string | null; called: boolean };
const CH_ICON: Record<string, string> = { whatsapp: "💬 WhatsApp", sms: "📱 SMS", email: "✉️ E-mail", telephone: "📞 Appel", autre: "•" };
const BUBBLE: Record<TItem["from"], string> = { client: "#f1f1f1", hana: "#e7f0ff", neodrive: "#fff4e5", equipe: "#dcf8c6", info: "transparent" };
type Resa = { id: number; modele: string; couleur: string; total: number | null; statut: string; created_at: string; date_promise: string | null };
/* Palette chaleureuse de la case « réservation » : orange #e8592a / #f47a3b, crème #fbf7f1, doux #fff1e8, ligne #ece6dd. */
const C = { bg: "#fbf7f1", card: "#fff", line: "#ece6dd", ink: "#16202e", mute: "#6f6a64", brand: "#e8592a", brand2: "#f47a3b", soft: "#fff1e8", resa: "#fff7f3", resaLine: "#f8c8b0", ok: "#15803d", bad: "#b91c1c" };
const box: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: 14, margin: "10px 0" };
const btn = (bg = C.ink): React.CSSProperties => ({ padding: "10px 14px", borderRadius: 12, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit" });
const ghost: React.CSSProperties = { padding: "9px 14px", borderRadius: 12, border: `1px solid ${C.line}`, background: "#fff", color: C.ink, fontWeight: 700, cursor: "pointer", font: "inherit" };
const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: 11, borderRadius: 12, border: `1px solid ${C.line}`, font: "inherit", fontSize: 16, background: "#fff", color: C.ink };
const dt = (s: string | null) => s ? new Date(s).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—";
/** « +33612345678 » → « 06 12 34 56 78 » (affichage ; la copie garde le numéro tel quel). */
const fmtTel = (t: string) => { const d = String(t || "").replace(/\D/g, "").replace(/^0033/, "0").replace(/^33(?=\d{9}$)/, "0"); return d.length === 10 ? d.replace(/(\d{2})(?=\d)/g, "$1 ") : t; };
const dday = (s: string | null | undefined) => { if (!s) return { d: "—", t: "", today: false }; const x = new Date(s); const today = x.toDateString() === new Date().toDateString(); return { d: today ? "Aujourd'hui" : x.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" }), t: x.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), today }; };

/**
 * Menu déroulant « Résultat de l'appel » : libellés simples, reliés aux résultats existants (lib/team.ts CALL_RESULTS,
 * rapports et paie inchangés). Chaque choix pré-remplit un commentaire court, modifiable.
 */
const RESULT_OPTIONS: { key: string; label: string; result: string; note: string }[] = [
  { key: "chaud", label: "🔥 Client chaud", result: "Intéressé", note: "Client joint, intéressé et chaud : à relancer rapidement." },
  { key: "rappele", label: "📞 Déjà rappelé", result: "À rappeler", note: "Client déjà rappelé, échange fait, suite à prévoir." },
  { key: "injoignable", label: "📵 Injoignable / messagerie", result: "Injoignable", note: "Pas de réponse : sonne dans le vide ou messagerie." },
  { key: "plus_tard", label: "⏰ Rappeler plus tard", result: "À rappeler", note: "Client joint, demande à être rappelé plus tard." },
  { key: "pas_interesse", label: "🙅 Pas intéressé", result: "Pas intéressé", note: "Client joint, n'est pas intéressé pour le moment." },
  { key: "deja_achete", label: "🛒 Déjà acheté ailleurs", result: "Déjà acheté ailleurs", note: "Client joint, a déjà acheté un véhicule ailleurs." },
  { key: "mauvais", label: "❌ Mauvais numéro", result: "Mauvais numéro", note: "Numéro erroné ou non attribué." },
  { key: "reserve", label: "✅ Le client a réservé / confirmé", result: "Réservation", note: "" },
  { key: "devis", label: "📄 Devis envoyé", result: "Devis envoyé", note: "Client joint, devis envoyé, il attend pour décider." },
  { key: "messagerie", label: "📭 Messagerie, message vocal laissé", result: "Messagerie", note: "Messagerie : message vocal laissé." },
];
const NO_ANSWER = ["Injoignable", "Messagerie", "Mauvais numéro"];
const PAY_NOTE = 30; // échange compté dans la paie à partir de 30 caractères (lib/team-pay-server.ts)
/** Message type adapté au résultat (null : pas de message pour ce résultat). */
const mtFor = (result: string): MessageTypeKey | null => (Object.keys(MESSAGE_TYPES) as MessageTypeKey[]).find(k => (MESSAGE_TYPES[k].afterResults as readonly string[]).includes(result)) || null;
/** Fenêtre d'envoi des messages types (heure de Paris, lundi–samedi). */
const sendWindowOk = () => { const n = new Date(); const h = Number(n.toLocaleString("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hour12: false })); const wd = n.toLocaleDateString("en-GB", { timeZone: "Europe/Paris", weekday: "short" }); return wd !== "Sun" && h >= MSG_TYPE_LIMITS.fromHour && h < MSG_TYPE_LIMITS.toHour; };

async function api(body: object, method = "POST") {
  const r = await fetch("/api/equipe", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!r) throw new Error("Pas de connexion internet : vérifiez le réseau et réessayez.");
  const j = await r.json().catch(() => ({ ok: false, error: `Erreur du serveur (${r.status}) : réessayez dans un instant.` }));
  if (j.logout) throw Object.assign(new Error(j.error || "Session expirée"), { logout: true });
  if (!j.ok) throw new Error(j.error || "Erreur");
  return j;
}
/** Dossier et factures du membre : /api/equipe/dossier. */
async function dossierApi<T = Record<string, unknown>>(body: object): Promise<T> {
  const r = await fetch("/api/equipe/dossier", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ ok: false, error: r.status === 413 ? "Envoi trop lourd." : "Erreur réseau : vérifiez votre connexion et réessayez." }));
  if (j.logout) throw Object.assign(new Error(j.error || "Session expirée"), { logout: true });
  if (!j.ok) throw new Error(j.error || "Erreur");
  return j as T;
}

/** « 💬 Mes remarques sur le CRM » : toujours en haut, enregistré dans team_feedback (catégorie Plateforme / CRM). */
function Remarques({ api: call }: { api: (b: object) => Promise<{ ok: boolean }> }) {
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [ok, setOk] = useState(""); const [err, setErr] = useState("");
  const send = async () => {
    if (text.trim().length < 5) { setErr("Écrivez quelques mots (5 caractères au moins)."); return; }
    setBusy(true); setErr(""); setOk("");
    try { await call({ action: "fb_send", category: "plateforme", body: text }); setText(""); setOk(`✅ Remarque enregistrée à ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}, merci ! Mansour la lit.`); }
    catch (e) { setErr(`⚠️ Non enregistrée : ${(e as Error).message}`); } finally { setBusy(false); }
  };
  return <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: "8px 10px", margin: "10px 0" }}>
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <b className="eq-hide-sm" style={{ whiteSpace: "nowrap", fontSize: 15 }}>💬 Mes remarques sur le CRM</b>
      <input value={text} onChange={e => { setText(e.target.value); setOk(""); }} onKeyDown={e => { if (e.key === "Enter") send(); }} placeholder="💬 Une remarque sur le CRM ? Ce qui gêne, ce qui manque…" style={{ ...input, flex: "1 1 180px", minWidth: 0, width: "auto", padding: "9px 11px", fontSize: 15 }} />
      <button onClick={send} disabled={busy} style={{ ...btn(C.brand), padding: "9px 14px", opacity: busy ? 0.6 : 1 }}>{busy ? "Envoi…" : "Envoyer"}</button>
    </div>
    {ok ? <div style={{ color: C.ok, fontWeight: 700, marginTop: 6 }}>{ok}</div> : null}
    {err ? <div style={{ color: C.bad, fontWeight: 700, marginTop: 6 }}>{err}</div> : null}
  </div>;
}

/** Section prioritaire en tête de liste (« 📞 Transmis par Mansour », rappels demandés) : grosses lignes, numéro à copier, note du fondateur. */
function PrioBox({ tone, title, sub, items, total, more, moreLabel, onOpen, onCopy, copied, active, showNotes }: { tone: "orange" | "blue"; title: string; sub: string; items: Card[]; total?: number; more?: () => void; moreLabel?: string; onOpen: (id: number) => void; onCopy: (id: number, t: string) => void; copied: number | null; active?: number; showNotes?: boolean }) {
  const T = tone === "orange" ? { bg: "linear-gradient(135deg,#fff3ea 0%,#ffe6d6 100%)", line: "#f3b08f", badge: C.brand, ink: "#9a3412" } : { bg: "linear-gradient(135deg,#f5f8ff 0%,#e8efff 100%)", line: "#c9dafb", badge: "#1d4ed8", ink: "#1e3a8a" };
  return <section style={{ background: T.bg, border: `1px solid ${T.line}`, borderRadius: 18, padding: "12px 12px 8px", margin: "10px 0" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "0 2px" }}>
      <span style={{ fontWeight: 900, fontSize: 19, color: T.ink }}>{title}</span>
      <span style={{ background: T.badge, color: "#fff", borderRadius: 999, padding: "3px 12px", fontWeight: 900, fontSize: 14 }}>{total ?? items.length} en attente</span>
    </div>
    <div style={{ color: T.ink, fontSize: 14, margin: "4px 2px 8px", opacity: 0.85 }}>{sub}</div>
    {items.map(l => { const num = /^[\d ]{10,}$/.test(l.tel); return <div key={l.id} role="button" tabIndex={0} onClick={() => onOpen(l.id)} onKeyDown={e => { if (e.key === "Enter") onOpen(l.id); }} style={{ background: "#fff", border: `1px solid ${active === l.id ? C.brand : C.line}`, borderRadius: 14, padding: "10px 12px", margin: "0 0 8px", cursor: "pointer", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
      <div style={{ flex: "1 1 220px", minWidth: 0 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><b style={{ fontSize: 17 }}>{l.nom}</b>{tone === "orange" ? <span style={{ background: C.soft, color: "#b4461b", border: `1px solid ${C.resaLine}`, borderRadius: 999, padding: "1px 9px", fontSize: 12, fontWeight: 800 }}>Transmis par Mansour</span> : null}{l.temp ? <TempBadge t={l.temp} /> : null}<span style={{ color: C.mute, fontSize: 13 }}>{l.arrive ? `arrivé le ${dt(l.arrive)}` : ""}</span></div>
        {showNotes && l.notes ? <div style={{ fontSize: 14, color: C.ink, marginTop: 4, whiteSpace: "pre-wrap" }}>💬 {l.notes}</div> : <div className="crm-ell" style={{ fontSize: 13, color: C.mute, marginTop: 2 }}>{l.phase || l.statut}{l.temp_reason ? ` · ${l.temp_reason}` : ""}</div>}
      </div>
      {num ? <button onClick={e => { e.stopPropagation(); onCopy(l.id, l.tel); }} style={{ border: `2px solid ${copied === l.id ? C.ok : T.line}`, background: copied === l.id ? "#effaf2" : "#fff", color: copied === l.id ? C.ok : C.ink, borderRadius: 12, padding: "8px 12px", fontWeight: 900, fontSize: 17, cursor: "copy", font: "inherit", whiteSpace: "nowrap" }}>{copied === l.id ? "✅ Copié" : `📋 ${l.tel}`}</button> : <span style={{ color: C.mute }}>{l.tel}</span>}
      <span style={{ ...btn(C.brand), padding: "9px 14px", whiteSpace: "nowrap" }}>Ouvrir ›</span>
    </div>; })}
    {more ? <button onClick={more} style={{ ...ghost, padding: "6px 12px", fontSize: 14, marginBottom: 4 }}>{moreLabel}</button> : null}
  </section>;
}

const CSS = `
.crm-head,.crm-row{display:grid;grid-template-columns:128px minmax(0,1.3fr) 172px 98px minmax(0,1.4fr) 22px;grid-template-areas:"date name tel temp stat go";gap:10px;align-items:center}
.crm-head{padding:0 14px 6px;font-size:12px;font-weight:800;color:${C.mute};text-transform:uppercase;letter-spacing:.04em}
.crm-row{background:#fff;border:1px solid ${C.line};border-radius:14px;padding:10px 14px;margin:6px 0;cursor:pointer;transition:background .15s,border-color .15s;text-align:left;width:100%;box-sizing:border-box;font:inherit;color:${C.ink}}
.crm-row:hover{background:${C.resa};border-color:${C.resaLine}}
.crm-row.on{background:${C.soft};border-color:${C.brand};box-shadow:0 0 0 2px rgba(232,89,42,.18)}
.crm-date{grid-area:date}.crm-name{grid-area:name;min-width:0}.crm-tel{grid-area:tel}.crm-temp{grid-area:temp}.crm-stat{grid-area:stat;min-width:0}.crm-go{grid-area:go;color:${C.brand};font-weight:900;font-size:20px;text-align:right}
.crm-ell{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.crm-panel{position:fixed;z-index:40;background:${C.bg};box-shadow:-12px 0 40px rgba(60,30,10,.22);overflow-y:auto;overscroll-behavior:contain;top:0;right:0;bottom:0;width:min(640px,56vw)}
.crm-backdrop{position:fixed;inset:0;z-index:39;background:rgba(30,20,10,.18)}
.crm-wrap{max-width:1180px;margin:0 auto}
@media (min-width:1101px){.crm-backdrop{display:none}.crm-wrap.crm-shift{margin:0 min(640px,56vw) 0 0}}
@media (min-width:1101px) and (max-width:1600px){
 .crm-shift .crm-head{display:none}
 .crm-shift .crm-row{grid-template-columns:minmax(0,1fr) auto auto;grid-template-areas:"name temp tel" "stat stat date";gap:4px 10px}
 .crm-shift .crm-go{display:none}
}
@media (max-width:1100px){.crm-panel{top:auto;left:0;width:auto;height:94vh;border-radius:22px 22px 0 0;box-shadow:0 -12px 40px rgba(60,30,10,.25)}}
.eq-tabs{display:flex;gap:6px;margin:10px 0 4px;flex-wrap:wrap}
@media (max-width:760px){
 .eq-tabs{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px;-webkit-overflow-scrolling:touch}
 .eq-tabs>*{flex:0 0 auto}
 .eq-actions>*{padding:8px 11px !important;font-size:14px !important}
 .eq-hide-sm{display:none !important}
 .eq-title{font-size:18px !important}
 .crm-head{display:none}
 .crm-row{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"name temp" "tel tel" "stat stat" "date go";gap:6px 8px}
 .crm-go{font-size:16px}
}
`;

export default function Equipe() {
  const [me, setMe] = useState<{ member: { name: string; role: string; expires_at: string | null }; crm?: boolean; total: number; results: string[]; has_pay?: boolean; academy?: boolean; logistique?: boolean; today: { calls: number; messages: number }; cr?: CrStatus | null; transfer?: { targets: Target[]; later: (Target & { from: string })[]; received: number }; tools?: { id: number; label: string; url: string; login: string | null; password: string | null }[] } | null>(null);
  const [state, setState] = useState<"load" | "login" | "in">("load");
  const [code, setCode] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  // « 🆕 Nouveaux » par défaut : les clients arrivés ou ajoutés ces 3 derniers jours, les plus récents en haut.
  const [filter, setFilter] = useState("arrives"); const [order, setOrder] = useState<"anciens" | "recents" | "melange">("recents"); const [page, setPage] = useState(0); const [list, setList] = useState<Card[]>([]); const [more, setMore] = useState(false);
  const [search, setSearch] = useState(""); const [listBusy, setListBusy] = useState(false); const firstList = useRef(true);
  const [lead, setLead] = useState<Lead | null>(null); const [msgs, setMsgs] = useState<Msg[]>([]); const [canWa, setCanWa] = useState(false); const [tel, setTel] = useState<string | null>(null);
  const [opt, setOpt] = useState(""); const [note, setNote] = useState(""); const [next, setNext] = useState(""); const [wa, setWa] = useState(""); const [busy, setBusy] = useState("");
  const [formErr, setFormErr] = useState(""); const [saved, setSaved] = useState<{ id: number; text: string } | null>(null);
  const [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null); const toastT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clock = useRef<string>(""); const panel = useRef<HTMLDivElement | null>(null); const noteRef = useRef<HTMLTextAreaElement | null>(null);
  const [thread, setThread] = useState<Thread | null>(null); const [alerts, setAlerts] = useState<Alert[]>([]); const [alertTotal, setAlertTotal] = useState(0); const [alertsAll, setAlertsAll] = useState(false);
  const [tab, setTab] = useState<"crm" | "dossier" | "factures" | "logistique">("crm");
  const [resas, setResas] = useState<Resa[]>([]); const [conf, setConf] = useState<{ id: number; answers: Record<string, boolean>; note: string } | null>(null);
  const [copied, setCopied] = useState<number | null>(null); const [cnote, setCnote] = useState("");
  const [crOk, setCrOk] = useState(false);
  const [hanaOpen, setHanaOpen] = useState(true);
  const [dash, setDash] = useState<Dash | null>(null); const [mt, setMt] = useState<MtState | null>(null);
  const [recu, setRecu] = useState<Recu | null>(null); const [tf, setTf] = useState<{ reason: TransferReason | ""; to: number | ""; note: string } | null>(null);
  const [prio, setPrio] = useState<{ transmis: Card[]; rappels: Card[] } | null>(null); const [unread, setUnread] = useState(0); const [rapAll, setRapAll] = useState(false);
  const res = RESULT_OPTIONS.find(o => o.key === opt)?.result || "";

  const say = useCallback((text: string, bad = false) => { setToast({ text, bad }); if (toastT.current) clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(null), bad ? 6000 : 3500); }, []);
  const fail = useCallback((e: unknown) => { const x = e as Error & { logout?: boolean }; if (x.logout) { setState("login"); setMe(null); setLead(null); } setErr(x.message); say(`⚠️ ${x.message}`, true); }, [say]);
  const loadMe = useCallback(async () => { try { const j = await api({ action: "me" }); setMe(j); if (j.logistique && !j.crm) setTab(t => t === "crm" ? "logistique" : t); setState("in"); } catch (e) { setState("login"); if ((e as { logout?: boolean }).logout) setErr(""); } }, []);
  const q = search.trim().length >= 2 ? search.trim() : "";
  const loadList = useCallback(async () => {
    setListBusy(true);
    try {
      const j = await api({ action: "list", filter, page, order, ...(q ? { q } : {}) });
      // Premier affichage : si personne n'est arrivé ces 3 derniers jours, on montre tous les clients.
      if (firstList.current && !q && filter === "arrives" && !j.leads.length) { firstList.current = false; setFilter("tous"); return; }
      firstList.current = false; setList(j.leads); setMore(j.more);
    } catch (e) { fail(e); } finally { setListBusy(false); }
  }, [filter, page, order, q, fail]);

  const loadAlerts = useCallback(async () => { try { const j = await api({ action: "alerts" }); setAlerts(j.alerts || []); setAlertTotal(j.total || 0); } catch (e) { fail(e); } }, [fail]);
  const loadPrio = useCallback(async () => { try { const j = await api({ action: "priority" }); setPrio({ transmis: j.transmis || [], rappels: j.rappels || [] }); } catch { /* sections facultatives */ } }, []);
  const loadDash = useCallback(async () => { try { const j = await api({ action: "dashboard" }); setDash(j); } catch (e) { if ((e as { logout?: boolean }).logout) fail(e); } }, [fail]);
  const seenAll = async () => { setBusy("seen"); try { await api({ action: "seen_all" }); setAlerts([]); setAlertTotal(0); } catch (e) { fail(e); } finally { setBusy(""); } };

  useEffect(() => { loadMe(); try { const o = localStorage.getItem("equipe_order"); if (o === "recents" || o === "anciens" || o === "melange") setOrder(o); } catch {} }, [loadMe]);
  // Alertes : nouveaux messages client / échanges Hana depuis la dernière consultation (toutes les 2 minutes).
  useEffect(() => { if (state !== "in" || !me?.crm) return; loadAlerts(); const it = setInterval(loadAlerts, 120000); return () => clearInterval(it); }, [state, me?.crm, loadAlerts]);
  // Liste : à chaque changement de filtre / page / ordre ; la recherche attend 300 ms après la dernière touche.
  useEffect(() => { if (state !== "in") return; const t = setTimeout(loadList, q ? 300 : 0); return () => clearTimeout(t); }, [state, loadList, q]);
  // Tableau de bord (file, températures, progression) : au chargement puis toutes les 3 minutes.
  useEffect(() => { if (state !== "in") return; loadDash(); const it = setInterval(loadDash, 180000); return () => clearInterval(it); }, [state, loadDash]);
  useEffect(() => { if (state !== "in" || !me?.crm) return; loadPrio(); const it = setInterval(loadPrio, 120000); return () => clearInterval(it); }, [state, me?.crm, loadPrio]);
  // Temps de travail : un signal par minute quand l'onglet est visible.
  useEffect(() => {
    if (state !== "in") return;
    const ping = () => api({ action: "ping", visible: document.visibilityState === "visible" }).catch(fail);
    ping(); const it = setInterval(ping, 60000); const vis = () => { if (document.visibilityState === "visible") ping(); };
    document.addEventListener("visibilitychange", vis); return () => { clearInterval(it); document.removeEventListener("visibilitychange", vis); };
  }, [state, fail]);
  // Échap ferme la fiche.
  useEffect(() => { if (!lead) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); });
  clock.current = new Date().toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

  const login = async (e: React.FormEvent) => { e.preventDefault(); setErr(""); setBusy("login"); try { await api({ action: "login", code }); setCode(""); await loadMe(); } catch (x) { setErr((x as Error).message); } finally { setBusy(""); } };
  const logout = async () => { try { await api({ action: "logout" }); } catch { /* déconnecté */ } setState("login"); setMe(null); setLead(null); };
  /** Ouvre la fiche dans le panneau (à droite sur ordinateur, en bas sur téléphone) : la liste reste en place derrière. */
  const open = async (id: number) => {
    setErr(""); setMsg(""); setBusy("lead");
    try {
      const j = await api({ action: "lead", id });
      setLead(j.lead); setMsgs(j.messages); setThread(j.thread || null); setAlerts(a => a.filter(x => x.id !== id)); setCanWa(j.canWhatsapp); setTel(j.tel); setResas(j.reservations || []); setRecu(j.recu || null);
      setTf(null); setConf(null); setOpt(""); setNote(""); setNext(""); setWa(""); setCnote(""); setMt(null); setFormErr(""); setSaved(null);
      requestAnimationFrame(() => panel.current?.scrollTo({ top: 0 }));
      api({ action: "message_type_state", id }).then(setMt).catch(() => null);
      return j as { tel?: string | null };
    } catch (e) { fail(e); return null; } finally { setBusy(""); }
  };
  const close = () => { setLead(null); setErr(""); setMsg(""); if (me?.crm) loadAlerts(); };
  const pick = (k: string) => { const o = RESULT_OPTIONS.find(x => x.key === k); setOpt(k); setFormErr(""); setSaved(null); if (o && (!note.trim() || RESULT_OPTIONS.some(x => x.note === note))) setNote(o.note); requestAnimationFrame(() => { const t = noteRef.current; if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }); };
  const minNote = res === "Réservation" ? 15 : NO_ANSWER.includes(res) ? 3 : 10;

  /** Enregistre le compte rendu ; erreurs affichées juste sous le bouton. Renvoie true si c'est enregistré. */
  const saveCall = async (): Promise<boolean> => {
    if (!lead) return false;
    if (!res) { setFormErr("1️⃣ Choisissez d'abord le résultat de l'appel dans le menu déroulant."); return false; }
    if (note.trim().length < minNote) { setFormErr(res === "Réservation" ? "2️⃣ Réservation / confirmation : écrivez ce qui s'est dit (modèle, couleur, date, paiement…). C'est ce qui vous attribue la vente." : `2️⃣ Écrivez un commentaire, même court (${minNote} caractères au moins).`); noteRef.current?.focus(); return false; }
    setBusy("res"); setFormErr(""); setSaved(null);
    try {
      const j = await api({ action: "call_result", id: lead.id, result: res, note, next: next ? new Date(next).toISOString() : "" });
      const at = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      const line = j.line || "";
      setLead(l => l && l.id === lead.id ? { ...l, historique: `${l.historique ? l.historique + "\n" : ""}${line}`, phase: j.phase || res, statut: j.statut || l.statut, rappel: j.rappel ?? l.rappel } : l);
      setList(ls => ls.map(x => x.id === lead.id ? { ...x, phase: j.phase || res, statut: j.statut || x.statut, last_note: line || x.last_note, rappel: j.rappel ?? x.rappel } : x));
      setMt(m => m ? { ...m, called: true, last_result: res } : m);
      setSaved({ id: lead.id, text: `✅ Enregistré à ${at} : ${RESULT_OPTIONS.find(o => o.key === opt)?.label || res}` });
      say("✅ Compte rendu enregistré");
      loadMe(); loadDash(); loadPrio();
      return true;
    } catch (e) {
      const x = e as Error & { logout?: boolean };
      if (x.logout) { fail(e); return false; }
      setFormErr(`⚠️ Pas enregistré : ${x.message}`); return false;
    } finally { setBusy(""); }
  };
  /** « 📱 Envoyer le SMS » / « 💬 WhatsApp » : message type fixe envoyé par NeoDrive (garde-fous côté serveur), après le compte rendu (enregistré au même clic s'il ne l'est pas encore). */
  const sendMsg = async (channel: "sms" | "whatsapp") => {
    if (!lead) return;
    const k = mtFor(res || mt?.last_result || "");
    if (!k) { setFormErr("Choisissez d'abord le résultat de l'appel : le message adapté s'affiche ensuite."); return; }
    // Compte rendu obligatoire avant le message : enregistré au même clic s'il ne l'est pas encore.
    if (saved?.id !== lead.id && (res || !mt?.called)) { if (!(await saveCall())) return; }
    setBusy("mt"); setFormErr("");
    try {
      const j = await api({ action: "message_type", id: lead.id, type: k, channel });
      const label = channel === "whatsapp" ? "WhatsApp" : "SMS";
      setLead(l => l && l.id === lead.id ? { ...l, historique: `${l.historique ? l.historique + "\n" : ""}${j.line}` } : l);
      setMt(m => m ? { ...m, sent_at: new Date().toISOString() } : m);
      setSaved({ id: lead.id, text: `✅ Enregistré et ${label} envoyé au client (« ${MESSAGE_TYPES[k].label} »).` });
      say(`✅ ${label} envoyé par NeoDrive`); loadMe();
    } catch (e) { const x = e as Error & { logout?: boolean }; if (x.logout) fail(e); else setFormErr(`⚠️ Message non envoyé : ${x.message}`); }
    finally { setBusy(""); }
  };
  /** « 📞 Appeler le suivant » : ouvre la 1re fiche de la file « 🎯 À appeler maintenant » et copie son numéro. */
  const callNext = async () => {
    setErr(""); setMsg(""); setBusy("next");
    try {
      const j = await api({ action: "list", filter: "file", page: 0 });
      setSearch(""); setFilter("file"); setPage(0); setList(j.leads); setMore(j.more);
      const n = (j.leads as Card[]).find(x => x.id !== lead?.id); if (!n) { say("🎉 Plus personne dans la file pour l'instant."); loadDash(); return; }
      setBusy("");
      const f = await open(n.id);
      if (f?.tel) await copyNum(n.id, String(f.tel));
    } catch (e) { fail(e); } finally { setBusy(b => b === "next" ? "" : b); }
  };
  const draft = async () => { if (!lead) return; setBusy("draft"); try { const j = await api({ action: "draft", id: lead.id }); setWa(j.text || ""); } catch (e) { fail(e); } finally { setBusy(""); } };
  const sendWa = async () => { if (!lead) return; setBusy("wa"); try { await api({ action: "whatsapp", id: lead.id, text: wa }); say("✅ Message WhatsApp envoyé."); setMsgs(m => [...m, { direction: "outbound", body: wa, created_at: new Date().toISOString() }]); setWa(""); loadMe(); } catch (e) { fail(e); } finally { setBusy(""); } };
  const saveConf = async () => {
    if (!lead || !conf) return;
    if (CONFIRM_QUESTIONS.some(q => conf.answers[q.key] === undefined)) { say("Répondez aux 3 questions.", true); return; }
    setBusy("conf"); setErr("");
    try { const j = await api({ action: "confirm_reservation", id: lead.id, reservation_id: conf.id, answers: conf.answers, note: conf.note }); say(j.confirmed ? "✅ Confirmation ferme enregistrée. Merci !" : "⚠️ Hésitation notée : la réservation ne sera pas planifiée pour l'instant."); setConf(null); await open(lead.id); }
    catch (e) { fail(e); } finally { setBusy(""); }
  };
  const dApi = useCallback(async <T,>(body: object) => { try { return await dossierApi<T>(body); } catch (e) { if ((e as { logout?: boolean }).logout) fail(e); throw e; } }, [fail]);
  /** « Ma journée » et « Messages et rapports » : même API, la déconnexion renvoie à l'écran de connexion. */
  const jApi = useCallback(async (body: object) => { try { return await api(body); } catch (e) { if ((e as { logout?: boolean }).logout) fail(e); throw e; } }, [fail]);
  const done = useCallback((m: string) => { setErr(""); setMsg(m); }, []);

  /** Clic sur le numéro : copié dans le presse-papiers (tracé « copy_number »), à coller dans Hangouts. */
  const copyNum = async (id: number, t: string) => { try { await navigator.clipboard.writeText(t.replace(/\s/g, "")); setCopied(id); setTimeout(() => setCopied(c => c === id ? null : c), 2500); say("📋 Numéro copié — collez-le dans Hangouts"); api({ action: "copy_number", id }).catch(() => null); } catch { say("Copie impossible : sélectionnez le numéro à la souris puis Ctrl+C.", true); } };
  const addNote = async () => { if (!lead) return; setBusy("note"); setErr(""); try { const j = await api({ action: "note", id: lead.id, note: cnote, next: next ? new Date(next).toISOString() : undefined }); setLead({ ...lead, historique: `${lead.historique ? lead.historique + "\n" : ""}${j.line}` }); setCnote(""); say("✅ Commentaire ajouté à l'historique."); } catch (e) { fail(e); } finally { setBusy(""); } };
  /** « ➡️ Passer à… » : destinataire proposé selon la raison (crédit / réservé → rôle support ; veut acheter → closer). */
  const pickReason = (r: TransferReason) => { const role = TRANSFER_REASONS[r].role; const t = (me?.transfer?.targets || []).find(x => x.role === role); setTf(f => ({ note: f?.note || "", reason: r, to: t ? t.id : (f?.to || "") })); };
  const transfer = async () => {
    if (!lead || !tf?.reason || !tf.to) { say("Choisissez la raison et la personne.", true); return; }
    setBusy("tf"); setErr("");
    try { const j = await api({ action: "transfer", id: lead.id, to: tf.to, reason: tf.reason, note: tf.note }); say(`✅ Fiche passée à ${j.to}. Elle la retrouve dans « 📥 Reçues ».`); setTf(null); setLead(null); loadList(); loadMe(); }
    catch (e) { fail(e); } finally { setBusy(""); }
  };
  const openNext = () => { if (!lead) return; const i = list.findIndex(x => x.id === lead.id); const n = list[i + 1]; if (n) open(n.id); else { close(); if (more) setPage(page + 1); } };
  const setF = (f: string) => { setSearch(""); setFilter(f); setPage(0); };

  const noCopy = { onCopy: (e: React.ClipboardEvent) => e.preventDefault(), onContextMenu: (e: React.MouseEvent) => e.preventDefault(), style: { userSelect: "none" as const, WebkitUserSelect: "none" as const } };

  if (state === "load") return <main style={{ background: C.bg, minHeight: "100vh" }} />;
  if (state === "login") return <main style={{ background: C.bg, minHeight: "100vh", fontFamily: "system-ui, -apple-system, Segoe UI, Arial, sans-serif", color: C.ink }}>
    <form onSubmit={login} style={{ maxWidth: 380, margin: "0 auto", padding: "80px 16px" }}>
      <div style={{ fontWeight: 900, fontSize: 24 }}>NeoDrive · Espace équipe</div>
      <p style={{ color: C.mute }}>Entrez votre code personnel. Il est strictement personnel et confidentiel.</p>
      <input value={code} onChange={e => setCode(e.target.value)} placeholder="XXXXX-XXXXX" autoComplete="off" style={{ ...input, fontSize: 20, letterSpacing: 2, textAlign: "center" }} />
      <button disabled={busy === "login"} style={{ ...btn(C.brand), width: "100%", marginTop: 10, padding: 14 }}>Se connecter</button>
      {err ? <p style={{ color: C.bad }}>{err}</p> : null}
      <p style={{ color: C.mute, fontSize: 12, marginTop: 24 }}>Votre activité (connexion, fiches consultées, appels, messages) est enregistrée. Il est interdit de copier, photographier ou transmettre les informations clients.</p>
    </form>
  </main>;

  const name = me?.member.name || "";
  const crmView = tab === "crm" && !(me?.cr?.required && !crOk);
  const k = mtFor(res || mt?.last_result || "");
  const msgNo = !lead ? "" : resas.length ? "Ce client a une réservation en cours : pas de message type." : mt?.blocked || (mt?.sent_at ? `Message déjà envoyé le ${dt(mt.sent_at)} : un seul tous les ${MSG_TYPE_LIMITS.perLeadDays} jours.` : "") || (!sendWindowOk() ? `Envoi possible du lundi au samedi, de ${MSG_TYPE_LIMITS.fromHour} h à ${MSG_TYPE_LIMITS.toHour} h (heure de Paris).` : "");
  const answered = !!res && !NO_ANSWER.includes(res);

  return <main style={{ background: C.bg, minHeight: "100vh", fontFamily: "system-ui, -apple-system, Segoe UI, Arial, sans-serif", color: C.ink, position: "relative", fontSize: 16 }}>
    <style>{CSS}</style>
    {/* Filigrane : nom + date sur toute la page */}
    <div aria-hidden style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 50, opacity: 0.06, fontSize: 18, fontWeight: 800, overflow: "hidden", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 60, transform: "rotate(-24deg) scale(1.4)" }}>
      {Array.from({ length: 36 }).map((_, i) => <span key={i}>{name} · {clock.current}</span>)}
    </div>
    {toast ? <div role="status" style={{ position: "fixed", left: "50%", bottom: 22, transform: "translateX(-50%)", zIndex: 60, background: toast.bad ? C.bad : C.ink, color: "#fff", padding: "12px 18px", borderRadius: 14, fontWeight: 800, fontSize: 16, boxShadow: "0 12px 30px rgba(0,0,0,.25)", maxWidth: "calc(100vw - 32px)", textAlign: "center" }}>{toast.text}</div> : null}
    <div className={`crm-wrap${lead && crmView ? " crm-shift" : ""}`} style={{ padding: "14px 16px 80px" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div><div className="eq-title" style={{ fontWeight: 900, fontSize: 21 }}>NeoDrive · Espace équipe</div><div style={{ color: C.mute, fontSize: 14 }}>{name} · {me?.total} clients · aujourd'hui : <b style={{ color: C.ink }}>{me?.today.calls} compte{(me?.today.calls || 0) > 1 ? "s" : ""} rendu{(me?.today.calls || 0) > 1 ? "s" : ""}</b>{me?.member.expires_at ? ` · accès jusqu'au ${dt(me.member.expires_at)}` : ""}</div></div>
        <div className="eq-actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><a href="#messagerie" style={{ ...ghost, textDecoration: "none", ...(unread ? { background: C.brand, color: "#fff", borderColor: C.brand } : {}) }}>📬 {unread ? `${unread} non lu${unread > 1 ? "s" : ""}` : "Messagerie"}</a>{tab === "crm" ? <a href="#ma-journee" className="eq-hide-sm" style={{ ...ghost, textDecoration: "none" }}>📅 Ma journée ↓</a> : null}<button onClick={logout} style={ghost}>Se déconnecter</button></div>
      </header>
      {!lead && err ? <p style={{ color: C.bad, fontWeight: 600 }}>{err}</p> : null}
      {!lead && msg ? <p style={{ color: C.ok, fontWeight: 600 }}>{msg}</p> : null}

      <Inbox api={jApi} onUnread={setUnread} onOpenLead={me?.crm ? id => { setTab("crm"); open(id); } : undefined} />

      {me?.cr?.required && !crOk ? <CompteRendu api={jApi} kind="matin" status={me.cr} onFinished={() => { setCrOk(true); setErr(""); loadMe(); }} /> : <>
        <div className="eq-tabs">{([["crm", `📋 Mes clients${alertTotal ? ` · 🔔 ${alertTotal}` : ""}`], ["dossier", "🪪 Mon dossier"], ...(me?.has_pay ? [["factures", "🧾 Mes factures"]] : []), ...(me?.logistique ? [["logistique", "🚚 Logistique"]] : [])] as [typeof tab, string][]).map(([t, l]) => <button key={t} onClick={() => { setTab(t); setErr(""); setMsg(""); setLead(null); }} style={{ ...btn(tab === t ? C.brand : "#fff"), color: tab === t ? "#fff" : C.ink, border: `1px solid ${tab === t ? C.brand : C.line}`, whiteSpace: "nowrap" }}>{l}</button>)}{me?.academy ? <a href="/academy" style={{ ...ghost, whiteSpace: "nowrap", textDecoration: "none" }}>🎓 Academy</a> : null}</div>
        {tab === "logistique" && me?.logistique ? <Logistique onLogout={fail} /> : tab === "dossier" ? <Dossier api={dApi} /> : tab === "factures" ? <Factures api={dApi} goDossier={() => setTab("dossier")} /> : <>
        {me?.crm ? <Remarques api={jApi} /> : null}

        {/* 🔎 Recherche : nom ou n'importe quelle partie du numéro */}
        <div style={{ position: "relative", margin: "10px 0 6px" }}>
          <span aria-hidden style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", fontSize: 20 }}>🔎</span>
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} placeholder="Chercher un client : nom, prénom ou numéro (ex. « 39 », « 0650 »)" inputMode="search" style={{ ...input, fontSize: 18, padding: "14px 44px 14px 46px", borderRadius: 16, border: `2px solid ${search ? C.brand : C.resaLine}`, background: "#fff", boxShadow: "0 6px 18px rgba(232,89,42,.10)" }} />
          {search ? <button onClick={() => setSearch("")} aria-label="Effacer la recherche" style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", border: 0, background: C.soft, borderRadius: 999, width: 30, height: 30, cursor: "pointer", fontSize: 15 }}>✕</button> : null}
        </div>

        {!q && prio?.transmis.length ? <PrioBox tone="orange" title="📞 Transmis par Mansour" sub="Ces clients ont appelé Mansour : rappelez-les en premier, puis notez le résultat." items={prio.transmis} onOpen={open} onCopy={copyNum} copied={copied} active={lead?.id} showNotes /> : null}
        {!q && prio?.rappels.length ? <PrioBox tone="blue" title="☎️ Rappels demandés · appels manqués" sub="Le client a demandé à être rappelé, ou a appelé sans réponse." items={rapAll ? prio.rappels : prio.rappels.slice(0, 5)} total={prio.rappels.length} more={prio.rappels.length > 5 ? () => setRapAll(!rapAll) : undefined} moreLabel={rapAll ? "Voir moins" : `Voir les ${prio.rappels.length}`} onOpen={open} onCopy={copyNum} copied={copied} active={lead?.id} /> : null}


        {me?.crm && alerts.length ? <div {...noCopy} style={{ ...box, borderColor: C.resaLine, background: C.resa, padding: "10px 12px", ...noCopy.style }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}><b>💬 Du nouveau dans {alertTotal} conversation{alertTotal > 1 ? "s" : ""} avec Hana</b><span style={{ display: "flex", gap: 6 }}><button onClick={() => setAlertsAll(!alertsAll)} style={{ ...ghost, padding: "5px 10px", fontSize: 13 }}>{alertsAll ? "Réduire" : "Voir"}</button><button onClick={seenAll} disabled={busy === "seen"} style={{ ...ghost, padding: "5px 10px", fontSize: 13 }}>Tout marquer comme vu</button></span></div>
          {(alertsAll ? alerts : []).map(a => <button key={a.id} onClick={() => open(a.id)} disabled={busy === "lead"} style={{ display: "block", width: "100%", textAlign: "left", background: "#fff", border: `1px solid ${C.line}`, borderRadius: 10, padding: "7px 10px", margin: "6px 0 0", cursor: "pointer", font: "inherit", color: C.ink }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><b>{a.nom}{a.ville ? <span style={{ fontWeight: 400, color: C.mute }}> · {a.ville}</span> : null}</b><span style={{ fontSize: 12 }}>{a.client ? <span style={{ background: C.brand, color: "#fff", borderRadius: 999, padding: "1px 8px", marginRight: 4 }}>{a.client} message{a.client > 1 ? "s" : ""} client</span> : null}{a.hana ? <span style={{ background: "#dbe7ff", color: "#1d4ed8", borderRadius: 999, padding: "1px 8px" }}>{a.hana} Hana</span> : null}</span></div>
            <div className="crm-ell" style={{ color: C.mute, fontSize: 13 }}>{a.last_from === "client" ? "Client" : "Hana"} · {dt(a.last_at)} : {a.preview}</div>
          </button>)}
        </div> : null}

        {/* Filtres */}
        <div id="liste-clients" style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "12px 0 8px", scrollMarginTop: 12, opacity: q ? 0.45 : 1 }}>{[["arrives", "🆕 Nouveaux (3 j)"], ["file", `🎯 À appeler${dash?.queue.total ? ` · ${dash.queue.total}` : ""}`], ["a_rappeler", "⏰ À rappeler"], ...(me?.crm ? [["recues", `📥 Reçues${me.transfer?.received ? ` · ${me.transfer.received}` : ""}`]] : []), ["chauds", `🔥 Chauds${dash ? ` · ${dash.temps.chaud}` : ""}`], ["tiedes", `🌤 Tièdes${dash ? ` · ${dash.temps.tiede}` : ""}`], ["froids", `❄️ Froids${dash ? ` · ${dash.temps.froid}` : ""}`], ["nouveaux", "📭 Jamais contactés"], ["tous", `Tous${me?.total ? ` · ${me.total}` : ""}`]].map(([f, l]) => <button key={f} onClick={() => setF(f)} style={{ ...btn(filter === f && !q ? C.brand : "#fff"), color: filter === f && !q ? "#fff" : C.ink, border: `1px solid ${filter === f && !q ? C.brand : C.line}`, padding: "8px 13px", fontSize: 15 }}>{l}</button>)}</div>
        {!q && ["tous", "nouveaux"].includes(filter) ? <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", margin: "0 0 8px" }}><span style={{ color: C.mute, fontSize: 13 }}>Ordre :</span>{([["recents", "⬇️ Les plus récents d'abord"], ["melange", "🔀 Mélange récents + anciens"], ["anciens", "⬆️ Les plus anciens d'abord"]] as const).map(([o, l]) => <button key={o} onClick={() => { setOrder(o); setPage(0); try { localStorage.setItem("equipe_order", o); } catch {} }} style={{ ...ghost, background: order === o ? C.soft : "#fff", borderColor: order === o ? C.brand : C.line, padding: "6px 11px", fontSize: 13 }}>{l}</button>)}</div> : null}

        {/* Liste des clients : un clic ouvre la fiche à côté (la liste ne bouge pas) ; clic sur le numéro = copié. */}
        <div {...noCopy} style={{ ...noCopy.style }}>
          <div style={{ color: C.mute, fontSize: 14, margin: "0 0 6px" }}>{q ? <>🔎 {listBusy ? "Recherche…" : `${list.length} résultat${list.length > 1 ? "s" : ""} pour « ${q} »`} · <button onClick={() => setSearch("")} style={{ border: 0, background: "none", color: C.brand, fontWeight: 700, cursor: "pointer", font: "inherit", padding: 0 }}>Effacer</button></> : filter === "arrives" ? "🆕 Clients arrivés ou ajoutés ces 3 derniers jours, les plus récents en haut." : filter === "file" ? "File du plus urgent au moins urgent." : ["chauds", "tiedes", "froids"].includes(filter) ? "Triés du plus chaud au moins chaud." : ""} <span>Cliquez sur un client pour ouvrir sa fiche · cliquez sur le numéro pour le copier.</span></div>
          <div className="crm-head"><span>Arrivé le</span><span>Client</span><span>Téléphone</span><span>Température</span><span>Statut · dernier résultat</span><span /></div>
          {list.length ? list.map(l => { const a = dday(l.arrive); const num = /^[\d ]{10,}$/.test(l.tel); return <div key={l.id} role="button" tabIndex={0} className={`crm-row${lead?.id === l.id ? " on" : ""}`} onClick={() => open(l.id)} onKeyDown={e => { if (e.key === "Enter") open(l.id); }}>
            <div className="crm-date" style={{ fontSize: 14 }}>{a.today ? <span style={{ background: C.brand, color: "#fff", borderRadius: 999, padding: "1px 8px", fontWeight: 800, fontSize: 12, whiteSpace: "nowrap" }}>Aujourd'hui</span> : <b>{a.d}</b>}<div style={{ color: C.mute, fontSize: 13 }}>{a.t}</div></div>
            <div className="crm-name"><div className="crm-ell" style={{ fontWeight: 800, fontSize: 17 }}>{l.nom}</div><div className="crm-ell" style={{ fontSize: 13, color: C.mute }}>{[l.ville, l.modele].filter(Boolean).join(" · ") || " "}</div></div>
            <div className="crm-tel">{num ? <button onClick={e => { e.stopPropagation(); copyNum(l.id, l.tel); }} title="Copier le numéro" style={{ border: `1px solid ${copied === l.id ? C.ok : C.resaLine}`, background: copied === l.id ? "#effaf2" : C.resa, color: copied === l.id ? C.ok : C.ink, borderRadius: 10, padding: "6px 10px", fontWeight: 800, fontSize: 16, letterSpacing: 0.4, cursor: "copy", font: "inherit", whiteSpace: "nowrap" }}>{copied === l.id ? "✅ Copié" : `📋 ${l.tel}`}</button> : <span style={{ color: C.mute }}>{l.tel}</span>}</div>
            <div className="crm-temp">{l.temp ? <TempBadge t={l.temp} /> : <span style={{ color: C.mute, fontSize: 13 }}>—</span>}</div>
            <div className="crm-stat"><div className="crm-ell" style={{ fontWeight: 700, fontSize: 15 }}>{l.phase || l.statut}{l.phase && l.statut && l.phase !== l.statut ? <span style={{ fontWeight: 400, color: C.mute }}> · {l.statut}</span> : null}</div>
              <div className="crm-ell" style={{ fontSize: 12, color: C.mute }}>{l.hana_at ? `💬 A écrit à Hana le ${dt(l.hana_at)} – à rappeler vite` : l.file ? `${l.file.emoji} ${l.file.label}` : l.recu ? `📥 de ${l.recu.from} : ${l.recu.reason}` : l.rappel ? `⏰ rappel ${dt(l.rappel)}` : l.last_note ? `🕘 ${l.last_note.replace(/^\[[^\]]*\]\s*/, "")}` : ""}</div></div>
            <div className="crm-go">›</div>
          </div>; }) : <p style={{ color: C.mute, background: "#fff", border: `1px dashed ${C.line}`, borderRadius: 14, padding: 14 }}>{listBusy ? "Chargement…" : q ? "Aucun client trouvé. Essayez une autre partie du nom ou du numéro." : "Aucun client dans cette liste."}</p>}
        </div>
        {!q ? <div style={{ display: "flex", gap: 8, marginTop: 8 }}>{page > 0 ? <button onClick={() => setPage(page - 1)} style={ghost}>← Précédents</button> : null}{more ? <button onClick={() => setPage(page + 1)} style={ghost}>Suivants →</button> : null}</div> : null}

        <div style={{ marginTop: 18 }} /><CrmDashboard dash={dash} filter={filter} busy={busy === "next" || busy === "lead"} onNext={callNext} onFilter={f => { setF(f); setTimeout(() => document.getElementById("liste-clients")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }} />
        <div id="ma-journee" style={{ scrollMarginTop: 12, marginTop: 18 }}>
          {(me?.tools || []).map(t => <div key={t.id} style={{ ...box, borderColor: "#bcd3f5", background: "#f3f8ff" }}>
            <b>📞 {t.label}</b> <span style={{ color: C.mute, fontSize: 12 }}>· pour appeler les clients</span>
            {([["Lien", t.url], ["Identifiant", t.login], ["Mot de passe", t.password]] as [string, string | null][]).filter(([, v]) => v).map(([lb, v]) => <div key={lb} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              <span style={{ color: C.mute, fontSize: 13, minWidth: 92 }}>{lb}</span>
              <span style={{ fontWeight: 700, userSelect: "text", WebkitUserSelect: "text", wordBreak: "break-all" }}>{v}</span>
              <button onClick={() => navigator.clipboard.writeText(String(v)).then(() => say(`✅ ${lb} copié.`)).catch(() => say("Copie impossible : sélectionnez le texte.", true))} style={{ ...btn(C.brand), padding: "6px 10px", fontSize: 13 }}>📋 Copier</button>
            </div>)}
            <a href={t.url} target="_blank" rel="noreferrer" style={{ ...btn(C.ink), display: "inline-block", marginTop: 10, textDecoration: "none" }}>Ouvrir {t.label.replace(/^Téléphone /, "")} ↗</a>
          </div>)}
          <MaJournee api={jApi} academy={!!me?.academy} goDossier={() => { setTab("dossier"); setErr(""); setMsg(""); window.scrollTo({ top: 0 }); }} onDone={done} />
          <Messages api={jApi} onDone={done} cr={me?.cr} />
        </div>
      </>}
      </>}
    </div>

    {/* Fiche client : panneau à droite (ordinateur) ou feuille du bas (téléphone). Fermer = retour exact à la liste. */}
    {lead && crmView ? <>
      <div className="crm-backdrop" onClick={close} />
      <aside ref={panel} className="crm-panel" aria-label={`Fiche de ${lead.nom}`}>
        <section {...noCopy} style={{ ...noCopy.style, padding: "0 14px 40px" }}>
          <div style={{ position: "sticky", top: 0, zIndex: 2, background: C.bg, padding: "12px 0 8px", borderBottom: `1px solid ${C.line}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><span style={{ fontWeight: 900, fontSize: 22 }}>{lead.nom}</span><TempBadge t={lead.temp} big /></div>
                <div style={{ color: C.mute, fontSize: 14 }}>{[lead.ville, lead.departement].filter(Boolean).join(" · ") || "Ville inconnue"} · <b style={{ color: C.ink }}>{lead.phase || lead.statut}</b>{lead.arrive ? ` · arrivé le ${dt(lead.arrive)}` : ""}</div>
              </div>
              <button onClick={close} style={{ ...ghost, padding: "8px 12px", whiteSpace: "nowrap" }} aria-label="Fermer la fiche">✕ Fermer</button>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              {tel ? <button onClick={() => copyNum(lead.id, tel)} style={{ border: `2px solid ${copied === lead.id ? C.ok : C.brand}`, background: copied === lead.id ? "#effaf2" : "#fff", color: copied === lead.id ? C.ok : C.ink, borderRadius: 12, padding: "8px 14px", fontWeight: 900, fontSize: 21, letterSpacing: 1, cursor: "copy", font: "inherit" }}>{copied === lead.id ? "✅ Numéro copié" : `📋 ${fmtTel(tel)}`}</button> : <span style={{ fontWeight: 700, color: C.mute }}>📞 {lead.tel === "—" ? "Numéro non disponible" : lead.tel}</span>}
              {tel ? <span style={{ fontSize: 13, color: C.mute }}>Cliquez pour copier, puis collez dans Hangouts</span> : null}
            </div>
            {err ? <div style={{ color: C.bad, fontWeight: 700, marginTop: 6 }}>{err}</div> : null}
          </div>
          <p style={{ margin: "10px 0 4px", fontSize: 14 }}>✉️ {lead.email}{lead.modele ? ` · 🚗 ${lead.modele}` : ""}{lead.rappel ? ` · ⏰ rappel ${dt(lead.rappel)}` : ""}</p>
          {lead.annonce ? <p style={{ color: C.mute, fontSize: 13, margin: "0 0 6px" }}>Origine : {lead.source} – {lead.annonce}</p> : null}
          {recu ? <p style={{ background: "#eef6ff", borderRadius: 10, padding: "8px 10px", margin: "8px 0", fontSize: 14 }}>📥 <b>Reçue de {recu.from}</b> le {dt(recu.at)} : {recu.reason}{recu.note ? <> – <i>{recu.note}</i></> : null}</p> : null}
          {lead.temp_reason || thread?.items.length ? <div style={{ background: `linear-gradient(135deg,#fffaf6,${WARM.soft})`, border: `1px solid ${C.resaLine}`, borderRadius: 14, padding: "10px 12px", margin: "8px 0" }}>
            {lead.temp_reason ? <div style={{ fontSize: 13, color: "#7c4a2d" }}>🌡️ {lead.temp_reason}</div> : null}
            {thread?.items.length ? <div style={{ marginTop: lead.temp_reason ? 6 : 0 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: WARM.mute, marginBottom: 4 }}>💬 Derniers échanges</div>
              {thread.items.filter(m => m.from === "client" || m.from === "hana" || m.from === "equipe").slice(-3).map((m, i) => <div key={i} className="crm-ell" style={{ fontSize: 13, margin: "3px 0" }}><b style={{ color: m.from === "client" ? WARM.ink : m.from === "hana" ? "#1d4ed8" : "#15803d" }}>{m.from === "client" ? "👤 Client" : m.from === "hana" ? "🤖 Hana" : "🧑 Équipe"}</b> <span style={{ color: WARM.mute }}>· {dt(m.at)}</span> : {m.body.replace(/\s+/g, " ")}</div>)}
              <button onClick={() => { setHanaOpen(true); document.getElementById("historique-hana")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} style={{ border: 0, background: "none", padding: 0, fontSize: 13, color: WARM.orange, fontWeight: 700, cursor: "pointer", font: "inherit" }}>🤖 Voir tout l'historique Hana ↓</button>
            </div> : null}
          </div> : null}

          {/* 📝 Résultat de l'appel : menu déroulant + commentaire pré-rempli + enregistrer / envoyer */}
          <div style={{ ...box, background: C.resa, borderColor: C.resaLine, boxShadow: "0 8px 22px rgba(232,89,42,.10)" }}>
            <div style={{ fontWeight: 900, fontSize: 18 }}>📝 Résultat de l'appel</div>
            <label style={{ display: "block", margin: "10px 0 4px", fontWeight: 700, fontSize: 14 }}>1. Comment s'est passé l'appel ?</label>
            <select value={opt} onChange={e => pick(e.target.value)} style={{ ...input, fontSize: 17, fontWeight: 700, padding: "12px", borderColor: opt ? C.brand : C.resaLine, cursor: "pointer" }}>
              <option value="">— Choisir le résultat —</option>
              {RESULT_OPTIONS.slice(0, 8).map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
              <optgroup label="Autres">{RESULT_OPTIONS.slice(8).map(o => <option key={o.key} value={o.key}>{o.label}</option>)}</optgroup>
            </select>
            <label style={{ display: "block", margin: "10px 0 4px", fontWeight: 700, fontSize: 14 }}>2. Commentaire <span style={{ fontWeight: 400, color: C.mute }}>(pré-rempli, complétez si besoin : budget, ville, question, suite prévue)</span></label>
            <textarea ref={noteRef} value={note} onChange={e => { setNote(e.target.value); setFormErr(""); setSaved(null); }} rows={3} placeholder={res === "Réservation" ? "Obligatoire : ce qui s'est dit (modèle, couleur, date de livraison, paiement…). C'est ce qui vous attribue la vente." : "Choisissez d'abord le résultat : un commentaire s'écrit tout seul, que vous pouvez modifier."} style={{ ...input, fontSize: 16 }} />
            {answered ? <div style={{ fontSize: 12, color: note.trim().length >= PAY_NOTE ? C.ok : C.mute, marginTop: 2 }}>{note.trim().length} caractères{note.trim().length >= PAY_NOTE ? " · ✔ compté comme échange avec le client" : ` · à partir de ${PAY_NOTE}, l'appel compte comme échange avec le client`}</div> : null}
            <label style={{ display: "block", margin: "10px 0 4px", fontWeight: 700, fontSize: 14 }}>3. Prochain rappel <span style={{ fontWeight: 400, color: C.mute }}>(facultatif)</span></label>
            <input type="datetime-local" value={next} onChange={e => setNext(e.target.value)} style={{ ...input, maxWidth: 280 }} />
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap", alignItems: "center" }}>
              <button onClick={() => { saveCall(); }} disabled={busy === "res" || busy === "mt"} style={{ ...warmBtn, padding: "13px 22px", fontSize: 17, opacity: busy === "res" ? 0.6 : 1 }}>{busy === "res" ? "Enregistrement…" : "💾 Enregistrer"}</button>
              {saved?.id === lead.id ? <button onClick={openNext} style={ghost}>Client suivant →</button> : null}
            </div>
            {formErr ? <div role="alert" style={{ background: "#fdecec", color: C.bad, border: "1px solid #f5c2c2", borderRadius: 12, padding: "10px 12px", marginTop: 10, fontWeight: 700 }}>{formErr}</div> : null}
            {saved?.id === lead.id ? <div role="status" style={{ background: "#effaf2", color: C.ok, border: "1px solid #c7e9d2", borderRadius: 12, padding: "10px 12px", marginTop: 10, fontWeight: 800, fontSize: 16 }}>{saved.text}</div> : null}

            {/* 📩 Message au client, envoyé par NeoDrive (texte fixe, garde-fous côté serveur) */}
            <div style={{ borderTop: `1px dashed ${C.resaLine}`, marginTop: 14, paddingTop: 12 }}>
              <div style={{ fontWeight: 800, fontSize: 15 }}>📩 Message au client <span style={{ fontWeight: 400, color: C.mute, fontSize: 13 }}>· envoyé par NeoDrive, texte fixe, 1 par client sur 7 jours</span></div>
              {msgNo ? <p style={{ fontSize: 14, color: C.mute, margin: "6px 0 0" }}>🚫 {msgNo}</p>
              : !k ? <p style={{ fontSize: 14, color: C.mute, margin: "6px 0 0" }}>{res ? "Pas de message pour ce résultat." : "Choisissez le résultat de l'appel : le message adapté s'affiche ici."}</p>
              : <>
                <div style={{ fontSize: 14, background: "#fff", borderRadius: 12, padding: "8px 10px", marginTop: 8, border: `1px dashed ${C.resaLine}` }}><b>{MESSAGE_TYPES[k].emoji} {MESSAGE_TYPES[k].label}</b><div style={{ marginTop: 4 }}>{MESSAGE_TYPES[k].text}</div></div>
                <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                  <button onClick={() => sendMsg("sms")} disabled={!!busy || !mt} style={{ ...btn(C.ink), opacity: busy || !mt ? 0.6 : 1 }}>{busy === "mt" ? "Envoi…" : saved?.id === lead.id || (mt?.called && !res) ? "📱 Envoyer le SMS" : "📱 Enregistrer + envoyer le SMS"}</button>
                  {mt?.whatsapp ? <button onClick={() => sendMsg("whatsapp")} disabled={!!busy} style={{ ...btn(C.ok), opacity: busy ? 0.6 : 1 }}>{saved?.id === lead.id || (mt?.called && !res) ? "💬 Envoyer sur WhatsApp" : "💬 Enregistrer + envoyer sur WhatsApp"}</button> : null}
                </div>
              </>}
            </div>
          </div>

          {resas.map(r => <div key={r.id} style={{ ...box, borderColor: C.resaLine, background: C.resa }}>
            <b>🚗 Réservation en cours · {r.statut}</b>
            <div style={{ color: C.mute, fontSize: 14, margin: "4px 0 8px" }}>{[r.modele, r.couleur].filter(Boolean).join(" · ") || "Modèle à préciser"}{r.total ? ` · ${Math.round(r.total).toLocaleString("fr-FR")} €` : ""} · réservée le {new Date(r.created_at).toLocaleDateString("fr-FR")}{r.date_promise ? ` · livraison prévue le ${new Date(r.date_promise + "T12:00:00").toLocaleDateString("fr-FR")}` : ""}</div>
            {conf?.id === r.id ? <div>
              <p style={{ margin: "0 0 8px", fontSize: 14 }}>Posez ces 3 questions au client. La confirmation n’est enregistrée que si les 3 réponses sont « oui ».</p>
              {CONFIRM_QUESTIONS.map(cq => <div key={cq.key} style={{ margin: "8px 0" }}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{cq.q}</div>
                <div style={{ display: "flex", gap: 6 }}>{([[true, "Oui"], [false, "Non"]] as const).map(([v, l]) => <button key={l} onClick={() => setConf({ ...conf, answers: { ...conf.answers, [cq.key]: v } })} style={{ ...btn(conf.answers[cq.key] === v ? (v ? C.ok : C.bad) : "#e9e5df"), color: conf.answers[cq.key] === v ? "#fff" : C.ink, minWidth: 80 }}>{l}</button>)}</div>
              </div>)}
              <textarea value={conf.note} onChange={e => setConf({ ...conf, note: e.target.value })} rows={2} placeholder="Précision (facultatif) : jour de livraison souhaité, banque prévenue…" style={input} />
              {CONFIRM_QUESTIONS.some(cq => conf.answers[cq.key] === false) ? <p style={{ color: C.bad, fontSize: 14, margin: "6px 0 0" }}>Une réponse est « non » : on notera « hésitation, ne pas planifier ».</p> : null}
              <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}><button onClick={saveConf} disabled={busy === "conf" || CONFIRM_QUESTIONS.some(cq => conf.answers[cq.key] === undefined)} style={btn(C.brand)}>Enregistrer</button><button onClick={() => setConf(null)} style={ghost}>Annuler</button></div>
            </div> : <button onClick={() => setConf({ id: r.id, answers: {}, note: "" })} style={btn(C.brand)}>✅ Confirmation ferme</button>}
          </div>)}

          <div style={box}>
            {thread ? <details id="historique-hana" open={hanaOpen} onToggle={e => setHanaOpen((e.currentTarget as HTMLDetailsElement).open)} style={{ scrollMarginTop: 120 }}>
              <summary style={{ cursor: "pointer", listStyle: "none" }}><b>🤖 Historique Hana</b> <span style={{ display: "inline-block", background: WARM.soft, color: "#b4461b", borderRadius: 999, padding: "1px 9px", fontSize: 12, fontWeight: 700 }}>{thread.items.filter(m => m.from !== "info").length} message{thread.items.filter(m => m.from !== "info").length > 1 ? "s" : ""}</span> <span style={{ color: C.mute, fontSize: 12 }}>· client / Hana / équipe, le plus récent en bas · {hanaOpen ? "▾ replier" : "▸ déplier"}</span></summary>
              {thread.mode || thread.resume ? <div style={{ background: "#f7f5f1", borderRadius: 10, padding: "8px 10px", margin: "8px 0", fontSize: 13 }}>{thread.mode ? <div><b>État :</b> {thread.mode}</div> : null}{thread.resume ? <div style={{ whiteSpace: "pre-wrap" }}><b>Résumé Hana :</b> {thread.resume}</div> : null}</div> : null}
              <div style={{ fontSize: 11, color: C.mute, display: "flex", gap: 10, flexWrap: "wrap", margin: "6px 0" }}><span><span style={{ background: BUBBLE.client, padding: "0 6px", borderRadius: 4 }}>Client</span></span><span><span style={{ background: BUBBLE.hana, padding: "0 6px", borderRadius: 4 }}>Hana (IA)</span></span><span><span style={{ background: BUBBLE.neodrive, padding: "0 6px", borderRadius: 4 }}>Envoi automatique NeoDrive</span></span><span><span style={{ background: BUBBLE.equipe, padding: "0 6px", borderRadius: 4 }}>Équipe</span></span></div>
              <div ref={el => { if (el) el.scrollTop = el.scrollHeight; }} style={{ maxHeight: 420, overflow: "auto", margin: "8px 0", padding: "0 2px" }}>{thread.items.length ? thread.items.map((m, i) => m.from === "info" ? <div key={i} style={{ textAlign: "center", fontSize: 12, color: C.mute, margin: "6px 0" }}>{m.body} · {dt(m.at)}</div> : <div key={i} style={{ margin: "6px 0", display: "flex", justifyContent: m.from === "client" ? "flex-start" : "flex-end" }}><div style={{ maxWidth: "82%", background: BUBBLE[m.from], borderRadius: 10, padding: "6px 10px", whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: 15 }}><div style={{ fontSize: 11, fontWeight: 700, color: m.from === "hana" ? "#1d4ed8" : C.mute, marginBottom: 2 }}>{m.who} · {CH_ICON[m.channel] || m.channel}</div>{m.body}<div style={{ fontSize: 11, color: C.mute }}>{dt(m.at)}{m.status ? <span style={{ color: C.bad }}> · {m.status}</span> : null}</div></div></div>) : <p style={{ color: C.mute }}>Aucun échange enregistré avec ce client.</p>}</div>
            </details> : <>
            <b>WhatsApp</b>
            <div style={{ maxHeight: 280, overflow: "auto", margin: "8px 0" }}>{msgs.length ? msgs.map((m, i) => <div key={i} style={{ margin: "6px 0", display: "flex", justifyContent: m.direction === "outbound" ? "flex-end" : "flex-start" }}><div style={{ maxWidth: "80%", background: m.direction === "outbound" ? "#dcf8c6" : "#f1f1f1", borderRadius: 10, padding: "6px 10px", whiteSpace: "pre-wrap" }}>{m.body}<div style={{ fontSize: 11, color: C.mute }}>{dt(m.created_at)}</div></div></div>) : <p style={{ color: C.mute }}>Aucun échange WhatsApp.</p>}</div>
            </>}
            {canWa ? <>
              <div style={{ fontWeight: 700, fontSize: 14, margin: "6px 0" }}>💬 Répondre au client sur WhatsApp <span style={{ fontWeight: 400, color: C.mute }}>(envoyé par NeoDrive)</span></div>
              <textarea value={wa} onChange={e => setWa(e.target.value)} rows={3} placeholder="Votre réponse au client (vouvoiement, poli, précis)…" style={input} onCopy={e => e.stopPropagation()} />
              <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}><button onClick={draft} disabled={busy === "draft"} style={ghost}>✨ Proposer une réponse</button><button onClick={sendWa} disabled={busy === "wa" || wa.trim().length < 2} style={btn(C.ok)}>Envoyer sur WhatsApp</button></div>
            </> : null}
          </div>

          <div style={box}>
            <b>🗒 Ajouter une info sans appel</b> <span style={{ color: C.mute, fontSize: 12 }}>· à savoir pour la prochaine fois</span>
            <textarea value={cnote} onChange={e => setCnote(e.target.value)} rows={2} placeholder="Ex. : préfère être appelé après 18 h ; attend la réponse de sa banque…" style={{ ...input, marginTop: 8 }} />
            <button onClick={addNote} disabled={busy === "note" || cnote.trim().length < 3} style={{ ...btn(C.ink), marginTop: 8, opacity: cnote.trim().length < 3 ? 0.5 : 1 }}>Ajouter à l'historique</button>
          </div>

          {me?.crm ? <div style={box}>
            <b>➡️ Passer à…</b> <span style={{ color: C.mute, fontSize: 12 }}>· confier ce client à un collègue, avec la raison</span>
            {!tf ? <div><button onClick={() => setTf({ reason: "", to: "", note: "" })} style={{ ...ghost, marginTop: 8 }}>➡️ Passer à…</button></div> : <>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "8px 0" }}>{(Object.keys(TRANSFER_REASONS) as TransferReason[]).map(r => <button key={r} onClick={() => pickReason(r)} style={{ ...btn(tf.reason === r ? C.brand : "#f1ece5"), color: tf.reason === r ? "#fff" : C.ink, fontWeight: 600 }}>{TRANSFER_REASONS[r].label}</button>)}</div>
              {tf.reason && TRANSFER_REASONS[tf.reason].role === "support" && !(me.transfer?.targets || []).some(t => t.role === "support") ? <p style={{ background: "#fffbeb", borderRadius: 10, padding: "8px 10px", fontSize: 14, margin: "0 0 8px" }}>{(me.transfer?.later || []).filter(t => t.role === "support").map(t => `${t.name} arrive le ${new Date(t.from + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`).join(", ") || "Personne n’assure encore le suivi"} : d’ici là, gardez la fiche et faites vous-même la confirmation ferme et le suivi.</p> : null}
              <label style={{ display: "block", margin: "4px 0", color: C.mute, fontSize: 13 }}>À qui ?</label>
              <select value={tf.to} onChange={e => setTf({ ...tf, to: e.target.value ? Number(e.target.value) : "" })} style={{ ...input, maxWidth: 320 }}>
                <option value="">Choisir…</option>
                {(me.transfer?.targets || []).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <textarea value={tf.note} onChange={e => setTf({ ...tf, note: e.target.value })} rows={2} placeholder={tf.reason === "autre" ? "Obligatoire : pourquoi vous passez la fiche…" : "Note pour la suite (conseillé) : où en est le client, sa banque, la date souhaitée…"} style={{ ...input, marginTop: 8 }} />
              <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}><button onClick={transfer} disabled={busy === "tf" || !tf.reason || !tf.to || (tf.reason === "autre" && tf.note.trim().length < 10)} style={btn(C.brand)}>Passer la fiche</button><button onClick={() => setTf(null)} style={ghost}>Annuler</button></div>
            </>}
          </div> : null}

          {lead.historique ? <div style={box}><b>🕘 Historique de la fiche</b><pre style={{ whiteSpace: "pre-wrap", font: "inherit", fontSize: 14, color: "#333", margin: "8px 0 0" }}>{lead.historique}</pre></div> : null}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button onClick={close} style={ghost}>✕ Fermer la fiche</button><button onClick={openNext} style={ghost}>Client suivant →</button></div>
        </section>
      </aside>
    </> : null}
  </main>;
}

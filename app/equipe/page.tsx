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
import { MESSAGE_TYPES, type MessageTypeKey } from "../../lib/team-message-types";
import type { QueueKind } from "../../lib/lead-temperature";

type Recu = { from: string; reason: string; note: string | null; at: string; seen?: boolean };
type Target = { id: number; name: string; role: string };
type Card = { recu?: Recu; last_note?: string; id: number; nom: string; ville: string; departement: string; modele: string; statut: string; phase: string; rappel: string | null; dernier: string | null; tel: string; email: string; source: string; annonce: string; arrive?: string | null; temp?: string | null; temp_reason?: string; file?: { kind: QueueKind; emoji: string; label: string } };
type Lead = Card & { historique: string; commentaire: string };
type Msg = { direction: string; body: string; created_at: string };
type TItem = { at: string; channel: string; from: "client" | "hana" | "neodrive" | "equipe" | "info"; who: string; body: string; status?: string };
type Thread = { items: TItem[]; resume: string; mode: string };
type Alert = { id: number; nom: string; ville: string; statut: string; client: number; hana: number; last_at: string; last_from: "client" | "hana"; preview: string };
const CH_ICON: Record<string, string> = { whatsapp: "💬 WhatsApp", sms: "📱 SMS", email: "✉️ E-mail", telephone: "📞 Appel", autre: "•" };
const BUBBLE: Record<TItem["from"], string> = { client: "#f1f1f1", hana: "#e7f0ff", neodrive: "#fff4e5", equipe: "#dcf8c6", info: "transparent" };
type Resa = { id: number; modele: string; couleur: string; total: number | null; statut: string; created_at: string; date_promise: string | null };
const C = { bg: "#f6f4f0", card: "#fff", line: "#e5e0d8", ink: "#141414", mute: "#6b6b6b", brand: "#f05a28", ok: "#15803d", bad: "#b91c1c" };
const box: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 14, margin: "10px 0" };
const btn = (bg = C.ink): React.CSSProperties => ({ padding: "10px 14px", borderRadius: 10, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit" });
const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 10, border: `1px solid ${C.line}`, font: "inherit", background: "#fff" };
const dt = (s: string | null) => s ? new Date(s).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—";

async function api(body: object, method = "POST") {
  const r = await fetch("/api/equipe", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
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

export default function Equipe() {
  const [me, setMe] = useState<{ member: { name: string; role: string; expires_at: string | null }; crm?: boolean; total: number; results: string[]; has_pay?: boolean; academy?: boolean; logistique?: boolean; today: { calls: number; messages: number }; cr?: CrStatus | null; transfer?: { targets: Target[]; later: (Target & { from: string })[]; received: number }; tools?: { id: number; label: string; url: string; login: string | null; password: string | null }[] } | null>(null);
  const [state, setState] = useState<"load" | "login" | "in">("load");
  const [code, setCode] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  const [filter, setFilter] = useState("tous"); const [order, setOrder] = useState<"anciens" | "recents" | "melange">(() => new Date() >= new Date("2026-12-16T00:00:00+01:00") ? "melange" : "anciens"); const [page, setPage] = useState(0); const [list, setList] = useState<Card[]>([]); const [more, setMore] = useState(false);
  const [lead, setLead] = useState<Lead | null>(null); const [msgs, setMsgs] = useState<Msg[]>([]); const [canWa, setCanWa] = useState(false); const [tel, setTel] = useState<string | null>(null);
  const [res, setRes] = useState(""); const [note, setNote] = useState(""); const [next, setNext] = useState(""); const [wa, setWa] = useState(""); const [busy, setBusy] = useState("");
  const clock = useRef<string>("");
  const [thread, setThread] = useState<Thread | null>(null); const [alerts, setAlerts] = useState<Alert[]>([]); const [alertTotal, setAlertTotal] = useState(0);
  const [tab, setTab] = useState<"crm" | "dossier" | "factures" | "logistique">("crm");
  const [resas, setResas] = useState<Resa[]>([]); const [conf, setConf] = useState<{ id: number; answers: Record<string, boolean>; note: string } | null>(null);
  const [copied, setCopied] = useState<number | null>(null); const [cnote, setCnote] = useState("");
  const [crOk, setCrOk] = useState(false);
  const [hanaOpen, setHanaOpen] = useState(true);
  const [dash, setDash] = useState<Dash | null>(null); const [mt, setMt] = useState<{ blocked: string | null; sent_at: string | null; whatsapp: boolean; last_result: string | null; called: boolean } | null>(null); const [mtSel, setMtSel] = useState<{ type: MessageTypeKey; channel: "sms" | "whatsapp" } | null>(null);
  const [recu, setRecu] = useState<Recu | null>(null); const [tf, setTf] = useState<{ reason: TransferReason | ""; to: number | ""; note: string } | null>(null);

  const fail = useCallback((e: unknown) => { const x = e as Error & { logout?: boolean }; if (x.logout) { setState("login"); setMe(null); setLead(null); } setErr(x.message); }, []);
  const loadMe = useCallback(async () => { try { const j = await api({ action: "me" }); setMe(j); if (j.logistique && !j.crm) setTab(t => t === "crm" ? "logistique" : t); setState("in"); } catch (e) { setState("login"); if ((e as { logout?: boolean }).logout) setErr(""); } }, []);
  const loadList = useCallback(async (f = filter, p = page) => { try { const j = await api({ action: "list", filter: f, page: p, order }); setList(j.leads); setMore(j.more); } catch (e) { fail(e); } }, [filter, page, order, fail]);

  const loadAlerts = useCallback(async () => { try { const j = await api({ action: "alerts" }); setAlerts(j.alerts || []); setAlertTotal(j.total || 0); } catch (e) { fail(e); } }, [fail]);
  const loadDash = useCallback(async () => { try { const j = await api({ action: "dashboard" }); setDash(j); } catch (e) { if ((e as { logout?: boolean }).logout) fail(e); } }, [fail]);
  const seenAll = async () => { setBusy("seen"); try { await api({ action: "seen_all" }); setAlerts([]); setAlertTotal(0); } catch (e) { fail(e); } finally { setBusy(""); } };

  useEffect(() => { loadMe(); try { const o = localStorage.getItem("equipe_order"); if (o === "recents" || o === "anciens" || o === "melange") setOrder(o); } catch {} }, [loadMe]);
  // Alertes : nouveaux messages client / échanges Hana depuis la dernière consultation (toutes les 2 minutes).
  useEffect(() => { if (state !== "in" || !me?.crm) return; loadAlerts(); const it = setInterval(loadAlerts, 120000); return () => clearInterval(it); }, [state, me?.crm, loadAlerts]);
  useEffect(() => { if (state === "in") loadList(); }, [state, filter, page, order]); // eslint-disable-line react-hooks/exhaustive-deps
  // Tableau de bord (file, températures, progression) : au chargement puis toutes les 3 minutes.
  useEffect(() => { if (state !== "in") return; loadDash(); const it = setInterval(loadDash, 180000); return () => clearInterval(it); }, [state, loadDash]);
  // Temps de travail : un signal par minute quand l'onglet est visible.
  useEffect(() => {
    if (state !== "in") return;
    const ping = () => api({ action: "ping", visible: document.visibilityState === "visible" }).catch(fail);
    ping(); const it = setInterval(ping, 60000); const vis = () => { if (document.visibilityState === "visible") ping(); };
    document.addEventListener("visibilitychange", vis); return () => { clearInterval(it); document.removeEventListener("visibilitychange", vis); };
  }, [state, fail]);
  clock.current = new Date().toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

  const login = async (e: React.FormEvent) => { e.preventDefault(); setErr(""); setBusy("login"); try { await api({ action: "login", code }); setCode(""); await loadMe(); } catch (x) { setErr((x as Error).message); } finally { setBusy(""); } };
  const logout = async () => { try { await api({ action: "logout" }); } catch { /* déconnecté */ } setState("login"); setMe(null); setLead(null); };
  const open = async (id: number) => { setErr(""); setMsg(""); setBusy("lead"); try { const j = await api({ action: "lead", id }); setLead(j.lead); setMsgs(j.messages); setThread(j.thread || null); setAlerts(a => a.filter(x => x.id !== id)); setCanWa(j.canWhatsapp); setTel(j.tel); setResas(j.reservations || []); setRecu(j.recu || null); setTf(null); setConf(null); setRes(""); setNote(""); setNext(""); setWa(""); setMt(null); setMtSel(null); window.scrollTo({ top: 0 }); api({ action: "message_type_state", id }).then(setMt).catch(() => null); return j as { tel?: string | null }; } catch (e) { fail(e); return null; } finally { setBusy(""); } };
  const call = async () => { if (!lead) return; setBusy("call"); try { const j = await api({ action: "call", id: lead.id }); if (j.mode === "lien") window.location.href = j.href; else setMsg(j.message); } catch (e) { fail(e); } finally { setBusy(""); } };
  const saveCall = async () => { if (!lead || !res) { setErr("Choisissez le résultat de l'appel."); return; } setBusy("res"); try { await api({ action: "call_result", id: lead.id, result: res, note, next }); let extra = "";
      // « 📩 Message type » choisi avec le compte rendu : envoyé juste après (le serveur vérifie les garde-fous).
      if (mtSel) { try { await api({ action: "message_type", id: lead.id, type: mtSel.type, channel: mtSel.channel }); extra = ` 📩 ${mtSel.channel === "whatsapp" ? "WhatsApp" : "SMS"} « ${MESSAGE_TYPES[mtSel.type].label} » envoyé.`; } catch (x) { extra = ` ⚠️ Message non envoyé : ${(x as Error).message}`; } }
      setMsg(`✅ Compte-rendu enregistré.${extra}`); const i = list.findIndex(x => x.id === lead.id); const n = list[i + 1]; loadMe(); loadDash(); if (n) await open(n.id); else { setLead(null); loadList(); } } catch (e) { fail(e); } finally { setBusy(""); } };
  /** « 📞 Appeler le suivant » : ouvre la 1re fiche de la file « 🎯 À appeler maintenant » et copie son numéro. */
  const callNext = async () => {
    setErr(""); setMsg(""); setBusy("next");
    try {
      const j = await api({ action: "list", filter: "file", page: 0 });
      setFilter("file"); setPage(0); setList(j.leads); setMore(j.more);
      const n = (j.leads as Card[]).find(x => x.id !== lead?.id); if (!n) { setMsg("🎉 Plus personne dans la file pour l'instant."); loadDash(); return; }
      setBusy("");
      const f = await open(n.id);
      if (f?.tel) { try { await navigator.clipboard.writeText(String(f.tel).replace(/\s/g, "")); setCopied(n.id); setTimeout(() => setCopied(c => c === n.id ? null : c), 2500); setMsg("📋 Numéro copié : appelez sur QuickTalk, puis notez le compte rendu."); api({ action: "copy_number", id: n.id }).catch(() => null); } catch { /* copie refusée par le navigateur : bouton « Copier » sur la fiche */ } }
    } catch (e) { fail(e); } finally { setBusy(b => b === "next" ? "" : b); }
  };
  /** Message type seul (compte rendu déjà enregistré dans les 24 h). */
  const sendMt = async () => {
    if (!lead || !mtSel) return; setBusy("mt"); setErr("");
    try { const j = await api({ action: "message_type", id: lead.id, type: mtSel.type, channel: mtSel.channel }); setMsg(`✅ ${mtSel.channel === "whatsapp" ? "WhatsApp" : "SMS"} « ${MESSAGE_TYPES[mtSel.type].label} » envoyé.`); setLead({ ...lead, historique: `${lead.historique ? lead.historique + "\n" : ""}${j.line}` }); setMt(m => m ? { ...m, sent_at: new Date().toISOString() } : m); setMtSel(null); }
    catch (e) { fail(e); } finally { setBusy(""); }
  };
  const draft = async () => { if (!lead) return; setBusy("draft"); try { const j = await api({ action: "draft", id: lead.id }); setWa(j.text || ""); } catch (e) { fail(e); } finally { setBusy(""); } };
  const sendWa = async () => { if (!lead) return; setBusy("wa"); try { await api({ action: "whatsapp", id: lead.id, text: wa }); setMsg("✅ Message WhatsApp envoyé."); setMsgs(m => [...m, { direction: "outbound", body: wa, created_at: new Date().toISOString() }]); setWa(""); loadMe(); } catch (e) { fail(e); } finally { setBusy(""); } };
  const saveConf = async () => {
    if (!lead || !conf) return;
    if (CONFIRM_QUESTIONS.some(q => conf.answers[q.key] === undefined)) { setErr("Répondez aux 3 questions."); return; }
    setBusy("conf"); setErr("");
    try { const j = await api({ action: "confirm_reservation", id: lead.id, reservation_id: conf.id, answers: conf.answers, note: conf.note }); setMsg(j.confirmed ? "✅ Confirmation ferme enregistrée. Merci !" : "⚠️ Hésitation notée : la réservation ne sera pas planifiée pour l'instant."); setConf(null); await open(lead.id); }
    catch (e) { fail(e); } finally { setBusy(""); }
  };
  const dApi = useCallback(async <T,>(body: object) => { try { return await dossierApi<T>(body); } catch (e) { if ((e as { logout?: boolean }).logout) fail(e); throw e; } }, [fail]);
  /** « Ma journée » et « Messages et rapports » : même API, la déconnexion renvoie à l'écran de connexion. */
  const jApi = useCallback(async (body: object) => { try { return await api(body); } catch (e) { if ((e as { logout?: boolean }).logout) fail(e); throw e; } }, [fail]);
  const done = useCallback((m: string) => { setErr(""); setMsg(m); }, []);

  const copyNum = async (id: number, t: string) => { try { await navigator.clipboard.writeText(t.replace(/\s/g, "")); setCopied(id); setTimeout(() => setCopied(c => c === id ? null : c), 2500); api({ action: "copy_number", id }).catch(() => null); } catch { setErr("Copie impossible : appuyez longuement sur le numéro pour le sélectionner."); } };
  const addNote = async () => { if (!lead) return; setBusy("note"); setErr(""); try { const j = await api({ action: "note", id: lead.id, note: cnote, next: next || undefined }); setLead({ ...lead, historique: `${lead.historique ? lead.historique + "\n" : ""}${j.line}` }); setCnote(""); setMsg("✅ Commentaire ajouté."); } catch (e) { fail(e); } finally { setBusy(""); } };
  /** « ➡️ Passer à… » : destinataire proposé selon la raison (crédit / réservé → rôle support ; veut acheter → closer). */
  const pickReason = (r: TransferReason) => { const role = TRANSFER_REASONS[r].role; const t = (me?.transfer?.targets || []).find(x => x.role === role); setTf(f => ({ note: f?.note || "", reason: r, to: t ? t.id : (f?.to || "") })); };
  const transfer = async () => {
    if (!lead || !tf?.reason || !tf.to) { setErr("Choisissez la raison et la personne."); return; }
    setBusy("tf"); setErr("");
    try { const j = await api({ action: "transfer", id: lead.id, to: tf.to, reason: tf.reason, note: tf.note }); setMsg(`✅ Fiche passée à ${j.to}. Elle la retrouve dans « 📥 Reçues ».`); setTf(null); setLead(null); loadList(); loadMe(); }
    catch (e) { fail(e); } finally { setBusy(""); }
  };
  const openNext = () => { if (!lead) return; const i = list.findIndex(x => x.id === lead.id); const n = list[i + 1]; if (n) open(n.id); else { setLead(null); if (more) setPage(page + 1); } };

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
  return <main style={{ background: C.bg, minHeight: "100vh", fontFamily: "system-ui, -apple-system, Segoe UI, Arial, sans-serif", color: C.ink, position: "relative" }}>
    {/* Filigrane : nom + date sur toute la page */}
    <div aria-hidden style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 50, opacity: 0.07, fontSize: 18, fontWeight: 800, overflow: "hidden", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 60, transform: "rotate(-24deg) scale(1.4)" }}>
      {Array.from({ length: 36 }).map((_, i) => <span key={i}>{name} · {clock.current}</span>)}
    </div>
    <div style={{ maxWidth: 980, margin: "0 auto", padding: "16px 16px 80px" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div><div style={{ fontWeight: 900, fontSize: 20 }}>NeoDrive · Espace équipe</div><div style={{ color: C.mute, fontSize: 13 }}>{name} · {me?.total} clients attribués · aujourd'hui : {me?.today.calls} comptes-rendus, {me?.today.messages} messages{me?.member.expires_at ? ` · accès jusqu'au ${dt(me.member.expires_at)}` : ""}</div></div>
        <button onClick={logout} style={btn("#555")}>Se déconnecter</button>
      </header>
      {err ? <p style={{ color: C.bad, fontWeight: 600 }}>{err}</p> : null}
      {msg ? <p style={{ color: C.ok, fontWeight: 600 }}>{msg}</p> : null}

      {me?.cr?.required && !crOk ? <CompteRendu api={jApi} kind="matin" status={me.cr} onFinished={() => { setCrOk(true); setErr(""); loadMe(); }} />
      : lead ? <section {...noCopy}>
        <div style={box}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <div><div style={{ fontWeight: 800, fontSize: 20 }}>{lead.nom}</div><div style={{ color: C.mute }}>{[lead.ville, lead.departement].filter(Boolean).join(" · ") || "Ville inconnue"} · {lead.statut}{lead.phase ? ` · ${lead.phase}` : ""}</div></div>
            <button onClick={() => { setLead(null); if (me?.crm) loadAlerts(); }} style={btn("#777")}>← Retour à la liste</button>
          </div>
          {tel ? <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", margin: "8px 0" }}><span style={{ fontSize: 22, fontWeight: 800, letterSpacing: 1, userSelect: "text", WebkitUserSelect: "text" }}>{tel}</span><button onClick={() => copyNum(lead.id, tel)} style={btn(copied === lead.id ? C.ok : C.brand)}>{copied === lead.id ? "✅ Copié" : "📋 Copier le numéro"}</button></div> : null}
          <p style={{ margin: "8px 0" }}>{tel ? "" : `📞 ${lead.tel} · `}✉️ {lead.email}{lead.modele ? ` · 🚗 ${lead.modele}` : ""}{lead.rappel ? ` · ⏰ rappel ${dt(lead.rappel)}` : ""}</p>
          {lead.annonce ? <p style={{ color: C.mute, fontSize: 13 }}>Origine : {lead.source} – {lead.annonce}</p> : null}
          <button onClick={call} disabled={busy === "call"} style={{ ...btn(C.ok), fontSize: 17, padding: "12px 20px" }}>📞 Appeler</button>
          {lead.temp || thread?.items.length ? <div style={{ background: `linear-gradient(135deg,#fffaf6,${WARM.soft})`, border: "1px solid #f8c8b0", borderRadius: 14, padding: "10px 12px", margin: "10px 0 0" }}>
            {lead.temp ? <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><TempBadge t={lead.temp} big /><span style={{ fontSize: 13, color: "#7c4a2d" }}>{lead.temp_reason}</span></div> : null}
            {thread?.items.length ? <div style={{ marginTop: lead.temp ? 8 : 0 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: WARM.mute, marginBottom: 4 }}>💬 Derniers échanges</div>
              {thread.items.filter(m => m.from === "client" || m.from === "hana" || m.from === "equipe").slice(-3).map((m, i) => <div key={i} style={{ fontSize: 13, margin: "3px 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><b style={{ color: m.from === "client" ? WARM.ink : m.from === "hana" ? "#1d4ed8" : "#15803d" }}>{m.from === "client" ? "👤 Client" : m.from === "hana" ? "🤖 Hana" : "🧑 Équipe"}</b> <span style={{ color: WARM.mute }}>· {dt(m.at)}</span> : {m.body.replace(/\s+/g, " ")}</div>)}
              <a href="#historique-hana" onClick={() => setHanaOpen(true)} style={{ fontSize: 13, color: WARM.orange, fontWeight: 700 }}>🤖 Voir tout l'historique Hana ↓</a>
            </div> : null}
          </div> : null}
          {recu ? <p style={{ background: "#eef6ff", borderRadius: 10, padding: "8px 10px", margin: "10px 0 0", fontSize: 14 }}>📥 <b>Reçue de {recu.from}</b> le {dt(recu.at)} : {recu.reason}{recu.note ? <> – <i>{recu.note}</i></> : null}</p> : null}
        </div>

        {resas.map(r => <div key={r.id} style={{ ...box, borderColor: "#f8c8b0", background: "#fff7f3" }}>
          <b>🚗 Réservation en cours · {r.statut}</b>
          <div style={{ color: C.mute, fontSize: 14, margin: "4px 0 8px" }}>{[r.modele, r.couleur].filter(Boolean).join(" · ") || "Modèle à préciser"}{r.total ? ` · ${Math.round(r.total).toLocaleString("fr-FR")} €` : ""} · réservée le {new Date(r.created_at).toLocaleDateString("fr-FR")}{r.date_promise ? ` · livraison prévue le ${new Date(r.date_promise + "T12:00:00").toLocaleDateString("fr-FR")}` : ""}</div>
          {conf?.id === r.id ? <div>
            <p style={{ margin: "0 0 8px", fontSize: 14 }}>Posez ces 3 questions au client. La confirmation n’est enregistrée que si les 3 réponses sont « oui ».</p>
            {CONFIRM_QUESTIONS.map(q => <div key={q.key} style={{ margin: "8px 0" }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>{q.q}</div>
              <div style={{ display: "flex", gap: 6 }}>{([[true, "Oui"], [false, "Non"]] as const).map(([v, l]) => <button key={l} onClick={() => setConf({ ...conf, answers: { ...conf.answers, [q.key]: v } })} style={{ ...btn(conf.answers[q.key] === v ? (v ? C.ok : C.bad) : "#e9e5df"), color: conf.answers[q.key] === v ? "#fff" : C.ink, minWidth: 80 }}>{l}</button>)}</div>
            </div>)}
            <textarea value={conf.note} onChange={e => setConf({ ...conf, note: e.target.value })} rows={2} placeholder="Précision (facultatif) : jour de livraison souhaité, banque prévenue…" style={input} />
            {CONFIRM_QUESTIONS.some(q => conf.answers[q.key] === false) ? <p style={{ color: C.bad, fontSize: 14, margin: "6px 0 0" }}>Une réponse est « non » : on notera « hésitation, ne pas planifier ».</p> : null}
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}><button onClick={saveConf} disabled={busy === "conf" || CONFIRM_QUESTIONS.some(q => conf.answers[q.key] === undefined)} style={btn(C.brand)}>Enregistrer</button><button onClick={() => setConf(null)} style={btn("#777")}>Annuler</button></div>
          </div> : <button onClick={() => setConf({ id: r.id, answers: {}, note: "" })} style={btn(C.brand)}>✅ Confirmation ferme</button>}
        </div>)}

        <div style={box}>
          <b>Compte-rendu de l'appel</b>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "8px 0" }}>{me?.results.map(r => <button key={r} onClick={() => setRes(r)} style={{ ...btn(res === r ? C.brand : "#eee"), color: res === r ? "#fff" : C.ink, fontWeight: 600 }}>{r}</button>)}</div>
          <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} placeholder="Commentaire obligatoire à chaque appel. Pas de réponse : une ligne suffit (« sonne dans le vide », « messagerie, message laissé »). Client joint (30 caractères min.) : ce qui s'est passé, ses questions, son budget, sa ville, s'il a déjà acheté ailleurs, la suite prévue…" style={input} />
          <label style={{ display: "block", margin: "8px 0 4px", color: C.mute, fontSize: 13 }}>Prochain rappel (facultatif)</label>
          <input type="datetime-local" value={next} onChange={e => setNext(e.target.value)} style={{ ...input, maxWidth: 260 }} />
          {mt && !mt.blocked && !mt.sent_at ? <div style={{ background: WARM.cream, border: `1px solid ${WARM.line}`, borderRadius: 14, padding: "10px 12px", marginTop: 10 }}>
            <div style={{ fontWeight: 800, fontSize: 14 }}>📩 Envoyer aussi un message type <span style={{ fontWeight: 400, color: WARM.mute, fontSize: 12 }}>· facultatif, texte fixe, 1 par client sur 7 jours</span></div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
              {(Object.keys(MESSAGE_TYPES) as MessageTypeKey[]).map(k => { const on = mtSel?.type === k; const fit = !!res && (MESSAGE_TYPES[k].afterResults as readonly string[]).includes(res); return <button key={k} onClick={() => setMtSel(on ? null : { type: k, channel: mtSel?.channel || "sms" })} style={{ padding: "9px 12px", borderRadius: 12, border: `1px solid ${on ? WARM.orange : fit ? "#f3b08f" : WARM.line}`, background: on ? `linear-gradient(180deg,${WARM.orange2},${WARM.orange})` : fit ? WARM.soft : "#fff", color: on ? "#fff" : WARM.ink, fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: 14 }}>{MESSAGE_TYPES[k].emoji} {MESSAGE_TYPES[k].label}{fit && !on ? " ✨" : ""}</button>; })}
            </div>
            {mtSel ? <>
              {mt.whatsapp ? <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>{(["sms", "whatsapp"] as const).map(c => <button key={c} onClick={() => setMtSel({ ...mtSel, channel: c })} style={{ padding: "6px 12px", borderRadius: 999, border: `1px solid ${mtSel.channel === c ? WARM.ink : WARM.line}`, background: mtSel.channel === c ? WARM.ink : "#fff", color: mtSel.channel === c ? "#fff" : WARM.ink, cursor: "pointer", font: "inherit", fontSize: 13, fontWeight: 700 }}>{c === "sms" ? "📱 SMS" : "💬 WhatsApp"}</button>)}</div> : null}
              <div style={{ fontSize: 13, background: "#fff", borderRadius: 12, padding: "8px 10px", marginTop: 8, border: `1px dashed ${WARM.line}` }}>{MESSAGE_TYPES[mtSel.type].text}</div>
              <div style={{ fontSize: 12, color: WARM.mute, marginTop: 4 }}>{mt.called ? <>Déjà un compte rendu sur cette fiche aujourd'hui : <button onClick={sendMt} disabled={busy === "mt"} style={{ ...warmBtn, padding: "5px 10px", fontSize: 12 }}>Envoyer maintenant</button> ou avec le prochain compte rendu.</> : "Il partira juste après l'enregistrement du compte rendu."}</div>
            </> : null}
          </div> : mt?.sent_at ? <p style={{ fontSize: 12, color: WARM.mute, margin: "8px 0 0" }}>📩 Message type déjà envoyé le {dt(mt.sent_at)} : prochain possible 7 jours après.</p> : null}
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}><button onClick={saveCall} disabled={busy === "res"} style={btn(C.brand)}>{mtSel ? "Enregistrer, envoyer et fiche suivante →" : "Enregistrer et fiche suivante →"}</button></div>
        </div>

        <div style={box}>
          <b>📝 Ajouter un commentaire</b> <span style={{ color: C.mute, fontSize: 12 }}>· sans appel : info utile, à savoir pour la prochaine fois</span>
          <textarea value={cnote} onChange={e => setCnote(e.target.value)} rows={2} placeholder="Ex. : préfère être appelé après 18 h ; attend la réponse de sa banque…" style={{ ...input, marginTop: 8 }} />
          <button onClick={addNote} disabled={busy === "note" || cnote.trim().length < 3} style={{ ...btn(C.ink), marginTop: 8 }}>Ajouter à l'historique</button>
        </div>

        {me?.crm ? <div style={box}>
          <b>➡️ Passer à…</b> <span style={{ color: C.mute, fontSize: 12 }}>· confier ce client à un collègue, avec la raison</span>
          {!tf ? <div><button onClick={() => setTf({ reason: "", to: "", note: "" })} style={{ ...btn("#fff"), color: C.ink, border: `1px solid ${C.line}`, marginTop: 8 }}>➡️ Passer à…</button></div> : <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "8px 0" }}>{(Object.keys(TRANSFER_REASONS) as TransferReason[]).map(r => <button key={r} onClick={() => pickReason(r)} style={{ ...btn(tf.reason === r ? C.brand : "#eee"), color: tf.reason === r ? "#fff" : C.ink, fontWeight: 600 }}>{TRANSFER_REASONS[r].label}</button>)}</div>
            {tf.reason && TRANSFER_REASONS[tf.reason].role === "support" && !(me.transfer?.targets || []).some(t => t.role === "support") ? <p style={{ background: "#fffbeb", borderRadius: 10, padding: "8px 10px", fontSize: 14, margin: "0 0 8px" }}>{(me.transfer?.later || []).filter(t => t.role === "support").map(t => `${t.name} arrive le ${new Date(t.from + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`).join(", ") || "Personne n’assure encore le suivi"} : d’ici là, gardez la fiche et faites vous-même la confirmation ferme et le suivi.</p> : null}
            <label style={{ display: "block", margin: "4px 0", color: C.mute, fontSize: 13 }}>À qui ?</label>
            <select value={tf.to} onChange={e => setTf({ ...tf, to: e.target.value ? Number(e.target.value) : "" })} style={{ ...input, maxWidth: 320 }}>
              <option value="">Choisir…</option>
              {(me.transfer?.targets || []).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <textarea value={tf.note} onChange={e => setTf({ ...tf, note: e.target.value })} rows={2} placeholder={tf.reason === "autre" ? "Obligatoire : pourquoi vous passez la fiche…" : "Note pour la suite (conseillé) : où en est le client, sa banque, la date souhaitée…"} style={{ ...input, marginTop: 8 }} />
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}><button onClick={transfer} disabled={busy === "tf" || !tf.reason || !tf.to || (tf.reason === "autre" && tf.note.trim().length < 10)} style={btn(C.brand)}>Passer la fiche</button><button onClick={() => setTf(null)} style={btn("#777")}>Annuler</button></div>
          </>}
        </div> : null}

        <div style={box}>
          {thread ? <details id="historique-hana" open={hanaOpen} onToggle={e => setHanaOpen((e.currentTarget as HTMLDetailsElement).open)} style={{ scrollMarginTop: 12 }}>
            <summary style={{ cursor: "pointer", listStyle: "none" }}><b>🤖 Historique Hana</b> <span style={{ ...{ display: "inline-block", background: WARM.soft, color: "#b4461b", borderRadius: 999, padding: "1px 9px", fontSize: 12, fontWeight: 700 } }}>{thread.items.filter(m => m.from !== "info").length} message{thread.items.filter(m => m.from !== "info").length > 1 ? "s" : ""}</span> <span style={{ color: C.mute, fontSize: 12 }}>· conversation complète client / Hana / équipe (WhatsApp, SMS, e-mails), la plus récente en bas · lecture seule · {hanaOpen ? "▾ replier" : "▸ déplier"}</span></summary>
            {thread.mode || thread.resume ? <div style={{ background: "#f7f7f5", borderRadius: 10, padding: "8px 10px", margin: "8px 0", fontSize: 13 }}>{thread.mode ? <div><b>État :</b> {thread.mode}</div> : null}{thread.resume ? <div style={{ whiteSpace: "pre-wrap" }}><b>Résumé Hana :</b> {thread.resume}</div> : null}</div> : null}
            <div style={{ fontSize: 11, color: C.mute, display: "flex", gap: 10, flexWrap: "wrap", margin: "6px 0" }}><span><span style={{ background: BUBBLE.client, padding: "0 6px", borderRadius: 4 }}>Client</span></span><span><span style={{ background: BUBBLE.hana, padding: "0 6px", borderRadius: 4 }}>Hana (IA)</span></span><span><span style={{ background: BUBBLE.neodrive, padding: "0 6px", borderRadius: 4 }}>Envoi automatique NeoDrive</span></span><span><span style={{ background: BUBBLE.equipe, padding: "0 6px", borderRadius: 4 }}>Équipe</span></span></div>
            <div ref={el => { if (el) el.scrollTop = el.scrollHeight; }} style={{ maxHeight: 460, overflow: "auto", margin: "8px 0", padding: "0 2px" }}>{thread.items.length ? thread.items.map((m, i) => m.from === "info" ? <div key={i} style={{ textAlign: "center", fontSize: 12, color: C.mute, margin: "6px 0" }}>{m.body} · {dt(m.at)}</div> : <div key={i} style={{ margin: "6px 0", display: "flex", justifyContent: m.from === "client" ? "flex-start" : "flex-end" }}><div style={{ maxWidth: "82%", background: BUBBLE[m.from], borderRadius: 10, padding: "6px 10px", whiteSpace: "pre-wrap", wordBreak: "break-word" }}><div style={{ fontSize: 11, fontWeight: 700, color: m.from === "hana" ? "#1d4ed8" : C.mute, marginBottom: 2 }}>{m.who} · {CH_ICON[m.channel] || m.channel}</div>{m.body}<div style={{ fontSize: 11, color: C.mute }}>{dt(m.at)}{m.status ? <span style={{ color: C.bad }}> · {m.status}</span> : null}</div></div></div>) : <p style={{ color: C.mute }}>Aucun échange enregistré avec ce client.</p>}</div>
          </details> : <>
          <b>WhatsApp</b>
          <div style={{ maxHeight: 280, overflow: "auto", margin: "8px 0" }}>{msgs.length ? msgs.map((m, i) => <div key={i} style={{ margin: "6px 0", display: "flex", justifyContent: m.direction === "outbound" ? "flex-end" : "flex-start" }}><div style={{ maxWidth: "80%", background: m.direction === "outbound" ? "#dcf8c6" : "#f1f1f1", borderRadius: 10, padding: "6px 10px", whiteSpace: "pre-wrap" }}>{m.body}<div style={{ fontSize: 11, color: C.mute }}>{dt(m.created_at)}</div></div></div>) : <p style={{ color: C.mute }}>Aucun échange WhatsApp.</p>}</div>
          </>}
          {canWa ? <>
            <textarea value={wa} onChange={e => setWa(e.target.value)} rows={4} placeholder="Votre réponse au client (vouvoiement, poli, précis)…" style={input} onCopy={e => e.stopPropagation()} />
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}><button onClick={draft} disabled={busy === "draft"} style={btn("#555")}>✨ Proposer une réponse</button><button onClick={sendWa} disabled={busy === "wa" || wa.trim().length < 2} style={btn(C.ok)}>Envoyer sur WhatsApp</button></div>
          </> : <p style={{ color: C.mute, fontSize: 13 }}>Le client n'a pas écrit depuis plus de 24 h : WhatsApp ne permet pas de lui écrire librement. Appelez-le.</p>}
        </div>

        {lead.historique ? <div style={box}><b>🕘 Historique de la fiche</b><pre style={{ whiteSpace: "pre-wrap", font: "inherit", fontSize: 13, color: "#333", margin: "8px 0 0" }}>{lead.historique}</pre></div> : null}
      </section> : <>
        <div style={{ display: "flex", gap: 6, margin: "12px 0 4px", flexWrap: "wrap" }}>{([["crm", `📋 Mes clients${alertTotal ? ` · 🔔 ${alertTotal}` : ""}`], ["dossier", "🪪 Mon dossier"], ...(me?.has_pay ? [["factures", "🧾 Mes factures"]] : []), ...(me?.logistique ? [["logistique", "🚚 Logistique"]] : [])] as [typeof tab, string][]).map(([k, l]) => <button key={k} onClick={() => { setTab(k); setErr(""); setMsg(""); }} style={{ ...btn(tab === k ? C.brand : "#fff"), color: tab === k ? "#fff" : C.ink, border: `1px solid ${tab === k ? C.brand : C.line}`, whiteSpace: "nowrap" }}>{l}</button>)}{me?.academy ? <a href="/academy" style={{ ...btn("#fff"), color: C.ink, border: `1px solid ${C.line}`, whiteSpace: "nowrap", textDecoration: "none" }}>🎓 Academy</a> : null}</div>
        {tab === "logistique" && me?.logistique ? <Logistique onLogout={fail} /> : tab === "dossier" ? <Dossier api={dApi} /> : tab === "factures" ? <Factures api={dApi} goDossier={() => setTab("dossier")} /> : <>
        <CrmDashboard dash={dash} filter={filter} busy={busy === "next" || busy === "lead"} onNext={callNext} onFilter={f => { setFilter(f); setPage(0); setTimeout(() => document.getElementById("liste-clients")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }} />
        <MaJournee api={jApi} academy={!!me?.academy} goDossier={() => { setTab("dossier"); setErr(""); setMsg(""); window.scrollTo({ top: 0 }); }} onDone={done} />
        {(me?.tools || []).map(t => <div key={t.id} style={{ ...box, borderColor: "#bcd3f5", background: "#f3f8ff" }}>
          <b>📞 {t.label}</b> <span style={{ color: C.mute, fontSize: 12 }}>· pour appeler les clients</span>
          {([["Lien", t.url], ["Identifiant", t.login], ["Mot de passe", t.password]] as [string, string | null][]).filter(([, v]) => v).map(([k, v]) => <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            <span style={{ color: C.mute, fontSize: 13, minWidth: 92 }}>{k}</span>
            <span style={{ fontWeight: 700, userSelect: "text", WebkitUserSelect: "text", wordBreak: "break-all" }}>{v}</span>
            <button onClick={() => navigator.clipboard.writeText(String(v)).then(() => setMsg(`✅ ${k} copié.`)).catch(() => setErr("Copie impossible : sélectionnez le texte."))} style={{ ...btn(C.brand), padding: "6px 10px", fontSize: 13 }}>📋 Copier</button>
          </div>)}
          <a href={t.url} target="_blank" rel="noreferrer" style={{ ...btn(C.ink), display: "inline-block", marginTop: 10, textDecoration: "none" }}>Ouvrir {t.label.replace(/^Téléphone /, "")} ↗</a>
        </div>)}
        {me?.crm && alerts.length ? <div {...noCopy} style={{ ...box, borderColor: "#f8c8b0", background: "#fff7f3", ...noCopy.style }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}><b>🔔 Du nouveau dans {alertTotal} conversation{alertTotal > 1 ? "s" : ""}</b><button onClick={seenAll} disabled={busy === "seen"} style={{ ...btn("#fff"), color: C.ink, border: `1px solid ${C.line}`, padding: "6px 10px", fontSize: 13 }}>Tout marquer comme vu</button></div>
          <p style={{ color: C.mute, fontSize: 12, margin: "4px 0 6px" }}>Messages du client ou réponses de Hana depuis votre dernière consultation de la fiche (14 derniers jours). Ouvrez la fiche pour lire la conversation et rappeler le client.</p>
          {alerts.map(a => <button key={a.id} onClick={() => open(a.id)} disabled={busy === "lead"} style={{ display: "block", width: "100%", textAlign: "left", background: "#fff", border: `1px solid ${C.line}`, borderRadius: 10, padding: "8px 10px", margin: "6px 0", cursor: "pointer", font: "inherit", color: C.ink }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><b>{a.nom}{a.ville ? <span style={{ fontWeight: 400, color: C.mute }}> · {a.ville}</span> : null}</b><span style={{ fontSize: 12 }}>{a.client ? <span style={{ background: C.brand, color: "#fff", borderRadius: 999, padding: "1px 8px", marginRight: 4 }}>{a.client} message{a.client > 1 ? "s" : ""} client</span> : null}{a.hana ? <span style={{ background: "#dbe7ff", color: "#1d4ed8", borderRadius: 999, padding: "1px 8px" }}>{a.hana} Hana</span> : null}</span></div>
            <div style={{ color: C.mute, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.last_from === "client" ? "Client" : "Hana"} · {dt(a.last_at)} : {a.preview}</div>
          </button>)}
          {alertTotal > alerts.length ? <p style={{ color: C.mute, fontSize: 12, margin: 0 }}>… et {alertTotal - alerts.length} autre(s).</p> : null}
        </div> : null}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "12px 0" }}>{[["tous", "Tous"], ["arrives", "🆕 Arrivés (3 derniers jours)"], ...(me?.crm ? [["recues", `📥 Reçues${me.transfer?.received ? ` · ${me.transfer.received} nouvelle${me.transfer.received > 1 ? "s" : ""}` : ""}`]] : []), ["a_rappeler", "⏰ À rappeler"], ["nouveaux", "📭 Jamais contactés"], ["file", `🎯 À appeler maintenant${dash?.queue.total ? ` · ${dash.queue.total}` : ""}`], ["chauds", `🔥 Chauds${dash ? ` · ${dash.temps.chaud}` : ""}`], ["tiedes", `🌤 Tièdes${dash ? ` · ${dash.temps.tiede}` : ""}`], ["froids", `❄️ Froids${dash ? ` · ${dash.temps.froid}` : ""}`]].map(([k, l]) => <button key={k} onClick={() => { setFilter(k); setPage(0); }} style={{ ...btn(filter === k ? C.ink : "#e9e5df"), color: filter === k ? "#fff" : C.ink }}>{l}</button>)}</div>
        {!["a_rappeler", "arrives", "recues", "file", "chauds", "tiedes", "froids"].includes(filter) ? <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", margin: "0 0 12px" }}><span style={{ color: C.mute, fontSize: 13 }}>Ordre d'arrivée :</span>{([["melange", "🔀 Mélange récents + anciens"], ["anciens", "⬆️ Les plus anciens d'abord (entraînement)"], ["recents", "⬇️ Les plus récents d'abord"]] as const).map(([k, l]) => <button key={k} onClick={() => { setOrder(k); setPage(0); try { localStorage.setItem("equipe_order", k); } catch {} }} style={{ ...btn(order === k ? C.brand : "#e9e5df"), color: order === k ? "#fff" : C.ink, padding: "8px 12px", fontSize: 13 }}>{l}</button>)}</div> : null}
        <div id="liste-clients" {...noCopy} style={{ ...noCopy.style, scrollMarginTop: 12 }}>
          {["file", "chauds", "tiedes", "froids"].includes(filter) ? <p style={{ color: C.mute, fontSize: 12, margin: "0 0 6px" }}>{filter === "file" ? "File du plus urgent au moins urgent : 📞 rappels demandés et appels manqués, 📥 reçues, 🆕 arrivés depuis moins d'1 h, 🔥 pas encore appelés aujourd'hui, ⏰ rappels prévus, puis 🌤." : "Triés du plus chaud au moins chaud (score calculé sur les échanges avec Hana)."}</p> : null}
          {list.length ? <p style={{ color: C.mute, fontSize: 13, margin: "0 0 4px" }}>Copiez le numéro pour appeler sur QuickTalk, puis ouvrez la fiche pour noter le résultat, un commentaire ou un rappel.</p> : null}
          {list.length ? list.map(l => <div key={l.id} style={{ ...box }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><span style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}><b>{l.nom}</b><TempBadge t={l.temp} />{l.file ? <span style={{ background: WARM.soft, color: "#b4461b", border: "1px solid #f8c8b0", borderRadius: 999, padding: "1px 9px", fontSize: 12, fontWeight: 700 }}>{l.file.emoji} {l.file.label}</span> : null}</span><span style={{ fontSize: 12, color: C.mute }}>{l.statut}{l.phase ? ` · ${l.phase}` : ""}</span></div>
            {l.temp_reason && l.temp !== "froid" ? <div style={{ fontSize: 12, color: "#7c4a2d", marginTop: 2 }}>🌡️ {l.temp_reason}</div> : null}
            <div style={{ color: C.mute, fontSize: 13 }}>{[l.ville, l.modele].filter(Boolean).join(" · ") || "—"}{l.arrive ? ` · arrivé le ${new Date(l.arrive).toLocaleDateString("fr-FR")}` : ""}{l.rappel ? ` · ⏰ ${dt(l.rappel)}` : ""}{l.dernier ? ` · dernier contact ${dt(l.dernier)}` : ""}</div>
            {l.recu ? <div style={{ fontSize: 13, background: l.recu.seen ? "#f3f8ff" : "#dbeafe", borderRadius: 8, padding: "4px 8px", marginTop: 6 }}>📥 {l.recu.seen ? "" : <b>Nouveau · </b>}de {l.recu.from} le {dt(l.recu.at)} : {l.recu.reason}{l.recu.note ? ` – ${l.recu.note}` : ""}</div> : null}
            {l.last_note ? <div style={{ fontSize: 12, color: "#444", background: "#f7f7f5", borderRadius: 8, padding: "4px 8px", marginTop: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>🕘 {l.last_note}</div> : null}
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              {/^[\d ]{10,}$/.test(l.tel) ? <><span style={{ fontWeight: 800, fontSize: 17, letterSpacing: 0.5, userSelect: "text", WebkitUserSelect: "text" }}>{l.tel}</span><button onClick={() => copyNum(l.id, l.tel)} style={{ ...btn(copied === l.id ? C.ok : C.brand), padding: "8px 12px" }}>{copied === l.id ? "✅ Copié" : "📋 Copier"}</button></> : null}
              <button onClick={() => open(l.id)} disabled={busy === "lead"} style={{ ...btn(C.ink), padding: "8px 12px" }}>📝 Ouvrir la fiche</button>
            </div>
          </div>) : <p style={{ color: C.mute }}>Aucun client dans cette liste.</p>}
        </div>
        <div style={{ display: "flex", gap: 8 }}>{page > 0 ? <button onClick={() => setPage(page - 1)} style={btn("#777")}>← Précédents</button> : null}{more ? <button onClick={() => setPage(page + 1)} style={btn("#777")}>Suivants →</button> : null}</div>

        <Messages api={jApi} onDone={done} cr={me?.cr} />
      </>}
      </>}
    </div>
  </main>;
}

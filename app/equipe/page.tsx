"use client";
import NePasAppeler from "./NePasAppeler";
import Financements from "./Financements";
import { useCallback, useEffect, useRef, useState } from "react";
import { CONFIRM_QUESTIONS } from "../../lib/team-pay";
import Dossier from "./Dossier";
import Factures from "./Factures";
import Logistique from "./Logistique";
import Suivi from "./Suivi";
import Tableau from "./Tableau";
import { EtapesDuJour, MaJournee, Messages } from "./Journee";
import CompteRendu, { type CrStatus } from "./CompteRendu";
import { TRANSFER_REASONS, type TransferReason } from "../../lib/team-roles";
import CrmDashboard, { W as WARM, warmBtn, type Dash } from "./CrmDashboard";
import { MESSAGE_TYPES, MSG_TYPE_LIMITS, type MessageTypeKey } from "../../lib/team-message-types";
import type { QueueKind } from "../../lib/lead-temperature";
import Inbox from "./Inbox";
import Agenda, { AddToAgenda } from "./Agenda";
import Contacter from "./Contacter";
import WaChat from "./WaChat";
import ATraiter, { type OpsItem } from "./ATraiter";
import Qualification from "./Qualification";
import Affaires from "./Affaires";
import type { Qualif } from "../../lib/lead-qualif";
import { LEGEND, VISUALS, leadVisual } from "../../lib/lead-visual";

type Recu = { from: string; reason: string; note: string | null; at: string; seen?: boolean };
type Target = { id: number; name: string; role: string };
type Card = { reserve?: boolean; urgent_at?: string; urgent_note?: string; msg?: string; wa_reply?: boolean; optout?: boolean; mail_at?: string; notes?: string; hana_at?: string; recu?: Recu; last_note?: string; id: number; nom: string; ville: string; departement: string; modele: string; statut: string; phase: string; rappel: string | null; dernier: string | null; tel: string; email: string; source: string; annonce: string; arrive?: string | null; temp?: string | null; temp_reason?: string; file?: { kind: QueueKind; emoji: string; label: string } };
type Lead = Card & { historique: string; commentaire: string; msg_full?: string; qualif?: Qualif };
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
/** Date courte pour les cartes : « Aujourd'hui », « Hier », « 04/12 » (année si ce n'est pas l'année en cours), heure en option. */
const sday = (s: string | null | undefined, time = false) => { if (!s) return "—"; const x = new Date(s); const n = new Date(); const y = new Date(n.getTime() - 86400e3); const h = time ? ` ${x.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : ""; if (x.toDateString() === n.toDateString()) return (time ? "Auj." : "Aujourd'hui") + h; if (x.toDateString() === y.toDateString()) return "Hier" + h; return x.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", ...(x.getFullYear() !== n.getFullYear() ? { year: "2-digit" } : {}) }) + h; };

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
/** Classement en un geste après l'appel (même enregistrement que le formulaire « Résultat de l'appel »). */
const QUICK: { key: string; label: string; result: string; note: string; color: string; bg: string }[] = [
  { key: "q_int", label: "🟢 Intéressé", result: "Intéressé", note: "Client joint, intéressé : à relancer rapidement.", color: VISUALS.interesse.color, bg: VISUALS.interesse.bg },
  { key: "q_ref", label: "🟡 Réfléchit", result: "À rappeler", note: "Client joint, il réfléchit : à rappeler.", color: VISUALS.reflechit.color, bg: VISUALS.reflechit.bg },
  { key: "q_nr", label: "📵 Pas répondu", result: "Injoignable", note: "Pas de réponse : sonne dans le vide ou messagerie.", color: VISUALS.injoignable.color, bg: VISUALS.injoignable.bg },
  { key: "q_no", label: "❌ Pas intéressé", result: "Pas intéressé", note: "Client joint, n'est pas intéressé pour le moment.", color: VISUALS.perdu.color, bg: VISUALS.perdu.bg },
];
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

/** « 🧰 Mes outils » : téléphone pro (QuickTalk) et liens utiles. Le mot de passe reste masqué tant qu'on n'appuie pas sur « Afficher ». */
type Tool = { id: number; label: string; url: string; login: string | null; password: string | null };
function Outils({ tools, say }: { tools: Tool[]; say: (t: string, bad?: boolean) => void }) {
  const [shown, setShown] = useState<number | null>(null);
  const copy = (lb: string, v: string) => navigator.clipboard.writeText(v).then(() => say(`✅ ${lb} copié.`)).catch(() => say("Copie impossible : sélectionnez le texte.", true));
  return <div style={{ ...box, padding: "12px 14px" }}>
    <b style={{ fontSize: 17 }}>🧰 Mes outils</b>
    {tools.map(t => <div key={t.id} style={{ borderTop: `1px solid ${C.line}`, marginTop: 10, paddingTop: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <b style={{ flex: "1 1 220px", minWidth: 0 }}>{/t[ée]l[ée]phone|quicktalk/i.test(t.label) ? "📞 " : "🔗 "}{t.label}</b>
        <a href={t.url} target="_blank" rel="noreferrer" style={{ ...ghost, textDecoration: "none", fontSize: 14, padding: "9px 12px" }}>Ouvrir ↗</a>
      </div>
      {t.login ? <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 8, fontSize: 15 }}>
        <span style={{ color: C.mute, minWidth: 92 }}>Identifiant</span><span style={{ fontWeight: 700, userSelect: "text", WebkitUserSelect: "text", wordBreak: "break-all" }}>{t.login}</span>
        <button onClick={() => copy("Identifiant", String(t.login))} style={{ ...ghost, padding: "6px 10px", fontSize: 13 }}>📋 Copier</button>
      </div> : null}
      {t.password ? <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 8, fontSize: 15 }}>
        <span style={{ color: C.mute, minWidth: 92 }}>Mot de passe</span>
        <span style={{ fontWeight: 700, userSelect: shown === t.id ? "text" : "none", wordBreak: "break-all", letterSpacing: shown === t.id ? 0 : 2 }}>{shown === t.id ? t.password : "••••••••"}</span>
        <button onClick={() => setShown(shown === t.id ? null : t.id)} style={{ ...ghost, padding: "6px 10px", fontSize: 13 }}>{shown === t.id ? "🙈 Masquer" : "👁 Afficher"}</button>
        <button onClick={() => copy("Mot de passe", String(t.password))} style={{ ...ghost, padding: "6px 10px", fontSize: 13 }}>📋 Copier</button>
      </div> : null}
    </div>)}
  </div>;
}

/** « 💬 Mes remarques sur le CRM » : toujours en haut, enregistré dans team_feedback (catégorie Plateforme / CRM). Texte, fichier joint, ou les deux. */
const FB_EXT = ["pdf", "docx", "jpg", "jpeg", "png", "txt"]; const FB_MAX = 4 * 1024 * 1024;
function Remarques({ api: call }: { api: (b: object) => Promise<{ ok: boolean }> }) {
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [ok, setOk] = useState(""); const [err, setErr] = useState("");
  const [file, setFile] = useState<File | null>(null); const fileRef = useRef<HTMLInputElement | null>(null);
  const pickFile = (f: File | null) => {
    setOk(""); setErr(""); if (fileRef.current) fileRef.current.value = "";
    if (!f) { setFile(null); return; }
    const ext = (f.name.match(/\.([a-z0-9]+)$/i)?.[1] || "").toLowerCase();
    if (!FB_EXT.includes(ext)) { setErr("Fichier refusé : PDF, Word (.docx), image (jpg, png) ou texte (.txt) seulement."); return; }
    if (f.size > FB_MAX) { setErr(`Fichier trop lourd (${(f.size / 1048576).toFixed(1)} Mo) : 4 Mo au maximum.`); return; }
    setFile(f);
  };
  const send = async () => {
    if (!file && text.trim().length < 5) { setErr("Écrivez quelques mots (5 caractères au moins) ou joignez un fichier."); return; }
    setBusy(true); setErr(""); setOk("");
    try {
      if (file) {
        const fd = new FormData(); fd.append("action", "fb_send"); fd.append("category", "plateforme"); fd.append("body", text); fd.append("file", file);
        const r = await fetch("/api/equipe", { method: "POST", body: fd }).catch(() => null);
        if (!r) throw new Error("Pas de connexion internet : vérifiez le réseau et réessayez.");
        const j = await r.json().catch(() => ({ ok: false, error: r.status === 413 ? "Fichier trop lourd : 4 Mo au maximum." : `Erreur du serveur (${r.status}).` }));
        if (!j.ok) throw new Error(j.error || "Erreur");
      } else await call({ action: "fb_send", category: "plateforme", body: text });
      setText(""); setFile(null); setOk("✅ Remarque enregistrée, merci ! Mansour la lit.");
    }
    catch (e) { setErr(`⚠️ Non enregistrée : ${(e as Error).message}`); } finally { setBusy(false); }
  };
  return <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: "8px 10px", margin: "10px 0" }}>
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <b className="eq-hide-sm" style={{ whiteSpace: "nowrap", fontSize: 15 }}>💬 Mes remarques sur le CRM</b>
      <input value={text} onChange={e => { setText(e.target.value); setOk(""); }} onKeyDown={e => { if (e.key === "Enter") send(); }} placeholder={file ? "Un mot sur le fichier (facultatif)" : "💬 Une remarque sur le CRM ? Ce qui gêne, ce qui manque…"} style={{ ...input, flex: "1 1 180px", minWidth: 0, width: "auto", padding: "9px 11px", fontSize: 15 }} />
      <input ref={fileRef} type="file" accept=".pdf,.docx,.jpg,.jpeg,.png,.txt,application/pdf,image/jpeg,image/png,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e => pickFile(e.target.files?.[0] || null)} style={{ display: "none" }} />
      {file ? <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: C.soft, border: `1px solid ${C.resaLine}`, borderRadius: 12, padding: "6px 6px 6px 10px", fontSize: 14, fontWeight: 700, maxWidth: "100%", minWidth: 0 }}><span className="crm-ell" style={{ maxWidth: 220 }}>📎 {file.name}</span><span style={{ color: C.mute, fontWeight: 500, whiteSpace: "nowrap" }}>{file.size >= 1048576 ? `${(file.size / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(file.size / 1024))} Ko`}</span><button onClick={() => pickFile(null)} aria-label="Retirer le fichier" style={{ border: 0, background: "#fff", borderRadius: 999, width: 30, height: 30, cursor: "pointer", fontSize: 14, flex: "0 0 auto" }}>✕</button></span>
      : <button onClick={() => fileRef.current?.click()} style={{ ...ghost, padding: "9px 12px", whiteSpace: "nowrap" }}>📎 Joindre un fichier</button>}
      <button onClick={send} disabled={busy} style={{ ...btn(C.brand), padding: "9px 14px", opacity: busy ? 0.6 : 1 }}>{busy ? "Envoi…" : "Envoyer"}</button>
    </div>
    {ok ? <div style={{ color: C.ok, fontWeight: 700, marginTop: 6 }}>{ok}</div> : null}
    {err ? <div style={{ color: C.bad, fontWeight: 700, marginTop: 6 }}>{err}</div> : null}
  </div>;
}

/** Liste « Mes clients » : filtres et tris proposés (mêmes valeurs que la route /api/equipe, action list). */
const PER = 15;
const STATUTS = ["Nouveau", "Contacté", "Chaud", "Réfléchit", "Perdu", "Client"];
const PHASES = ["À contacter", "Attente réponse", "Rappel demandé", "À rappeler", "Injoignable", "Messagerie", "Intéressé", "Devis envoyé", "Réfléchit", "Pas intéressé", "Déjà acheté ailleurs", "Mauvais numéro", "Réservation"];
const SOURCES: [string, string][] = [["leboncoin", "Leboncoin"], ["whatsapp", "WhatsApp"], ["pub", "Pub Facebook / Instagram / TikTok"], ["appel", "Appel / SMS"], ["revendeur", "Revendeur"]];
const SORTS: [string, string][] = [["", "✨ Ordre conseillé"], ["recents", "🆕 Arrivée : plus récents d'abord"], ["anciens", "📜 Arrivée : plus anciens d'abord"], ["rappel", "⏰ Prochain rappel"], ["contact", "📞 Dernier contact : récent d'abord"], ["contact_old", "🕰 Dernier contact : le plus ancien d'abord"], ["nom", "🔤 Nom A → Z"], ["chaleur", "🔥 Plus chaud d'abord"], ["melange", "🔀 Mélange récents + anciens"]];
/** Onglets : un seul affiché à la fois, avec son nombre de clients (action counts). */
/** Anciens clients : repliés derrière « 📁 Anciens clients », sans gros chiffre décourageant. */
const OLD_TABS = new Set(["rappel", "jamais", "contactes", "perdus", "tous"]);
const TABS: [string, string][] = [["file", "🎯 À appeler"], ["transmis", "🔥 Transmis par Mansour"], ["rappel", "⏰ À rappeler aujourd'hui"], ["hana", "🤖 A écrit à l'agent IA"], ["jamais", "🆕 Jamais contactés"], ["contactes", "📞 Déjà contactés"], ["perdus", "❌ Perdus"], ["tous", "📋 Tous"]];
const VIEW_HINT: Record<string, string> = { transmis: "Clients qui ont appelé Mansour, et fiches qu'un collègue vous a passées (14 derniers jours).", rappel: "Rappel prévu aujourd'hui ou en retard (le plus en retard d'abord), et rappels demandés.", hana: "Ont écrit à l'agent commercial IA (intelligence artificielle) ces 3 derniers jours.", jamais: "Jamais appelés (statut Nouveau).", contactes: "Déjà appelés, toujours en cours.", perdus: "Perdus ou désinscrits : ils n'apparaissent plus dans les autres onglets.", file: "🎯 File du plus urgent au moins urgent." };
const VIEW_NAME: Record<string, string> = { file: "🎯 À appeler maintenant", chauds: "🔥 Chauds", tiedes: "🌤 Tièdes", froids: "❄️ Froids", arrives: "🆕 Arrivés (3 j)", a_rappeler: "⏰ À rappeler", nouveaux: "📭 Jamais contactés", recues: "📥 Reçues" };
const srcLabel = (s: string) => { const x = String(s || "").toLowerCase(); return !x ? "" : x === "appel_fondateur" ? "Appel à Mansour" : x.includes("appel") || x === "telephone" ? "Appel" : x.includes("leboncoin") ? "Leboncoin" : x === "whatsapp" ? "WhatsApp" : x === "pub_meta" ? "Pub Facebook" : x === "revendeur" ? "Revendeur" : x === "tiktok" ? "TikTok" : x === "sms" ? "SMS" : ""; };
const selStyle = (on: boolean): React.CSSProperties => ({ ...input, padding: "9px 10px", fontSize: 15, fontWeight: on ? 800 : 500, borderColor: on ? C.brand : C.line, background: on ? C.soft : "#fff", cursor: "pointer", marginTop: 4 });

const CSS = `
.crm-filters{background:#fff;border:1px solid ${C.line};border-radius:18px;padding:14px;margin:12px 0 12px;scroll-margin-top:12px}
.crm-views{display:flex;gap:6px;flex-wrap:wrap}
.crm-tab{display:inline-flex;align-items:center;gap:7px;padding:9px 13px;border-radius:12px;border:1px solid ${C.line};background:#fff;color:${C.ink};font:inherit;font-size:15px;font-weight:700;cursor:pointer;white-space:nowrap}
.crm-tab:hover{border-color:${C.resaLine};background:${C.resa}}
.crm-tab.on{background:${C.brand};border-color:${C.brand};color:#fff}
.crm-n{background:${C.soft};color:#b4461b;border-radius:999px;padding:1px 8px;font-size:13px;font-weight:900}
.crm-tab.on .crm-n{background:rgba(255,255,255,.25);color:#fff}
.crm-selects{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:10px}
.crm-selects label{font-size:12px;font-weight:800;color:${C.mute};text-transform:uppercase;letter-spacing:.04em;min-width:0}
.crm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:14px}
.crm-card{background:#fff;border:1px solid ${C.line};border-left:6px solid var(--acc,${C.line});border-radius:18px;padding:16px 16px 14px;cursor:pointer;transition:box-shadow .15s;box-shadow:0 2px 8px rgba(60,30,10,.05);min-width:0;color:${C.ink};display:flex;flex-direction:column;gap:12px}
.crm-card:hover{box-shadow:0 8px 22px rgba(60,30,10,.10)}
.crm-card.on{border-color:${C.brand};border-left-color:var(--acc,${C.brand});box-shadow:0 0 0 2px rgba(232,89,42,.28)}
.cc-head{display:flex;align-items:center;gap:12px;min-width:0}
.cc-name{font-weight:900;font-size:20px;line-height:1.2;letter-spacing:-.2px}
.cc-sub{font-size:15px;color:${C.ink};margin-top:2px}
.cc-sub .st{font-weight:800}
.crm-card.urg{border:2px solid #dc2626!important;box-shadow:0 0 0 3px #fecaca}.cc-sig.cc-urg{background:#dc2626;color:#fff;animation:ccurg 1.2s ease-in-out infinite}@keyframes ccurg{0%,100%{background:#dc2626}50%{background:#f97316}}@media (prefers-reduced-motion:reduce){.cc-sig.cc-urg{animation:none}}
.cc-sig{font-size:14px;font-weight:700;border-radius:10px;padding:7px 10px;background:#eef4ff;color:#1e3a8a}
.cc-info{background:${C.bg};border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;flex:1}
.cc-k{font-size:12px;font-weight:800;color:${C.mute};text-transform:uppercase;letter-spacing:.03em}
.cc-note{font-size:15px;line-height:1.35}
.cc-rap{font-size:15px;font-weight:800}
.cc-meta{font-size:13px;color:${C.mute}}
.cc-call{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:52px;border:0;border-radius:14px;background:${C.brand};color:#fff;font:inherit;font-size:18px;font-weight:900;cursor:pointer;letter-spacing:.3px;box-shadow:0 4px 12px rgba(232,89,42,.25)}
.cc-call:hover{background:#d24a1d}
.cc-call.ok{background:${C.ok};box-shadow:none}
.cc-call.off{background:#f1ece5;color:${C.mute};box-shadow:none;font-size:15px}
.cc-acts{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.cc-acts button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:56px;padding:6px 2px;border:1px solid ${C.line};border-radius:12px;background:#fff;color:${C.ink};font:inherit;font-size:13px;font-weight:700;cursor:pointer}
.cc-acts button i{font-style:normal;font-size:20px;line-height:1}
.cc-acts button:hover{border-color:${C.brand};background:${C.resa}}
.crm-act{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:48px;padding:8px 14px;border:1px solid ${C.line};border-radius:12px;background:#fff;color:${C.ink};font:inherit;font-size:15px;font-weight:800;cursor:pointer;white-space:nowrap}
.crm-act:hover{border-color:${C.brand};background:${C.resa}}
.crm-clamp{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.crm-ell{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.crm-sortbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-left:auto}
.crm-sortk{font-size:13px;font-weight:800;color:${C.mute};text-transform:uppercase;letter-spacing:.03em}
.crm-sortbar button{display:inline-flex;align-items:center;gap:5px;padding:9px 14px;border-radius:999px;border:2px solid ${C.line};background:#fff;color:${C.ink};font:inherit;font-size:15px;font-weight:800;cursor:pointer;white-space:nowrap;min-height:42px}
.crm-sortbar button:hover{border-color:${C.brand2}}
.crm-sortbar button.on{background:${C.ink};border-color:${C.ink};color:#fff}
.cc-msg{font-size:15px;line-height:1.35;background:#fff;border-left:3px solid #f4a259;border-radius:8px;padding:6px 9px}
.cc-msg b{color:#9a3412}
.crm-panel{position:fixed;z-index:40;background:${C.bg};box-shadow:-12px 0 40px rgba(60,30,10,.22);overflow-y:auto;overscroll-behavior:contain;top:0;right:0;bottom:0;width:min(640px,56vw)}
.crm-backdrop{position:fixed;inset:0;z-index:39;background:rgba(30,20,10,.18)}
.crm-wrap{max-width:1180px;margin:0 auto}
@media (min-width:1101px){.crm-backdrop{display:none}.crm-wrap.crm-shift{margin:0 min(640px,56vw) 0 0}}
@media (max-width:1100px){.crm-panel{top:auto;left:0;width:auto;height:94vh;border-radius:22px 22px 0 0;box-shadow:0 -12px 40px rgba(60,30,10,.25)}}
.eq-mode{display:flex;gap:4px;margin:12px 0 4px;background:#efeae2;border-radius:14px;padding:4px}
.eq-mode button{flex:1 1 0;padding:9px 8px;border-radius:11px;border:0;background:transparent;font:inherit;font-weight:700;font-size:14px;cursor:pointer;color:#6b6b6b}
.eq-mode button.on{background:#fff;color:#141414;box-shadow:0 2px 8px rgba(0,0,0,.10)}
.eq-back{display:block;width:100%;margin:8px 0;padding:12px 14px;border-radius:14px;border:0;background:#141414;font:inherit;font-weight:800;font-size:16px;cursor:pointer;text-align:left;color:#fff}
.eq-hello{margin:14px 2px 6px}
.eq-hello h1{font-size:28px;line-height:1.15;font-weight:900;margin:0;letter-spacing:-.3px}
.eq-hello p{margin:4px 0 0;color:#6b6b6b;font-size:16px}
.eq-urg{background:#fff5f5;border:2px solid #b91c1c;border-radius:18px;padding:12px 14px;margin:12px 0}
.eq-urg h2{margin:0 0 6px;font-size:17px;font-weight:900;color:#b91c1c}
.eq-urg button{display:flex;align-items:center;gap:10px;width:100%;padding:11px 12px;margin-top:6px;border-radius:12px;border:1px solid #f3c1c1;background:#fff;font:inherit;font-size:16px;font-weight:700;color:#141414;text-align:left;cursor:pointer}
.eq-urg button span{flex:1 1 auto}
.eq-urg button i{font-style:normal;color:#b91c1c;font-weight:900}
.eq-h{font-size:15px;font-weight:800;color:#6b6b6b;text-transform:uppercase;letter-spacing:.6px;margin:18px 2px 8px}
.eq-home{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:0 0 14px}
@media(min-width:760px){.eq-home{grid-template-columns:repeat(4,minmax(0,1fr))}}
.eq-tile{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:6px;padding:16px 14px 14px;border-radius:22px;border:1px solid #e9e3da;background:#fff;font:inherit;color:#141414;text-decoration:none;cursor:pointer;text-align:left;box-shadow:0 6px 18px rgba(120,80,40,.10);min-height:150px}
.eq-tile:active{transform:scale(.98)}
.eq-tile .ic{display:grid;place-items:center;width:62px;height:62px;border-radius:18px;font-size:34px;line-height:1;background:var(--bg,#fff1e8)}
.eq-tile b{font-size:19px;font-weight:900;line-height:1.15;margin-top:4px}
.eq-tile small{font-size:13.5px;color:#6b6b6b;line-height:1.3}
.eq-tile em{position:absolute;top:12px;right:12px;font-style:normal;background:#f05a28;color:#fff;border-radius:999px;font-size:14px;font-weight:800;padding:2px 10px}
.eq-tile.big{grid-column:1/-1;flex-direction:row;align-items:center;gap:14px;min-height:0;background:linear-gradient(135deg,#f05a28,#e0431a);color:#fff;border:0}
.eq-tile.big small{color:#fff;opacity:.92}
.eq-tile.big .ic{background:#fff}
.eq-tile div{display:flex;flex-direction:column;gap:4px}
.eq-minis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0 0 14px}
@media(min-width:760px){.eq-minis{grid-template-columns:repeat(4,minmax(0,1fr))}}
.eq-mini{display:flex;align-items:center;gap:8px;padding:11px 12px;border-radius:14px;border:1px solid #e9e3da;background:#fff;font:inherit;color:#141414;cursor:pointer;text-align:left;text-decoration:none}
.eq-mini span{font-size:20px;line-height:1}
.eq-mini b{flex:1 1 auto;font-size:14.5px;font-weight:700;line-height:1.2}
.eq-mini i{font-style:normal;color:#9a9a9a;font-size:18px}
.eq-tabs{display:flex;gap:6px;margin:10px 0 4px;flex-wrap:wrap}
.crm-ag{display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border-radius:12px;border:2px solid ${C.brand};background:${C.soft};color:#9a3412;font:inherit;font-size:15px;font-weight:900;cursor:pointer;white-space:nowrap}
.crm-ag:hover{background:${C.brand};color:#fff}
.crm-ct{display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border-radius:12px;border:2px solid #1d4ed8;background:#eef4ff;color:#1e3a8a;font:inherit;font-size:15px;font-weight:900;cursor:pointer;white-space:nowrap}
.crm-ct:hover{background:#1d4ed8;color:#fff}
.crm-vis{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:4px 12px 4px 8px;font-size:14px;font-weight:900;border:1px solid}
.crm-vis i{font-style:normal;font-size:18px;line-height:1}
.crm-sym{flex:0 0 auto;width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:27px;border:2px solid}
.crm-legend{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:center;font-size:13px;color:${C.mute};margin:0 0 12px;padding:2px 2px}
.crm-legend span{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.crm-legend b{color:${C.ink};font-weight:800}
.crm-quick{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.crm-quick button{border:2px solid var(--c);background:var(--b);color:var(--c);border-radius:14px;padding:12px 6px;font:inherit;font-size:15px;font-weight:900;cursor:pointer;min-height:52px}
.crm-quick button:hover{background:var(--c);color:#fff}
@media (max-width:760px){.crm-quick{grid-template-columns:1fr 1fr}.crm-legend{font-size:12px;gap:4px 10px;padding:7px 10px}}
@media (max-width:760px){
 .eq-tabs{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px;-webkit-overflow-scrolling:touch}
 .eq-tabs>*{flex:0 0 auto}
 .eq-actions>*{padding:8px 11px !important;font-size:14px !important}
 .eq-hide-sm{display:none !important}
 .eq-title{font-size:18px !important}
 .crm-views{display:grid;grid-template-columns:1fr 1fr;gap:6px}
 .crm-tab{white-space:normal;justify-content:space-between;text-align:left;font-size:14px;padding:8px 10px;line-height:1.2}
 .crm-selects{grid-template-columns:repeat(2,minmax(0,1fr))}
 .crm-filters{padding:10px}
 .crm-card{padding:14px 12px 12px}
 .cc-name{font-size:19px}
 .crm-fh-acts .crm-act{flex:1 1 0;padding:8px 6px;font-size:14px}
 .crm-selects select{font-size:14px !important;padding:8px !important}
 .crm-sortbar{margin-left:0;width:100%}
 .crm-sortbar button{flex:1 1 0;justify-content:center;padding:9px 8px;font-size:14px}
 .crm-sortk{display:none}
 .cc-acts{gap:4px}
 .cc-acts button{font-size:11.5px;padding:6px 1px;hyphens:manual;text-align:center;line-height:1.15}
}
`;

export default function Equipe() {
  const [me, setMe] = useState<{ member: { name: string; role: string; expires_at: string | null }; crm?: boolean; total: number; results: string[]; has_pay?: boolean; academy?: boolean; logistique?: boolean; suivi?: boolean; today: { calls: number; messages: number }; cr?: CrStatus | null; transfer?: { targets: Target[]; later: (Target & { from: string })[]; received: number }; tools?: { id: number; label: string; url: string; login: string | null; password: string | null }[] } | null>(null);
  const [state, setState] = useState<"load" | "login" | "in">("load");
  const [code, setCode] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  // Onglet affiché ("" = pas encore choisi : « Transmis par Mansour » s'il y en a, sinon « À rappeler aujourd'hui »).
  const [filter, setFilter] = useState(""); const [showOld, setShowOld] = useState(false); const [page, setPage] = useState(0); const [list, setList] = useState<Card[]>([]); const [more, setMore] = useState(false);
  // Tri (vide = ordre conseillé de la vue) et filtres en plus : statut, dernier appel, source. Total = nombre de clients de la liste.
  // Tri choisi par le membre : `sort` pour tous les onglets, `sortR` pour « ⏰ À rappeler » (qui garde « le plus en retard d'abord » tant qu'on n'y touche pas).
  const [sortR, setSortR] = useState(""); const [sort, setSort] = useState(""); const [fTemp, setFTemp] = useState(""); const [showF, setShowF] = useState(false); const [counts, setCounts] = useState<Record<string, number> | null>(null); const [moreOpen, setMoreOpen] = useState(false); const [fStatut, setFStatut] = useState(""); const [fPhase, setFPhase] = useState(""); const [fSource, setFSource] = useState(""); const [total, setTotal] = useState<number | null>(null);
  const [qc, setQc] = useState<{ id: number; text: string } | null>(null); const [qcBusy, setQcBusy] = useState(false);
  const [search, setSearch] = useState(""); const [listBusy, setListBusy] = useState(false); const listSeq = useRef(0);
  const [lead, setLead] = useState<Lead | null>(null); const [msgs, setMsgs] = useState<Msg[]>([]); const [tel, setTel] = useState<string | null>(null);
  const [opt, setOpt] = useState(""); const [note, setNote] = useState(""); const [next, setNext] = useState(""); const [busy, setBusy] = useState("");
  const [formErr, setFormErr] = useState(""); const [saved, setSaved] = useState<{ id: number; text: string } | null>(null);
  const [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null); const toastT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clock = useRef<string>(""); const panel = useRef<HTMLDivElement | null>(null); const noteRef = useRef<HTMLTextAreaElement | null>(null);
  const [thread, setThread] = useState<Thread | null>(null); const [alerts, setAlerts] = useState<Alert[]>([]); const [alertTotal, setAlertTotal] = useState(0); const [alertsAll, setAlertsAll] = useState(false);
  const [tab, setTab] = useState<"crm" | "agenda" | "dossier" | "factures" | "logistique" | "suivi" | "tableau" | "affaires">("crm");
  // 📅 Agenda : clé de rafraîchissement (après un compte rendu ou un rappel), fenêtre « Ajouter à l'agenda » (carte / fiche), bandeau des rappels à venir.
  const [agKey, setAgKey] = useState(0); const [ag, setAg] = useState<{ id: number; nom: string; ville: string; rappel: string | null } | null>(null); const resSel = useRef<HTMLSelectElement | null>(null);
  const [due, setDue] = useState<{ key: string; kind: string; id: number; lead_id: number | null; label: string; at: string }[]>([]); const [dueOff, setDueOff] = useState<string[]>([]);
  const [resas, setResas] = useState<Resa[]>([]); const [conf, setConf] = useState<{ id: number; answers: Record<string, boolean>; note: string } | null>(null);
  const [copied, setCopied] = useState<number | null>(null); const [cnote, setCnote] = useState("");
  const [crOk, setCrOk] = useState(false);
  const [hanaOpen, setHanaOpen] = useState(false);
  const [dash, setDash] = useState<Dash | null>(null); const [mt, setMt] = useState<MtState | null>(null);
  const [recu, setRecu] = useState<Recu | null>(null); const [tf, setTf] = useState<{ reason: TransferReason | ""; to: number | ""; note: string } | null>(null);
  const [unread, setUnread] = useState(0); const [focusResa, setFocusResa] = useState<number | null>(null);
  // Deux présentations (règle du fondateur, 22/12) : « accueil » (grandes cases, une chose à la fois) ou « tout sur une page ».
  const [mode, setMode] = useState<"simple" | "tout">("simple"); const [sec, setSec] = useState("");
  useEffect(() => { try { if (localStorage.getItem("nd_eq_mode") === "tout") setMode("tout"); } catch { /* privé */ } }, []);
  useEffect(() => { if (lead && mode === "simple") setSec(x => x === "agenda" ? x : "clients"); }, [lead, mode]);
  const [ct, setCt] = useState<{ id: number; nom: string } | null>(null);
  const res = RESULT_OPTIONS.find(o => o.key === opt)?.result || "";

  const say = useCallback((text: string, bad = false) => { setToast({ text, bad }); if (toastT.current) clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(null), bad ? 6000 : 3500); }, []);
  const fail = useCallback((e: unknown) => { const x = e as Error & { logout?: boolean }; if (x.logout) { setState("login"); setMe(null); setLead(null); } setErr(x.message); say(`⚠️ ${x.message}`, true); }, [say]);
  const loadMe = useCallback(async () => { try { const j = await api({ action: "me" }); setMe(j); if (j.logistique && !j.crm) setTab(t => t === "crm" ? "logistique" : t); setState("in"); } catch (e) { setState("login"); if ((e as { logout?: boolean }).logout) setErr(""); } }, []);
  const q = search.trim().length >= 2 ? search.trim() : "";
  const effSort = filter === "rappel" ? sortR : sort;
  const loadList = useCallback(async () => {
    if (!filter && !q) return;
    setListBusy(true); const seq = ++listSeq.current;
    try {
      const s0 = filter === "rappel" ? sortR : sort;
      const j = await api({ action: "list", filter, page, ...(s0 ? { sort: s0 } : {}), ...(fTemp ? { temp: fTemp } : {}), ...(fStatut ? { statut: fStatut } : {}), ...(fPhase ? { phase: fPhase } : {}), ...(fSource ? { source: fSource } : {}), ...(q ? { q } : {}) });
      if (seq !== listSeq.current) return; // réponse d'un ancien onglet arrivée en retard : ignorée
      setList(j.leads); setMore(j.more); setTotal(typeof j.total === "number" ? j.total : null);
    } catch (e) { if (seq === listSeq.current) fail(e); } finally { if (seq === listSeq.current) setListBusy(false); }
  }, [filter, page, sort, sortR, fTemp, fStatut, fPhase, fSource, q, fail]);

  const loadAlerts = useCallback(async () => { try { const j = await api({ action: "alerts" }); setAlerts(j.alerts || []); setAlertTotal(j.total || 0); } catch (e) { fail(e); } }, [fail]);
  /** Nombre de clients de chaque onglet ; au premier chargement, choisit l'onglet par défaut. */
  const loadCounts = useCallback(async () => {
    try { const j = await api({ action: "counts" }); setCounts(j.counts); setFilter(f => f || "file"); }
    catch (e) { setFilter(f => f || "file"); if ((e as { logout?: boolean }).logout) fail(e); }
  }, [fail]);
  const loadDash = useCallback(async () => { try { const j = await api({ action: "dashboard" }); setDash(j); } catch (e) { if ((e as { logout?: boolean }).logout) fail(e); } }, [fail]);
  const seenAll = async () => { setBusy("seen"); try { await api({ action: "seen_all" }); setAlerts([]); setAlertTotal(0); } catch (e) { fail(e); } finally { setBusy(""); } };

  useEffect(() => { loadMe(); try { const o = localStorage.getItem("equipe_sort"); if (o && SORTS.some(([k]) => k === o)) setSort(o); const r = localStorage.getItem("equipe_sort_rappel"); if (r && SORTS.some(([k]) => k === r)) setSortR(r); } catch {} }, [loadMe]);
  // Alertes : nouveaux messages client / échanges Hana depuis la dernière consultation (toutes les 2 minutes).
  useEffect(() => { if (state !== "in" || !me?.crm) return; loadAlerts(); const it = setInterval(loadAlerts, 120000); return () => clearInterval(it); }, [state, me?.crm, loadAlerts]);
  // Liste : à chaque changement de filtre / page / ordre ; la recherche attend 300 ms après la dernière touche.
  useEffect(() => { if (state !== "in") return; const t = setTimeout(loadList, q ? 300 : 0); return () => clearTimeout(t); }, [state, loadList, q]);
  // Tableau de bord (file, températures, progression) : au chargement puis toutes les 3 minutes.
  useEffect(() => { if (state !== "in") return; loadDash(); const it = setInterval(loadDash, 180000); return () => clearInterval(it); }, [state, loadDash]);
  // Bandeau « ⏰ Bientôt » : rendez-vous et rappels clients des 15 prochaines minutes (vérifié chaque minute, comme le signal d'activité).
  const loadDue = useCallback(() => { api({ action: "agenda_due" }).then(j => setDue(j.due || [])).catch(() => null); }, []);
  useEffect(() => { if (state !== "in") return; loadDue(); const it = setInterval(loadDue, 60000); return () => clearInterval(it); }, [state, loadDue]);
  useEffect(() => { if (state !== "in") return; loadCounts(); const it = setInterval(loadCounts, 180000); return () => clearInterval(it); }, [state, loadCounts]);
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
      setLead(j.lead); setMsgs(j.messages); setThread(j.thread || null); setAlerts(a => a.filter(x => x.id !== id)); setTel(j.tel); setResas(j.reservations || []); setRecu(j.recu || null);
      setTf(null); setConf(null); setOpt(""); setNote(""); setNext(""); setCnote(""); setMt(null); setFormErr(""); setSaved(null);
      requestAnimationFrame(() => panel.current?.scrollTo({ top: 0 }));
      api({ action: "message_type_state", id }).then(setMt).catch(() => null);
      return j as { tel?: string | null };
    } catch (e) { fail(e); return null; } finally { setBusy(""); }
  };
  const close = () => { setLead(null); setErr(""); setMsg(""); if (me?.crm) loadAlerts(); };
  const pick = (k: string) => { const o = RESULT_OPTIONS.find(x => x.key === k); setOpt(k); setFormErr(""); setSaved(null); if (o && (!note.trim() || RESULT_OPTIONS.some(x => x.note === note))) setNote(o.note); requestAnimationFrame(() => { const t = noteRef.current; if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }); };
  const minNote = res === "Réservation" ? 15 : NO_ANSWER.includes(res) ? 3 : 10;

  /** Enregistre le compte rendu ; erreurs affichées juste sous le bouton. Renvoie true si c'est enregistré. */
  const saveCall = async (over?: { result: string; note: string; label: string }): Promise<boolean> => {
    if (!lead) return false;
    const r0 = over?.result || res; const n0 = over ? over.note : note;
    const m0 = r0 === "Réservation" ? 15 : NO_ANSWER.includes(r0) ? 3 : 10;
    if (!r0) { setFormErr("1️⃣ Choisissez d'abord le résultat de l'appel dans le menu déroulant."); return false; }
    if (n0.trim().length < m0) { setFormErr(r0 === "Réservation" ? "2️⃣ Réservation / confirmation : écrivez ce qui s'est dit (modèle, couleur, date, paiement…). C'est ce qui vous attribue la vente." : `2️⃣ Écrivez un commentaire, même court (${m0} caractères au moins).`); noteRef.current?.focus(); return false; }
    setBusy("res"); setFormErr(""); setSaved(null);
    try {
      const j = await api({ action: "call_result", id: lead.id, result: r0, note: n0, next: next ? new Date(next).toISOString() : "" });
      if (over) { setOpt(""); setNote(""); }
      const at = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      const line = j.line || "";
      setLead(l => l && l.id === lead.id ? { ...l, historique: `${l.historique ? l.historique + "\n" : ""}${line}`, phase: j.phase || r0, statut: j.statut || l.statut, rappel: j.rappel ?? l.rappel } : l);
      setList(ls => ls.map(x => x.id === lead.id ? { ...x, phase: j.phase || r0, statut: j.statut || x.statut, last_note: line || x.last_note, rappel: j.rappel ?? x.rappel } : x));
      setMt(m => m ? { ...m, called: true, last_result: r0 } : m);
      setSaved({ id: lead.id, text: `✅ Enregistré à ${at} : ${over?.label || RESULT_OPTIONS.find(o => o.key === opt)?.label || r0}` });
      say("✅ Compte rendu enregistré");
      loadMe(); loadDash(); loadCounts(); setAgKey(k => k + 1);
      // La liste se remplit toute seule : la fiche traitée sort, la suivante prend sa place.
      if (filter === "file") loadList();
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
      setSearch(""); setFilter("file"); setPage(0); setList(j.leads); setMore(j.more); setTotal(typeof j.total === "number" ? j.total : null);
      const n = (j.leads as Card[]).find(x => x.id !== lead?.id); if (!n) { say("🎉 Plus personne dans la file pour l'instant."); loadDash(); return; }
      setBusy("");
      const f = await open(n.id);
      if (f?.tel) await copyNum(n.id, String(f.tel));
    } catch (e) { fail(e); } finally { setBusy(b => b === "next" ? "" : b); }
  };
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
  const aApi = useCallback(async (body: object) => {
    const r = await fetch("/api/equipe/affaires", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau : vérifiez votre connexion et réessayez." }));
    if (!j.ok) { if (j.logout) fail(Object.assign(new Error(j.error), { logout: true })); throw new Error(j.error || "Erreur"); }
    return j;
  }, [fail]);
  const done = useCallback((m: string) => { setErr(""); setMsg(m); }, []);

  /** « 📞 Appeler » : numéro copié dans le presse-papiers (tracé « copy_number »), à coller dans le téléphone pro (QuickTalk). */
  const copyNum = async (id: number, t: string) => { try { await navigator.clipboard.writeText(t.replace(/\s/g, "")); setCopied(id); setTimeout(() => setCopied(c => c === id ? null : c), 2500); say(`📋 Numéro copié : collez-le dans ${phoneTool}`); api({ action: "copy_number", id }).catch(() => null); } catch { say("Copie impossible : sélectionnez le numéro à la souris puis Ctrl+C.", true); } };
  /** « 💬 Ajouter un commentaire » depuis la carte : même enregistrement que « Ajouter une info sans appel » (action note), sans ouvrir la fiche. */
  const quickNote = async () => {
    if (!qc) return; const text = qc.text.trim();
    if (text.length < 3) { say("Écrivez quelques mots (3 caractères au moins).", true); return; }
    setQcBusy(true);
    try {
      const j = await api({ action: "note", id: qc.id, note: text });
      setList(ls => ls.map(x => x.id === qc.id ? { ...x, last_note: j.line || x.last_note } : x));
      setLead(l => l && l.id === qc.id ? { ...l, historique: `${l.historique ? l.historique + "\n" : ""}${j.line}` } : l);
      setQc(null); say("✅ Commentaire ajouté à l'historique du client.");
    } catch (e) { fail(e); } finally { setQcBusy(false); }
  };
  /**
   * « 📅 Ajouter à l'agenda » (carte ou fiche) : Rappel = prochain rappel de la fiche (visible aussi dans « À rappeler aujourd'hui ») ;
   * Rendez-vous = entrée d'agenda rattachée au client. Les deux ajoutent une ligne à l'historique.
   */
  const addToAgenda = async (id: number, nom: string, kind: "rappel" | "rdv", iso: string | null, n: string, sms = false): Promise<boolean> => {
    try {
      const j = kind === "rappel" ? await api({ action: "rappel", id, at: iso || "", note: n }) : await api({ action: "agenda_save", lead_id: id, title: `Rendez-vous avec ${nom}`, starts_at: iso, ends_at: iso ? new Date(new Date(iso).getTime() + 30 * 60e3).toISOString() : null, note: n, reminder: true, ...(sms ? { confirm_sms: true } : {}) });
      if (j.sms?.ok && j.sms.line) j.line = `${j.line ? j.line + "\n" : ""}${j.sms.line}`;
      setList(ls => ls.map(x => x.id === id ? { ...x, ...(kind === "rappel" ? { rappel: j.rappel } : {}), last_note: j.line || x.last_note } : x));
      setLead(l => l && l.id === id ? { ...l, ...(kind === "rappel" ? { rappel: j.rappel } : {}), historique: j.line ? `${l.historique ? l.historique + "\n" : ""}${j.line}` : l.historique } : l);
      setAgKey(k => k + 1); loadCounts(); loadDue();
      const when = iso ? new Date(iso).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "";
      if (j.sms && !j.sms.ok) say(`✅ Rendez-vous ajouté, mais SMS non envoyé : ${j.sms.error}`, true);
      else say(!iso ? "Rappel retiré." : kind === "rappel" ? `✅ Rappel ajouté à votre agenda : ${when}.` : `✅ Rendez-vous ajouté à votre agenda : ${when}${j.sms?.ok ? " · 📱 SMS de confirmation envoyé" : ""}.`);
      return true;
    } catch (e) { fail(e); return false; }
  };
  /** « ✅ Fait » sur un rappel de l'agenda : ouvre la fiche directement sur le formulaire « Résultat de l'appel ». */
  const fait = async (id: number) => {
    const r = await open(id); if (!r) return;
    setTimeout(() => { document.getElementById("resultat-appel")?.scrollIntoView({ behavior: "smooth", block: "start" }); resSel.current?.focus({ preventScroll: true }); }, 120);
  };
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
  const setSel = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => { set(e.target.value); setPage(0); };
  // « Plus récents » est l'ordre par défaut (sauf « À rappeler ») : il ne compte pas comme un filtre en plus.
  const sortExtra = filter === "rappel" ? !!sortR : !!sort && sort !== "recents";
  const extraOn = !!(fStatut || fPhase || fSource || fTemp || sortExtra);
  const nExtra = [fStatut, fPhase, fSource, fTemp].filter(Boolean).length;
  const resetSel = () => { setFStatut(""); setFPhase(""); setFSource(""); setFTemp(""); setSort(""); setSortR(""); setPage(0); try { localStorage.removeItem("equipe_sort"); localStorage.removeItem("equipe_sort_rappel"); } catch {} };
  /** Tri choisi (bouton ou menu) : retenu sur cet appareil ; dans « À rappeler », retenu à part. */
  const pickSort = (v: string) => { const r = filter === "rappel"; (r ? setSortR : setSort)(v); setPage(0); try { const k = r ? "equipe_sort_rappel" : "equipe_sort"; if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch {} };
  const recentOn = effSort === "recents" || (!effSort && filter !== "rappel"); const oldOn = effSort === "anciens";
  /** Fiche ouverte sur « 💬 Conversation WhatsApp » (bouton de la carte) : défilement jusqu'au fil et curseur dans la zone de texte. */
  const [waFocus, setWaFocus] = useState(0);
  const openChat = async (id: number) => { const r = await open(id); if (!r) return; setTimeout(() => { document.getElementById("wa-chat")?.scrollIntoView({ behavior: "smooth", block: "start" }); setWaFocus(Date.now()); }, 150); };

  const phoneTool = (me?.tools || []).find(t => /t[ée]l[ée]phone|quicktalk/i.test(t.label))?.label.replace(/^Téléphone\s+/i, "") || "votre téléphone pro";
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
  const crmView = (tab === "crm" || tab === "agenda") && !(me?.cr?.required && !crOk);
  const simple = mode === "simple"; const home = simple && !sec;
  const pickMode = (m: "simple" | "tout") => { setMode(m); setSec(""); try { localStorage.setItem("nd_eq_mode", m); } catch { /* privé */ } window.scrollTo({ top: 0 }); };
  const goSec = (x: string, t?: typeof tab) => { if (t) setTab(t); setSec(x); setLead(null); setErr(""); setMsg(""); if (x === "journee") setMoreOpen(true); window.scrollTo({ top: 0 }); };
  type Tile = { ic: string; t: string; d: string; bg?: string; big?: boolean; sm?: boolean; href?: string; on?: () => void; n?: number };
  const tiles = ([
    me?.academy ? { ic: "🎓", t: "Formation", d: "NeoDrive Academy : apprendre et s’entraîner", href: "/academy", big: true } : null,
    me?.crm ? { ic: "📞", t: "Clientèle", d: alertTotal ? `${alertTotal} conversation${alertTotal > 1 ? "s" : ""} à voir` : "Vos clients à appeler", bg: "#e8f5ec", on: () => goSec("clients", "crm"), n: alertTotal } : null,
    { ic: "⏰", t: "Agenda", d: "Rappels et rendez-vous", bg: "#fff4d6", on: () => goSec("agenda", "agenda") },
    { ic: "📬", t: "Messagerie", d: "Vos messages avec Mansour", bg: "#ffe9e0", on: () => goSec("messages"), n: unread },
    { ic: "📌", t: "Mes tâches et suivis", d: "La tâche à faire maintenant, avec son échéance", bg: "#f3ecff", on: () => goSec("affaires", "affaires") },
    me?.logistique ? { ic: "🚚", t: "Logistique", d: "Livraisons, transporteurs, prix", bg: "#e8f0ff", on: () => goSec("logistique", "logistique") } : null,
    me?.crm && me?.tools?.length ? { ic: "📱", t: "Téléphone et outils", d: "Accès au téléphone pro, catalogues", bg: "#e9f7ff", on: () => goSec("journee", "crm") } : null,
    me?.suivi ? { ic: "📦", t: "Réservations", d: "", sm: true, on: () => goSec("tableau", "tableau") } : null,
    me?.suivi ? { ic: "📋", t: "Suivi des commandes", d: "", sm: true, on: () => goSec("suivi", "suivi") } : null,
    { ic: "📊", t: "Ma journée", d: "", sm: true, on: () => goSec("journee", "crm") },
    { ic: "🪪", t: "Mon dossier", d: "", sm: true, on: () => goSec("dossier", "dossier") },
    me?.has_pay ? { ic: "🧾", t: "Mes factures", d: "", sm: true, on: () => goSec("factures", "factures") } : null,
  ] as (Tile | null)[]).filter(Boolean) as Tile[];
  /** Une alerte « à traiter » ouvre directement la bonne liste. */
  const openAlert = (i: OpsItem) => {
    const kind = i.key.split(":")[0];
    const crmList = ({ rappels: "rappel", chauds: "chauds", nouveaux: "jamais" } as Record<string, string>)[kind];
    if (crmList || kind === "credit") { setTab("crm"); setSec("clients"); setLead(null); setF(crmList || "rappel"); setTimeout(() => document.getElementById("liste-clients")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80); }
    else if (kind === "taches") goSec("agenda", "agenda");
    else if (kind === "affaire") goSec("affaires", "affaires");
    else if (kind === "formation") window.location.href = "/academy";
    else if (me?.suivi) { setFocusResa(i.reservation_id); goSec("suivi", "suivi"); }
    else if (me?.logistique) goSec("logistique", "logistique");
  };
  const tileEl = (x: Tile) => { const st = { "--bg": x.bg || "#fff1e8" } as React.CSSProperties; const cls = x.sm ? "eq-mini" : `eq-tile${x.big ? " big" : ""}`; const inner = x.sm ? <><span>{x.ic}</span><b>{x.t}</b><i>›</i></> : <><span className="ic">{x.ic}</span>{x.n ? <em>{x.n}</em> : null}<div><b>{x.t}</b><small>{x.d}</small></div></>; return x.href ? <a key={x.t} href={x.href} className={cls} style={st}>{inner}</a> : <button key={x.t} onClick={x.on} className={cls} style={st}>{inner}</button>; };
  const dueNow = due.filter(d => !dueOff.includes(d.key));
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
        <div className="eq-actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><a href="#messagerie" onClick={() => { if (simple) setSec("messages"); }} style={{ ...ghost, textDecoration: "none", ...(unread ? { background: C.brand, color: "#fff", borderColor: C.brand } : {}) }}>📬 {unread ? `${unread} non lu${unread > 1 ? "s" : ""}` : "Messagerie"}</a>{tab === "crm" ? <a href="#ma-journee" onClick={() => { setMoreOpen(true); if (simple) setSec("journee"); }} className="eq-hide-sm" style={{ ...ghost, textDecoration: "none" }}>📅 Ma journée ↓</a> : null}<button onClick={logout} style={ghost}>Se déconnecter</button></div>
      </header>
      {!lead && err ? <p style={{ color: C.bad, fontWeight: 600 }}>{err}</p> : null}
      {!lead && msg ? <p style={{ color: C.ok, fontWeight: 600 }}>{msg}</p> : null}

      <div className="eq-mode"><button onClick={() => pickMode("simple")} className={simple ? "on" : ""}>🏠 Accueil</button><button onClick={() => pickMode("tout")} className={simple ? "" : "on"}>📋 Mode développé</button></div>
      {simple && sec ? <button onClick={() => { setSec(""); setLead(null); window.scrollTo({ top: 0 }); }} className="eq-back">← Retour à l’accueil</button> : null}
      {home ? <div className="eq-hello"><h1>Bienvenue{name ? `, ${name.split(" ")[0]}` : ""} 👋</h1><p>{new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} · choisissez ce que vous voulez faire.</p></div> : null}
      {!simple || home ? <Financements /> : null}
      {!simple || home ? <ATraiter api={jApi} onOpen={openAlert} refresh={agKey} /> : null}
      {!simple || home ? <EtapesDuJour api={jApi} startOpen={!simple} /> : null}
      {home && (unread || dueNow.length) ? <div className="eq-urg"><h2>🚨 À faire maintenant</h2>
        {dueNow.slice(0, 3).map(d => <button key={d.key} onClick={() => { if (d.lead_id) { setTab("crm"); setSec("clients"); open(d.lead_id); } else goSec("agenda", "agenda"); }}><span>⏰ {d.label}</span><i>Ouvrir →</i></button>)}
        {unread ? <button onClick={() => goSec("messages")}><span>📬 {unread} message{unread > 1 ? "s" : ""} non lu{unread > 1 ? "s" : ""}</span><i>Lire →</i></button> : null}
      </div> : null}
      <div style={{ display: simple && sec !== "messages" ? "none" : undefined }}>
        <Inbox api={jApi} onUnread={setUnread} onOpenLead={me?.crm ? id => { setTab("crm"); open(id); } : undefined} />
      </div>
      {!home && due.filter(d => !dueOff.includes(d.key)).length ? <div role="alert" style={{ background: "linear-gradient(135deg,#fff3ea,#ffe6d6)", border: `2px solid ${C.brand}`, borderRadius: 16, padding: "10px 12px", margin: "10px 0", boxShadow: "0 8px 22px rgba(232,89,42,.18)" }}>
        {due.filter(d => !dueOff.includes(d.key)).map(d => <div key={d.key} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", padding: "3px 0" }}>
          <b style={{ color: C.brand, fontSize: 16 }}>⏰ {new Date(d.at).getTime() <= Date.now() ? "Maintenant" : `À ${new Date(d.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`}</b><span style={{ fontWeight: 700, fontSize: 16, flex: "1 1 160px" }}>{d.label}</span>
          {d.lead_id ? <button onClick={() => { const lid = d.lead_id!; if (tab !== "agenda") setTab("crm"); open(lid); }} style={{ ...btn(C.brand), padding: "6px 12px", fontSize: 14 }}>Ouvrir la fiche</button> : <button onClick={() => { setTab("agenda"); setLead(null); }} style={{ ...btn(C.brand), padding: "6px 12px", fontSize: 14 }}>Voir l&apos;agenda</button>}
          <button onClick={() => setDueOff(o => [...o, d.key])} aria-label="Masquer ce rappel" style={{ ...ghost, padding: "5px 10px", fontSize: 13 }}>✕</button>
        </div>)}
      </div> : null}

      {me?.cr?.required && !crOk ? <CompteRendu api={jApi} kind="matin" status={me.cr} onFinished={() => { setCrOk(true); setErr(""); loadMe(); }} /> : <>
        {home ? <><div className="eq-h">Votre espace</div><div className="eq-home">{tiles.filter(x => !x.sm).map(tileEl)}</div><div className="eq-h">Plus</div><div className="eq-minis">{tiles.filter(x => x.sm).map(tileEl)}</div></> : null}
        <div style={{ display: home || (simple && sec === "messages") ? "none" : undefined }}>
        <div className="eq-tabs" style={simple ? { display: "none" } : undefined}>{([["crm", `📋 Mes clients${alertTotal ? ` · 🔔 ${alertTotal}` : ""}`], ["agenda", "📅 Agenda"], ["affaires", "📌 Mes tâches"], ["dossier", "🪪 Mon dossier"], ...(me?.has_pay ? [["factures", "🧾 Mes factures"]] : []), ...(me?.suivi ? [["tableau", "🚚 Tableau des réservations"], ["suivi", "📋 Suivi étape par étape"]] : []), ...(me?.logistique ? [["logistique", "🚚 Logistique"]] : [])] as [typeof tab, string][]).map(([t, l]) => <button key={t} onClick={() => { setTab(t); setErr(""); setMsg(""); setLead(null); }} style={{ ...btn(tab === t ? C.brand : "#fff"), color: tab === t ? "#fff" : C.ink, border: `1px solid ${tab === t ? C.brand : C.line}`, whiteSpace: "nowrap" }}>{l}</button>)}{me?.academy ? <a href="/academy" style={{ ...ghost, whiteSpace: "nowrap", textDecoration: "none" }}>🎓 Academy</a> : null}</div>
        {tab === "affaires" ? <Affaires api={aApi} /> : tab === "tableau" && me?.suivi ? <Tableau onLogout={fail} /> : tab === "suivi" && me?.suivi ? <Suivi onLogout={fail} focus={focusResa} /> : tab === "logistique" && me?.logistique ? <Logistique onLogout={fail} /> : tab === "agenda" ? <Agenda api={jApi} crm={!!me?.crm} onOpenLead={open} onFait={fait} onCopy={copyNum} copied={copied} say={say} refreshKey={agKey} onChanged={() => { loadDue(); if (me?.crm) { loadCounts(); loadList(); } }} /> : tab === "dossier" ? <Dossier api={dApi} /> : tab === "factures" ? <Factures api={dApi} goDossier={() => setTab("dossier")} /> : <>
        <div style={{ display: simple && sec === "journee" ? "none" : undefined }}>
        {me?.crm ? <Remarques api={jApi} /> : null}

        {/* Barre d'outils : recherche, vue (boutons), puis statut / dernier appel / source / tri (menus). Tout est filtré et trié par le serveur. */}
        <div id="liste-clients" className="crm-filters">
          {/* 🔎 Recherche : nom ou n'importe quelle partie du numéro */}
          <div style={{ position: "relative", margin: "0 0 12px" }}>
            <span aria-hidden style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", fontSize: 20 }}>🔎</span>
            <input value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} placeholder="Chercher un client : nom ou numéro (ex. « 0650 »)" inputMode="search" style={{ ...input, fontSize: 18, padding: "14px 44px 14px 46px", borderRadius: 16, border: `2px solid ${search ? C.brand : C.resaLine}`, background: "#fff", boxShadow: "0 6px 18px rgba(232,89,42,.10)" }} />
            {search ? <button onClick={() => setSearch("")} aria-label="Effacer la recherche" style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", border: 0, background: C.soft, borderRadius: 999, width: 30, height: 30, cursor: "pointer", fontSize: 15 }}>✕</button> : null}
          </div>
          <div className="crm-views" role="tablist" style={{ opacity: q ? 0.45 : 1 }}>{TABS.filter(([f]) => showOld || !OLD_TABS.has(f) || filter === f).map(([f, l]) => { const on = filter === f && !q; const n = OLD_TABS.has(f) ? undefined : counts?.[f]; return <button key={f} role="tab" aria-selected={on} onClick={() => setF(f)} className={`crm-tab${on ? " on" : ""}`}>{l}{n !== undefined ? <span className="crm-n">{n}</span> : null}</button>; })}<button onClick={() => setShowOld(!showOld)} className="crm-tab" aria-expanded={showOld}>📁 Anciens clients {showOld ? "▴" : "▾"}</button></div>
          {!q && filter && !TABS.some(([f]) => f === filter) ? <div style={{ marginTop: 8, fontSize: 14 }}>Vue du tableau de bord : <b>{VIEW_NAME[filter] || filter}</b> <button onClick={() => setF(counts?.transmis ? "transmis" : "rappel")} style={{ ...ghost, padding: "3px 9px", fontSize: 13 }}>✕ Revenir aux onglets</button></div> : null}
          {filter === "file" ? <div style={{ color: C.mute, fontSize: 14, marginTop: 10 }}>🎯 La file « À appeler » a son propre ordre (du plus urgent au moins urgent).</div>
          : <><div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 10, opacity: q ? 0.45 : 1 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, fontWeight: 700, color: C.mute, flex: "1 1 240px", maxWidth: 380 }}>Trier :<select value={effSort} onChange={e => pickSort(e.target.value)} style={{ ...selStyle(sortExtra), marginTop: 0, flex: 1, minWidth: 0 }}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <button onClick={() => setShowF(!showF)} style={{ ...ghost, padding: "8px 12px", fontSize: 14, ...(nExtra ? { background: C.soft, borderColor: C.brand } : {}) }}>⚙️ Filtres{nExtra ? ` · ${nExtra}` : ""} {showF ? "▴" : "▾"}</button>
            {extraOn ? <button onClick={resetSel} style={{ border: 0, background: "none", color: C.brand, fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: 14, padding: 0 }}>✕ Tout effacer</button> : null}
          </div>
          {showF ? <div className="crm-selects" style={{ opacity: q ? 0.45 : 1 }}>
            <label>Statut<select value={fStatut} onChange={setSel(setFStatut)} style={selStyle(!!fStatut)}><option value="">Tous les statuts</option>{STATUTS.map(x => <option key={x} value={x}>{x}</option>)}</select></label>
            <label>Température<select value={fTemp} onChange={setSel(setFTemp)} style={selStyle(!!fTemp)}><option value="">Toutes</option><option value="chaud">🔥 Chaud</option><option value="tiede">🌤 Tiède</option><option value="froid">❄️ Froid</option></select></label>
            <label>Dernier appel<select value={fPhase} onChange={setSel(setFPhase)} style={selStyle(!!fPhase)}><option value="">Tous les résultats</option>{PHASES.map(x => <option key={x} value={x}>{x}</option>)}</select></label>
            <label>Source<select value={fSource} onChange={setSel(setFSource)} style={selStyle(!!fSource)}><option value="">Toutes les sources</option>{SOURCES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          </div> : null}</>}
        </div>



        {me?.crm && alerts.length ? <div {...noCopy} style={{ ...box, borderColor: C.resaLine, background: C.resa, padding: "10px 12px", ...noCopy.style }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}><b>💬 Du nouveau dans {alertTotal} conversation{alertTotal > 1 ? "s" : ""} avec l'agent commercial IA</b><span style={{ display: "flex", gap: 6 }}><button onClick={() => setAlertsAll(!alertsAll)} style={{ ...ghost, padding: "5px 10px", fontSize: 13 }}>{alertsAll ? "Réduire" : "Voir"}</button><button onClick={seenAll} disabled={busy === "seen"} style={{ ...ghost, padding: "5px 10px", fontSize: 13 }}>Tout marquer comme vu</button></span></div>
          {(alertsAll ? alerts : []).map(a => <button key={a.id} onClick={() => open(a.id)} disabled={busy === "lead"} style={{ display: "block", width: "100%", textAlign: "left", background: "#fff", border: `1px solid ${C.line}`, borderRadius: 10, padding: "7px 10px", margin: "6px 0 0", cursor: "pointer", font: "inherit", color: C.ink }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><b>{a.nom}{a.ville ? <span style={{ fontWeight: 400, color: C.mute }}> · {a.ville}</span> : null}</b><span style={{ fontSize: 12 }}>{a.client ? <span style={{ background: C.brand, color: "#fff", borderRadius: 999, padding: "1px 8px", marginRight: 4 }}>{a.client} message{a.client > 1 ? "s" : ""} client</span> : null}{a.hana ? <span style={{ background: "#dbe7ff", color: "#1d4ed8", borderRadius: 999, padding: "1px 8px" }}>{a.hana} agent IA</span> : null}</span></div>
            <div className="crm-ell" style={{ color: C.mute, fontSize: 13 }}>{a.last_from === "client" ? "Client" : "Agent IA"} · {dt(a.last_at)} : {a.preview}</div>
          </button>)}
        </div> : null}

        {/* Cartes clients : un clic ouvre la fiche à côté (la liste ne bouge pas) ; clic sur le numéro = copié ; commentaire rapide sans ouvrir la fiche. */}
        <div id="resultats" {...noCopy} style={{ ...noCopy.style, scrollMarginTop: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", margin: "4px 0 10px" }}>
            {q ? <span style={{ fontSize: 15 }}>🔎 {listBusy ? "Recherche…" : <><b>{list.length} résultat{list.length > 1 ? "s" : ""}</b> pour « {q} »</>} · <button onClick={() => setSearch("")} style={{ border: 0, background: "none", color: C.brand, fontWeight: 700, cursor: "pointer", font: "inherit", padding: 0 }}>Effacer</button></span>
            : filter === "file" ? <span style={{ fontSize: 17, fontWeight: 900 }}>📞 Appels notés aujourd&apos;hui : {dash?.game.today.calls ?? 0} <span style={{ fontWeight: 400, color: C.mute, fontSize: 14 }}>/ objectif indicatif {dash?.game.repere.min ?? 40} · les nouveaux d&apos;abord, la liste se remplit toute seule</span></span>
            : <span style={{ fontSize: 15 }}>{total !== null ? <b style={{ fontSize: 17 }}>{total} client{total > 1 ? "s" : ""}</b> : null}<span style={{ color: C.mute }}>{total !== null ? " dans cette liste" : ""}{total !== null && total > PER ? ` · page ${page + 1} sur ${Math.ceil(total / PER)}` : ""}{listBusy ? " · chargement…" : ""}</span></span>}
            {!q && filter !== "file" ? <div className="crm-sortbar" role="group" aria-label="Ordre d'arrivée">
              <span className="crm-sortk">Arrivée :</span>
              <button onClick={() => pickSort("recents")} aria-pressed={recentOn} className={recentOn ? "on" : ""}>🆕 Plus récents</button>
              <button onClick={() => pickSort("anciens")} aria-pressed={oldOn} className={oldOn ? "on" : ""}>📜 Plus anciens</button>
              {filter === "rappel" ? <button onClick={() => pickSort("")} aria-pressed={!sortR} className={!sortR ? "on" : ""}>⏰ En retard d&apos;abord</button> : null}
            </div> : null}
          </div>
          {!q && VIEW_HINT[filter] && !extraOn ? <div style={{ color: C.mute, fontSize: 13, margin: "-4px 0 10px" }}>{VIEW_HINT[filter]}</div> : null}
          <div className="crm-legend" aria-label="Légende des couleurs">{LEGEND.map(k => <span key={k} title={VISUALS[k].hint}>{VISUALS[k].emoji} <b style={{ color: VISUALS[k].color }}>{VISUALS[k].label}</b></span>)}</div>
          {list.length ? <div className="crm-grid">{list.map(l => {
            const num = /^[\d ]{10,}$/.test(l.tel); const vis = leadVisual(l);
            const rp = l.rappel ? new Date(l.rappel) : null; const late = !!rp && rp.getTime() < Date.now(); const rToday = !!rp && rp.toDateString() === new Date().toDateString();
            const ln = (l.last_note || "").match(/^\[([^\]]*)\]\s*([\s\S]*)$/); const open1 = qc?.id === l.id;
            // Un seul signal par carte (le plus important), pour ne pas multiplier les bandeaux.
            const sig = l.urgent_at ? `🚨 URGENT – Mansour vient de l'avoir au téléphone : rappelez-le tout de suite${l.urgent_note ? ` · ${l.urgent_note}` : ""}` : l.mail_at ? `📩 A répondu par mail le ${dt(l.mail_at)} – à rappeler vite` : l.hana_at && l.wa_reply ? `💬 Vous a répondu sur WhatsApp le ${dt(l.hana_at)} – répondez-lui vite` : l.hana_at ? `🤖 A écrit à l'agent IA le ${dt(l.hana_at)} – à rappeler vite` : l.recu ? `📥 Reçue de ${l.recu.from} : ${l.recu.reason}` : l.notes ? `📞 Mansour : ${l.notes}` : l.file ? `${l.file.emoji} ${l.file.label}` : "";
            const stop = (f: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); f(); };
            return <div key={l.id} role="button" tabIndex={0} className={`crm-card${lead?.id === l.id ? " on" : ""}${l.urgent_at ? " urg" : ""}`} style={{ "--acc": vis.color } as React.CSSProperties} onClick={() => open(l.id)} onKeyDown={e => { if (e.key === "Enter" && e.target === e.currentTarget) open(l.id); }}>
              <div className="cc-head">
                <span className="crm-sym" title={`${vis.label} : ${vis.hint}`} style={{ background: vis.bg, borderColor: vis.line }}>{vis.emoji}</span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="cc-name crm-ell">{l.nom}</div>
                  <div className="cc-sub crm-ell"><span className="st" style={{ color: vis.color }}>{vis.label}</span>{l.ville ? ` · 📍 ${l.ville}` : ""}{l.modele ? ` · 🚗 ${l.modele}` : ""}</div>
                </div>
              </div>
              {sig ? <div className={`cc-sig crm-clamp${l.urgent_at ? " cc-urg" : ""}`} style={l.urgent_at ? undefined : l.mail_at ? { background: "#e0ebff", border: "1px solid #93b4f5" } : undefined}>{sig}</div> : null}
              <div className="cc-info">
                {l.msg ? <div className="cc-msg" title="Message écrit par le client"><div className="crm-clamp"><b>💬 Son message :</b> {l.msg}</div></div> : null}
                <div><div className="cc-k">Dernier commentaire{ln ? ` · ${ln[1]}` : ""}</div><div className="cc-note crm-clamp">{ln ? ln[2].replace(/^[^–\n]{2,40} – /, "") : l.last_note || <span style={{ color: C.mute }}>Pas encore de commentaire.</span>}</div></div>
                {rp ? <div className="cc-rap" style={{ color: late ? C.bad : rToday ? C.brand : C.ink }}>⏰ Rappel : {late ? "en retard, " : ""}{sday(l.rappel, true)}</div> : null}
              </div>
              <div className="cc-meta">{[`Arrivé ${sday(l.arrive).toLowerCase()}`, l.dernier ? `contacté ${sday(l.dernier).toLowerCase()}` : "jamais contacté", srcLabel(l.source)].filter(Boolean).join(" · ")}</div>
              {l.reserve ? <div style={{ margin: "8px 0" }}><NePasAppeler small /></div> : num ? <button onClick={stop(() => copyNum(l.id, l.tel))} title="Copie le numéro, à coller dans votre téléphone pro" className={`cc-call${copied === l.id ? " ok" : ""}`}>{copied === l.id ? "✅ Numéro copié" : <>📞 Appeler <span style={{ fontWeight: 700, opacity: 0.95 }}>{l.tel}</span></>}</button>
              : <button onClick={stop(() => open(l.id))} className="cc-call off">📞 {l.tel === "—" ? "Pas de numéro" : `${l.tel} (masqué)`}</button>}
              {open1 ? <div onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
                <textarea autoFocus value={qc.text} onChange={e => setQc({ id: l.id, text: e.target.value })} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); quickNote(); } if (e.key === "Escape") setQc(null); }} rows={2} maxLength={1500} placeholder="Ex. : rappeler après 18 h ; attend la réponse de sa banque…" style={{ ...input, fontSize: 16, padding: 10, userSelect: "text", WebkitUserSelect: "text" }} />
                <div style={{ display: "flex", gap: 6, marginTop: 6 }}><button onClick={quickNote} disabled={qcBusy || qc.text.trim().length < 3} style={{ ...btn(C.brand), padding: "11px 16px", opacity: qcBusy || qc.text.trim().length < 3 ? 0.55 : 1 }}>{qcBusy ? "Enregistrement…" : "💾 Enregistrer"}</button><button onClick={() => setQc(null)} style={{ ...ghost, padding: "10px 14px" }}>Annuler</button></div>
              </div> : <div className="cc-acts">
                {l.reserve ? null : <button onClick={stop(() => { setQc(null); setCt({ id: l.id, nom: l.nom }); })}><i>✉️</i>Contacter</button>}
                <button onClick={stop(() => { setQc(null); setAg({ id: l.id, nom: l.nom, ville: l.ville, rappel: l.rappel }); })}><i>📅</i>Agenda</button>
                {l.reserve ? null : <button onClick={stop(() => openChat(l.id))} title="Conversation WhatsApp avec le client (numéro NeoDrive)"><i>💬</i>WhatsApp</button>}
                <button onClick={stop(() => setQc({ id: l.id, text: "" }))}><i>📝</i>Comment&shy;aire</button>
                <button onClick={stop(() => open(l.id))}><i>📋</i>Fiche</button>
              </div>}
            </div>; })}</div> : <p style={{ color: C.mute, background: "#fff", border: `1px dashed ${C.line}`, borderRadius: 14, padding: 14 }}>{listBusy ? "Chargement…" : q ? "Aucun client trouvé. Essayez une autre partie du nom ou du numéro." : extraOn ? "Aucun client avec ces filtres. Essayez « ✕ Tout effacer »." : "Aucun client dans cette liste."}</p>}
        </div>
        {!q && (page > 0 || more) ? <div style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center", flexWrap: "wrap" }}>{page > 0 ? <button onClick={() => { setPage(page - 1); document.getElementById("liste-clients")?.scrollIntoView({ block: "start" }); }} style={ghost}>← Précédents</button> : null}<span style={{ color: C.mute, fontSize: 14 }}>Page {page + 1}{total ? ` sur ${Math.max(1, Math.ceil(total / PER))}` : ""}</span>{more ? <button onClick={() => { setPage(page + 1); document.getElementById("liste-clients")?.scrollIntoView({ block: "start" }); }} style={ghost}>Suivants →</button> : null}</div> : null}

        </div>
        <div id="ma-journee" style={{ scrollMarginTop: 12, marginTop: 22, display: simple && sec === "clients" ? "none" : undefined }}>
          {me?.tools?.length ? <Outils tools={me.tools} say={say} /> : null}
          {/* Tableau de bord, ma journée et messages : repliés pour que la page ne soit pas un long défilement. */}
          <details open={moreOpen} onToggle={e => setMoreOpen((e.currentTarget as HTMLDetailsElement).open)} style={{ ...box, padding: "12px 14px" }}>
            <summary style={{ cursor: "pointer", fontWeight: 900, fontSize: 17 }}>📊 Mon tableau de bord, ma journée et mes messages <span style={{ fontWeight: 400, color: C.mute, fontSize: 13 }}>{moreOpen ? "▾ replier" : "▸ ouvrir"}</span></summary>
            {moreOpen ? <>
              <CrmDashboard dash={dash} filter={filter} busy={busy === "next" || busy === "lead"} onNext={callNext} onFilter={f => { setF(f); setTimeout(() => document.getElementById("liste-clients")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }} />
              <MaJournee api={jApi} academy={!!me?.academy} goDossier={() => { setTab("dossier"); setErr(""); setMsg(""); window.scrollTo({ top: 0 }); }} onDone={done} />
              <Messages api={jApi} onDone={done} cr={me?.cr} />
            </> : null}
          </details>
        </div>
      </>}
        </div>
      </>}
    </div>

    {/* Fiche client : panneau à droite (ordinateur) ou feuille du bas (téléphone). Fermer = retour exact à la liste. */}
    {lead && crmView ? <>
      <div className="crm-backdrop" onClick={close} />
      <aside ref={panel} className="crm-panel" aria-label={`Fiche de ${lead.nom}`}>
        <section {...noCopy} style={{ ...noCopy.style, padding: "0 14px 40px" }}>
          {(() => { const v = leadVisual(lead); return <div style={{ position: "sticky", top: 0, zIndex: 2, background: C.bg, padding: "12px 0 10px", borderBottom: `1px solid ${C.line}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <span className="crm-sym" title={`${v.label} : ${v.hint}`} style={{ background: v.bg, borderColor: v.line, width: 52, height: 52, fontSize: 30 }}>{v.emoji}</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="crm-ell" style={{ fontWeight: 900, fontSize: 23, lineHeight: 1.2 }}>{lead.nom}</div>
                <div className="crm-ell" style={{ fontSize: 15, marginTop: 2 }}><b style={{ color: v.color }}>{v.label}</b>{lead.ville ? ` · 📍 ${[lead.ville, lead.departement].filter(Boolean).join(" ")}` : ""}{lead.modele ? ` · 🚗 ${lead.modele}` : ""}</div>
              </div>
              <button onClick={close} style={{ ...ghost, padding: "10px 12px", whiteSpace: "nowrap", minHeight: 44 }} aria-label="Fermer la fiche">✕<span className="eq-hide-sm"> Fermer</span></button>
            </div>
            <div className="crm-fh-acts" style={{ display: "flex", alignItems: "stretch", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
              {lead.reserve ? <NePasAppeler /> : tel ? <button onClick={() => copyNum(lead.id, tel)} className={`cc-call${copied === lead.id ? " ok" : ""}`} style={{ flex: "1 1 100%", fontSize: 20 }}>{copied === lead.id ? "✅ Numéro copié" : <>📞 Appeler <span style={{ letterSpacing: 1 }}>{fmtTel(tel)}</span></>}</button>
              : <div className="cc-call off" style={{ flex: "1 1 100%" }}>📞 {lead.tel === "—" ? "Numéro non disponible" : `${lead.tel} (masqué)`}</div>}
              {lead.reserve ? null : <button onClick={() => setCt({ id: lead.id, nom: lead.nom })} className="crm-act">✉️ Contacter</button>}
              <button onClick={() => setAg({ id: lead.id, nom: lead.nom, ville: lead.ville, rappel: lead.rappel })} className="crm-act">📅 Agenda</button>
              <button onClick={() => { const el = document.getElementById("fiche-note"); el?.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(() => (el?.querySelector("textarea") as HTMLTextAreaElement | null)?.focus({ preventScroll: true }), 350); }} className="crm-act">💬 Commentaire</button>
            </div>
            {err ? <div style={{ color: C.bad, fontWeight: 700, marginTop: 6 }}>{err}</div> : null}
          </div>; })()}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", margin: "10px 0 4px", fontSize: 14, color: C.mute }}>
            <span>{lead.rappel ? <b style={{ color: new Date(lead.rappel).getTime() < Date.now() ? C.bad : C.ink }}>⏰ Rappel {dt(lead.rappel)}</b> : "⏰ Pas de rappel prévu"}</span>
            <span>✉️ {lead.email}</span>
            {lead.phase ? <span>Dernier appel : <b style={{ color: C.ink }}>{lead.phase}</b></span> : null}
            {lead.arrive ? <span>Arrivé le {dt(lead.arrive)}</span> : null}
          </div>
          {lead.msg_full ? <div style={{ background: "#fff", border: "1px solid #f4c79b", borderLeft: "5px solid #f4a259", borderRadius: 14, padding: "10px 12px", margin: "8px 0" }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: "#9a3412", marginBottom: 4 }}>💬 Son message{/leboncoin/i.test(lead.source) ? " (Leboncoin)" : ""} · écrit par le client</div>
            <div style={{ whiteSpace: "pre-wrap", fontSize: 16, lineHeight: 1.4, userSelect: "text", WebkitUserSelect: "text" }}>{lead.msg_full}</div>
          </div> : null}
          {lead.annonce ? <p style={{ color: C.mute, fontSize: 13, margin: "0 0 6px" }}>Origine : {lead.source} – {lead.annonce}</p> : null}
          {recu ? <p style={{ background: "#eef6ff", borderRadius: 10, padding: "8px 10px", margin: "8px 0", fontSize: 14 }}>📥 <b>Reçue de {recu.from}</b> le {dt(recu.at)} : {recu.reason}{recu.note ? <> – <i>{recu.note}</i></> : null}</p> : null}
          {lead.temp_reason || thread?.items.length ? <div style={{ background: `linear-gradient(135deg,#fffaf6,${WARM.soft})`, border: `1px solid ${C.resaLine}`, borderRadius: 14, padding: "10px 12px", margin: "8px 0" }}>
            {lead.temp_reason ? <div style={{ fontSize: 13, color: "#7c4a2d" }}>🌡️ {lead.temp_reason.replace(/\bHana\b/g, "agent IA")}</div> : null}
            {thread?.items.length ? <div style={{ marginTop: lead.temp_reason ? 6 : 0 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: WARM.mute, marginBottom: 4 }}>💬 Derniers échanges</div>
              {thread.items.filter(m => m.from === "client" || m.from === "hana" || m.from === "equipe").slice(-3).map((m, i) => <div key={i} className="crm-ell" style={{ fontSize: 13, margin: "3px 0" }}><b style={{ color: m.from === "client" ? WARM.ink : m.from === "hana" ? "#1d4ed8" : "#15803d" }}>{m.from === "client" ? "👤 Client" : m.from === "hana" ? "🤖 Agent IA" : "🧑 Équipe"}</b> <span style={{ color: WARM.mute }}>· {dt(m.at)}</span> : {m.body.replace(/\s+/g, " ")}</div>)}
              <button onClick={() => document.getElementById("wa-chat")?.scrollIntoView({ behavior: "smooth", block: "start" })} style={{ border: 0, background: "none", padding: 0, fontSize: 13, color: WARM.orange, fontWeight: 700, cursor: "pointer", font: "inherit" }}>Ouvrir la conversation WhatsApp ↓</button>
            </div> : null}
          </div> : null}

          {/* 📝 Résultat de l'appel : menu déroulant + commentaire pré-rempli + enregistrer / envoyer */}
          <div id="resultat-appel" style={{ ...box, background: C.resa, borderColor: C.resaLine, boxShadow: "0 8px 22px rgba(232,89,42,.10)", scrollMarginTop: 150, display: lead.reserve ? "none" : undefined }}>
            <div style={{ fontWeight: 900, fontSize: 18 }}>📝 Résultat de l'appel</div>
            <div style={{ fontWeight: 700, fontSize: 14, margin: "8px 0 6px" }}>⚡ En un geste <span style={{ fontWeight: 400, color: C.mute }}>(enregistré tout de suite, avec un commentaire court)</span></div>
            <div className="crm-quick">{QUICK.map(x => <button key={x.key} disabled={busy === "res"} onClick={() => saveCall({ result: x.result, note: x.note, label: x.label })} style={{ "--c": x.color, "--b": x.bg } as React.CSSProperties}>{x.label}</button>)}</div>
            <div style={{ fontSize: 13, color: C.mute, margin: "10px 0 0", borderTop: `1px dashed ${C.resaLine}`, paddingTop: 8 }}>… ou en détail :</div>
            <label style={{ display: "block", margin: "10px 0 4px", fontWeight: 700, fontSize: 14 }}>1. Comment s'est passé l'appel ?</label>
            <select ref={resSel} value={opt} onChange={e => pick(e.target.value)} style={{ ...input, fontSize: 17, fontWeight: 700, padding: "12px", borderColor: opt ? C.brand : C.resaLine, cursor: "pointer" }}>
              <option value="">— Choisir le résultat —</option>
              {RESULT_OPTIONS.slice(0, 8).map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
              <optgroup label="Autres">{RESULT_OPTIONS.slice(8).map(o => <option key={o.key} value={o.key}>{o.label}</option>)}</optgroup>
            </select>
            <label style={{ display: "block", margin: "10px 0 4px", fontWeight: 700, fontSize: 14 }}>2. Commentaire <span style={{ fontWeight: 400, color: C.mute }}>(pré-rempli, complétez si besoin : budget, ville, question, suite prévue)</span></label>
            <textarea ref={noteRef} value={note} onChange={e => { setNote(e.target.value); setFormErr(""); setSaved(null); }} rows={3} placeholder={res === "Réservation" ? "Obligatoire : ce qui s'est dit (modèle, couleur, date de livraison, paiement…). C'est ce qui vous attribue la vente." : "Choisissez d'abord le résultat : un commentaire s'écrit tout seul, que vous pouvez modifier."} style={{ ...input, fontSize: 16 }} />
            {answered ? <div style={{ fontSize: 12, color: note.trim().length >= PAY_NOTE ? C.ok : C.mute, marginTop: 2 }}>{note.trim().length} caractères{note.trim().length >= PAY_NOTE ? " · ✔ compté comme échange avec le client" : ` · à partir de ${PAY_NOTE}, l'appel compte comme échange avec le client`}</div> : null}
            <label style={{ display: "block", margin: "10px 0 4px", fontWeight: 700, fontSize: 14 }}>3. Prochain rappel <span style={{ fontWeight: 400, color: C.mute }}>(si vous ne choisissez rien : demain à 10 h sans réponse, sinon dans 2 jours)</span></label>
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

          {me?.crm ? <Qualification key={`q${lead.id}`} api={jApi} leadId={lead.id} value={lead.qualif || {}} onSaved={(q, rappel) => { const id = lead.id; setLead(l => l && l.id === id ? { ...l, qualif: q, rappel } : l); setList(ls => ls.map(x => x.id === id ? { ...x, rappel } : x)); setAgKey(k => k + 1); }} /> : null}

          {resas.map(r => <div key={r.id} style={{ ...box, borderColor: C.resaLine, background: C.resa }}>
            <b>🚗 Réservation en cours · {r.statut}</b>
            <div style={{ color: C.mute, fontSize: 14, margin: "4px 0 8px" }}>{[r.modele, r.couleur].filter(Boolean).join(" · ") || "Modèle à préciser"}{r.total ? ` · ${Math.round(r.total).toLocaleString("fr-FR")} €` : ""} · réservée le {new Date(r.created_at).toLocaleDateString("fr-FR")}{r.date_promise ? ` · livraison prévue le ${new Date(r.date_promise + "T12:00:00").toLocaleDateString("fr-FR")}` : ""}</div>
            {lead.reserve ? <p style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>La confirmation avec le client est faite par la direction. Vous organisez la logistique.</p> : conf?.id === r.id ? <div>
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

          {me?.crm && !lead.reserve ? <WaChat key={lead.id} api={jApi} leadId={lead.id} say={say} focusKey={waFocus} onLine={line => { const id = lead.id; setLead(l => l && l.id === id ? { ...l, historique: `${l.historique ? l.historique + "\n" : ""}${line}` } : l); setList(ls => ls.map(x => x.id === id ? { ...x, last_note: line, dernier: new Date().toISOString() } : x)); }} /> : null}

          <div style={box}>
            {thread ? <details id="historique-hana" open={hanaOpen} onToggle={e => setHanaOpen((e.currentTarget as HTMLDetailsElement).open)} style={{ scrollMarginTop: 120 }}>
              <summary style={{ cursor: "pointer", listStyle: "none" }}><b>🕘 Tous les échanges (WhatsApp, SMS, mails)</b> <span style={{ display: "inline-block", background: WARM.soft, color: "#b4461b", borderRadius: 999, padding: "1px 9px", fontSize: 12, fontWeight: 700 }}>{thread.items.filter(m => m.from !== "info").length} message{thread.items.filter(m => m.from !== "info").length > 1 ? "s" : ""}</span> <span style={{ color: C.mute, fontSize: 12 }}>· client / agent IA / équipe, le plus récent en bas · {hanaOpen ? "▾ replier" : "▸ déplier"}</span></summary>
              {thread.mode || thread.resume ? <div style={{ background: "#f7f5f1", borderRadius: 10, padding: "8px 10px", margin: "8px 0", fontSize: 13 }}>{thread.mode ? <div><b>État :</b> {thread.mode}</div> : null}{thread.resume ? <div style={{ whiteSpace: "pre-wrap" }}><b>Résumé de l'agent IA :</b> {thread.resume}</div> : null}</div> : null}
              <div style={{ fontSize: 11, color: C.mute, display: "flex", gap: 10, flexWrap: "wrap", margin: "6px 0" }}><span><span style={{ background: BUBBLE.client, padding: "0 6px", borderRadius: 4 }}>Client</span></span><span><span style={{ background: BUBBLE.hana, padding: "0 6px", borderRadius: 4 }}>Agent commercial IA</span></span><span><span style={{ background: BUBBLE.neodrive, padding: "0 6px", borderRadius: 4 }}>Envoi automatique NeoDrive</span></span><span><span style={{ background: BUBBLE.equipe, padding: "0 6px", borderRadius: 4 }}>Équipe</span></span></div>
              <div ref={el => { if (el) el.scrollTop = el.scrollHeight; }} style={{ maxHeight: 420, overflow: "auto", margin: "8px 0", padding: "0 2px" }}>{thread.items.length ? thread.items.map((m, i) => m.from === "info" ? <div key={i} style={{ textAlign: "center", fontSize: 12, color: C.mute, margin: "6px 0" }}>{m.body} · {dt(m.at)}</div> : <div key={i} style={{ margin: "6px 0", display: "flex", justifyContent: m.from === "client" ? "flex-start" : "flex-end" }}><div style={{ maxWidth: "82%", background: BUBBLE[m.from], borderRadius: 10, padding: "6px 10px", whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: 15 }}><div style={{ fontSize: 11, fontWeight: 700, color: m.from === "hana" ? "#1d4ed8" : C.mute, marginBottom: 2 }}>{m.who} · {CH_ICON[m.channel] || m.channel}</div>{m.body}<div style={{ fontSize: 11, color: C.mute }}>{dt(m.at)}{m.status ? <span style={{ color: C.bad }}> · {m.status}</span> : null}</div></div></div>) : <p style={{ color: C.mute }}>Aucun échange enregistré avec ce client.</p>}</div>
            </details> : <>
            <b>WhatsApp</b>
            <div style={{ maxHeight: 280, overflow: "auto", margin: "8px 0" }}>{msgs.length ? msgs.map((m, i) => <div key={i} style={{ margin: "6px 0", display: "flex", justifyContent: m.direction === "outbound" ? "flex-end" : "flex-start" }}><div style={{ maxWidth: "80%", background: m.direction === "outbound" ? "#dcf8c6" : "#f1f1f1", borderRadius: 10, padding: "6px 10px", whiteSpace: "pre-wrap" }}>{m.body}<div style={{ fontSize: 11, color: C.mute }}>{dt(m.created_at)}</div></div></div>) : <p style={{ color: C.mute }}>Aucun échange WhatsApp.</p>}</div>
            </>}
          </div>


          <div id="fiche-note" style={{ ...box, scrollMarginTop: 160 }}>
            <b>💬 Ajouter un commentaire (sans appel)</b> <span style={{ color: C.mute, fontSize: 12 }}>· à savoir pour la prochaine fois</span>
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
    {ag ? <AddToAgenda client={ag} current={ag.rappel} onClose={() => setAg(null)} onSave={(kind, iso, n, sms) => addToAgenda(ag.id, ag.nom, kind, iso, n, sms)} /> : null}
    {ct ? <Contacter api={jApi} lead={ct} onClose={() => setCt(null)} onSent={line => { const id = ct.id; if (!line) return; setList(ls => ls.map(x => x.id === id ? { ...x, last_note: line, dernier: new Date().toISOString() } : x)); setLead(l => l && l.id === id ? { ...l, historique: `${l.historique ? l.historique + "\n" : ""}${line}` } : l); }} /> : null}
  </main>;
}

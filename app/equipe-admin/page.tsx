"use client";
import { useEffect, useState, useCallback } from "react";
import Operations from "./Operations";
import Affaires from "../equipe/Affaires";

type Today = { active: number; first: string | null; last: string | null; views: number; calls: number; results: number; byResult: Record<string, number>; messages: number; blocked: number };
type M = { id: number; name: string; role: string; phone: string | null; email: string | null; active: boolean; expires_at: string | null; revoked_at: string | null; last_seen_at: string | null; can_see_numbers: boolean; ringover_number: string | null; max_views_per_hour: number; sections?: string[] | null; assigned: number; unread?: number; last_message_at?: string | null; online: boolean; today: Today };
type Detail = { sessions: { started_at: string; last_seen_at: string; ended_at: string | null; active_seconds: number; ip: string; ua: string }[]; activity: { at: string; label: string; lead_id: number | null; detail: Record<string, unknown> | null }[]; reports: { created_at: string; body: string; ai_summary: string | null; ai_score: number | null; ai_feedback?: string | null }[] };
const box: React.CSSProperties = { background: "#fff", border: "1px solid #e5e0d8", borderRadius: 14, padding: 14, margin: "10px 0" };
const btn = (bg = "#141414"): React.CSSProperties => ({ padding: "8px 12px", borderRadius: 10, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: 14 });
const input: React.CSSProperties = { padding: 9, borderRadius: 10, border: "1px solid #d8d2c8", font: "inherit", boxSizing: "border-box" };
const hm = (s: number) => `${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, "0")}`;
const dt = (s: string | null) => s ? new Date(s).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—";
/** Sections proposées par défaut selon le rôle (modifiables). */
const ROLE_SECTIONS: Record<string, string[]> = { closer: ["crm", "academy"], pros: ["prospection", "academy"], support: ["crm", "academy"], logistique: ["logistique", "conteneurs", "tournees", "vehicules", "academy"], social: ["contenu"], livreur: ["tournees"], autre: [] };
type TM = { id: number; direction: "membre" | "fondateur"; kind: "message" | "rapport" | "contrat"; body: string; created_at: string; read_at: string | null };
const KIND: Record<TM["kind"], string> = { message: "Message", rapport: "📝 Compte rendu de prestation", contrat: "📄 Remarque sur le contrat" };
type RDay = { day: string; workday: boolean; active: number; sessions: number; views: number; results: number; byResult: Record<string, number>; notes: number; whatsapp: number; copies: number; academy: number; transfers: number; work: number; feedback: number; report: { kind: string | null; suggestion: string | null; day: string | null; created_at: string; done: string | null; objectives: string | null; improve: string | null; question: string | null; body: string; ai_feedback: string | null; ai_module: string | null; ai_score: number | null } | null };
/* Palette chaleureuse (carte « réservation » du site) pour les vues Rapports, Suivi entreprise et Retours. */
const warm: React.CSSProperties = { background: "linear-gradient(180deg, #fff7f0 0%, #ffffff 60%)", border: "1px solid #f3d9c8", borderRadius: 18, padding: 16, margin: "12px 0", boxShadow: "0 10px 28px rgba(240, 90, 40, 0.10)" };
const warmBtn = (on: boolean): React.CSSProperties => ({ padding: "9px 14px", borderRadius: 12, border: on ? "1px solid #f3d9c8" : 0, background: on ? "#fff" : "linear-gradient(135deg, #ff8a00, #f05a28)", color: on ? "#1f1a17" : "#fff", fontWeight: 800, cursor: "pointer", font: "inherit", fontSize: 14, boxShadow: on ? "none" : "0 8px 20px rgba(240, 90, 40, 0.25)" });
const th: React.CSSProperties = { padding: "6px 8px", borderBottom: "2px solid #f3d9c8", color: "#b4461b", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.3, whiteSpace: "nowrap" };
type FB = { id: number; member_id: number; name: string; category: string; body: string; rating: number | null; created_at: string; read_at: string | null };
/** Regroupe les jours par semaine (lundi) pour le suivi entreprise. */
function weeks(days: RDay[]) {
  const map = new Map<string, { monday: string; workdays: number; active: number; reports: number; results: number; resa: number; transfers: number; sugg: number }>();
  for (const d of days) {
    const x = new Date(`${d.day}T12:00:00Z`); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); const monday = x.toISOString().slice(0, 10);
    const w = map.get(monday) || { monday, workdays: 0, active: 0, reports: 0, results: 0, resa: 0, transfers: 0, sugg: 0 };
    if (d.workday) w.workdays++; if (d.work || d.active) w.active++; if (d.report) w.reports++;
    w.results += d.results; w.resa += d.byResult["Réservation"] || 0; w.transfers += d.transfers; w.sugg += d.feedback + (d.report?.suggestion ? 1 : 0);
    map.set(monday, w);
  }
  return [...map.values()].sort((a, b) => b.monday.localeCompare(a.monday));
}
type RMember = { id: number; name: string; role: string; concerned: boolean; days: RDay[] };
const dday = (s: string) => new Date(`${s}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const t = (s: string | null) => s ? new Date(s).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "—";

export default function EquipeAdmin() {
  const [code, setCode] = useState(""); const [authed, setAuthed] = useState(false); const [msg, setMsg] = useState("");
  const [members, setMembers] = useState<M[]>([]); const [roles, setRoles] = useState<Record<string, string>>({}); const [sections, setSections] = useState<Record<string, string>>({}); const [free, setFree] = useState(0);
  const [form, setForm] = useState({ name: "", role: "closer", phone: "", email: "", days: 7, ringover_number: "", can_see_numbers: false, max_views: 60, sections: ROLE_SECTIONS.closer as string[] });
  const [newCode, setNewCode] = useState<{ name: string; code: string } | null>(null);
  const [open, setOpen] = useState<number | null>(null); const [detail, setDetail] = useState<Detail | null>(null); const [evalr, setEvalr] = useState<Record<string, any> | null>(null);
  const [assign, setAssign] = useState({ n: 20, statut: "Nouveau", source: "", order: "recents" });
  const [rapports, setRapports] = useState<RMember[] | null>(null); const [showRap, setShowRap] = useState(false); const [showSuivi, setShowSuivi] = useState(false);
  const [fbUnread, setFbUnread] = useState(0); const [fb, setFb] = useState<FB[] | null>(null); const [fbLabels, setFbLabels] = useState<Record<string, string>>({}); const [showFb, setShowFb] = useState(false); const [openRep, setOpenRep] = useState<string | null>(null);
  const [chat, setChat] = useState<number | null>(null); const [thread, setThread] = useState<TM[] | null>(null); const [reply, setReply] = useState("");
  const [showOld, setShowOld] = useState(false);

  const call = async (body: object, pc = code) => { const r = await fetch("/api/equipe-admin", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: pc, ...body }) }); const j = await r.json().catch(() => ({ ok: false })); if (r.status === 401) setAuthed(false); if (!j.ok) throw new Error(j.error || "Erreur"); return j; };
  const [showAff, setShowAff] = useState(false);
  const affApi = useCallback(async (body: object) => { const r = await fetch("/api/equipe/affaires", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: code, ...body }) }); const j = await r.json().catch(() => ({ ok: false })); if (!j.ok) throw new Error(j.error || "Erreur"); return j; }, [code]);
  const load = async (pc = code) => { try { const j = await call({ action: "list" }, pc); setMembers(j.members); setRoles(j.roles); setSections(j.sections || {}); setFree(j.freeLeads); setFbUnread(j.feedbackUnread || 0); setAuthed(true); try { sessionStorage.setItem("nd_pc", pc); } catch { /* privé */ } } catch (e) { setMsg((e as Error).message); } };
  const run = async (body: object, ok = "") => { setMsg(""); try { const j = await call(body); if (ok) setMsg(ok); await load(); return j; } catch (e) { setMsg((e as Error).message); } };
  useEffect(() => { try { const pc = sessionStorage.getItem("nd_pc"); if (pc) { setCode(pc); load(pc); } } catch { /* privé */ } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!authed) return; const it = setInterval(() => load(), 60000); return () => clearInterval(it); }, [authed]); // eslint-disable-line react-hooks/exhaustive-deps

  const create = async (e: React.FormEvent) => { e.preventDefault(); const j = await run({ action: "create", ...form }); if (j?.code) { setNewCode({ name: form.name, code: j.code }); setForm({ ...form, name: "", phone: "", email: "" }); } };
  const showDetail = async (id: number) => { if (open === id) { setOpen(null); return; } setOpen(id); setDetail(null); setEvalr(null); try { setDetail(await call({ action: "detail", id })); } catch (e) { setMsg((e as Error).message); } };
  const evaluate = async (id: number) => { setEvalr({ loading: true }); try { const j = await call({ action: "evaluate", id }); setEvalr(j.evaluation || { resume: "Pas assez d'échanges aujourd'hui pour évaluer." }); } catch (e) { setMsg((e as Error).message); setEvalr(null); } };
  const showChat = async (id: number, force = false) => { if (chat === id && !force) { setChat(null); return; } setChat(id); if (!force) { setThread(null); setReply(""); } try { const j = await call({ action: "thread", id }); setThread(j.messages); setMembers(ms => ms.map(x => x.id === id ? { ...x, unread: 0 } : x)); } catch (e) { setMsg((e as Error).message); } };
  const sendReply = async (id: number) => { try { await call({ action: "reply", id, body: reply }); setReply(""); await showChat(id, true); } catch (e) { setMsg((e as Error).message); } };
  const loadRap = async () => { try { const j = await call({ action: "reports", days: 14 }); setRapports(j.members); } catch (e) { setMsg((e as Error).message); } };
  const toggleRap = async () => { if (showRap) { setShowRap(false); return; } setShowRap(true); setRapports(null); await loadRap(); };
  const toggleSuivi = async () => { if (showSuivi) { setShowSuivi(false); return; } setShowSuivi(true); if (!rapports) await loadRap(); };
  const toggleFb = async () => { if (showFb) { setShowFb(false); return; } setShowFb(true); setFb(null); try { const j = await call({ action: "feedback" }); setFb(j.items); setFbLabels(j.labels || {}); setFbUnread(0); } catch (e) { setMsg((e as Error).message); } };
  // Les accès coupés (anciens recrutés) restent en base avec leur historique, mais sont masqués par défaut.
  const oldCount = members.filter(m => m.revoked_at).length;
  const shown = showOld ? members : members.filter(m => !m.revoked_at);
  const totalUnread = shown.reduce((n, m) => n + (m.unread || 0), 0);
  const access = typeof window !== "undefined" ? `${window.location.origin}/equipe` : "/equipe";

  if (!authed) return <main style={{ background: "#f6f4f0", minHeight: "100vh", fontFamily: "system-ui, Arial, sans-serif" }}><form onSubmit={e => { e.preventDefault(); load(); }} style={{ maxWidth: 380, margin: "0 auto", padding: "80px 16px" }}>
    <h1 style={{ fontSize: 22 }}>Pilotage de l'équipe</h1>
    <input type="password" value={code} onChange={e => setCode(e.target.value)} placeholder="Code d'accès" style={{ ...input, width: "100%" }} />
    <button style={{ ...btn("#f05a28"), width: "100%", marginTop: 10, padding: 12 }}>Entrer</button>{msg ? <p style={{ color: "#b91c1c" }}>{msg}</p> : null}
  </form></main>;

  return <main style={{ background: "#f6f4f0", minHeight: "100vh", fontFamily: "system-ui, -apple-system, Segoe UI, Arial, sans-serif", color: "#141414" }}><div style={{ maxWidth: 1050, margin: "0 auto", padding: "16px 16px 80px" }}>
    <h1 style={{ fontSize: 24, margin: "4px 0" }}>Pilotage de l'équipe</h1>
    <p style={{ margin: "0 0 6px" }}><a href="/organisation" style={{ color: "#f05a28", fontWeight: 700 }}>← Organisation NeoDrive</a> · <a href="/equipe-paie" style={{ color: "#f05a28", fontWeight: 700 }}>🧾 Paie, dossiers et factures</a></p>
    <p style={{ color: "#666", margin: 0 }}>Lien de connexion à donner : <b>{access}</b> (prospects) ou <b>{access.replace(/\/equipe$/, "/organisation")}</b> (toutes les sections cochées) · {free} prospects non attribués · rapport automatique par e-mail chaque soir à 19 h 40.</p>
    {msg ? <p style={{ fontWeight: 600 }}>{msg}</p> : null}
    <Operations call={call} />
    <p style={{ margin: "8px 0" }}><button onClick={() => setShowAff(!showAff)} style={warmBtn(showAff)}>{showAff ? "Fermer les réclamations" : "📌 Réclamations et suivis"}</button></p>
    {showAff ? <section style={warm}><Affaires api={affApi} founder /></section> : null}
    <p style={{ margin: "8px 0", display: "flex", gap: 6, flexWrap: "wrap" }}><button onClick={toggleRap} style={warmBtn(showRap)}>{showRap ? "Fermer les rapports" : "📊 Rapports (14 jours)"}</button><button onClick={toggleSuivi} style={warmBtn(showSuivi)}>{showSuivi ? "Fermer le suivi" : "📈 Suivi entreprise"}</button><button onClick={toggleFb} style={warmBtn(showFb)}>{showFb ? "Fermer les retours" : `💬 Retours de l'équipe${fbUnread ? ` (${fbUnread} non lu${fbUnread > 1 ? "s" : ""})` : ""}`}</button></p>
    {showFb ? <section style={warm}>
      <b>💬 Retours et suggestions de l’équipe</b> <span style={{ color: "#666", fontSize: 13 }}>· boîte permanente et avis sur l’entreprise (à 30 jours puis tous les 3 mois)</span>
      {!fb ? <p>Chargement…</p> : fb.length ? fb.map(x => <div key={x.id} style={{ border: "1px solid #f3d9c8", borderRadius: 14, padding: "10px 12px", margin: "8px 0", fontSize: 14, background: x.read_at ? "#fff" : "linear-gradient(135deg, #fff1e4, #fff)", boxShadow: "0 4px 12px rgba(240, 90, 40, 0.06)" }}><b>{x.name}</b> <span style={{ color: "#666", fontSize: 12 }}>· {fbLabels[x.category] || x.category}{x.rating ? ` · ${x.rating}/5` : ""} · {dt(x.created_at)}{x.read_at ? "" : " · nouveau"}</span><div style={{ whiteSpace: "pre-wrap" }}>{x.body}</div></div>) : <p style={{ color: "#888" }}>Aucun retour pour l’instant.</p>}
    </section> : null}
    {showSuivi ? <section style={warm}>
      <b>📈 Suivi entreprise</b> <span style={{ color: "#666", fontSize: 13 }}>· par semaine (lundi → dimanche), 14 derniers jours · hors livreurs et comptes de test</span>
      {!rapports ? <p>Chargement…</p> : <div style={{ overflowX: "auto" }}><table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse", marginTop: 6 }}>
        <thead><tr style={{ textAlign: "left", color: "#666" }}>{["Membre", "Semaine du", "Jours d'activité", "Comptes rendus", "Appels avec compte-rendu", "Réservations", "Passations", "Suggestions"].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>{rapports.flatMap(rm => weeks(rm.days).map(w => <tr key={`${rm.id}-${w.monday}`} style={{ borderBottom: "1px solid #f0ece6" }}>
          <td style={{ padding: "3px 6px", fontWeight: 700 }}>{rm.name}</td><td style={{ padding: "3px 6px" }}>{dday(w.monday)}</td>
          <td style={{ padding: "3px 6px" }}>{w.active} / {w.workdays}</td><td style={{ padding: "3px 6px", color: rm.concerned && w.reports < w.workdays ? "#b91c1c" : undefined }}>{w.reports} / {w.workdays}</td>
          <td style={{ padding: "3px 6px" }}>{w.results}</td><td style={{ padding: "3px 6px" }}>{w.resa ? `🎉 ${w.resa}` : "0"}</td><td style={{ padding: "3px 6px" }}>{w.transfers}</td><td style={{ padding: "3px 6px" }}>{w.sugg}</td>
        </tr>))}</tbody>
      </table></div>}
      <p style={{ color: "#888", fontSize: 12, margin: "6px 0 0" }}>Jours ouvrés hors fériés. Les appels passés sur QuickTalk seront comptés quand l’intégration sera branchée ; en attendant, voir « 📋 numéros copiés » dans les Rapports.</p>
    </section> : null}
    {showRap ? <section style={warm}>
      <b>📊 Rapports des 14 derniers jours</b> <span style={{ color: "#666", fontSize: 13 }}>· compte rendu de prestation (un par jour ouvré) et compteurs clés · hors livreurs et comptes de test · « 📋 » = numéros copiés (appels QuickTalk)</span>
      {!rapports ? <p>Chargement…</p> : rapports.map(rm => <div key={rm.id} style={{ marginTop: 14 }}>
        <div style={{ fontWeight: 800 }}>{rm.name} <span style={{ fontWeight: 500, color: "#666", fontSize: 13 }}>· {roles[rm.role] || rm.role} · comptes rendus : {rm.days.filter(d => d.report).length} / {rm.days.filter(d => d.workday).length} jours ouvrés</span></div>
        <div style={{ overflowX: "auto" }}><table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse", marginTop: 4 }}>
          <thead><tr style={{ textAlign: "left", color: "#666" }}>{["Jour", "Actif", "Fiches", "📋", "Résultats", "Comment.", "WhatsApp", "Academy", "Compte rendu"].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{rm.days.map(d => { const k = `${rm.id}-${d.day}`; const r = d.report; return <tr key={d.day} style={{ borderBottom: "1px solid #f0ece6", background: d.workday ? "transparent" : "#faf8f5", verticalAlign: "top" }}>
            <td style={{ padding: "3px 6px", whiteSpace: "nowrap" }}>{dday(d.day)}</td>
            <td style={{ padding: "3px 6px", whiteSpace: "nowrap" }}>{d.active ? hm(d.active) : "—"}</td>
            <td style={{ padding: "3px 6px" }}>{d.views || "—"}</td>
            <td style={{ padding: "3px 6px" }}>{d.copies || "—"}</td>
            <td style={{ padding: "3px 6px" }} title={Object.entries(d.byResult).map(([a, b]) => `${a} ${b}`).join(" · ")}>{d.results || "—"}{d.byResult["Réservation"] ? ` (🎉 ${d.byResult["Réservation"]})` : ""}</td>
            <td style={{ padding: "3px 6px" }}>{d.notes || "—"}</td>
            <td style={{ padding: "3px 6px" }}>{d.whatsapp || "—"}</td>
            <td style={{ padding: "3px 6px" }}>{d.academy || "—"}</td>
            <td style={{ padding: "3px 6px", minWidth: 220 }}>{r ? <><button onClick={() => setOpenRep(openRep === k ? null : k)} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", font: "inherit", color: "#15803d", fontWeight: 700 }}>✅ {r.kind === "soir" ? "le soir" : r.kind === "matin" ? "le lendemain" : "envoyé"}{r.question ? " · ❓" : ""}{r.suggestion ? " · 💡" : ""} {openRep === k ? "▲" : "▼"}</button>
              {openRep === k ? <div style={{ whiteSpace: "pre-wrap", background: "#fffaf6", borderRadius: 8, padding: 8, marginTop: 4 }}>{r.done ? <><b>Fait :</b> {r.done}{"\n"}<b>Objectifs :</b> {r.objectives}{"\n"}<b>À améliorer :</b> {r.improve}{r.question ? <>{"\n"}<b>❓ Question :</b> {r.question}</> : null}{r.suggestion ? <>{"\n"}<b>💡 Suggestion :</b> {r.suggestion}</> : null}</> : r.body}{r.ai_feedback ? <div style={{ color: "#555", marginTop: 6 }}><i>💡 Coaching : {r.ai_feedback}{r.ai_module ? ` · 🎓 ${r.ai_module}` : ""}</i></div> : null}{r.ai_score != null ? <div style={{ color: "#555" }}>Note IA de la journée : {r.ai_score}/100</div> : null}</div> : null}</>
              : d.workday && rm.concerned ? <span style={{ color: "#b91c1c" }}>❌ pas de compte rendu</span> : <span style={{ color: "#aaa" }}>—</span>}</td>
          </tr>; })}</tbody>
        </table></div>
      </div>)}
    </section> : null}
    {totalUnread ? <p style={{ ...box, borderColor: "#f05a28", background: "#fff7f3", fontWeight: 700 }}>💬 {totalUnread} message{totalUnread > 1 ? "s" : ""} non lu{totalUnread > 1 ? "s" : ""} de l'équipe : {shown.filter(m => m.unread).map(m => `${m.name} (${m.unread})`).join(" · ")}</p> : null}
    {newCode ? <div style={{ ...box, borderColor: "#f05a28", background: "#fff7f3" }}>
      <b>Code de {newCode.name} : <span style={{ fontSize: 22, letterSpacing: 2 }}>{newCode.code}</span></b>
      <p style={{ margin: "6px 0" }}>Il ne sera plus affiché : transmettez-le maintenant, en main propre ou par message privé, avec le lien {access}. Si vous le perdez, générez un nouveau code.</p>
      <button onClick={() => setNewCode(null)} style={btn("#777")}>J'ai noté le code</button>
    </div> : null}

    {shown.map(m => {
      const expired = m.expires_at && new Date(m.expires_at).getTime() < Date.now(); const on = m.active && !expired;
      return <section key={m.id} style={box}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>{m.online ? "🟢" : on ? "⚪" : "🔴"} {m.name} <span style={{ fontWeight: 500, color: "#666", fontSize: 14 }}>· {roles[m.role] || m.role}</span></div>
            <div style={{ color: "#666", fontSize: 13 }}>{m.online ? "En ligne" : `Vu ${dt(m.last_seen_at)}`} · {on ? `accès jusqu'au ${dt(m.expires_at)}` : m.revoked_at ? `coupé le ${dt(m.revoked_at)}` : "accès expiré"} · {m.assigned} clients attribués</div>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "flex-start" }}>
            {on ? <button onClick={() => { if (confirm(`Couper immédiatement l'accès de ${m.name} ?`)) run({ action: "revoke", id: m.id }, `🔴 Accès de ${m.name} coupé.`); }} style={btn("#b91c1c")}>⛔ Couper l'accès</button>
              : <button onClick={() => { const d = Number(prompt("Réactiver pour combien de jours ?", "7")); if (d) run({ action: "reactivate", id: m.id, days: d }, `✅ ${m.name} réactivé.`); }} style={btn("#15803d")}>Réactiver</button>}
            <button onClick={() => { const d = Number(prompt("Prolonger : nombre de jours à partir d'aujourd'hui", "30")); if (d) run({ action: "reactivate", id: m.id, days: d }, "✅ Accès prolongé."); }} style={btn("#555")}>Prolonger</button>
            <button onClick={async () => { if (!confirm("Générer un nouveau code ? L'ancien ne marchera plus et la personne est déconnectée.")) return; const j = await run({ action: "new_code", id: m.id }); if (j?.code) setNewCode({ name: m.name, code: j.code }); }} style={btn("#555")}>Nouveau code</button>
            <button onClick={() => showChat(m.id)} style={btn(m.unread ? "#f05a28" : "#2563eb")}>{chat === m.id ? "Fermer le fil" : "💬 Messages"}{m.unread ? <span style={{ background: "#fff", color: "#f05a28", borderRadius: 99, padding: "0 7px", marginLeft: 6, fontSize: 12 }}>{m.unread} non lu{m.unread > 1 ? "s" : ""}</span> : null}</button>
            <button onClick={() => showDetail(m.id)} style={btn()}>{open === m.id ? "Fermer" : "Activité"}</button>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 8, marginTop: 10 }}>
          {[["Temps actif", hm(m.today.active)], ["Connexion", `${t(m.today.first)} → ${t(m.today.last)}`], ["Fiches ouvertes", m.today.views], ["Appels", m.today.calls], ["Comptes-rendus", m.today.results], ["WhatsApp", m.today.messages]].map(([k, v]) => <div key={String(k)} style={{ background: "#f6f4f0", borderRadius: 10, padding: 8 }}><div style={{ fontSize: 12, color: "#666" }}>{k} (aujourd'hui)</div><div style={{ fontWeight: 800 }}>{v}</div></div>)}
        </div>
        {Object.keys(m.today.byResult).length ? <p style={{ fontSize: 13, color: "#444" }}>Résultats : {Object.entries(m.today.byResult).map(([k, v]) => `${k} ${v}`).join(" · ")}</p> : null}
        <div style={{ marginTop: 10, fontSize: 14 }}>
          <b>Sections autorisées</b> <span style={{ color: "#666" }}>({(m.sections || []).length ? (m.sections || []).map(k => sections[k] || k).join(" · ") : "aucune : seulement l'espace prospects"})</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", marginTop: 4 }}>{Object.entries(sections).map(([k, v]) => { const has = (m.sections || []).includes(k); return <label key={k}><input type="checkbox" checked={has} onChange={() => run({ action: "sections", id: m.id, sections: has ? (m.sections || []).filter(x => x !== k) : [...(m.sections || []), k] }, `✅ Sections de ${m.name} mises à jour.`)} /> {v}</label>; })}</div>
        </div>
        {m.today.blocked ? <p style={{ color: "#b91c1c", fontWeight: 600 }}>⚠️ Bloqué {m.today.blocked} fois aujourd'hui pour trop de fiches ouvertes.</p> : null}

        {chat === m.id ? <div style={{ borderTop: "1px solid #eee", marginTop: 10, paddingTop: 10 }}>
          <b>💬 Fil avec {m.name}</b> <span style={{ color: "#666", fontSize: 12 }}>· messages, rapports du soir et remarques sur le contrat{m.last_message_at ? ` · dernier le ${dt(m.last_message_at)}` : ""}</span>
          {!thread ? <p>Chargement…</p> : <div ref={el => { if (el) el.scrollTop = el.scrollHeight; }} style={{ maxHeight: 420, overflow: "auto", margin: "8px 0" }}>{thread.length ? thread.map(x => <div key={x.id} style={{ margin: "6px 0", display: "flex", justifyContent: x.direction === "fondateur" ? "flex-end" : "flex-start" }}>
            <div style={{ maxWidth: "82%", background: x.direction === "fondateur" ? "#dcf8c6" : x.kind === "rapport" ? "#fff4e5" : x.kind === "contrat" ? "#eef2ff" : "#f1f1f1", borderRadius: 10, padding: "6px 10px", whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#666", marginBottom: 2 }}>{x.direction === "fondateur" ? "Vous" : m.name}{x.kind !== "message" ? ` · ${KIND[x.kind]}` : ""}</div>{x.body}
              <div style={{ fontSize: 11, color: "#888" }}>{dt(x.created_at)}{x.direction === "fondateur" ? (x.read_at ? " · lu" : " · pas encore lu") : ""}</div>
            </div></div>) : <p style={{ color: "#888" }}>Aucun message.</p>}</div>}
          <textarea value={reply} onChange={e => setReply(e.target.value)} rows={3} placeholder={`Votre réponse à ${m.name}…`} style={{ ...input, width: "100%" }} />
          <button onClick={() => sendReply(m.id)} disabled={!reply.trim()} style={{ ...btn("#f05a28"), marginTop: 6 }}>Répondre</button>
        </div> : null}

        {open === m.id ? <div style={{ borderTop: "1px solid #eee", marginTop: 10, paddingTop: 10 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <b>Attribuer</b>
            <input type="number" value={assign.n} onChange={e => setAssign({ ...assign, n: Number(e.target.value) })} style={{ ...input, width: 80 }} />
            <span>prospects</span>
            <select value={assign.statut} onChange={e => setAssign({ ...assign, statut: e.target.value })} style={input}>{["Nouveau", "Contacté", "Chaud", "Réfléchit", ""].map(s => <option key={s} value={s}>{s || "tous statuts"}</option>)}</select>
            <select value={assign.source} onChange={e => setAssign({ ...assign, source: e.target.value })} style={input}><option value="">toutes sources</option><option value="leboncoin">Leboncoin</option><option value="pub_meta">Pub Meta</option><option value="whatsapp">WhatsApp</option><option value="telephone">Téléphone</option></select>
            <select value={assign.order} onChange={e => setAssign({ ...assign, order: e.target.value })} style={input}><option value="recents">les plus récents</option><option value="anciens">les plus anciens</option></select>
            <button onClick={() => run({ action: "assign", id: m.id, ...assign }, "✅ Prospects attribués.")} style={btn("#f05a28")}>Attribuer</button>
            <button onClick={() => { if (confirm("Retirer tous ses prospects ?")) run({ action: "unassign", id: m.id }, "Prospects retirés."); }} style={btn("#777")}>Tout retirer</button>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginTop: 10, fontSize: 14 }}>
            <label><input type="checkbox" checked={m.can_see_numbers} onChange={e => run({ action: "settings", id: m.id, can_see_numbers: e.target.checked })} /> Voir les numéros en clair</label>
            <label>Ligne Ringover : <input defaultValue={m.ringover_number || ""} onBlur={e => e.target.value !== (m.ringover_number || "") && run({ action: "settings", id: m.id, ringover_number: e.target.value }, "✅ Ligne enregistrée.")} placeholder="+33…" style={{ ...input, width: 150 }} /></label>
            <label>Fiches max / heure : <input type="number" defaultValue={m.max_views_per_hour} onBlur={e => Number(e.target.value) !== m.max_views_per_hour && run({ action: "settings", id: m.id, max_views: Number(e.target.value) })} style={{ ...input, width: 70 }} /></label>
          </div>
          <div style={{ marginTop: 10 }}><button onClick={() => evaluate(m.id)} style={btn("#2563eb")}>✨ Évaluer la qualité du jour (IA)</button></div>
          {evalr ? <div style={{ ...box, background: "#f5f8ff" }}>{evalr.loading ? "Analyse en cours…" : <>{evalr.score != null ? <b>Note : {evalr.score}/100. </b> : null}{evalr.resume}{evalr.points_forts?.length ? <p>👍 {evalr.points_forts.join(" · ")}</p> : null}{evalr.a_ameliorer?.length ? <p>🛠 {evalr.a_ameliorer.join(" · ")}</p> : null}{evalr.alertes?.length ? <p style={{ color: "#b91c1c" }}>⚠️ {evalr.alertes.join(" · ")}</p> : null}</>}</div> : null}
          {!detail ? <p>Chargement…</p> : <>
            <h3 style={{ fontSize: 16 }}>Connexions (7 jours)</h3>
            {detail.sessions.length ? <table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse" }}><tbody>{detail.sessions.map((s, i) => <tr key={i} style={{ borderBottom: "1px solid #eee" }}><td>{dt(s.started_at)}</td><td>→ {t(s.ended_at || s.last_seen_at)}</td><td><b>{hm(s.active_seconds)}</b> actif</td><td style={{ color: "#888" }}>{s.ip}</td></tr>)}</tbody></table> : <p style={{ color: "#888" }}>Aucune connexion.</p>}
            <h3 style={{ fontSize: 16 }}>Comptes rendus de prestation</h3>
            {detail.reports.length ? detail.reports.map((r, i) => <div key={i} style={{ fontSize: 14, margin: "6px 0" }}><b>{dt(r.created_at)}</b>{r.ai_score != null ? ` · note IA ${r.ai_score}/100` : ""}<div style={{ whiteSpace: "pre-wrap" }}>{r.body}</div>{r.ai_feedback ? <div style={{ color: "#555", fontStyle: "italic" }}>💡 Coaching : {r.ai_feedback}</div> : null}</div>) : <p style={{ color: "#888" }}>Aucun rapport.</p>}
            <h3 style={{ fontSize: 16 }}>Journal d'activité</h3>
            <div style={{ maxHeight: 360, overflow: "auto", fontSize: 13 }}>{detail.activity.map((a, i) => <div key={i} style={{ borderBottom: "1px solid #f0f0f0", padding: "3px 0" }}>{dt(a.at)} · <b>{a.label}</b>{a.lead_id ? ` · fiche #${a.lead_id}` : ""}{a.detail && (a.detail as any).result ? ` · ${(a.detail as any).result}` : ""}{a.detail && (a.detail as any).note ? ` – ${(a.detail as any).note}` : ""}{a.detail && (a.detail as any).text ? ` – « ${String((a.detail as any).text).slice(0, 160)} »` : ""}</div>)}</div>
          </>}
        </div> : null}
      </section>;
    })}

    {oldCount ? <p style={{ margin: "8px 0" }}><button type="button" onClick={() => setShowOld(!showOld)} style={btn("#777")}>{showOld ? "Masquer les anciens" : `Voir les anciens (${oldCount})`}</button></p> : null}

    <form onSubmit={create} style={box}>
      <b>Créer un accès</b>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8, marginTop: 8 }}>
        <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Nom et prénom" style={input} />
        <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value, sections: ROLE_SECTIONS[e.target.value] || [] })} style={input}>{Object.entries(roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="Téléphone (facultatif)" style={input} />
        <input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="E-mail (facultatif)" style={input} />
        <label style={{ fontSize: 14 }}>Durée de l'accès (jours)<input type="number" value={form.days} onChange={e => setForm({ ...form, days: Number(e.target.value) })} style={{ ...input, width: "100%" }} /></label>
        <label style={{ fontSize: 14 }}>Ligne Ringover (facultatif)<input value={form.ringover_number} onChange={e => setForm({ ...form, ringover_number: e.target.value })} placeholder="+33…" style={{ ...input, width: "100%" }} /></label>
        <label style={{ fontSize: 14 }}>Fiches max par heure<input type="number" value={form.max_views} onChange={e => setForm({ ...form, max_views: Number(e.target.value) })} style={{ ...input, width: "100%" }} /></label>
        <label style={{ fontSize: 14, alignSelf: "end" }}><input type="checkbox" checked={form.can_see_numbers} onChange={e => setForm({ ...form, can_see_numbers: e.target.checked })} /> Voir les numéros en clair</label>
      </div>
      <div style={{ marginTop: 10, fontSize: 14 }}><b>Sections autorisées</b><div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", marginTop: 4 }}>{Object.entries(sections).map(([k, v]) => <label key={k}><input type="checkbox" checked={form.sections.includes(k)} onChange={e => setForm({ ...form, sections: e.target.checked ? [...form.sections, k] : form.sections.filter(x => x !== k) })} /> {v}</label>)}</div></div>
      <button style={{ ...btn("#f05a28"), marginTop: 10 }}>Créer l'accès et afficher le code</button>
      <p style={{ fontSize: 13, color: "#666" }}>Conseil : commencez par 7 jours et 20 prospects. Le code est personnel : une seule session à la fois, il est déconnecté si quelqu'un d'autre se connecte avec.</p>
    </form>
  </div></main>;
}

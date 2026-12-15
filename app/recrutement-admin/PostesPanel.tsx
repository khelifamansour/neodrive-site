"use client";
/* eslint-disable react/no-unescaped-entities */
import { useEffect, useState } from "react";
import s from "../planificateur/planif.module.css";
import { POSTES, POSTE_KEYS, isPoste } from "../../lib/hiring";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
type Call = (url: string, method: string, body: object) => Promise<Row>;
const API = "/api/candidatures/postes";
const STATUSES = ["ouvert", "à venir", "pourvu", "en pause"] as const;
const GROUPS: { status: string; label: string; color: string; bg: string; empty: string }[] = [
  { status: "ouvert", label: "🟢 Ouverts", color: "#15803d", bg: "#f0fdf4", empty: "Aucun poste ouvert." },
  { status: "à venir", label: "🗓 À venir", color: "#1d4ed8", bg: "#eff6ff", empty: "Aucun poste prévu." },
  { status: "pourvu", label: "✅ Pourvus", color: "#374151", bg: "#f8fafc", empty: "Aucun poste pourvu." },
  { status: "en pause", label: "⏸ En pause", color: "#92400e", bg: "#fffbeb", empty: "" },
];
const EMPTY = { title: "", poste_key: "", status: "ouvert", holder_member_id: "", holder_name: "", start_date: "", planned_for: "", salary_range: "", channel: "Emploitic", ad_until: "", note: "" };

const fmt = (d?: string | null) => d ? new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "";
const daysUntil = (d: string) => { const t = new Date(); t.setHours(12, 0, 0, 0); return Math.round((new Date(d + "T12:00:00").getTime() - t.getTime()) / 86400e3); };

/** Échéance de l'annonce : rouge si dépassée, orange si dans 3 jours ou moins. */
function AdBadge({ until }: { until?: string | null }) {
  if (!until) return null;
  const n = daysUntil(until);
  const warn = n < 0 ? { c: "#b91c1c", bg: "#fee2e2", t: `⚠️ annonce expirée depuis le ${fmt(until)}` } : n <= 3 ? { c: "#92400e", bg: "#fef3c7", t: `⚠️ annonce jusqu'au ${fmt(until)} (${n === 0 ? "aujourd'hui" : n === 1 ? "demain" : `dans ${n} jours`})` } : null;
  return warn ? <span style={{ color: warn.c, background: warn.bg, borderRadius: 999, padding: "1px 8px", fontWeight: 700 }}>{warn.t}</span> : <span>annonce jusqu'au {fmt(until)}</span>;
}

/** Tableau RH « Postes » : postes ouverts, à venir et pourvus ; ajout, modification, ordre. */
export default function PostesPanel({ call }: { call: Call }) {
  const [rows, setRows] = useState<Row[] | null>(null); const [counts, setCounts] = useState<Record<string, number>>({}); const [members, setMembers] = useState<Row[]>([]);
  const [msg, setMsg] = useState(""); const [edit, setEdit] = useState<number | "new" | null>(null); const [form, setForm] = useState<Row>(EMPTY); const [busy, setBusy] = useState(false);
  const load = () => call(API, "PUT", { action: "list" }).then(j => { setRows(j.positions); setCounts(j.counts || {}); setMembers(j.members || []); }).catch(e => setMsg((e as Error).message));
  useEffect(() => { load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startEdit = (p: Row | null) => { setMsg(""); if (!p) { setForm(EMPTY); setEdit("new"); return; } setForm(Object.fromEntries(Object.keys(EMPTY).map(k => [k, p[k] ?? ""]))); setEdit(p.id); };
  const save = async () => {
    setBusy(true);
    try {
      const patch = { ...form, holder_member_id: form.holder_member_id === "" ? null : Number(form.holder_member_id) };
      if (edit === "new") await call(API, "PUT", { action: "create", patch }); else await call(API, "PUT", { action: "update", id: edit, patch });
      setMsg(edit === "new" ? "✅ Poste ajouté" : "✅ Poste enregistré"); setEdit(null); await load();
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };
  const move = async (id: number, dir: "up" | "down") => { setBusy(true); try { await call(API, "PUT", { action: "move", id, dir }); await load(); } catch (e) { setMsg((e as Error).message); } setBusy(false); };
  const quickStatus = async (p: Row, status: string) => { setBusy(true); try { await call(API, "PUT", { action: "update", id: p.id, patch: { status } }); setMsg(`✅ ${p.title} : ${status}`); await load(); } catch (e) { setMsg((e as Error).message); } setBusy(false); };

  const f = (k: string) => ({ value: String(form[k] ?? ""), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm(x => ({ ...x, [k]: e.target.value })) });
  const lab: React.CSSProperties = { display: "grid", gap: 3, fontSize: 13, fontWeight: 600 };
  const editor = () => <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", background: "#f8fafc", border: "1px solid #e5e7eb", borderRadius: 12, padding: 12, marginTop: 8 }}>
    <label style={{ ...lab, gridColumn: "1 / -1" }}>Intitulé du poste *<input {...f("title")} maxLength={160} placeholder="Ex. Commercial closer n°3" /></label>
    <label style={lab}>Statut<select {...f("status")}>{STATUSES.map(x => <option key={x} value={x}>{x}</option>)}</select></label>
    <label style={lab}>Type de test candidat<select {...f("poste_key")}><option value="">— aucun —</option>{POSTE_KEYS.map(k => <option key={k} value={k}>{POSTES[k].short}</option>)}</select></label>
    <label style={lab}>Titulaire (équipe)<select value={String(form.holder_member_id ?? "")} onChange={e => { const m = members.find(x => String(x.id) === e.target.value); setForm(x => ({ ...x, holder_member_id: e.target.value, holder_name: m ? m.name : x.holder_name })); }}><option value="">— aucun —</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
    <label style={lab}>Nom du titulaire<input {...f("holder_name")} maxLength={120} /></label>
    <label style={lab}>Date de début<input type="date" {...f("start_date")} /></label>
    <label style={lab}>Prévu pour (si date à confirmer)<input {...f("planned_for")} maxLength={80} placeholder="Ex. janvier 2027" /></label>
    <label style={lab}>Rémunération (fourchette)<input {...f("salary_range")} maxLength={80} /></label>
    <label style={lab}>Canal<input {...f("channel")} maxLength={80} /></label>
    <label style={lab}>Annonce en ligne jusqu'au<input type="date" {...f("ad_until")} /></label>
    <label style={{ ...lab, gridColumn: "1 / -1" }}>Note<textarea rows={2} {...f("note")} maxLength={1000} /></label>
    <div style={{ display: "flex", gap: 8, gridColumn: "1 / -1" }}><button className={s.primary} disabled={busy || form.title.trim().length < 2} onClick={save}>{edit === "new" ? "Ajouter le poste" : "Enregistrer"}</button><button className={s.ghost} onClick={() => setEdit(null)}>Annuler</button></div>
  </div>;

  const card = (p: Row, i: number, list: Row[], g: typeof GROUPS[number]) => {
    const n = isPoste(p.poste_key) ? counts[p.poste_key] || 0 : null;
    const start = p.start_date ? `Début : ${fmt(p.start_date)}` : p.planned_for ? `${p.status === "pourvu" ? "Début à confirmer" : "Prévu"} : ${/^\d{4}-\d{2}-\d{2}$/.test(p.planned_for) ? fmt(p.planned_for) : p.planned_for}` : p.status === "pourvu" ? "Date de début à confirmer" : "";
    return <article key={p.id} style={{ background: "#fff", border: "1px solid #e5e7eb", borderLeft: `4px solid ${g.color}`, borderRadius: 12, padding: "10px 12px", display: "grid", gap: 4 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-start", justifyContent: "space-between" }}>
        <b style={{ fontSize: 15.5, lineHeight: 1.3 }}>{p.title}</b>
        <span style={{ display: "flex", gap: 2, flexShrink: 0 }}>
          <button className={s.ghost} style={{ padding: "1px 7px" }} title="Monter" disabled={busy || i === 0} onClick={() => move(p.id, "up")}>↑</button>
          <button className={s.ghost} style={{ padding: "1px 7px" }} title="Descendre" disabled={busy || i === list.length - 1} onClick={() => move(p.id, "down")}>↓</button>
          <button className={s.ghost} style={{ padding: "1px 7px" }} title="Modifier" onClick={() => edit === p.id ? setEdit(null) : startEdit(p)}>✏️</button>
        </span>
      </div>
      <div style={{ fontSize: 13.5 }}>
        {p.status === "pourvu" || p.holder_name ? <div>👤 <b>{p.holder_name || "Titulaire non renseigné"}</b></div> : null}
        {p.status !== "pourvu" && n != null ? <div>🧑‍💼 <b>{n}</b> candidat(s) en cours ({POSTES[p.poste_key as keyof typeof POSTES].short} : nouveau ou à appeler)</div> : null}
        {start ? <div>📅 {start}</div> : null}
        {p.salary_range ? <div>💶 {p.salary_range}</div> : null}
        {p.status !== "pourvu" && (p.channel || p.ad_until) ? <div>📣 {p.channel || "—"}{p.ad_until ? <> · <AdBadge until={p.ad_until} /></> : null}</div> : null}
        {p.status !== "pourvu" && isPoste(p.poste_key) ? <div style={{ color: "#6b7280" }}>🔗 Test candidat : <a href={`/candidature?poste=${p.poste_key}`} target="_blank" rel="noreferrer">/candidature?poste={p.poste_key}</a></div> : null}
        {p.note ? <div style={{ color: "#374151", whiteSpace: "pre-wrap", marginTop: 2 }}>📝 {p.note}</div> : null}
      </div>
      {p.status !== "pourvu" ? <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
        {p.status !== "ouvert" ? <button className={s.ghost} style={{ padding: "2px 8px", fontSize: 12.5 }} disabled={busy} onClick={() => quickStatus(p, "ouvert")}>Ouvrir</button> : null}
        <button className={s.ghost} style={{ padding: "2px 8px", fontSize: 12.5 }} disabled={busy} onClick={() => startEdit({ ...p, status: "pourvu" })}>Marquer pourvu…</button>
        {p.status !== "en pause" ? <button className={s.ghost} style={{ padding: "2px 8px", fontSize: 12.5 }} disabled={busy} onClick={() => quickStatus(p, "en pause")}>Pause</button> : null}
      </div> : null}
      {edit === p.id ? editor() : null}
    </article>;
  };

  return <section className={s.card}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <h2 style={{ margin: 0 }}>📋 Postes</h2>
      <button className={s.primary} onClick={() => edit === "new" ? setEdit(null) : startEdit(null)}>＋ Ajouter un poste</button>
    </div>
    <p className={s.muted} style={{ margin: "4px 0 0" }}>Vue d'ensemble de l'équipe : postes ouverts (avec le nombre de candidats en cours), postes prévus et postes pourvus. ✏️ pour modifier, ↑ ↓ pour l'ordre. Annonce Emploitic : alerte quand elle expire dans 3 jours ou moins.</p>
    {msg ? <p style={{ margin: "6px 0 0" }}><b>{msg}</b></p> : null}
    {edit === "new" ? editor() : null}
    {!rows ? <p className={s.muted}>Chargement…</p> : GROUPS.map(g => {
      const list = rows.filter(p => p.status === g.status);
      if (!list.length && g.status === "en pause") return null;
      return <div key={g.status} style={{ background: g.bg, borderRadius: 14, padding: "10px 12px", marginTop: 12 }}>
        <h3 style={{ margin: "0 0 8px", color: g.color, fontSize: 16 }}>{g.label} ({list.length})</h3>
        {list.length ? <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fill,minmax(270px,1fr))" }}>{list.map((p, i) => card(p, i, list, g))}</div> : <p className={s.muted} style={{ margin: 0 }}>{g.empty}</p>}
      </div>;
    })}
  </section>;
}

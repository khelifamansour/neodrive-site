"use client";
/* « 💳 Financements à suivre », en haut de l'espace : une prochaine action et une date par demande de crédit.
   Alertes non bloquantes : « Vos urgences du jour » à la première ouverture, puis bandeau orange tant qu'un dossier est en retard
   (il revient au bout de 2 h et ne se ferme qu'avec un motif). Rien n'est envoyé sans un clic. */
import { useCallback, useEffect, useState } from "react";

type Voie = { key: string; label: string; detail: string };
type Item = { id: number; prenom: string; nom: string; tel: string; email: boolean; ville: string; created_at: string; statut: string; situation: Record<string, string>; voie: Voie; action: string; due: string | null; late: boolean; test: boolean; dup: number; link_sent: string | null; link_opened: string | null; last: string };
type Data = { items: Item[]; late: number; done_today: number; results: { key: string; label: string }[]; fields: Record<string, [string, string][]>; contacts: { nom: string; detail: string; href: string }[]; read_only: boolean };

const C = { ink: "#1f1a17", mute: "#7a6a60", line: "#eadfd5", brand: "#f05a28", orange: "#d97706", ok: "#15803d", bad: "#b91c1c", soft: "#fff7f0" };
const btn: React.CSSProperties = { font: "inherit", fontWeight: 800, borderRadius: 12, border: `1px solid ${C.line}`, background: "#fff", color: C.ink, padding: "10px 13px", cursor: "pointer", textDecoration: "none", display: "inline-block" };
const field: React.CSSProperties = { font: "inherit", fontSize: 15, borderRadius: 12, border: `1px solid ${C.line}`, padding: "10px 12px", background: "#fff", width: "100%", boxSizing: "border-box" };
const day = (s: string) => new Date(s.length === 10 ? `${s}T12:00:00` : s).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
const store = (k: string, v?: string) => { try { if (v === undefined) return localStorage.getItem(k) || ""; localStorage.setItem(k, v); } catch { /* navigation privée */ } return ""; };
const TWO_HOURS = 2 * 3600e3;

async function call<T>(body: object): Promise<T> {
  const r = await fetch("/api/equipe/financement", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.ok === false) throw Object.assign(new Error(j.error || "Erreur"), { status: r.status });
  return j as T;
}

function FinCard({ it, data, onDone }: { it: Item; data: Data; onDone: () => Promise<void> }) {
  const [open, setOpen] = useState(false); const [result, setResult] = useState(""); const [note, setNote] = useState(""); const [sent, setSent] = useState(false);
  const [sit, setSit] = useState<Record<string, string>>(it.situation || {}); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const run = async (body: object, ok: string) => { setBusy(true); setErr(""); setMsg(""); try { await call({ ...body, id: it.id }); setMsg(ok); await onDone(); return true; } catch (e) { setErr(e instanceof Error ? e.message : "Erreur"); return false; } finally { setBusy(false); } };
  const save = async () => { if (await run({ action: "result", result, note, sent, situation: sit }, "✅ Enregistré, la prochaine date est fixée.")) { setOpen(false); setResult(""); setNote(""); } };
  const link = (channel: "sms" | "mail") => { if (window.confirm(`Le client vous a demandé le lien ? L'envoyer par ${channel === "sms" ? "SMS" : "e-mail"} à ${it.prenom}.`)) run({ action: "link", channel }, "✅ Lien envoyé."); };
  return <div style={{ background: "#fff", border: `1px solid ${C.line}`, borderLeft: `6px solid ${it.late ? C.orange : C.brand}`, borderRadius: 16, padding: 14, marginTop: 10 }}>
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 17, fontWeight: 900 }}>{it.test ? "🧪 ESSAI · " : ""}{it.prenom} {it.nom}</div>
        <div style={{ fontSize: 13, color: C.mute }}>{it.ville} · demandé le {day(it.created_at)}{it.dup > 1 ? ` · ${it.dup} demandes réunies` : ""}{it.link_opened ? " · a ouvert le lien" : it.link_sent ? ` · lien envoyé le ${day(it.link_sent)}` : ""}</div>
      </div>
      <a href={`tel:${it.tel.replace(/[^\d+]/g, "")}`} style={{ ...btn, background: C.brand, borderColor: C.brand, color: "#fff" }}>📞 {it.tel}</a>
    </div>
    <div style={{ marginTop: 8, fontWeight: 800, color: it.late ? C.orange : C.ink }}>➡️ {it.action}{it.late ? " · en retard" : it.due ? ` · prévu le ${day(it.due)}` : " · aujourd'hui"}</div>
    <div style={{ fontSize: 14, marginTop: 4 }}><b>Voie conseillée : {it.voie.label}.</b> <span style={{ color: C.mute }}>{it.voie.detail}</span></div>
    {it.last ? <div style={{ fontSize: 13, color: C.mute, marginTop: 4 }}>🗒 {it.last}</div> : null}
    {data.read_only ? null : <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
      <button style={{ ...btn, background: C.ink, borderColor: C.ink, color: "#fff" }} onClick={() => setOpen(!open)}>📝 Noter l&apos;appel</button>
      <button style={btn} disabled={busy} onClick={() => link("sms")}>📱 Envoyer le lien (SMS)</button>
      {it.email ? <button style={btn} disabled={busy} onClick={() => link("mail")}>✉️ Lien et contacts par mail</button> : null}
    </div>}
    {open ? <div style={{ marginTop: 10, background: C.soft, borderRadius: 14, padding: 12, display: "grid", gap: 8 }}>
      <select style={{ ...field, fontWeight: 800 }} value={result} onChange={e => setResult(e.target.value)} aria-label="Résultat de l'appel"><option value="">— Résultat de l&apos;appel (obligatoire) —</option>{data.results.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}</select>
      <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        {Object.entries(data.fields).map(([k, opts]) => <select key={k} style={field} value={sit[k] || ""} onChange={e => setSit({ ...sit, [k]: e.target.value })} aria-label={opts[0][1]}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>)}
      </div>
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 700, fontSize: 14 }}><input type="checkbox" checked={sent} onChange={e => setSent(e.target.checked)} />La demande est envoyée à l&apos;organisme</label>
      <textarea style={field} rows={2} maxLength={600} value={note} onChange={e => setNote(e.target.value)} placeholder="Ex. : en CDI, appelle la Macif demain" />
      <button style={{ ...btn, background: C.brand, borderColor: C.brand, color: "#fff" }} disabled={busy || !result || note.trim().length < 3} onClick={save}>{busy ? "Enregistrement…" : "💾 Enregistrer"}</button>
    </div> : null}
    {msg ? <div role="status" style={{ color: C.ok, fontWeight: 800, marginTop: 8 }}>{msg}</div> : null}
    {err ? <div role="alert" style={{ color: C.bad, fontWeight: 800, marginTop: 8 }}>⛔ {err}</div> : null}
  </div>;
}

export default function Financements() {
  const [data, setData] = useState<Data | null>(null); const [all, setAll] = useState(false);
  const [urgent, setUrgent] = useState(false); const [banner, setBanner] = useState(false); const [closing, setClosing] = useState(false); const [reason, setReason] = useState(""); const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      const j = await call<Data>({ action: "list" }); setData(j);
      const today = new Date().toLocaleDateString("fr-CA");
      if (j.items.some(i => !i.test) && !j.read_only && store("nd_fin_urg") !== today) setUrgent(true);
      setBanner(j.late > 0 && !j.read_only && Date.now() - Number(store("nd_fin_bandeau") || 0) > TWO_HOURS);
    } catch { /* pas la section financement : rien à montrer */ }
  }, []);
  useEffect(() => { load(); const it = setInterval(load, 600000); return () => clearInterval(it); }, [load]);
  if (!data) return null;
  const start = () => { store("nd_fin_urg", new Date().toLocaleDateString("fr-CA")); setUrgent(false); document.getElementById("financements")?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const closeBanner = async () => {
    setErr("");
    try { await call({ action: "banner_close", reason }); store("nd_fin_bandeau", String(Date.now())); setBanner(false); setClosing(false); setReason(""); }
    catch (e) { setErr(e instanceof Error ? e.message : "Erreur"); }
  };
  const shown = all ? data.items : data.items.slice(0, 4);
  return <>
    {urgent ? <div role="dialog" aria-modal="true" aria-label="Vos urgences du jour" style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(31,26,23,.6)", display: "grid", placeItems: "center", padding: 16 }}>
      <div style={{ background: "#fff", borderRadius: 20, padding: 20, width: "min(460px, 100%)", maxHeight: "86vh", overflow: "auto", color: C.ink }}>
        <div style={{ fontSize: 22, fontWeight: 900 }}>🚨 Vos urgences du jour</div>
        <p style={{ margin: "6px 0 10px", color: C.mute }}>Financements : {data.items.filter(i => !i.test).length} à faire aujourd&apos;hui{data.late ? `, dont ${data.late} en retard` : ""}.</p>
        {data.items.filter(i => !i.test).slice(0, 8).map(i => <div key={i.id} style={{ padding: "8px 0", borderTop: `1px solid ${C.line}` }}><b style={{ color: i.late ? C.orange : C.ink }}>{i.prenom} {i.nom}</b><div style={{ fontSize: 14, color: C.mute }}>{i.action}</div></div>)}
        <button onClick={start} style={{ ...btn, width: "100%", marginTop: 14, background: C.brand, borderColor: C.brand, color: "#fff", fontSize: 18, padding: 14 }}>Je commence</button>
      </div>
    </div> : null}
    {banner ? <div role="alert" style={{ position: "sticky", top: 0, zIndex: 40, background: C.orange, color: "#fff", borderRadius: 14, padding: "10px 12px", margin: "8px 0", fontWeight: 800 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
        <span>⚠️ {data.late} financement{data.late > 1 ? "s" : ""} en retard</span>
        <span style={{ display: "flex", gap: 8 }}><button style={btn} onClick={() => document.getElementById("financements")?.scrollIntoView({ behavior: "smooth", block: "start" })}>Voir</button><button style={btn} onClick={() => setClosing(!closing)}>Fermer</button></span>
      </div>
      {closing ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
        <input style={{ ...field, flex: "1 1 200px", width: "auto" }} value={reason} onChange={e => setReason(e.target.value)} placeholder="Pourquoi plus tard ? (obligatoire)" maxLength={200} />
        <button style={btn} disabled={reason.trim().length < 4} onClick={closeBanner}>Reporter de 2 h</button>
        {err ? <span style={{ width: "100%" }}>{err}</span> : null}
      </div> : null}
    </div> : null}
    <section id="financements" style={{ background: C.soft, border: `1px solid ${C.line}`, borderRadius: 18, padding: 14, margin: "10px 0", scrollMarginTop: 70, color: C.ink }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "baseline" }}>
        <div style={{ fontSize: 20, fontWeight: 900 }}>💳 Financements à suivre</div>
        <div style={{ fontSize: 14, color: C.mute }}>{data.done_today} traité{data.done_today > 1 ? "s" : ""} aujourd&apos;hui{data.late ? <b style={{ color: C.orange }}> · {data.late} en retard</b> : null}</div>
      </div>
      {shown.map(i => <FinCard key={i.id} it={i} data={data} onDone={load} />)}
      {!data.items.length ? <p style={{ margin: "10px 0 0", fontWeight: 800, color: C.ok }}>Tout est à jour, bravo !</p> : null}
      {data.items.length > 4 ? <button style={{ ...btn, width: "100%", marginTop: 10 }} onClick={() => setAll(!all)}>{all ? "Replier" : "Voir la suite du jour"}</button> : null}
      <details style={{ marginTop: 10 }}>
        <summary style={{ cursor: "pointer", fontWeight: 800 }}>📇 Contacts à donner au client</summary>
        {data.contacts.map(c => <div key={c.nom} style={{ fontSize: 14, marginTop: 6 }}><b>{c.nom}</b> : {c.href ? <a href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">{c.detail}</a> : c.detail}</div>)}
        <div style={{ fontSize: 14, marginTop: 6 }}><b>Trustiway</b> : seulement s&apos;il a des crédits en cours, avec son accord ; la direction transmet.</div>
      </details>
    </section>
  </>;
}

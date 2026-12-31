"use client";
import { useEffect, useState } from "react";
type Row = {
  id: string; created_at: string; prenom: string; nom: string; telephone: string; email: string; code_postal: string; ville: string;
  modele: string; confort: boolean; statut: string; relance_le: string | null; lien_envoye_at: string | null; lien_ouvert_at: string | null; demande_declaree_at: string | null;
  journal: { at: string; by: string; text: string }[]; link: string; sms: string;
};
const C = { bg: "#f6f4f0", ink: "#141414", mute: "#666", line: "#e5e0d8", brand: "#f05a28" };
const btn = (bg = C.ink): React.CSSProperties => ({ padding: "9px 13px", borderRadius: 10, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: 14, textDecoration: "none" });
const input: React.CSSProperties = { padding: 9, borderRadius: 10, border: "1px solid #d8d2c8", font: "inherit", fontSize: 15, boxSizing: "border-box" };
const tag = (bg: string): React.CSSProperties => ({ fontSize: 13, background: bg, borderRadius: 8, padding: "2px 8px", marginRight: 4, display: "inline-block" });
const day = (d?: string | null) => d ? new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" }) : "";
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
const wa = (r: Row) => { const n = r.telephone.replace(/\D/g, "").replace(/^00/, "").replace(/^0/, "33"); return `https://wa.me/${n}?text=${encodeURIComponent(r.sms)}`; };
/** Un appel est noté dès qu'un membre a écrit quelque chose dans le suivi. */
const called = (r: Row) => r.journal.some(j => !["Client", "Site"].includes(j.by) && !/^(Envoi |SMS non parti|Lien envoyé)/.test(j.text));

export default function Credit() {
  const [rows, setRows] = useState<Row[] | null>(null); const [statuts, setStatuts] = useState<string[]>([]);
  const [code, setCode] = useState(""); const [msg, setMsg] = useState(""); const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(""); const [filter, setFilter] = useState("à appeler"); const [text, setText] = useState("");
  const pc = () => { try { return sessionStorage.getItem("nd_pc") || ""; } catch { return ""; } };
  const api = async (body: object, passcode = pc()) => {
    const r = await fetch("/api/credit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode, ...body }) }).then(x => x.json()).catch(() => ({ ok: false, error: "Erreur réseau" }));
    if (!r.ok) throw new Error(r.error || "Erreur");
    return r;
  };
  const load = async (passcode = pc()) => {
    try { const j = await api({ action: "list" }, passcode); setRows(j.rows); setStatuts(j.statuts); setMsg(""); if (passcode) sessionStorage.setItem("nd_pc", passcode); }
    catch (e) { setMsg((e as Error).message); }
    finally { setReady(true); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (body: object, done = "✅ Enregistré") => { try { await api(body); await load(); setMsg(done); } catch (e) { setMsg((e as Error).message); } };
  const copy = async (t: string, done: string) => { try { await navigator.clipboard.writeText(t); setMsg(done); } catch { setMsg("Copie impossible sur cet appareil."); } };

  const page = (children: React.ReactNode) => <main style={{ background: C.bg, minHeight: "100vh", padding: "16px 12px 40px", fontFamily: "system-ui,-apple-system,Segoe UI,Arial,sans-serif", color: C.ink }}><div style={{ maxWidth: 760, margin: "0 auto" }}>
    <p style={{ margin: "0 0 6px" }}><a href="/organisation" style={{ color: C.brand, fontWeight: 700, textDecoration: "none" }}>← Organisation</a></p>{children}</div></main>;
  if (!ready) return page(<p>Chargement…</p>);
  if (!rows) return page(<form onSubmit={e => { e.preventDefault(); load(code.trim()); }} style={{ display: "grid", gap: 8, maxWidth: 340 }}>
    <h1 style={{ fontSize: 22 }}>💳 Demandes de crédit</h1>
    <input type="password" value={code} onChange={e => setCode(e.target.value)} placeholder="Code fondateur" style={input} />
    <button style={btn(C.brand)}>Ouvrir</button>
    <p style={{ fontSize: 14, color: C.mute }}>Membre de l’équipe : connectez-vous d’abord sur la page Organisation.</p>
    {msg ? <p>{msg}</p> : null}
  </form>);

  const closed = (r: Row) => ["vendu", "abandon", "refusé"].includes(r.statut);
  const due = (r: Row) => !!r.relance_le && r.relance_le <= today() && !closed(r);
  const groups: Record<string, (r: Row) => boolean> = {
    "à appeler": r => due(r) || (!closed(r) && !r.relance_le && !called(r)),
    "demande envoyée": r => ["demande envoyée", "accepté"].includes(r.statut),
    "en cours": r => !closed(r) && r.statut === "devis" && (called(r) || !!r.relance_le) && !due(r),
    "tous": () => true,
  };
  const shown = rows.filter(groups[filter]);

  return page(<>
    <h1 style={{ fontSize: 25, margin: "4px 0" }}>💳 Demandes de crédit</h1>
    <p style={{ color: C.mute, margin: "0 0 10px", fontSize: 14, lineHeight: 1.5 }}>Au téléphone : « Avez-vous reçu le lien ? Avez-vous envoyé votre demande ? » Confort seulement, montant à demander 6 500 €. Le client remplit seul : on ne remplit rien à sa place, on ne demande pas ses pièces, on ne promet ni taux ni accord. Notez chaque appel.</p>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>{Object.keys(groups).map(g => <button key={g} onClick={() => setFilter(g)} style={btn(filter === g ? C.brand : "#8b857c")}>{g} ({rows.filter(groups[g]).length})</button>)}</div>
    {msg ? <p role="status" style={{ position: "sticky", top: 6, background: "#fff", border: `1px solid ${C.line}`, borderRadius: 10, padding: 10, fontWeight: 700 }}>{msg}</p> : null}
    {!shown.length ? <p style={{ color: C.mute }}>Rien ici pour l’instant.</p> : null}
    {shown.map(r => { const isOpen = open === r.id; return <article key={r.id} style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 14, padding: 12, marginBottom: 10 }}>
      <button onClick={() => { setOpen(isOpen ? "" : r.id); setText(""); }} style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }}>
        <b style={{ fontSize: 17 }}>{r.prenom} {r.nom}</b> <span style={{ fontSize: 14, color: C.mute }}>{day(r.created_at)}</span>
        <div style={{ marginTop: 4 }}>
          {r.demande_declaree_at ? <span style={tag("#e7f6ec")}>✅ dit avoir envoyé</span> : r.lien_ouvert_at ? <span style={tag("#fff4d6")}>👀 a ouvert le lien</span> : <span style={tag("#f1f1f1")}>pas encore ouvert</span>}
          {!r.confort ? <span style={tag("#fde8e8")}>{r.modele.replace("NeoDrive ", "")} : comptant, crédit sur Confort seulement</span> : null}
          {due(r) ? <span style={tag("#fde8e8")}>⏰ à relancer</span> : null}
        </div>
        <div style={{ fontSize: 14, color: C.mute }}>{r.statut === "devis" ? "à suivre" : r.statut} · {r.ville || r.code_postal}</div>
      </button>
      <a href={`tel:${r.telephone}`} style={{ ...btn("#2e9e62"), display: "inline-block", marginTop: 8 }}>📞 {r.telephone}</a>
      {isOpen ? <div style={{ marginTop: 10, fontSize: 14.5 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={() => { if (window.confirm(`Envoyer à ${r.prenom} le SMS avec le lien de demande ?`)) act({ action: "sms", id: r.id }, "✅ SMS envoyé"); }} style={btn()}>SMS avec le lien</button>
          <a href={wa(r)} target="_blank" rel="noreferrer" style={btn("#1f7a50")}>WhatsApp</a>
          <button onClick={() => copy(r.link, "✅ Lien copié")} style={btn("#8b857c")}>Copier le lien</button>
        </div>
        <p style={{ margin: "6px 0 0", color: C.mute, fontSize: 13 }}>{r.email}{r.lien_envoye_at ? ` · lien envoyé le ${day(r.lien_envoye_at)}` : ""}{r.lien_ouvert_at ? ` · ouvert le ${day(r.lien_ouvert_at)}` : ""}</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 10 }}>
          <label>Statut <select value={r.statut} onChange={e => act({ action: "update", id: r.id, statut: e.target.value })} style={input}>{statuts.map(s => <option key={s} value={s}>{s === "devis" ? "à suivre" : s}</option>)}</select></label>
          <label>Relancer le <input type="date" value={r.relance_le || ""} onChange={e => act({ action: "update", id: r.id, relance_le: e.target.value })} style={input} /></label>
        </div>
        <form onSubmit={e => { e.preventDefault(); if (text.trim()) { act({ action: "update", id: r.id, note: text }); setText(""); } }} style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input value={text} onChange={e => setText(e.target.value)} placeholder="Note après l’appel" style={{ ...input, flex: 1 }} /><button style={btn(C.brand)}>Ajouter</button>
        </form>
        {r.journal.slice().reverse().map((j, i) => <div key={i} style={{ fontSize: 13, color: C.mute, marginTop: 4 }}>{day(j.at)} · {j.by} : {j.text}</div>)}
      </div> : null}
    </article>; })}
  </>);
}

"use client";
import { useEffect, useState } from "react";
import s from "./app.module.css";
import { api } from "./ui";

/** Journal logistique (fondateur) : chaque information reçue (transporteur, dépôt, client), avec résumé, note, prochaine action et captures comme preuve. */
type Entry = { id: number; event_at: string; reservation_id: number | null; client: string | null; partner: string | null; kind: string; title: string; summary: string | null; note: string | null; next_action: string | null; files: string[] };
const KIND: Record<string, { label: string; color: string }> = {
  devis: { label: "Devis", color: "#7c3aed" },
  client: { label: "Client", color: "#0f766e" },
  depot: { label: "Dépôt", color: "#b45309" },
  transport: { label: "Transport", color: "#1d4ed8" },
  probleme: { label: "Problème", color: "#dc2626" },
  decision: { label: "Décision", color: "#15803d" },
  info: { label: "Info", color: "#6b7280" },
};
const when = (d: string) => new Date(d).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function Journal() {
  const [rows, setRows] = useState<Entry[] | null>(null);
  const [filter, setFilter] = useState("");
  const [shots, setShots] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { let on = true; api<{ journal: Entry[] }>("journal").then(j => { if (on) setRows(j.journal); }).catch(() => { if (on) setRows([]); }); return () => { on = false; }; }, []);
  if (!rows || !rows.length) return null;
  const clients = [...new Set(rows.map(r => r.client).filter(Boolean))] as string[];
  const shown = filter ? rows.filter(r => r.client === filter) : rows;
  const openFile = async (id: number, i: number) => {
    const k = `${id}-${i}`;
    if (shots[k]) { setShots(x => { const y = { ...x }; delete y[k]; return y; }); return; }
    setBusy(k);
    try { const j = await api<{ url: string }>("journal_file", { id, index: i }); setShots(x => ({ ...x, [k]: j.url })); } catch (e) { alert((e as Error).message); } finally { setBusy(null); }
  };
  const editNote = async (r: Entry) => {
    const n = prompt("Note", r.note || ""); if (n === null) return;
    try { const j = await api<{ journal: Entry[] }>("journal_note", { id: r.id, note: n }); setRows(j.journal); } catch (e) { alert((e as Error).message); }
  };
  return <section className={s.card} style={{ padding: 14 }} aria-label="Journal logistique">
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
      <h2 style={{ margin: 0, fontSize: 19, fontWeight: 950 }}>🗂️ Journal logistique</h2>
      <span style={{ fontSize: 13, color: "#6b6259" }}>{rows.length} informations</span>
    </div>
    <p style={{ margin: "4px 0 10px", fontSize: 13, color: "#6b6259" }}>Chaque information reçue, avec la preuve. On décide ensuite.</p>
    <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 6 }}>
      {["", ...clients].map(c => <button key={c || "tous"} onClick={() => setFilter(c)} style={{ flexShrink: 0, border: "2px solid #15120f", background: filter === c ? "#15120f" : "#fff", color: filter === c ? "#fff" : "#15120f", borderRadius: 999, padding: "5px 10px", fontWeight: 800, fontSize: 12.5 }}>{c || "Tous"}</button>)}
    </div>
    {shown.map(r => {
      const k = KIND[r.kind] || KIND.info;
      return <div key={r.id} style={{ borderTop: "1px solid #efe8df", padding: "10px 0", display: "grid", gap: 6 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
          <span style={{ fontSize: 12.5, color: "#6b6259" }}>{when(r.event_at)}{r.client ? ` · ${r.client}` : ""}{r.partner ? ` · ${r.partner}` : ""}</span>
          <span style={{ flexShrink: 0, fontSize: 11.5, fontWeight: 900, color: "#fff", background: k.color, borderRadius: 999, padding: "3px 8px" }}>{k.label}</span>
        </div>
        <strong style={{ fontSize: 15 }}>{r.title}</strong>
        {r.summary && <div style={{ fontSize: 13.5, whiteSpace: "pre-line" }}>{r.summary}</div>}
        {r.next_action && <div style={{ fontSize: 13, background: "#ecfdf5", borderRadius: 10, padding: "6px 9px" }}>➡️ {r.next_action}</div>}
        {r.note && <div style={{ fontSize: 13, background: "#fff7ed", borderRadius: 10, padding: "6px 9px", whiteSpace: "pre-line" }}>📝 {r.note}</div>}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {r.files.map((f, i) => <button key={i} onClick={() => openFile(r.id, i)} style={{ border: "2px solid #15120f", background: "#fff", borderRadius: 999, padding: "5px 10px", fontWeight: 800, fontSize: 12.5 }}>{busy === `${r.id}-${i}` ? "…" : shots[`${r.id}-${i}`] ? "Masquer" : "📎 Preuve"} {r.files.length > 1 ? i + 1 : ""}</button>)}
          <button onClick={() => editNote(r)} style={{ border: "2px solid #15120f", background: "#fff", borderRadius: 999, padding: "5px 10px", fontWeight: 800, fontSize: 12.5 }}>📝 Note</button>
        </div>
        {r.files.map((_, i) => shots[`${r.id}-${i}`] && <img key={i} src={shots[`${r.id}-${i}`]} alt={`Preuve ${i + 1}`} style={{ width: "100%", maxWidth: 420, borderRadius: 10, border: "1px solid #efe8df" }} />)}
      </div>;
    })}
  </section>;
}

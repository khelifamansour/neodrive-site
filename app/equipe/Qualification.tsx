"use client";
import { useState } from "react";
import { QUALIF_FIELDS, type Qualif } from "../../lib/lead-qualif";

/** « 🧩 En 10 secondes » : une touche par ligne, enregistrée tout de suite (retoucher pour effacer). */
export default function Qualification({ api, leadId, value, onSaved }: { api: (body: object) => Promise<any>; leadId: number; value: Qualif; onSaved: (q: Qualif, rappel: string | null) => void }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const [busy, setBusy] = useState(""); const [err, setErr] = useState("");
  const pick = async (field: string, v: string) => {
    const current = (value as Record<string, unknown>)[field];
    const next = current === v ? "" : v;
    setBusy(`${field}:${v}`); setErr("");
    try { const j = await api({ action: "qualif", id: leadId, field, value: next }); onSaved(j.qualif, j.rappel ?? null); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(""); }
  };
  return <div style={{ background: "#fff", border: "1px solid #eadfd3", borderRadius: 16, padding: "12px 14px", margin: "10px 0" }}>
    <div style={{ fontWeight: 900, fontSize: 17 }}>🧩 Le client, en 10 secondes</div>
    <div style={{ color: "#77706a", fontSize: 13, marginBottom: 6 }}>Une touche par ligne, seulement ce qu&apos;il a dit. Enregistré tout de suite.</div>
    {QUALIF_FIELDS.map(f => <div key={f.key} style={{ margin: "8px 0" }}>
      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{f.label}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {f.options.map(([v, l]) => {
          const on = (value as Record<string, unknown>)[f.key] === v;
          return <button key={v} type="button" aria-pressed={on} disabled={!!busy} onClick={() => pick(f.key, v)} style={{ border: `1px solid ${on ? "#e8592a" : "#ddd5cb"}`, background: on ? "#e8592a" : "#faf8f5", color: on ? "#fff" : "#2b2622", borderRadius: 999, padding: "9px 13px", minHeight: 40, fontWeight: 700, fontSize: 14, cursor: "pointer", opacity: busy === `${f.key}:${v}` ? 0.5 : 1 }}>{l}</button>;
        })}
      </div>
    </div>)}
    {value.non_solvable ? <p style={{ background: "#fffbeb", borderRadius: 10, padding: "8px 10px", fontSize: 14, margin: "8px 0 0" }}>Sorti de votre liste d&apos;appels : un e-mail lui sera envoyé automatiquement dans 3 mois puis 6 mois. Touchez « Oui » au budget pour le remettre.</p> : null}
    {err ? <p role="alert" style={{ color: "#b42318", fontWeight: 700, margin: "8px 0 0" }}>⚠️ {err}</p> : null}
  </div>;
}

"use client";
import { useState } from "react";

/* Compte rendu de prestation (5 minutes) : écran d'ouverture (« matin », sur le jour ouvré précédent) ou envoi du soir (sur aujourd'hui), puis « coaching du jour » (IA). */
type Api = (body: object) => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export type CrStatus = { today: string; prev: string; prevDone: boolean; todayDone: boolean; workday: boolean; concerned: boolean; required: boolean };

const C = { line: "#e5e0d8", ink: "#141414", mute: "#6b6b6b", brand: "#f05a28", ok: "#15803d", bad: "#b91c1c" };
const box: React.CSSProperties = { background: "#fff", border: `1px solid ${C.line}`, borderRadius: 14, padding: 14, margin: "10px 0" };
const btn = (bg = C.ink): React.CSSProperties => ({ padding: "10px 14px", borderRadius: 10, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit" });
const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 10, border: `1px solid ${C.line}`, font: "inherit", background: "#fff" };
const MIN = { done: 80, objectives: 40, improve: 20 };

/** « hier » si le jour ouvré précédent est la veille, sinon le jour de la semaine (« vendredi »). */
function prevLabel(prev: string, today: string) {
  const d = (s: string) => new Date(`${s}T12:00:00Z`);
  return Math.round((d(today).getTime() - d(prev).getTime()) / 86400e3) === 1 ? "hier" : d(prev).toLocaleDateString("fr-FR", { weekday: "long", timeZone: "UTC" });
}

export default function CompteRendu({ api, kind, status, onFinished, onCancel }: { api: Api; kind: "matin" | "soir"; status?: CrStatus | null; onFinished: () => void; onCancel?: () => void }) {
  const [f, setF] = useState({ done: "", objectives: "", improve: "", question: "" });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [res, setRes] = useState<{ coaching: { conseil: string; module: string | null } | null } | null>(null);
  const when = kind === "soir" ? "aujourd’hui" : status ? prevLabel(status.prev, status.today) : "hier";
  const fields: [keyof typeof f, string, string, number][] = [
    ["done", `Ce que j’ai fait ${when}`, "Appels passés et résultats, clients prometteurs, devis, réservations, relances, dossiers avancés…", MIN.done],
    ["objectives", `Mes objectifs ${kind === "soir" ? "pour demain" : "aujourd’hui"}`, "Ex. : rappeler les 5 clients chauds, finir les nouveaux arrivés, envoyer 2 devis…", MIN.objectives],
    ["improve", "Ce qui n’a pas marché / ce que je veux améliorer", "Une objection difficile, un outil qui bloque, un point à travailler…", MIN.improve],
    ["question", "Une question pour Mansour (facultatif)", "Votre question…", 0],
  ];
  const ok = fields.every(([k, , , n]) => f[k].trim().length >= n);
  const send = async () => {
    setBusy(true); setErr("");
    try { const j = await api({ action: "cr_submit", kind, ...f }); setRes({ coaching: j.coaching || null }); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  if (res) return <div style={{ ...box, borderColor: "#bfe3c8", background: "#f3fbf5" }}>
    <b style={{ fontSize: 18 }}>✅ Compte rendu envoyé. Merci !</b>
    {res.coaching ? <div style={{ marginTop: 10 }}>
      <b>💡 Coaching du jour</b>
      <p style={{ margin: "6px 0", whiteSpace: "pre-wrap" }}>{res.coaching.conseil}</p>
      {res.coaching.module ? <p style={{ margin: "6px 0", fontSize: 14 }}>🎓 Micro-formation conseillée : <b>{res.coaching.module}</b> · <a href="/academy" style={{ color: C.brand, fontWeight: 700 }}>ouvrir la NeoDrive Academy</a></p> : null}
    </div> : <p style={{ color: C.mute, fontSize: 14 }}>Mansour le lira ; le coaching du jour n’a pas pu être préparé cette fois.</p>}
    <button onClick={onFinished} style={{ ...btn(C.brand), marginTop: 6 }}>{kind === "matin" ? "Accéder à mon espace →" : "Fermer"}</button>
  </div>;

  return <div style={{ ...box, borderColor: "#f8c8b0", background: "#fffaf6" }}>
    <b style={{ fontSize: 18 }}>📝 Compte rendu de prestation{kind === "soir" ? " du jour" : ""}</b>
    <p style={{ color: C.mute, fontSize: 14, margin: "4px 0 10px" }}>{kind === "matin"
      ? `5 minutes avant d’ouvrir votre espace : le compte rendu de ${when === "hier" ? "la journée d’hier" : when} fait partie de la prestation livrée. Vous pouvez aussi l’envoyer le soir même depuis « Messages et rapports » : il ne vous sera alors plus demandé le lendemain.`
      : "Un compte rendu par jour : envoyé ce soir, il ne vous sera pas redemandé demain à l’ouverture de l’espace."}</p>
    {fields.map(([k, label, ph, n]) => <label key={k} style={{ display: "block", margin: "10px 0" }}>
      <span style={{ fontWeight: 700 }}>{label}</span>
      <textarea value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} rows={k === "done" ? 5 : 3} placeholder={ph} style={{ ...input, marginTop: 4 }} />
      {n ? <span style={{ fontSize: 12, color: f[k].trim().length >= n ? C.ok : C.mute }}>{f[k].trim().length} / {n} caractères minimum</span> : null}
    </label>)}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <button onClick={send} disabled={busy || !ok} style={btn(C.brand)}>{busy ? "Envoi et coaching du jour…" : "Envoyer mon compte rendu"}</button>
      {onCancel ? <button onClick={onCancel} style={btn("#777")}>Annuler</button> : null}
    </div>
    {err ? <p style={{ color: C.bad, margin: "6px 0 0" }}>{err}</p> : null}
  </div>;
}

"use client";
import { useState } from "react";

/* Compte rendu de prestation (5 minutes) : écran d'ouverture (« matin », sur le jour ouvré précédent) ou envoi du soir (sur aujourd'hui), puis « coaching du jour » (IA). */
type Api = (body: object) => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export type CrStatus = { today: string; prev: string; prevDone: boolean; todayDone: boolean; workday: boolean; concerned: boolean; required: boolean };

import { W, warmBtn, warmCard, warmGhost, warmInput, warmOk, warmPill, warmTitle } from "./warm";
const MIN = { done: 80, objectives: 40, improve: 20 };

/** « hier » si le jour ouvré précédent est la veille, sinon le jour de la semaine (« vendredi »). */
function prevLabel(prev: string, today: string) {
  const d = (s: string) => new Date(`${s}T12:00:00Z`);
  return Math.round((d(today).getTime() - d(prev).getTime()) / 86400e3) === 1 ? "hier" : d(prev).toLocaleDateString("fr-FR", { weekday: "long", timeZone: "UTC" });
}

export default function CompteRendu({ api, kind, status, onFinished, onCancel }: { api: Api; kind: "matin" | "soir"; status?: CrStatus | null; onFinished: () => void; onCancel?: () => void }) {
  const [f, setF] = useState({ done: "", objectives: "", improve: "", question: "", suggestion: "" });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [res, setRes] = useState<{ coaching: { conseil: string; module: string | null } | null } | null>(null);
  const when = kind === "soir" ? "aujourd’hui" : status ? prevLabel(status.prev, status.today) : "hier";
  const fields: [keyof typeof f, string, string, number][] = [
    ["done", `Ce que j’ai fait ${when}`, "Appels passés et résultats, clients prometteurs, devis, réservations, relances, dossiers avancés…", MIN.done],
    ["objectives", `Mes objectifs ${kind === "soir" ? "pour demain" : "aujourd’hui"}`, "Ex. : rappeler les 5 clients chauds, finir les nouveaux arrivés, envoyer 2 devis…", MIN.objectives],
    ["improve", "Ce qui n’a pas marché / ce que je veux améliorer", "Une objection difficile, un outil qui bloque, un point à travailler…", MIN.improve],
    ["question", "Une question pour Mansour (facultatif)", "Votre question…", 0],
    ["suggestion", "💡 Suggestions pour améliorer la plateforme / le CRM (facultatif)", "Un bouton qui manque, un filtre utile, quelque chose de lent ou de confus…", 0],
  ];
  const ok = fields.every(([k, , , n]) => f[k].trim().length >= n);
  const send = async () => {
    setBusy(true); setErr("");
    try { const j = await api({ action: "cr_submit", kind, ...f }); setRes({ coaching: j.coaching || null }); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  if (res) return <div style={warmOk}>
    <div style={warmTitle}>✅ Compte rendu envoyé. Merci !</div>
    {res.coaching ? <div style={{ marginTop: 12, background: "linear-gradient(135deg, #fff3e6, #ffffff)", border: `1px solid ${W.line}`, borderRadius: 14, padding: 12 }}>
      <span style={warmPill}>💡 Coaching du jour</span>
      <p style={{ margin: "8px 0 4px", whiteSpace: "pre-wrap", lineHeight: 1.5, color: W.ink }}>{res.coaching.conseil}</p>
      {res.coaching.module ? <p style={{ margin: "6px 0 0", fontSize: 14 }}>🎓 Micro-formation conseillée : <b>{res.coaching.module}</b> · <a href="/academy" style={{ color: W.brand, fontWeight: 800 }}>ouvrir la NeoDrive Academy</a></p> : null}
    </div> : <p style={{ color: W.mute, fontSize: 14 }}>Mansour le lira ; le coaching du jour n’a pas pu être préparé cette fois.</p>}
    <button onClick={onFinished} style={{ ...warmBtn, marginTop: 12 }}>{kind === "matin" ? "Accéder à mon espace →" : "Fermer"}</button>
  </div>;

  return <div style={{ ...warmCard, padding: "18px 16px" }}>
    <div style={warmTitle}>📝 Compte rendu de prestation{kind === "soir" ? " du jour" : ""} <span style={warmPill}>5 min</span></div>
    <p style={{ color: W.mute, fontSize: 14, margin: "6px 0 12px", lineHeight: 1.45 }}>{kind === "matin"
      ? `Avant d’ouvrir votre espace : le compte rendu de ${when === "hier" ? "la journée d’hier" : when} fait partie de la prestation livrée. Vous pouvez aussi l’envoyer le soir même depuis « Messages et rapports » : il ne vous sera alors plus demandé le lendemain.`
      : "Un compte rendu par jour : envoyé ce soir, il ne vous sera pas redemandé demain à l’ouverture de l’espace."}</p>
    {fields.map(([k, label, ph, n]) => { const len = f[k].trim().length; return <label key={k} style={{ display: "block", margin: "12px 0", background: "#fff", borderRadius: 14, padding: "10px 12px", border: `1px solid ${W.line}` }}>
      <span style={{ fontWeight: 800, color: W.ink }}>{label}</span>
      <textarea value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} rows={k === "done" ? 5 : 3} placeholder={ph} style={{ ...warmInput, marginTop: 6 }} />
      {n ? <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}><div style={{ flex: 1, height: 5, background: "#f6e6da", borderRadius: 99 }}><div style={{ height: 5, width: `${Math.min(100, Math.round(len / n * 100))}%`, background: len >= n ? W.ok : `linear-gradient(90deg, ${W.amber}, ${W.brand})`, borderRadius: 99, transition: "width .2s" }} /></div><span style={{ fontSize: 12, color: len >= n ? W.ok : W.mute, whiteSpace: "nowrap" }}>{len >= n ? "✓" : `${len} / ${n}`}</span></div> : <span style={{ fontSize: 12, color: W.mute }}>facultatif</span>}
    </label>; })}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
      <button onClick={send} disabled={busy || !ok} style={{ ...warmBtn, opacity: busy || !ok ? 0.55 : 1 }}>{busy ? "Envoi et coaching du jour…" : "Envoyer mon compte rendu"}</button>
      {onCancel ? <button onClick={onCancel} style={warmGhost}>Annuler</button> : null}
    </div>
    {err ? <p style={{ color: W.bad, margin: "8px 0 0" }}>{err}</p> : null}
  </div>;
}

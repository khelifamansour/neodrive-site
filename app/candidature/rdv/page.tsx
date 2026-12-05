"use client";
/* eslint-disable react/no-unescaped-entities */
import { useEffect, useMemo, useRef, useState } from "react";

const PERIODS = ["10 h – 12 h", "14 h – 16 h", "16 h – 18 h"];
const box: React.CSSProperties = { maxWidth: 560, margin: "0 auto", padding: "28px 16px 60px", fontFamily: "Arial, sans-serif", color: "#111", lineHeight: 1.5 };

/** Choix de 2 ou 3 créneaux d'appel (heure française) par un candidat retenu. Lien signé reçu par SMS ou e-mail. */
export default function RdvPage() {
  const t = useRef(""); const [info, setInfo] = useState<{ first: string; poste: string; slots: string[]; closed: boolean } | null>(null);
  const [pick, setPick] = useState<string[]>([]); const [note, setNote] = useState(""); const [state, setState] = useState<"load" | "idle" | "send" | "done" | "err">("load"); const [err, setErr] = useState("");
  const days = useMemo(() => { const out: string[] = []; const d = new Date(); for (let i = 1; out.length < 6 && i < 12; i++) { const x = new Date(d.getTime() + i * 86400000); if (x.getDay() === 0) continue; out.push(x.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" })); } return out; }, []);
  useEffect(() => {
    const tok = new URLSearchParams(window.location.search).get("t") || ""; t.current = tok;
    fetch("/api/candidatures/rdv", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "get", t: tok }) }).then(r => r.json()).then(j => { if (!j.ok) { setErr(j.error || "Lien invalide."); setState("err"); return; } setInfo(j); setPick(j.slots || []); setState("idle"); }).catch(() => { setErr("Connexion impossible, réessayez."); setState("err"); });
  }, []);
  const toggle = (v: string) => setPick(p => p.includes(v) ? p.filter(x => x !== v) : p.length >= 3 ? p : [...p, v]);
  const save = async () => {
    setState("send"); setErr("");
    const r = await fetch("/api/candidatures/rdv", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save", t: t.current, slots: pick, note }) }).then(r => r.json()).catch(() => ({ ok: false, error: "Connexion impossible, réessayez." }));
    if (!r.ok) { setErr(r.error || "Erreur"); setState("idle"); return; } setState("done");
  };
  if (state === "load") return <main style={box}><p>Chargement…</p></main>;
  if (state === "err" || !info) return <main style={box}><h1>NeoDrive – recrutement</h1><p>{err}</p></main>;
  if (info.closed) return <main style={box}><h1>NeoDrive – recrutement</h1><p>Merci pour votre candidature. Ce lien n'est plus actif.</p></main>;
  if (state === "done") return <main style={box}><h1>Merci {info.first} !</h1><p>Vos créneaux sont bien enregistrés : <b>{pick.join(" · ")}</b>.</p><p>Nous vous appellerons sur l'un d'eux (heure française). À très bientôt,<br />L'équipe NeoDrive</p></main>;
  return <main style={box}>
    <h1 style={{ fontSize: 24 }}>Bonjour {info.first} 👋</h1>
    <p>Vos résultats pour la mission <b>{info.poste}</b> sont très bons : nous aimerions échanger <b>15 minutes</b> avec vous par téléphone.</p>
    <p>Choisissez <b>2 ou 3 créneaux</b> qui vous conviennent (<b>heure française</b>, soit la même heure qu'en Algérie en hiver, une heure de plus en été) :</p>
    <div style={{ display: "grid", gap: 10 }}>{days.map(d => <div key={d} style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 10 }}>
      <b style={{ textTransform: "capitalize" }}>{d}</b>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 6 }}>{PERIODS.map(p => { const v = `${d} ${p}`; const on = pick.includes(v); return <button key={p} type="button" onClick={() => toggle(v)} style={{ padding: "8px 12px", borderRadius: 999, border: on ? "2px solid #f05a28" : "1px solid #d1d5db", background: on ? "#fff1eb" : "#fff", fontWeight: on ? 700 : 400, cursor: "pointer" }}>{p}</button>; })}</div>
    </div>)}</div>
    <p style={{ marginTop: 16 }}>Un mot pour nous (facultatif) :</p>
    <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} maxLength={400} style={{ width: "100%", borderRadius: 10, border: "1px solid #d1d5db", padding: 10, fontSize: 15 }} placeholder="Ex. : je suis plus disponible le matin." />
    {err ? <p style={{ color: "#b91c1c" }}>{err}</p> : null}
    <button type="button" disabled={!pick.length || state === "send"} onClick={save} style={{ marginTop: 12, width: "100%", padding: "14px 18px", borderRadius: 12, border: 0, background: "#f05a28", color: "#fff", fontWeight: 700, fontSize: 16, opacity: pick.length ? 1 : 0.5 }}>{state === "send" ? "Envoi…" : `Valider ${pick.length ? `(${pick.length} créneau${pick.length > 1 ? "x" : ""})` : ""}`}</button>
    <p style={{ color: "#6b7280", fontSize: 13, marginTop: 16 }}>L'équipe NeoDrive</p>
  </main>;
}

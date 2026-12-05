"use client";
import { useState } from "react";

/** Formulaire « Je veux être rappelé » : un geste, moment préféré et question facultatifs, sans rendez-vous fixe. */
const C = { orange: "#f05a28", mute: "#666", line: "#e5e0d8" };
const MOMENTS = [
  { k: "matin", label: "Le matin" },
  { k: "apresmidi", label: "L'après-midi" },
  { k: "soir", label: "En soirée" },
] as const;
const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: "12px", fontSize: 16, border: `1px solid ${C.line}`, borderRadius: 10, background: "#fff", marginTop: 6 };
const chip = (on: boolean): React.CSSProperties => ({ padding: "10px 14px", borderRadius: 999, border: `1px solid ${on ? C.orange : C.line}`, background: on ? "#fff1ea" : "#fff", color: on ? "#b4410f" : "#222", fontWeight: 700, fontSize: 15, cursor: "pointer" });

export type CallbackPrefill = { nom?: string; phone?: string; ville?: string; code_postal?: string; modele?: string; devis?: string };

export default function CallbackForm({ token, prefill, askContact, source }: { token?: string; prefill?: CallbackPrefill; askContact?: boolean; source?: "site_rappel" | "site_prix_livre" }) {
  const [moment, setMoment] = useState<string>("");
  const [question, setQuestion] = useState("");
  const [nom, setNom] = useState(prefill?.nom || "");
  const [phone, setPhone] = useState(prefill?.phone || "");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const body = token ? { l: token, phone, nom, moment: moment || "indifferent", question, website } : { ...prefill, source, nom, phone, moment: moment || "indifferent", question, website };
      const r = await fetch("/api/crm/rappel-client", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau, réessayez." }));
      if (!j.ok) throw new Error(j.error || "Erreur, réessayez.");
      setDone(true);
    } catch (e) { setErr(e instanceof Error ? e.message : "Erreur, réessayez."); } finally { setBusy(false); }
  };

  if (done) return <div style={{ background: "#ecfdf3", border: "1px solid #abefc6", borderRadius: 14, padding: 16 }}>
    <p style={{ margin: 0, fontWeight: 800, fontSize: 18, color: "#067647" }}>✅ C'est noté, nous vous rappelons{moment ? ` ${MOMENTS.find(m => m.k === moment)?.label.toLowerCase()}` : ""}.</p>
    <p style={{ margin: "6px 0 0", color: "#344054", lineHeight: 1.45 }}>Nous sommes souvent sur la route pour livrer nos clients : si nous ne décrochons pas tout de suite, nous vous rappelons dès que possible. Rien d'autre à faire de votre côté.</p>
  </div>;

  return <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
    {askContact ? <>
      <label style={{ fontWeight: 700 }}>Votre numéro de téléphone<input type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={e => setPhone(e.target.value)} placeholder="06 12 34 56 78" style={input} /></label>
      <label style={{ fontWeight: 700 }}>Votre nom <span style={{ color: C.mute, fontWeight: 400 }}>(facultatif)</span><input autoComplete="name" value={nom} onChange={e => setNom(e.target.value)} style={input} /></label>
    </> : null}
    <div><b>Quand préférez-vous être rappelé ?</b> <span style={{ color: C.mute }}>(facultatif)</span>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>{MOMENTS.map(m => <button type="button" key={m.k} onClick={() => setMoment(moment === m.k ? "" : m.k)} style={chip(moment === m.k)} aria-pressed={moment === m.k}>{m.label}</button>)}</div>
    </div>
    <label style={{ fontWeight: 700 }}>Une question ? <span style={{ color: C.mute, fontWeight: 400 }}>(facultatif)</span><textarea value={question} onChange={e => setQuestion(e.target.value)} maxLength={300} rows={2} placeholder="Ex. délai de livraison, financement, couleur…" style={{ ...input, fontFamily: "inherit" }} /></label>
    <input tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} name="website" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1, opacity: 0 }} />
    <button disabled={busy} style={{ padding: 16, borderRadius: 12, border: 0, background: C.orange, color: "#fff", fontWeight: 800, fontSize: 18, cursor: "pointer" }}>{busy ? "Envoi…" : "📞 Je veux être rappelé"}</button>
    {err ? <p style={{ color: "#b91c1c", margin: 0 }}>{err}</p> : null}
    <p style={{ color: C.mute, fontSize: 13, margin: 0 }}>Pas de rendez-vous à prendre : un conseiller NeoDrive vous rappelle. Vos coordonnées servent uniquement à traiter votre demande.</p>
  </form>;
}

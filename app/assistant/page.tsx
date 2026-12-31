"use client";
import { useRef, useState } from "react";

const C = { bg: "#f6f4f0", ink: "#141414", mute: "#666", line: "#e5e0d8", brand: "#f05a28" };
const btn = (bg = C.ink): React.CSSProperties => ({ padding: "11px 14px", borderRadius: 11, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: 15, textDecoration: "none" });
const area: React.CSSProperties = { width: "100%", padding: 11, borderRadius: 11, border: "1px solid #d8d2c8", font: "inherit", fontSize: 16, boxSizing: "border-box" };
const KINDS: [string, string][] = [["whatsapp", "WhatsApp"], ["sms", "SMS"], ["email", "E-mail"], ["vocal", "Vocal"], ["libre", "Autre"]];

export default function Assistant() {
  const [kind, setKind] = useState("whatsapp"); const [received, setReceived] = useState(""); const [ask, setAsk] = useState("");
  const [text, setText] = useState(""); const [change, setChange] = useState(""); const [busy, setBusy] = useState(""); const [msg, setMsg] = useState("");
  const [recording, setRecording] = useState(false); const [audio, setAudio] = useState(""); const [code, setCode] = useState(""); const [needCode, setNeedCode] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const pc = () => { try { return sessionStorage.getItem("nd_pc") || ""; } catch { return ""; } };

  const call = async (init: RequestInit) => {
    const res = await fetch("/api/assistant", { method: "POST", ...init });
    const j = await res.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
    if (res.status === 401) setNeedCode(true);
    if (!j.ok) throw new Error(j.error || "Erreur");
    return j;
  };
  const json = (body: object) => call({ headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: pc(), ...body }) });

  const write = async (correction?: string) => {
    setBusy("Rédaction…"); setMsg(""); setAudio("");
    try { const j = await json({ action: "write", kind, received, ask: correction || ask, previous: correction ? text : "" }); setText(j.text); setChange(""); }
    catch (e) { setMsg((e as Error).message); }
    finally { setBusy(""); }
  };
  const dictate = async () => {
    if (recording) return rec.current?.stop();
    setMsg("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = []; const r = new MediaRecorder(stream); rec.current = r;
      r.ondataavailable = e => chunks.push(e.data);
      r.onstop = async () => {
        stream.getTracks().forEach(t => t.stop()); setRecording(false); setBusy("Écoute de votre vocal…");
        try {
          const fd = new FormData(); fd.append("passcode", pc()); fd.append("audio", new Blob(chunks, { type: r.mimeType }));
          const j = await call({ body: fd }); setAsk(a => (a ? a + " " : "") + j.text);
        } catch (e) { setMsg((e as Error).message); }
        finally { setBusy(""); }
      };
      r.start(); setRecording(true);
      setTimeout(() => { if (r.state === "recording") r.stop(); }, 120000);
    } catch { setMsg("Autorisez le micro pour dicter."); }
  };
  const speak = async (voice: string) => {
    setBusy("Création du vocal…"); setMsg("");
    try { const j = await json({ action: "speak", text, voice }); setAudio("data:audio/mpeg;base64," + j.audio); }
    catch (e) { setMsg((e as Error).message); }
    finally { setBusy(""); }
  };
  const share = async () => {
    try {
      const file = new File([await (await fetch(audio)).blob()], "vocal-neodrive.mp3", { type: "audio/mpeg" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = document.createElement("a"); a.href = audio; a.download = file.name; a.click(); }
    } catch { /* partage annulé */ }
  };
  const subject = kind === "email" ? (text.match(/^Objet\s*:\s*(.*)$/m)?.[1] || "") : "";
  const bodyText = kind === "email" ? text.replace(/^Objet\s*:.*\n+/m, "") : text;

  return <main style={{ background: C.bg, minHeight: "100vh", padding: "16px 12px 40px", fontFamily: "system-ui,-apple-system,Segoe UI,Arial,sans-serif", color: C.ink }}><div style={{ maxWidth: 640, margin: "0 auto" }}>
    <p style={{ margin: "0 0 6px" }}><a href="/organisation" style={{ color: C.brand, fontWeight: 700, textDecoration: "none" }}>← Organisation</a></p>
    <h1 style={{ fontSize: 25, margin: "4px 0" }}>✨ Assistant d’écriture</h1>
    <p style={{ color: C.mute, margin: "0 0 12px", fontSize: 14 }}>L’IA propose, vous relisez, vous envoyez. Vérifiez toujours les prix, les noms et ce qui est promis.</p>
    {needCode ? <form onSubmit={e => { e.preventDefault(); sessionStorage.setItem("nd_pc", code.trim()); setNeedCode(false); setMsg("Code enregistré, recommencez."); }} style={{ display: "flex", gap: 8, marginBottom: 10 }}>
      <input type="password" value={code} onChange={e => setCode(e.target.value)} placeholder="Code fondateur (l’équipe : page Organisation)" style={area} /><button style={btn()}>OK</button></form> : null}
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>{KINDS.map(([k, l]) => <button key={k} onClick={() => setKind(k)} style={btn(kind === k ? C.brand : "#8b857c")}>{l}</button>)}</div>
    <textarea value={received} onChange={e => setReceived(e.target.value)} rows={4} placeholder="Message reçu (à coller ici, si vous répondez à quelqu’un)" style={area} />
    <textarea value={ask} onChange={e => setAsk(e.target.value)} rows={3} placeholder="Ce que vous voulez dire, avec vos mots" style={{ ...area, marginTop: 8 }} />
    <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
      <button onClick={dictate} disabled={!!busy} style={btn(recording ? "#c0392b" : C.ink)}>{recording ? "⏹ Arrêter" : "🎤 Dicter"}</button>
      <button onClick={() => write()} disabled={!!busy || recording} style={{ ...btn(C.brand), flex: 1 }}>{busy || "Rédiger"}</button>
    </div>
    {msg ? <p role="status" style={{ fontWeight: 700 }}>{msg}</p> : null}
    {text ? <section style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 14, padding: 12, marginTop: 14 }}>
      <textarea value={text} onChange={e => { setText(e.target.value); setAudio(""); }} rows={10} style={area} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
        <button onClick={() => navigator.clipboard.writeText(text).then(() => setMsg("✅ Copié"), () => setMsg("Copie impossible sur cet appareil."))} style={btn()}>Copier</button>
        {kind === "whatsapp" || kind === "libre" ? <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" style={btn("#1f7a50")}>WhatsApp</a> : null}
        {kind === "email" ? <a href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`} style={btn("#2b5fad")}>Ouvrir ma messagerie</a> : null}
        {kind === "vocal" ? <><button onClick={() => speak("femme")} disabled={!!busy} style={btn("#1f7a50")}>🔊 Voix femme</button><button onClick={() => speak("homme")} disabled={!!busy} style={btn("#1f7a50")}>🔊 Voix homme</button></> : null}
      </div>
      {audio ? <div style={{ marginTop: 10 }}><audio controls src={audio} style={{ width: "100%" }} /><button onClick={share} style={{ ...btn(C.brand), marginTop: 6 }}>Partager le vocal</button><p style={{ fontSize: 12.5, color: C.mute, margin: "6px 0 0" }}>Voix de synthèse. Pour un client que vous connaissez, votre propre voix reste préférable.</p></div> : null}
      <form onSubmit={e => { e.preventDefault(); if (change.trim()) write(change.trim()); }} style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <input value={change} onChange={e => setChange(e.target.value)} placeholder="Ex. : plus court, plus poli, en arabe" style={{ ...area, flex: 1 }} /><button disabled={!!busy} style={btn("#8b857c")}>Corriger</button>
      </form>
    </section> : null}
  </div></main>;
}

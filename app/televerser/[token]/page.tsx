"use client";
import { use, useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";

/** Page d'envoi d'un gros fichier pour le fondateur (lien à jeton, non indexée). */
export default function Televerser({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [valid, setValid] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  useEffect(() => { fetch(`/api/admin/fichier?token=${token}`).then(r => setValid(r.ok)).catch(() => setValid(false)); }, [token]);

  const send = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    for (const f of Array.from(files)) {
      setLog(l => [...l, `Envoi de ${f.name} (${(f.size / 1048576).toFixed(1)} Mo)…`]);
      try {
        const r = await fetch(`/api/admin/fichier?token=${token}&name=${encodeURIComponent(f.name)}`); const u = await r.json();
        if (!u.ok) throw new Error(u.error || "Lien invalide");
        const { error } = await supabase.storage.from(u.bucket).uploadToSignedUrl(u.path, u.token, f, { contentType: /^(image\/|application\/pdf$)/.test(f.type) ? f.type : "application/octet-stream" });
        if (error) throw new Error(error.message);
        const d = await (await fetch("/api/admin/fichier", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, path: u.path, name: f.name, size: f.size }) })).json();
        if (!d.ok) throw new Error(d.error || "Enregistrement impossible");
        setLog(l => [...l, `✅ ${f.name} reçu${d.rows != null ? ` (${d.rows} lignes lues)` : ""}.`]);
      } catch (e) { setLog(l => [...l, `❌ ${f.name} : ${(e as Error).message}`]); }
    }
    setBusy(false);
  };

  return <main style={{ maxWidth: 560, margin: "40px auto", padding: "0 16px", fontFamily: "system-ui, sans-serif", color: "#1e293b" }}>
    <meta name="robots" content="noindex" />
    <h1 style={{ fontSize: 24 }}>Envoyer un fichier à NeoDrive</h1>
    {valid === false ? <p>Ce lien a expiré. Demandez un nouveau lien.</p> : <>
      <p>Choisissez le fichier (Excel, PDF, images… jusqu'à 250 Mo). Il est envoyé directement et en toute sécurité.</p>
      <label style={{ display: "block", padding: 24, border: "2px dashed #94a3b8", borderRadius: 14, textAlign: "center", cursor: "pointer", background: "#f8fafc" }}>
        <input type="file" multiple disabled={busy || !valid} onChange={e => send(e.target.files)} style={{ display: "none" }} />
        <strong>{busy ? "Envoi en cours…" : "📎 Choisir le fichier"}</strong>
      </label>
      <ul style={{ lineHeight: 1.8, paddingLeft: 18 }}>{log.map((l, i) => <li key={i}>{l}</li>)}</ul>
    </>}
  </main>;
}

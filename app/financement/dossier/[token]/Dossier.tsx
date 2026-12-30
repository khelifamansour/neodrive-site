"use client";
import { useEffect, useState } from "react";
import { supabase } from "../../../../lib/supabase";
import { CREDIT_WARNING, FINANCE_MAX_FILE } from "../../../../lib/neodrive-finance";
import { EXEMPLE_TAUX, PROFILS, docsFor, offres, type Profil } from "../../../../lib/credit";

type Info = { prenom: string; modele: string; total: number | null; recues: string[]; situationRecue: boolean };
const C = { ink: "#141414", mute: "#666", line: "#e5e0d8", brand: "#e8592a" };
const card: React.CSSProperties = { background: "#fff", border: `1px solid ${C.line}`, borderRadius: 18, padding: 18, marginTop: 14 };
const input: React.CSSProperties = { width: "100%", padding: "12px 13px", borderRadius: 12, border: "1.5px solid #ddd5ca", font: "inherit", fontSize: 16, background: "#fff" };
const lab: React.CSSProperties = { display: "block", fontSize: 13.5, fontWeight: 700, color: C.mute, margin: "12px 0 5px" };
const page: React.CSSProperties = { background: "#f6f4f0", minHeight: "100vh", padding: "18px 14px 40px", color: C.ink, fontFamily: "system-ui,-apple-system,Segoe UI,Arial,sans-serif" };
const TEL = <a href="tel:+33689781710" style={{ color: C.brand, fontWeight: 800, textDecoration: "none" }}>06 89 78 17 10</a>;

export default function Dossier({ token }: { token: string }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(""); const [sent, setSent] = useState(false);
  const [f, setF] = useState({ profil: "", naissance: "", revenu: "", autres: "", loyer: "", credits: "", enfants: "0", co: "non", coRevenu: "", apport: "", duree: "84" });
  const [files, setFiles] = useState<Record<string, File[]>>({});
  const [consent, setConsent] = useState(false);

  const api = async (body: object) => {
    const r = await fetch("/api/financement/dossier", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, ...body }) }).then(x => x.json()).catch(() => ({ ok: false, error: "Erreur réseau, réessayez." }));
    if (!r.ok) throw new Error(r.error || "Erreur");
    return r;
  };
  useEffect(() => { api({ action: "get" }).then(r => setInfo(r as Info)).catch(e => setError(e.message)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF(v => ({ ...v, [k]: e.target.value }));
  const asks = f.profil ? docsFor({ profil: f.profil as Profil, co: f.co === "oui" }) : [];
  const pick = (key: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []);
    const big = list.find(x => x.size > FINANCE_MAX_FILE);
    if (big) { setError(`${big.name} dépasse 10 Mo : prenez une photo plus légère.`); e.target.value = ""; return; }
    setError(""); setFiles(v => ({ ...v, [key]: list }));
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (!f.profil || !f.revenu) return setError("Indiquez votre situation et votre revenu.");
    if (!consent) return setError("Cochez la case d’accord pour continuer.");
    try {
      const chosen = asks.flatMap(d => (files[d.key] || []).map(file => ({ key: d.key, file })));
      const done: { key: string; path: string; name: string }[] = [];
      if (chosen.length) {
        setBusy("Préparation…");
        const init = await api({ action: "init", situation: f, files: chosen.map(c => ({ key: c.key, name: c.file.name, type: c.file.type, size: c.file.size })) });
        for (let i = 0; i < chosen.length; i++) {
          setBusy(`Envoi des pièces (${i + 1}/${chosen.length})…`);
          const u = init.uploads[i]; const { file, key } = chosen[i];
          const { error: up } = await supabase.storage.from(init.bucket).uploadToSignedUrl(u.path, u.token, file, { contentType: file.type || "application/octet-stream" });
          if (up) throw new Error(`L’envoi de « ${file.name} » a échoué. Réessayez.`);
          done.push({ key, path: u.path, name: file.name });
        }
      }
      setBusy("Enregistrement…");
      const r = await api({ action: "save", situation: f, consent, files: done });
      setInfo(v => v ? { ...v, recues: r.recues, situationRecue: true } : v);
      setFiles({}); setSent(true); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(""); }
  };

  const shell = (children: React.ReactNode) => <main style={page}><div style={{ maxWidth: 560, margin: "0 auto" }}><b style={{ fontSize: 20 }}>NeoDrive</b>{children}<p style={{ fontSize: 14, color: C.mute, marginTop: 18, textAlign: "center" }}>Une question ? Appelez-nous au {TEL}</p></div></main>;
  if (!info) return shell(<p style={{ ...card }}>{error || "Chargement…"}</p>);
  const num = (k: keyof typeof f, label: string, hint = "") => <label><span style={lab}>{label}</span><input style={input} inputMode="numeric" value={f[k]} onChange={set(k)} placeholder={hint} /></label>;

  return shell(<>
    <h1 style={{ fontSize: 25, margin: "12px 0 4px" }}>Bonjour {info.prenom}, voici votre dossier</h1>
    <p style={{ margin: 0, color: C.mute, lineHeight: 1.5 }}>{info.modele}{info.total ? ` · ${info.total.toLocaleString("fr-FR")} €` : ""}. Envoyez ce que vous avez : vous pouvez revenir sur ce lien pour compléter.</p>
    {sent ? <div style={{ ...card, borderColor: "#2e9e62", background: "#eaf7ef" }}><b>✅ Bien reçu, merci.</b><p style={{ margin: "6px 0 0" }}>Nous vérifions votre dossier et nous vous appelons.</p></div> : null}
    {info.recues.length ? <p style={{ ...card, fontSize: 15 }}>Déjà reçu : {info.recues.length} type(s) de pièce.</p> : null}
    <form onSubmit={send}>
      <section style={card}>
        <b style={{ fontSize: 17 }}>1. Votre situation</b>
        <label><span style={lab}>Vous êtes</span><select style={input} value={f.profil} onChange={set("profil")} required><option value="">Choisir…</option>{Object.entries(PROFILS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {num("naissance", "Année de naissance", "1958")}
        {num("revenu", "Revenu net par mois (€)", "1300")}
        {num("autres", "Autres revenus par mois (€)", "0")}
        {num("loyer", "Loyer ou crédit immobilier par mois (€)", "0")}
        {num("credits", "Autres crédits en cours, par mois (€)", "0")}
        {num("enfants", "Personnes à charge")}
        {num("apport", "Apport possible (€)", "0")}
        <label><span style={lab}>Avec un co-emprunteur (conjoint, enfant…) ?</span><select style={input} value={f.co} onChange={set("co")}><option value="non">Non</option><option value="oui">Oui</option></select></label>
        {f.co === "oui" ? num("coRevenu", "Son revenu net par mois (€)") : null}
      </section>
      {info.total ? <section style={card}>
        <b style={{ fontSize: 17 }}>2. Choisissez votre mensualité</b>
        <p style={{ margin: "6px 0 10px", color: C.mute, fontSize: 14 }}>Plus c’est court, moins le crédit coûte. Plus c’est long, plus la mensualité est petite.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 8 }}>
          {offres(Math.max(0, info.total - (Number(f.apport.replace(/\D/g, "")) || 0))).map(o => <button type="button" key={o.mois} aria-pressed={f.duree === String(o.mois)} onClick={() => setF(v => ({ ...v, duree: String(o.mois) }))} style={{ padding: "11px 8px", borderRadius: 12, font: "inherit", color: C.ink, cursor: "pointer", border: f.duree === String(o.mois) ? `2.5px solid ${C.brand}` : "1.5px solid #ddd5ca", background: f.duree === String(o.mois) ? "#fff3ee" : "#fff" }}>
            <b style={{ display: "block", fontSize: 19 }}>{o.mensualite.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €/mois</b>
            <span style={{ fontSize: 13, color: C.mute }}>{o.mois} mois · total {Math.round(o.total).toLocaleString("fr-FR")} €</span>
          </button>)}
        </div>
        <p style={{ margin: "10px 0 0", fontSize: 12.5, color: C.mute }}>{EXEMPLE_TAUX} <b>{CREDIT_WARNING}</b></p>
      </section> : null}
      <section style={card}>
        <b style={{ fontSize: 17 }}>{info.total ? 3 : 2}. Vos pièces</b>
        {asks.length ? asks.map(d => <label key={d.key}><span style={lab}>{info.recues.includes(d.key) ? "✅ " : ""}{d.label}{d.optional ? " (si vous l’avez)" : ""}</span><input type="file" multiple accept="image/*,application/pdf" onChange={pick(d.key)} style={{ ...input, padding: 9, fontSize: 14 }} /></label>) : <p style={{ color: C.mute, margin: "8px 0 0" }}>Choisissez d’abord votre situation : la liste des pièces s’affiche ici.</p>}
      </section>
      <section style={card}>
        <label style={{ display: "flex", gap: 10, fontSize: 14, lineHeight: 1.5 }}><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} style={{ width: 22, height: 22, flex: "none" }} /><span>J’accepte que NeoDrive conserve ces informations et ces pièces pour m’aider à préparer ma demande de financement. Elles ne sont pas revendues, ne sont transmises à aucun organisme sans mon accord et sont supprimées sur simple demande, au plus tard après 6 mois.</span></label>
        <button disabled={!!busy} style={{ width: "100%", marginTop: 14, padding: 15, borderRadius: 14, border: 0, background: C.brand, color: "#fff", font: "inherit", fontWeight: 800, fontSize: 17, cursor: "pointer" }}>{busy || "Envoyer mon dossier"}</button>
        {error ? <p role="alert" style={{ color: "#c0392b", margin: "10px 0 0" }}>{error}</p> : null}
      </section>
    </form>
    <p style={{ fontSize: 12.5, color: C.mute, lineHeight: 1.5, marginTop: 14 }}>NeoDrive n’est ni un prêteur ni un courtier. Le crédit est étudié et accordé par un organisme indépendant : c’est vous qui validez et signez votre demande auprès de lui. <b>{CREDIT_WARNING}</b></p>
  </>);
}

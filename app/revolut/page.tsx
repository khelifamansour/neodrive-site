"use client";
import { useCallback, useEffect, useState } from "react";
import c from "../giga/giga.module.css";
import { supabase } from "../../lib/supabase";
import { CATEGORIES, type ComplianceDoc, type ComplianceRequest } from "../../lib/conformite";
import { Unauthorized, api, rememberCode, storedCode } from "../conformite/client";

/** Tout le dossier Revolut sur une seule page : la réponse à copier, les pièces à envoyer et le reste du dossier. */
const fmt = (d?: string | null) => d ? new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "";
const A_ENVOYER = ["factures_clients", "releves"];
const box = { display: "grid", gap: 10, marginTop: 14 } as const;
const bloc = { whiteSpace: "pre-wrap", overflowWrap: "anywhere", background: "#f6f4f0", borderRadius: 10, padding: 12 } as const;

export default function RevolutPage() {
  const [state, setState] = useState<"loading" | "login" | "ready">("loading");
  const [code, setCode] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const [reqs, setReqs] = useState<ComplianceRequest[]>([]); const [docs, setDocs] = useState<ComplianceDoc[]>([]);

  const load = useCallback(async (pc = storedCode()) => {
    try {
      const j = await api<{ requests: ComplianceRequest[]; docs: ComplianceDoc[] }>({ action: "list" }, pc);
      const mine = j.requests.filter(r => r.organisme === "Revolut").sort((a, b) => a.id - b.id);
      setReqs(mine); setDocs(j.docs.filter(d => mine.some(r => r.id === d.request_id))); setState("ready");
    } catch (e) { if (e instanceof Unauthorized) { setState("login"); throw e; } setMsg((e as Error).message); setState("ready"); }
  }, []);
  useEffect(() => { load().catch(() => null); }, [load]);

  const openDoc = async (id: number, download = false) => {
    try { const j = await api<{ url: string }>({ action: "doc_url", id, download }); if (download) window.location.href = j.url; else window.open(j.url, "_blank"); } catch (e) { setMsg((e as Error).message); }
  };
  const upload = async (files: FileList | null, categorie: string) => {
    const r = reqs[0];
    if (!files?.length || !r) return; setBusy(true); setMsg("Envoi…");
    try {
      for (const f of Array.from(files)) {
        if (f.size > 30 * 1048576) throw new Error(`${f.name} dépasse 30 Mo.`);
        const init = await api<{ bucket: string; path: string; token: string }>({ action: "doc_init", name: f.name });
        const { error } = await supabase.storage.from(init.bucket).uploadToSignedUrl(init.path, init.token, f, { contentType: f.type || "application/octet-stream" });
        if (error) throw new Error("Envoi impossible : " + error.message);
        await api({ action: "doc_save", path: init.path, mime: f.type, size: f.size, categorie, titre: categorie === "releves" ? `Relevé bancaire : ${f.name}` : f.name, date_doc: new Date().toISOString().slice(0, 10), request_id: r.id });
      }
      await load(); setMsg("✅ Ajouté au dossier.");
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };

  if (state === "loading") return <main className={c.page}><p className={c.muted} style={{ padding: 30 }}>Chargement…</p></main>;
  if (state === "login") return <main className={c.page}><form className={c.login} onSubmit={async e => { e.preventDefault(); try { await load(code.trim()); rememberCode(code.trim()); } catch (er) { setMsg((er as Error).message); } }}>
    <h1>🏦 Revolut</h1><p className={c.muted}>Code d’accès NeoDrive.</p>
    <input className={c.input} type="password" value={code} onChange={e => setCode(e.target.value)} placeholder="Code" autoFocus />
    <button className={`${c.btn} ${c.btnBrand}`}>Entrer</button>{msg ? <p className={c.err}>{msg}</p> : null}</form></main>;

  const carte = (d: ComplianceDoc) => <div key={d.id} style={{ borderTop: "1px solid #e5e0d8", paddingTop: 10, display: "grid", gap: 6 }}>
    <b>{d.titre}</b><span className={c.muted}>{CATEGORIES[d.categorie] || d.categorie}{d.date_doc ? ` · ${fmt(d.date_doc)}` : ""}</span>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <button className={`${c.btn} ${c.btnBrand}`} onClick={() => openDoc(d.id, true)}>⬇️ Télécharger</button>
      <button className={`${c.btn} ${c.btnGhost}`} onClick={() => openDoc(d.id)}>👁️ Voir</button>
    </div>
  </div>;
  const choisir = (label: string, categorie: string) => <label className={`${c.btn} ${c.btnGhost}`} style={{ justifySelf: "start", cursor: busy ? "wait" : "pointer" }}>{label}
    <input type="file" multiple hidden accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/*" disabled={busy} onChange={e => { upload(e.target.files, categorie); e.target.value = ""; }} /></label>;

  const aEnvoyer = docs.filter(d => A_ENVOYER.includes(d.categorie));
  const autres = docs.filter(d => !A_ENVOYER.includes(d.categorie));
  const releve = aEnvoyer.some(d => d.categorie === "releves");

  return <main className={c.page}><div className={c.wrap}>
    <a href="/organisation" className={c.back}>← Organisation</a>
    <h1 style={{ margin: "14px 0 4px" }}>🏦 Revolut</h1>
    {msg ? <p className={c.msg} style={{ fontWeight: 700 }}>{msg}</p> : null}
    {!reqs.length ? <p className={c.muted}>Aucune demande de Revolut enregistrée.</p> : null}

    {reqs.map(r => { const recu = [...(r.history || [])].reverse().find(h => h.sens === "recu"); return <div key={r.id}>
      <section className={c.card} style={box}>
        <b style={{ fontSize: 18 }}>1. La réponse à envoyer</b>
        <div style={bloc}>{r.reponse || "Pas encore préparée."}</div>
        {r.reponse ? <button className={`${c.btn} ${c.btnBrand}`} onClick={() => navigator.clipboard?.writeText(r.reponse).then(() => setMsg("📋 Réponse copiée."), () => setMsg("Copie impossible : sélectionnez le texte."))}>📋 Copier la réponse</button> : null}
      </section>
      <section className={c.card} style={box}>
        <b style={{ fontSize: 18 }}>2. Les pièces à joindre</b>
        {aEnvoyer.filter(d => d.request_id === r.id).map(carte)}
        {!releve ? <div style={{ color: "#b42318", fontWeight: 700 }}>Il manque le relevé bancaire (compte en euros, depuis le 1er juillet, en PDF).</div> : null}
        {choisir("📤 Ajouter le relevé bancaire", "releves")}
      </section>
      {recu ? <details className={c.card} style={{ marginTop: 14 }}><summary style={{ fontWeight: 700, cursor: "pointer" }}>Ce que Revolut demande ({fmt(recu.date)})</summary><div style={{ ...bloc, marginTop: 8 }}>{recu.texte}</div></details> : null}
    </div>; })}

    {reqs.length ? <section className={c.card} style={box}>
      <b style={{ fontSize: 18 }}>Le reste du dossier</b>
      {autres.map(carte)}
      {choisir("📤 Ajouter un autre document", "autre")}
    </section> : null}
    <p style={{ margin: "16px 0" }}><a href="/conformite" className={c.back}>Historique et notes : Conformité →</a></p>
  </div></main>;
}

"use client";
import { useEffect, useState } from "react";
import { EXEMPLE_TAUX, PROFILS, docsFor, offres, type Analyse, type Situation } from "../../lib/credit";
import { CREDIT_WARNING } from "../../lib/neodrive-finance";

type Row = {
  id: string; ref: string; created_at: string; prenom: string; nom: string; telephone: string; email: string; adresse: string; code_postal: string; ville: string;
  modele: string; total: number; statut: string; relance_le: string | null; lien_envoye_at: string | null; docs_at: string | null;
  journal: { at: string; by: string; text: string }[]; situation: Situation | null; docs: { i: number; key: string; name: string }[]; analyse: Analyse; link: string; sms: string;
};
const C = { bg: "#f6f4f0", ink: "#141414", mute: "#666", line: "#e5e0d8", brand: "#f05a28" };
const btn = (bg = C.ink): React.CSSProperties => ({ padding: "9px 13px", borderRadius: 10, border: 0, background: bg, color: "#fff", fontWeight: 700, cursor: "pointer", font: "inherit", fontSize: 14, textDecoration: "none" });
const input: React.CSSProperties = { padding: 9, borderRadius: 10, border: "1px solid #d8d2c8", font: "inherit", fontSize: 15, boxSizing: "border-box" };
const LEVEL: Record<string, string> = { favorable: "#e7f6ec", "à surveiller": "#fff4d6", difficile: "#fde8e8", incomplet: "#f1f1f1" };
const day = (d?: string | null) => d ? new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" }) : "";
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
const wa = (r: Row) => { const n = r.telephone.replace(/\D/g, "").replace(/^00/, "").replace(/^0/, "33"); return `https://wa.me/${n}?text=${encodeURIComponent(r.sms)}`; };

/** Tout ce qu'il faut recopier dans le formulaire du prêteur, avec le client au téléphone. */
function fiche(r: Row) {
  const s = r.situation;
  return [
    `${r.prenom} ${r.nom}`, `Téléphone : ${r.telephone}`, `E-mail : ${r.email}`, `Adresse : ${r.adresse}, ${r.code_postal} ${r.ville}`,
    `Véhicule : ${r.modele} (${r.total} €)`,
    ...(s ? [`Situation : ${PROFILS[s.profil]}`, `Année de naissance : ${s.naissance || "-"}`, `Revenu net : ${s.revenu} €`, `Autres revenus : ${s.autres} €`,
      `Loyer / crédit immobilier : ${s.loyer} €`, `Autres crédits : ${s.credits} €`, `Personnes à charge : ${s.enfants}`, `Co-emprunteur : ${s.co ? `oui, ${s.coRevenu} €` : "non"}`,
      `Apport : ${s.apport} €`, `Montant à emprunter : ${r.analyse.montant} €`, `Durée : ${s.duree} mois`] : []),
  ].join("\n");
}

/** Trois choix à proposer au client : court, moyen, étalé. */
function proposition(r: Row) {
  const list = offres(r.analyse.montant).filter(o => [36, 60, 84].includes(o.mois));
  return [`Bonjour ${r.prenom}, voici des exemples pour votre ${r.modele} (${r.analyse.montant} € à financer) :`,
    ...list.map(o => `- ${o.mois} mois : environ ${Math.round(o.mensualite)} € par mois (total ${Math.round(o.total)} €)`),
    `${EXEMPLE_TAUX} ${CREDIT_WARNING}`, "L'équipe NeoDrive, 06 89 78 17 10"].join("\n");
}

export default function Credit() {
  const [rows, setRows] = useState<Row[] | null>(null); const [statuts, setStatuts] = useState<string[]>([]);
  const [code, setCode] = useState(""); const [msg, setMsg] = useState(""); const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(""); const [filter, setFilter] = useState("à traiter"); const [text, setText] = useState("");
  const pc = () => { try { return sessionStorage.getItem("nd_pc") || ""; } catch { return ""; } };
  const api = async (body: object, passcode = pc()) => {
    const r = await fetch("/api/credit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode, ...body }) }).then(x => x.json()).catch(() => ({ ok: false, error: "Erreur réseau" }));
    if (!r.ok) throw new Error(r.error || "Erreur");
    return r;
  };
  const load = async (passcode = pc()) => {
    try { const j = await api({ action: "list" }, passcode); setRows(j.rows); setStatuts(j.statuts); setMsg(""); if (passcode) sessionStorage.setItem("nd_pc", passcode); }
    catch (e) { setMsg((e as Error).message); }
    finally { setReady(true); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (body: object, done = "✅ Enregistré") => { try { await api(body); await load(); setMsg(done); } catch (e) { setMsg((e as Error).message); } };
  const view = async (id: string, i: number) => {
    const tab = window.open("", "_blank");
    try { const j = await api({ action: "view", id, i }); if (tab) tab.location.href = j.url; else window.location.href = j.url; }
    catch (e) { tab?.close(); setMsg((e as Error).message); }
  };
  const copy = async (t: string, done: string) => { try { await navigator.clipboard.writeText(t); setMsg(done); } catch { setMsg("Copie impossible sur cet appareil."); } };

  const page = (children: React.ReactNode) => <main style={{ background: C.bg, minHeight: "100vh", padding: "16px 12px 40px", fontFamily: "system-ui,-apple-system,Segoe UI,Arial,sans-serif", color: C.ink }}><div style={{ maxWidth: 760, margin: "0 auto" }}>
    <p style={{ margin: "0 0 6px" }}><a href="/organisation" style={{ color: C.brand, fontWeight: 700, textDecoration: "none" }}>← Organisation</a></p>{children}</div></main>;
  if (!ready) return page(<p>Chargement…</p>);
  if (!rows) return page(<form onSubmit={e => { e.preventDefault(); load(code.trim()); }} style={{ display: "grid", gap: 8, maxWidth: 340 }}>
    <h1 style={{ fontSize: 22 }}>💳 Dossiers de crédit</h1>
    <input type="password" value={code} onChange={e => setCode(e.target.value)} placeholder="Code fondateur" style={input} />
    <button style={btn(C.brand)}>Ouvrir</button>
    <p style={{ fontSize: 14, color: C.mute }}>Membre de l’équipe : connectez-vous d’abord sur la page Organisation.</p>
    {msg ? <p>{msg}</p> : null}
  </form>);

  const due = (r: Row) => !!r.relance_le && r.relance_le <= today() && !["vendu", "abandon", "refusé"].includes(r.statut);
  const groups: Record<string, (r: Row) => boolean> = {
    "à traiter": r => r.statut === "pièces reçues" || due(r),
    "en cours": r => ["demande envoyée", "accepté"].includes(r.statut),
    "devis": r => r.statut === "devis",
    "tous": () => true,
  };
  const shown = rows.filter(groups[filter]);

  return page(<>
    <h1 style={{ fontSize: 25, margin: "4px 0" }}>💳 Dossiers de crédit</h1>
    <p style={{ color: C.mute, margin: "0 0 10px", fontSize: 14 }}>Le client valide et signe lui-même sa demande chez l’organisme. On ne modifie jamais ses chiffres. L’indication ci-dessous n’est pas une réponse de crédit.</p>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>{Object.keys(groups).map(g => <button key={g} onClick={() => setFilter(g)} style={btn(filter === g ? C.brand : "#8b857c")}>{g} ({rows.filter(groups[g]).length})</button>)}</div>
    {msg ? <p role="status" style={{ position: "sticky", top: 6, background: "#fff", border: `1px solid ${C.line}`, borderRadius: 10, padding: 10, fontWeight: 700 }}>{msg}</p> : null}
    {!shown.length ? <p style={{ color: C.mute }}>Rien ici pour l’instant.</p> : null}
    {shown.map(r => { const a = r.analyse; const isOpen = open === r.id; const asks = docsFor(r.situation); return <article key={r.id} style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 14, padding: 12, marginBottom: 10 }}>
      <button onClick={() => { setOpen(isOpen ? "" : r.id); setText(""); }} style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }}>
        <b style={{ fontSize: 17 }}>{r.prenom} {r.nom}</b> <span style={{ fontSize: 13, background: LEVEL[a.niveau], borderRadius: 8, padding: "2px 8px" }}>{a.niveau}</span>
        <div style={{ fontSize: 14, color: C.mute }}>{r.statut} · {r.modele} · {r.total} € · {r.docs.length} pièce(s) · devis du {day(r.created_at)}{due(r) ? " · ⏰ à relancer" : ""}</div>
      </button>
      {isOpen ? <div style={{ marginTop: 10, fontSize: 14.5 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a href={`tel:${r.telephone}`} style={btn("#2e9e62")}>📞 {r.telephone}</a>
          <button onClick={() => { if (window.confirm(`Envoyer par SMS à ${r.prenom} le lien de son dossier ?`)) act({ action: "sms", id: r.id }, "✅ SMS envoyé"); }} style={btn()}>SMS avec son lien</button>
          <a href={wa(r)} target="_blank" rel="noreferrer" style={btn("#1f7a50")}>WhatsApp</a>
          <button onClick={() => copy(r.link, "✅ Lien copié")} style={btn("#8b857c")}>Copier le lien</button>
          <button onClick={() => copy(fiche(r), "✅ Fiche copiée")} style={btn("#8b857c")}>Copier la fiche</button>
        </div>
        {r.lien_envoye_at ? <p style={{ margin: "6px 0 0", color: C.mute, fontSize: 13 }}>Lien envoyé le {day(r.lien_envoye_at)}</p> : null}
        <div style={{ background: LEVEL[a.niveau], borderRadius: 10, padding: 10, margin: "10px 0" }}>
          {a.niveau === "incomplet" ? <b>Le client n’a pas encore indiqué sa situation.</b> : <><b>Mensualité estimée : {a.mensualite.toLocaleString("fr-FR")} € sur {r.situation?.duree} mois</b><div>Revenus {a.revenus} € · charges {a.charges} € · endettement {a.endettement} % · il reste {a.reste} € par mois</div></>}
          {a.conseils.map(c => <div key={c}>➜ {c}</div>)}
        </div>
        <b>Mensualités à proposer</b>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "4px 0 6px" }}>{offres(a.montant).map(o => <span key={o.mois} style={{ border: `1px solid ${C.line}`, borderRadius: 9, padding: "5px 9px", fontSize: 13.5 }}><b>{Math.round(o.mensualite)} €</b> × {o.mois}</span>)}</div>
        <button onClick={() => copy(proposition(r), "✅ Proposition copiée")} style={{ ...btn("#8b857c"), marginBottom: 10 }}>Copier 3 choix pour le client</button><br />
        <b>Pièces reçues</b>
        {r.docs.length ? <div style={{ display: "grid", gap: 4, margin: "4px 0 8px" }}>{r.docs.map(d => <button key={d.i} onClick={() => view(r.id, d.i)} style={{ ...input, textAlign: "left", cursor: "pointer", background: "#fafafa" }}>📄 {asks.find(x => x.key === d.key)?.label || d.key} — {d.name}</button>)}</div> : <p style={{ margin: "4px 0 8px", color: C.mute }}>Aucune.</p>}
        {a.manquantes.length ? <p style={{ margin: "0 0 10px" }}><b>Il manque :</b> {a.manquantes.join(" · ")}</p> : <p style={{ margin: "0 0 10px" }}>✅ Dossier complet.</p>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <label>Statut <select value={r.statut} onChange={e => act({ action: "update", id: r.id, statut: e.target.value })} style={input}>{statuts.map(s => <option key={s}>{s}</option>)}</select></label>
          <label>Relancer le <input type="date" value={r.relance_le || ""} onChange={e => act({ action: "update", id: r.id, relance_le: e.target.value })} style={input} /></label>
        </div>
        <form onSubmit={e => { e.preventDefault(); if (text.trim()) { act({ action: "update", id: r.id, note: text }); setText(""); } }} style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input value={text} onChange={e => setText(e.target.value)} placeholder="Note après l’appel" style={{ ...input, flex: 1 }} /><button style={btn(C.brand)}>Ajouter</button>
        </form>
        {r.journal.slice().reverse().map((j, i) => <div key={i} style={{ fontSize: 13, color: C.mute, marginTop: 4 }}>{day(j.at)} · {j.by} : {j.text}</div>)}
        {r.docs.length || r.situation ? <button onClick={() => { if (window.confirm("Supprimer définitivement les pièces et la situation de ce client ?")) act({ action: "purge", id: r.id }, "Pièces supprimées"); }} style={{ ...btn("#a33"), marginTop: 12 }}>Supprimer ses pièces</button> : null}
      </div> : null}
    </article>; })}
  </>);
}

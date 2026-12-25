"use client";
import { useEffect, useState } from "react";
import c from "../rentabilite/rentabilite.module.css";
import Offre from "../offre-revendeurs-2027/Offre";
import { eur, margeNeoCommission, margeNeoDirect, margeNeoStock, margeRevendeur, publicHT, publicRev27, REV27_DEFAULTS, tranche, type Rev27 } from "../../lib/revendeurs-2027";

type NumKey = { [K in keyof Rev27]: Rev27[K] extends number ? K : never }[keyof Rev27];
const FIELDS: [NumKey, string][] = [
  ["cout", "Coût de revient d’une voiture (€ HT)"], ["prixPublicTTC", "Prix public conseillé (€ TTC, clés en main)"],
  ["achatExpo", "Formule A : prix de la voiture d’exposition (€ HT)"], ["commissionA", "Formule A : commission par vente (€ HT)"],
  ["commissionB", "Formule B (dépôt) : commission par vente (€ HT)"], ["depotJours", "Formule B : reprise sans vente au bout de (jours)"],
  ["depotMaxPoints", "Formule B : nombre de points au départ"], ["apporteur", "Apporteur sans stock (€ HT par vente)"],
  ["premierLot", "Premier lot (voitures)"], ["reassortMin", "Réassort minimum (voitures)"], ["acomptePct", "Acompte (%)"],
  ["zoneKm", "Zone protégée (km)"], ["zoneMinSemestre", "Zone : minimum par semestre (voitures)"], ["ecartDirectMax", "Écart maximum du prix direct sous le prix conseillé (€)"],
  ["remisePieces", "Remise sur les pièces (%)"], ["transportGroupe", "Coût : transport groupé par voiture (€ HT)"], ["livraisonDomicile", "Coût : livraison à domicile (€ HT)"],
  ["carteGrise", "Coût : carte grise (€)"], ["fraisPrepStock", "Coût : préparation et stockage (€ HT)"],
];

/** Page interne cachée : la stratégie de prix revendeurs 2027, ses marges, et le réglage des chiffres sans remise en ligne du site. */
export default function Page() {
  const [code, setCode] = useState(""); const [state, setState] = useState<"loading" | "login" | "ready">("loading");
  const [s, setS] = useState<Rev27>(REV27_DEFAULTS); const [meta, setMeta] = useState<{ updated_at: string; updated_by: string } | null>(null);
  const [owner, setOwner] = useState(false); const [dirty, setDirty] = useState(false); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [preview, setPreview] = useState(false);

  const api = async (body: object, pc = code) => {
    const r = await fetch("/api/revendeurs-2027", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: pc, ...body }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
    if (r.status === 401) { setState("login"); throw new Error(j.error || "Code incorrect"); }
    if (!j.ok) throw new Error(j.error || "Erreur");
    return j;
  };
  const apply = (j: { settings: Rev27; meta: typeof meta; who: string }) => { setS(j.settings); setMeta(j.meta); setOwner(j.who === "owner"); setDirty(false); setState("ready"); };
  const load = async (pc = code, remember = false) => {
    setBusy(true); setMsg("");
    try { apply(await api({ action: "load" }, pc)); if (remember && pc) { try { sessionStorage.setItem("nd_pc", pc); } catch { /* navigation privée */ } } }
    catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  const save = async (next = s) => {
    setBusy(true); setMsg("");
    try { apply(await api({ action: "save", settings: next })); setMsg("Enregistré."); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  useEffect(() => { let pc = ""; try { pc = sessionStorage.getItem("nd_pc") || ""; } catch { /* navigation privée */ } setCode(pc); load(pc); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  const set = <K extends keyof Rev27>(k: K, v: Rev27[K]) => { setS(x => ({ ...x, [k]: v })); setDirty(true); };
  const setPalier = (i: number, k: "min" | "max" | "prix", v: string) => { setS(x => ({ ...x, paliers: x.paliers.map((p, j) => j === i ? { ...p, [k]: k === "max" && v === "" ? null : Number(v) || 0 } : p) })); setDirty(true); };

  if (state === "loading") return <main className={c.page}><div className={c.wrap}><p className={c.muted}>Chargement…</p></div></main>;
  if (state === "login") return (
    <main className={c.page}><form className={c.login} onSubmit={e => { e.preventDefault(); load(code, true); }}>
      <h1>Stratégie revendeurs 2027</h1><p className={c.muted}>Page interne. Entrez votre code.</p>
      <input className={c.input} type="password" value={code} onChange={e => setCode(e.target.value)} placeholder="Code" autoFocus />
      <button className={c.btn} disabled={busy || !code}>Ouvrir</button>{msg && <p className={c.neg}>{msg}</p>}
    </form></main>
  );
  const direct = margeNeoDirect(s);
  return (
    <main className={c.page}><div className={c.wrap}>
      <div className={c.top}>
        <div><h1>Stratégie de prix revendeurs 2027</h1><p>Proposition du 25 décembre 2026, à régler. {meta ? `Dernier réglage : ${new Date(meta.updated_at).toLocaleDateString("fr-FR")} par ${meta.updated_by}.` : "Chiffres par défaut."}</p></div>
        <div className={c.links}><a href="/rentabilite">Rentabilité</a><a href="/prospection">Prospection</a></div>
      </div>
      <div className={c.notice}><b>Rien n’est décidé.</b> Ces chiffres sont une base de travail. La page destinée aux revendeurs (<code>/offre-revendeurs-2027</code>) est {s.published ? <b>ouverte</b> : <b>fermée</b>} : tant qu’elle est fermée, personne d’autre que vous ne voit cette grille.</div>

      <div className={c.cards}>
        <div className={c.kpi}><small>Prix public conseillé</small><b>{eur(s.prixPublicTTC)}</b><span>{eur(publicHT(s))} HT</span></div>
        <div className={c.kpi}><small>Coût de revient</small><b>{eur(s.cout)}</b><span>HT, par voiture</span></div>
        <div className={c.kpi}><small>Vente directe livrée</small><b>{eur(direct)}</b><span>marge NeoDrive par voiture</span></div>
        <div className={c.kpi}><small>Point de vente (formule B)</small><b>{eur(margeNeoCommission(s, s.commissionB))}</b><span>marge NeoDrive par voiture</span></div>
      </div>

      <section className={c.card}>
        <h2>1. Revendeur qui achète</h2>
        <p className={c.muted}>Paliers en cumul sur l’année. Premier lot de {s.premierLot}, réassort par {s.reassortMin}. Acompte {s.acomptePct} %, solde avant enlèvement au dépôt, transport en plus. Garantie assurée par le revendeur, pièces à −{s.remisePieces} %.</p>
        <div className={c.tableWrap}><table className={c.table}>
          <thead><tr><th>Voitures dans l’année</th><th>De</th><th>À</th><th>Prix HT</th><th>Marge du revendeur</th><th>Marge NeoDrive</th><th>Écart avec la vente directe</th></tr></thead>
          <tbody>{s.paliers.map((p, i) => <tr key={i}>
            <td>{tranche(p)}</td>
            <td><input className={c.input} style={{ width: 70 }} inputMode="numeric" value={p.min} disabled={!owner} onChange={e => setPalier(i, "min", e.target.value)} /></td>
            <td><input className={c.input} style={{ width: 70 }} inputMode="numeric" value={p.max ?? ""} placeholder="∞" disabled={!owner} onChange={e => setPalier(i, "max", e.target.value)} /></td>
            <td><input className={c.input} style={{ width: 90 }} inputMode="numeric" value={p.prix} disabled={!owner} onChange={e => setPalier(i, "prix", e.target.value)} /></td>
            <td>{eur(margeRevendeur(s, p.prix))}</td><td><b>{eur(margeNeoStock(s, p.prix))}</b></td><td className={c.neg}>{eur(margeNeoStock(s, p.prix) - direct)}</td>
          </tr>)}</tbody>
        </table></div>
      </section>

      <section className={c.card}>
        <h2>2. Point de vente à commission et apporteur</h2>
        <div className={c.tableWrap}><table className={c.table}>
          <thead><tr><th>Formule</th><th>Ce que touche le professionnel</th><th>Marge NeoDrive par voiture</th><th>Argent immobilisé par NeoDrive</th></tr></thead>
          <tbody>
            <tr><td>A : il achète sa voiture d’exposition ({eur(s.achatExpo)} HT)</td><td>{eur(s.commissionA)} HT par vente</td><td><b>{eur(margeNeoCommission(s, s.commissionA))}</b></td><td>aucun</td></tr>
            <tr><td>B : voiture en dépôt, reprise après {s.depotJours} jours ({s.depotMaxPoints} points au départ)</td><td>{eur(s.commissionB)} HT par vente</td><td><b>{eur(margeNeoCommission(s, s.commissionB))}</b></td><td>{eur((s.cout + s.transportGroupe) * s.depotMaxPoints)} pour {s.depotMaxPoints} points</td></tr>
            <tr><td>Apporteur sans stock</td><td>{eur(s.apporteur)} HT par vente</td><td><b>{eur(direct - s.apporteur)}</b></td><td>aucun</td></tr>
          </tbody>
        </table></div>
        <p className={c.muted}>Marge par point de vente = prix public HT − coût − transport groupé − carte grise − préparation et stockage − commission.</p>
      </section>

      <section className={c.card}>
        <h2>3. Règles</h2>
        <ul className={c.muted} style={{ paddingLeft: 18, margin: "6px 0" }}>
          <li>Prix public conseillé unique : {eur(s.prixPublicTTC)} TTC clés en main. Le revendeur reste libre de son prix.</li>
          <li>Le prix direct livré de NeoDrive ne descend jamais à plus de {eur(s.ecartDirectMax)} sous le prix conseillé, soit {eur(s.prixPublicTTC - s.ecartDirectMax)} au minimum.</li>
          <li>Zone protégée de {s.zoneKm} km pour le revendeur qui expose une voiture et prend au moins {s.zoneMinSemestre} voitures par semestre ; NeoDrive lui transmet les demandes de sa zone.</li>
          <li>Grille stable jusqu’à la révision du {s.revision}. Si le coût de revient baisse, la baisse n’est pas répercutée dans la grille.</li>
        </ul>
      </section>

      <section className={c.card}>
        <h2>Régler les chiffres</h2>
        {!owner && <p className={c.muted}>Lecture seule : seul le fondateur peut modifier ces chiffres.</p>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 10, margin: "8px 0" }}>
          {FIELDS.map(([k, label]) => <label key={k} className={c.field}><span>{label}</span><input inputMode="numeric" value={s[k]} disabled={!owner} onChange={e => set(k, Number(e.target.value) || 0)} /></label>)}
          <label className={c.field}><span>Date de révision de la grille</span><input value={s.revision} disabled={!owner} onChange={e => set("revision", e.target.value)} /></label>
        </div>
        <label className={c.field}><span>Notes</span><textarea className={c.input} rows={3} value={s.notes} disabled={!owner} onChange={e => set("notes", e.target.value)} /></label>
        <div className={c.row} style={{ marginTop: 12 }}>
          <button className={`${c.btn} ${c.btnBrand}`} disabled={!owner || busy || !dirty} onClick={() => save()}>Enregistrer</button>
          <button className={`${c.btn} ${c.btnLight}`} onClick={() => setPreview(v => !v)}>{preview ? "Masquer l’aperçu" : "Voir la page revendeur"}</button>
          <button className={`${c.btn} ${c.btnLight}`} disabled={!owner || busy} onClick={() => { if (confirm(s.published ? "Fermer la page revendeur ?" : "Ouvrir la page revendeur ? Toute personne ayant le lien pourra lire la grille.")) save({ ...s, published: !s.published }); }}>{s.published ? "Fermer la page revendeur" : "Ouvrir la page revendeur"}</button>
          {msg && <span className={c.muted}>{msg}</span>}
        </div>
      </section>

      {preview && <section className={c.card} style={{ padding: 0, overflow: "hidden", background: "#f6f4f0" }}><Offre o={publicRev27(s)} /></section>}
    </div></main>
  );
}

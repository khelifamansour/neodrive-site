"use client";
import { useEffect, useMemo, useState } from "react";
import c from "../rentabilite/rentabilite.module.css";
import { LBC_BODY, LBC_PHONE, LBC_PRICE, LBC_RULES, LBC_STATUTS, LBC_TITLE, fillLbc } from "../../lib/leboncoin-modele";

type Row = { ville: string; departement: string | null; statut: string; lot: string | null; note: string | null; villes_autour: string | null; created_at: string; published_at: string | null; contacts: number };
const ICON: Record<string, string> = { "publiée": "🟢", "préparée": "🟡", "expirée": "⚪", "à ne pas faire": "⛔" };
const fr = (d: string | null) => d ? new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "—";

export default function AnnoncesLeboncoin() {
  const [code, setCode] = useState(""); const [state, setState] = useState<"loading" | "login" | "ready">("loading");
  const [rows, setRows] = useState<Row[]>([]); const [ventes, setVentes] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState("publiée"); const [q, setQ] = useState("");
  const [ville, setVille] = useState(""); const [dep, setDep] = useState(""); const [autour, setAutour] = useState("");
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);

  const api = async (body: object, pc = code) => {
    const r = await fetch("/api/annonces-leboncoin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: pc, ...body }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
    if (r.status === 401) { setState("login"); throw new Error(j.error || "Code incorrect"); }
    if (!j.ok) throw new Error(j.error || "Erreur");
    return j;
  };
  const load = async (pc = code, remember = false) => {
    try {
      const j = await api({ action: "load" }, pc);
      setRows(j.rows); setVentes(j.ventes); setState("ready");
      if (remember && pc) { try { sessionStorage.setItem("nd_pc", pc); } catch { /* navigation privée */ } }
    } catch (e) { setMsg((e as Error).message); }
  };
  useEffect(() => { let pc = ""; try { pc = sessionStorage.getItem("nd_pc") || ""; } catch { /* */ } setCode(pc); load(pc); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = useMemo(() => Object.fromEntries(LBC_STATUTS.map(s => [s, rows.filter(r => r.statut === s).length])), [rows]);
  const shown = rows.filter(r => (filter === "toutes" || r.statut === filter) && (!q || `${r.ville} ${r.departement || ""} ${r.villes_autour || ""}`.toLowerCase().includes(q.toLowerCase())));
  const exists = rows.find(r => r.ville.toLowerCase() === ville.trim().toLowerCase());
  const title = fillLbc(LBC_TITLE, ville, autour); const body = fillLbc(LBC_BODY, ville, autour);
  const copy = async (t: string, what: string) => { try { await navigator.clipboard.writeText(t); setMsg(`${what} copié ✅`); } catch { setMsg("Copie impossible : sélectionnez le texte à la main."); } };
  const save = async (statut: string) => {
    if (!ville.trim()) return setMsg("Indiquez la ville.");
    setBusy(true); setMsg("");
    try { await api({ action: "save", ville, departement: dep, villes_autour: autour, statut }); setMsg(`${ville} enregistrée (${statut}).`); await load(); }
    catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  const setStatut = async (v: string, statut: string) => {
    try { await api({ action: "statut", ville: v, statut }); await load(); } catch (e) { setMsg((e as Error).message); }
  };
  const reuse = (r: Row) => { setVille(r.ville); setDep(r.departement || ""); setAutour(r.villes_autour || ""); window.scrollTo({ top: 0, behavior: "smooth" }); };

  if (state !== "ready") return (
    <main className={c.page}><div className={c.wrap}>
      <h1>📢 Suivi des annonces Leboncoin</h1>
      {state === "login" && <form className={c.login} onSubmit={e => { e.preventDefault(); load(code, true); }}>
        <input className={c.input} type="password" value={code} onChange={e => setCode(e.target.value)} placeholder="Code" autoFocus />
        <button className={c.btn}>Entrer</button>
      </form>}
      {msg && <p className={c.notice}>{msg}</p>}
    </div></main>
  );

  return (
    <main className={c.page}><div className={c.wrap}>
      <div className={c.top}><div><h1>📢 Suivi des annonces Leboncoin</h1><p>Registre des villes, modèle d&apos;annonce officiel et contacts reçus par annonce.</p></div></div>

      <div className={c.cards}>
        {LBC_STATUTS.map(s => <div key={s} className={c.kpi}><small>{ICON[s]} {s}</small><b>{counts[s]}</b></div>)}
      </div>

      <section className={c.card}>
        <h2>✍️ Nouvelle annonce (modèle officiel)</h2>
        <p className={c.muted}>On ne change que la ville et la liste des villes autour (15 à 20 villes : c&apos;est ce que les gens tapent dans la recherche). {LBC_RULES}</p>
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: "2fr 1fr", margin: "10px 0" }}>
          <input className={c.input} value={ville} onChange={e => setVille(e.target.value)} placeholder="Ville de l'annonce (ex. Nancy)" />
          <input className={c.input} value={dep} onChange={e => setDep(e.target.value)} placeholder="Dép. (ex. 54)" inputMode="numeric" />
        </div>
        <textarea className={c.input} style={{ width: "100%", minHeight: 70 }} value={autour} onChange={e => setAutour(e.target.value)} placeholder="Villes autour, séparées par des virgules" />
        {exists && <p className={c.notice}>⚠️ {exists.ville} est déjà dans le registre : {ICON[exists.statut]} {exists.statut}{exists.published_at ? ` le ${fr(exists.published_at)}` : ""}.</p>}
        <p className={c.muted}>Prix : {LBC_PRICE} · Téléphone (champ téléphone uniquement) : {LBC_PHONE}</p>
        <h3>Titre</h3>
        <pre style={{ whiteSpace: "pre-wrap", background: "#f6f4f0", padding: 10, borderRadius: 10 }}>{title}</pre>
        <button className={`${c.btn} ${c.btnLight}`} onClick={() => copy(title, "Titre")}>📋 Copier le titre</button>
        <h3>Texte</h3>
        <pre style={{ whiteSpace: "pre-wrap", background: "#f6f4f0", padding: 10, borderRadius: 10, maxHeight: 360, overflow: "auto", fontFamily: "inherit" }}>{body}</pre>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className={`${c.btn} ${c.btnLight}`} onClick={() => copy(body, "Texte")}>📋 Copier le texte</button>
          <button className={c.btn} disabled={busy} onClick={() => save("préparée")}>Enregistrer comme préparée</button>
          <button className={`${c.btn} ${c.btnBrand}`} disabled={busy} onClick={() => save("publiée")}>✅ Marquer publiée</button>
        </div>
        {msg && <p className={c.notice}>{msg}</p>}
      </section>

      <section className={c.card}>
        <h2>🗺️ Villes ({shown.length})</h2>
        <div className={c.tabs}>
          {["publiée", "préparée", "expirée", "à ne pas faire", "toutes"].map(s => <button key={s} className={filter === s ? c.on : ""} onClick={() => setFilter(s)}>{ICON[s] || "📋"} {s}{s !== "toutes" ? ` (${counts[s]})` : ""}</button>)}
        </div>
        <input className={c.input} value={q} onChange={e => setQ(e.target.value)} placeholder="Chercher une ville, un département…" style={{ width: "100%", marginBottom: 8 }} />
        <div className={c.tableWrap}><table className={c.table}>
          <thead><tr><th>Ville</th><th>Dép.</th><th>Statut</th><th>Publiée le</th><th>Contacts reçus</th><th>Ventes du dép.</th><th></th></tr></thead>
          <tbody>{shown.map(r => (
            <tr key={r.ville}>
              <td><b>{r.ville}</b>{r.villes_autour ? <div className={c.muted} style={{ maxWidth: 320 }}>{r.villes_autour}</div> : null}{r.note ? <div className={c.muted}>{r.note}</div> : null}</td>
              <td>{r.departement || "—"}</td>
              <td><select value={r.statut} onChange={e => setStatut(r.ville, e.target.value)}>{LBC_STATUTS.map(s => <option key={s} value={s}>{ICON[s]} {s}</option>)}</select></td>
              <td>{fr(r.published_at)}</td>
              <td>{r.contacts || "—"}</td>
              <td>{r.departement ? ventes[r.departement] || 0 : "—"}</td>
              <td><button className={`${c.btn} ${c.btnLight}`} style={{ padding: "6px 10px", fontSize: 13 }} onClick={() => reuse(r)}>Reprendre</button></td>
            </tr>))}
          </tbody>
        </table></div>
        <p className={c.muted}>Contacts reçus : contacts Leboncoin importés dont l&apos;annonce contient le nom de la ville (les annonces sans ville dans le titre ne sont pas comptées).</p>
      </section>
    </div></main>
  );
}

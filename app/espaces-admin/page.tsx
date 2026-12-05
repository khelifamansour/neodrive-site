"use client";
import { useCallback, useEffect, useState } from "react";
import s from "../_espace/espace.module.css";
import { CarnetAdmin, Contents, NewsAdmin, Vehicles } from "./Panels";

/** Administration des espaces « Mon espace » (clients) et « NeoDrive Pro » (revendeurs) : comptes, documents reçus, demandes SAV. Code fondateur. */
type Acc = { id: number; kind: "client" | "pro"; phone: string; name: string; company: string; active: boolean; source: string; created_at: string; last_login_at: string | null };
type Doc = { id: string; account_id: number; account: string; kind: string; label: string; file_name: string | null; size: number | null; status: string; note: string | null; created_at: string; uploaded_at: string | null };
type Sav = { id: number; reference: string; created_at: string; kind: string; account: string; category: string; description: string; status: string; customer: string };
const fr = (d: string | null) => d ? new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }) : "—";
const KIND = { client: "Client", pro: "Revendeur" } as Record<string, string>;
type Tab = "docs" | "accounts" | "sav" | "cars" | "news" | "contents" | "carnet";
const TABS: [Tab, string][] = [["docs", "📄 Documents"], ["cars", "🚗 Voitures"], ["news", "📣 Actualités"], ["contents", "📘 Contenus"], ["carnet", "📒 Carnet"], ["accounts", "👥 Comptes"], ["sav", "🛠️ SAV"]];
const DOC_ST: Record<string, string> = { recu: "Reçu", valide: "Validé", refuse: "Refusé" };

export default function EspacesAdmin() {
  const [code, setCode] = useState(""); const [state, setState] = useState<"loading" | "login" | "ready">("loading");
  const [accounts, setAccounts] = useState<Acc[]>([]); const [docs, setDocs] = useState<Doc[]>([]); const [sav, setSav] = useState<Sav[]>([]);
  const [tab, setTab] = useState<Tab>("docs"); const [carnetVin, setCarnetVin] = useState(""); const [msg, setMsg] = useState(""); const [q, setQ] = useState("");
  const [np, setNp] = useState({ phone: "", name: "", company: "" });

  const api = async (body: object, pc = code) => {
    const r = await fetch("/api/espace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: pc, ...body }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
    if (r.status === 401) { setState("login"); throw new Error(j.error || "Code incorrect"); }
    if (!j.ok) throw new Error(j.error || "Erreur");
    return j;
  };
  // Appel stable pour les panneaux (sinon ils rechargeraient à chaque rendu).
  const call = useCallback((body: object) => api(body, code), [code]); // eslint-disable-line react-hooks/exhaustive-deps
  const load = async (pc = code, remember = false) => {
    try {
      const j = await api({ action: "admin_list" }, pc);
      setAccounts(j.accounts); setDocs(j.documents); setSav(j.sav); setState("ready");
      if (remember && pc) { try { sessionStorage.setItem("nd_pc", pc); } catch { /* navigation privée */ } }
    } catch (e) { setMsg((e as Error).message); }
  };
  // Code fondateur gardé dans l'onglet (navigateur uniquement).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { let pc = ""; try { pc = sessionStorage.getItem("nd_pc") || ""; } catch { /* */ } setCode(pc); if (pc) load(pc); else setState("login"); }, []);

  const openDoc = async (id: string) => {
    const w = window.open("", "_blank");
    try { const j = await api({ action: "admin_doc_url", id }); if (w) w.location.href = j.url; } catch (e) { w?.close(); setMsg((e as Error).message); }
  };
  const docStatus = async (id: string, status: string) => {
    const note = status === "refuse" ? prompt("Motif (visible par le client) :", "Document illisible, merci de le renvoyer.") : "";
    if (note === null) return;
    try { await api({ action: "admin_doc_status", id, status, note }); await load(); } catch (e) { setMsg((e as Error).message); }
  };
  const toggle = async (a: Acc) => { try { await api({ action: "admin_account_save", id: a.id, active: !a.active }); await load(); } catch (e) { setMsg((e as Error).message); } };
  const create = async () => { try { await api({ action: "admin_account_save", ...np }); setNp({ phone: "", name: "", company: "" }); setMsg("Compte revendeur créé : il peut se connecter sur /espace-revendeur avec son portable."); await load(); } catch (e) { setMsg((e as Error).message); } };
  const support = (a: Acc) => { window.location.assign(`${a.kind === "pro" ? "/espace-revendeur" : "/mon-espace"}?support=${a.id}`); };

  if (state !== "ready") return <main className={s.page}>
    <h1 className={s.h1} style={{ marginTop: 24 }}>🔐 Espaces clients et revendeurs</h1>
    {state === "login" && <form className={s.card} onSubmit={e => { e.preventDefault(); load(code, true); }}>
      <input className={s.input} type="password" value={code} onChange={e => setCode(e.target.value)} placeholder="Code fondateur" autoFocus />
      <button className={s.btn}>Entrer</button>
    </form>}
    {msg && <p className={s.err}>{msg}</p>}
  </main>;

  const f = (t: string) => !q || t.toLowerCase().includes(q.toLowerCase());
  return <main className={`${s.page} ${s.wide}`} style={{ paddingBottom: 40 }}>
    <h1 className={s.h1} style={{ marginTop: 20 }}>🔐 Espaces clients et revendeurs</h1>
    <p className={s.sub}>Applications : <a href="/mon-espace" target="_blank" rel="noreferrer">/mon-espace</a> (clients) · <a href="/espace-revendeur" target="_blank" rel="noreferrer">/espace-revendeur</a> (NeoDrive Pro). Connexion par SMS ; un client entre seulement si son portable correspond à une réservation.</p>
    <div className={s.row} style={{ marginBottom: 12 }}>
      {TABS.map(([t, l]) => <button key={t} className={s.linkBtn} style={tab === t ? { background: "#15120f", color: "#fff" } : undefined} onClick={() => setTab(t)}>{l}{t === "docs" ? ` (${docs.length})` : t === "accounts" ? ` (${accounts.length})` : t === "sav" ? ` (${sav.length})` : ""}</button>)}
      <input className={s.input} style={{ maxWidth: 260, margin: 0, fontSize: 15, padding: 9 }} value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher…" />
    </div>
    {msg && <p className={s.info} onClick={() => setMsg("")}>{msg}</p>}

    {tab === "cars" && <Vehicles call={call} onCarnet={v => { setCarnetVin(v); setTab("carnet"); }} />}
    {tab === "news" && <NewsAdmin call={call} accounts={accounts} />}
    {tab === "contents" && <Contents call={call} />}
    {tab === "carnet" && <CarnetAdmin key={carnetVin} call={call} vin={carnetVin} />}
    {tab === "docs" && <section className={s.card} style={{ overflowX: "auto" }}>
      {!docs.length ? <p className={s.muted}>Aucun document reçu pour le moment.</p> : <table className={s.table}><thead><tr><th>Reçu le</th><th>Compte</th><th>Document</th><th>Statut</th><th></th></tr></thead><tbody>
        {docs.filter(d => f(`${d.account} ${d.label} ${d.file_name}`)).map(d => <tr key={d.id}>
          <td>{fr(d.uploaded_at || d.created_at)}</td><td><b>{d.account}</b><div className={s.muted}>{KIND[d.kind]}</div></td>
          <td>{d.label}<div className={s.muted}>{d.file_name} · {d.size ? `${Math.round(d.size / 1024)} Ko` : ""}</div></td>
          <td><span className={`${s.badge} ${d.status === "valide" ? s.bOk : d.status === "refuse" ? s.bBad : s.bLive}`}>{DOC_ST[d.status] || d.status}</span>{d.note && <div className={s.muted}>{d.note}</div>}</td>
          <td><div className={s.row}><button className={s.linkBtn} onClick={() => openDoc(d.id)}>Ouvrir</button><button className={s.linkBtn} onClick={() => docStatus(d.id, "valide")}>✓ Valider</button><button className={s.linkBtn} onClick={() => docStatus(d.id, "refuse")}>✕ Refuser</button></div></td>
        </tr>)}
      </tbody></table>}
    </section>}

    {tab === "accounts" && <>
      <section className={s.card} style={{ overflowX: "auto" }}>
        {!accounts.length ? <p className={s.muted}>Aucun compte : ils se créent à la première connexion (client avec réservation, revendeur connu).</p> : <table className={s.table}><thead><tr><th>Type</th><th>Nom</th><th>Portable</th><th>Origine</th><th>Dernière connexion</th><th></th></tr></thead><tbody>
          {accounts.filter(a => f(`${a.name} ${a.company} ${a.phone}`)).map(a => <tr key={a.id} style={a.active ? undefined : { opacity: .5 }}>
            <td>{KIND[a.kind]}</td><td><b>{a.name || "—"}</b>{a.company && <div className={s.muted}>{a.company}</div>}</td><td>{a.phone}</td><td className={s.muted}>{a.source}</td><td>{fr(a.last_login_at)}</td>
            <td><div className={s.row}><button className={s.linkBtn} onClick={() => support(a)}>👁 Voir son espace</button><button className={s.linkBtn} onClick={() => toggle(a)}>{a.active ? "Désactiver" : "Réactiver"}</button></div></td>
          </tr>)}
        </tbody></table>}
      </section>
      <section className={s.card} style={{ maxWidth: 520 }}>
        <h2 className={s.h2} style={{ marginTop: 0 }}>➕ Ajouter un revendeur</h2>
        <p className={s.muted}>Pour un revendeur qui n&apos;est pas encore dans les devis, contrats ou candidatures.</p>
        <input className={s.input} value={np.company} onChange={e => setNp({ ...np, company: e.target.value })} placeholder="Société" />
        <input className={s.input} value={np.name} onChange={e => setNp({ ...np, name: e.target.value })} placeholder="Nom du contact" />
        <input className={s.input} value={np.phone} onChange={e => setNp({ ...np, phone: e.target.value })} placeholder="Portable (06…)" inputMode="tel" />
        <button className={`${s.btn} ${s.btnPro}`} onClick={create} disabled={!np.phone}>Créer le compte</button>
      </section>
    </>}

    {tab === "sav" && <section className={s.card} style={{ overflowX: "auto" }}>
      <p className={s.muted}>Les demandes arrivent aussi dans le <a href="/sav/admin">centre SAV</a> (même ticket).</p>
      {!sav.length ? <p className={s.muted}>Aucune demande SAV depuis les espaces.</p> : <table className={s.table}><thead><tr><th>Date</th><th>Référence</th><th>Compte</th><th>Sujet</th><th>Statut</th></tr></thead><tbody>
        {sav.filter(x => f(`${x.reference} ${x.account} ${x.description} ${x.customer}`)).map(x => <tr key={x.id}>
          <td>{fr(x.created_at)}</td><td><a href={`/sav/admin#${encodeURIComponent(x.reference)}`}>{x.reference}</a></td><td><b>{x.account}</b><div className={s.muted}>{KIND[x.kind]}{x.customer ? ` · ${x.customer}` : ""}</div></td>
          <td>{x.category}<div className={s.muted}>{x.description.slice(0, 160)}</div></td><td><span className={s.badge}>{x.status}</span></td>
        </tr>)}
      </tbody></table>}
    </section>}
  </main>;
}

"use client";
import { useCallback, useEffect, useState } from "react";
import s from "../_espace/espace.module.css";

/** Panneaux de /espaces-admin : voitures activées (facture manquante), contenus, actualités / rappels, carnet d'entretien. */
type Call = (body: object) => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const d = (x: string | null | undefined) => x ? new Date(x).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "—";
const row = { display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" } as const;
const sm = { margin: 0, fontSize: 15, padding: 9 } as const;

function useLoad<T>(call: Call, body: object) {
  const [data, setData] = useState<T | null>(null); const [err, setErr] = useState("");
  const key = JSON.stringify(body);
  const load = useCallback(async () => { try { setData(await call(JSON.parse(key)) as T); setErr(""); } catch (e) { setErr((e as Error).message); } }, [call, key]);
  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect -- chargement depuis l'API
  return { data, err, load, setErr };
}

type Veh = { id: number; reservation_id: number; vin: string; activated_at: string; delivered_at: string | null; client: string; model: string; ville: string; invoice: string | null; invoice_missing: boolean; invoice_draft: boolean; warranty_end: string };
export function Vehicles({ call, onCarnet }: { call: Call; onCarnet: (vin: string) => void }) {
  const { data: raw, err } = useLoad<{ vehicles: Veh[] }>(call, { action: "admin_vehicles" }); const data = raw?.vehicles;
  if (err) return <p className={s.err}>{err}</p>;
  if (!data) return <p className={s.muted}>Chargement…</p>;
  const missing = data.filter(v => v.invoice_missing).length;
  return <section className={s.card} style={{ overflowX: "auto" }}>
    <p className={s.muted}>Voitures activées par les clients avec leur numéro de châssis. Garantie : 2 ans à partir de la livraison.{missing ? ` ⚠️ ${missing} facture(s) manquante(s) : à créer et valider dans « Stock et facturation ».` : ""}</p>
    {!data.length ? <p className={s.muted}>Aucune voiture activée pour le moment.</p> : <table className={s.table}><thead><tr><th>Client</th><th>VIN</th><th>Livrée</th><th>Garantie jusqu&apos;au</th><th>Facture</th><th></th></tr></thead><tbody>
      {data.map(v => <tr key={v.id}><td><b>{v.client || "—"}</b><div className={s.muted}>{v.model} {v.ville}</div></td><td className={s.vin}>{v.vin}</td><td>{d(v.delivered_at)}</td><td>{d(v.warranty_end)}</td>
        <td>{v.invoice_missing ? <span className={`${s.badge} ${s.bBad}`}>Facture manquante{v.invoice_draft ? " (brouillon)" : ""}</span> : <span className={`${s.badge} ${s.bOk}`}>{v.invoice}</span>}{v.invoice_missing && <div><a href="/stock-facturation" className={s.muted}>Créer / valider ›</a></div>}</td>
        <td><button className={s.linkBtn} onClick={() => onCarnet(v.vin)}>📒 Carnet</button></td></tr>)}
    </tbody></table>}
  </section>;
}

type Content = { id: number; kind: string; audience: string; icon: string | null; title: string; body: string | null; url: string | null; video_id: string | null; sort: number; published: boolean };
const KINDS: Record<string, string> = { guide: "Guide (fiche)", video: "Vidéo", faq: "Problème courant / FAQ", doc: "Document à télécharger", pro_doc: "Document pro (kit marketing)" };
const AUD: Record<string, string> = { client: "Clients", pro: "Revendeurs", both: "Tous" };
const EMPTY: Omit<Content, "id"> & { id: number } = { id: 0, kind: "guide", audience: "client", icon: "", title: "", body: "", url: "", video_id: "", sort: 100, published: true };
export function Contents({ call }: { call: Call }) {
  const { data, err, load, setErr } = useLoad<{ items: Content[]; videos: { id: string; name: string; created_at: string }[] }>(call, { action: "admin_contents" });
  const [f, setF] = useState(EMPTY);
  const save = async () => { try { await call({ action: "admin_content_save", ...f, content_kind: f.kind }); setF(EMPTY); await load(); } catch (e) { setErr((e as Error).message); } };
  const del = async (id: number) => { if (!confirm("Supprimer ce contenu ?")) return; try { await call({ action: "admin_content_delete", id }); await load(); } catch (e) { setErr((e as Error).message); } };
  return <>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>{f.id ? "✏️ Modifier le contenu" : "➕ Nouveau contenu"}</h2>
      <div style={row}>
        <select className={s.select} style={sm} value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })}>{Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select className={s.select} style={sm} value={f.audience} onChange={e => setF({ ...f, audience: e.target.value })}>{Object.entries(AUD).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <input className={s.input} style={sm} value={f.icon || ""} onChange={e => setF({ ...f, icon: e.target.value })} placeholder="Icône (ex. 🔌)" />
        <input className={s.input} style={sm} type="number" value={f.sort} onChange={e => setF({ ...f, sort: Number(e.target.value) })} placeholder="Ordre" />
      </div>
      <input className={s.input} style={{ ...sm, marginTop: 8 }} value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder="Titre" />
      <textarea className={s.area} style={{ marginTop: 8, fontSize: 15 }} value={f.body || ""} onChange={e => setF({ ...f, body: e.target.value })} placeholder={"Texte. Fiche du guide : 1re ligne = introduction ; une ligne « - … » par étape ; « 💡 … » pour un conseil."} />
      <div style={row}>
        <input className={s.input} style={sm} value={f.url || ""} onChange={e => setF({ ...f, url: e.target.value })} placeholder="Lien (https://… ou /page) facultatif" />
        <select className={s.select} style={sm} value={f.video_id || ""} onChange={e => setF({ ...f, video_id: e.target.value })}><option value="">Vidéo de la bibliothèque : aucune</option>{(data?.videos || []).map(v => <option key={v.id} value={v.id}>{v.name} ({d(v.created_at)})</option>)}</select>
        <label className={s.row} style={{ fontWeight: 800 }}><input type="checkbox" checked={f.published} onChange={e => setF({ ...f, published: e.target.checked })} /> Publié</label>
      </div>
      {err && <div className={s.err}>{err}</div>}
      <div className={s.row} style={{ marginTop: 8 }}><button className={`${s.btn} ${s.small}`} onClick={save} disabled={!f.title.trim()}>Enregistrer</button>{f.id > 0 && <button className={s.ghost} onClick={() => setF(EMPTY)}>Annuler</button>}</div>
      <p className={s.muted}>Les vidéos où apparaît un client sans accord ne sont jamais proposées. Les vidéos sont lues par lien signé, jamais publiques.</p>
    </section>
    <section className={s.card} style={{ overflowX: "auto" }}>
      {!data ? <p className={s.muted}>Chargement…</p> : <table className={s.table}><thead><tr><th>Type</th><th>Titre</th><th>Public</th><th>Ordre</th><th></th></tr></thead><tbody>
        {data.items.map(c => <tr key={c.id} style={c.published ? undefined : { opacity: .5 }}><td>{KINDS[c.kind]}</td><td><b>{c.icon} {c.title}</b>{c.video_id && <div className={s.muted}>🎬 vidéo de la bibliothèque</div>}{c.url && <div className={s.muted}>{c.url}</div>}</td><td>{AUD[c.audience]}</td><td>{c.sort}</td>
          <td><div className={s.row}><button className={s.linkBtn} onClick={() => { setF({ ...c, icon: c.icon || "", body: c.body || "", url: c.url || "", video_id: c.video_id || "" }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Modifier</button><button className={s.ghost} onClick={() => del(c.id)}>✕</button></div></td></tr>)}
      </tbody></table>}
    </section>
  </>;
}

type News = { id: number; type: string; title: string; body: string | null; url: string | null; audience: string; account_id: number | null; vin_prefix: string | null; model: string | null; requires_ack: boolean; published: boolean; created_at: string; reads: number; acks: { account: string; status: string; at: string }[] };
const NAUD: Record<string, string> = { all: "Tout le monde", client: "Tous les clients", pro: "Tous les revendeurs", account: "Un compte précis", vin: "Clients : VIN / modèle (rappel)" };
const NEMPTY = { id: 0, type: "info", title: "", body: "", url: "", audience: "all", account_id: "", vin_prefix: "", model: "", published: true };
export function NewsAdmin({ call, accounts }: { call: Call; accounts: { id: number; kind: string; name: string; company: string; phone: string }[] }) {
  const { data, err, load, setErr } = useLoad<{ items: News[]; types: Record<string, { label: string; icon: string }> }>(call, { action: "admin_news" });
  const [f, setF] = useState(NEMPTY);
  const save = async () => { try { await call({ action: "admin_news_save", ...f, account_id: Number(f.account_id) || null }); setF(NEMPTY); await load(); } catch (e) { setErr((e as Error).message); } };
  const del = async (id: number) => { if (!confirm("Supprimer cette actualité ?")) return; try { await call({ action: "admin_news_delete", id }); await load(); } catch (e) { setErr((e as Error).message); } };
  return <>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>{f.id ? "✏️ Modifier" : "📣 Publier une actualité"}</h2>
      <p className={s.muted}>Affichée seulement dans les applications (pastille « non lu »). Aucun SMS ni e-mail n&apos;est envoyé.</p>
      <div style={row}>
        <select className={s.select} style={sm} value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>{Object.entries(data?.types || {}).map(([k, t]) => <option key={k} value={k}>{t.icon} {t.label}</option>)}</select>
        <select className={s.select} style={sm} value={f.audience} onChange={e => setF({ ...f, audience: e.target.value })}>{Object.entries(NAUD).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        {f.audience === "account" && <select className={s.select} style={sm} value={f.account_id} onChange={e => setF({ ...f, account_id: e.target.value })}><option value="">Choisir le compte…</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.kind === "pro" ? "Pro" : "Client"} · {a.name || a.company || a.phone}</option>)}</select>}
        {f.audience === "vin" && <><input className={`${s.input} ${s.vin}`} style={sm} value={f.vin_prefix} onChange={e => setF({ ...f, vin_prefix: e.target.value.toUpperCase() })} placeholder="VIN commençant par…" /><input className={s.input} style={sm} value={f.model} onChange={e => setF({ ...f, model: e.target.value })} placeholder="Modèle contenant… (ex. Confort)" /></>}
      </div>
      <input className={s.input} style={{ ...sm, marginTop: 8 }} value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder="Titre" />
      <textarea className={s.area} style={{ marginTop: 8, fontSize: 15 }} value={f.body} onChange={e => setF({ ...f, body: e.target.value })} placeholder="Message" />
      <input className={s.input} style={sm} value={f.url} onChange={e => setF({ ...f, url: e.target.value })} placeholder="Lien « En savoir plus » (facultatif)" />
      {f.type === "rappel" && <p className={s.info} style={{ marginTop: 8 }}>Rappel : le client pourra répondre « J&apos;ai pris rendez-vous » puis « C&apos;est fait » (noté dans son carnet d&apos;entretien).</p>}
      {err && <div className={s.err}>{err}</div>}
      <div className={s.row} style={{ marginTop: 8 }}><button className={`${s.btn} ${s.small}`} onClick={save} disabled={!f.title.trim()}>{f.id ? "Enregistrer" : "Publier"}</button>{f.id > 0 && <button className={s.ghost} onClick={() => setF(NEMPTY)}>Annuler</button>}</div>
    </section>
    {!data ? <p className={s.muted}>Chargement…</p> : data.items.map(n => <section key={n.id} className={s.card} style={n.published ? undefined : { opacity: .55 }}>
      <div className={s.between}><span className={s.badge}>{data.types[n.type]?.icon} {data.types[n.type]?.label}</span><span className={s.muted}>{d(n.created_at)} · {NAUD[n.audience]}{n.vin_prefix ? ` ${n.vin_prefix}…` : ""}{n.model ? ` · ${n.model}` : ""} · lu {n.reads} fois</span></div>
      <h3 style={{ margin: "8px 0 4px" }}>{n.title}</h3>{n.body && <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{n.body}</p>}
      {n.requires_ack && <div style={{ marginTop: 8 }}><b>Réponses ({n.acks.length})</b>{n.acks.length ? <ul className={s.list}>{n.acks.map((a, i) => <li key={i}><span>{a.account}</span><span className={`${s.badge} ${a.status === "fait" ? s.bOk : s.bLive}`}>{a.status === "fait" ? "C'est fait" : "Rendez-vous pris"} · {d(a.at)}</span></li>)}</ul> : <p className={s.muted}>Aucune réponse pour le moment.</p>}</div>}
      <div className={s.row} style={{ marginTop: 8 }}><button className={s.linkBtn} onClick={() => { setF({ id: n.id, type: n.type, title: n.title, body: n.body || "", url: n.url || "", audience: n.audience, account_id: String(n.account_id || ""), vin_prefix: n.vin_prefix || "", model: n.model || "", published: n.published }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Modifier</button><button className={s.linkBtn} onClick={async () => { await call({ action: "admin_news_save", ...n, published: !n.published }); await load(); }}>{n.published ? "Retirer" : "Republier"}</button><button className={s.ghost} onClick={() => del(n.id)}>✕</button></div>
    </section>)}
  </>;
}

type Ev = { id: number; vin: string; type: string; title: string; note: string | null; event_date: string; created_by: string };
export function CarnetAdmin({ call, vin: initial }: { call: Call; vin: string }) {
  const [vin, setVin] = useState(initial); const [q, setQ] = useState(initial);
  const { data, err, load, setErr } = useLoad<{ items: Ev[]; types: Record<string, string> }>(call, { action: "admin_events", vin: q });
  const [f, setF] = useState({ type: "entretien", title: "", note: "", date: new Date().toISOString().slice(0, 10) });
  const save = async () => { try { await call({ action: "admin_event_save", vin: q, ...f }); setF({ ...f, title: "", note: "" }); await load(); } catch (e) { setErr((e as Error).message); } };
  const del = async (id: number) => { if (!confirm("Supprimer cet événement ?")) return; await call({ action: "admin_event_delete", id }); await load(); };
  return <>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>📒 Carnet d&apos;entretien</h2>
      <form className={s.row} onSubmit={e => { e.preventDefault(); setQ(vin.toUpperCase().replace(/[^A-Z0-9]/g, "")); }}><input className={`${s.input} ${s.vin}`} style={{ ...sm, maxWidth: 300 }} value={vin} onChange={e => setVin(e.target.value)} placeholder="VIN (vide = derniers événements)" /><button className={s.linkBtn}>Afficher</button></form>
      {q.length === 17 && <div style={{ marginTop: 10 }}>
        <div style={row}>
          <select className={s.select} style={sm} value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>{Object.entries(data?.types || {}).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <input className={s.input} style={sm} type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} />
          <input className={s.input} style={sm} value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder="Ex. Remplacement plaquettes avant" />
        </div>
        <input className={s.input} style={{ ...sm, marginTop: 8 }} value={f.note} onChange={e => setF({ ...f, note: e.target.value })} placeholder="Détail (visible par le client)" />
        <button className={`${s.btn} ${s.small}`} style={{ marginTop: 8 }} onClick={save} disabled={!f.title.trim()}>Ajouter au carnet</button>
      </div>}
      {err && <div className={s.err}>{err}</div>}
    </section>
    <section className={s.card} style={{ overflowX: "auto" }}>
      {!data ? <p className={s.muted}>Chargement…</p> : !data.items.length ? <p className={s.muted}>Aucun événement.</p> : <table className={s.table}><thead><tr><th>Date</th><th>VIN</th><th>Type</th><th>Événement</th><th>Par</th><th></th></tr></thead><tbody>
        {data.items.map(e => <tr key={e.id}><td>{d(e.event_date)}</td><td className={s.vin}>{e.vin}</td><td>{data.types[e.type] || e.type}</td><td><b>{e.title}</b>{e.note && <div className={s.muted}>{e.note}</div>}</td><td className={s.muted}>{e.created_by}</td><td><button className={s.ghost} onClick={() => del(e.id)}>✕</button></td></tr>)}
      </tbody></table>}
    </section>
  </>;
}

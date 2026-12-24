"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import s from "../_espace/espace.module.css";
import { BottomNav, ContactCard, DocsUpload, GuideBody, Header, InstallCard, Loading, Login, NewsBell, NewsList, OpenFile, SavForm, UpdateBanner, VideoButton, eur, frDate, makeApi, useAccount, useSection, type ContentItem, type DocRow, type DocType, type SavRow } from "../_espace/ui";
import { PRO_MARKETING } from "../../lib/espace-guide";
import Clients from "./Clients";

/** « NeoDrive Pro » : l'application des revendeurs. Les prix revendeur ne s'affichent qu'après connexion ; jamais de prix d'achat usine. */
const api = makeApi("pro");
type Quote = { id: number; created_at: string; label: string; total_ht: number | null; total_ttc: number | null; status: string };
type PartsReq = { id: number; number: string; created_at: string; total_ttc: number | null; total_ht: number | null; status: string; mode: string; count: number };
type Invoice = { id: number; number: string; issued_at: string | null; total_ttc: number | null };
type Offer = { key: string; label: string; qty: number; priceHT: number; note: string };
type Overview = {
  account: { name: string; company: string }; quotes: Quote[]; parts_requests: PartsReq[]; invoices: Invoice[]; contracts: { id: number; company: string; signed: boolean }[];
  offers: Offer[]; resale: { lowTTC: number; highTTC: number }; registration_option_ttc: number; parts_discount: { rapide: number; stock: number; stock_min_ttc: number };
  docs: DocRow[]; sav: SavRow[]; doc_types: DocType[]; support: boolean; news_unread: number;
};
type Part = { sku: string; name: string; category: string; image_url: string | null; public_ttc: number; rapide_ttc: number; stock_ttc: number };

const SECTIONS = ["accueil", "clients", "commandes", "catalogue", "documents", "sav", "plus", "actus"];
const NAV = [
  { key: "accueil", icon: "🏠", label: "Accueil" },
  { key: "clients", icon: "👥", label: "Clients" },
  { key: "commandes", icon: "🧾", label: "Commandes" },
  { key: "catalogue", icon: "🚗", label: "Catalogue" },
  { key: "sav", icon: "🛠️", label: "SAV" },
  { key: "plus", icon: "☰", label: "Plus" },
];
const pct = (x: number) => `−${Math.round(x * 100)} %`;

function Accueil({ o, go }: { o: Overview; go: (k: string) => void }) {
  const tiles = [
    { k: "clients", icon: "👥", t: "Mes clients", h: "Bon de commande et bon de livraison signés sur le téléphone" },
    { k: "commandes", icon: "🧾", t: "Commandes et devis", h: `${o.quotes.length + o.parts_requests.length} en cours · ${o.invoices.length} facture(s)` },
    { k: "catalogue", icon: "🚗", t: "Catalogue pro", h: "Voitures et pièces au prix revendeur" },
    { k: "documents", icon: "📄", t: "Mes documents", h: "Kbis, pièce d'identité, RIB…" },
    { k: "sav", icon: "🛠️", t: "SAV clients", h: "Une demande pour un de vos clients" },
  ];
  return <>
    <InstallCard kind="pro" />
    <h1 className={s.h1}>Bonjour{o.account.name ? ` ${o.account.name.split(" ")[0]}` : ""} 👋</h1>
    <p className={s.sub}>{o.account.company ? `${o.account.company} · ` : ""}Votre espace revendeur NeoDrive.</p>
    <div className={s.tiles}>{tiles.map(x => <button key={x.k} className={s.tile} onClick={() => go(x.k)}><span className={s.tileIcon}>{x.icon}</span><strong>{x.t}</strong><span>{x.h}</span></button>)}</div>
    {o.contracts.length > 0 && <section className={s.card}><h2 className={s.h2} style={{ marginTop: 0 }}>Contrat revendeur</h2><ul className={s.list}>{o.contracts.map(c => <li key={c.id}><span>{c.company}</span><span className={`${s.badge} ${c.signed ? s.bOk : s.bLive}`}>{c.signed ? "Signé" : "À signer"}</span></li>)}</ul></section>}
    <ContactCard kind="pro" />
  </>;
}

function Commandes({ o }: { o: Overview }) {
  return <>
    <h1 className={s.h1}>Commandes et devis</h1>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>🚗 Voitures</h2>
      {!o.quotes.length ? <p className={s.muted}>Aucun devis voiture pour le moment. Faites une simulation dans le catalogue pro ou appelez-nous.</p> : <ul className={s.list}>{o.quotes.map(q => <li key={q.id}>
        <div><b>{q.label}</b><div className={s.muted}>{frDate(q.created_at)} · {eur(q.total_ht)} HT</div></div><span className={s.badge}>{q.status}</span>
      </li>)}</ul>}
    </section>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>🔩 Pièces détachées</h2>
      {!o.parts_requests.length ? <p className={s.muted}>Aucune demande de pièces pour le moment.</p> : <ul className={s.list}>{o.parts_requests.map(p => <li key={p.id}>
        <div><b>{p.number}</b><div className={s.muted}>{frDate(p.created_at)} · {p.count} ligne(s) · {p.mode} · {eur(p.total_ttc)} TTC</div></div><span className={s.badge}>{p.status}</span>
      </li>)}</ul>}
    </section>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>🧾 Factures</h2>
      {!o.invoices.length ? <p className={s.muted}>Vos factures apparaîtront ici.</p> : <ul className={s.list}>{o.invoices.map(i => <li key={i.id}>
        <div><b>Facture {i.number}</b><div className={s.muted}>{frDate(i.issued_at)} · {eur(i.total_ttc)} TTC</div></div><OpenFile api={api} action="invoice_url" id={i.id} label="Télécharger" />
      </li>)}</ul>}
    </section>
  </>;
}

function Catalogue({ o }: { o: Overview }) {
  const [parts, setParts] = useState<Part[] | null>(null); const [q, setQ] = useState(""); const [mode, setMode] = useState<"rapide" | "stock">("rapide");
  const [qty, setQty] = useState<Record<string, number>>({}); const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [okMsg, setOk] = useState("");
  useEffect(() => { api<{ parts: Part[] }>("parts").then(j => setParts(j.parts)).catch(e => setErr((e as Error).message)); }, []);
  const shown = useMemo(() => (parts || []).filter(p => !q || `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(q.toLowerCase())), [parts, q]);
  const priceOf = (p: Part) => mode === "stock" ? p.stock_ttc : p.rapide_ttc;
  const total = (parts || []).reduce((a, p) => a + (qty[p.sku] || 0) * priceOf(p), 0);
  const send = async () => {
    setBusy(true); setErr(""); setOk("");
    try { const j = await api<{ number: string; total_ttc: number }>("parts_request", { qty, mode, note }); setOk(`Demande ${j.number} envoyée (${eur(j.total_ttc)} TTC). Nous vous appelons pour la confirmer.`); setQty({}); setNote(""); }
    catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return <>
    <h1 className={s.h1}>Catalogue pro</h1>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>🚗 NeoDrive Confort, prix revendeur</h2>
      <ul className={s.list}>{o.offers.map(x => <li key={x.key}><div><b>{x.label}</b><div className={s.muted}>{x.note}</div></div><b>{eur(x.priceHT)} HT / voiture</b></li>)}</ul>
      <p className={s.muted}>Véhicule au dépôt de Gennevilliers, transport en plus (ou enlèvement gratuit). Prix de revente conseillé : {eur(o.resale.lowTTC)}{o.resale.highTTC !== o.resale.lowTTC ? ` à ${eur(o.resale.highTTC)}` : ""} TTC. Carte grise faite par NeoDrive en option : {eur(o.registration_option_ttc)} TTC par voiture.</p>
      <a className={`${s.btn} ${s.btnPro} ${s.small}`} href="/espace-pro">Simuler une commande</a>
    </section>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>🔩 Pièces détachées</h2>
      <p className={s.muted}>Envoi rapide depuis la France : {pct(o.parts_discount.rapide)} sur le prix public. Livrées avec vos voitures : {pct(o.parts_discount.stock)} (minimum {eur(o.parts_discount.stock_min_ttc)} TTC).</p>
      <div className={s.row} style={{ margin: "10px 0" }}>
        <button className={`${s.linkBtn}`} style={mode === "rapide" ? { background: "#173d23", color: "#fff" } : undefined} onClick={() => setMode("rapide")}>Envoi rapide</button>
        <button className={`${s.linkBtn}`} style={mode === "stock" ? { background: "#173d23", color: "#fff" } : undefined} onClick={() => setMode("stock")}>Avec mes voitures</button>
      </div>
      <input className={s.input} value={q} onChange={e => setQ(e.target.value)} placeholder="Chercher une pièce (ex. rétroviseur, phare…)" />
      {!parts ? <p className={s.muted}>{err || "Chargement du catalogue…"}</p> : shown.slice(0, 150).map(p => <div key={p.sku} className={s.part}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.image_url ? <img src={p.image_url} alt="" loading="lazy" /> : <span />}
        <div style={{ minWidth: 0 }}><b>{p.name}</b><div className={s.price}>Réf. {p.sku} · public {eur(p.public_ttc)} · <b style={{ display: "inline", color: "#173d23" }}>vous : {eur(priceOf(p))} TTC</b></div></div>
        <input className={s.qty} type="number" min={0} max={999} inputMode="numeric" value={qty[p.sku] || ""} onChange={e => setQty(x => ({ ...x, [p.sku]: Math.max(0, Math.min(999, Number(e.target.value) || 0)) }))} aria-label={`Quantité ${p.name}`} />
      </div>)}
      {parts && shown.length > 150 && <p className={s.muted}>Affinez la recherche pour voir plus de pièces.</p>}
      {total > 0 && <div style={{ marginTop: 12 }}>
        <p className={s.info}>Total estimé : {eur(Math.round(total * 100) / 100)} TTC ({mode === "stock" ? "livrées avec vos voitures" : "envoi rapide, frais d'envoi en plus"})</p>
        <textarea className={s.area} style={{ minHeight: 70 }} value={note} onChange={e => setNote(e.target.value)} placeholder="Une précision ? (facultatif)" />
        {err && <div className={s.err}>{err}</div>}
        {!o.support && <button className={`${s.btn} ${s.btnPro}`} onClick={send} disabled={busy}>{busy ? "Envoi…" : "Demander un devis"}</button>}
      </div>}
      {okMsg && <div className={s.ok} style={{ marginTop: 12 }}>{okMsg}</div>}
    </section>
  </>;
}

function Plus() {
  const [items, setItems] = useState<ContentItem[] | null>(null);
  useEffect(() => { api<{ items: ContentItem[] }>("contents").then(j => setItems(j.items)).catch(() => setItems([])); }, []);
  // Contenus gérés dans /espaces-admin ; à défaut, le kit de départ (lib/espace-guide.ts).
  const docs = items && items.some(c => c.kind === "pro_doc") ? items.filter(c => c.kind === "pro_doc").map(c => ({ key: String(c.id), icon: c.icon, label: c.title, hint: c.body, href: c.url })) : PRO_MARKETING.map(m => ({ key: m.href, icon: m.icon, label: m.label, hint: m.hint, href: m.href as string | null }));
  const guide = (items || []).filter(c => c.kind === "guide" || c.kind === "video" || c.kind === "faq");
  return <>
    <h1 className={s.h1}>Kit marketing</h1>
    <p className={s.sub}>Tout ce qu&apos;il faut pour vendre NeoDrive : catalogue, photos, vidéos, manuels.</p>
    <section className={s.card}><ul className={s.list}>{docs.map(m => <li key={m.key}><div><b>{m.icon} {m.label}</b>{m.hint && <div className={s.muted}>{m.hint}</div>}</div>{m.href && <a className={s.linkBtn} href={m.href} target="_blank" rel="noreferrer">Ouvrir</a>}</li>)}</ul></section>
    {guide.length > 0 && <><h2 className={s.h2}>📘 Guide et vidéos</h2>{guide.map(g => <details key={g.id} className={s.details}><summary>{g.icon} {g.title}</summary><div className={s.detailsBody}>{g.body && <GuideBody body={g.body} />}{g.has_video && <VideoButton api={api} id={g.id} />}{g.url && <a className={s.linkBtn} href={g.url}>Ouvrir</a>}</div></details>)}</>}
    <ContactCard kind="pro" />
  </>;
}

export default function EspaceRevendeur() {
  const { account, setAccount, support } = useAccount(api);
  const [cur, go] = useSection(SECTIONS, "accueil");
  const [o, setO] = useState<Overview | null>(null); const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try { setO(await api<Overview>("overview")); setErr(""); }
    catch (e) { if ((e as { logout?: boolean }).logout) setAccount(null); else setErr((e as Error).message); }
  }, [setAccount]);
  const markRead = useCallback(() => setO(x => x ? { ...x, news_unread: 0 } : x), []);
  useEffect(() => { if (account) load(); }, [account, load]); // eslint-disable-line react-hooks/set-state-in-effect -- données du compte
  if (account === undefined) return <Loading kind="pro" />;
  if (account === null) return <Login kind="pro" api={api} onDone={a => setAccount(a)} />;
  return <main className={s.page}>
    <UpdateBanner kind="pro" />
    <Header kind="pro" account={account} api={api} support={support}><NewsBell count={o?.news_unread || 0} onClick={() => go("actus")} /></Header>
    {support && <div className={s.support}>Mode support (fondateur) : vous voyez l&apos;espace de ce revendeur, en lecture.</div>}
    {err && <div className={s.err}>{err}</div>}
    {!o ? (!err && <p className={s.muted}>Chargement…</p>) : <>
      {cur === "accueil" && <Accueil o={o} go={go} />}
      {cur === "clients" && <Clients api={api} support={o.support} />}
      {cur === "commandes" && <Commandes o={o} />}
      {cur === "catalogue" && <Catalogue o={o} />}
      {cur === "documents" && <><h1 className={s.h1}>Mes documents</h1><p className={s.sub}>Envoyez ici les documents de votre société (Kbis, pièce d&apos;identité du gérant, RIB…).</p><DocsUpload api={api} docs={o.docs} types={o.doc_types} support={o.support} onChange={load} kind="pro" /></>}
      {cur === "sav" && <><h1 className={s.h1}>SAV de vos clients</h1><p className={s.sub}>Un client a un souci ? Décrivez-le avec des photos : notre équipe technique vous rappelle.</p><SavForm api={api} list={o.sav} support={o.support} onDone={load} kind="pro" /></>}
      {cur === "plus" && <Plus />}
      {cur === "actus" && <NewsList api={api} support={o.support} onRead={markRead} />}
    </>}
    <BottomNav items={NAV} cur={cur} onGo={go} kind="pro" />
  </main>;
}

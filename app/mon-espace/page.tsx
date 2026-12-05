"use client";
import { useCallback, useEffect, useState } from "react";
import s from "../_espace/espace.module.css";
import { BottomNav, ContactCard, DocsUpload, Header, InstallCard, Loading, Login, OpenFile, SavForm, eur, frDate, makeApi, useAccount, useSection, type DocRow, type DocType, type SavRow } from "../_espace/ui";
import { GUIDE, GUIDE_PDFS, GUIDE_VIDEOS, REFERRAL_URL, REVIEW_URL } from "../../lib/espace-guide";

/** « NeoDrive — Mon espace » : l'application des clients (commande, documents, guide, pièces, SAV, parrainage, contact). */
const api = makeApi("client");
type Order = { id: number; created_at: string; model: string; color: string; options: string; quantity: number; status: string; step: number; promised: string | null; slot: string | null; delivery: string; city: string; delivered_at: string | null };
type Invoice = { id: number; number: string; issued_at: string | null; total_ttc: number | null };
type Carte = { id: number; ref: string; status: string; updated_at: string; coc: boolean };
type Overview = { first_name: string; orders: Order[]; invoices: Invoice[]; cartes: Carte[]; docs: DocRow[]; sav: SavRow[]; doc_types: DocType[]; support: boolean };

const SECTIONS = ["commande", "documents", "guide", "sav", "plus"];
const NAV = [
  { key: "commande", icon: "🚗", label: "Commande" },
  { key: "documents", icon: "📄", label: "Documents" },
  { key: "guide", icon: "📘", label: "Guide" },
  { key: "sav", icon: "🛠️", label: "SAV" },
  { key: "plus", icon: "☰", label: "Plus" },
];

function Commande({ o }: { o: Overview }) {
  if (!o.orders.length) return <section className={s.card}><p className={s.sub}>Nous n&apos;avons pas encore de commande active à afficher. Appelez-nous si vous pensez qu&apos;il s&apos;agit d&apos;une erreur.</p></section>;
  return <>{o.orders.map(r => <section key={r.id} className={s.card}>
    <div className={s.between}><b style={{ fontSize: 18 }}>{r.model}</b><span className={`${s.badge} ${r.step >= 4 ? s.bOk : s.bLive}`}>{r.status}</span></div>
    <div className={s.steps}>{[1, 2, 3, 4].map(i => <div key={i} className={`${s.step} ${r.step >= i ? s.stepOn : ""}`} />)}</div>
    <div className={s.stepLabels}><span>Reçue</span><span>Confirmée</span><span>Planifiée</span><span>Livrée</span></div>
    <dl className={s.kv}>
      {r.color && <><dt>Couleur</dt><dd>{r.color}</dd></>}
      {r.options && <><dt>Options</dt><dd>{r.options}</dd></>}
      {r.quantity > 1 && <><dt>Quantité</dt><dd>{r.quantity}</dd></>}
      <dt>Commandée le</dt><dd>{frDate(r.created_at)}</dd>
      <dt>Livraison</dt><dd>{r.delivery}{r.city ? ` · ${r.city}` : ""}</dd>
      {r.delivered_at ? <><dt>Livrée le</dt><dd>{frDate(r.delivered_at)}</dd></> : <>
        <dt>Date prévue</dt><dd>{r.promised ? frDate(r.promised) : "Nous vous appelons pour fixer la date"}</dd>
        {r.slot && <><dt>Créneau</dt><dd>{r.slot}</dd></>}
      </>}
    </dl>
  </section>)}
    {o.orders.some(r => !r.delivered_at) && <p className={s.info}>📄 Pour préparer la carte grise, pensez à envoyer vos documents dans l&apos;onglet « Documents ».</p>}
  </>;
}

function Documents({ o, reload }: { o: Overview; reload: () => void }) {
  return <>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>🧾 Factures</h2>
      {!o.invoices.length ? <p className={s.muted}>Votre facture apparaîtra ici après la livraison.</p> : <ul className={s.list}>{o.invoices.map(i => <li key={i.id}>
        <div><b>Facture {i.number}</b><div className={s.muted}>{frDate(i.issued_at)} · {eur(i.total_ttc)} TTC</div></div><OpenFile api={api} action="invoice_url" id={i.id} label="Télécharger" />
      </li>)}</ul>}
    </section>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>🪪 Carte grise</h2>
      {!o.cartes.length ? <p className={s.muted}>Le dossier de carte grise est ouvert par l&apos;équipe NeoDrive avant la livraison. Son avancement s&apos;affichera ici.</p> : <ul className={s.list}>{o.cartes.map(c => <li key={c.id}>
        <div><b>{c.status}</b><div className={s.muted}>Dossier {c.ref} · mis à jour le {frDate(c.updated_at)}</div></div>
        {c.coc && <OpenFile api={api} action="coc_url" id={c.id} label="Certificat de conformité" />}
      </li>)}</ul>}
    </section>
    <DocsUpload api={api} docs={o.docs} types={o.doc_types} support={o.support} onChange={reload} kind="client" />
  </>;
}

function Guide() {
  return <>
    <h1 className={s.h1}>Guide d&apos;utilisation</h1>
    <p className={s.sub}>Les gestes essentiels pour profiter de votre NeoDrive.</p>
    {GUIDE.map(g => <details key={g.key} className={s.details}>
      <summary>{g.icon} {g.title}</summary>
      <div className={s.detailsBody}><p style={{ margin: 0 }}>{g.intro}</p><ol>{g.steps.map((x, i) => <li key={i}>{x}</li>)}</ol>{g.tip && <p className={s.muted}>💡 {g.tip}</p>}</div>
    </details>)}
    <h2 className={s.h2}>🎬 Vidéos</h2>
    <section className={s.card}><ul className={s.list}>{GUIDE_VIDEOS.map(v => <li key={v.title}><span>{v.title}</span>{v.href ? <a className={s.linkBtn} href={v.href}>Voir</a> : <span className={s.badge}>Bientôt</span>}</li>)}</ul></section>
    <h2 className={s.h2}>📚 Documents à télécharger</h2>
    <section className={s.card}><ul className={s.list}>{GUIDE_PDFS.map(p => <li key={p.href}><span>{p.label}</span><a className={s.linkBtn} href={p.href} target="_blank" rel="noreferrer">Ouvrir</a></li>)}</ul></section>
  </>;
}

function Plus() {
  return <>
    <div className={s.tiles}>
      <a className={s.tile} href="/pieces"><span className={s.tileIcon}>🔩</span><strong>Pièces détachées</strong><span>Le catalogue, prix public, livraison en France</span></a>
      <a className={s.tile} href={REVIEW_URL} target="_blank" rel="noreferrer"><span className={s.tileIcon}>⭐</span><strong>Laisser un avis</strong><span>Votre avis Google nous aide beaucoup</span></a>
      <a className={s.tile} href={REFERRAL_URL}><span className={s.tileIcon}>🎁</span><strong>Parrainage</strong><span>Recommandez NeoDrive à vos proches</span></a>
      <a className={s.tile} href="/faq"><span className={s.tileIcon}>❓</span><strong>Questions fréquentes</strong><span>Recharge, permis, assurance…</span></a>
    </div>
    <ContactCard kind="client" />
  </>;
}

export default function MonEspace() {
  const { account, setAccount, support } = useAccount(api);
  const [cur, go] = useSection(SECTIONS, "commande");
  const [o, setO] = useState<Overview | null>(null); const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try { setO(await api<Overview>("overview")); setErr(""); }
    catch (e) { if ((e as { logout?: boolean }).logout) setAccount(null); else setErr((e as Error).message); }
  }, [setAccount]);
  useEffect(() => { if (account) load(); }, [account, load]); // eslint-disable-line react-hooks/set-state-in-effect -- données du compte
  if (account === undefined) return <Loading kind="client" />;
  if (account === null) return <Login kind="client" api={api} onDone={a => setAccount(a)} />;
  return <main className={s.page}>
    <Header kind="client" account={account} api={api} support={support} />
    {support && <div className={s.support}>Mode support (fondateur) : vous voyez l&apos;espace de ce client, en lecture.</div>}
    {cur === "commande" && <><InstallCard kind="client" /><h1 className={s.h1}>Bonjour{o?.first_name ? ` ${o.first_name}` : ""} 👋</h1><p className={s.sub}>Le suivi de votre commande NeoDrive.</p></>}
    {err && <div className={s.err}>{err}</div>}
    {!o ? (!err && <p className={s.muted}>Chargement…</p>) : <>
      {cur === "commande" && <Commande o={o} />}
      {cur === "documents" && <><h1 className={s.h1}>Mes documents</h1><Documents o={o} reload={load} /></>}
      {cur === "guide" && <Guide />}
      {cur === "sav" && <><h1 className={s.h1}>Service après-vente</h1><p className={s.sub}>Un souci avec votre voiture ? Décrivez-le, ajoutez des photos : un technicien vous rappelle.</p><SavForm api={api} list={o.sav} support={o.support} onDone={load} kind="client" /></>}
      {cur === "plus" && <><h1 className={s.h1}>Plus</h1><Plus /></>}
    </>}
    <BottomNav items={NAV} cur={cur} onGo={go} kind="client" />
  </main>;
}

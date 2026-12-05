"use client";
import { useCallback, useEffect, useState } from "react";
import s from "../_espace/espace.module.css";
import {
  BottomNav, Carnet, ContactCard, DocsUpload, GuideBody, Header, InstallCard, Loading, Login, NewsBell, NewsList, OpenFile, SavForm, UpdateBanner, VideoButton,
  eur, frDate, makeApi, useAccount, useSection, type CarEvent, type ContentItem, type DocRow, type DocType, type SavRow,
} from "../_espace/ui";
import { GUIDE, GUIDE_PDFS, GUIDE_VIDEOS, REFERRAL_URL, REVIEW_URL } from "../../lib/espace-guide";
import { SAV_PROBLEMS } from "../../lib/sav-problems";

/** « NeoDrive — Mon espace » : l'application des clients (commande, ma voiture, documents, guide, SAV, actualités, parrainage, contact). */
const api = makeApi("client");
type Order = { id: number; created_at: string; model: string; color: string; options: string; quantity: number; status: string; step: number; promised: string | null; slot: string | null; delivery: string; city: string; delivered_at: string | null; activated: boolean };
type Invoice = { id: number; number: string; issued_at: string | null; total_ttc: number | null };
type Carte = { id: number; ref: string; status: string; updated_at: string; coc: boolean };
type Car = { reservation_id: number; vin: string; model: string; color: string; activated_at: string; delivered_at: string | null; warranty: { start: string; end: string; active: boolean }; invoice: Invoice | null; invoice_pending: boolean; carte: Carte | null; events: CarEvent[] };
type Overview = { first_name: string; orders: Order[]; invoices: Invoice[]; cartes: Carte[]; cars: Car[]; activable: boolean; news_unread: number; docs: DocRow[]; sav: SavRow[]; doc_types: DocType[]; support: boolean };

const SECTIONS = ["commande", "voiture", "documents", "guide", "sav", "plus", "actus"];
const NAV = [
  { key: "commande", icon: "📦", label: "Commande" },
  { key: "voiture", icon: "🚗", label: "Ma voiture" },
  { key: "documents", icon: "📄", label: "Documents" },
  { key: "guide", icon: "📘", label: "Guide" },
  { key: "sav", icon: "🛠️", label: "SAV" },
  { key: "plus", icon: "☰", label: "Plus" },
];

/** Guide de secours (si le guide en ligne ne répond pas) : le contenu de départ de lib/espace-guide.ts. */
const FALLBACK: ContentItem[] = [
  ...GUIDE.map((g, i) => ({ id: -1 - i, kind: "guide", icon: g.icon, title: g.title, body: [g.intro, ...g.steps.map(x => "- " + x), g.tip ? "💡 " + g.tip : ""].join("\n"), url: null, has_video: false })),
  ...GUIDE_VIDEOS.map((v, i) => ({ id: -100 - i, kind: "video", icon: "🎬", title: v.title, body: "", url: v.href, has_video: false })),
  ...GUIDE_PDFS.map((p, i) => ({ id: -200 - i, kind: "doc", icon: "📚", title: p.label, body: "", url: p.href, has_video: false })),
];

function Commande({ o, go }: { o: Overview; go: (k: string) => void }) {
  if (!o.orders.length) return <section className={s.card}><p className={s.sub}>Nous n&apos;avons pas encore de commande active à afficher. Appelez-nous si vous pensez qu&apos;il s&apos;agit d&apos;une erreur.</p></section>;
  return <>
    {o.activable && <button className={s.btn} style={{ marginBottom: 12 }} onClick={() => go("voiture")}>🔑 Votre voiture est livrée : activez-la avec son numéro de châssis</button>}
    {o.orders.map(r => <section key={r.id} className={s.card}>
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
    {o.cartes.length > 0 && <section className={s.card}><h2 className={s.h2} style={{ marginTop: 0 }}>🪪 Carte grise</h2><ul className={s.list}>{o.cartes.map(c => <li key={c.id}><div><b>{c.status}</b><div className={s.muted}>Dossier {c.ref} · {frDate(c.updated_at)}</div></div></li>)}</ul></section>}
  </>;
}

function Activate({ onDone, support }: { onDone: () => void; support: boolean }) {
  const [vin, setVin] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const clean = vin.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const send = async () => { setBusy(true); setErr(""); try { await api("vin_activate", { vin: clean }); onDone(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return <form className={s.card} onSubmit={e => { e.preventDefault(); send(); }}>
    <h2 className={s.h2} style={{ marginTop: 0 }}>🔑 Activer ma voiture</h2>
    <p className={s.sub}>Entrez le numéro de châssis (VIN) de votre NeoDrive : 17 caractères, sur la carte grise (case E) ou sur la plaque du constructeur. Vous aurez ensuite accès à votre facture, au certificat de conformité, à la garantie et au carnet d&apos;entretien.</p>
    {support ? <p className={s.muted}>Mode support : activation désactivée.</p> : <>
      <input className={`${s.input} ${s.vin}`} value={vin} onChange={e => setVin(e.target.value.toUpperCase().slice(0, 25))} placeholder="Ex. LHB1J2EZ3XX000000" autoCapitalize="characters" autoComplete="off" spellCheck={false} />
      <p className={s.muted} style={{ marginTop: -6 }}>{clean.length}/17 caractères</p>
      {err && <div className={s.err}>{err}</div>}
      <button className={s.btn} disabled={busy || clean.length !== 17}>{busy ? "Vérification…" : "Activer"}</button>
    </>}
  </form>;
}

function Voiture({ o, reload, go }: { o: Overview; reload: () => void; go: (k: string) => void }) {
  return <>
    <h1 className={s.h1}>Ma voiture</h1>
    {o.cars.map(c => <div key={c.reservation_id}>
      <section className={s.card}>
        <div className={s.between}><b style={{ fontSize: 18 }}>{c.model}</b><span className={`${s.badge} ${s.bOk}`}>Activée</span></div>
        <dl className={s.kv}>
          <dt>N° de châssis</dt><dd className={s.vin}>{c.vin}</dd>
          {c.color && <><dt>Couleur</dt><dd>{c.color}</dd></>}
          <dt>Livrée le</dt><dd>{frDate(c.delivered_at || c.activated_at)}</dd>
        </dl>
      </section>
      <section className={s.card}>
        <h2 className={s.h2} style={{ marginTop: 0 }}>🛡️ Garantie 2 ans</h2>
        <p style={{ margin: 0 }}>Du <b>{frDate(c.warranty.start)}</b> au <b>{frDate(c.warranty.end)}</b> <span className={`${s.badge} ${c.warranty.active ? s.bOk : s.bBad}`}>{c.warranty.active ? "En cours" : "Terminée"}</span></p>
        <p className={s.muted}>Un souci couvert par la garantie ? Faites une demande dans l&apos;onglet SAV avec des photos.</p>
      </section>
      <section className={s.card}>
        <h2 className={s.h2} style={{ marginTop: 0 }}>📄 Documents de la voiture</h2>
        <ul className={s.list}>
          <li><div><b>Facture</b><div className={s.muted}>{c.invoice ? `N° ${c.invoice.number} · ${frDate(c.invoice.issued_at)} · ${eur(c.invoice.total_ttc)} TTC` : "En cours de préparation : elle apparaîtra ici dès qu'elle est prête."}</div></div>{c.invoice ? <OpenFile api={api} action="invoice_url" id={c.invoice.id} label="Télécharger" /> : <span className={`${s.badge} ${s.bLive}`}>En préparation</span>}</li>
          <li><div><b>Certificat de conformité</b><div className={s.muted}>{c.carte?.coc ? "Document européen (COC)" : "Pas encore disponible"}</div></div>{c.carte?.coc ? <OpenFile api={api} action="coc_url" id={c.carte.id} /> : <span className={s.badge}>Bientôt</span>}</li>
          <li><div><b>Carte grise</b><div className={s.muted}>{c.carte ? `${c.carte.status} · dossier ${c.carte.ref}` : "Pas encore de dossier"}</div></div></li>
        </ul>
        <button className={`${s.btn} ${s.btnLight} ${s.small}`} style={{ marginTop: 8 }} onClick={() => go("guide")}>📘 Guide d&apos;utilisation</button>
      </section>
      <section className={s.card}>
        <h2 className={s.h2} style={{ marginTop: 0 }}>📒 Carnet d&apos;entretien</h2>
        <Carnet events={c.events} />
      </section>
    </div>)}
    {o.activable || !o.cars.length ? (o.orders.some(r => r.delivered_at) || o.activable ? <Activate onDone={reload} support={o.support} /> : <section className={s.card}><p className={s.sub}>Après la livraison, vous activerez ici votre voiture avec son numéro de châssis pour retrouver tous ses documents.</p></section>) : null}
  </>;
}

function Documents({ o, reload, go }: { o: Overview; reload: () => void; go: (k: string) => void }) {
  return <>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>🧾 Factures et certificat de conformité</h2>
      {o.cars.length ? <>
        {!o.invoices.length ? <p className={s.muted}>Facture en cours de préparation.</p> : <ul className={s.list}>{o.invoices.map(i => <li key={i.id}>
          <div><b>Facture {i.number}</b><div className={s.muted}>{frDate(i.issued_at)} · {eur(i.total_ttc)} TTC</div></div><OpenFile api={api} action="invoice_url" id={i.id} label="Télécharger" />
        </li>)}</ul>}
        <button className={`${s.btn} ${s.btnLight} ${s.small}`} style={{ marginTop: 8 }} onClick={() => go("voiture")}>Voir « Ma voiture »</button>
      </> : <p className={s.muted}>Disponibles après la livraison, une fois votre voiture activée dans « Ma voiture » avec son numéro de châssis.</p>}
    </section>
    <DocsUpload api={api} docs={o.docs} types={o.doc_types} support={o.support} onChange={reload} kind="client" />
  </>;
}

function Guide() {
  const [items, setItems] = useState<ContentItem[] | null>(null);
  useEffect(() => {
    fetch("/api/espace/contenus").then(r => r.json()).then(j => setItems(j.ok && j.items.length ? j.items : FALLBACK)).catch(() => setItems(FALLBACK));
  }, []);
  const list = items || FALLBACK;
  const of = (k: string) => list.filter(c => c.kind === k);
  return <>
    <h1 className={s.h1}>Guide d&apos;utilisation</h1>
    <p className={s.sub}>Les gestes essentiels pour profiter de votre NeoDrive. Disponible aussi hors connexion.</p>
    {of("guide").map(g => <details key={g.id} className={s.details}>
      <summary>{g.icon} {g.title}</summary>
      <div className={s.detailsBody}><GuideBody body={g.body} />{g.has_video && g.id > 0 && <VideoButton api={api} id={g.id} />}{g.url && <a className={s.linkBtn} href={g.url}>En savoir plus</a>}</div>
    </details>)}
    {of("video").length > 0 && <><h2 className={s.h2}>🎬 Vidéos</h2>
      <section className={s.card}><ul className={s.list}>{of("video").map(v => <li key={v.id} style={{ flexWrap: "wrap" }}><span>{v.title}</span>{v.has_video && v.id > 0 ? <VideoButton api={api} id={v.id} /> : v.url ? <a className={s.linkBtn} href={v.url}>Voir</a> : <span className={s.badge}>Bientôt</span>}</li>)}</ul></section></>}
    <h2 className={s.h2}>🧩 Problèmes courants</h2>
    {of("faq").map(f => <details key={f.id} className={s.details}><summary>{f.icon || "❓"} {f.title}</summary><div className={s.detailsBody}><GuideBody body={f.body} /></div></details>)}
    {SAV_PROBLEMS.map(p => <details key={p.id} className={s.details}>
      <summary>{p.icon} {p.title}</summary>
      <div className={s.detailsBody}><p style={{ margin: 0 }}>{p.why}</p><ol>{p.steps.map((x, i) => <li key={i}>{x}</li>)}</ol>{p.warning && <p className={s.muted}>⚠️ {p.warning}</p>}<a className={s.linkBtn} href={`/sav/problemes#${p.id}`}>Fiche complète avec photos</a></div>
    </details>)}
    {of("doc").length > 0 && <><h2 className={s.h2}>📚 Documents à télécharger</h2>
      <section className={s.card}><ul className={s.list}>{of("doc").map(p => <li key={p.id}><span>{p.title}</span>{p.url && <a className={s.linkBtn} href={p.url} target="_blank" rel="noreferrer">Ouvrir</a>}</li>)}</ul></section></>}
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
  const markRead = useCallback(() => setO(x => x ? { ...x, news_unread: 0 } : x), []);
  useEffect(() => { if (account) load(); }, [account, load]); // eslint-disable-line react-hooks/set-state-in-effect -- données du compte
  if (account === undefined) return <Loading kind="client" />;
  // Guide public : consultable sans connexion (et hors ligne grâce au service worker).
  if (account === null && cur === "guide") return <main className={s.page}><UpdateBanner kind="client" /><Header kind="client" /><button className={s.ghost} onClick={() => go("commande")}>‹ Retour à la connexion</button><Guide /></main>;
  if (account === null) return <Login kind="client" api={api} onDone={a => setAccount(a)} footer={<p className={s.sep}><button className={s.ghost} onClick={() => go("guide")}>📘 Guide d&apos;utilisation (sans connexion)</button></p>} />;
  return <main className={s.page}>
    <UpdateBanner kind="client" />
    <Header kind="client" account={account} api={api} support={support}><NewsBell count={o?.news_unread || 0} onClick={() => go("actus")} /></Header>
    {support && <div className={s.support}>Mode support (fondateur) : vous voyez l&apos;espace de ce client, en lecture.</div>}
    {cur === "commande" && <><InstallCard kind="client" /><h1 className={s.h1}>Bonjour{o?.first_name ? ` ${o.first_name}` : ""} 👋</h1><p className={s.sub}>Le suivi de votre commande NeoDrive.</p></>}
    {err && <div className={s.err}>{err}</div>}
    {cur === "guide" ? <Guide /> : !o ? (!err && <p className={s.muted}>Chargement…</p>) : <>
      {cur === "commande" && <Commande o={o} go={go} />}
      {cur === "voiture" && <Voiture o={o} reload={load} go={go} />}
      {cur === "documents" && <><h1 className={s.h1}>Mes documents</h1><Documents o={o} reload={load} go={go} /></>}
      {cur === "sav" && <><h1 className={s.h1}>Service après-vente</h1><p className={s.sub}>Un souci avec votre voiture ? Décrivez-le, ajoutez des photos : un technicien vous rappelle.</p><SavForm api={api} list={o.sav} support={o.support} onDone={load} kind="client" /></>}
      {cur === "plus" && <><h1 className={s.h1}>Plus</h1><Plus /></>}
      {cur === "actus" && <NewsList api={api} support={o.support} onRead={markRead} />}
    </>}
    <BottomNav items={NAV} cur={cur} onGo={go} kind="client" />
  </main>;
}

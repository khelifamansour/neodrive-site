"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import s from "../_espace/espace.module.css";
import SignaturePad from "../livreur/SignaturePad";
import { OpenFile, eur, frDate, type Api } from "../_espace/ui";

/** Onglet « Mes clients » de NeoDrive Pro : le revendeur saisit son client, lui fait signer SON bon de commande au doigt, puis SON bon de livraison. */
type Seller = Record<string, string>;
type Field = { key: string; label: string; hint?: string; required?: boolean };
type Line = { label: string; amount: number };
type Client = { prenom: string; nom: string; adresse: string; cp: string; ville: string; telephone: string; email: string };
type Vehicle = { modele: string; couleur: string; vin: string };
type Terms = { lines: Line[]; acompte: number; paiement: string; delivery_limit: string; delivery_place: string; place: string; comptant: boolean; note: string };
type Order = { id: number; number: string; created_at: string; status: string; client: Client; vehicle: Vehicle; terms: Terms; total_ttc: number; signed_at: string | null; delivered_at: string | null; has_pdf: boolean; has_delivery_pdf: boolean };
type Space = { seller: Seller; seller_fields: Field[]; seller_missing: string[]; orders: Order[]; defaults: { lines: Line[] }; pay: Record<string, string>; checks: { id: string; label: string }[] };
type Draft = { id?: number; client: Client; vehicle: Vehicle; terms: Terms };

const BADGE: Record<string, string> = { brouillon: "À faire signer", "signé": "Commandé", "livré": "Livré", "annulé": "Annulé" };
const num = (v: string) => Math.max(0, Number(String(v).replace(/\s/g, "").replace(",", ".")) || 0);
const inDays = (n: number) => new Date(Date.now() + n * 86400e3).toISOString().slice(0, 10);
const lbl: React.CSSProperties = { display: "block", fontSize: 13, fontWeight: 700, margin: "10px 0 4px" };
const two: React.CSSProperties = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 };

function Input({ label, value, onChange, type = "text", hint, mode }: { label: string; value: string; onChange: (v: string) => void; type?: string; hint?: string; mode?: "numeric" | "decimal" | "tel" | "email" }) {
  return <label style={{ display: "block" }}><span style={lbl}>{label}</span><input className={s.input} type={type} inputMode={mode} value={value} onChange={e => onChange(e.target.value)} />{hint && <small className={s.muted}>{hint}</small>}</label>;
}

function SellerForm({ api, d, onSaved, onClose }: { api: Api; d: Space; onSaved: () => void; onClose?: () => void }) {
  const [f, setF] = useState<Seller>(d.seller); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const save = async () => { setBusy(true); setErr(""); try { await api("dealer_profile_save", { seller: f }); onSaved(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return <section className={s.card}>
    <h2 className={s.h2} style={{ marginTop: 0 }}>🏢 Ma société</h2>
    <p className={s.muted}>Ces informations sont imprimées sur vos bons de commande : c&apos;est votre société qui vend, encaisse et assure les garanties légales.</p>
    {d.seller_fields.map(x => <Input key={x.key} label={`${x.label}${x.required ? " *" : ""}`} value={f[x.key] || ""} onChange={v => setF(o => ({ ...o, [x.key]: v }))} hint={x.hint} />)}
    {err && <div className={s.err}>{err}</div>}
    <div className={s.row} style={{ marginTop: 12 }}>
      <button className={`${s.btn} ${s.btnPro}`} onClick={save} disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
      {onClose && <button className={s.linkBtn} onClick={onClose}>Fermer</button>}
    </div>
  </section>;
}

function OrderForm({ api, d, initial, onDone, onClose }: { api: Api; d: Space; initial: Draft; onDone: (o: Order) => void; onClose: () => void }) {
  const [c, setC] = useState(initial.client); const [v, setV] = useState(initial.vehicle); const [t, setT] = useState(initial.terms);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const total = useMemo(() => Math.round(t.lines.reduce((a, l) => a + (Number(l.amount) || 0), 0) * 100) / 100, [t.lines]);
  const line = (i: number, patch: Partial<Line>) => setT(o => ({ ...o, lines: o.lines.map((l, k) => k === i ? { ...l, ...patch } : l) }));
  const save = async () => {
    setBusy(true); setErr("");
    try { const j = await api<{ order: Order }>("dealer_order_save", { id: initial.id, client: c, vehicle: v, terms: t }); onDone(j.order); }
    catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return <>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>👤 Le client</h2>
      <div style={two}><Input label="Prénom" value={c.prenom} onChange={x => setC(o => ({ ...o, prenom: x }))} /><Input label="Nom *" value={c.nom} onChange={x => setC(o => ({ ...o, nom: x }))} /></div>
      <Input label="Adresse *" value={c.adresse} onChange={x => setC(o => ({ ...o, adresse: x }))} />
      <div style={two}><Input label="Code postal *" value={c.cp} onChange={x => setC(o => ({ ...o, cp: x }))} mode="numeric" /><Input label="Ville *" value={c.ville} onChange={x => setC(o => ({ ...o, ville: x }))} /></div>
      <div style={two}><Input label="Téléphone" value={c.telephone} onChange={x => setC(o => ({ ...o, telephone: x }))} mode="tel" /><Input label="E-mail" value={c.email} onChange={x => setC(o => ({ ...o, email: x }))} mode="email" hint="Il reçoit son bon signé" /></div>
    </section>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>🚗 La voiture</h2>
      <div style={two}><Input label="Modèle" value={v.modele} onChange={x => setV(o => ({ ...o, modele: x }))} /><Input label="Couleur" value={v.couleur} onChange={x => setV(o => ({ ...o, couleur: x }))} /></div>
      <Input label="Numéro de série (VIN)" value={v.vin} onChange={x => setV(o => ({ ...o, vin: x.toUpperCase() }))} hint="Facultatif à la commande, obligatoire à la livraison" />
    </section>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>💶 Le prix</h2>
      <p className={s.muted}>Prix conseillé déjà rempli. Vous restez libre de vos prix : modifiez, ajoutez ou supprimez une ligne.</p>
      {t.lines.map((l, i) => <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 96px 32px", gap: 6, marginTop: 8 }}>
        <input className={s.input} value={l.label} onChange={e => line(i, { label: e.target.value })} aria-label="Libellé" />
        <input className={s.input} inputMode="decimal" value={String(l.amount)} onChange={e => line(i, { amount: num(e.target.value) })} aria-label="Montant TTC" style={{ textAlign: "right" }} />
        <button className={s.ghost} onClick={() => setT(o => ({ ...o, lines: o.lines.filter((_, k) => k !== i) }))} aria-label="Supprimer la ligne">✕</button>
      </div>)}
      <div className={s.row} style={{ marginTop: 10 }}>
        <button className={s.linkBtn} onClick={() => setT(o => ({ ...o, lines: [...o.lines, { label: "", amount: 0 }] }))}>+ Ajouter une ligne</button>
        <button className={s.linkBtn} onClick={() => setT(o => ({ ...o, lines: d.defaults.lines }))}>Remettre le prix conseillé</button>
      </div>
      <p className={s.info} style={{ marginTop: 12, fontSize: 18 }}><b>Total : {eur(total)} TTC</b></p>
      <div style={two}>
        <Input label="Acompte à la commande" value={String(t.acompte || "")} onChange={x => setT(o => ({ ...o, acompte: num(x) }))} mode="decimal" hint="Laissez vide s'il n'y en a pas" />
        <label><span style={lbl}>Moyen de paiement</span><select className={s.input} value={t.paiement} onChange={e => setT(o => ({ ...o, paiement: e.target.value }))}>{Object.entries(d.pay).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      </div>
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 12 }}><input type="checkbox" checked={!t.comptant} onChange={e => setT(o => ({ ...o, comptant: !e.target.checked }))} /><span>Le client finance son achat par un crédit</span></label>
    </section>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>📅 La livraison</h2>
      <Input label="Date limite de livraison *" type="date" value={t.delivery_limit} onChange={x => setT(o => ({ ...o, delivery_limit: x }))} hint="Obligatoire : la date au plus tard à laquelle vous remettez la voiture" />
      <label><span style={lbl}>Lieu de remise</span><select className={s.input} value={t.delivery_place} onChange={e => setT(o => ({ ...o, delivery_place: e.target.value }))}><option value="retrait">Dans mon établissement</option><option value="domicile">Chez le client</option></select></label>
      <label><span style={lbl}>Où le bon est-il signé ?</span><select className={s.input} value={t.place} onChange={e => setT(o => ({ ...o, place: e.target.value }))}><option value="etablissement">Dans mon établissement</option><option value="hors">À distance ou chez le client</option></select></label>
      {t.place === "hors" && <p className={s.info} style={{ marginTop: 8 }}>Hors de votre établissement, le client a 14 jours pour se rétracter après la livraison. Le bon le lui indique et contient le formulaire.</p>}
      <label style={{ display: "block" }}><span style={lbl}>Précisions (facultatif)</span><textarea className={s.area} style={{ minHeight: 60 }} value={t.note} onChange={e => setT(o => ({ ...o, note: e.target.value }))} /></label>
    </section>
    {err && <div className={s.err}>{err}</div>}
    <div className={s.row}>
      <button className={`${s.btn} ${s.btnPro}`} onClick={save} disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer et passer à la signature"}</button>
      <button className={s.linkBtn} onClick={onClose}>Retour</button>
    </div>
  </>;
}

function SignOrder({ api, o, d, onDone, onEdit, onClose }: { api: Api; o: Order; d: Space; onDone: (o: Order, msg: string) => void; onEdit: () => void; onClose: () => void }) {
  const [png, setPng] = useState<string | null>(null); const [accept, setAccept] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const solde = Math.max(0, Math.round((o.total_ttc - o.terms.acompte) * 100) / 100);
  const sign = async () => {
    setBusy(true); setErr("");
    try {
      const j = await api<{ order: Order; mailed: { client: boolean; seller: boolean } }>("dealer_order_sign", { id: o.id, signature: png, accept });
      onDone(j.order, `Bon ${j.order.number} signé.${j.mailed.client ? " Le client l'a reçu par e-mail." : " Pensez à le remettre au client (bouton « Bon de commande »)."}`);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return <>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>🧾 Bon de commande {o.number}</h2>
      <p className={s.muted}>Vendeur : <b>{d.seller.company}</b></p>
      <ul className={s.list}>
        <li><span>Client</span><b>{o.client.prenom} {o.client.nom}</b></li>
        <li><span>Adresse</span><span style={{ textAlign: "right" }}>{o.client.adresse}, {o.client.cp} {o.client.ville}</span></li>
        <li><span>Véhicule</span><b>{o.vehicle.modele}{o.vehicle.couleur ? `, ${o.vehicle.couleur}` : ""} (neuf)</b></li>
        {o.terms.lines.map((l, i) => <li key={i}><span>{l.label}</span><span>{eur(l.amount)}</span></li>)}
        <li><b>Total TTC</b><b>{eur(o.total_ttc)}</b></li>
        <li><span>Paiement</span><span style={{ textAlign: "right" }}>{o.terms.acompte > 0 ? `Acompte ${eur(o.terms.acompte)}, solde ${eur(solde)} à la remise` : "En totalité à la remise du véhicule"} · {d.pay[o.terms.paiement]}</span></li>
        <li><span>Livraison au plus tard le</span><b>{o.terms.delivery_limit ? frDate(o.terms.delivery_limit) : "à compléter"}</b></li>
      </ul>
      <button className={s.linkBtn} onClick={onEdit}>Modifier</button>
    </section>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>✍️ Signature du client</h2>
      <p className={s.muted}>Tendez le téléphone à votre client. Les conditions générales de vente de {d.seller.company} (garanties légales, livraison, {o.terms.place === "hors" ? "rétractation de 14 jours" : "absence de rétractation en établissement"}, médiation) sont imprimées au verso du bon.</p>
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "10px 0" }}><input type="checkbox" checked={accept} onChange={e => setAccept(e.target.checked)} /><span>J&apos;ai lu le bon de commande et les conditions générales de vente, et je les accepte. <b>Lu et approuvé, bon pour commande.</b></span></label>
      <SignaturePad onChange={setPng} btnClass={s.linkBtn} />
      {err && <div className={s.err} style={{ marginTop: 10 }}>{err}</div>}
      <div className={s.row} style={{ marginTop: 12 }}>
        <button className={`${s.btn} ${s.btnPro}`} onClick={sign} disabled={busy || !png || !accept}>{busy ? "Création du bon…" : "Valider la commande"}</button>
        <button className={s.linkBtn} onClick={onClose}>Plus tard</button>
      </div>
    </section>
  </>;
}

function Deliver({ api, o, d, onDone, onClose }: { api: Api; o: Order; d: Space; onDone: (o: Order, msg: string) => void; onClose: () => void }) {
  const [vin, setVin] = useState(o.vehicle.vin); const [km, setKm] = useState(""); const [checks, setChecks] = useState<Record<string, boolean>>({}); const [reserves, setReserves] = useState("");
  const [paid, setPaid] = useState(String(Math.max(0, o.total_ttc - o.terms.acompte))); const [mode, setMode] = useState(o.terms.paiement);
  const [png, setPng] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const send = async () => {
    setBusy(true); setErr("");
    try {
      const j = await api<{ order: Order; mailed: { client: boolean } }>("dealer_order_deliver", { id: o.id, vin, signature: png, delivery: { km: num(km), checks, reserves, paid: num(paid), pay_mode: mode } });
      onDone(j.order, `Livraison enregistrée.${j.mailed.client ? " Le client a reçu son bon de livraison par e-mail." : ""}`);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return <>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>🔑 Livraison – {o.client.prenom} {o.client.nom}</h2>
      <Input label="Numéro de série (VIN) *" value={vin} onChange={x => setVin(x.toUpperCase())} hint="17 caractères, sur la plaque du véhicule" />
      <div style={two}><Input label="Kilométrage" value={km} onChange={setKm} mode="numeric" /><Input label="Montant reçu ce jour" value={paid} onChange={setPaid} mode="decimal" /></div>
      <label><span style={lbl}>Moyen de paiement</span><select className={s.input} value={mode} onChange={e => setMode(e.target.value)}>{Object.entries(d.pay).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
    </section>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>✅ À vérifier avec le client</h2>
      {d.checks.map(c => <label key={c.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "8px 0" }}><input type="checkbox" checked={!!checks[c.id]} onChange={e => setChecks(o2 => ({ ...o2, [c.id]: e.target.checked }))} /><span>{c.label}</span></label>)}
      <label style={{ display: "block" }}><span style={lbl}>Réserves du client (facultatif)</span><textarea className={s.area} style={{ minHeight: 60 }} value={reserves} onChange={e => setReserves(e.target.value)} placeholder="Ex. petite rayure sur l'aile arrière droite" /></label>
    </section>
    <section className={s.card}>
      <h2 className={s.h2} style={{ marginTop: 0 }}>✍️ Signature du client</h2>
      <SignaturePad onChange={setPng} btnClass={s.linkBtn} />
      {err && <div className={s.err} style={{ marginTop: 10 }}>{err}</div>}
      <div className={s.row} style={{ marginTop: 12 }}>
        <button className={`${s.btn} ${s.btnPro}`} onClick={send} disabled={busy || !png}>{busy ? "Création du bon…" : "Valider la livraison"}</button>
        <button className={s.linkBtn} onClick={onClose}>Retour</button>
      </div>
    </section>
  </>;
}

export default function Clients({ api, support }: { api: Api; support: boolean }) {
  const [d, setD] = useState<Space | null>(null); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  const [screen, setScreen] = useState<{ k: "list" } | { k: "seller" } | { k: "form"; draft: Draft } | { k: "sign"; id: number } | { k: "deliver"; id: number }>({ k: "list" });
  const load = useCallback(async () => { try { setD(await api<Space>("dealer_space")); setErr(""); } catch (e) { setErr((e as Error).message); } }, [api]);
  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect -- chargement initial
  const back = (m = "") => { setMsg(m); setScreen({ k: "list" }); load(); window.scrollTo(0, 0); };
  if (!d) return <><h1 className={s.h1}>Mes clients</h1><p className={s.muted}>{err || "Chargement…"}</p></>;
  const blank = (): Draft => ({ client: { prenom: "", nom: "", adresse: "", cp: "", ville: "", telephone: "", email: "" }, vehicle: { modele: "NeoDrive Confort", couleur: "", vin: "" }, terms: { lines: d.defaults.lines, acompte: 0, paiement: "virement", delivery_limit: inDays(30), delivery_place: "retrait", place: "etablissement", comptant: true, note: "" } });
  const find = (id: number) => d.orders.find(o => o.id === id);
  const cancel = async (o: Order) => {
    if (!confirm(o.status === "brouillon" ? "Supprimer ce brouillon ?" : `Annuler la commande de ${o.client.prenom} ${o.client.nom} ?`)) return;
    try { await api("dealer_order_cancel", { id: o.id }); back(o.status === "brouillon" ? "Brouillon supprimé." : "Commande annulée."); } catch (e) { setErr((e as Error).message); }
  };

  if (screen.k === "seller") return <><h1 className={s.h1}>Ma société</h1><SellerForm api={api} d={d} onSaved={() => back("Fiche de la société enregistrée.")} onClose={() => back()} /></>;
  if (screen.k === "form") return <><h1 className={s.h1}>{screen.draft.id ? "Modifier le bon" : "Nouveau client"}</h1><OrderForm api={api} d={d} initial={screen.draft} onClose={() => back()} onDone={async o => { await load(); setScreen({ k: "sign", id: o.id }); window.scrollTo(0, 0); }} /></>;
  if (screen.k === "sign") { const o = find(screen.id); if (o) return <><h1 className={s.h1}>Signature</h1><SignOrder api={api} o={o} d={d} onClose={() => back()} onEdit={() => setScreen({ k: "form", draft: { id: o.id, client: o.client, vehicle: o.vehicle, terms: o.terms } })} onDone={(_, m) => back(m)} /></>; }
  if (screen.k === "deliver") { const o = find(screen.id); if (o) return <><h1 className={s.h1}>Livraison</h1><Deliver api={api} o={o} d={d} onClose={() => back()} onDone={(_, m) => back(m)} /></>; }

  const live = d.orders.filter(o => o.status !== "annulé");
  const ca = live.filter(o => o.status !== "brouillon").reduce((a, o) => a + o.total_ttc, 0);
  return <>
    <h1 className={s.h1}>Mes clients</h1>
    <p className={s.sub}>Vos bons de commande et de livraison, au nom de votre société, signés sur le téléphone.</p>
    {msg && <div className={s.ok}>{msg}</div>}
    {err && <div className={s.err}>{err}</div>}
    {d.seller_missing.length > 0 && !support ? <>
      <p className={s.info}>Avant votre premier bon, renseignez votre société : elle figure comme vendeur sur chaque document.</p>
      <SellerForm api={api} d={d} onSaved={() => back("Fiche de la société enregistrée. Vous pouvez créer votre premier bon.")} />
    </> : <>
      {!support && <button className={`${s.btn} ${s.btnPro}`} onClick={() => { setMsg(""); setScreen({ k: "form", draft: blank() }); window.scrollTo(0, 0); }}>+ Nouveau client</button>}
      <section className={s.card} style={{ marginTop: 12 }}>
        <div className={s.between}><h2 className={s.h2} style={{ margin: 0 }}>📋 Suivi</h2><span className={s.muted}>{live.filter(o => o.status !== "brouillon").length} commande(s) · {eur(ca)} TTC</span></div>
        {!d.orders.length ? <p className={s.muted}>Aucun client pour le moment. Créez votre premier bon de commande : le prix conseillé est déjà rempli.</p> : <ul className={s.list}>{d.orders.map(o => <li key={o.id} style={{ display: "block" }}>
          <div className={s.between}><div><b>{o.client.prenom} {o.client.nom}</b><div className={s.muted}>{o.number} · {frDate(o.created_at)} · {o.vehicle.modele}{o.vehicle.couleur ? `, ${o.vehicle.couleur}` : ""} · {eur(o.total_ttc)}</div></div><span className={`${s.badge} ${o.status === "livré" ? s.bOk : o.status === "annulé" ? s.bBad : s.bLive}`}>{BADGE[o.status] || o.status}</span></div>
          <div className={s.row} style={{ marginTop: 8 }}>
            {o.status === "brouillon" && !support && <button className={`${s.btn} ${s.btnPro} ${s.small}`} onClick={() => setScreen({ k: "sign", id: o.id })}>Faire signer</button>}
            {o.status === "signé" && !support && <button className={`${s.btn} ${s.btnPro} ${s.small}`} onClick={() => setScreen({ k: "deliver", id: o.id })}>Livrer</button>}
            {o.has_pdf && <OpenFile api={(a, b) => api(a, { ...b, doc: "commande" })} action="dealer_doc_url" id={o.id} label="Bon de commande" />}
            {o.has_delivery_pdf && <OpenFile api={(a, b) => api(a, { ...b, doc: "livraison" })} action="dealer_doc_url" id={o.id} label="Bon de livraison" />}
            {o.client.telephone && <a className={s.linkBtn} href={`tel:${o.client.telephone.replace(/\s/g, "")}`}>Appeler</a>}
            {(o.status === "brouillon" || o.status === "signé") && !support && <button className={s.ghost} onClick={() => cancel(o)}>{o.status === "brouillon" ? "Supprimer" : "Annuler"}</button>}
          </div>
        </li>)}</ul>}
      </section>
      {!support && <button className={s.linkBtn} onClick={() => setScreen({ k: "seller" })}>🏢 Modifier les informations de ma société</button>}
    </>}
  </>;
}

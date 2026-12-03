"use client";
import { useEffect, useMemo, useState } from "react";
import { PARTS_DISCOUNT, PRO_OFFERS, exclusivityFor, proQuote, validSiren } from "../../lib/pro-pricing";
import { departmentFromPostalCode } from "../../lib/neodrive-pricing";
import { DEPARTEMENTS } from "../../lib/departements";
import s from "./pro.module.css";


export default function ProSimulator() {
  const [id, setId] = useState({ company: "", siren: "", contact_name: "", phone: "", email: "", postal_code: "", website: "" });
  const [unlocked, setUnlocked] = useState(false);
  const [offer, setOffer] = useState<string>("lot3");
  const [message, setMessage] = useState("");
  const [pickup, setPickup] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState("");
  const set = (k: string, v: string) => setId(p => ({ ...p, [k]: v }));
  const q = useMemo(() => proQuote(offer, id.postal_code, pickup), [offer, id.postal_code, pickup]);
  const dept = useMemo(() => departmentFromPostalCode(id.postal_code), [id.postal_code]);
  const ex = useMemo(() => exclusivityFor(dept), [dept]);
  const [taken, setTaken] = useState<Record<string, string>>({});
  const [wantExclu, setWantExclu] = useState(false);
  useEffect(() => {
    if (!unlocked) return;
    fetch("/api/pro/exclusivites").then(r => r.json()).then(j => setTaken(Object.fromEntries((j?.taken || []).map((t: any) => [t.dept, t.status])))).catch(() => {});
  }, [unlocked]);
  const exFree = ex ? !taken[ex.dept] : false;

  function unlock(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (!id.company || id.phone.replace(/\D/g, "").length < 9) return setErr("Indiquez votre société et votre téléphone.");
    if (!/^\d{5}$/.test(id.postal_code)) return setErr("Indiquez le code postal de votre établissement (5 chiffres).");
    setUnlocked(true);
  }
  async function order() {
    setErr("");
    const sirenDigits = id.siren.replace(/\D/g, "").slice(0, 9);
    if (id.siren.trim() && !validSiren(sirenDigits)) return setErr("Ce numéro SIRET ou SIREN ne semble pas valide. Vous pouvez aussi le laisser vide.");
    setState("sending");
    const r = await fetch("/api/pro/devis", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...id, siren: id.siren.replace(/\D/g, "").slice(0, 9), offer, message, pickup, exclusivity: wantExclu && offer === "lot13" }) }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (r?.ok && j?.ok) setState("done"); else { setState("idle"); setErr(j?.error || "Envoi impossible, réessayez."); }
  }

  if (!unlocked) return (
    <form className={s.gate} onSubmit={unlock}>
      <div className={s.gateHead}><span className={s.eyebrow}>SIMULATEUR DE DEVIS PRO</span><h2>Votre demande de devis revendeur.</h2><p>Trois informations suffisent. Nous vous demanderons le SIRET seulement au moment de la commande.</p></div>
      <label>Société *<input required value={id.company} onChange={e => set("company", e.target.value)} placeholder="Garage Dupont" /></label>
      <label>Téléphone *<input required type="tel" value={id.phone} onChange={e => set("phone", e.target.value)} /></label>
      <label>Code postal de l'établissement *<input required inputMode="numeric" maxLength={5} value={id.postal_code} onChange={e => set("postal_code", e.target.value)} /></label>
      <input className={s.hp} tabIndex={-1} autoComplete="off" aria-hidden="true" value={id.website} onChange={e => set("website", e.target.value)} />
      {err && <p className={s.err}>{err}</p>}
      <button className={s.primary}>Continuer</button>
    </form>
  );

  if (state === "done") return <div className={s.done}><b>Votre demande de commande est envoyée ✅</b><p>Nous vous rappelons sous 48 h pour la confirmer.{id.email ? " Le récapitulatif vient de vous être envoyé par e-mail." : ""}</p><a className={s.secondary} href="/catalogue">📖 Feuilleter le catalogue en attendant</a></div>;

  return (
    <div className={s.sim}>
      <div className={s.gateHead}><span className={s.eyebrow}>{id.company.toUpperCase()} · {id.postal_code}</span><h2>Choisissez votre commande.</h2></div>
      <div className={s.offers}>
        {PRO_OFFERS.map(o => (
          <button key={o.key} type="button" className={offer === o.key ? s.offerOn : s.offer} onClick={() => { setOffer(o.key); if (o.key !== "lot13") setWantExclu(false); }}>
            <span>{o.short}</span><small>{o.note}</small>
          </button>
        ))}
      </div>
      <label className={s.excluCheck}><input type="checkbox" checked={pickup} onChange={e => setPickup(e.target.checked)} /> Je viens chercher les voitures à votre dépôt de Gennevilliers (enlèvement gratuit)</label>
      {!q.ok ? <p className={s.err}>{q.reason}. Contactez-nous pour un devis personnalisé.</p> : (
        <div className={s.quote}>
          <div className={s.lines}>
            <h3>{q.offer.label} · NeoDrive Confort</h3>
            <p>Nos tarifs revendeur sont personnalisés selon le volume, le lieu et votre projet. Nous vous les communiquons directement par téléphone, sous 48 h.</p>
            <p>{q.pickup ? "Enlèvement à notre dépôt de Gennevilliers." : "Transport possible par notre transporteur, payé directement par vous."}</p>
          </div>
          <div className={s.resale}>
            <h3>Conditions revendeur</h3>
            <p className={s.hint}>Carte grise : vous la faites vous-même, ou nous la faisons pour vous. Vendu sans garantie constructeur. Garantie pièces : pièces défectueuses à −50 % pendant 2 ans après la vente à votre client, toutes les autres pièces à −{Math.round(PARTS_DISCOUNT * 100)} %, et un accompagnement technique en visio.</p>
          </div>
        </div>
      )}
      {ex && (
        <div className={s.exclu}>
          <div className={s.excluHead}>
            <span className={s.eyebrow}>EXCLUSIVITÉ DÉPARTEMENTALE</span>
            <h3>{ex.name} ({ex.dept}) : {exFree ? <em className={s.free}>disponible</em> : <em className={s.taken}>déjà réservée</em>}</h3>
            <p>Devenez le seul partenaire NeoDrive du département en vous engageant sur 10 % du marché du neuf. Le marché de l’occasion, 2 à 3 fois plus grand, est votre potentiel en plus.</p>
          </div>
          <div className={s.excluGrid}>
            <article><span>Marché neuf estimé</span><b>≈ {ex.market}</b><small>+ ≈ {ex.usedMarket} occasions / an</small></article>
            <article><span>Objectif annuel (10 %)</span><b>{ex.annualTarget}</b><small>NeoDrive / an</small></article>
            <article><span>1re commande</span><b>{ex.firstOrder}</b><small>lot de 13</small></article>
            <article><span>À 6 mois</span><b>{ex.sixMonthTarget}</b><small>commandées au total</small></article>
          </div>
          <p className={s.hint2}>Exclusivité vis-à-vis des autres partenaires NeoDrive du département. Point d'étape tous les 6 mois : sous 70 % de l'objectif, l'exclusivité est retirée et vous restez distributeur. Les ventes en ligne NeoDrive continuent au même prix ; les clients de votre département qui veulent voir ou essayer vous sont transmis en priorité.</p>
          {exFree && <label className={s.excluCheck}><input type="checkbox" checked={wantExclu} onChange={e => { setWantExclu(e.target.checked); if (e.target.checked) setOffer("lot13"); }} /> Je demande l'exclusivité sur {ex.name} (commande d'un lot de 13)</label>}
          <details className={s.map}><summary>Voir la carte des exclusivités par département</summary>
            <div className={s.mapGrid}>{Object.entries(DEPARTEMENTS).map(([code, [name]]) => <span key={code} title={name} className={taken[code] ? s.cellTaken : code === ex.dept ? s.cellMine : s.cellFree}>{code}</span>)}</div>
            <p className={s.legendRow}><i className={s.cellFree}>&nbsp;</i> disponible <i className={s.cellTaken}>&nbsp;</i> réservé <i className={s.cellMine}>&nbsp;</i> votre département</p>
          </details>
        </div>
      )}
      <div className={s.gate} style={{ marginTop: 16 }}>
        <label>Votre nom<input value={id.contact_name} onChange={e => set("contact_name", e.target.value)} /></label>
        <label>E-mail<input type="email" value={id.email} onChange={e => set("email", e.target.value)} placeholder="pour recevoir votre devis" /></label>
        <label>SIRET ou SIREN<input inputMode="numeric" value={id.siren} onChange={e => set("siren", e.target.value)} placeholder="facultatif, pour préparer le bon de commande" /></label>
      </div>
      <label className={s.msg}>Un message, une question ?<textarea rows={3} value={message} onChange={e => setMessage(e.target.value)} placeholder="Date souhaitée, couleur, questions…" /></label>
      {err && <p className={s.err}>{err}</p>}
      <div className={s.actions}>
        <button className={s.primary} disabled={!q.ok || state === "sending"} onClick={order}>{state === "sending" ? "Envoi…" : wantExclu ? "Réserver ma commande et mon exclusivité" : "Réserver ma commande"}</button>
        <a className={s.secondary} href="/catalogue-revendeurs-neodrive.pdf" target="_blank">📖 Catalogue revendeurs (PDF)</a>
      </div>
      <p className={s.legal}>Réservation sans paiement en ligne : NeoDrive vous rappelle sous 48 h pour confirmer la commande (nous vérifions la société avant l’enlèvement). Acompte de 30 % à la confirmation, solde par virement avant le départ du camion ou l’enlèvement. Tarifs communiqués sur devis.</p>
    </div>
  );
}

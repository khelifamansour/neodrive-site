"use client";
/**
 * Crédit : NeoDrive Confort (en stock) uniquement. Le client laisse ses coordonnées, reçoit le lien du
 * comparateur (Chrome Advisor) à l'écran, par SMS et par e-mail, et la personne qui le suit est alertée.
 * NeoDrive ne recueille pas ses justificatifs et ne le conseille pas sur le prêt.
 */
import { useState } from "react";
import { VEHICLES, calculateQuote } from "../../lib/neodrive-pricing";
import { CHROME_MENTION, APPORT, APPORT_LOAN, CONFORT_LOAN, CREDIT_DURATIONS, CREDIT_WARNING, creditExampleText, monthlyPayment } from "../../lib/neodrive-finance";
import { frMobile } from "../../lib/credit";
import { makeFinanceDevis } from "../../lib/devis-financement-pdf";
import { savePdf } from "../../lib/save-pdf";
import r from "../reservation-devis/reservation.module.css";
import s from "./financement.module.css";

const eur = (n: number, d = 0) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
const card: React.CSSProperties = { background: "#fff", border: "1px solid #ece6dd", borderRadius: 22, padding: "22px 20px", marginTop: 18 };
const field: React.CSSProperties = { display: "block", width: "100%", boxSizing: "border-box", padding: "14px 12px", border: "1.5px solid #ddd5ca", borderRadius: 12, font: "inherit", fontSize: 16, background: "#fff" };
const lab: React.CSSProperties = { display: "block", fontSize: 13, fontWeight: 700, color: "#435063", margin: "10px 0 4px" };

export default function CreditConfort() {
  const [months, setMonths] = useState<number>(84);
  const [apport, setApport] = useState<number>(APPORT);
  const amount = apport ? APPORT_LOAN : CONFORT_LOAN;
  const month = (m: number) => monthlyPayment(amount, m);

  return <main className={`${r.page} ${s.page}`}>
    <section style={{ ...card, marginTop: 0, background: "#f6efe4", textAlign: "center", padding: "26px 16px" }}>
      <span className={r.kicker}><i /> NeoDrive Confort · en stock</span>
      <h1 style={{ fontSize: "clamp(26px,6vw,40px)", lineHeight: 1.1, margin: "14px 0 4px" }}>Votre voiture sans permis à crédit</h1>
      <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", margin: "12px 0" }}>
        {[APPORT, 0].map(x => <button type="button" key={x} onClick={() => setApport(x)} aria-pressed={apport === x} style={{ padding: "10px 16px", borderRadius: 999, border: apport === x ? "2.5px solid #e8592a" : "1.5px solid #ddd5ca", background: apport === x ? "#fff" : "transparent", font: "inherit", fontSize: 15, fontWeight: 800, cursor: "pointer" }}>{x ? `Avec ${eur(x)} d’apport` : "Sans apport"}</button>)}
      </div>
      <p style={{ margin: 0, lineHeight: 1 }}><span style={{ fontSize: 18, fontWeight: 700 }}>environ </span><strong style={{ fontSize: "clamp(56px,17vw,104px)", color: "#e8592a", letterSpacing: -2 }}>{Math.ceil(month(months))} €</strong><span style={{ fontSize: 22, fontWeight: 800 }}> /mois*</span></p>
      <p style={{ margin: "4px 0 12px", fontSize: 15 }}>{apport ? `avec ${eur(apport)} d’apport` : "sans apport"}, sur {months} mois, pour {eur(amount)} empruntés</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 8, maxWidth: 520, margin: "0 auto" }}>
        {CREDIT_DURATIONS.map(m => <button type="button" key={m} onClick={() => setMonths(m)} aria-pressed={months === m} style={{ padding: "10px 4px", borderRadius: 14, border: months === m ? "2.5px solid #e8592a" : "1.5px solid #ddd5ca", background: "#fff", font: "inherit", cursor: "pointer" }}>
          <b style={{ display: "block", fontSize: 21 }}>{Math.ceil(month(m))} €</b><small style={{ color: "#666" }}>sur {m} mois</small>
        </button>)}
      </div>
      <p style={{ margin: "12px 0 0", fontSize: 13, color: "#555" }}>* Donné à titre indicatif. Pour votre montant exact, faites la simulation et votre demande sur le simulateur. Exemple complet en bas de page.</p>
      <p style={{ margin: "6px 0 0", fontSize: 13.5, fontWeight: 800 }}>{CREDIT_WARNING}</p>
      <a href="#demande" className={r.btnPrimary} style={{ display: "block", maxWidth: 460, margin: "16px auto 0", textAlign: "center" }}>Faire ma demande de crédit →</a>
    </section>

    <DemandeForm />

    <ol className={s.howto}>
      <li><b>1</b><div><strong>Laissez vos coordonnées</strong><small>Vous recevez le lien tout de suite, par SMS et e-mail</small></div></li>
      <li><b>2</b><div><strong>Faites votre demande en ligne</strong><small>Vous la remplissez et l’envoyez vous-même, l’organisme répond</small></div></li>
      <li><b>3</b><div><strong>Nous vous appelons</strong><small>Dès que le prêt est versé, nous programmons votre livraison</small></div></li>
    </ol>

    <section style={card}>
      <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>Seule la Confort se finance</h2>
      <p style={{ margin: 0, fontSize: 15.5, lineHeight: 1.6 }}>La <b>NeoDrive Confort</b> ({eur(VEHICLES.confort.price)}) est en stock et livrée rapidement : c’est la seule proposée à crédit. L’Essentielle et la Confort Plus sont <b>sur commande, avec un délai plus long, et se paient comptant</b>. <a href="/produit">Voir la gamme</a></p>
    </section>

    <p className={s.legal}><b>{CREDIT_WARNING}</b> * {creditExampleText()} La demande se fait directement sur le comparateur de prêt personnel de Chrome Advisor, courtier en crédit (ORIAS 19 004 324). NeoDrive n’est ni prêteur ni courtier.</p>
  </main>;
}

function DemandeForm() {
  const [f, setF] = useState({ prenom: "", nom: "", telephone: "", email: "", code_postal: "", ville: "" });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [done, setDone] = useState<{ ref: string; token: string; code: string; montant: number } | null>(null);
  const [declared, setDeclared] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF(v => ({ ...v, [k]: k === "code_postal" ? e.target.value.replace(/\D/g, "").slice(0, 5) : e.target.value }));
  const ok = !!(f.prenom.trim() && f.nom.trim() && frMobile(f.telephone) && /^\d{5}$/.test(f.code_postal) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email));

  const go = async (e: React.FormEvent) => {
    e.preventDefault(); if (!ok || busy) return; setBusy(true); setErr("");
    const res = await fetch("/api/financement/etude", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) }).then(x => x.json()).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setErr(res?.error || "L’envoi n’a pas abouti. Réessayez, ou appelez le 06 89 78 17 10.");
    setDone(res);
  };
  const devis = async () => {
    try {
      const q = calculateQuote("confort", f.code_postal, true);
      const pdf = await makeFinanceDevis({ ref: done!.ref, modele: VEHICLES.confort.label, prixVehicule: q.vehiclePrice, carteGrise: q.registrationPrice, livraison: q.delivery.status === "estimated" ? q.delivery.price : null, total: q.total, prenom: f.prenom, nom: f.nom, email: f.email, telephone: f.telephone, adresse: "", codePostal: f.code_postal, ville: f.ville });
      await savePdf(pdf, "devis-neodrive-" + done!.ref + ".pdf");
    } catch { setErr("Le devis n’a pas pu être créé. Nous vous l’enverrons sur demande."); }
  };
  const declare = async () => {
    const res = await fetch("/api/financement/dossier", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: done!.token, action: "declare" }) }).then(x => x.json()).catch(() => null);
    if (res?.ok) setDeclared(true); else setErr(res?.error || "Enregistrement impossible, réessayez.");
  };

  if (done) return <section id="demande" style={{ ...card, border: "2.5px solid #e8592a", textAlign: "center" }}>
    <h2 style={{ margin: 0, fontSize: 23 }}>✅ C’est noté, {f.prenom}</h2>
    <p style={{ margin: "8px 0 14px", fontSize: 16, lineHeight: 1.5 }}>Faites votre demande maintenant. Montant à indiquer : <b style={{ fontSize: 20 }}>{eur(done.montant)}</b><br /><small>ou {eur(APPORT_LOAN)} si vous mettez {eur(APPORT)} d’apport</small></p>
    <a href={"/c/" + done.code} target="_blank" rel="noreferrer" className={r.btnPrimary} style={{ display: "block", textAlign: "center", fontSize: 18 }}>Faire ma demande de crédit →</a>
    <p style={{ margin: "8px 0 0", fontWeight: 800 }}>{CHROME_MENTION}</p>
    <p style={{ margin: "14px 0 0", fontSize: 14.5, lineHeight: 1.55, color: "#444" }}>Gardez sous la main : pièce d’identité, revenus, RIB, date d’ouverture de votre compte et, si vous travaillez, date de votre contrat. Le lien vous est aussi envoyé par SMS et e-mail, et nous vous appelons.</p>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", marginTop: 16 }}>
      <button type="button" onClick={devis} className={r.btnGhost}>Télécharger mon devis</button>
      {declared ? <span style={{ padding: "12px 14px", borderRadius: 12, background: "#eaf7ef", fontWeight: 700 }}>✅ Merci, nous vous rappelons</span> : <button type="button" onClick={declare} className={r.btnGhost}>J’ai envoyé ma demande</button>}
    </div>
    {err ? <p role="alert" style={{ color: "#c0392b" }}>{err}</p> : null}
  </section>;

  return <form id="demande" onSubmit={go} style={{ ...card, border: "2.5px solid #e8592a" }}>
    <h2 style={{ margin: "0 0 4px", fontSize: 22 }}>Recevez le lien pour votre demande</h2>
    <p style={{ margin: 0, color: "#7a8594", fontSize: 14 }}>NeoDrive Confort · {eur(VEHICLES.confort.price)} + livraison et préparation 350 € + carte grise 150 €. Gratuit et sans engagement.</p>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: "0 12px" }}>
      <label><span style={lab}>Prénom</span><input style={field} value={f.prenom} onChange={set("prenom")} autoComplete="given-name" required /></label>
      <label><span style={lab}>Nom</span><input style={field} value={f.nom} onChange={set("nom")} autoComplete="family-name" required /></label>
      <label><span style={lab}>Portable</span><input style={field} type="tel" value={f.telephone} onChange={set("telephone")} autoComplete="tel" placeholder="06 ou 07" required /></label>
      <label><span style={lab}>E-mail</span><input style={field} type="email" value={f.email} onChange={set("email")} autoComplete="email" required /></label>
      <label><span style={lab}>Code postal</span><input style={field} inputMode="numeric" value={f.code_postal} onChange={set("code_postal")} autoComplete="postal-code" required /></label>
      <label><span style={lab}>Ville</span><input style={field} value={f.ville} onChange={set("ville")} autoComplete="address-level2" /></label>
    </div>
    <button type="submit" className={r.btnPrimary} disabled={!ok || busy} style={{ width: "100%", marginTop: 16, fontSize: 18 }}>{busy ? "Envoi…" : "Recevoir mon lien →"}</button>
    <p style={{ margin: "8px 0 0", fontSize: 12.5, color: "#7a8594" }}>En validant, vous acceptez que NeoDrive vous envoie ce lien et vous rappelle au sujet de votre demande. <a href="/politique-de-confidentialite" style={{ color: "inherit" }}>Vos données</a>.</p>
    {err ? <p role="alert" style={{ color: "#c0392b", marginTop: 8 }}>{err}</p> : null}
  </form>;
}

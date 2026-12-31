"use client";
import { useEffect, useState } from "react";
import CallbackForm from "../_components/CallbackForm";
import RegistrationIncludes from "../_components/RegistrationIncludes";
import { REGISTRATION_SENTENCE, REGISTRATION_PRICE, REGISTRATION_LABEL, DELIVERY_FLAT_LABEL, DELIVERY_FLAT_DETAIL } from "../../lib/neodrive-pricing";

/** Prix livré : code postal ou ville → prix public de chaque modèle + livraison, boutons « Réserver » et « Je veux être rappelé ». */
type Model = { key: string; label: string; price: number; total: number | null; availability: string; inStock: boolean; delivery: number | null; deliveryLabel: string };
type Quote = { ville: string; code_postal: string; departement: string | null; choix?: { ville: string; code_postal: string }[]; delivery: { price: number | null; reason?: string }; miseALaRoute: number; models: Model[] };
const C = { orange: "#f05a28", mute: "#666", line: "#e5e0d8", bg: "#f6f4f0" };
const eur = (n: number) => `${n.toLocaleString("fr-FR")} €`;
const card: React.CSSProperties = { background: "#fff", border: `1px solid ${C.line}`, borderRadius: 16, padding: 16 };
const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: "13px 12px", fontSize: 17, border: `1px solid ${C.line}`, borderRadius: 10, background: "#fff" };
const btn = (primary: boolean): React.CSSProperties => ({ flex: 1, textAlign: "center", padding: "13px 10px", borderRadius: 12, border: primary ? 0 : `2px solid ${C.orange}`, background: primary ? C.orange : "#fff", color: primary ? "#fff" : C.orange, fontWeight: 800, fontSize: 15, textDecoration: "none", cursor: "pointer" });

export default function PrixLivre() {
  const [q, setQ] = useState(""); const [quote, setQuote] = useState<Quote | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [callFor, setCallFor] = useState<string | null>(null);
  const [phone, setPhone] = useState(""); const [email, setEmail] = useState(""); const [saved, setSaved] = useState(false); const [saveErr, setSaveErr] = useState("");

  const search = async (value: string) => {
    const v = value.trim(); if (!v) return;
    setBusy(true); setErr(""); setCallFor(null); setSaved(false);
    try {
      const r = await fetch(`/api/prix-livre?q=${encodeURIComponent(v)}`); const j = await r.json();
      if (!j.ok) throw new Error(j.error || "Introuvable");
      setQuote(j);
      try { history.replaceState(null, "", `?q=${encodeURIComponent(v)}`); } catch { /* sans importance */ }
    } catch (e) { setQuote(null); setErr(e instanceof Error ? e.message : "Erreur, réessayez."); } finally { setBusy(false); }
  };
  useEffect(() => { const v = new URLSearchParams(window.location.search).get("q"); if (v) { setQ(v); search(v); } }, []);

  const devis = (m?: Model) => quote ? `${quote.code_postal} ${quote.ville}${m ? ` · ${m.label}` : ""} · livraison ${(m ? m.delivery : quote.delivery.price) != null ? eur((m ? m.delivery : quote.delivery.price) as number) : "sur devis"}${m?.total ? ` · total ${eur(m.total)}` : ""}` : "";
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setSaveErr("");
    const r = await fetch("/api/prix-livre", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone, email, ville: quote?.ville, code_postal: quote?.code_postal, devis: devis() }) });
    const j = await r.json().catch(() => ({ ok: false, error: "Erreur réseau" }));
    if (j.ok) setSaved(true); else setSaveErr(j.error || "Erreur");
  };

  return <main style={{ background: C.bg, minHeight: "70vh", fontFamily: "system-ui, -apple-system, Segoe UI, Arial, sans-serif", color: "#141414" }}>
    <div style={{ maxWidth: 640, margin: "0 auto", padding: "24px 16px 60px" }}>
      <h1 style={{ fontSize: 28, margin: "0 0 6px", lineHeight: 1.2 }}>Votre voiture sans permis, livrée chez vous : quel prix ?</h1>
      <p style={{ color: "#555", margin: "0 0 16px", lineHeight: 1.5 }}>NeoDrive dès <b>3 990 €</b> + livraison. Confort : <b>6 490 €</b> livrée avec la carte grise, partout en France métropolitaine. Entrez votre code postal ou votre ville.</p>
      <form onSubmit={e => { e.preventDefault(); search(q); }} style={{ display: "flex", gap: 8 }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Ex. 33000 ou Bordeaux" aria-label="Code postal ou ville" style={input} autoFocus />
        <button disabled={busy} style={{ ...btn(true), flex: "0 0 auto", padding: "0 18px" }}>{busy ? "…" : "Voir"}</button>
      </form>
      {err ? <p style={{ color: "#b91c1c" }}>{err}</p> : null}

      {quote ? <section style={{ marginTop: 18, display: "grid", gap: 12 }}>
        <div style={{ ...card, background: "#fff7f2" }}>
          <p style={{ margin: 0, fontSize: 17 }}>📍 <b>{quote.ville || "Votre commune"}</b> ({quote.code_postal})</p>
          <p style={{ margin: "6px 0 0" }}>{DELIVERY_FLAT_LABEL} (Confort et Confort Plus) : <b>{quote.delivery.price != null ? eur(quote.delivery.price) : "sur devis"}</b>{quote.delivery.reason ? <span style={{ color: C.mute }}> — {quote.delivery.reason}</span> : null}</p>
          {quote.delivery.price != null ? <p style={{ margin: "4px 0 0", color: C.mute, fontSize: 13 }}>Comprend : {DELIVERY_FLAT_DETAIL} Pour l’Essentielle, la livraison dépend du département : le montant est indiqué sous le modèle.</p> : null}
          {quote.miseALaRoute > 0 ? <p style={{ margin: "4px 0 0", color: C.mute, fontSize: 14 }}>Frais de mise à la route : {eur(quote.miseALaRoute)}</p> : null}
          <p style={{ margin: "4px 0 0", color: C.mute, fontSize: 13 }}>{REGISTRATION_SENTENCE}</p>
          <details style={{ margin: "6px 0 0", fontSize: 13, color: C.mute }}><summary style={{ cursor: "pointer" }}>Ce que comprennent la carte grise et la livraison et préparation</summary><div style={{ marginTop: 6 }}><RegistrationIncludes compact /></div></details>
          {quote.choix?.length ? <p style={{ margin: "8px 0 0", fontSize: 14 }}>Pas la bonne commune ? {quote.choix.map(c => <button key={c.code_postal + c.ville} type="button" onClick={() => { setQ(c.code_postal); search(c.code_postal); }} style={{ border: 0, background: "none", color: C.orange, fontWeight: 700, cursor: "pointer", padding: "0 6px 0 0" }}>{c.ville} ({c.code_postal})</button>)}</p> : null}
        </div>

        {quote.models.map(m => <div key={m.key} style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
            <h2 style={{ margin: 0, fontSize: 20 }}>{m.label}</h2>
            <span style={{ fontSize: 13, fontWeight: 700, color: m.inStock ? "#067647" : "#b54708" }}>{m.availability}</span>
          </div>
          <p style={{ margin: "8px 0 0", color: C.mute }}>{eur(m.price)} + {m.deliveryLabel.toLowerCase()} {m.delivery != null ? eur(m.delivery) : "sur devis"} + {REGISTRATION_LABEL.toLowerCase()} {eur(REGISTRATION_PRICE)}</p>
          <p style={{ margin: "4px 0 12px", fontSize: 24, fontWeight: 900 }}>{m.total != null ? <>{eur(m.total)} <span style={{ fontSize: 14, fontWeight: 600, color: C.mute }}>livrée chez vous, carte grise comprise</span></> : "Prix livré sur devis"}</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a href={`/reservation-devis?modele=${m.key}`} style={btn(true)}>Réserver</a>
            <button type="button" onClick={() => setCallFor(callFor === m.key ? null : m.key)} style={btn(false)}>Je veux être rappelé</button>
          </div>
          {callFor === m.key ? <div style={{ marginTop: 14, borderTop: `1px solid ${C.line}`, paddingTop: 14 }}>
            <CallbackForm askContact source="site_prix_livre" prefill={{ phone, ville: quote.ville, code_postal: quote.code_postal, modele: m.label, devis: devis(m) }} />
          </div> : null}
        </div>)}

        <div style={card}>
          <b>Garder ce devis</b> <span style={{ color: C.mute }}>(facultatif)</span>
          {saved ? <p style={{ color: "#067647", margin: "8px 0 0" }}>✅ C'est noté, votre devis est enregistré. Pour être rappelé, appuyez sur « Je veux être rappelé » sous le modèle qui vous intéresse.</p>
            : <form onSubmit={save} style={{ display: "grid", gap: 8, marginTop: 8 }}>
              <input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Votre téléphone" style={input} />
              <input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="ou votre e-mail" style={input} />
              <button style={btn(false)}>Enregistrer mon devis</button>
              {saveErr ? <p style={{ color: "#b91c1c", margin: 0 }}>{saveErr}</p> : null}
              <p style={{ color: C.mute, fontSize: 13, margin: 0 }}>Vos coordonnées servent uniquement à traiter votre demande.</p>
            </form>}
        </div>
      </section> : null}
    </div>
  </main>;
}

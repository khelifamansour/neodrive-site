"use client";
/** Page personnelle du client (liens déjà envoyés) : le lien du comparateur et « j'ai envoyé ma demande ». */
import { useEffect, useState } from "react";
import { CHROME_MENTION, CREDIT_WARNING, creditExampleText, monthlyPayment } from "../../../../lib/neodrive-finance";

type Info = { prenom: string; confort: boolean; montant: number; code: string; declaree: boolean };
const C = { ink: "#141414", mute: "#666", line: "#e5e0d8", brand: "#e8592a" };
const card: React.CSSProperties = { background: "#fff", border: `1px solid ${C.line}`, borderRadius: 18, padding: 18, marginTop: 14 };
const page: React.CSSProperties = { background: "#f6f4f0", minHeight: "100vh", padding: "18px 14px 40px", color: C.ink, fontFamily: "system-ui,-apple-system,Segoe UI,Arial,sans-serif" };
const big: React.CSSProperties = { display: "block", width: "100%", boxSizing: "border-box", textAlign: "center", padding: "16px 14px", borderRadius: 14, border: 0, font: "inherit", fontSize: 18, fontWeight: 800, textDecoration: "none", cursor: "pointer" };
const TEL = <a href="tel:+33689781710" style={{ color: C.brand, fontWeight: 800, textDecoration: "none" }}>06 89 78 17 10</a>;

export default function Dossier({ token }: { token: string }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState("");
  const api = async (action: string) => {
    const r = await fetch("/api/financement/dossier", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, action }) }).then(x => x.json()).catch(() => ({ ok: false, error: "Erreur réseau, réessayez." }));
    if (!r.ok) throw new Error(r.error || "Erreur");
    return r;
  };
  useEffect(() => { api("get").then(r => setInfo(r as Info)).catch(e => setError(e.message)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const declare = () => api("declare").then(() => setInfo(v => v && { ...v, declaree: true })).catch(e => setError(e.message));

  return <main style={page}><div style={{ maxWidth: 560, margin: "0 auto" }}>
    {!info ? <p style={card}>{error || "Chargement…"}{error ? <> {TEL}</> : null}</p> : <>
      <h1 style={{ fontSize: 26, margin: "4px 0" }}>Bonjour {info.prenom},</h1>
      {!info.confort ? <p style={{ ...card, lineHeight: 1.55 }}>Le crédit est proposé <b>seulement sur la NeoDrive Confort</b>, en stock. Votre devis portait sur une version sur commande, qui se paie comptant. Si la Confort vous intéresse, vous pouvez faire votre demande ci-dessous.</p> : null}
      <section style={{ ...card, textAlign: "center" }}>
        <p style={{ margin: 0, fontSize: 15, color: C.mute }}>NeoDrive Confort · environ</p>
        <p style={{ margin: "2px 0 8px" }}><strong style={{ fontSize: 56, color: C.brand }}>{Math.ceil(monthlyPayment(info.montant, 84))} €</strong><b> /mois*</b></p>
        <p style={{ margin: "0 0 14px", fontSize: 16 }}>Montant à indiquer : <b>{info.montant.toLocaleString("fr-FR")} €</b></p>
        <a href={"/c/" + info.code} target="_blank" rel="noreferrer" style={{ ...big, background: C.brand, color: "#fff" }}>Faire ma demande de crédit →</a>
        <p style={{ margin: "8px 0 14px", fontWeight: 800 }}>{CHROME_MENTION}</p>
        {info.declaree ? <p style={{ background: "#e7f6ec", borderRadius: 12, padding: 12, fontWeight: 700, margin: 0 }}>✅ C’est noté. Nous vous rappelons pour connaître la réponse.</p>
          : <button onClick={declare} style={{ ...big, background: "#fff", border: `2px solid ${C.ink}`, color: C.ink }}>J’ai envoyé ma demande</button>}
        {error ? <p style={{ color: "#c0392b" }}>{error}</p> : null}
      </section>
      <p style={{ ...card, lineHeight: 1.55 }}>Gardez sous la main : pièce d’identité, revenus, RIB, date d’ouverture de votre compte et, si vous travaillez, date de votre contrat. Vous remplissez et envoyez vous-même votre demande. Une question : {TEL}</p>
      <p style={{ fontSize: 12.5, color: C.mute, lineHeight: 1.55 }}><b>{CREDIT_WARNING}</b> * {creditExampleText()} Demande faite sur le comparateur de Chrome Advisor, courtier en crédit (ORIAS 19 004 324). NeoDrive n’est ni prêteur ni courtier.</p>
    </>}
  </div></main>;
}

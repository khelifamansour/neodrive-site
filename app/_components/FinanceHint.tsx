/**
 * Mensualités affichées à côté des prix + mention légale du crédit (chiffres : lib/neodrive-finance.ts).
 * Le crédit n'est proposé que pour la NeoDrive Confort (en stock) ; les autres versions se paient comptant.
 */
import { VEHICLES } from "../../lib/neodrive-pricing";
import { APPORT, APPORT_LOAN, CREDIT_WARNING, creditExampleText, representativeExample } from "../../lib/neodrive-finance";

const monthly = () => Math.ceil(representativeExample(APPORT_LOAN).monthly);
const apport = () => `avec ${APPORT.toLocaleString("fr-FR")} € d’apport`;

/** Ligne courte sous un prix. */
export function FinanceHint({ price, style }: { price: number; style?: React.CSSProperties }) {
  const base: React.CSSProperties = { display: "block", margin: "2px 0 12px", fontSize: 15, fontWeight: 700, lineHeight: 1.4, color: "inherit", opacity: 0.9, ...style };
  if (price !== VEHICLES.confort.price) return <span style={base}>Sur commande · paiement comptant</span>;
  return <a href="/financement" style={{ ...base, textDecoration: "none" }}>ou environ <b style={{ fontSize: "1.45em", color: "#e8592a" }}>{monthly()} €/mois</b><sup>*</sup> {apport()} · <u>simuler</u></a>;
}

/** Encart discret de début de page, pour ceux qui veulent un crédit (le paiement comptant reste la règle). */
export function CreditHero() {
  return <a href="/financement" style={{ display: "inline-block", background: "#fff", color: "#141414", borderRadius: 14, padding: "9px 16px", margin: "2px 0 10px", textDecoration: "none", textAlign: "left" }}>
    <span style={{ display: "block", fontSize: 13, fontWeight: 700 }}>Envie d’un crédit ? Confort en stock</span>
    <span style={{ display: "block", lineHeight: 1.15 }}>environ <strong style={{ fontSize: 28, color: "#e8592a" }}>{monthly()} €</strong><b> /mois*</b> <b style={{ fontSize: 13 }}>{apport()}</b></span>
    <span style={{ display: "block", fontSize: 13, fontWeight: 700, textDecoration: "underline" }}>Voir le crédit →</span>
  </a>;
}

/** Mention à placer sous les prix qui portent une mensualité. */
export function CreditNotice({ style }: { style?: React.CSSProperties }) {
  return <p style={{ fontSize: 12.5, lineHeight: 1.55, color: "inherit", opacity: 0.8, margin: "18px auto 0", maxWidth: 1100, ...style }}>
    <b>{CREDIT_WARNING}</b> * {creditExampleText()} Crédit proposé pour la NeoDrive Confort seulement. <a href="/financement" style={{ color: "inherit" }}>Faire ma demande</a>.
  </p>;
}

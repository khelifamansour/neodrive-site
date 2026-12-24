import type { Metadata } from "next";
import { VEHICLES, CONFORT_DELIVERED_TOTAL, DELIVERY_FLAT_PRICE, REGISTRATION_PRICE, RESELLER_PICKUP_FEE, RESELLER_PICKUP_LABEL, RESELLER_PICKUP_TOTAL, RESELLER_POINTS } from "../../lib/neodrive-pricing";

// Page non référencée et non liée dans le site : à montrer aux revendeurs (lien direct).
export const metadata: Metadata = {
  title: "Acheter chez un revendeur près de chez vous | NeoDrive",
  description: "NeoDrive Confort : livrée chez vous ou retirée chez un revendeur près de chez vous.",
  robots: { index: false, follow: false },
};

const euro = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
const card: React.CSSProperties = { flex: "1 1 280px", border: "1px solid #e3e3e3", borderRadius: 18, padding: 24, background: "#fff" };
const row: React.CSSProperties = { display: "flex", justifyContent: "space-between", gap: 12, padding: "7px 0", borderBottom: "1px solid #f0f0f0", fontSize: 16 };

export default function PointsDeVentePage() {
  const price = VEHICLES.confort.price;
  return (
    <main style={{ maxWidth: 980, margin: "0 auto", padding: "40px 18px 70px", fontFamily: "Inter, Arial, sans-serif", color: "#111" }}>
      <span style={{ fontSize: 13, letterSpacing: 1.5, fontWeight: 700, color: "#666" }}>NEODRIVE CONFORT · EN STOCK</span>
      <h1 style={{ fontSize: "clamp(30px, 6vw, 48px)", lineHeight: 1.1, margin: "10px 0 12px" }}>Achetez chez un revendeur près de chez vous.</h1>
      <p style={{ fontSize: 18, lineHeight: 1.5, maxWidth: 720, margin: 0 }}>Voir la voiture, l’essayer, repartir avec : votre revendeur vous la présente et vous la remet sur place.</p>

      <img src="/neodrive-switch/photos/confort-exterieur-avant.jpg" alt="NeoDrive Confort" style={{ width: "100%", maxHeight: 440, objectFit: "cover", borderRadius: 18, margin: "26px 0" }} />

      <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
        <section style={card}>
          <h2 style={{ fontSize: 20, margin: "0 0 4px" }}>Livrée chez vous</h2>
          <p style={{ fontSize: 40, fontWeight: 800, margin: "4px 0 14px" }}>{euro(CONFORT_DELIVERED_TOTAL)}</p>
          <div style={row}><span>NeoDrive Confort</span><b>{euro(price)}</b></div>
          <div style={row}><span>Livraison et préparation</span><b>{euro(DELIVERY_FLAT_PRICE)}</b></div>
          <div style={row}><span>Carte grise</span><b>{euro(REGISTRATION_PRICE)}</b></div>
          <p style={{ fontSize: 14, color: "#555", margin: "12px 0 0" }}>Partout en France métropolitaine, en 1 à 4 semaines.</p>
        </section>
        <section style={{ ...card, border: "2px solid #111" }}>
          <h2 style={{ fontSize: 20, margin: "0 0 4px" }}>{RESELLER_PICKUP_LABEL}</h2>
          <p style={{ fontSize: 40, fontWeight: 800, margin: "4px 0 14px" }}>{euro(RESELLER_PICKUP_TOTAL)}</p>
          <div style={row}><span>NeoDrive Confort, clé en main, carte grise comprise</span><b>{euro(CONFORT_DELIVERED_TOTAL)}</b></div>
          <div style={row}><span>Présentation, essai et remise sur place</span><b style={{ whiteSpace: "nowrap" }}>+ {euro(RESELLER_PICKUP_FEE)}</b></div>
          <p style={{ fontSize: 14, color: "#555", margin: "12px 0 0" }}>Vous voyez la voiture avant d’acheter et vous avez un interlocuteur près de chez vous.</p>
        </section>
      </div>

      <h2 style={{ fontSize: 26, margin: "40px 0 12px" }}>Nos points de vente</h2>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
        {RESELLER_POINTS.map(p => (
          <article key={p.zone + p.city} style={{ ...card, flex: "1 1 260px" }}>
            <b style={{ fontSize: 22 }}>{p.zone}</b>
            <p style={{ margin: "4px 0 8px", fontSize: 17 }}>{p.city}</p>
            <p style={{ margin: 0, fontSize: 14, color: "#555" }}>{p.note}</p>
          </article>
        ))}
        <article style={{ ...card, flex: "1 1 260px", background: "#f7f7f7" }}>
          <b style={{ fontSize: 22 }}>France métropolitaine</b>
          <p style={{ margin: "4px 0 8px", fontSize: 17 }}>Ouvertures en cours</p>
          <p style={{ margin: 0, fontSize: 14, color: "#555" }}>Pour connaître le revendeur le plus proche : 06 89 78 17 10.</p>
        </article>
      </div>

      <p style={{ marginTop: 34, fontSize: 16 }}>Vous êtes garagiste ou vendeur de deux-roues ? <a href="/devenir-partenaire" style={{ fontWeight: 700 }}>Devenez revendeur NeoDrive</a> : votre point de vente affiché ici, et les clients de votre secteur orientés vers vous.</p>
    </main>
  );
}

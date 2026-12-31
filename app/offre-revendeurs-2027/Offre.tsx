import { eur, margeRevendeur, publicHT, tranche, type Rev27Public } from "../../lib/revendeurs-2027";

const box: React.CSSProperties = { background: "#fff", border: "1px solid #e5e0d8", borderRadius: 18, padding: 18, marginBottom: 14 };
const th: React.CSSProperties = { textAlign: "left", fontSize: 12.5, color: "#666", fontWeight: 600, padding: "8px 8px", borderBottom: "1px solid #e5e0d8" };
const td: React.CSSProperties = { padding: "9px 8px", borderBottom: "1px solid #eee8df", fontSize: 15 };
const h2: React.CSSProperties = { margin: "0 0 8px", fontSize: 20 };
const p: React.CSSProperties = { margin: "6px 0", lineHeight: 1.5, fontSize: 15.5 };

/** L'offre telle qu'un professionnel la lit : ni coût de revient, ni marge de NeoDrive. */
export default function Offre({ o }: { o: Rev27Public }) {
  const best = o.paliers[o.paliers.length - 1];
  return (
    <div style={{ maxWidth: 860, margin: "0 auto", padding: "22px 16px 70px", fontFamily: 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif', color: "#141414" }}>
      <p style={{ margin: 0, color: "#f05a28", fontWeight: 800, letterSpacing: .4, fontSize: 13 }}>NEODRIVE · PROFESSIONNELS · 2027</p>
      <h1 style={{ margin: "6px 0 8px", fontSize: 30, lineHeight: 1.15 }}>Jusqu’à {eur(margeRevendeur(o, best.prix))} HT de marge par voiture</h1>
      <p style={{ ...p, color: "#444" }}>Voiture sans permis électrique neuve, marque toulousaine. Prix public conseillé : <b>{eur(o.prixPublicTTC)} TTC</b> clés en main, soit {eur(publicHT(o))} HT. Trois façons de travailler avec nous, selon ce que vous souhaitez avancer.</p>

      <section style={box}>
        <h2 style={h2}>1. Vous achetez et vous revendez</h2>
        <p style={p}>Le prix baisse avec le nombre de voitures achetées <b>sur l’année</b>, pas par commande.</p>
        <div style={{ overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr><th style={th}>Voitures dans l’année</th><th style={th}>Prix d’achat HT</th><th style={th}>Votre marge HT par voiture</th></tr></thead>
            <tbody>{o.paliers.map((x, i) => <tr key={i}><td style={td}>{tranche(x)}</td><td style={td}><b>{eur(x.prix)}</b></td><td style={td}>{eur(margeRevendeur(o, x.prix))}</td></tr>)}</tbody>
          </table>
        </div>
        <p style={p}>Premier lot de {o.premierLot} voitures, puis réassort par {o.reassortMin} au minimum. Acompte de {o.acomptePct} % à la commande, solde avant l’enlèvement. Enlèvement à notre dépôt ; le transport est en plus.</p>
      </section>

      <section style={box}>
        <h2 style={h2}>2. Vous exposez et vous touchez une commission</h2>
        <p style={p}><b>Formule A.</b> Vous achetez votre voiture d’exposition {eur(o.achatExpo)} HT. Sur chaque vente suivante, vous touchez <b>{eur(o.commissionA)} HT</b>. Nous livrons la voiture du client chez vous.</p>
        <p style={p}><b>Formule B.</b> Nous vous confions une voiture en dépôt. Vous touchez <b>{eur(o.commissionB)} HT</b> par vente. Sans vente au bout de {o.depotJours} jours, nous reprenons la voiture.</p>
        <p style={p}>Dans les deux cas, le client règle NeoDrive par virement et vous nous facturez votre commission. Aucun stock à financer.</p>
      </section>

      <section style={box}>
        <h2 style={h2}>3. Vous nous recommandez</h2>
        <p style={p}>Sans voiture sur place : <b>{eur(o.apporteur)} HT</b> pour chaque client que vous nous adressez et qui achète.</p>
      </section>

      <section style={box}>
        <h2 style={h2}>Votre zone</h2>
        <p style={p}>Un rayon de <b>{o.zoneKm} km</b> vous est réservé si vous exposez une voiture et prenez au moins {o.zoneMinSemestre} voitures par semestre. Nous vous transmettons les demandes de particuliers de cette zone.</p>
      </section>

      <section style={box}>
        <h2 style={h2}>Après-vente et pièces</h2>
        <p style={p}>Vous assurez la garantie auprès de vos clients, avec nos pièces à <b>−{o.remisePieces} %</b> sur le tarif public. Catalogue : <a href="/catalogue-pro" style={{ color: "#f05a28", fontWeight: 700 }}>easydrive-auto.fr/catalogue-pro</a>.</p>
      </section>

      <p style={{ ...p, color: "#666", fontSize: 13.5 }}>Prix publics conseillés ; vous restez libre de votre prix de vente. Grille valable jusqu’à sa prochaine révision, prévue le {o.revision}. Contact : Mansour, 06 89 78 17 10.</p>
    </div>
  );
}

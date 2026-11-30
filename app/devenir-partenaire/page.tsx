import type { Metadata } from "next";
import PartnerForm from "./PartnerForm";
import s from "./partenaire.module.css";

export const metadata: Metadata = {
  title: "Devenir partenaire NeoDrive | Exposant ou revendeur de voitures sans permis",
  description: "Garages, concessions, vendeurs de motos et scooters : devenez partenaire NeoDrive. Exposez ou revendez la Confort, voiture sans permis électrique neuve, et gagnez sur chaque vente.",
  alternates: { canonical: "https://www.easydrive-auto.fr/devenir-partenaire" },
  openGraph: { title: "Devenir partenaire NeoDrive", description: "Exposant-vendeur ou revendeur : deux formules simples pour vendre la NeoDrive Confort dans votre région.", url: "https://www.easydrive-auto.fr/devenir-partenaire", type: "website", images: ["/catalogue/page-4.jpg"] },
};

export default function PartnerPage() {
  return (
    <main className={s.page}>
      <section className={s.whyTop}>
        <span className={s.eyebrow}>POURQUOI DEVENIR PARTENAIRE NEODRIVE ?</span>
        <h1>La voiture sans permis neuve <em>2 à 3 fois moins chère</em> que les grandes marques.</h1>
        <p className={s.lead}>Sous 6 000 €, le marché ne propose quasiment que des occasions anciennes et très kilométrées. NeoDrive ouvre un nouveau créneau : <b>le neuf au prix de l’occasion</b>. Vos clients viennent du neuf… et de l’occasion.</p>

        <div className={s.compare}>
          <article className={s.us}><span>NeoDrive Confort</span><b>4 990 €</b><small>neuve, électrique, équipée</small></article>
          <article><span>Citroën Ami</span><b>8 190 €</b><small>prix de base 2026</small></article>
          <article><span>Ligier Myli électrique</span><b>dès 10 999 €</b><small>finition d’entrée 2026</small></article>
          <article><span>Aixam City</span><b>dès ≈ 14 400 €</b><small>prix relevé chez un concessionnaire</small></article>
        </div>

        <div className={s.market}>
          <article><b>≈ 25 000</b><span>voitures sans permis neuves vendues chaque année en France</span></article>
          <article><b>2 à 3 fois plus</b><span>de ventes sur l’occasion que sur le neuf : ces acheteurs deviennent vos clients au prix NeoDrive</span></article>
          <article><b>≈ 280 000</b><span>voitures sans permis en circulation, dès 14 ans avec le permis AM</span></article>
        </div>

        <h2 className={s.earnTitle}>Combien pouvez-vous gagner ?</h2>
        <div className={s.earn}>
          <div className={s.earnGrid}>
            <article><span>Département moyen · scénario prudent</span><b>10 % du neuf + 5 % de l’occasion ≈ 59 voitures / an</b><em>≈ 47 000 € HT</em><small>marché ≈ 260 neuves + 650 occasions / an</small></article>
            <article><span>Département moyen · bon partenaire</span><b>20 % du neuf + 10 % de l’occasion ≈ 117 voitures / an</b><em>≈ 94 000 € HT</em><small>marché ≈ 260 neuves + 650 occasions / an</small></article>
            <article><span>Haute-Garonne · scénario prudent</span><b>10 % du neuf + 5 % de l’occasion ≈ 122 voitures / an</b><em>≈ 98 000 € HT</em><small>marché ≈ 540 neuves + 1 350 occasions / an</small></article>
            <article className={s.best}><span>Haute-Garonne · bon partenaire</span><b>20 % du neuf + 10 % de l’occasion ≈ 243 voitures / an</b><em>≈ 194 000 € HT</em><small>marché ≈ 540 neuves + 1 350 occasions / an</small></article>
          </div>
          <p>Marge du partenaire : environ 800 € HT par voiture en moyenne (revente au prix conseillé de 5 990 à 6 290 € TTC, transport déduit), hors accessoires, entretien et services. Vendu sans garantie constructeur : pièces défectueuses à −50 % pendant 2 ans, autres pièces à −40 %. Marché local estimé au prorata de la population ; marché de l’occasion estimé à 2,5 fois le neuf. Estimations indicatives, non garanties.</p>
        </div>

        <div className={s.actions}>
          <a className={s.primary} href="/espace-pro">Voir mes prix revendeur</a>
          <a className={s.secondary} href="#candidature">Devenir partenaire</a>
          <a className={s.ghost} href="/catalogue-revendeurs-neodrive.pdf" target="_blank">📖 Catalogue revendeurs (PDF)</a>
          <a className={s.ghost} href="/catalogue">📖 Catalogue</a>
        </div>
        <p className={s.sources}>Prix concurrents relevés en 2026 dans la presse automobile et chez des concessionnaires, susceptibles d’évoluer.</p>
      </section>

      <section className={s.facts}>
        <article><b>5 990 à 6 290 € TTC</b><span>prix de revente conseillé, clé en main</span></article>
        <article><b>Dès 14 ans</b><span>avec le permis AM, une clientèle de parents d’ados</span></article>
        <article><b>Prise 220 V</b><span>100 % électrique, rien à installer</span></article>
        <article><b>Garantie pièces 2 ans</b><span>pièces défectueuses à −50 %</span></article>
      </section>

      <section className={s.formulas}>
        <div className={s.heading}><span className={s.eyebrow}>DEUX ÉTAPES</span><h2>Commencez avec 3 voitures, grandissez à votre rythme.</h2></div>
        <div className={s.grid}>
          <article>
            <span className={s.tag}>ÉTAPE 1 · DÉMARRAGE</span>
            <h3>Partenaire</h3>
            <p>Vous démarrez avec <b>un premier lot de 3 NeoDrive Confort</b> : une en exposition pour faire essayer, deux prêtes à vendre.</p>
            <ul>
              <li><b>Lot de 3 à 3 990 € HT par voiture</b></li>
              <li>Enlèvement gratuit à notre dépôt, ou livraison par notre transporteur à votre charge</li>
              <li>Des clients de votre secteur vous sont transmis</li>
              <li>Catalogue, photos et vidéos fournis</li>
            </ul>
          </article>
          <article className={s.featured}>
            <span className={s.tag}>ÉTAPE 2 · MEILLEURE MARGE</span>
            <h3>Distributeur</h3>
            <p>Quand vous vendez régulièrement, vous commandez vos NeoDrive par lots et les revendez au prix public conseillé.</p>
            <ul>
              <li><b>Lot de 9 à 3 870 € HT, lot de 13 à 3 750 € HT</b></li>
              <li>Exclusivité sur votre département à partir d’un lot de 13</li>
              <li>Prix de revente conseillé 5 990 à 6 290 € TTC</li>
              <li>Prime annuelle selon vos volumes</li>
            </ul>
          </article>
        </div>
        <div className={s.actions}><a className={s.primary} href="/espace-pro">Voir mes prix revendeur</a><a className={s.ghost} href="/catalogue-revendeurs-neodrive.pdf" target="_blank">📖 Catalogue revendeurs (PDF)</a></div>
        <p className={s.note}>Le simulateur affiche vos prix réseau, le transport estimé, le prix de revente conseillé et votre marge, de 3 à 13 voitures.</p>
      </section>

      <section className={s.why}>
        <div className={s.heading}><span className={s.eyebrow}>POURQUOI NEODRIVE</span><h2>Un produit facile à vendre.</h2></div>
        <div className={s.whyGrid}>
          <article><b>Un prix qui fait venir les clients</b><p>À 4 990 € TTC, la Confort coûte deux fois moins cher que la plupart des voitures sans permis neuves.</p></article>
          <article><b>Des clients déjà convaincus</b><p>Des centaines de demandes chaque mois partout en France : nous orientons vers vous les contacts de votre secteur.</p></article>
          <article><b>Un vrai service après-vente</b><p>Pièces défectueuses à −50 % pendant 2 ans, toutes les pièces à −40 %, et accompagnement de notre équipe pour vous et vos clients.</p></article>
        </div>
      </section>

      <section id="candidature" className={s.formSection}>
        <div className={s.heading}><span className={s.eyebrow}>CANDIDATURE</span><h2>Parlons de votre projet.</h2><p>Remplissez ce formulaire : nous vous rappelons sous 48 h avec les conditions détaillées.</p></div>
        <PartnerForm />
      </section>
    </main>
  );
}

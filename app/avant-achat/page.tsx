import type { Metadata } from "next";
import s from "../_components/legal.module.css";
import { COMPANY } from "../../lib/legal";
import { VEHICLES, REGISTRATION_PRICE, REGISTRATION_LABEL, REGISTRATION_STATE_TAX, CURRENT_DELIVERY_GRID, DELIVERY_FLAT_PRICE, DELIVERY_FLAT_LABEL, DELIVERY_FLAT_DETAIL, CONFORT_DELIVERED_TOTAL, AUTONOMY, AVAILABILITY } from "../../lib/neodrive-pricing";

export const metadata: Metadata = {
  title: "Vos questions avant d’acheter : prix, garantie, SAV | NeoDrive",
  description:
    "Qui est le vendeur, quel est le prix total livré, que couvre la garantie de 2 ans et comment se passe le SAV en cas de panne : les réponses NeoDrive avant de réserver.",
  alternates: { canonical: `${COMPANY.websiteUrl}/avant-achat` },
};

const euro = (n: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

const sections = [
  ["vendeur", "Qui est le vendeur ?"],
  ["prix", "Quel est le prix total, livraison et carte grise comprises ?"],
  ["equipement", "Équipement, carrosserie et batterie"],
  ["garantie", "Que couvre la garantie de 2 ans ?"],
  ["panne", "En cas de panne, comment ça se passe ?"],
  ["engagement", "Devis, paiement et rétractation"],
  ["avis", "Témoignages et contact"],
] as const;

/** Réponses aux questions posées avant l'achat (information précontractuelle, en clair). Les montants viennent du barème central. */
export default function AvantAchatPage() {
  const confort = VEHICLES.confort.price;
  const [z1, z2, z3, z4] = CURRENT_DELIVERY_GRID;
  return (
    <main className={s.page}>
      <span className={s.kicker}>NeoDrive · MK HOLDING</span>
      <h1>Vos questions avant d’acheter</h1>

      <div className={s.intro}>
        <p style={{ margin: 0 }}>
          Vous hésitez avant de réserver votre voiture sans permis électrique ? C’est normal. Voici, par écrit, les
          réponses aux questions que l’on nous pose le plus : le vendeur, le prix total, la garantie et le service
          après-vente. Le détail complet figure dans nos <a href="/cgv">conditions générales de vente</a>.
        </p>
      </div>

      <nav className={s.toc} aria-label="Sommaire">
        <strong>Sommaire</strong>
        <ol>
          {sections.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`}>{label}</a>
            </li>
          ))}
        </ol>
      </nav>

      <h2 id="vendeur">1. Qui est le vendeur ?</h2>
      <p>
        NeoDrive est une marque toulousaine de {COMPANY.name} {COMPANY.legalForm}. Vous achetez en vente directe de la
        marque au particulier, sans intermédiaire.
      </p>
      <ul>
        <li>Raison sociale : {COMPANY.name} {COMPANY.legalForm}</li>
        <li>SIREN : {COMPANY.siren}</li>
        <li>Adresse : {COMPANY.address}</li>
        <li>E-mail : <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></li>
        <li>Téléphone : <a href={COMPANY.phoneHref}>{COMPANY.phone}</a></li>
      </ul>
      <p>Ces informations figurent aussi dans nos <a href="/mentions-legales">mentions légales</a>.</p>

      <h2 id="prix">2. Quel est le prix total, livraison et carte grise comprises ?</h2>
      <p>Le prix total TTC se compose de trois lignes, sans frais cachés :</p>
      <ul>
        <li>la voiture : {VEHICLES.confort.label}, {euro(confort)} TTC ;</li>
        <li>
          {DELIVERY_FLAT_LABEL.toLowerCase()} : {euro(DELIVERY_FLAT_PRICE)} TTC partout en France métropolitaine
          pour la Confort et la Confort Plus — {DELIVERY_FLAT_DETAIL.replace(/\.$/, "")} (voir la page{" "}
          <a href="/livraison">Livraison</a>) ;
        </li>
        <li>
          {REGISTRATION_LABEL.toLowerCase()} : {euro(REGISTRATION_PRICE)} TTC, dont {euro(REGISTRATION_STATE_TAX)} de
          taxes d’immatriculation reversées à l’État.
        </li>
      </ul>
      <p>
        <strong>
          Total pour une {VEHICLES.confort.label} livrée chez vous, partout en France métropolitaine : {euro(confort)} +{" "}
          {euro(DELIVERY_FLAT_PRICE)} + {euro(REGISTRATION_PRICE)} = {euro(CONFORT_DELIVERED_TOTAL)} TTC.
        </strong>{" "}
        Pour l’Essentielle seulement, la livraison dépend du département : {euro(z1)}, {euro(z2)}, {euro(z3)} ou{" "}
        {euro(z4)} TTC. Corse et outre-mer : sur devis. Le prix exact pour votre code postal s’affiche sur la page de <a href="/reservation-devis">réservation</a>,
        avant toute validation.
      </p>

      <h2 id="equipement">3. Équipement, carrosserie et batterie</h2>
      <ul>
        <li>Carrosserie et châssis en acier.</li>
        <li>
          {VEHICLES.confort.label} : chauffage, caméra et radar de recul, radio Bluetooth et alarme de série.{" "}
          {AVAILABILITY.confort.short}.
        </li>
        <li>
          {VEHICLES.essentielle.label} ({euro(VEHICLES.essentielle.price)}) : la version d’appel, à l’équipement plus
          simple. {AVAILABILITY.essentielle.short}, payée à la commande.
        </li>
        <li>
          Autonomie : Essentielle {AUTONOMY.essentielle.text} ; Confort {AUTONOMY.confort.text} ; Confort Plus{" "}
          {AUTONOMY.confortPlus.text}.
        </li>
        <li>
          Batterie de 3,48 kWh, qui se recharge sur une prise domestique classique en 6 heures environ. Elle est
          couverte par la garantie de 2 ans, comme le reste de la voiture.
        </li>
      </ul>
      <p>
        Photos, vidéos et fiche détaillée de chaque version : <a href="/">page d’accueil</a>. Pour une question
        technique précise, un conseiller vous répond au {COMPANY.phone}.
      </p>

      <h2 id="garantie">4. Que couvre la garantie de 2 ans ?</h2>
      <p>
        La garantie de 2 ans est la garantie légale de conformité : elle couvre la voiture pendant 2 ans à compter de
        la livraison, batterie et moteur compris, <strong>sans frais pour vous</strong> (pièces et main-d’œuvre) pour
        tout défaut de conformité. En complément, NeoDrive garantit le châssis et les éléments structurels de la
        carrosserie contre les défauts de fabrication pendant 2 ans.
      </p>
      <p>
        Elle ne couvre pas l’usure normale (pneus, plaquettes), ni les dommages dus à un accident, un choc ou une
        mauvaise utilisation. Le texte complet est aux articles 11 et 12 de nos{" "}
        <a href="/cgv#garanties-legales">conditions générales de vente</a>.
      </p>

      <h2 id="panne">5. En cas de panne, comment ça se passe ?</h2>
      <p>
        Les pannes sont rares : la voiture est simple, avec peu de composants. Si un problème arrive, où que vous
        habitiez en France métropolitaine :
      </p>
      <ol>
        <li>Vous nous appelez ou vous ouvrez une demande sur la page <a href="/sav">SAV</a>.</li>
        <li>Un technicien NeoDrive fait un premier diagnostic avec vous, à distance.</li>
        <li>
          Selon le cas, nous vous envoyons la pièce ou nous organisons l’intervention : un technicien ou un réparateur
          de votre région vient chez vous. <strong>C’est nous qui nous déplaçons, vous n’avez pas à nous ramener la
          voiture.</strong>
        </li>
        <li>
          Si la voiture est immobilisée loin de chez vous, l’assistance de votre assurance la ramène à votre domicile.
          Si vous n’avez pas d’assistance, nous organisons avec vous un dépanneur de votre région.
        </li>
      </ol>
      <p>Pendant la garantie, la réparation d’un défaut couvert ne vous coûte rien.</p>

      <h2 id="engagement">6. Devis, paiement et rétractation</h2>
      <ul>
        <li>
          Avant de valider, la page de réservation affiche votre devis détaillé : voiture, livraison et préparation, carte grise et
          prix total. Vous le recevez ensuite par e-mail avec le bon de commande.
        </li>
        <li>
          Pour la {VEHICLES.confort.label} en stock, aucun acompte : vous payez par virement instantané à la
          livraison, une fois la voiture devant vous.
        </li>
        <li>
          Pour un achat à distance, vous disposez du droit de rétractation de 14 jours prévu par la loi (article 10
          des <a href="/cgv#retractation">CGV</a>).
        </li>
      </ul>

      <h2 id="avis">7. Témoignages et contact</h2>
      <p>
        Vous pouvez regarder le <a href="/temoignage">témoignage d’une cliente</a> livrée chez elle et nos{" "}
        <a href="/videos">vidéos réelles</a> de la voiture. Pour toute question, appelez-nous au{" "}
        <a href={COMPANY.phoneHref}>{COMPANY.phone}</a> ou écrivez à{" "}
        <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.
      </p>
    </main>
  );
}

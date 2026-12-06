import type { Metadata } from "next";
import PartnerForm from "../devenir-partenaire/PartnerForm";
import s from "./pro.module.css";

export const metadata: Metadata = {
  title: "Espace professionnel NeoDrive | Devis et commande au prix réseau",
  description: "Garages et concessions : simulez votre devis NeoDrive Confort selon votre région, des lots de 3 aux lots de 13, et commandez en ligne.",
  alternates: { canonical: "https://www.easydrive-auto.fr/espace-pro" },
  robots: { index: false, follow: true },
};

export default function EspacePro() {
  return (
    <main className={s.page}>
      <section className={s.hero}>
        <span className={s.eyebrow}>ESPACE PROFESSIONNEL</span>
        <h1>Devenez revendeur NeoDrive.</h1>
        <p>Voitures sans permis électriques neuves, <b>en stock à Gennevilliers (95)</b>. Achat par lot, à partir de 3 voitures. Chaque projet est différent : revente en magasin, location, flotte d’entreprise, collectivité ou export. Nous établissons un devis adapté à votre activité et à vos volumes.</p>
        <div className={s.steps}>
          <article><b>1</b><div><h3>Achat par lot</h3><p>À partir de <b>3 voitures</b>, avec des tarifs dégressifs selon le volume.</p></div></article>
          <article><b>2</b><div><h3>Prix sur devis</h3><p>Selon votre projet : revente, location, flotte ou export. Réponse rapide, au <b>06 89 78 17 10</b>.</p></div></article>
        </div>
      </section>

      <section className={s.perks}>
        <article><b>💶 Devis personnalisé</b><span>Revente, location courte ou longue durée, flotte, collectivité, DOM-TOM ou étranger : le prix dépend de votre projet et de vos volumes.</span></article>
        <article><b>📦 En stock</b><span>Enlèvement gratuit à notre dépôt de Gennevilliers (95), ou livraison par notre transporteur, à votre charge.</span></article>
        <article><b>🔧 Garantie pièces 2 ans</b><span>Pièces défectueuses à −50 % pendant 2 ans après la vente, toutes les autres pièces à −40 %, et un accompagnement technique en visio.</span></article>
        <article><b>📞 Des clients pour vous</b><span>Les clients de votre secteur qui veulent voir et essayer la voiture peuvent vous être orientés.</span></article>
      </section>

      <section id="devis" className={s.simSection}>
        <h2>Demandez votre devis</h2>
        <PartnerForm />
      </section>

      <section className={s.faq}>
        <h2>Questions fréquentes</h2>
        <details><summary>Combien de voitures au minimum ?</summary><p>Un lot de 3 voitures minimum. Les tarifs sont dégressifs selon le volume et votre type de projet : demandez votre devis.</p></details>
        <details><summary>Comment se passe le transport ?</summary><p>Les voitures sont en stock à Gennevilliers (95). Vous pouvez venir les chercher gratuitement, ou nous vous mettons en contact avec notre transporteur : la livraison est alors à votre charge, chiffrée dans votre devis selon votre région.</p></details>
        <details><summary>Comment se passe la garantie ?</summary><p>Compte tenu des prix revendeurs, les voitures sont vendues sans garantie constructeur : vous assurez le service auprès de vos clients. En contrepartie, pièces défectueuses remplacées à −50 % pendant 2 ans après la vente à votre client (numéro de série et photo de la pièce), toutes les autres pièces à −40 %, avec un accompagnement technique en visio pour diagnostiquer rapidement. Hors usure normale et accident.</p></details>
        <details><summary>Comment se passe le paiement ?</summary><p>30 % d'acompte à la commande, le solde par virement avant l'enlèvement ou le départ du camion. Une facture avec TVA vous est remise (hors TVA avec autoliquidation pour les revendeurs dans un autre pays de l'Union européenne).</p></details>
        <details><summary>À quel prix revendre ?</summary><p>Prix de revente conseillé : 5 990 à 6 290 € TTC, clé en main. En vente directe, nos clients paient déjà 5 929 à 6 229 € TTC avec la livraison, la carte grise et la mise à la route, sans essai ni garage à proximité.</p></details>
        <details><summary>Qui peut devenir revendeur ?</summary><p>Les professionnels de l'automobile, du deux-roues, de la motoculture et de la mobilité : garages, centres auto, magasins de motos, scooters ou matériel PMR. Nous vérifions la société (SIRET) avant la commande.</p></details>
      </section>
    </main>
  );
}

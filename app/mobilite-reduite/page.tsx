import type { Metadata } from "next";
import s from "./pmr.module.css";

export const metadata: Metadata = {
  title: "NeoDrive Access : véhicule électrique fermé pour personnes à mobilité réduite",
  description: "NeoDrive Access : véhicule électrique à cabine fermée pour personnes à mobilité réduite et seniors. Sièges pivotants, 25 km/h maximum, jusqu'à 70 km d'autonomie, recharge sur prise classique en 6 h environ. Livraison partout en France.",
  alternates: { canonical: "/mobilite-reduite" },
};

const WA = "https://wa.me/33689781710?text=" + encodeURIComponent("Bonjour, je suis intéressé(e) par le véhicule PMR NeoDrive Access. Pouvez-vous me donner plus d'informations ?");
const TEL = "tel:0689781710";

const specs: [string, string][] = [
  ["Type", "Véhicule électrique à cabine fermée, 2 portes, 2 places"],
  ["Vitesse", "3 vitesses : 6, 15 et 25 km/h maximum"],
  ["Moteur", "Électrique 1 500 W"],
  ["Batterie", "Plomb 60 V · 58 Ah"],
  ["Autonomie", "Jusqu’à 70 km*"],
  ["Recharge", "Environ 6 h, sur une prise classique 220 V"],
  ["Sièges", "Pivotants, pour entrer et sortir facilement"],
  ["Freinage", "Freins à disque à l’avant et à l’arrière + frein électromagnétique, frein à main indépendant, aide au démarrage en côte"],
  ["Suspensions", "Avant indépendantes de type McPherson, arrière hydrauliques"],
  ["Équipements", "Vitres électriques, verrouillage centralisé, caméra de recul, toit ouvrant, écran 7 pouces"],
  ["Sécurité et confort", "Sécurité enfants, phares à LED, feux antibrouillard arrière, désembuage, rétroviseur intérieur, pare-soleil"],
  ["Dimensions", "2,50 m × 1,15 m × 1,63 m"],
  ["Garde au sol", "150 mm"],
  ["Poids", "300 kg environ"],
];

const atouts: [string, string][] = [
  ["Facile d’accès", "Les sièges pivotent vers la porte : on s’assoit, on pivote, on part. Idéal pour les personnes qui ont du mal à se baisser ou à se tourner."],
  ["Au chaud et au sec", "Une vraie cabine fermée avec vitres électriques, contrairement aux scooters PMR classiques. Plus besoin de renoncer à sortir quand il pleut."],
  ["Sûr et simple", "Vitesse limitée à 25 km/h avec 3 niveaux (6, 15, 25 km/h), freins à disque, frein électromagnétique et caméra de recul."],
  ["Recharge à la maison", "Se branche sur une prise classique 220 V. Environ 6 heures pour une recharge complète, par exemple pendant la nuit."],
  ["Pour les courses et les rendez-vous", "Marché, pharmacie, médecin, visites à la famille : jusqu’à 70 km d’autonomie* pour les trajets du quotidien."],
  ["Livré chez vous", "Livraison partout en France, prise en main sur place, et pièces détachées disponibles en France."],
];

const etapes: [string, string][] = [
  ["On en parle ensemble", "Appelez-nous ou écrivez-nous sur WhatsApp, pour vous ou pour un proche. Nous répondons à toutes vos questions, vérifions avec vous que le véhicule convient à votre situation, en vidéo si vous le souhaitez."],
  ["Livraison chez vous", "Réservation sans acompte. Le véhicule est livré à votre domicile, partout en France, et vous payez à la livraison."],
  ["Prise en main sur place", "Nous vous montrons tout, sans nous presser : le siège pivotant, les 3 vitesses, la caméra de recul, la recharge sur une prise classique. Vous partez en confiance."],
];

const exterieur: [string, string, string][] = [
  ["/pmr/pmr-avant-3-4.jpg", "Vue avant trois-quarts", "Compact, avec ses phares à LED"],
  ["/pmr/pmr-profil.jpg", "Vue de profil", "Grande porte et vitres électriques"],
  ["/pmr/pmr-arriere-3-4.jpg", "Vue arrière trois-quarts", "Feux arrière bien visibles et grande lunette"],
  ["/pmr/pmr-face.jpg", "Vue de face", "2,50 m de long pour 1,15 m de large : facile à garer"],
  ["/pmr/pmr-arriere.jpg", "Vue arrière", "Une vraie cabine fermée, 1,63 m de haut"],
];

const interieur: [string, string, string][] = [
  ["/pmr/pmr-volant.jpg", "Poste de conduite", "Volant, écran et commandes à portée de main"],
  ["/pmr/pmr-compteur.jpg", "Tableau de bord numérique", "Vitesse et niveau de batterie lisibles d’un coup d’œil"],
  ["/pmr/pmr-contact.jpg", "Contact à clé", "Démarrage simple, comme une voiture"],
  ["/pmr/pmr-portiere.jpg", "Portière", "Poignée intérieure et commande de vitre électrique"],
  ["/pmr/pmr-pedales.jpg", "Pédalier", "Deux pédales seulement : on avance, on freine"],
  ["/pmr/pmr-console.jpg", "Console centrale", "Frein à main, porte-gobelet et rangement"],
  ["/pmr/pmr-roue.jpg", "Roues", "Freins à disque à l’avant et à l’arrière"],
];

function Actions({ light = false }: { light?: boolean }) {
  return (
    <div className={s.actions}>
      <a className={s.primary} href={WA} target="_blank" rel="noreferrer">Écrire sur WhatsApp</a>
      <a className={light ? s.secondaryLight : s.secondary} href={TEL}>Appeler le 06 89 78 17 10</a>
    </div>
  );
}

export default function MobiliteReduite() {
  return (
    <main className={s.page}>
      <section className={s.hero}>
        <div className={s.wrap}>
          <div className={s.heroGrid}>
            <div className={s.heroText}>
              <span className={s.eyebrow}>Nouveau · Mobilité réduite</span>
              <h1>NeoDrive <em>Access</em></h1>
              <p className={s.tagline}>Retrouver sa liberté, à son rythme.</p>
              <p className={s.lead}>Le véhicule électrique fermé pensé pour les personnes à mobilité réduite et les seniors : au chaud, au sec et en sécurité, avec des sièges pivotants pour monter et descendre sans effort.</p>
              <ul className={s.badges}>
                <li>Sièges pivotants</li><li>25 km/h maximum</li><li>Jusqu’à 70 km*</li><li>Prise classique, ~6 h</li>
              </ul>
              <p className={s.price}><strong>4 990 € TTC</strong><span>paiement à la livraison</span></p>
              <Actions />
              <p className={s.availability}>Premiers exemplaires attendus au printemps 2027 · réservation sans acompte</p>
            </div>
            <div className={s.heroImg}>
              <img src="/pmr/pmr-hero.jpg" width={1400} height={1000} alt="NeoDrive Access, véhicule électrique fermé gris pour personnes à mobilité réduite, vu de trois-quarts avant" />
            </div>
          </div>
        </div>
      </section>

      <div className={s.wrap}>
        <section className={s.intro}>
          <h2>Sortir de chez soi, simplement</h2>
          <p>Aller au marché, passer à la pharmacie, rendre visite à ses petits-enfants… Quand marcher devient difficile, ces petits trajets prennent une autre importance. NeoDrive Access a été pensé pour cela : un véhicule simple et rassurant, dans lequel on s’installe facilement, à l’abri de la pluie et du froid.</p>
          <p>Pour vous, pour un parent ou pour un proche, c’est l’occasion de garder son indépendance, sans dépendre de quelqu’un pour chaque déplacement.</p>
        </section>

        <section className={s.section}>
          <h2>Pensé pour l’autonomie au quotidien</h2>
          <div className={s.grid3}>
            {atouts.map(([t, p]) => (
              <article className={s.card} key={t}><h3>{t}</h3><p>{p}</p></article>
            ))}
          </div>
        </section>

        <section className={s.section}>
          <h2>Comment ça se passe</h2>
          <ol className={s.steps}>
            {etapes.map(([t, p], i) => (
              <li className={s.step} key={t}>
                <span className={s.stepNum} aria-hidden="true">{i + 1}</span>
                <div><h3>{t}</h3><p>{p}</p></div>
              </li>
            ))}
          </ol>
        </section>

        <section className={s.section}>
          <h2>Le véhicule sous tous les angles</h2>
          <p className={s.swipeHint}>👉 Faites glisser les photos</p>
          <div className={s.gallery}>
            {exterieur.map(([src, t, c]) => (
              <figure className={s.shot} key={src}>
                <img src={src} width={1400} height={1000} loading="lazy" alt={`NeoDrive Access, ${t.toLowerCase()}`} />
                <figcaption><b>{t}</b><span>{c}</span></figcaption>
              </figure>
            ))}
          </div>

          <h2 className={s.subTitle}>À bord</h2>
          <div className={s.gallery}>
            {interieur.map(([src, t, c]) => (
              <figure className={`${s.shot} ${s.shotPhoto}`} key={src}>
                <img src={src} loading="lazy" alt={`NeoDrive Access, ${t.toLowerCase()}`} />
                <figcaption><b>{t}</b><span>{c}</span></figcaption>
              </figure>
            ))}
            <div className={`${s.shot} ${s.seatNote}`}>
              <b>Le siège pivotant</b>
              <p>Le siège tourne vers la porte : on s’assoit de côté, sans se contorsionner, puis on pivote face au volant. Nous vous le montrons en détail lors de la prise en main.</p>
            </div>
          </div>
        </section>

        <section className={s.section}>
          <h2>Caractéristiques</h2>
          <table className={s.specs}><tbody>{specs.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody></table>
          <p className={s.note}>* Autonomie indicative, variable selon le poids transporté, le relief, la température et la vitesse. Caractéristiques susceptibles d’évoluer.</p>
        </section>

        <section className={`${s.section} ${s.faq}`}>
          <h2>Questions fréquentes</h2>
          <details><summary>Quand sera-t-il disponible ?</summary><p>Les premiers exemplaires sont attendus au printemps 2027. Vous pouvez dès maintenant le pré-réserver sans acompte, sur WhatsApp ou par téléphone au 06 89 78 17 10 : vous serez prévenu(e) en priorité. Son prix : 4 990 € TTC, paiement à la livraison.</p></details>
          <details><summary>Faut-il un permis ou une assurance ?</summary><p>Les conditions d’utilisation et d’assurance dépendent de votre situation. Une assurance responsabilité civile est obligatoire pour tout véhicule à moteur. Appelez-nous : nous vous expliquons tout avant l’achat.</p></details>
          <details><summary>Est-ce remboursé par la Sécurité sociale ?</summary><p>Ce véhicule n’est pas pris en charge par la Sécurité sociale. Selon votre situation, une aide de la MDPH peut parfois être étudiée au cas par cas : renseignez-vous auprès de votre MDPH.</p></details>
          <details><summary>Comment se passe l’achat ?</summary><p>Comme pour nos voitures : réservation sans acompte, livraison chez vous, et paiement à la livraison.</p></details>
        </section>

        <section className={s.cta}>
          <h2>Parlons-en, tout simplement</h2>
          <p className={s.ctaPrice}>NeoDrive Access : <strong>4 990 € TTC</strong>, paiement à la livraison</p>
          <p>Pour vous, un parent ou un proche : appelez-nous ou écrivez-nous sur WhatsApp. Nous prenons le temps de vous répondre, sans engagement.</p>
          <Actions light />
        </section>
      </div>
    </main>
  );
}

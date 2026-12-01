import type { Metadata } from "next";
import s from "./pmr.module.css";

export const metadata: Metadata = {
  title: "NeoDrive Access : véhicule électrique fermé pour personnes à mobilité réduite",
  description: "NeoDrive Access : véhicule électrique à cabine fermée pour personnes à mobilité réduite et seniors. Sièges pivotants, 25 km/h maximum, jusqu'à 70 km d'autonomie, recharge sur prise classique en 6 h environ. Livraison partout en France.",
  alternates: { canonical: "/mobilite-reduite" },
};

const WA = "https://wa.me/33689781710?text=" + encodeURIComponent("Bonjour, je suis intéressé(e) par le véhicule PMR NeoDrive Access. Pouvez-vous me donner plus d'informations ?");

const specs: [string, string][] = [
  ["Type", "Véhicule électrique à cabine fermée, 2 places"],
  ["Vitesse", "3 vitesses : 6, 15 et 25 km/h maximum"],
  ["Moteur", "Électrique 1 500 W"],
  ["Batterie", "Plomb 60 V · 58 Ah"],
  ["Autonomie", "Jusqu'à 70 km*"],
  ["Recharge", "Environ 6 h, sur une prise classique 220 V"],
  ["Sièges", "Pivotants, pour entrer et sortir facilement"],
  ["Freinage", "Freins à disque à l'avant et à l'arrière + frein électromagnétique"],
  ["Suspensions", "Avant indépendantes de type McPherson, arrière hydrauliques"],
  ["Équipements", "Vitres électriques, verrouillage centralisé, caméra de recul, toit ouvrant, écran 7 pouces"],
  ["Dimensions", "2,50 m × 1,15 m × 1,63 m"],
  ["Poids", "300 kg environ"],
];

export default function MobiliteReduite() {
  return (
    <main className={s.page}>
      <div className={s.wrap}>
        <section className={s.hero}>
          <div>
            <span className={s.eyebrow}>NOUVEAU · MOBILITÉ RÉDUITE</span>
            <h1>NeoDrive <em>Access</em></h1>
            <p className={s.lead}>Le véhicule électrique fermé pensé pour les personnes à mobilité réduite et les seniors : au chaud, au sec et en sécurité, avec des sièges pivotants pour monter et descendre sans effort.</p>
            <div className={s.badges}>
              <span><b>4 990 € TTC</b> · paiement à la livraison</span><span>♿ Sièges pivotants</span><span>🐢 25 km/h maximum</span><span>🔋 Jusqu’à 70 km*</span><span>🔌 Prise classique, ~6 h</span>
            </div>
            <div className={s.actions}>
              <a className={s.primary} href={WA} target="_blank" rel="noreferrer">💬 Je suis intéressé(e)</a>
              <a className={s.secondary} href="tel:0689781710">📞 06 89 78 17 10</a>
            </div>
          </div>
          <div className={s.heroImg}><img src="/pmr/pmr-1.jpg" alt="NeoDrive Access, véhicule électrique fermé pour personnes à mobilité réduite" /></div>
        </section>

        <section className={s.section}>
          <h2>Pensé pour l’autonomie au quotidien</h2>
          <div className={s.grid3}>
            <article className={s.card}><b>Facile d’accès</b><p>Les sièges pivotent vers la porte : on s’assoit, on pivote, on part. Idéal pour les personnes qui ont du mal à se baisser ou à se tourner.</p></article>
            <article className={s.card}><b>Au chaud et au sec</b><p>Une vraie cabine fermée avec vitres électriques, contrairement aux scooters PMR classiques. Plus besoin de renoncer à sortir quand il pleut.</p></article>
            <article className={s.card}><b>Sûr et simple</b><p>Vitesse limitée à 25 km/h avec 3 niveaux (6, 15, 25 km/h), freins à disque, frein électromagnétique et caméra de recul.</p></article>
            <article className={s.card}><b>Recharge à la maison</b><p>Se branche sur une prise classique 220 V. Environ 6 heures pour une recharge complète, par exemple pendant la nuit.</p></article>
            <article className={s.card}><b>Pour les courses et les rendez-vous</b><p>Marché, pharmacie, médecin, visites à la famille : jusqu’à 70 km d’autonomie* pour les trajets du quotidien.</p></article>
            <article className={s.card}><b>Livré chez vous</b><p>Livraison partout en France, prise en main sur place, et pièces détachées disponibles en France.</p></article>
          </div>
        </section>

        <section className={s.section}>
          <h2>Photos</h2>
          <div className={s.gallery}>
            <img src="/pmr/pmr-1.jpg" alt="NeoDrive Access vue avant" />
            <img src="/pmr/pmr-2.jpg" alt="NeoDrive Access vue de profil" />
            <img src="/pmr/pmr-3.jpg" alt="NeoDrive Access vue arrière" />
          </div>
        </section>

        <section className={s.section}>
          <h2>Caractéristiques</h2>
          <table className={s.specs}><tbody>{specs.map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table>
          <p className={s.note}>* Autonomie indicative, variable selon le poids transporté, le relief, la température et la vitesse. Caractéristiques susceptibles d’évoluer.</p>
        </section>

        <section className={`${s.section} ${s.faq}`}>
          <h2>Questions fréquentes</h2>
          <details><summary>Quand sera-t-il disponible ?</summary><p>Les premiers exemplaires sont attendus au printemps 2027. Prix : 4 990 € TTC, paiement à la livraison. Pré-réservez dès maintenant, sans acompte, par téléphone ou WhatsApp.</p></details>
          <details><summary>Faut-il un permis ou une assurance ?</summary><p>Les conditions d’utilisation et d’assurance dépendent de votre situation. Une assurance responsabilité civile est obligatoire pour tout véhicule à moteur. Appelez-nous : nous vous expliquons tout avant l’achat.</p></details>
          <details><summary>Est-ce remboursé par la Sécurité sociale ?</summary><p>Ce véhicule n’est pas pris en charge par la Sécurité sociale. Selon votre situation, une aide de la MDPH peut parfois être étudiée au cas par cas : renseignez-vous auprès de votre MDPH.</p></details>
          <details><summary>Comment se passe l’achat ?</summary><p>Comme pour nos voitures : réservation sans acompte, livraison chez vous, et paiement à la livraison.</p></details>
        </section>

        <section className={s.cta}>
          <h2>Intéressé(e) ? Parlons-en.</h2>
          <p>Pour vous, un parent ou un proche : appelez-nous ou écrivez-nous sur WhatsApp. Nous vous répondons rapidement et sans engagement.</p>
          <div className={s.actions}>
            <a className={s.primary} href={WA} target="_blank" rel="noreferrer">💬 WhatsApp</a>
            <a className={s.secondary} style={{ background: "#fff" }} href="tel:0689781710">📞 06 89 78 17 10</a>
          </div>
        </section>
      </div>
    </main>
  );
}

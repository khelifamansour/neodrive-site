import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Livraison sécurisée NeoDrive : comment ça marche",
  description: "La livraison sécurisée NeoDrive expliquée étape par étape : vous payez seulement quand la voiture est devant chez vous, chargeur et carte grise envoyés le jour même du paiement.",
  robots: { index: false, follow: false },
};

const C = { navy: "#16202e", acc: "#e8592a", grey: "#5b6573", soft: "#f4f6fa", line: "#e3e6ec", okBg: "#e7f6ec" };
const card: React.CSSProperties = { background: "#fff", border: `1px solid ${C.line}`, borderRadius: 16, padding: "18px 16px", margin: "14px 0" };
const h2: React.CSSProperties = { fontSize: 20, margin: "0 0 10px", lineHeight: 1.25 };
const p: React.CSSProperties = { margin: "0 0 10px", lineHeight: 1.6 };

const STEPS: [string, string, string][] = [
  ["📝", "Avant l’expédition : votre page personnelle", "Vous vérifiez votre commande et l’adresse, vous ajoutez votre pièce d’identité et un justificatif de domicile (pour la carte grise), puis vous signez au doigt votre engagement et le mandat de carte grise. Vous ajoutez aussi notre RIB comme bénéficiaire dans votre application bancaire. Vous ne payez rien à ce moment-là."],
  ["🚛", "La livraison par notre transporteur partenaire", "Le transporteur dépose la voiture devant chez vous. Elle arrive chargée à environ 80 %, rétroviseurs montés, prête à rouler. Il vérifie votre pièce d’identité et vous la remet, à vous seulement."],
  ["👀", "Vous regardez votre voiture", "La voiture est devant vous : vous la regardez tranquillement. C’est seulement à ce moment-là que vous payez."],
  ["💶", "Vous payez par virement instantané", "Depuis votre application bancaire, vous faites le virement instantané du montant total. Sur votre page de réception, vous envoyez trois photos : la plaque du numéro de série, le bon du transporteur et la capture d’écran du virement."],
  ["✅", "Nous vérifions l’arrivée de l’argent", "Dès que le virement est arrivé sur notre compte, nous vous confirmons par SMS que la voiture vous appartient."],
  ["📦", "Chargeur et carte grise partent le jour même", "Le jour où le paiement est reçu, nous lançons votre carte grise et nous vous expédions le chargeur en express. Vos documents suivent dès qu’ils sont prêts."],
];

const FAQ: [string, string][] = [
  ["Est-ce que je paie quelque chose avant la livraison ?", "Non. Aucun acompte, aucun paiement à l’avance. Vous payez uniquement quand la voiture est devant chez vous."],
  ["Pourquoi le chargeur n’est-il pas livré avec la voiture ?", "C’est ce qui permet de vous livrer sans rien vous demander à l’avance : la voiture vous est confiée avant le paiement, le chargeur et les documents partent dès que le paiement est reçu. Avec ses 80 % de charge, vous pouvez déjà rouler en attendant."],
  ["Combien de temps pour recevoir le chargeur ?", "Il part en express le jour même où votre paiement arrive sur notre compte. Comptez en général un à deux jours ouvrés de transport."],
  ["Le transporteur peut-il encaisser le paiement ?", "Non, jamais. Le transporteur ne touche aucun argent et ne remet aucun document. Le seul paiement est votre virement instantané vers le compte de MK HOLDING, indiqué sur votre page."],
  ["Quelqu’un d’autre peut-il réceptionner la voiture à ma place ?", "Non. Le transporteur remet la voiture uniquement à la personne qui a signé, sur présentation de sa pièce d’identité. Si vous avez un empêchement, appelez-nous avant la livraison."],
  ["Que se passe-t-il si ma banque bloque le virement instantané ?", "Pas de panique : cela arrive souvent pour un premier virement important. Validez l’opération dans votre application bancaire ou appelez le service anti-fraude de votre banque. Vous ne perdez rien : la voiture reste chez vous, et le chargeur part dès que l’argent est arrivé."],
  ["Et la carte grise ?", "Nous nous en occupons : vous avez déjà signé le mandat et donné vos pièces. Nous ajoutons le numéro de série de votre voiture à la réception et nous lançons la demande dès le paiement reçu."],
  ["Puis-je changer d’avis ?", "Oui : comme pour tout achat à distance, vous disposez de 14 jours à compter de la réception pour vous rétracter (voir ci-dessus)."],
];

/** Livraison sécurisée : explication du déroulé et des raisons (page statique, liée depuis les pages client et le message d'envoi). */
export default function CommentCaMarche() {
  return <main style={{ background: C.soft, minHeight: "100vh", padding: "22px 16px 48px", color: C.navy, fontFamily: "inherit" }}><div style={{ maxWidth: 600, margin: "0 auto" }}>
    <p style={{ margin: 0, color: C.acc, fontWeight: 700, fontSize: 14 }}>NeoDrive · Livraison sécurisée</p>
    <h1 style={{ fontSize: 27, lineHeight: 1.2, margin: "6px 0 8px" }}>Comment se passe votre livraison</h1>
    <p style={{ ...p, color: C.grey }}>Une livraison simple et rassurante, pour vous comme pour nous : vous ne payez rien avant d’avoir vu votre voiture.</p>

    <section style={{ ...card, background: C.okBg, border: 0 }}>
      <h2 style={h2}>En bref</h2>
      <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
        <li>Vous payez <b>seulement quand la voiture est devant vous</b>.</li>
        <li>Elle arrive <b>chargée à environ 80 %</b>, rétroviseurs montés.</li>
        <li>Le <b>chargeur et la carte grise partent le jour même</b> du paiement reçu, en express.</li>
        <li>Le transporteur remet la voiture <b>uniquement à vous</b>, pièce d’identité à l’appui, et ne touche <b>aucun argent</b>.</li>
      </ul>
    </section>

    <section style={card}>
      <h2 style={h2}>Étape par étape</h2>
      <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 14 }}>
        {STEPS.map(([icon, title, text], i) => <li key={i} style={{ display: "flex", gap: 12 }}>
          <span aria-hidden="true" style={{ fontSize: 26, flex: "0 0 34px", textAlign: "center" }}>{icon}</span>
          <span><b>{i + 1}. {title}</b><br /><span style={{ color: C.grey, lineHeight: 1.6 }}>{text}</span></span>
        </li>)}
      </ol>
    </section>

    <section style={card}>
      <h2 style={h2}>Pourquoi le chargeur et les documents arrivent après le paiement ?</h2>
      <p style={p}>Parce que c’est ce qui <b>protège les deux côtés</b>, sans vous demander d’avance :</p>
      <ul style={{ margin: "0 0 10px", paddingLeft: 20, lineHeight: 1.7 }}>
        <li><b>Pour vous :</b> vous ne versez rien avant d’avoir la voiture devant vous. Vous la voyez, puis vous payez.</li>
        <li><b>Pour nous :</b> la voiture vous est confiée avant le paiement. Le chargeur, le certificat de conformité et la carte grise suivent dès que le paiement est arrivé.</li>
      </ul>
      <p style={{ ...p, margin: 0 }}>Jusqu’au paiement complet, la voiture reste la propriété de MK HOLDING (NeoDrive) : c’est la réserve de propriété, une règle classique de la vente. Elle est levée automatiquement dès réception du paiement.</p>
    </section>

    <section style={card}>
      <h2 style={h2}>Le rôle du transporteur</h2>
      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        <div><b>✅ Il fait</b><ul style={{ margin: "6px 0 0", paddingLeft: 20, lineHeight: 1.7 }}><li>Il dépose la voiture à votre adresse</li><li>Il vérifie votre pièce d’identité</li><li>Il vous fait signer son bon de livraison</li></ul></div>
        <div><b>❌ Il ne fait pas</b><ul style={{ margin: "6px 0 0", paddingLeft: 20, lineHeight: 1.7 }}><li>Il n’encaisse aucun paiement</li><li>Il ne remet aucun document</li><li>Il ne remet la voiture à personne d’autre que vous</li></ul></div>
      </div>
    </section>

    <section style={card}>
      <h2 style={h2}>Si votre banque bloque le virement instantané</h2>
      <p style={p}>C’est fréquent pour un premier virement d’un montant important. Ouvrez votre application bancaire et validez l’opération, ou appelez le service anti-fraude de votre banque (numéro au dos de votre carte).</p>
      <p style={{ ...p, margin: 0 }}><b>Rien n’est perdu :</b> la voiture reste chez vous, et le chargeur part dès que l’argent est arrivé. Pour éviter ce souci, ajoutez notre RIB comme bénéficiaire quelques jours avant et vérifiez votre plafond de virement instantané.</p>
    </section>

    <section style={card}>
      <h2 style={h2}>Votre droit de rétractation</h2>
      <p style={{ ...p, margin: 0 }}>Comme pour tout achat à distance, vous disposez de <b>14 jours à compter de la réception</b> pour changer d’avis, sans avoir à vous justifier. Il suffit de nous prévenir par écrit. La voiture doit être restituée dans l’état où vous l’avez reçue, les frais de retour sont à votre charge, et nous vous remboursons dans les délais légaux après la restitution.</p>
    </section>

    <section style={card}>
      <h2 style={h2}>Questions fréquentes</h2>
      <div style={{ display: "grid", gap: 8 }}>
        {FAQ.map(([q, a], i) => <details key={i} style={{ borderBottom: `1px solid ${C.line}`, padding: "6px 0" }}>
          <summary style={{ fontWeight: 700, cursor: "pointer", lineHeight: 1.5 }}>{q}</summary>
          <p style={{ ...p, margin: "6px 0 4px", color: C.grey }}>{a}</p>
        </details>)}
      </div>
    </section>

    <p style={{ textAlign: "center", color: C.grey, lineHeight: 1.6 }}>Une question ? Appelez-nous au <a href="tel:+33689781710" style={{ color: C.acc, fontWeight: 700 }}>06 89 78 17 10</a>.</p>
    <p style={{ textAlign: "center", color: C.grey, margin: "16px 0 0" }}>À très bientôt,<br /><b>L’équipe NeoDrive</b></p>
  </div></main>;
}

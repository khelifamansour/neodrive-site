"use client";


import React, { useRef, useState } from "react";
import Script from "next/script";
import { quoteDelivery, isFlatDelivery, VEHICLES, DELIVERY_FLAT_LABEL, DELIVERY_FLAT_DETAIL, REGISTRATION_PRICE, REGISTRATION_LABEL, REGISTRATION_DETAIL } from "../../lib/neodrive-pricing";
import { savePdf } from "../../lib/save-pdf";

export default function Reservation() {

  const today = new Date().toLocaleDateString("fr-FR");
const versions = {
  essentiel: {
    label: " VSP Version Essentiel",
    prix: 3990,
  },
  confort: {
    label: "VSP Version Confort",
    prix: VEHICLES.confort.price,
  },
  confortPlus: {
    label: " VSP Version Confort Plus+",
    prix: VEHICLES.confortPlus.price,
  },
};

const [version, setVersion] = useState<keyof typeof versions>("confort");

const prixVehicule = versions[version].prix;
  // Nouvelle commande : « Carte grise » (lib/neodrive-pricing).
  const carteGrise = REGISTRATION_PRICE;
  const [client, setClient] = useState({
    nom: "",
    prenom: "",
    telephone: "",
    email: "",
    adresse: "",
    code_postal: "",
    ville: ""
  });
  const [noDelivery, setNoDelivery] = useState(false);

const [quantity, setQuantity] = useState(1);
const [manualTransport, setManualTransport] = useState("");
const [discount, setDiscount] = useState(0);
  

  // Barème commun avec la page /reservation-devis (lib/neodrive-pricing.ts)
  // Confort et Confort Plus : « Livraison et préparation » au tarif unique ; Essentielle : grille par zone.
  const vehicleKey = version === "essentiel" ? "essentielle" as const : version;
  const flatDelivery = isFlatDelivery(vehicleKey);
  const delivery = quoteDelivery(client.code_postal || "", new Date(), vehicleKey);
  const autoTransport = delivery.status === "estimated" ? delivery.price : 0;
  const transport = noDelivery
    ? 0
    : manualTransport
        ? Number(manualTransport)
        : autoTransport;
  const transportLabel = noDelivery
    ? "Retrait sur place"
    : manualTransport
        ? "Tarif personnalisé"
        : delivery.status === "estimated"
            ? (flatDelivery ? `${DELIVERY_FLAT_LABEL} · France métropolitaine` : `Zone ${delivery.zone} · département ${delivery.department}`)
            : (client.code_postal || "").length === 5 ? delivery.reason : "Saisir le code postal";
const totalTTC =
  (prixVehicule * quantity)
  + transport
  + (carteGrise * quantity)
  - discount;

  const printRef = useRef<HTMLDivElement>(null);



 ​


  const handleChange = (e: any) => {
    setClient({ ...client, [e.target.name]: e.target.value });
  };

  const downloadPDF = async () => {
    if (!printRef.current) return;

    const html2canvas = (window as any).html2canvas;
    const jsPDF = (window as any).jspdf.jsPDF;

    // Toujours capturer le devis au format A4 (794 px), même sur téléphone,
    // sinon le PDF reprend la largeur de l'écran mobile (page étroite, texte énorme).
    printRef.current.setAttribute("data-pdf-root", "1");
    const canvas = await html2canvas(printRef.current, {
      scale: 2,
      useCORS: true,
      windowWidth: 1100,
      width: 794,
      onclone: (doc: Document) => {
        const el = doc.querySelector('[data-pdf-root="1"]') as HTMLElement | null;
        if (el) {
          el.style.width = "794px";
          el.style.maxWidth = "794px";
          el.style.margin = "0";
          el.style.boxSizing = "border-box";
          el.style.border = "0";
        }
      }
    });

    const imgData = canvas.toDataURL("image/png");

    const pdf = new jsPDF("p", "mm", "a4");

    const pageWidth = 210;
    const pageHeight = 297;

    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    await savePdf(pdf, "devis-neodrive.pdf");
  };

  return (
    <main style={container}>

      {/* CDN FIXED FOR NEXT */}
      <Script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js" />
      <Script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js" />

      <h2 style={{ textAlign: "center" }}>Réservation véhicule</h2>
      <a href="/carte-grise/demande" style={{ display: "block", background: "#fff1ea", border: "1px solid #f8c9b4", borderRadius: 12, padding: "12px 14px", margin: "0 0 18px", color: "#141414", textDecoration: "none", lineHeight: 1.45 }}>
        <b>Vous avez déjà réservé ou reçu votre NeoDrive ?</b> Complétez votre dossier carte grise ici (contrat, mandat, COC, pièce d’identité, justificatif de domicile) : <span style={{ color: "#f05a28", fontWeight: 700 }}>ouvrir le dossier carte grise →</span>
      </a>

      <form
        action="https://formspree.io/f/xjgjrqqg"
        method="POST"
        encType="multipart/form-data"
        onSubmit={(e) => {
          // Copie en base (suivi des réservations) sans bloquer l'envoi Formspree
          try {
            const fd = new FormData(e.currentTarget);
            const o: Record<string, unknown> = { action: "submit" };
            fd.forEach((v, k) => { if (typeof v === "string") o[k] = v; });
            o.total = totalTTC; o.delivery_price = noDelivery ? 0 : transport; o.quantite = quantity; o.carte_grise = carteGrise;
            o.options = noDelivery ? "Retrait sur place" : "";
            fetch("/api/reservations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o), keepalive: true }).catch(() => null);
          } catch { /* l'e-mail part quand même */ }
        }}
      >

        <input type="hidden" name="_subject" value="Nouvelle réservation véhicule" />
        <input type="hidden" name="modele" value={versions[version].label.trim()} />
        <input type="hidden" name="quantite" value={quantity} />
        <input type="hidden" name="livraison" value={noDelivery ? "retrait sur place" : delivery.status === "estimated" || manualTransport ? `${transport} €` : "sur devis"} />
        <input type="hidden" name="carte_grise" value={`${carteGrise * quantity} €`} />
        <input type="hidden" name="remise" value={`${discount} €`} />
        <input type="hidden" name="total_ttc" value={`${totalTTC} €`} />

        <div style={section}>
          <h3>Informations client</h3>
          <p style={label}>Version souhaitée</p>

<select
  name="version"
  value={version}
  onChange={(e) => setVersion(e.target.value as keyof typeof versions)}
  style={input}
  required
>
  <option value="essentiel">Version Essentiel — 3 990 € TTC</option>
  <option value="confort">Version Confort — 5 990 € TTC</option>
  <option value="confortPlus">Version Confort Plus+ — 6 990 € TTC</option>
</select>

          <input name="nom" placeholder="Nom" style={input} onChange={handleChange} required />
          <input name="prenom" placeholder="Prénom" style={input} onChange={handleChange} required />
          <input name="telephone" placeholder="Téléphone" style={input} onChange={handleChange} required />
          <input name="email" type="email" placeholder="Email" style={input} onChange={handleChange} required />
          <input name="parrain" placeholder="Recommandé par (nom d’un client NeoDrive) — facultatif" style={input} onChange={handleChange} />
          <input name="adresse" placeholder="Adresse" style={input} onChange={handleChange} required />
          <input name="code_postal" placeholder="Code postal (5 chiffres)" inputMode="numeric" maxLength={5} pattern="[0-9]{5}" style={input} value={client.code_postal} onChange={(e) => setClient({ ...client, code_postal: e.target.value.replace(/[^0-9]/g, "").slice(0, 5) })} required />
<div style={{ padding: "12px 14px", borderRadius: 12, margin: "6px 0 10px", background: delivery.status === "estimated" || noDelivery || manualTransport ? "#eaf6ef" : "#fff6e8", color: delivery.status === "estimated" || noDelivery || manualTransport ? "#1d7a4c" : "#7a4a12", fontWeight: 700 }}>
  {flatDelivery && !noDelivery ? DELIVERY_FLAT_LABEL : "Livraison"} : {noDelivery ? "0 €" : manualTransport ? `${Number(manualTransport)} €` : delivery.status === "estimated" ? `${delivery.price} €` : "sur devis"} <span style={{ fontWeight: 500 }}>— {transportLabel}</span>
</div>

<p style={label}>Nombre de véhicules</p>
<input
  type="number"
  min="1"
  value={quantity}
  onChange={(e) =>
    setQuantity(Number(e.target.value))
  }
  style={input}
  placeholder="Nombre de véhicules"
/>

<p style={label}>Transport personnalisé (€)</p>
<input
  type="number"
  value={manualTransport}
  onChange={(e) =>
    setManualTransport(e.target.value)
  }
  style={input}
  placeholder="Transport personnalisé (€)"
/>

<p style={label}>Remise / Promotion (€)</p>
<input
  type="number"
  value={discount}
  onChange={(e) =>
    setDiscount(Number(e.target.value) || 0)
  }
  style={input}
  placeholder="Remise / Promotion (€)"
/>
      
          <label style={{ display: "flex", alignItems: "center", marginTop: 10 }}>
  <input
    type="checkbox"
    checked={noDelivery}
    onChange={(e) => setNoDelivery(e.target.checked)}
    style={{ marginRight: 8 }}
  />

            
  Retrait sur place (pas de livraison)
</label>
          <input name="ville" placeholder="Ville" style={input} onChange={handleChange} required />
        </div>

        <div style={section}>
          <h3>Documents obligatoires</h3>

          <p style={small}>Carte d’identité :</p>
          <input type="file" name="cni" accept=".pdf,image/*" required />

          <p style={small}>Justificatif de domicile :</p>
          <input type="file" name="justificatif" accept=".pdf,image/*" required />

          <p style={small}>Devis signé :</p>
          <input type="file" name="devis_signe" accept=".pdf,image/*" required />

          <p style={small}>
            1. Télécharger le devis<br/>
            2. Signer<br/>
            3. Réimporter ici<br/>
            4. Envoyer
          </p>
        </div>

        <div ref={printRef} style={pdf}>

          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div>
              <h2>NEODRIVE</h2>
              <p>MK HOLDING</p>
              <p>SIREN : 908 645 393</p>
              <p>31 rue Jean Nougaro, 31600 Muret</p>
            </div>

            <div style={{ textAlign: "right" }}>
              <h1>DEVIS</h1>
              <p>Date : {today}</p>
            </div>
          </div>

          <hr />

          <h3>Acheteur</h3>
          <p>{client.nom} {client.prenom}</p>
          <p>{client.adresse}</p>
          <p>{client.code_postal} {client.ville}</p>
          <p>{client.telephone}</p>
          <p>{client.email}</p>

          <h3>Détail achat voiture sans permis </h3>

          <table style={table}>
           <tbody>
  <tr>
<td>{versions[version].label} x{quantity}</td>
<td style={right}>{prixVehicule * quantity} €</td>
  </tr>

  {!noDelivery && (
    <tr>
      <td>
        {flatDelivery ? DELIVERY_FLAT_LABEL : "Livraison (calculée selon département)"}
        <div style={{ fontSize: 12, color: "#555" }}>
          {flatDelivery ? DELIVERY_FLAT_DETAIL : "Prix automatique selon votre localisation"}
        </div>
      </td>
      <td style={right}>{transport} €</td>
    </tr>
  )}

  {noDelivery && (
    <tr>
      <td colSpan={2} style={{ color: "green", textAlign: "center" }}>
        Retrait sur place – aucun frais de livraison
      </td>
    </tr>
  )}

  <tr>
  <td>{REGISTRATION_LABEL} x{quantity}<div style={{ fontSize: 12, color: "#555" }}>{REGISTRATION_DETAIL}</div></td>
<td style={right}>{carteGrise * quantity} €</td>
  </tr>

{discount > 0 && (
  <tr>
    <td>Remise commerciale</td>
    <td style={right}>- {discount} €</td>
  </tr>
)}

<tr style={totalRow}>
  <td>Total TTC</td>
  <td style={right}>{totalTTC} €</td>
</tr>
</tbody>
          </table>
     COORDONNÉES BANCAIRES

Titulaire du compte :
MK HOLDING

Banque :
REVOLUT

IBAN :
FR76 2823 3000 0142 1307 1051 008

BIC :
REVOFRP2

Devise :
EUR

Référence à indiquer lors du virement :
Nom et prénom du client

Le paiement peut être effectué par virement bancaire sur le compte ci-dessus.

Pour toute question relative au règlement, merci de nous contacter avant l'émission du virement.
IMPORTANT

Merci d'indiquer votre nom et prénom dans le motif du virement.

La livraison ou la remise du véhicule est effectuée après réception du règlement selon les modalités convenues entre les parties.

          

          <div style={{ marginTop: 60 }}>
            <p>Signature précédée de "Lu et approuvé"</p>
            <div style={signature}></div>
          </div>

          <div style={{ pageBreakBefore: "always", marginTop: 40 }}></div>

          <div style={cgvStyle}>
{`CONDITIONS GÉNÉRALES DE VENTE

GARANTIE NEODRIVE

Les véhicules neufs vendus par Neodrive à des consommateurs bénéficient de la garantie légale de conformité pendant une durée de 2 ans à compter de leur livraison.

Cette garantie s'applique dans les conditions prévues par les articles L. 217-3 à L. 217-20 du Code de la consommation. Elle permet au client d'obtenir la réparation ou le remplacement du bien en cas de défaut de conformité reconnu, sans frais, sous réserve des conditions légales applicables.

Cette garantie légale est indépendante de toute éventuelle prestation commerciale complémentaire proposée par Neodrive.


1. IDENTIFICATION DU VENDEUR

Les présentes Conditions Générales de Vente sont proposées par :

MK HOLDING SAS

SIREN : 908 645 393

31 Rue Jean Nougaro

31600 Muret

France

Marque commerciale : Neodrive

Email : contact.neodrivefrance@gmail.com

Site internet : www.easydrive-auto.fr

2. OBJET

Les présentes Conditions Générales de Vente régissent la vente des véhicules électriques sans permis commercialisés sous la marque Neodrive ainsi que les accessoires, pièces détachées et services associés.

Toute commande implique l'acceptation pleine et entière des présentes Conditions Générales de Vente.

3. CARACTÉRISTIQUES DES VÉHICULES

Les véhicules proposés à la vente sont des véhicules électriques sans permis homologués dans leur catégorie.

Les descriptions, caractéristiques techniques, photographies, dimensions, poids, équipements, options et autonomies figurant sur les supports commerciaux, catalogues ou sites internet sont communiqués à titre indicatif.

Dans une démarche d'amélioration continue, Neodrive se réserve le droit d'apporter à tout moment des modifications techniques, esthétiques ou fonctionnelles à ses produits sans obligation de modifier les véhicules déjà livrés.

4. COMMANDE

Toute commande devient définitive après validation par le vendeur.

Le vendeur se réserve le droit de refuser une commande notamment en cas :

- d'informations incomplètes ;
- d'indisponibilité du produit ;
- d'erreur manifeste ;
- de litige antérieur avec le client ;
- de force majeure.

Toute modification de commande demandée après validation devra être acceptée expressément par le vendeur.

5. PRIX

Les prix sont exprimés en euros TTC.

Sauf indication contraire, les prix affichés ne comprennent pas :

- les frais de livraison ;
- les frais d'immatriculation ;
- les frais de carte grise ;
- l'assurance ;
- les options ;
- les accessoires ;
- les prestations particulières.

Les prix applicables sont ceux en vigueur au jour de la validation de la commande.

6. MODALITÉS DE PAIEMENT

Le paiement s'effectue selon les modalités convenues entre les parties.

Selon les cas, le règlement peut prendre la forme :

- d'un acompte suivi d'un solde ;
- d'un paiement intégral à la livraison ;
- d'un virement bancaire ;
- d'un paiement instantané ;
- ou de toute autre modalité acceptée par le vendeur.

Le vendeur se réserve le droit de suspendre la livraison tant que le règlement intégral n'a pas été reçu.

7. LIVRAISON

Le véhicule peut être :

- retiré sur rendez-vous ;
- livré à domicile ;
- remis à un transporteur mandaté par le client.

La date ou le délai de livraison est indiqué au client lors de la commande. À défaut d'indication, le véhicule est livré au plus tard 30 jours après la conclusion du contrat, conformément à l'article L. 216-1 du Code de la consommation.

Le jour et l'heure exacts de livraison sont fixés avec le client avant le passage du livreur ; ils peuvent être ajustés en fonction de l'organisation de la tournée. En cas de retard, le client dispose des droits prévus aux articles L. 216-6 et suivants du Code de la consommation.

Lors de la réception du véhicule, le client s'engage à vérifier son état apparent.

Toute anomalie visible doit être signalée de préférence lors de la remise, sur le document de livraison, afin de faciliter son traitement. L'absence de réserve à la livraison ne prive pas le client des garanties légales dont il bénéficie.

8. TRANSFERT DES RISQUES

Le transfert des risques intervient dès la remise du véhicule au client ou à son représentant.

À compter de cette remise, le véhicule voyage aux risques du client.

9. RÉSERVE DE PROPRIÉTÉ

Le véhicule demeure la propriété exclusive de MK HOLDING SAS jusqu'au paiement intégral du prix de vente.

En cas de non-paiement, le vendeur pourra exiger la restitution du véhicule aux frais du client.

10. IMMATRICULATION ET ASSURANCE

Le client demeure responsable :

- de l'immatriculation du véhicule lorsque celle-ci est requise ;
- de la fourniture des documents administratifs nécessaires ;
- de la souscription d'une assurance conforme à la réglementation en vigueur.

Le véhicule ne doit pas être utilisé sans assurance lorsque celle-ci est légalement obligatoire.

11. ACCEPTATION

Le client reconnaît :

- avoir pris connaissance des présentes Conditions Générales de Vente ;
- avoir reçu les informations nécessaires à son achat ;
- avoir obtenu les réponses à ses questions ;
- accepter les présentes conditions.

La validation de la commande vaut acceptation des présentes Conditions Générales de Vente.

12. UTILISATION DU VÉHICULE

Le client s'engage à utiliser le véhicule conformément à sa destination, aux recommandations du constructeur et aux présentes Conditions Générales de Vente.

Le véhicule est conçu pour une utilisation normale sur route ou voie autorisée conformément à sa catégorie d'homologation.

Le client s'engage notamment à :

- respecter les limitations techniques du véhicule ;
- respecter les charges maximales autorisées ;
- respecter les recommandations d'entretien ;
- utiliser le véhicule de manière prudente et raisonnable ;
- respecter les règles de circulation applicables.

Toute utilisation abusive, anormale ou non conforme peut entraîner l'exclusion totale ou partielle de la garantie.

13. ENTRETIEN GÉNÉRAL DU VÉHICULE

Le client s'engage à assurer l'entretien courant du véhicule.

Il lui appartient notamment de vérifier régulièrement :

- l'état général du véhicule ;
- l'état des pneumatiques ;
- le système de freinage ;
- l'éclairage ;
- les connexions électriques ;
- les éléments de sécurité ;
- les fixations et éléments visibles du véhicule.

Le client s'engage à ne pas continuer à utiliser le véhicule lorsqu'un défaut important susceptible d'aggraver les dommages est constaté.

Tout dommage résultant de l'absence d'entretien ou de la poursuite d'utilisation malgré un défaut connu pourra être exclu de toute prise en charge.

14. BATTERIES – UTILISATION, CHARGE ET ENTRETIEN

Le client reconnaît avoir reçu les consignes d'utilisation et d'entretien des batteries du véhicule.

Afin de préserver les performances et la durée de vie des batteries, le client s'engage à respecter les recommandations suivantes.

RECHARGE

- recharger régulièrement le véhicule ;
- éviter autant que possible les décharges profondes ;
- éviter de rouler jusqu'à décharge complète ;
- utiliser exclusivement le chargeur fourni ou recommandé par Neodrive ;
- effectuer des charges complètes régulièrement ;
- éviter de laisser le véhicule sans recharge pendant une période prolongée.

Temps de charge généralement recommandés :

- été : 6 à 7 heures ;
- printemps / automne : 6 à 8 heures ;
- hiver : 8 à 10 heures.

Une fois le voyant du chargeur passé au vert, il est recommandé de laisser la charge se stabiliser pendant une courte période avant déconnexion.

Il est déconseillé de laisser le véhicule en charge pendant des durées excessivement longues.

PROCÉDURE DE CHARGE

1. Brancher d'abord le véhicule.
2. Brancher ensuite le chargeur sur la prise secteur.
3. Une fois la charge terminée, débrancher d'abord la prise secteur.
4. Débrancher ensuite le véhicule.

CONDITIONS DE CHARGE

Le client s'engage à :

- laisser refroidir le véhicule après utilisation avant recharge ;
- éviter les charges sous pluie directe ;
- éviter les environnements excessivement humides ;
- éviter les températures extrêmes ;
- éviter les espaces insuffisamment ventilés.

UTILISATION

Le client s'engage à :

- respecter la charge maximale du véhicule ;
- éviter les surcharges ;
- éviter les sollicitations excessives ;
- utiliser le véhicule conformément à sa destination.

15. STOCKAGE LONGUE DURÉE

En cas d'immobilisation supérieure à 7 jours, il est recommandé :

- de recharger complètement le véhicule avant stockage ;
- de couper le coupe-circuit principal lorsque le véhicule en est équipé ;
- de stocker le véhicule dans un endroit sec et ventilé ;
- d'éviter les fortes chaleurs et l'humidité excessive ;
- d'effectuer une recharge d'entretien environ une fois par mois.

Le client reconnaît qu'une batterie laissée déchargée pendant une période prolongée peut subir des dommages irréversibles.

16. ENTRETIEN DES BATTERIES

Le client s'engage à vérifier régulièrement :

- la propreté des batteries ;
- les connexions électriques ;
- les câbles ;
- l'absence d'oxydation ;
- l'absence de fuite ;
- l'absence de gonflement.

En cas d'odeur inhabituelle, de chauffe anormale ou de comportement anormal du véhicule, le client s'engage à interrompre immédiatement l'utilisation du véhicule et à contacter Neodrive.

17. RESPONSABILITÉ DU CLIENT CONCERNANT LES BATTERIES

Le client demeure responsable du respect des consignes d'utilisation, de charge, de stockage et d'entretien des batteries.

Les dommages résultant notamment :

- d'une décharge profonde ;
- d'un stockage prolongé batterie déchargée ;
- d'un défaut d'entretien ;
- d'une mauvaise utilisation ;
- de l'utilisation d'un chargeur non recommandé ;
- d'une modification non autorisée ;
- d'une exposition prolongée à l'eau ou à l'humidité ;

pourront entraîner l'exclusion de la garantie applicable aux composants concernés.

Le vendeur recommande au client de contacter Neodrive dès l'apparition d'un comportement anormal afin de limiter les risques d'aggravation du problème.

18. GARANTIE STRUCTURE

Le châssis et les éléments structurels de carrosserie bénéficient d'une garantie de 2 ans à compter de la date de livraison du véhicule contre les défauts de fabrication.

Cette garantie couvre exclusivement les défauts de fabrication affectant les éléments structurels du véhicule.

Sont notamment exclus de cette garantie :

- les dommages résultant d'un accident ;
- les chocs ;
- les surcharges ;
- les modifications non autorisées ;
- l'usure normale ;
- les dommages causés par un tiers ;
- les dommages résultant d'une mauvaise utilisation du véhicule.

19. GARANTIE LÉGALE DE CONFORMITÉ

La garantie légale de conformité couvre le véhicule et ses composants lorsqu'un défaut de conformité existait au moment de la délivrance du véhicule, dans les conditions prévues par la loi.

Pour un véhicule neuf, le client dispose d'un délai de 2 ans à compter de la livraison pour demander l'application de cette garantie, sans avoir à prouver que le défaut existait au jour de la vente pendant cette période.

Lorsque la garantie légale de conformité est applicable, la mise en conformité par réparation ou remplacement est réalisée sans frais pour le client, conformément aux dispositions légales.

Les pannes ou dommages résultant notamment de l'usure normale, d'un accident, d'un choc, d'un défaut d'entretien, d'une mauvaise utilisation ou d'une modification non autorisée ne constituent pas des défauts de conformité imputables au vendeur.

20. PIÈCES EXCLUES DE LA GARANTIE

Sont notamment considérés comme des éléments d'usure et exclus de la garantie :

- pneumatiques ;
- plaquettes de frein ;
- ampoules ;
- fusibles ;
- balais d'essuie-glace ;
- consommables ;
- éléments soumis à une usure normale.

21. PROCÉDURE DE DIAGNOSTIC

Avant toute prise en charge, Neodrive pourra demander au client :

- des photographies ;
- des vidéos ;
- des mesures techniques ;
- des captures d'écran ;
- des essais simples ;
- tout document ou information utile au diagnostic.

Le client s'engage à coopérer avec Neodrive afin de permettre l'identification de la panne.

Lorsque le diagnostic à distance ne permet pas d'identifier avec certitude l'origine du problème, Neodrive pourra demander le retour de la pièce concernée afin de procéder à une expertise technique.

Lorsque la demande est susceptible de relever de la garantie légale de conformité, les modalités de retour ou d'expertise sont organisées avec Neodrive. Les frais nécessaires à la mise en conformité sont pris en charge conformément aux dispositions légales.

Après expertise :

- si la défaillance est reconnue comme couverte par la garantie légale de conformité, la mise en conformité sera effectuée sans frais dans les conditions prévues par la loi ;
- si la défaillance n'est pas couverte par la garantie, aucune prise en charge ne sera accordée.

Les frais de retour de la pièce restent à la charge du client lorsque la garantie n'est pas applicable.

22. EXCLUSIONS DE GARANTIE DES COMPOSANTS

Sont notamment exclus :

- les dommages causés par une mauvaise utilisation ;
- les dommages résultant d'un défaut d'entretien ;
- les dommages résultant d'une modification non autorisée ;
- les dommages résultant d'un accident ;
- les dommages résultant d'un choc ;
- les dommages résultant d'une surcharge ;
- les dommages résultant du non-respect des consignes d'utilisation ;
- les dommages résultant d'une réparation non conforme.

Concernant les batteries, sont notamment exclus :

- la décharge profonde ;
- le stockage prolongé batterie déchargée ;
- le défaut d'entretien ;
- l'utilisation d'un chargeur non recommandé ;
- les dommages résultant du non-respect des consignes figurant dans les présentes CGV ou dans le manuel utilisateur.

23. DROIT DE RÉTRACTATION

Lorsque la vente est conclue à distance (réservation en ligne, par téléphone ou par messagerie), le client consommateur dispose d'un délai de 14 jours à compter de la réception du véhicule pour exercer son droit de rétractation, sans avoir à justifier de motif, dans les conditions prévues aux articles L. 221-18 et suivants du Code de la consommation. Les modalités et le formulaire de rétractation figurent dans les conditions générales de vente publiées sur www.easydrive-auto.fr/cgv.

24. SERVICE APRÈS-VENTE Neodrive

Neodrive privilégie une approche basée sur l'assistance technique, le diagnostic et la réparation locale afin de réduire les délais d'immobilisation du véhicule et les coûts supportés par le client.

L'objectif de Neodrive est d'accompagner ses clients dans l'identification et la résolution des problèmes pouvant survenir au cours de l'utilisation du véhicule.

Le client s'engage à contacter Neodrive dès l'apparition d'un dysfonctionnement afin de permettre un diagnostic rapide et d'éviter toute aggravation éventuelle de la panne.

25. DIAGNOSTIC À DISTANCE

Lorsqu'un problème est signalé, Neodrive procède en priorité à un diagnostic à distance.

Afin de permettre l'identification de l'origine du problème, Neodrive pourra demander au client :

- des photographies ;
- des vidéos ;
- des relevés techniques ;
- des captures d'écran ;
- des mesures simples ;
- des essais simples ;
- toute information utile au diagnostic.

Le client s'engage à coopérer avec Neodrive dans le cadre de la recherche de panne.

Neodrive pourra guider le client étape par étape afin de réaliser certains contrôles simples lorsque cela est nécessaire.

26. PANNES SIMPLES

Lorsqu'une panne peut être identifiée et résolue à distance, Neodrive accompagne gratuitement le client dans la recherche de panne.

Selon la situation, Neodrive pourra :

- fournir des conseils techniques ;
- transmettre des procédures de contrôle ;
- transmettre des procédures de réparation ;
- recommander le remplacement d'une pièce ;
- fournir les pièces nécessaires selon disponibilité.

Les conditions de garantie prévues aux présentes Conditions Générales de Vente demeurent applicables.

27. PANNES COMPLEXES

Lorsque la panne nécessite l'intervention d'un professionnel, Neodrive pourra orienter le client vers un réparateur ou un professionnel compétent.

Neodrive pourra également assister ce professionnel à distance afin de faciliter le diagnostic et la réparation.

Avant toute intervention susceptible de faire l'objet d'une demande de prise en charge ou de participation financière, le client devra obtenir l'accord préalable écrit de Neodrive.

À défaut d'accord préalable écrit, les frais engagés demeureront intégralement à la charge du client.

Le recours à un professionnel tiers ne crée aucune obligation de prise en charge financière par Neodrive.

28. TRANSPORT DU VÉHICULE

En dehors des cas relevant de la garantie légale de conformité, et sauf accord écrit préalable, Neodrive ne prend pas en charge :

- le transport du véhicule ;
- le remorquage ;
- les frais de déplacement ;
- les frais de récupération du véhicule ;
- les frais de gardiennage ;
- les frais d'hébergement ;
- les frais de location d'un véhicule de remplacement ;
- les pertes d'exploitation ;
- les pertes de revenus ;
- les frais indirects liés à l'immobilisation du véhicule.

Ces frais demeurent à la charge du client lorsque la garantie légale n'est pas applicable. Lorsqu'elle est applicable, la mise en conformité du véhicule est réalisée sans frais pour le client, conformément à l'article L. 217-11 du Code de la consommation.

29. MAIN-D'ŒUVRE ET INTERVENTIONS

Neodrive privilégie la fourniture :

- d'assistance technique ;
- d'accompagnement au diagnostic ;
- de support technique à distance ;
- de pièces détachées.

En dehors de la garantie légale de conformité, les réparations réalisées par un garage, un réparateur ou tout autre prestataire extérieur demeurent à la charge du client sauf accord écrit préalable de Neodrive.

Aucune facture de réparation, de diagnostic, de recherche de panne, de déplacement, de transport ou de main-d'œuvre ne pourra faire l'objet d'un remboursement sans accord écrit préalable de Neodrive.

Lorsque Neodrive accepte exceptionnellement une participation financière à une intervention, cette participation fera l'objet d'un accord écrit précisant son montant et ses conditions.

30. CONTRÔLE TECHNIQUE DES PIÈCES ET DEMANDES DE GARANTIE

Dans le cadre d'une demande de garantie ou d'une demande de prise en charge, Neodrive pourra demander au client le retour de la pièce concernée afin de procéder à une expertise technique.

Cette procédure peut notamment s'appliquer aux :

- batteries ;
- contrôleurs ;
- chargeurs ;
- moteurs ;
- convertisseurs ;
- composants électriques ;
- composants électroniques ;
- ou toute autre pièce concernée par la demande.

Lorsque la demande est susceptible de relever de la garantie légale de conformité, les modalités et frais nécessaires au retour ou à l'expertise sont organisés et pris en charge conformément aux dispositions légales.

Après réception, Neodrive procédera aux vérifications, mesures et contrôles techniques jugés nécessaires afin de déterminer l'origine de la défaillance.

À l'issue de cette expertise :

- si la défaillance est reconnue comme couverte par la garantie légale de conformité, la mise en conformité sera effectuée sans frais dans les conditions prévues par la loi ;
- si la défaillance résulte d'une usure normale, d'un défaut d'entretien, d'une mauvaise utilisation, d'une modification non autorisée ou de toute autre cause exclue de garantie, aucune prise en charge ne sera accordée.

Neodrive se réserve le droit de demander le retour de toute pièce avant validation définitive d'une demande de garantie.

Les frais de retour de la pièce vers le client demeurent à la charge du client lorsque la garantie n'est pas applicable.

31. PROGRAMME ASSISTANCE Neodrive

Pendant la période de garantie légale de conformité, Neodrive accompagne le client dans le diagnostic et le traitement des défauts susceptibles d'être couverts. Après cette période, le service après-vente, le diagnostic et les pièces détachées restent accessibles selon les tarifs et disponibilités en vigueur. Cet accompagnement ne constitue pas une extension de garantie.

32. RESPONSABILITÉ

Neodrive est responsable de la bonne exécution du contrat dans les conditions prévues par la loi. Sa responsabilité ne peut toutefois pas être engagée pour les dommages résultant :

- d'une mauvaise utilisation du véhicule ;
- d'un défaut d'entretien ;
- d'une réparation non conforme ;
- d'une modification non autorisée ;
- d'un accident ;
- d'un dommage causé par un tiers ;
- d'un cas de force majeure ;
- d'une utilisation non conforme aux recommandations fournies.

33. AUTONOMIE ET PERFORMANCES

Les autonomies, performances et consommations annoncées sont communiquées à titre indicatif.

Elles peuvent varier notamment en fonction :

- de la température extérieure ;
- du relief ;
- du style de conduite ;
- du poids transporté ;
- de l'état de charge des batteries ;
- de l'état général du véhicule ;
- des conditions d'utilisation.

Aucune autonomie minimale ne peut être garantie dans toutes les conditions d'utilisation.

34. MODIFICATIONS DU VÉHICULE

Toute modification technique réalisée sans accord écrit préalable de Neodrive peut entraîner l'exclusion totale ou partielle des garanties prévues aux présentes Conditions Générales de Vente.

35. DROIT APPLICABLE ET LITIGES

Les présentes Conditions Générales de Vente sont soumises au droit français.

En cas de litige, les parties s'efforceront de rechercher une solution amiable avant toute procédure judiciaire. Le client consommateur peut recourir gratuitement à un médiateur de la consommation, dans les conditions indiquées sur www.easydrive-auto.fr/cgv.

À défaut d'accord amiable, les juridictions compétentes seront celles déterminées par la réglementation française applicable.

36. ACCEPTATION DES CONDITIONS GÉNÉRALES DE VENTE

Le client reconnaît :

- avoir pris connaissance des présentes Conditions Générales de Vente ;
- avoir reçu les informations nécessaires à son achat ;
- avoir reçu les consignes d'utilisation et d'entretien ;
- avoir obtenu les réponses à ses questions ;
- accepter les présentes Conditions Générales de Vente.

Fait à : ________

Le : ________

Nom et prénom du client :

---

Signature précédée de la mention :

"Lu et approuvé"

`}
          </div>

          <div style={{ marginTop: 40 }}>
            <p>Signature CGV précédée de "Lu et approuvé"</p>
            <div style={{ borderTop: "1px solid black", width: 250 }}></div>
          </div>

        </div>

        <button type="button" onClick={downloadPDF} style={btn}>
          Télécharger le devis PDF
        </button>

        <button type="submit" style={btn}>
          Envoyer mon dossier
        </button>

      </form>

    </main>
  );
}

/* STYLES */

const container: React.CSSProperties = {
  maxWidth: 800,
  margin: "0 auto",
  padding: 20,
  fontFamily: "Arial"
};

const section: React.CSSProperties = {
  marginBottom: 25
};

const input: React.CSSProperties = {
  width: "100%",
  padding: 10,
  marginTop: 8,
  border: "1px solid #ccc",
  borderRadius: 4
};

const label: React.CSSProperties = {
  marginTop: 12,
  marginBottom: 2,
  fontWeight: "bold",
  fontSize: 14
};

const pdf: React.CSSProperties = {
  background: "#fff",
  padding: 30,
  border: "1px solid #ddd",
  marginTop: 30
};

const table: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse"
};

const right: React.CSSProperties = {
  textAlign: "right"
};

const totalRow: React.CSSProperties = {
  fontWeight: "bold",
  borderTop: "2px solid black"
};

const signature: React.CSSProperties = {
  marginTop: 40,
  width: 250,
  borderTop: "1px solid black"
};

const small: React.CSSProperties = {
  fontSize: 12,
  color: "#555"
};

const btn: React.CSSProperties = {
  marginTop: 15,
  padding: 12,
  width: "100%",
  background: "#000",
  color: "#fff",
  border: "none",
  borderRadius: 6
};

const cgvStyle: React.CSSProperties = {
  fontSize: 10,
  lineHeight: "1.6",
  marginTop: 20,
  whiteSpace: "pre-line"
};

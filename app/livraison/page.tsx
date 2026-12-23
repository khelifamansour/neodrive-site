"use client";

import RegistrationIncludes from "../_components/RegistrationIncludes";
import { FormEvent, useMemo, useState } from "react";
import { REGISTRATION_PRICE, REGISTRATION_LABEL, REGISTRATION_DETAIL, REGISTRATION_TAX_NOTE, VEHICLES, CURRENT_DELIVERY_GRID, DELIVERY_FLAT_PRICE, DELIVERY_FLAT_LABEL, DELIVERY_FLAT_DETAIL, isFlatDelivery, quoteDelivery, type VehicleKey } from "../../lib/neodrive-pricing";

type Model = { id: string; key: VehicleKey; name: string; price: number };
type Simulation = {
  city: string;
  department: string;
  distanceOneWay: number;
  roundTripDistance: number;
  totalMissionHours: number;
  /** Code postal simulé : le tarif de livraison est recalculé selon la version choisie. */
  postalCode: string;
};

const MODELS: Model[] = [
  { id: "confort", key: "confort", name: VEHICLES.confort.label, price: VEHICLES.confort.price },
  { id: "essentielle", key: "essentielle", name: VEHICLES.essentielle.label, price: VEHICLES.essentielle.price },
  { id: "lithium", key: "confortPlus", name: VEHICLES.confortPlus.label, price: VEHICLES.confortPlus.price },
];

// Ligne « Carte grise » des nouvelles commandes (lib/neodrive-pricing).
const REGISTRATION_PACKAGE_PRICE = REGISTRATION_PRICE;
const ORIGIN = { lat: 43.4607, lon: 1.3256, label: "Muret (31)" };
// Grille par zone en vigueur (lib/neodrive-pricing), valable pour l'Essentielle seulement : ne jamais recopier les montants ici.
// Confort et Confort Plus : « Livraison et préparation » au tarif unique DELIVERY_FLAT_PRICE.
const ZONES = [
  { title: "Zone 1", price: CURRENT_DELIVERY_GRID[0], text: "Haute-Garonne, Tarn, Tarn-et-Garonne, Gers, Ariège" },
  { title: "Zone 2", price: CURRENT_DELIVERY_GRID[1], text: "Sud-Ouest et départements proches : Aude, Aveyron, Lot, Lot-et-Garonne, Gironde, Hautes-Pyrénées, Pyrénées-Orientales, Hérault, Gard, Landes, Dordogne, Corrèze, Haute-Vienne, Cantal" },
  { title: "Zone 3", price: CURRENT_DELIVERY_GRID[2], text: "Île-de-France et plusieurs grandes zones : Paris, petite et grande couronne, Bouches-du-Rhône, Rhône, Puy-de-Dôme, Charente, Charente-Maritime, Vienne" },
  { title: "Zone 4", price: CURRENT_DELIVERY_GRID[3], text: "Reste de la France métropolitaine : Bretagne, Pays de la Loire, Normandie, Nord, Grand Est, Provence et Côte d’Azur (hors Bouches-du-Rhône), Alpes, Bourgogne, Centre… Corse et outre-mer : sur devis." },
]

function money(value: number) {
  return `${Math.round(value).toLocaleString("fr-FR")} €`;
}

/** Tarif de livraison en vigueur pour un code postal et une version (null = sur devis : Corse, outre-mer). */
function deliveryPriceFor(postalCode: string, vehicle: VehicleKey): number | null {
  const quote = quoteDelivery(postalCode, new Date(), vehicle);
  return quote.status === "estimated" ? quote.price : null;
}

function departmentFromPostalCode(postalCode: string) {
  if (postalCode.startsWith("20")) return "20";
  return postalCode.slice(0, 2);
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const radius = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(a));
}

async function getRouteForPostalCode(postalCode: string) {
  const communeResponse = await fetch(
    `https://geo.api.gouv.fr/communes?codePostal=${encodeURIComponent(postalCode)}&fields=nom,centre,codeDepartement&format=json&geometry=centre`,
    { cache: "no-store" }
  );
  if (!communeResponse.ok) throw new Error("Impossible de trouver ce code postal.");
  const communes = await communeResponse.json();
  const commune = Array.isArray(communes) ? communes[0] : null;
  if (!commune?.centre?.coordinates?.length) throw new Error("Code postal introuvable ou non pris en charge.");

  const [lon, lat] = commune.centre.coordinates as [number, number];
  let distanceKm: number | null = null;
  let durationHours: number | null = null;

  try {
    const routeResponse = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${ORIGIN.lon},${ORIGIN.lat};${lon},${lat}?overview=false&steps=false`,
      { cache: "no-store" }
    );
    if (routeResponse.ok) {
      const routeData = await routeResponse.json();
      const route = routeData?.routes?.[0];
      if (route?.distance && route?.duration) {
        distanceKm = route.distance / 1000;
        durationHours = route.duration / 3600;
      }
    }
  } catch {
    // Estimation de secours ci-dessous.
  }

  if (!distanceKm || !durationHours) {
    const directDistance = haversineKm(ORIGIN.lat, ORIGIN.lon, lat, lon);
    distanceKm = directDistance * 1.22;
    durationHours = distanceKm / 78;
  }

  return {
    city: commune.nom as string,
    department: (commune.codeDepartement as string) || departmentFromPostalCode(postalCode),
    distanceKm,
    durationHours,
  };
}

export default function LivraisonFusionPage() {
  const [postalCode, setPostalCode] = useState("");
  const [modelId, setModelId] = useState("confort");
  const [simulation, setSimulation] = useState<Simulation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const selectedModel = useMemo(() => MODELS.find((m) => m.id === modelId) ?? MODELS[0], [modelId]);

  async function simulate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = postalCode.replace(/\D/g, "").slice(0, 5);
    setPostalCode(clean);
    setError("");
    if (clean.length !== 5) {
      setError("Veuillez saisir un code postal français à 5 chiffres.");
      return;
    }

    setLoading(true);
    try {
      const route = await getRouteForPostalCode(clean);
      const roundTripDistance = route.distanceKm * 2;
      const drivingHours = route.durationHours * 2;
      const pauseHours = Math.floor(drivingHours / 4.5) * 0.5;
      const totalMissionHours = Math.max(3, drivingHours + pauseHours + 2.5);
      setSimulation({
        city: route.city,
        department: route.department,
        distanceOneWay: route.distanceKm,
        roundTripDistance,
        totalMissionHours,
        postalCode: clean,
      });
    } catch (caught) {
      setSimulation(null);
      setError(caught instanceof Error ? caught.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  const flatDelivery = isFlatDelivery(selectedModel.key);
  const deliveryPrice = simulation ? deliveryPriceFor(simulation.postalCode, selectedModel.key) : null;
  const total = simulation && deliveryPrice != null
    ? selectedModel.price + deliveryPrice + REGISTRATION_PACKAGE_PRICE
    : null;

  const shortTrip = simulation ? simulation.distanceOneWay < 120 : false;

  return (
    <main className="fusionPage">
      <section className="section deliveryGallery" aria-label="Nos livraisons en images">
        <div className="heading">
          <span className="eyebrow">DES LIVRAISONS RÉELLES, DES CLIENTS RASSURÉS</span>
          <h1>Votre NeoDrive livrée jusqu’à votre porte.</h1>
          <p>Découvrez nos vraies livraisons et nos clients. Votre voiture arrive chez vous en transport sécurisé : vous la voyez, vous l’essayez, puis vous payez. Aucun acompte.</p>
        </div>
        <div className="deliveryGalleryGrid" role="region" aria-label="Photos réelles de livraisons NeoDrive" tabIndex={0}>
          <figure><img src="/livraisons-clients/livraison-client-01.jpg" alt="Livraison réelle NeoDrive 01" loading="lazy" /><figcaption>Livraison sur plateau adapté</figcaption></figure>
          <figure><img src="/livraisons-clients/livraison-client-02.jpg" alt="Livraison réelle NeoDrive 02" loading="lazy" /><figcaption>Remise d’une NeoDrive à nos clients</figcaption></figure>
          <figure><img src="/livraisons-clients/livraison-client-03.jpg" alt="Livraison réelle NeoDrive 03" loading="lazy" /><figcaption>Transport de plusieurs NeoDrive</figcaption></figure>
          <figure><img src="/livraisons-clients/livraison-client-04.jpg" alt="Livraison réelle NeoDrive 04" loading="lazy" /><figcaption>Nos véhicules prennent la route</figcaption></figure>
          <figure><img src="/livraisons-clients/livraison-client-05.jpg" alt="Livraison réelle NeoDrive 05" loading="lazy" /><figcaption>Votre voiture livrée à domicile</figcaption></figure>
          <figure><img src="/livraisons-clients/livraison-client-06.jpg" alt="Livraison réelle NeoDrive 06" loading="lazy" /><figcaption>Un véhicule remis en main propre</figcaption></figure>
          <figure><img src="/livraisons-clients/livraison-client-07.jpg" alt="Livraison réelle NeoDrive 07" loading="lazy" /><figcaption>Transport sécurisé en camion</figcaption></figure>
          <figure><img src="/livraisons-clients/livraison-client-08.jpg" alt="Livraison réelle NeoDrive 08" loading="lazy" /><figcaption>Préparation et acheminement</figcaption></figure>
          <figure><img src="/livraisons-clients/livraison-client-09.jpg" alt="Livraison réelle NeoDrive 09" loading="lazy" /><figcaption>Une livraison au plus près de chez vous</figcaption></figure>
          <figure><img src="/livraisons-clients/livraison-client-10.jpg" alt="Livraison réelle NeoDrive 10" loading="lazy" /><figcaption>Nos clients découvrent leur NeoDrive</figcaption></figure>
          <figure><video src="/client1.mp4" controls playsInline preload="metadata" aria-label="Vidéo de livraison avec un client NeoDrive" /><figcaption>Nos clients partagent leur expérience</figcaption></figure>
          <figure><video src="/client2.mp4" controls playsInline preload="metadata" aria-label="Deuxième vidéo de client NeoDrive" /><figcaption>Des véhicules remis en personne</figcaption></figure>
        </div>
        <p className="deliveryGalleryHint">← Faites défiler pour découvrir nos livraisons →</p>
        <p className="deliveryGalleryPromise">♡ Une vraie équipe, de vraies livraisons, et un paiement uniquement à la remise du véhicule après vérification.</p>
      </section>

      <section id="simulateur" className="simSection">
        <div className="simIntro">
          <span className="eyebrow">VOTRE TARIF EN QUELQUES SECONDES</span>
          <h2>Calculez votre prix total, livraison comprise.</h2>
          <p>Indiquez votre code postal pour estimer le prix de votre véhicule livré à domicile. Le tarif est confirmé avec vous avant toute réservation.</p>
        </div>

        <form className="calculator" onSubmit={simulate}>
          <label>
            <span>Votre NeoDrive</span>
            <select value={modelId} onChange={(event) => setModelId(event.target.value)}>
              {MODELS.map((model) => <option key={model.id} value={model.id}>{model.name} — {money(model.price)} TTC</option>)}
            </select>
          </label>
          <label>
            <span>Votre code postal</span>
            <input inputMode="numeric" maxLength={5} value={postalCode} onChange={(event) => setPostalCode(event.target.value)} placeholder="Ex. 67000" />
          </label>
          <button type="submit" disabled={loading}>{loading ? "Calcul en cours…" : "Calculer ma livraison"}</button>
          {error ? <p className="error">{error}</p> : null}
        </form>

        {simulation ? (
          <div className="result">
            <div className="resultTop">
              <div>
                <span className="eyebrow">VOTRE BUDGET GLOBAL</span>
                <h3>{total != null ? `${money(total)} TTC` : "Sur devis"}</h3>
                <p>{selectedModel.name} livrée à {simulation.city} ({simulation.department})</p>
              </div>
            </div>

            <div className="priceBreakdown">
              <article>
                <span>Véhicule</span>
                <strong>{money(selectedModel.price)}</strong>
              </article>
              <article>
                <span>{flatDelivery ? DELIVERY_FLAT_LABEL : "Livraison à domicile"}</span>
                <strong>{deliveryPrice != null ? money(deliveryPrice) : "Sur devis"}</strong>
                <small>{flatDelivery ? DELIVERY_FLAT_DETAIL.charAt(0).toUpperCase() + DELIVERY_FLAT_DETAIL.slice(1) : "Transport, déchargement, remise des clés et prise en main. Pour l’Essentielle, le tarif dépend de votre département."}</small>
              </article>
              <article>
                <span>{REGISTRATION_LABEL}</span>
                <strong>{money(REGISTRATION_PACKAGE_PRICE)}</strong>
                <small>{REGISTRATION_DETAIL.charAt(0).toUpperCase() + REGISTRATION_DETAIL.slice(1)} {REGISTRATION_TAX_NOTE}</small>
              </article>
            </div>

            <div className="missionLine">
              <article><span>Distance jusqu’à vous</span><strong>{Math.round(simulation.distanceOneWay).toLocaleString("fr-FR")} km</strong></article>
              <article><span>Mission aller-retour</span><strong>{Math.round(simulation.roundTripDistance).toLocaleString("fr-FR")} km</strong></article>
              <article><span>Temps mobilisé estimé</span><strong>≈ {Math.round(simulation.totalMissionHours)} h</strong></article>
            </div>

            <div className={shortTrip ? "contextNote short" : "contextNote"}>
              <b>{shortTrip ? "Pourquoi un forfait, même à proximité ?" : "Un forfait pour une mission complète"}</b>
              <p>
                {shortTrip
                  ? "Même pour une courte distance, une livraison nécessite un créneau dédié, un conducteur, un véhicule tracteur et une remorque, ainsi que le chargement et l’arrimage du véhicule, le déchargement, la remise des clés, l’inspection et la prise en main. Le tarif ne correspond donc pas à un simple prix au kilomètre."
                  : "Votre forfait couvre une mission organisée de bout en bout : préparation et contrôles du véhicule, chargement, transport, rendez-vous, déchargement, remise des clés, inspection, prise en main et retour du conducteur et du matériel."}
              </p>
            </div>
          </div>
        ) : null}
      </section>

      <section className="hero" id="livraison-details">
        <div className="heroCopy">
          <span className="eyebrow">LIVRAISON NEODRIVE · FRANCE ENTIÈRE</span>
          <h2>Comment se passe votre livraison ?</h2>
          <p className="lead">
            De notre dépôt de Toulouse jusqu’à votre porte : transport sécurisé, aucun acompte et paiement seulement après avoir vu et essayé votre véhicule. Vous connaissez votre tarif avant la réservation,
            le rendez-vous est organisé avec vous et la remise comprend l’inspection ainsi que la prise en main du véhicule.
          </p>
          <div className="heroChecks">
            <span>✓ Aucun acompte · paiement à la livraison</span>
            <span>✓ Inspection du véhicule lors de la remise</span>
            <span>✓ Explications et prise en main sur place</span>
          </div>
          <div className="heroActions">
            <a className="primary" href="#simulateur">Calculer mon tarif</a>
            <a className="secondary" href="https://wa.me/33676192234?text=Bonjour%2C%20je%20souhaite%20un%20tarif%20de%20livraison%20NeoDrive">Nous contacter</a>
          </div>
        </div>

        <div className="heroVisual">
          <img src="/livraison-neodrive.webp" alt="Livraison réelle d'une NeoDrive" />
          <div className="photoBadge">
            <b>Livraison réelle</b>
            <span>Votre NeoDrive est prise en charge avec un transport adapté.</span>
          </div>
        </div>
      </section>

      <section className="simpleSteps">
        <article><b>01</b><span><strong>Vous choisissez</strong>Votre modèle et votre adresse.</span></article>
        <article><b>02</b><span><strong>Nous organisons</strong>Transport et rendez-vous sont planifiés.</span></article>
        <article><b>03</b><span><strong>Vous recevez</strong>Inspection, paiement et prise en main.</span></article>
      </section>

      <section className="section prices">
        <div className="heading">
          <span className="eyebrow">FORFAITS DE LIVRAISON</span>
          <h2>Remise livraison sur la Confort : {money(DELIVERY_FLAT_PRICE)} partout en France métropolitaine, au lieu de {money(CURRENT_DELIVERY_GRID[0])} à {money(CURRENT_DELIVERY_GRID[3])}.</h2>
          <p>Pour la Confort et la Confort Plus, la ligne « {DELIVERY_FLAT_LABEL} » coûte {money(DELIVERY_FLAT_PRICE)}, quelle que soit votre adresse en France métropolitaine. Une Confort livrée avec sa carte grise revient ainsi à {money(VEHICLES.confort.price + DELIVERY_FLAT_PRICE + REGISTRATION_PRICE)} TTC. Corse et outre-mer : sur devis.</p>
        </div>
        <div className="zones">
          <article>
            <div className="zoneTop"><span>Confort et Confort Plus</span><strong>{money(DELIVERY_FLAT_PRICE)}</strong></div>
            <p>{DELIVERY_FLAT_LABEL} : {DELIVERY_FLAT_DETAIL}</p>
          </article>
        </div>
        <p className="fine"><b>Pour l’Essentielle seulement</b>, la livraison dépend de votre zone :</p>
        <div className="zones">
          {ZONES.map((zone) => (
            <article key={zone.title}>
              <div className="zoneTop"><span>{zone.title}</span><strong>{money(zone.price)}</strong></div>
              <p>{zone.text}</p>
            </article>
          ))}
        </div>
        <p className="fine">La livraison comprend le chargement et l’arrimage, le transport, le déchargement, la remise des clés et la prise en main. Pour la Confort et la Confort Plus, la préparation et les contrôles du véhicule par un technicien (environ 2 heures) et l’essai routier font partie de la ligne « {DELIVERY_FLAT_LABEL} » ({money(DELIVERY_FLAT_PRICE)}). La carte grise est une ligne à part, « {REGISTRATION_LABEL} » ({money(REGISTRATION_PRICE)}) : {REGISTRATION_DETAIL}</p>
      </section>

      <section className="section included">
        <div className="heading">
          <span className="eyebrow">CE QUE VOUS ACHETEZ VRAIMENT</span>
          <h2>Une remise accompagnée, pas un simple dépôt.</h2>
          <p>La livraison est pensée pour que vous receviez votre véhicule dans de bonnes conditions et que vous sachiez l’utiliser avant le départ de notre intervenant.</p>
        </div>
        <div className="benefits">
          <article><span>01</span><h3>Préparation & contrôles</h3><p>Préparation du véhicule, contrôle des serrages et vérifications avant départ.</p></article>
          <article><span>02</span><h3>Chargement & transport</h3><p>Chargement, arrimage puis acheminement jusqu’à l’adresse convenue.</p></article>
          <article><span>03</span><h3>Déchargement & remise des clés</h3><p>Le véhicule est déchargé, inspecté avec vous puis les clés vous sont remises.</p></article>
          <article><span>04</span><h3>Prise en main</h3><p>Recharge, commandes, autonomie et bonnes pratiques vous sont expliquées.</p></article>
        </div>
      </section>

      <section className="section discreetPickup">
        <details>
          <summary>Vous préférez récupérer votre véhicule sur un point de remise ?</summary>
          <div className="pickupContent">
            <p className="pickupIntro">
              Nos sites logistiques ne sont pas ouverts directement au public. Lorsque cela est possible,
              nous pouvons cependant organiser une remise sur un point adapté, uniquement sur rendez-vous et selon disponibilité.
            </p>
            <div className="pickupGrid">
              <article className="local">
                <span>Région toulousaine</span>
                <h3>Point de remise proche de Muret</h3>
                <strong>249 €</strong>
                <p>Transfert local, préparation de la remise, rendez-vous, inspection et explications de prise en main.</p>
              </article>
              <article>
                <span>Autre région · selon disponibilité</span>
                <h3>Point de remise régional</h3>
                <strong>450 €</strong>
                <p>Ce forfait correspond notamment au transfert logistique du véhicule depuis Toulouse vers la région concernée, puis à l’organisation de sa remise sur rendez-vous.</p>
              </article>
            </div>
            <p className="pickupFine">Un point régional n’est proposé que lorsqu’une solution de remise est disponible dans la zone concernée.</p>
          </div>
        </details>
      </section>

      <section className="faq section">
        <div className="heading"><span className="eyebrow">QUESTIONS FRÉQUENTES</span><h2>Les réponses simples.</h2></div>
        <div className="faqList">
          <details><summary>Puis-je venir chercher le véhicule sur place ?</summary><p>Non. Nos sites logistiques, avec circulation de véhicules, remorques et opérations de manutention, ne sont pas conçus pour recevoir le public. Une remise sur un point adapté peut être proposée selon la région.</p></details>
          <details><summary>Pourquoi le tarif ne dépend-il pas uniquement des kilomètres ?</summary><p>Parce que chaque livraison mobilise une personne, du matériel de transport et un créneau dédié, avec chargement et arrimage du véhicule, transport, déchargement, remise des clés, inspection et prise en main.</p></details>
          <details><summary>Que comprennent les lignes « {REGISTRATION_LABEL} » ({money(REGISTRATION_PACKAGE_PRICE)}) et « {DELIVERY_FLAT_LABEL} » ({money(DELIVERY_FLAT_PRICE)}) ?</summary><RegistrationIncludes /><p>Ces deux montants sont compris dans le budget global.</p></details>
          <details><summary>Puis-je voir le véhicule avant l’achat ?</summary><p>Oui. Selon les disponibilités, nous pouvons organiser une présentation en visio, envoyer des photos et vidéos, ou proposer une démonstration locale sur rendez-vous.</p></details>
          <details><summary>Quand est-ce que je paie ?</summary><p>Selon les modalités prévues sur votre commande, le paiement peut être finalisé au moment de la remise du véhicule.</p></details>
        </div>
      </section>

      <section className="cta">
        <div><span>VOTRE NEODRIVE, SANS SURPRISE</span><h2>Connaissez votre tarif avant de réserver.</h2><p>Calculez votre livraison ou contactez-nous directement pour confirmer votre destination.</p></div>
        <div className="ctaButtons"><a href="#simulateur">Calculer mon tarif</a><a href="https://wa.me/33676192234?text=Bonjour%2C%20je%20souhaite%20confirmer%20mon%20tarif%20de%20livraison%20NeoDrive">WhatsApp</a></div>
      </section>

      <style jsx>{`
        .fusionPage{background:#fff;color:#0b0b0c}.eyebrow{font-size:12px;font-weight:950;letter-spacing:1.7px;color:#f4512a}.hero{max-width:1200px;margin:auto;padding:64px 24px 54px;display:grid;grid-template-columns:.95fr 1.05fr;gap:54px;align-items:center}.hero h1{font-size:clamp(46px,5.6vw,72px);line-height:.98;letter-spacing:-3.3px;margin:16px 0 22px}.lead,.heading p,.simIntro p{font-size:18px;line-height:1.7;color:#686d75}.heroChecks{display:grid;gap:9px;margin-top:24px;color:#3d4249;font-weight:750;font-size:14px}.heroActions{display:flex;gap:12px;flex-wrap:wrap;margin-top:28px}.heroActions a{padding:16px 21px;border-radius:13px;text-decoration:none;font-weight:900}.primary{background:#0b0b0c;color:#fff}.secondary{border:1px solid #dedfe3;color:#111}.heroVisual{position:relative;border-radius:30px;overflow:hidden;box-shadow:0 25px 65px #0000001b}.heroVisual img{display:block;width:100%;height:470px;object-fit:cover}.photoBadge{position:absolute;left:18px;right:18px;bottom:18px;background:#fffffff0;backdrop-filter:blur(12px);padding:15px 17px;border-radius:17px;display:flex;flex-direction:column;gap:4px}.photoBadge span{color:#666b73;font-size:13px}.simpleSteps{max-width:1152px;margin:auto;padding:0 24px 54px;display:grid;grid-template-columns:repeat(3,1fr);border-bottom:1px solid #eceef1}.simpleSteps article{display:flex;gap:15px;padding:18px 22px;border-right:1px solid #eceef1}.simpleSteps article:last-child{border-right:0}.simpleSteps b{color:#f4512a;font-size:13px}.simpleSteps span{display:grid;gap:4px;color:#71767e;font-size:13px}.simpleSteps strong{font-size:16px;color:#111}.section{max-width:1180px;margin:auto;padding:78px 24px}.heading{max-width:760px}.heading h2,.simIntro h2,.cta h2{font-size:clamp(36px,4.5vw,56px);line-height:1.04;letter-spacing:-2.4px;margin:12px 0 17px}.zones{display:grid;grid-template-columns:repeat(2,1fr);gap:14px;margin-top:36px}.zones article{border:1px solid #e5e7eb;border-radius:24px;padding:26px}.zoneTop{display:flex;justify-content:space-between;align-items:center;gap:18px}.zoneTop span{font-weight:900;color:#50565e}.zoneTop strong{font-size:31px;letter-spacing:-1px}.zones p{color:#6b7078;line-height:1.62}.fine,.pickupFine{font-size:13px;line-height:1.55;color:#777d84;margin-top:18px}.simSection{background:#0d0d0f;color:#fff;padding:82px max(24px,calc((100vw - 1132px)/2))}.simIntro{max-width:760px}.simIntro p{color:#b6bac2}.calculator{margin-top:34px;background:#fff;color:#111;border-radius:25px;padding:24px;display:grid;grid-template-columns:1fr 1fr auto;gap:14px;align-items:end}.calculator label{display:grid;gap:8px;font-weight:850;font-size:14px}.calculator select,.calculator input{height:52px;border:1px solid #d9dce1;border-radius:13px;padding:0 15px;font-size:16px;background:#fff;color:#111}.calculator button{height:52px;border:0;border-radius:13px;background:#ff4b24;color:#fff;font-weight:950;padding:0 22px;font-size:15px}.calculator button:disabled{opacity:.6}.error{grid-column:1/-1;color:#b42318;margin:0}.result{margin-top:18px;background:#fff;color:#111;border-radius:25px;padding:28px}.resultTop{display:flex;justify-content:space-between;gap:30px;align-items:start}.resultTop h3{font-size:clamp(38px,5vw,58px);letter-spacing:-2.5px;margin:7px 0 5px}.resultTop p{color:#6b7078}.resultPrice{background:#111;color:#fff;padding:18px 22px;border-radius:18px;min-width:240px}.resultPrice span{display:block;color:#bfc3ca;font-size:13px}.resultPrice strong{display:block;font-size:34px;margin-top:5px}.resultPrice small{display:block;color:#bfc3ca;line-height:1.4;margin-top:5px}.priceBreakdown,.missionLine{display:grid;grid-template-columns:repeat(3,1fr);gap:11px;margin-top:18px}.priceBreakdown article,.missionLine article{border:1px solid #e5e7eb;border-radius:17px;padding:17px}.priceBreakdown span,.missionLine span{display:block;color:#737881;font-size:13px}.priceBreakdown strong,.missionLine strong{display:block;font-size:21px;margin-top:6px}.priceBreakdown small{display:block;color:#7b8088;font-size:12px;line-height:1.5;margin-top:8px}.contextNote{margin-top:18px;background:#f3f4f6;border-radius:18px;padding:21px}.contextNote.short{background:#fff3ee;border:1px solid #ffd7c9}.contextNote b{font-size:18px}.contextNote p{color:#626870;line-height:1.65;margin-bottom:0}.benefits{display:grid;grid-template-columns:repeat(2,1fr);gap:14px;margin-top:34px}.benefits article{background:#f5f6f7;border-radius:23px;padding:25px}.benefits span{font-size:12px;color:#f4512a;font-weight:950}.benefits h3{font-size:21px;margin:17px 0 9px}.benefits p{color:#6a7078;line-height:1.55;margin:0}.discreetPickup{padding-top:20px}.discreetPickup details{border:1px solid #e2e4e8;border-radius:24px;overflow:hidden}.discreetPickup summary{cursor:pointer;padding:24px 27px;font-size:20px;font-weight:900;list-style:none}.discreetPickup summary::-webkit-details-marker{display:none}.discreetPickup summary:after{content:"+";float:right;font-size:24px}.discreetPickup details[open] summary:after{content:"−"}.pickupContent{padding:0 27px 27px}.pickupIntro{color:#676d75;line-height:1.65;max-width:850px}.pickupGrid{display:grid;grid-template-columns:repeat(2,1fr);gap:13px;margin-top:18px}.pickupGrid article{background:#f5f6f7;border-radius:20px;padding:23px}.pickupGrid article.local{background:#fff3ee}.pickupGrid span{font-size:12px;color:#737881;font-weight:900}.pickupGrid h3{font-size:22px;margin:9px 0}.pickupGrid strong{font-size:34px}.pickupGrid p{color:#696f77;line-height:1.58}.faq{padding-top:54px}.faqList{display:grid;gap:10px;margin-top:30px}.faqList details{border:1px solid #e4e6ea;border-radius:17px;padding:0 20px}.faqList summary{cursor:pointer;padding:19px 0;font-weight:900}.faqList p{color:#666c74;line-height:1.62;margin-top:0;padding-bottom:18px}.cta{max-width:1132px;margin:20px auto 88px;background:linear-gradient(135deg,#ff6a2b,#ff3152);color:#fff;border-radius:31px;padding:48px;display:flex;justify-content:space-between;align-items:center;gap:36px}.cta span{font-size:12px;font-weight:950;letter-spacing:1.6px;color:#ffffffc2}.cta h2{margin-bottom:10px}.cta p{line-height:1.6}.ctaButtons{display:flex;gap:10px;flex-wrap:wrap}.ctaButtons a{background:#fff;color:#111;text-decoration:none;font-weight:950;padding:15px 19px;border-radius:13px}.ctaButtons a:last-child{background:#111;color:#fff}
        @media(max-width:850px){.hero{grid-template-columns:1fr;padding-top:43px;gap:30px}.hero h1{letter-spacing:-2.4px}.heroVisual img{height:335px}.simpleSteps,.zones,.benefits,.pickupGrid,.priceBreakdown,.missionLine{grid-template-columns:1fr}.simpleSteps{padding:0 20px 42px}.simpleSteps article{border-right:0;border-bottom:1px solid #eceef1;padding:17px 2px}.simpleSteps article:last-child{border-bottom:0}.section{padding:60px 20px}.calculator{grid-template-columns:1fr;padding:19px}.result{padding:20px}.resultTop{display:grid}.resultPrice{min-width:0}.simSection{padding:62px 20px}.cta{margin:15px 15px 65px;padding:30px;display:grid}.ctaButtons{display:grid}.ctaButtons a{text-align:center}}
      `}</style>

      <style jsx>{`
        .deliveryGallery { background: linear-gradient(145deg,#fffaf3,#f0f8ff); border-radius: 28px; margin: 14px auto 20px; padding: 22px 26px; } .deliveryGallery .heading p {max-width:720px;} .deliveryGallery .heading h1 {font-size:clamp(2rem,5vw,3.5rem);line-height:1.08;}
        .deliveryGalleryGrid { display:flex;gap:18px;margin-top:16px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;padding-bottom:14px;overscroll-behavior-inline:contain; } .deliveryGalleryGrid figure { flex:0 0 min(75vw,360px);scroll-snap-align:start; } .deliveryGalleryHint{text-align:center;color:#526c82;font-size:0.9rem;margin-top:10px;}
        .deliveryGalleryGrid figure { margin:0;overflow:hidden;border-radius:18px;background:white;box-shadow:0 8px 28px #1c36531a; }
        .deliveryGalleryGrid img,.deliveryGalleryGrid video { width:100%;height:240px;object-fit:cover;display:block;background:#13243a; }
        .deliveryGalleryGrid figcaption { padding:15px;font-weight:650;color:#233b55; }
        .deliveryGalleryPromise { text-align:center;margin-top:24px;font-weight:700;color:#246083; }
        @media(max-width:750px){ .deliveryGallery {padding:22px 15px;} .deliveryGalleryGrid figure{flex-basis:85%;} .deliveryGalleryGrid img,.deliveryGalleryGrid video{height:220px;} }
      `}</style>
    </main>
  );
}
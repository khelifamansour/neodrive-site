"use client";

import { useState } from "react";
import styles from "./produit.module.css";
import SocialLinks from "../_components/SocialLinks";
import { FinanceHint, CreditNotice } from "../_components/FinanceHint";

const BASE = "/neodrive-switch";

type Photo = { path: string; label: string; alt: string };

const photos: Photo[] = [
  { path: "/photos/confort-exterieur-avant.jpg", label: "Extérieur", alt: "Vue avant réelle de la NeoDrive SWITCH Confort" },
  { path: "/photos/confort-interieur-sieges.jpg", label: "Deux places", alt: "Les deux sièges de la NeoDrive SWITCH Confort" },
  { path: "/photos/confort-interieur-coffre.jpg", label: "Espace intérieur", alt: "Habitacle et espace arrière de la NeoDrive SWITCH Confort" },
  { path: "/photos/confort-interieur-large.jpg", label: "Habitacle", alt: "Vue large de l'habitacle de la NeoDrive SWITCH Confort" },
  { path: "/photos/confort-tableau-de-bord.jpg", label: "Poste de conduite", alt: "Tableau de bord réel de la NeoDrive SWITCH Confort" },
  { path: "/photos/confort-exterieur-arriere.jpg", label: "Vue arrière", alt: "Vue arrière réelle de la NeoDrive SWITCH Confort" },
  { path: "/photos/confort-arrivage-transport.jpg", label: "Arrivage", alt: "Arrivage réel de véhicules NeoDrive sur transporteur" },
  { path: "/photos/confort-transport-dechargement.jpg", label: "Transport", alt: "NeoDrive SWITCH transportées avant leur livraison" },
];

const specs = [
  ["Moteur", "3 kW électrique"],
  ["Vitesse", "45 km/h"],
  ["Autonomie", "Essentielle jusqu’à 15 km · Confort jusqu’à 70 km · Confort Plus jusqu’à 80 km"],
  ["Recharge", "220 V · env. 6 h"],
  ["Places", "2"],
  ["Dimensions", "2,50 × 1,30 × 1,65 m"],
];

function source(path: string) {
  return `${BASE}${path}`;
}

export default function Produit() {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const current = photos[index];
  const move = (delta: number) => setIndex((index + delta + photos.length) % photos.length);

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <span className={styles.eyebrow}>VOITURE SANS PERMIS · 100 % ÉLECTRIQUE</span>
          <h1>NeoDrive<br /><em>SWITCH</em></h1>
          <p>
            Une voiture électrique deux places, compacte et simple à utiliser. Ici, vous voyez nos
            vrais véhicules : extérieur, intérieur et livraison.
          </p>
          <div className={styles.price}>
            <span>À partir de</span>
            <strong>3 990 € TTC</strong>
          </div>
          <FinanceHint price={3990} />
          <div className={styles.actions}>
            <a href="https://wa.me/33676192234?text=Bonjour%2C%20je%20souhaite%20recevoir%20une%20vid%C3%A9o%20de%20la%20NeoDrive%20SWITCH" target="_blank" rel="noreferrer">Recevoir une vidéo</a>
            <a className={styles.secondary} href="#galerie">Voir les photos réelles</a>
            <a className={styles.secondary} href="/catalogue">📖 Voir le catalogue</a>
          </div>
          <small>Prix selon version, équipement et disponibilité. Confort en stock à 5 990 € TTC. Nouveaux tarifs à partir du 24 décembre 2026.</small>
          <CreditNotice price={3990} label="NeoDrive Essentielle" style={{ margin: "10px 0 0", fontSize: 11.5 }} />
        </div>

        <div className={styles.heroPhoto}>
          <img src={source(photos[0].path)} alt={photos[0].alt} fetchPriority="high" />
          <div className={styles.heroBadge}>PHOTO RÉELLE · VÉHICULE NEODRIVE</div>
          <div className={styles.heroFacts}><b>2 places</b><b>45 km/h</b><b>Recharge 220 V</b></div>
        </div>
      </section>

      <section className={styles.reassurance}>
        <article><span>01</span><b>Véhicule neuf</b><small>Préparé et contrôlé avant livraison</small></article>
        <article><span>02</span><b>Photos réelles</b><small>Nos voitures, photographiées par nous</small></article>
        <article><span>03</span><b>Paiement à la livraison</b><small>Après réception et contrôle</small></article>
        <article><span>04</span><b>Livraison en France</b><small>Organisation directement par NeoDrive</small></article>
      </section>

      <section id="galerie" className={styles.gallerySection}>
        <div className={styles.heading}>
          <span className={styles.eyebrow}>NOS PHOTOS RÉELLES</span>
          <h2>La voiture, telle qu’elle est vraiment.</h2>
          <p>Uniquement des photos du véhicule : extérieur, intérieur et livraison. Touchez une miniature pour changer de photo.</p>
        </div>

        <div className={styles.viewer}>
          <div className={styles.stage}>
            <img key={current.path} src={source(current.path)} alt={current.alt} onClick={() => setZoom(true)} decoding="async" />
            <div className={styles.caption}><span>{current.label}</span><b>{current.alt}</b></div>
            <button aria-label="Photo précédente" className={styles.prev} onClick={() => move(-1)}>‹</button>
            <button aria-label="Photo suivante" className={styles.next} onClick={() => move(1)}>›</button>
            <span className={styles.counter}>{index + 1} / {photos.length}</span>
          </div>

          <div className={styles.thumbs} aria-label="Miniatures des photos réelles">
            {photos.map((photo, photoIndex) => (
              <button key={photo.path} type="button" className={photoIndex === index ? styles.active : ""} onClick={() => setIndex(photoIndex)} aria-label={`Afficher : ${photo.alt}`}>
                <img src={source(photo.path)} alt="" loading="lazy" />
                <span>{photo.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.proofStrip}>
        <div><strong>Stock réel</strong><span>Des véhicules réellement disponibles.</span></div>
        <div><strong>Préparation réelle</strong><span>Chaque voiture est contrôlée avant son départ.</span></div>
        <div><strong>Livraison réelle</strong><span>Nous organisons le transport jusqu’au client.</span></div>
      </section>

      <section className={styles.interior}>
        <div className={styles.interiorPhoto}>
          <img src={source("/photos/confort-tableau-de-bord.jpg")} alt="Intérieur réel de la NeoDrive SWITCH Confort" loading="lazy" />
        </div>
        <div>
          <span className={styles.eyebrow}>À L’INTÉRIEUR</span>
          <h2>Deux vraies places. Un habitacle simple et pratique.</h2>
          <p>Une position de conduite dégagée, des commandes accessibles et les équipements utiles pour les déplacements du quotidien.</p>
          <div className={styles.featureGrid}>
            <span>✓ Caméra de recul</span><span>✓ Radar de recul sonore</span><span>✓ Chauffage</span>
            <span>✓ Radio</span><span>✓ Bluetooth</span><span>✓ Prise USB</span>
            <span>✓ Toit ouvrant avec ventilateur</span><span>✓ Alarme antivol</span><span>✓ Alerte au siège</span>
            <span>✓ Maintien automatique en côte</span><span>✓ Pare-soleil</span><span>✓ Rétroviseur intérieur</span>
            <span>✓ Rétroviseurs réglables</span><span>✓ Enjoliveurs de roues intégrés</span><span>✓ Carrosserie tout en acier</span>
          </div>
        </div>
      </section>

      <section className={styles.steel}>
        <div>
          <span className={styles.eyebrow}>STRUCTURE ET CARROSSERIE EN ACIER</span>
          <h2>Compacte dehors. Rassurante au quotidien.</h2>
          <p>La NeoDrive SWITCH privilégie une conception simple et une carrosserie acier. Son petit gabarit facilite le stationnement tout en conservant un véritable habitacle deux places.</p>
        </div>
        <div className={styles.steelFacts}>
          <article><b>2,50 m</b><span>de longueur</span></article>
          <article><b>100 % électrique</b><span>recharge sur prise 220 V</span></article>
          <article><b>45 km/h</b><span>format voiture sans permis</span></article>
        </div>
      </section>

      <section className={styles.versions}>
        <div className={styles.heading}><span className={styles.eyebrow}>CHOISISSEZ VOTRE VERSION</span><h2>Un prix clair. Des équipements selon vos besoins.</h2></div>
        <div className={styles.versionGrid}>
          <article><span>VERSION ESSENTIELLE</span><h3>3 990 € TTC</h3><FinanceHint price={3990} /><p>Pour aller à l’essentiel avec une voiture électrique neuve.</p><ul><li>Véhicule électrique neuf</li><li>Batterie plus petite : jusqu’à 15 km, pour les tout petits trajets</li><li>Chargeur 220 V inclus</li><li>Deux places</li></ul><p><b>⏳ Sur commande : délai de 6 à 8 mois environ.</b></p></article>
          <article className={styles.comfort}><span>VERSION CONFORT</span><h3>5 990 € TTC</h3><FinanceHint price={5990} /><p>Davantage d’équipements pour une utilisation quotidienne plus agréable.</p><ul><li>Jusqu’à 70 km d’autonomie</li><li>Caméra et aide au stationnement</li><li>Chauffage et ventilation de toit</li><li>Autoradio, Bluetooth et USB</li><li>Alarme antivol et assistance en côte</li></ul><p><b>✅ En stock : livrée chez vous en 1 à 4 semaines.</b></p></article>
        </div>
        <p className={styles.note}>Nouveaux tarifs à partir du 24 décembre 2026. Confort : livraison et préparation 350 € partout en France métropolitaine, carte grise 150 €, soit 6 490 € livrée avec la carte grise.</p>
        <CreditNotice price={5990} label="NeoDrive Confort" style={{ margin: "14px 0 18px" }} />
        <div className={styles.catalogue}>
          <div><b>📄 Catalogue NeoDrive 2026</b><span>Toutes les versions, équipements, caractéristiques et photos, à feuilleter en ligne.</span></div>
          <a href="/catalogue">Feuilleter le catalogue</a>
        </div>
      </section>

      <section className={styles.specSection}>
        <div className={styles.heading}><span className={styles.eyebrow}>CARACTÉRISTIQUES</span><h2>L’essentiel, clairement.</h2></div>
        <div className={styles.specs}>{specs.map(([name, value]) => <article key={name}><span>{name}</span><b>{value}</b></article>)}</div>
        <p className={styles.note}>L’autonomie réelle varie selon la température, le relief, la charge, la vitesse et le style de conduite.</p>
      </section>

      <section className={styles.delivery}>
        <img src={source("/photos/confort-arrivage-transport.jpg")} alt="Arrivage réel des voitures NeoDrive" loading="lazy" />
        <div>
          <span className={styles.eyebrow}>DE NOTRE STOCK JUSQU’À CHEZ VOUS</span>
          <h2>Une livraison organisée par NeoDrive.</h2>
          <p>Nous restons votre interlocuteur pour la préparation, le transport et la livraison de votre voiture.</p>
          <a href="https://wa.me/33676192234?text=Bonjour%2C%20je%20souhaite%20conna%C3%AEtre%20les%20NeoDrive%20disponibles" target="_blank" rel="noreferrer">Voir les disponibilités</a>
        </div>
      </section>

      <div style={{padding:"34px 0 42px"}}><SocialLinks/></div>

      {zoom && <div className={styles.overlay} onClick={() => setZoom(false)}><img src={source(current.path)} alt={current.alt} /><button aria-label="Fermer">×</button></div>}
    </main>
  );
}

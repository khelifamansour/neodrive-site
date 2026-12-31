"use client";

import React from "react";
import GoogleReviews from "./_components/GoogleReviews";
import SocialLinks from "./_components/SocialLinks";
import { FinanceHint, CreditHero, CreditNotice } from "./_components/FinanceHint";

export default function HomeClient() {
  return (
    <main className="page">
      <section className="hero">
        <div className="heroOverlay" />
        <div className="heroContent">
          <span className="badge">🇫🇷 Marque toulousaine</span>
          <h1>Pourquoi acheter une voiture qui a déjà roulé ?</h1>
          <p className="price">6 490 €<small>livrée chez vous, carte grise comprise</small></p>
          <p className="priceSub">NeoDrive Confort neuve, en stock · Essentielle dès 3 990 €</p>
          <CreditHero />
          <p className="subtitle">La NeoDrive est une voiture électrique sans permis neuve, en acier et garantie 2 ans. Pas en plastique, pas déjà utilisée.</p>
          <ul className="heroArgs">
            <li><b>2 500 €</b> de moins qu’une Citroën Ami neuve</li>
            <li><b>0 € d’acompte</b> : vous payez à la livraison</li>
            <li><b>Garantie 2 ans</b>, intervention chez vous</li>
            <li><b>Carrosserie acier</b>, chauffage, caméra de recul</li>
          </ul>
          <div className="heroActions">
            <a href="/reservation-devis" className="reserveBtn">Réserver</a>
            <a href="/videos" className="secondaryBtn">▶ Voir les vidéos</a>
          </div>
        </div>
      </section>

      <section className="trustBar">
        <div><strong>Des centaines</strong><span>de véhicules livrés en 6 ans</span></div>
        <div><strong>41 départements</strong><span>déjà livrés, partout en France</span></div>
        <div><strong>6 ans</strong><span>d’expérience · Muret (31), près de Toulouse</span></div>
      </section>

      <section className="clientMoments">
        <div className="sectionHeader compact">
          <span className="miniBadge">La confiance en images</span>
          <h2>Ils l’ont reçue. Ils en parlent.</h2>
        </div>
        <div className="clientGrid">
          <article>
            <video controls preload="metadata" playsInline poster="/temoignage-yonne.jpg"><source src="https://tzlsdjzcxdjaatcpwqwn.supabase.co/storage/v1/object/public/social-media/site/temoignage-yonne.mp4" type="video/mp4" /></video>
            <div><strong>Témoignage cliente</strong><span>Yonne</span></div>
          </article>
          <article>
            <video controls preload="metadata" playsInline><source src="/client2.mp4#t=8" type="video/mp4" /></video>
            <div><strong>Livraison & prise en main</strong><span>Brest</span></div>
          </article>
          <article>
            <video controls preload="metadata" playsInline><source src="/client1.mp4#t=2" type="video/mp4" /></video>
            <div><strong>Livraison client</strong><span>Région de Strasbourg</span></div>
          </article>
        </div>
      </section>

      <section className="whySection" aria-label="Leasing, occasion ou neuve">
        <div className="whyHead">
          <span className="miniBadge">Avant de signer un leasing ou d’acheter d’occasion</span>
          <h2>Leasing, occasion ou neuve : faites le vrai calcul</h2>
        </div>
        <div className="cmpVs">
          <div><span>Citroën Ami neuve</span><b>8 490 €</b></div>
          <div className="cmpVsUs"><span>NeoDrive Confort neuve</span><b>5 990 €</b></div>
          <div className="cmpVsGap"><span>Vous économisez</span><b>2 500 €</b></div>
        </div>
        <div className="cmpGrid">
          <article className="cmpCard">
            <span className="cmpTag">Leasing</span>
            <h3>Vous payez, mais elle n’est jamais à vous</h3>
            <ul>
              <li><span>Loyers (exemple : Citroën Ami à 72 € × 36 mois)</span><b>2 592 €</b></li>
              <li><span>Assurance tous risques, souvent exigée par le loueur (exemple : 100 € × 36 mois)</span><b>3 600 €</b></li>
              <li><span>Remise en état à la restitution</span><b>jusqu’à 3 000 €</b></li>
            </ul>
            <p className="cmpEnd bad">À la fin : vous rendez la voiture. Tout cet argent est perdu.</p>
          </article>
          <article className="cmpCard">
            <span className="cmpTag">Occasion entre particuliers</span>
            <h3>Pas forcément moins chère, et beaucoup plus risquée</h3>
            <ul>
              <li><span>Contrôle technique à passer, réparations à prévoir</span><b>frais</b></li>
              <li><span>Batterie souvent fatiguée : moins d’autonomie</span><b>usure</b></li>
              <li><span>Pannes et mauvaises surprises après l’achat</span><b>risque</b></li>
              <li><span>Vendue en l’état, sans garantie</span><b>0 garantie</b></li>
            </ul>
            <p className="cmpEnd bad">Une seule panne et l’économie disparaît. Chez NeoDrive : voiture neuve, garantie 2 ans.</p>
          </article>
          <article className="cmpCard best">
            <span className="cmpTag">NeoDrive neuve</span>
            <h3>Elle est à vous, dès le premier jour</h3>
            <ul>
              <li><span>NeoDrive Confort neuve, 0 km, en stock</span><b>5 990 €</b></li>
              <li><span>Livraison et préparation, partout en métropole</span><b>350 €</b></li>
              <li><span>Carte grise</span><b>150 €</b></li>
            </ul>
            <p className="cmpEnd good">Total livrée chez vous : 6 490 €. Garantie 2 ans, assurance au choix, et vous pouvez la revendre quand vous voulez pour récupérer une partie de votre argent.</p>
          </article>
        </div>
        <p className="cmpNote">Prix de la Citroën Ami relevés sur citroen.fr le 31/12/2026 : achat à partir de 8 490 €, location longue durée à partir de 72 €/mois sur 36 mois (offre valable jusqu’au 03/01/2027). Prix du véhicule hors livraison et carte grise, de chaque côté. L’assurance et les frais de restitution d’un leasing varient selon l’offre, l’assureur et l’état de la voiture : lisez toujours votre contrat.</p>
        <div className="cmpCta">
          <div className="cmpCtaTitle">Pourquoi nous ? Parce qu’elle est à vous.</div>
          <div className="cmpCtaSub">Carrosserie en acier · garantie 2 ans · 0 € d’acompte, paiement à la livraison · aucun loyer, aucune voiture à rendre</div>
          <a href="/reservation-devis?modele=confort" className="reserveBtn cmpBtn">Réserver ma voiture neuve</a>
        </div>
      </section>




      <section className="stepsSection">
        <div className="sectionHeader compact">
          <span className="miniBadge">Comment ça se passe</span>
          <h2>Simple, du premier appel à la livraison.</h2>
        </div>
        <div className="stepsGrid">
          <article><b>1</b><h3>Vous réservez</h3><p>En ligne ou par téléphone, en quelques minutes. Aucun acompte à verser.</p></article>
          <article><b>2</b><h3>Nous préparons tout</h3><p>Préparation de la voiture et démarches de carte grise : nous nous en occupons pour vous.</p></article>
          <article><b>3</b><h3>Livraison chez vous</h3><p>La voiture arrive devant votre domicile, avec une prise en main sur place.</p></article>
          <article><b>4</b><h3>Vous payez à la livraison</h3><p>Par virement instantané, une fois la voiture devant vous. Pas avant.</p></article>
        </div>
      </section>

      <section className="realGallery" aria-label="Galerie photo NeoDrive">
        <div className="realGalleryIntro">
          <span className="miniBadge">NeoDrive en vrai</span>
          <h2>De vraies voitures en acier. Un vrai service. Une vraie qualité.</h2>
          <p>Nos véhicules, leur intérieur, notre stock et nos livraisons partout en France : le meilleur rapport qualité-prix, en images.</p>
        </div>
        <div className="realGalleryTrack" role="region" aria-label="Photos NeoDrive à faire défiler horizontalement" tabIndex={0}>
          {[{"src":"https://tzlsdjzcxdjaatcpwqwn.supabase.co/storage/v1/object/public/social-media/2026-10-28/137e8afd-9c45-425c-83bf-f68f5f9ef1eb-1000126021.jpg","alt":"Nos voitures en stock"},{"src":"https://tzlsdjzcxdjaatcpwqwn.supabase.co/storage/v1/object/public/social-media/2026-10-28/1842f1c0-2f85-449d-8183-93065c31f252-1000130728.jpg","alt":"L'habitacle NeoDrive"},{"src":"https://tzlsdjzcxdjaatcpwqwn.supabase.co/storage/v1/object/public/social-media/2026-10-28/9784a94e-fb2c-42ba-b4f3-dcb0fcea11c8-1000126029.jpg","alt":"Notre parc de véhicules"},{"src":"https://tzlsdjzcxdjaatcpwqwn.supabase.co/storage/v1/object/public/social-media/2026-09-01/18862335-61bc-4a0c-b60a-b456b94d9c13-1000160283.jpg","alt":"Transport des véhicules"},{"src":"https://tzlsdjzcxdjaatcpwqwn.supabase.co/storage/v1/object/public/social-media/2026-10-28/0b4e7023-6f6a-4f46-95d5-90e13965e311-1000127389.jpg","alt":"Préparation des livraisons"},{"src":"https://tzlsdjzcxdjaatcpwqwn.supabase.co/storage/v1/object/public/social-media/2026-10-28/b1c44b3d-265b-428f-ad91-10f2acabcc9a-1000127412.jpg","alt":"Chargement et livraison"},{"src":"https://tzlsdjzcxdjaatcpwqwn.supabase.co/storage/v1/object/public/social-media/2026-09-01/beed26ba-f702-41f8-b813-49d2e8598cf0-1000160314.jpg","alt":"Nos voitures sur le transporteur"}].map((photo, index) => (
            <figure className="realGalleryItem" key={photo.src}>
              <img src={photo.src} alt={photo.alt} loading="lazy" decoding="async" width="720" height="520" />
              <figcaption><strong>{photo.alt}</strong><span>{String(index + 1).padStart(2, "0")} / 7</span></figcaption>
            </figure>
          ))}
        </div>
        <p className="realGalleryHint">← Faites glisser pour découvrir nos photos →</p>
      </section>

      <section id="versions" className="modelsSection">
        <div className="sectionHeader">
          <span className="miniBadge">Choisissez votre NeoDrive</span>
          <h2>Un prix clair. Une voiture neuve. Un accompagnement sérieux.</h2>
          <p>Trois versions selon votre budget, votre délai et votre besoin d’autonomie.</p>
        </div>


        <div className="versions">
          <article className="card simple">
            <span className="tag green">PETIT BUDGET</span>
            <h3>Essentiel</h3>
            <p className="cardPrice">3 990 € TTC</p>
            <FinanceHint price={3990} />
            <p className="cardText">Le prix le plus bas : une petite batterie pour les petits trajets du quotidien, sans les équipements de la Confort.</p>
            <div className="infoBox"><strong>⏳ Sur commande</strong><span>6 à 8 mois environ</span></div>
            <ul>
              <li>Voiture neuve</li>
              <li>100% électrique</li>
              <li>Petite batterie : jusqu’à 15 km, pour les tout petits trajets</li>
              <li>Sans les équipements de la Confort (caméra, chauffage, Bluetooth, alarme)</li>
            </ul>
            <a className="chooseBtn darkBtn" href="/reservation-devis?modele=essentielle">Réserver l’Essentiel</a>
          </article>

          <article className="card featured">
            <span className="tag orange">LA PLUS CHOISIE</span>
            <h3>Confort</h3>
            <p className="cardPrice">5 990 € TTC</p>
            <FinanceHint price={5990} />
            <p className="cardText">Tout équipée, en stock, livrée vite : 6 490 € chez vous, carte grise comprise.</p>
            <div className="infoBox darkInfo"><strong>✅ Disponibilité</strong><span>En stock — livraison rapide : chez vous en 1 à 4 semaines</span></div>
            <div className="warranty">
              <strong>🛡️ Garantie 2 ans</strong>
              <span>Garantie 2 ans à compter de la livraison. En cas de panne, nous intervenons chez vous.</span>
              <small>Garantie légale de conformité. Assistance par téléphone et WhatsApp.</small>
            </div>
            <ul>
              <li>Jusqu’à 70 km d’autonomie</li>
              <li>Caméra et radar de recul</li>
              <li>Chauffage, toit ouvrant avec ventilateur</li>
              <li>Radio, Bluetooth, prise USB</li>
              <li>Alarme antivol, alerte au siège</li>
              <li>Maintien automatique en côte : elle ne recule pas au feu rouge</li>
              <li>Pare-soleil, rétroviseur intérieur, rétroviseurs réglables</li>
              <li>Tout en acier, enjoliveurs de roues intégrés</li>
            </ul>
            <a className="chooseBtn orangeBtn" href="/reservation-devis?modele=confort">Réserver la Confort</a>
          </article>

          <article className="card premium">
            <span className="tag purple">CONFORT PLUS+</span>
            <h3>Confort Plus+</h3>
            <p className="cardPrice">6 990 € TTC</p>
            <FinanceHint price={6990} />
            <p className="cardText">Pour ceux qui veulent plus d’autonomie et une expérience plus complète.</p>
            <div className="infoBox"><strong>⚡ Plus+</strong><span>Charge rapide et jusqu’à 80 km d’autonomie</span></div>
            <ul>
              <li>Pack Confort inclus</li>
              <li>Charge rapide</li>
              <li>Jusqu’à 80 km d’autonomie</li>
              <li>Accompagnement renforcé</li>
            </ul>
            <a className="chooseBtn darkBtn" href="/reservation-devis?modele=confortPlus">Réserver la Plus+</a>
          </article>
        </div>
        <p style={{ textAlign: "center", color: "#666", fontSize: 14, margin: "14px 0 6px" }}>Nouveaux tarifs à partir du 24 décembre 2026. Confort et Confort Plus+ : livraison et préparation 350 € partout en France métropolitaine, carte grise 150 €.</p>
        <CreditNotice style={{ textAlign: "center", color: "#555" }} />
      </section>

      <section className="whySection">
        <div className="whyHead">
          <span className="miniBadge">Pourquoi NeoDrive</span>
          <h2>Plus solide. Mieux équipée. Moins chère.</h2>
        </div>
        <div className="whyGrid">
          <article><b>01</b><h3>Carrosserie acier</h3><p>Une structure et des panneaux en acier, là où beaucoup de voitures sans permis sont en plastique.</p></article>
          <article><b>02</b><h3>2 500 € de moins</h3><p>NeoDrive Confort à 5 990 € TTC, contre 8 490 € pour une Citroën Ami de base.*</p></article>
          <article><b>03</b><h3>Vraiment équipée</h3><p>Chauffage, caméra de recul, Bluetooth / USB et alarme antivol sur la version Confort.</p></article>
          <article><b>04</b><h3>0 € d’acompte</h3><p>Livraison jusqu’à votre domicile. Vous payez tout le jour de la livraison.</p></article>
          <article><b>05</b><h3>Un vrai service, réactif</h3><p>Partout en France, un ingénieur échange directement avec vous. Pièces détachées disponibles sous 48 h et assistance technique dédiée.</p></article>
          <article><b>06</b><h3>Véhicule fiable et simple</h3><p>Un véhicule fiable et simple, conçu de façon modulaire pour un entretien facile au quotidien.</p></article>
        </div>
        <p className="whyNote">* Tarif constructeur Citroën Ami relevé sur citroen.fr le 31 décembre 2026, version d’entrée de gamme. Citroën et Ami sont des marques de leurs propriétaires respectifs.</p>
      </section>


      <section className="companySection">
        <div className="companyHead">
          <span className="miniBadge">Qui sommes-nous</span>
          <h2>Une entreprise française, joignable et engagée.</h2>
          <p>NeoDrive est une marque toulousaine de voitures électriques sans permis. Nous vendons en direct, sans intermédiaire, et nous restons à vos côtés après la livraison.</p>
        </div>
        <div className="companyGrid">
          <article><h3>Une société établie</h3><p>Siège à Muret (Haute-Garonne), SIREN 908 645 393. Six ans d’expérience dans la voiture sans permis.</p></article>
          <article><h3>Un interlocuteur direct</h3><p>Vous parlez à une vraie personne, par téléphone ou WhatsApp, avant et après votre achat.</p></article>
          <article><h3>Garantie 2 ans</h3><p>En cas de panne, nous intervenons chez vous. Pièces détachées disponibles.</p></article>
          <article><h3>Nous faisons votre carte grise</h3><p>Voitures homologuées en Europe et immatriculées en France : nous préparons votre dossier.</p></article>
        </div>
        <div className="companyActions">
          <a href="tel:+33689781710" className="companyCall">📞 06 89 78 17 10</a>
          <a href="/sav" className="companyLink">Voir notre service après-vente →</a>
        </div>
      </section>

      <section className="emotionSection">
        <div className="emotionText">
          <span className="miniBadge">Voir avant d’acheter</span>
          <h2>Une vraie voiture. De vraies livraisons. De vrais clients.</h2>
          <p>Nous préférons vous montrer le véhicule tel qu’il est réellement : présentation, intérieur, essai routier et livraisons partout en France.</p>
          <a href="/videos" className="textLink">Découvrir toutes les vidéos →</a>
        </div>
        <div className="videoFrame">
          <video controls preload="metadata" playsInline>
            <source src="/presentation1.mp4" type="video/mp4" />
          </video>
        </div>
      </section>





      <GoogleReviews />

      <section className="catalogueBlock">
        <div>
          <span>📄 CATALOGUE 2026</span>
          <h2>Toute la gamme NeoDrive dans un seul document.</h2>
          <p>Les 3 versions, les équipements, les caractéristiques et les photos réelles. À garder, imprimer ou partager.</p>
        </div>
        <div className="catalogueActions">
          <a href="/catalogue" className="catalogueBtn">📖 Feuilleter le catalogue</a>
          <a href="/catalogue-neodrive-2026.pdf" target="_blank" rel="noreferrer" download className="catalogueLink">Télécharger le PDF</a>
        </div>
      </section>

      <section className="finalCta">
        <span>NeoDrive</span>
        <h2>Votre prochaine voiture peut être simple, accessible et rassurante.</h2>
        <p>Posez-nous vos questions, demandez les disponibilités ou une vidéo personnalisée du véhicule.</p>
        <div className="ctaActions">
          <a href="/reservation-devis" className="reserveBtn">Réserver ma NeoDrive</a>
          <a href="https://wa.me/33676192234" target="_blank" rel="noreferrer" className="primaryBtn">💬 WhatsApp</a>
        </div>
      </section>

      <div style={{padding:"34px 0 42px"}}><SocialLinks/></div>

      <footer className="footer">
        <strong>NeoDrive</strong>
        <span>Muret (31), Haute-Garonne</span>
        <span>SIREN 908 645 393</span>
        <a href="/catalogue" style={{ color: "#f97316", fontWeight: 800, textDecoration: "none" }}>📖 Catalogue 2026</a>
      </footer>

      <style jsx global>{`
        html, body { margin:0; padding:0; width:100%; max-width:100%; overflow-x:hidden; background:#fff; }
        * { box-sizing:border-box; }
      `}</style>

      <style jsx>{`
        .page{width:100%;overflow:hidden;background:#fff;color:#101010;font-family:Arial,sans-serif}
        .stepsSection{width:min(1180px,calc(100% - 48px));margin:0 auto 90px}
        .stepsGrid{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
        .stepsGrid article{background:#faf7f2;border:1px solid #f0e8dc;border-radius:22px;padding:24px 20px}
        .stepsGrid b{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:#f97316;color:#fff;font-size:18px;font-weight:950}
        .stepsGrid h3{font-size:20px;line-height:1.15;margin:14px 0 8px;font-weight:950;letter-spacing:-.3px}
        .stepsGrid p{margin:0;color:#5c5c5c;font-size:15.5px;line-height:1.55}
        .companySection{width:min(1180px,calc(100% - 48px));margin:0 auto 100px;background:#faf7f2;border:1px solid #f0e8dc;border-radius:34px;padding:52px 48px}
        .companyHead{max-width:780px;margin-bottom:30px}
        .companyHead h2{font-size:clamp(32px,4.6vw,50px);line-height:1.06;letter-spacing:-1.6px;margin:14px 0 12px;font-weight:950}
        .companyHead p{margin:0;font-size:18px;line-height:1.6;color:#555}
        .companyGrid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}
        .companyGrid article{background:#fff;border:1px solid #eee;border-radius:20px;padding:22px 20px}
        .companyGrid h3{font-size:18px;line-height:1.2;margin:0 0 8px;font-weight:950}
        .companyGrid p{margin:0;color:#5c5c5c;font-size:15px;line-height:1.55}
        .companyActions{display:flex;flex-wrap:wrap;gap:14px 22px;align-items:center;margin-top:28px}
        .companyCall{background:#111;color:#fff;text-decoration:none;font-weight:900;font-size:18px;padding:15px 24px;border-radius:999px}
        .companyLink{color:#c2410c;font-weight:800;text-decoration:none;font-size:16px}
        @media(max-width:900px){.stepsSection{width:calc(100% - 28px);margin-bottom:56px}.stepsGrid{grid-template-columns:1fr 1fr;gap:12px}.stepsGrid article{padding:18px 16px;border-radius:18px}.stepsGrid h3{font-size:17px}.stepsGrid p{font-size:14.5px}.companySection{width:calc(100% - 28px);margin-bottom:62px;padding:30px 22px;border-radius:26px}.companyGrid{grid-template-columns:1fr 1fr;gap:12px}.companyHead p{font-size:16px}.companyCall{width:100%;text-align:center}}
        @media(max-width:520px){.companyGrid{grid-template-columns:1fr}.companyHead h2{font-size:30px;letter-spacing:-1.2px}}

        .hero{position:relative;min-height:700px;background:url('/hero-reel.jpg') center 65%/cover no-repeat;display:flex;align-items:center;padding:80px 8%;color:#fff}
        .heroOverlay{position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.78) 0%,rgba(0,0,0,.46) 45%,rgba(0,0,0,.12) 100%)}
        .heroContent{position:relative;z-index:1;max-width:760px}
        .badge,.miniBadge{display:inline-block;border-radius:999px;font-weight:900}.badge{background:rgba(255,255,255,.95);color:#111;padding:10px 16px;font-size:14px}.miniBadge{background:#fff3e8;color:#f97316;padding:9px 14px;font-size:12px;letter-spacing:.5px}
        h1{font-size:clamp(50px,7vw,88px);line-height:.94;letter-spacing:-4px;margin:20px 0 0;font-weight:950}
        .price{font-size:clamp(44px,6vw,70px);font-weight:950;color:#ff8a00;margin:22px 0 8px}.subtitle{font-size:22px;line-height:1.5;max-width:580px;color:#f2f2f2;margin:0}
        .heroProof{display:flex;flex-wrap:wrap;gap:10px;margin-top:25px}.heroProof span{padding:10px 13px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.10);backdrop-filter:blur(8px);border-radius:999px;font-size:14px;font-weight:800}
        .heroActions,.ctaActions{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}.heroActions a,.ctaActions a{text-decoration:none;padding:15px 20px;border-radius:15px;font-weight:950}.primaryBtn{background:#25d366;color:white}.secondaryBtn{background:white;color:#111}.secondaryDark{background:#1d1d1d;color:white}
        .trustBar{width:min(1040px,calc(100% - 48px));margin:-34px auto 80px;position:relative;z-index:3;display:grid;grid-template-columns:repeat(3,1fr);background:white;border-radius:24px;box-shadow:0 20px 55px rgba(0,0,0,.12);overflow:hidden}.trustBar div{padding:25px 20px;text-align:center;border-right:1px solid #eee}.trustBar div:last-child{border-right:none}.trustBar strong{display:block;font-size:23px}.trustBar span{display:block;color:#6a6a6a;font-size:14px;margin-top:4px}
        .modelsSection,.clientMoments{padding:20px 7% 90px}.sectionHeader{max-width:760px;margin:0 auto 42px;text-align:center}.sectionHeader h2,.emotionText h2,.finalCta h2{font-size:clamp(36px,5vw,56px);line-height:1.04;letter-spacing:-2px;margin:14px 0 0;font-weight:950}.sectionHeader p,.emotionText p,.finalCta p{font-size:18px;line-height:1.65;color:#666}.versions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;max-width:1180px;margin:0 auto}.card{min-width:0;border-radius:30px;padding:32px;background:#fff;border:1px solid #e9e9e9;box-shadow:0 18px 50px rgba(0,0,0,.07);display:flex;flex-direction:column}.featured{background:linear-gradient(180deg,#111,#1d1d1d);color:#fff;transform:translateY(-14px);box-shadow:0 30px 70px rgba(0,0,0,.22)}.premium{background:linear-gradient(180deg,#fff,#fbf7ff)}
        .tag{width:max-content;padding:8px 12px;border-radius:999px;font-size:12px;font-weight:950}.green{background:#dcfce7;color:#16803c}.orange{background:#f97316;color:#fff}.purple{background:#ede9fe;color:#6d28d9}.card h3{font-size:29px;margin:18px 0 6px}.cardPrice{font-size:38px;font-weight:950;margin:0 0 12px}.cardText{font-size:17px;line-height:1.55;color:inherit;opacity:.88;margin:0 0 18px}.infoBox,.warranty{padding:15px 16px;border-radius:17px;background:#f4f4f5;display:flex;flex-direction:column;gap:5px;margin-bottom:16px}.darkInfo,.warranty{background:rgba(255,255,255,.1)}.infoBox span,.warranty span{font-size:14px;line-height:1.45;color:#555}.darkInfo span,.warranty span{color:#e7e7e7}.warranty strong{font-size:16px}.warranty small{color:#bbb;margin-top:2px}.card ul{list-style:none;padding:0;margin:4px 0 26px}.card li{position:relative;padding-left:26px;margin:10px 0;font-size:16px;line-height:1.4}.card li:before{content:'✓';position:absolute;left:0;color:#f97316;font-weight:950}.chooseBtn{margin-top:auto;text-decoration:none;text-align:center;padding:15px 16px;border-radius:15px;font-weight:950}.darkBtn{background:#111;color:white}.orangeBtn{background:linear-gradient(135deg,#ff7a00,#ff006e);color:white}
        .emotionSection{width:min(1180px,calc(100% - 48px));margin:0 auto 100px;display:grid;grid-template-columns:.9fr 1.1fr;gap:42px;align-items:center;background:#0c0c0c;color:#fff;border-radius:34px;padding:44px}.emotionText p{color:#d1d1d1}.textLink{display:inline-block;margin-top:8px;color:#fff;text-decoration:none;font-weight:950}.videoFrame{border-radius:24px;overflow:hidden;background:#000}.videoFrame video,.clientGrid video{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;background:#000}
        .compact{margin-bottom:28px}.clientGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px;max-width:1080px;margin:0 auto}.clientGrid article{overflow:hidden;border-radius:24px;background:#fff;border:1px solid #eee;box-shadow:0 14px 36px rgba(0,0,0,.07)}.clientGrid article div{padding:17px 20px;display:flex;justify-content:space-between;gap:10px}.clientGrid span{color:#777}

        .realGallery{padding:16px 0 80px;background:#fff}
        .realGalleryIntro{text-align:center;max-width:760px;margin:0 auto 32px;padding:0 20px}
        .realGalleryIntro h2{font-size:clamp(30px,4vw,46px);font-weight:950;letter-spacing:-1.7px;line-height:1.12;margin:17px 0 10px}
        .realGalleryIntro p{font-size:17px;line-height:1.6;color:#666;margin:0}
        .realGalleryTrack{display:flex;overflow-x:auto;gap:18px;padding:10px max(20px,calc((100vw - 1180px)/2)) 24px;scroll-snap-type:x mandatory;scroll-behavior:smooth;overscroll-behavior-inline:contain;scrollbar-width:thin}
        .realGalleryItem{flex:0 0 min(70vw,450px);scroll-snap-align:center;margin:0;border-radius:22px;overflow:hidden;background:#f6f6f6;border:1px solid #ececec;box-shadow:0 10px 25px rgba(0,0,0,.06)}
        .realGalleryItem img{width:100%;aspect-ratio:4/3;height:auto;object-fit:cover;display:block}
        .realGalleryItem figcaption{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:15px 18px;font-size:15px}
        .realGalleryItem figcaption span{font-size:12px;color:#888}
        .realGalleryHint{text-align:center;color:#888;font-size:13px;margin:0;padding:0 16px}
        @media(max-width:600px){.realGallery{padding:4px 0 50px}.realGalleryIntro h2{font-size:30px}.realGalleryIntro p{font-size:15px}.realGalleryTrack{gap:12px;padding:8px 14px 20px}.realGalleryItem{flex-basis:83vw;border-radius:17px}.realGalleryItem figcaption{padding:12px 14px;font-size:13px}}
        .finalCta{margin:10px 7% 70px;padding:58px;border-radius:34px;background:radial-gradient(circle at top left,#2d3b52,#090909 65%);color:white;text-align:center}.finalCta>span{font-weight:950;color:#ff8a00;letter-spacing:1px}.finalCta p{color:#d7d7d7;max-width:680px;margin:18px auto 0}.ctaActions{justify-content:center}.footer{padding:24px 7%;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;border-top:1px solid #eee;color:#666;font-size:14px}
        @media(max-width:900px){
          .hero{min-height:650px;padding:48px 22px;align-items:flex-end;background-position:48% 40%}.heroOverlay{background:linear-gradient(180deg,rgba(0,0,0,.16) 0%,rgba(0,0,0,.4) 45%,rgba(0,0,0,.88) 100%)}h1{font-size:48px;letter-spacing:-2.4px}.price{font-size:44px}.subtitle{font-size:18px}.heroProof{gap:7px}.heroProof span{font-size:12px;padding:8px 10px}.heroActions a{flex:1;text-align:center;min-width:145px}
          .trustBar{width:calc(100% - 28px);margin:-22px auto 54px;border-radius:20px}.trustBar div{padding:18px 8px}.trustBar strong{font-size:18px}.trustBar span{font-size:11px}
          .modelsSection,.clientMoments{padding:10px 16px 62px}.sectionHeader{margin-bottom:28px}.sectionHeader h2,.emotionText h2,.finalCta h2{font-size:34px;letter-spacing:-1.4px}.sectionHeader p,.emotionText p,.finalCta p{font-size:16px}.versions{grid-template-columns:1fr;gap:16px}.card{padding:24px;border-radius:24px;box-shadow:0 10px 28px rgba(0,0,0,.06)}.featured{transform:none;order:-1}.card h3{font-size:25px}.cardPrice{font-size:34px}.cardText{font-size:16px}.card ul{margin-bottom:20px}.card li{font-size:15px}.warranty span{font-size:13px}
          .emotionSection{width:calc(100% - 28px);margin-bottom:62px;grid-template-columns:1fr;padding:24px;border-radius:26px;gap:24px}.emotionText{text-align:left}.videoFrame{border-radius:18px}.clientGrid{grid-template-columns:1fr;gap:16px}.clientGrid article div{padding:14px 16px;font-size:14px}.finalCta{margin:0 14px 42px;padding:36px 22px;border-radius:26px}.ctaActions{flex-direction:column}.ctaActions a{width:100%}.footer{padding:22px 18px;flex-direction:column}
        }
        .catalogueBlock{width:min(1080px,calc(100% - 48px));margin:0 auto 60px;display:flex;align-items:center;justify-content:space-between;gap:28px;flex-wrap:wrap;padding:36px 40px;border-radius:30px;background:#fff7ed;border:1px solid #fed7aa}.catalogueBlock span{font-weight:950;color:#f97316;letter-spacing:1px;font-size:13px}.catalogueBlock h2{font-size:clamp(26px,3.4vw,38px);line-height:1.1;letter-spacing:-1px;margin:10px 0 8px;font-weight:950}.catalogueBlock p{margin:0;color:#666;font-size:16px;line-height:1.55;max-width:560px}.catalogueActions{display:flex;flex-direction:column;align-items:center;gap:10px}.catalogueLink{color:#c2410c;font-weight:800;text-decoration:none;font-size:14px}.catalogueBtn{text-decoration:none;padding:16px 24px;border-radius:15px;font-weight:950;background:#f97316;color:#fff;box-shadow:0 12px 30px rgba(249,115,22,.3);white-space:nowrap}
        @media(max-width:900px){.catalogueBlock{width:calc(100% - 28px);padding:26px 22px;border-radius:24px;margin-bottom:42px}.catalogueBtn{width:100%;text-align:center}}
        .reserveBtn{background:linear-gradient(135deg,#ff8a00,#f05a28);color:#fff;box-shadow:0 14px 34px rgba(240,90,40,.35)}
        .whySection{width:min(1180px,calc(100% - 48px));margin:0 auto 100px;background:#0c0c0c;color:#fff;border-radius:34px;padding:56px 48px}
        .whyHead{max-width:760px;margin-bottom:38px}.whyHead h2{font-size:clamp(36px,5vw,56px);line-height:1.04;letter-spacing:-2px;margin:14px 0 0;font-weight:950}
        .whyGrid{display:grid;grid-template-columns:repeat(3,1fr);gap:34px 28px}.whyGrid article{border-top:1px solid rgba(255,255,255,.16);padding-top:22px}.whyGrid b{display:block;font-size:15px;font-weight:950;color:#ff8a00;letter-spacing:1px}.whyGrid h3{font-size:24px;line-height:1.1;margin:12px 0 10px;font-weight:950;letter-spacing:-.5px}.whyGrid p{margin:0;color:#bdbdbd;font-size:16px;line-height:1.6}
        .whyNote{margin:34px 0 0;font-size:12px;color:#7d7d7d;line-height:1.5}
        .cmpVs{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:0 0 18px}
        .cmpVs div{background:#161616;border:1px solid rgba(255,255,255,.12);border-radius:18px;padding:16px;text-align:center}
        .cmpVs span{display:block;font-size:13px;color:#bdbdbd;font-weight:700}.cmpVs b{display:block;font-size:clamp(24px,5vw,34px);font-weight:950;margin-top:4px}
        .cmpVs .cmpVsUs{border:2px solid #ff8a00}.cmpVs .cmpVsGap{background:#14532d;border-color:#22c55e}.cmpVs .cmpVsGap b{color:#bbf7d0}
        @media(max-width:520px){.cmpVs{grid-template-columns:1fr 1fr}.cmpVs .cmpVsGap{grid-column:1/-1}}
        .cmpGrid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
        .cmpCard{background:#161616;border:1px solid rgba(255,255,255,.12);border-radius:22px;padding:24px 22px;display:flex;flex-direction:column}
        .cmpCard.best{background:linear-gradient(160deg,#2a1406,#161616 60%);border:2px solid #ff8a00;box-shadow:0 18px 50px rgba(255,138,0,.18)}
        .cmpTag{align-self:flex-start;font-size:12px;font-weight:900;letter-spacing:1px;text-transform:uppercase;color:#ff8a00;background:rgba(255,138,0,.12);padding:6px 10px;border-radius:999px}
        .cmpCard h3{font-size:22px;line-height:1.15;margin:14px 0 14px;font-weight:950;letter-spacing:-.4px}
        .cmpCard ul{list-style:none;margin:0;padding:0;display:grid;gap:10px}
        .cmpCard li{display:flex;justify-content:space-between;gap:12px;font-size:15px;line-height:1.4;color:#cfcfcf;border-bottom:1px dashed rgba(255,255,255,.12);padding-bottom:10px}
        .cmpCard li b{color:#fff;white-space:nowrap;font-weight:900}
        .cmpEnd{margin:16px 0 0;font-weight:800;font-size:15px;line-height:1.45;padding:12px 14px;border-radius:14px;margin-top:auto}
        .cmpCard ul+.cmpEnd{margin-top:16px}
        .cmpEnd.bad{background:rgba(239,68,68,.12);color:#fca5a5}.cmpEnd.good{background:rgba(34,197,94,.14);color:#bbf7d0}
        .cmpNote{color:#8a8a8a;font-size:13px;line-height:1.5;margin:16px 4px 0}
        .cmpCta{margin:26px auto 0;max-width:900px;text-align:center;padding:24px 18px;border-radius:22px;background:#111;border:2px solid #ff8a4c}
        .cmpCtaTitle{font-size:clamp(24px,5.5vw,36px);font-weight:900;line-height:1.2}.cmpCtaSub{font-size:15px;opacity:.85;margin-top:10px;line-height:1.5}
        .cmpBtn{display:inline-block;margin-top:16px;padding:14px 22px;border-radius:14px;text-decoration:none}
        @media(max-width:900px){.cmpGrid{grid-template-columns:1fr}.cmpCard h3{font-size:20px}}
        .price small{display:block;font-size:clamp(15px,3.6vw,19px);font-weight:800;letter-spacing:0;color:#fff;margin-top:6px;opacity:.95}
        .priceSub{margin:8px 0 0;color:#e8e8e8;font-weight:700;font-size:15px}
        .heroArgs{list-style:none;padding:0;margin:18px 0 0;display:grid;grid-template-columns:1fr 1fr;gap:8px;max-width:640px}
        .heroArgs li{background:rgba(0,0,0,.45);backdrop-filter:blur(6px);border:1px solid rgba(255,255,255,.18);color:#f2f2f2;border-radius:14px;padding:10px 12px;font-size:14px;line-height:1.35}
        .heroArgs b{color:#ffb070;font-weight:900}
        @media(max-width:520px){.subtitle{display:none}.heroArgs{grid-template-columns:1fr}.stepsGrid{grid-template-columns:1fr!important}}
        @media(max-width:900px){.whySection{width:calc(100% - 28px);margin-bottom:62px;padding:30px 24px;border-radius:26px}.whyGrid{grid-template-columns:1fr 1fr;gap:22px}.whyGrid h3{font-size:21px}.whyGrid p{font-size:15px}}
        @media(max-width:520px){.whyGrid{grid-template-columns:1fr}.whyHead h2{font-size:34px;letter-spacing:-1.4px}}
        @media(max-width:480px){.hero{min-height:610px;padding:34px 16px}.badge{font-size:12px;padding:8px 12px}h1{font-size:41px}.price{font-size:40px;margin-top:16px}.subtitle{font-size:17px}.heroProof span:nth-child(3){display:none}.heroActions{margin-top:20px}.trustBar{grid-template-columns:repeat(3,1fr)}.trustBar strong{font-size:16px}.modelsSection,.clientMoments{padding-left:12px;padding-right:12px}.sectionHeader h2,.emotionText h2,.finalCta h2{font-size:30px}.card{padding:21px}.featured .warranty span:nth-of-type(2){font-size:12.5px}.emotionSection{width:calc(100% - 20px)}.clientGrid article div{flex-direction:column;gap:4px}}
      `}</style>
    </main>
  );
}

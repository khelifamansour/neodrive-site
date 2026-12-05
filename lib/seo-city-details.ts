/**
 * Détails locaux rédigés à la main pour les grandes villes et les secteurs où NeoDrive livre le plus
 * (réservations et prospects : Haute-Garonne, Gironde, Bouches-du-Rhône, Bas-Rhin, Landes, Tarn, Hérault, Nord, Val-d'Oise…).
 * Uniquement des faits vérifiables : coordonnées de la ville (distance à vol d'oiseau depuis Muret, calculée),
 * axes autoroutiers interdits aux voitures sans permis (art. R421-2 du Code de la route), usages typiques.
 * Aucun chiffre de ventes, aucun avis, aucun délai inventé.
 */
export type CityDetail = { lat: number; lon: number; roads?: string; local: string };

/** Base NeoDrive : Muret (31600). */
export const MURET = { lat: 43.4614, lon: 1.327 };

export const CITY_DETAILS: Record<string, CityDetail> = {
  toulouse: { lat: 43.6045, lon: 1.4442, roads: "la rocade toulousaine (A61, A62 et A620) et les autoroutes qui y mènent", local: "À Toulouse, une voiture sans permis sert surtout aux trajets intra-muros et vers la première couronne (Colomiers, Blagnac, Tournefeuille, Balma) par les boulevards et les routes départementales. Le stationnement est plus simple qu'avec une citadine classique grâce à ses 2,50 m de long." },
  muret: { lat: 43.4614, lon: 1.327, local: "Muret est notre base : les véhicules y sont préparés avant chaque livraison. Pour les clients de Muret et des communes voisines (Portet-sur-Garonne, Seysses, Eaunes, Roques), la remise est organisée directement à domicile, au tarif de livraison le plus bas de notre barème." },
  montauban: { lat: 44.0176, lon: 1.355, roads: "l'autoroute A20", local: "Autour de Montauban, la voiture sans permis répond surtout aux trajets entre la ville et les communes du Tarn-et-Garonne mal desservies en transports en commun (Montech, Caussade, Castelsarrasin)." },
  albi: { lat: 43.9289, lon: 2.148, roads: "l'autoroute A68 vers Toulouse", local: "À Albi et dans le Tarn, beaucoup d'acheteurs cherchent une solution pour un lycéen ou un apprenti qui doit rejoindre Gaillac, Carmaux ou Graulhet sans dépendre des horaires de car." },
  castres: { lat: 43.6058, lon: 2.2399, local: "Autour de Castres, les trajets vers Mazamet, Labruguière ou Soual se font sur des routes départementales, adaptées à la vitesse de 45 km/h d'une voiture sans permis." },
  bordeaux: { lat: 44.8378, lon: -0.5792, roads: "la rocade bordelaise (A630) et les autoroutes A10, A62 et A63", local: "Dans la métropole bordelaise, une voiture sans permis s'utilise sur les boulevards et les quais pour relier Mérignac, Pessac, Talence ou Bègles ; la rocade, autoroutière, lui est interdite." },
  "mont-de-marsan": { lat: 43.8902, lon: -0.4999, local: "Dans les Landes, les distances entre bourgs sont longues : à Mont-de-Marsan comme à Aire-sur-l'Adour ou Saint-Pierre-du-Mont, l'autonomie de 50 à 70 km convient aux trajets quotidiens, avec une recharge chaque soir sur une prise 220 V." },
  dax: { lat: 43.7102, lon: -1.0537, local: "Autour de Dax, la voiture sans permis sert aux trajets vers Saint-Paul-lès-Dax, les zones commerciales et les rendez-vous médicaux, souvent pour des conducteurs qui n'ont plus de permis B." },
  marseille: { lat: 43.2965, lon: 5.3698, roads: "les autoroutes A7, A50 et A55 et la rocade L2 (A507)", local: "À Marseille, la petite taille d'une voiture sans permis aide dans les rues étroites et pour stationner ; les trajets vers Aubagne ou Marignane se font par les routes départementales." },
  montpellier: { lat: 43.6108, lon: 3.8767, roads: "les autoroutes A9 et A709", local: "À Montpellier et dans les communes voisines (Lattes, Castelnau-le-Lez, Mauguio), la voiture sans permis électrique sert aux trajets courts du quotidien, à l'abri de la pluie et du vent, contrairement à un deux-roues." },
  beziers: { lat: 43.3442, lon: 3.2158, roads: "l'autoroute A9", local: "Autour de Béziers, on l'utilise pour rejoindre Agde, Sérignan ou Pézenas par les routes départementales, notamment quand le bus ne passe pas aux bons horaires." },
  perpignan: { lat: 42.6887, lon: 2.8948, roads: "l'autoroute A9", local: "Dans l'agglomération de Perpignan, les trajets vers Canet-en-Roussillon, Saint-Estève ou Rivesaltes restent dans l'autonomie d'une voiture sans permis électrique." },
  strasbourg: { lat: 48.5734, lon: 7.7521, roads: "les autoroutes A4 et A35 hors des sections déclassées en voies urbaines", local: "En Alsace, un de nos clients l'a choisie pour un jeune en apprentissage. À Strasbourg comme à Schiltigheim ou Illkirch-Graffenstaden, la voiture sans permis évite d'attendre le tram ou le bus aux heures creuses." },
  lille: { lat: 50.6292, lon: 3.0573, roads: "les autoroutes A1, A22, A23 et A25", local: "Dans la métropole lilloise (Roubaix, Tourcoing, Villeneuve-d'Ascq), la voiture sans permis offre un habitacle fermé et chauffé, appréciable sous le climat du Nord par rapport à un scooter." },
  cergy: { lat: 49.0364, lon: 2.0761, roads: "l'autoroute A15", local: "À Cergy, Pontoise et Osny, les trajets se font par les boulevards urbains et les départementales du Val-d'Oise ; l'A15 reste interdite aux voitures sans permis." },
  paris: { lat: 48.8566, lon: 2.3522, local: "À Paris, une voiture sans permis de 2,50 m se gare plus facilement qu'une citadine ; certains grands axes rapides sont interdits aux quadricycles légers par signalisation : vérifiez votre itinéraire." },
  lyon: { lat: 45.764, lon: 4.8357, local: "À Lyon et Villeurbanne, la voiture sans permis sert aux trajets courts entre quartiers et vers la première couronne ; certains grands axes rapides sont interdits aux quadricycles légers par signalisation, à vérifier sur votre itinéraire." },
  nantes: { lat: 47.2184, lon: -1.5536, roads: "les autoroutes A11 et A83", local: "À Nantes, Saint-Herblain ou Rezé, l'habitacle fermé et la recharge sur prise domestique en font une alternative au scooter pour les trajets du quotidien." },
  nice: { lat: 43.7102, lon: 7.262, roads: "l'autoroute A8", local: "À Nice, la circulation dense et les places de stationnement rares favorisent les petits gabarits ; les trajets vers Cagnes-sur-Mer ou Saint-Laurent-du-Var se font par le bord de mer et les routes départementales." },
  toulon: { lat: 43.1242, lon: 5.928, roads: "les autoroutes A50 et A57", local: "Autour de Toulon (La Seyne-sur-Mer, La Garde, Hyères), la voiture sans permis convient aux trajets côtiers du quotidien par les routes départementales." },
  pau: { lat: 43.2951, lon: -0.3708, roads: "l'autoroute A64", local: "À Pau, Lescar ou Billère, les trajets urbains et périurbains restent dans l'autonomie de 50 à 70 km d'une voiture sans permis électrique." },
  reims: { lat: 49.2583, lon: 4.0317, roads: "l'autoroute A344 qui traverse la ville et les autoroutes A4 et A26", local: "À Reims, Tinqueux ou Cormontreuil, la voiture sans permis permet de circuler en ville et dans la périphérie proche sans emprunter la traversée autoroutière." },
  grenoble: { lat: 45.1885, lon: 5.7245, roads: "l'autoroute A480 et l'A41", local: "Dans l'agglomération grenobloise (Échirolles, Saint-Martin-d'Hères, Meylan), le relief peut réduire l'autonomie : comptez plutôt sur le bas de la fourchette de 50 à 70 km pour les trajets en côte." },
  "clermont-ferrand": { lat: 45.7772, lon: 3.087, roads: "les autoroutes A71, A75 et A89", local: "À Clermont-Ferrand, Aubière ou Chamalières, les pentes et le froid d'hiver réduisent l'autonomie : une recharge chaque nuit sur une prise 220 V suffit pour un usage urbain." },
  rennes: { lat: 48.1173, lon: -1.6778, local: "À Rennes, Cesson-Sévigné ou Bruz, la voiture sans permis sert aux trajets quotidiens en ville et vers les communes de la métropole ; la rocade, voie rapide, n'est pas adaptée à un véhicule limité à 45 km/h." },
};

/** Distance à vol d'oiseau (km, arrondie à 5 km) entre Muret et la ville. */
export function distanceFromMuret(d: { lat: number; lon: number }) {
  const R = 6371, rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(d.lat - MURET.lat), dLon = rad(d.lon - MURET.lon);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(MURET.lat)) * Math.cos(rad(d.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round((2 * R * Math.asin(Math.sqrt(a))) / 5) * 5;
}

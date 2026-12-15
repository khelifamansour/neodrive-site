/**
 * Géographie simplifiée de la France métropolitaine pour la carte logistique de l'espace équipe :
 * coordonnées approximatives du chef-lieu de chaque département (repli quand une ville n'est pas géocodée),
 * contour simplifié pour la carte SVG, hubs NeoDrive et distance estimée. Client et serveur.
 */
export type LatLng = { lat: number; lng: number };

/** Chef-lieu de chaque département (lat, lng), précision ~1 km : sert de repli « centre du département ». */
export const DEPT_CENTER: Record<string, [number, number]> = {
  "01": [46.205, 5.225], "02": [49.564, 3.62], "03": [46.566, 3.333], "04": [44.092, 6.236], "05": [44.559, 6.079], "06": [43.71, 7.262], "07": [44.735, 4.599], "08": [49.773, 4.721], "09": [42.965, 1.607], "10": [48.297, 4.074],
  "11": [43.213, 2.351], "12": [44.35, 2.575], "13": [43.296, 5.37], "14": [49.183, -0.371], "15": [44.926, 2.44], "16": [45.648, 0.156], "17": [46.16, -1.151], "18": [47.081, 2.399], "19": [45.267, 1.772], "21": [47.322, 5.041],
  "22": [48.514, -2.765], "23": [46.171, 1.871], "24": [45.184, 0.721], "25": [47.238, 6.024], "26": [44.933, 4.892], "27": [49.027, 1.151], "28": [48.446, 1.489], "29": [47.996, -4.102], "2A": [41.919, 8.738], "2B": [42.697, 9.451],
  "30": [43.837, 4.36], "31": [43.605, 1.444], "32": [43.646, 0.586], "33": [44.838, -0.579], "34": [43.611, 3.877], "35": [48.117, -1.678], "36": [46.81, 1.691], "37": [47.394, 0.685], "38": [45.188, 5.724], "39": [46.675, 5.555],
  "40": [43.89, -0.5], "41": [47.586, 1.336], "42": [45.44, 4.387], "43": [45.043, 3.885], "44": [47.218, -1.554], "45": [47.903, 1.909], "46": [44.448, 1.441], "47": [44.203, 0.616], "48": [44.518, 3.5], "49": [47.478, -0.563],
  "50": [49.116, -1.09], "51": [48.957, 4.363], "52": [48.111, 5.139], "53": [48.073, -0.77], "54": [48.692, 6.184], "55": [48.773, 5.16], "56": [47.658, -2.76], "57": [49.12, 6.176], "58": [46.99, 3.159], "59": [50.629, 3.057],
  "60": [49.43, 2.083], "61": [48.432, 0.091], "62": [50.291, 2.778], "63": [45.778, 3.087], "64": [43.295, -0.371], "65": [43.233, 0.078], "66": [42.699, 2.895], "67": [48.573, 7.752], "68": [48.079, 7.358], "69": [45.764, 4.836],
  "70": [47.623, 6.155], "71": [46.307, 4.828], "72": [48.006, 0.199], "73": [45.565, 5.918], "74": [45.899, 6.129], "75": [48.857, 2.352], "76": [49.443, 1.099], "77": [48.54, 2.66], "78": [48.804, 2.13], "79": [46.323, -0.459],
  "80": [49.894, 2.296], "81": [43.928, 2.148], "82": [44.018, 1.355], "83": [43.124, 5.928], "84": [43.949, 4.806], "85": [46.67, -1.426], "86": [46.58, 0.34], "87": [45.833, 1.262], "88": [48.173, 6.45], "89": [47.798, 3.567],
  "90": [47.64, 6.863], "91": [48.633, 2.44], "92": [48.892, 2.207], "93": [48.909, 2.439], "94": [48.79, 2.455], "95": [49.036, 2.076],
};

/** Département à partir du code postal (Corse : 200-201 → 2A, 202-206 → 2B). */
export function deptFromCp(cp: string | null | undefined, dep?: string | null): string {
  const d = String(dep || "").trim().toUpperCase();
  if (DEPT_CENTER[d]) return d;
  if (/^\d$/.test(d) && DEPT_CENTER[`0${d}`]) return `0${d}`;
  const c = String(cp || "").trim();
  if (!/^\d{5}$/.test(c)) return "";
  if (c.startsWith("20")) return Number(c.slice(0, 3)) <= 201 ? "2A" : "2B";
  return DEPT_CENTER[c.slice(0, 2)] ? c.slice(0, 2) : "";
}

export const deptCenter = (dep: string): LatLng | null => { const p = DEPT_CENTER[dep]; return p ? { lat: p[0], lng: p[1] } : null; };

/** Hubs NeoDrive. dispatch = point de départ des livraisons clients (sert au calcul du hub le plus proche). */
export type Hub = LatLng & { id: string; name: string; kind: "port" | "stock" | "depot"; dispatch: boolean; detail: string };
export const HUBS: Hub[] = [
  { id: "le_havre", name: "Le Havre (port)", kind: "port", dispatch: false, lat: 49.4833, lng: 0.1167, detail: "Arrivée des conteneurs, dédouanement (SEKO), traction vers Gennevilliers" },
  { id: "gennevilliers", name: "Gennevilliers", kind: "stock", dispatch: true, lat: 48.93, lng: 2.297, detail: "Centre logistique Nord : stock chez DLS et Ansquer (dépotage, préparation)" },
  { id: "fos", name: "Fos-sur-Mer", kind: "port", dispatch: true, lat: 43.4378, lng: 4.9447, detail: "Port Sud + stock chez CMS Logistique (1,50 €/voiture/jour)" },
  { id: "muret", name: "Toulouse / Muret", kind: "depot", dispatch: true, lat: 43.4836, lng: 1.2483, detail: "Petit centre logistique (Lamasquère, près de Muret)" },
];

export function haversineKm(a: LatLng, b: LatLng) {
  const R = 6371, r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
/** Coefficient route / vol d'oiseau retenu pour l'estimation. */
export const ROAD_FACTOR = 1.25;
/** Hub de départ le plus proche et distance routière estimée (vol d'oiseau × 1,25). */
export function nearestHub(p: LatLng) {
  let best: Hub | null = null; let km = Infinity;
  for (const h of HUBS) { if (!h.dispatch) continue; const d = haversineKm(h, p); if (d < km) { km = d; best = h; } }
  return best ? { hub: best, km: Math.round(km * ROAD_FACTOR) } : null;
}

/** Contour très simplifié de la France métropolitaine [lng, lat] (carte schématique, pas de précision cartographique). */
export const FRANCE_OUTLINE: [number, number][] = [
  [2.54, 51.09], [3.37, 50.49], [4.23, 49.96], [4.87, 50.15], [5.47, 49.5], [6.36, 49.46], [7.63, 49.05], [8.23, 48.97], [7.58, 48.12], [7.59, 47.58], [6.98, 47.45], [6.1, 46.56], [6.1, 46.2], [6.8, 46.4], [6.84, 45.98],
  [7.05, 45.9], [6.63, 45.1], [6.97, 44.85], [6.86, 44.53], [7.0, 44.24], [7.66, 44.0], [7.53, 43.78], [7.0, 43.55], [6.6, 43.16], [5.9, 43.1], [5.35, 43.21], [4.6, 43.35], [4.05, 43.56], [3.4, 43.28], [3.08, 43.05],
  [3.04, 42.47], [2.53, 42.33], [1.73, 42.5], [0.7, 42.85], [-0.3, 42.83], [-1.43, 43.27], [-1.78, 43.36], [-1.45, 43.9], [-1.25, 44.6], [-1.15, 45.5], [-1.25, 46.15], [-2.0, 46.7], [-2.2, 47.1], [-2.55, 47.3], [-3.1, 47.5],
  [-4.35, 47.8], [-4.75, 48.1], [-4.6, 48.6], [-3.5, 48.85], [-2.7, 48.5], [-2.0, 48.65], [-1.55, 48.65], [-1.6, 49.2], [-1.85, 49.65], [-1.27, 49.69], [-1.1, 49.4], [-0.2, 49.3], [0.15, 49.45], [0.2, 49.7], [1.4, 50.1],
  [1.6, 50.4], [1.6, 50.9], [2.54, 51.09],
];
export const CORSICA_OUTLINE: [number, number][] = [[9.4, 43.0], [9.55, 42.1], [9.2, 41.37], [8.6, 41.7], [8.8, 41.9], [8.55, 42.35], [9.3, 42.7], [9.4, 43.0]];

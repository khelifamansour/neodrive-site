/**
 * Zones privées (outils internes, espaces clients/partenaires, liens à jeton) : hors exploration et hors index.
 * La liste est dans seo-private.json, lue par app/robots.ts (Disallow) et next.config.js (en-tête X-Robots-Tag: noindex).
 * Les règles robots.txt sont des préfixes : « /pro/ » (et non « /pro ») pour ne pas bloquer /produit ni /professional.
 */
import prefixes from "./seo-private.json";

export const PRIVATE_PREFIXES: string[] = prefixes;

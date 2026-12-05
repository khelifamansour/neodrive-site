import type { Metadata } from "next";
import { pageMeta } from "../../lib/seo-meta";

export const metadata: Metadata = pageMeta("/sav", "SAV voiture sans permis NeoDrive : assistance technique et suivi en ligne", "Un souci sur votre NeoDrive ? Décrivez la situation avec photo ou vidéo : un technicien vous répond. Suivi de la demande en ligne, pièces détachées et guides disponibles.");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from "next";
import { pageMeta } from "../../lib/seo-meta";

export const metadata: Metadata = pageMeta("/carte-grise", "Carte grise voiture sans permis NeoDrive : dossier en ligne", "Immatriculez votre voiture sans permis NeoDrive : dossier relié au véhicule, certificat de conformité, pièces justificatives en ligne. Carte grise faite par nos soins pour 150 €.");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

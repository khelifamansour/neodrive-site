import type { Metadata } from "next";
import { noindexMeta } from "../../lib/seo-meta";

export const metadata: Metadata = noindexMeta("/reservation", "Devis de réservation NeoDrive", "Établissez le devis de réservation de votre voiture sans permis électrique NeoDrive : version, couleur, livraison et carte grise.");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

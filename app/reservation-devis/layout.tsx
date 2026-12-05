import type { Metadata } from "next";
import { pageMeta } from "../../lib/seo-meta";

export const metadata: Metadata = pageMeta("/reservation-devis", "Réserver une voiture sans permis NeoDrive sans acompte", "Choisissez votre NeoDrive (dès 3 990 €), entrez votre code postal : prix livré chez vous affiché immédiatement. Réservation sans acompte, paiement à la livraison.");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Prix livré chez vous — Voiture sans permis NeoDrive",
  description: "Entrez votre code postal ou votre ville : prix de chaque voiture sans permis NeoDrive livrée chez vous, dès 3 990 € + livraison.",
};
export default function Layout({ children }: { children: React.ReactNode }) { return <>{children}</>; }

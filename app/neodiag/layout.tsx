import type { Metadata } from "next";
import { noindexMeta } from "../../lib/seo-meta";

export const metadata: Metadata = noindexMeta("/neodiag", "NeoDiag : assistant de diagnostic NeoDrive", "Assistant technique NeoDrive : décrivez les symptômes de votre voiture sans permis, ajoutez vos relevés et partagez le ticket avec notre équipe.");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

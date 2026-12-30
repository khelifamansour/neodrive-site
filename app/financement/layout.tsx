import type { Metadata } from "next";
import GoogleReviews from "../_components/GoogleReviews";
import { pageMeta } from "../../lib/seo-meta";

export const metadata: Metadata = pageMeta(
  "/financement",
  "Voiture sans permis à crédit : NeoDrive Confort",
  "NeoDrive Confort, en stock, à crédit : simulation de mensualités, lien de demande en ligne reçu par SMS et e-mail. Un crédit vous engage et doit être remboursé.",
);

export default function Layout({children}:{children:React.ReactNode}){return <>{children}<GoogleReviews/></>}

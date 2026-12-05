import type { Metadata } from "next";
import GoogleReviews from "../_components/GoogleReviews";
import { pageMeta } from "../../lib/seo-meta";

export const metadata: Metadata = pageMeta(
  "/contact",
  "Contacter NeoDrive : vidéo du véhicule, prix livré et financement",
  "Une question avant d'acheter une voiture sans permis NeoDrive ? Demandez une vidéo réelle, calculez la livraison chez vous ou parlez financement par WhatsApp ou téléphone.",
);

export default function Layout({children}:{children:React.ReactNode}){return <>{children}<GoogleReviews/></>}

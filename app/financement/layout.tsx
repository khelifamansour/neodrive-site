import type { Metadata } from "next";
import GoogleReviews from "../_components/GoogleReviews";
import { pageMeta } from "../../lib/seo-meta";

export const metadata: Metadata = pageMeta(
  "/financement",
  "Financement voiture sans permis avec la Macif",
  "Financez votre voiture sans permis électrique NeoDrive avec le prêt auto Macif : exemples de mensualités, demande par téléphone au 09 69 39 49 49.",
);

export default function Layout({children}:{children:React.ReactNode}){return <>{children}<GoogleReviews/></>}

import { LandingPage, landingMetadata } from "../../../lib/seo-landing";
import { ARTICLE_NOEL } from "../../../lib/seo-articles-noel";

// Page saisonnière conservée pour les liens déjà partagés, mais hors index et hors sitemap (aucune mention de Noël dans le référencement).
export const metadata = { ...landingMetadata(ARTICLE_NOEL), robots: { index: false, follow: true } };
export default function Page() { return <LandingPage p={ARTICLE_NOEL} />; }

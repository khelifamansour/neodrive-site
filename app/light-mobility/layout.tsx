import type { Metadata } from "next";
import { pageMeta } from "../../lib/seo-meta";

export const metadata: Metadata = pageMeta("/light-mobility", "Scooter électrique Caméléon 1500 NeoDrive : design, usages et tarif", "Caméléon 1500 : le scooter électrique NeoDrive pour le travail, les études et les courses. Vues détaillées, finitions et disponibilités sur demande.");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

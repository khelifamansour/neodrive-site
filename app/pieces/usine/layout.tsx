import type { Metadata } from "next";

export const metadata: Metadata = { title: "Commande usine – pièces", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

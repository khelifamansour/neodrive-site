import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "NeoDrive Pro — Espace revendeur", description: "Commandes, devis, factures, documents, catalogue pro et SAV des revendeurs NeoDrive.",
  robots: { index: false, follow: false },
  manifest: "/espace-revendeur.webmanifest",
  icons: { icon: "/app-icon-192.png", apple: "/app-apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "NeoDrive Pro", statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: "#173d23", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) { return <>{children}</>; }

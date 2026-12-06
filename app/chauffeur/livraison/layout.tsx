import type { Metadata, Viewport } from "next";

/** NeoDrive Livraison : application installable (écran d'accueil, future appli Play Store en Trusted Web Activity). */
export const metadata: Metadata = {
  title: "NeoDrive Livraison",
  applicationName: "NeoDrive Livraison",
  manifest: "/livraison.webmanifest",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Livraison", statusBarStyle: "default" },
  icons: { apple: "/app-icon-192.png" },
};
export const viewport: Viewport = { themeColor: "#e8592a", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) { return <>{children}</>; }

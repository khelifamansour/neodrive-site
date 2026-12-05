import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Mon espace — NeoDrive", description: "Votre commande, vos documents, le guide d'utilisation et le SAV NeoDrive.",
  robots: { index: false, follow: false },
  manifest: "/mon-espace.webmanifest",
  icons: { icon: "/app-icon-192.png", apple: "/app-apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Mon espace NeoDrive", statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: "#e8592a", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) { return <>{children}</>; }

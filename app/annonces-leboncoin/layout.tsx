import type { Metadata } from "next";
export const metadata: Metadata = { title: "Suivi des annonces Leboncoin — NeoDrive", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) { return <>{children}</>; }

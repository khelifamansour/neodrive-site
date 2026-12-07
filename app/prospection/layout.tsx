import type { Metadata } from "next";
export const metadata: Metadata = { title: "Prospection revendeurs — NeoDrive", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) { return <>{children}</>; }

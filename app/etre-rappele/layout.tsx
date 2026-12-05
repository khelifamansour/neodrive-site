import type { Metadata } from "next";
export const metadata: Metadata = { title: "Être rappelé — NeoDrive", description: "Demandez à être rappelé par NeoDrive au moment qui vous arrange.", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) { return <>{children}</>; }

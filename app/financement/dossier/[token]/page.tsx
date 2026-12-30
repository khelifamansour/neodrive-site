import type { Metadata } from "next";
import Dossier from "./Dossier";

export const metadata: Metadata = { title: "Mon dossier de financement — NeoDrive", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <Dossier token={token} />;
}

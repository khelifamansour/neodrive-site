import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Secure from "./Secure";

export const metadata: Metadata = { title: "Votre livraison NeoDrive", robots: { index: false, follow: false } };

/** Livraison sécurisée par transporteur, étape 1 (avant l'expédition) : commande, adresse, documents, engagement signé au doigt. */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{32}$/.test(token)) notFound();
  return <Secure token={token} />;
}

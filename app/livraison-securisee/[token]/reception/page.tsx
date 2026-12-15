import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Reception from "./Reception";

export const metadata: Metadata = { title: "Réception de votre NeoDrive", robots: { index: false, follow: false } };

/** Livraison sécurisée, étape 2 (à la réception) : plaque VIN, bon du transporteur, capture du virement instantané. */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{32}$/.test(token)) notFound();
  return <Reception token={token} />;
}

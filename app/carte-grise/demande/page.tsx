import type { Metadata } from "next";
import ReservationCarteGrise from "../../reservation-carte-grise/page";

export const metadata: Metadata = {
  title: "Demande de carte grise | NeoDrive",
  description: "Clients NeoDrive : déposez votre COC, votre pièce d’identité et votre justificatif de domicile, et signez votre mandat carte grise en ligne.",
  alternates: { canonical: "https://www.easydrive-auto.fr/carte-grise/demande" },
  robots: { index: false, follow: true },
};

/** Demande de carte grise pour un client qui a déjà sa NeoDrive : même dossier que /reservation-carte-grise?client=1, sans parcours de réservation. */
export default function DemandeCarteGrise() {
  return <ReservationCarteGrise dossierOnly />;
}

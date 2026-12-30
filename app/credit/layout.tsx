import type { Metadata } from "next";
import ContractReminder from "../_components/ContractReminder";
export const metadata: Metadata = { title: "Dossiers de crédit — NeoDrive", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) { return <>{children}<ContractReminder /></>; }

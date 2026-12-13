/** Suivi des conversions Google Ads (réservations, appels, WhatsApp).
 * Inactif tant que NEXT_PUBLIC_GOOGLE_ADS_ID (AW-…) n'est pas défini dans Vercel.
 * Libellés de conversion : NEXT_PUBLIC_GOOGLE_ADS_LABEL_RESERVATION / _APPEL / _WHATSAPP. */
export const ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || "";

const LABELS: Record<AdsConversion, string> = {
  reservation: process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL_RESERVATION || "",
  appel: process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL_APPEL || "",
  whatsapp: process.env.NEXT_PUBLIC_GOOGLE_ADS_LABEL_WHATSAPP || "",
};

export type AdsConversion = "reservation" | "appel" | "whatsapp";

type Gtag = (...args: unknown[]) => void;

export function adsConversion(kind: AdsConversion, value?: number | null) {
  if (typeof window === "undefined" || !ADS_ID || !LABELS[kind]) return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (!gtag) return;
  gtag("event", "conversion", {
    send_to: `${ADS_ID}/${LABELS[kind]}`,
    ...(value ? { value, currency: "EUR" } : {}),
  });
}

"use client";
import { useEffect, useState } from "react";
import Script from "next/script";
import { ADS_ID, adsConversion } from "../../lib/ads";

const KEY = "nd_cookies_pub";

/** Balise Google Ads + bandeau de consentement (mode consentement : tout refusé par défaut).
 * Rien n'est chargé si NEXT_PUBLIC_GOOGLE_ADS_ID n'est pas défini. */
export default function GoogleAds() {
  const [choice, setChoice] = useState<string | null>("pending");

  useEffect(() => {
    if (!ADS_ID) return;
    let c: string | null = null;
    try { c = localStorage.getItem(KEY); } catch {}
    setChoice(c);
    const click = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a") as HTMLAnchorElement | null;
      const href = a?.getAttribute("href") || "";
      if (href.startsWith("tel:")) adsConversion("appel");
      else if (/wa\.me\//i.test(href)) adsConversion("whatsapp");
    };
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, []);

  if (!ADS_ID) return null;

  const decide = (v: "oui" | "non") => {
    try { localStorage.setItem(KEY, v); } catch {}
    setChoice(v);
    const gtag = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
    const s = v === "oui" ? "granted" : "denied";
    gtag?.("consent", "update", { ad_storage: s, ad_user_data: s, ad_personalization: s });
  };

  return <>
    <Script id="gads-init" strategy="afterInteractive">{`
      window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;
      var c=null;try{c=localStorage.getItem(${JSON.stringify(KEY)});}catch(e){}
      var s=c==="oui"?"granted":"denied";
      gtag("consent","default",{ad_storage:s,ad_user_data:s,ad_personalization:s,analytics_storage:"denied"});
      gtag("js",new Date());gtag("config",${JSON.stringify(ADS_ID)});
    `}</Script>
    <Script src={`https://www.googletagmanager.com/gtag/js?id=${ADS_ID}`} strategy="afterInteractive" />
    {choice === null && <div role="dialog" aria-label="Cookies" style={{ position: "fixed", left: 12, right: 12, bottom: 12, zIndex: 10000, maxWidth: 560, margin: "0 auto", background: "#111", color: "#fff", borderRadius: 16, padding: "14px 16px", fontSize: 14, lineHeight: 1.45, boxShadow: "0 12px 40px rgba(0,0,0,.3)" }}>
      Nous utilisons des cookies publicitaires pour mesurer l’efficacité de nos annonces. <a href="/politique-de-confidentialite" style={{ color: "#ffb37a" }}>En savoir plus</a>
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <button onClick={() => decide("non")} style={{ flex: 1, padding: "10px 12px", borderRadius: 12, border: "1px solid #555", background: "transparent", color: "#fff", fontWeight: 800 }}>Refuser</button>
        <button onClick={() => decide("oui")} style={{ flex: 1, padding: "10px 12px", borderRadius: 12, border: 0, background: "#f47a3b", color: "#fff", fontWeight: 800 }}>Accepter</button>
      </div>
    </div>}
  </>;
}

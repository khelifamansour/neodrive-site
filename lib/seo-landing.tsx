/** Gabarit serveur des pages SEO « piliers » et comparatifs (contenu factuel, sources citées, FAQ + fil d'Ariane en JSON-LD). */
import type { Metadata } from "next";
import Image from "next/image";
import { FinanceHint, CreditNotice } from "../app/_components/FinanceHint";
import { VEHICLES, AVAILABILITY, REGISTRATION_PRICE, REGISTRATION_DETAIL, DELIVERY_PRICE_MIN, DELIVERY_PRICE_MAX, DELIVERY_FLAT_PRICE, CONFORT_DELIVERED_TOTAL, type VehicleKey } from "./neodrive-pricing";

export const SITE = "https://www.easydrive-auto.fr";
const WA = "https://wa.me/33676192234";

export type Landing = {
  path: string; title: string; metaTitle: string; description: string; eyebrow: string; h1: string; intro: string;
  sections: Array<{ h2: string; paras?: string[]; bullets?: string[] }>;
  table?: { caption: string; head: string[]; rows: string[][]; note?: string };
  faq: Array<{ q: string; a: string }>;
  sources?: Array<{ label: string; url: string }>;
  related: Array<{ label: string; href: string }>;
  breadcrumb?: Array<{ name: string; path: string }>;
};

export function landingMetadata(p: Landing): Metadata {
  const url = `${SITE}${p.path}`;
  return { title: { absolute: p.metaTitle }, description: p.description, alternates: { canonical: url }, openGraph: { title: p.metaTitle, description: p.description, url, type: "article", siteName: "NeoDrive", locale: "fr_FR", images: [`${SITE}/hero.png`] }, twitter: { card: "summary_large_image", title: p.metaTitle, description: p.description, images: [`${SITE}/hero.png`] } };
}

const box: React.CSSProperties = { maxWidth: 1040, margin: "0 auto", padding: "0 20px" };
const fmt = (n: number) => new Intl.NumberFormat("fr-FR").format(n) + " € TTC";

/** Encadré « Les prix NeoDrive » commun à toutes les pages piliers et comparatifs (prix du barème central + financement). */
function PriceBox() {
  const order: VehicleKey[] = ["confort", "essentielle", "confortPlus"];
  return <section style={{ ...box, paddingBottom: 30 }}>
    <h2>Les prix NeoDrive en 2026</h2>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 14 }}>
      {order.map(k => <article key={k} style={{ border: k === "confort" ? "2px solid #ff5a1f" : "1px solid #e5e7eb", borderRadius: 18, padding: "18px 18px 14px", background: k === "confort" ? "#fff7ed" : "white" }}>
        <strong style={{ fontSize: 17 }}>{VEHICLES[k].label}</strong>
        <div style={{ fontSize: 30, fontWeight: 900, margin: "6px 0 2px" }}>{fmt(VEHICLES[k].price)}</div>
        <FinanceHint price={VEHICLES[k].price} style={{ fontSize: 14, margin: "0 0 8px", color: "#c2410c" }} />
        <small style={{ color: "#4b5563" }}>{AVAILABILITY[k].short}</small>
      </article>)}
    </div>
    <p style={{ color: "#374151", marginTop: 14 }}>Prix TTC du véhicule. À ajouter selon votre choix : la carte grise ({REGISTRATION_PRICE} € : {REGISTRATION_DETAIL.replace(/\.$/, "")}) et, pour la Confort et la Confort Plus, la livraison et la préparation ({DELIVERY_FLAT_PRICE} € partout en France métropolitaine, avec environ 2 heures de préparation par un technicien), soit {fmt(CONFORT_DELIVERED_TOTAL)} pour une Confort livrée avec sa carte grise. Pour l’Essentielle, la livraison à domicile coûte de {DELIVERY_PRICE_MIN} à {DELIVERY_PRICE_MAX} € selon le département. Retrait possible à Muret. Réservation sans acompte, paiement à la livraison. <a href="/reservation-devis">Calculer mon prix livré</a> · <a href="/financement">Simuler un financement</a> · <a href="/temoignage">Voir le témoignage d’une cliente</a></p>
    <CreditNotice price={VEHICLES.confort.price} label="NeoDrive Confort" style={{ margin: "8px 0 0", color: "#6b7280", opacity: 1 }} />
  </section>;
}

export function LandingPage({ p }: { p: Landing }) {
  const crumbs = [{ name: "Accueil", path: "/" }, ...(p.breadcrumb || []), { name: p.title, path: p.path }];
  const schema = { "@context": "https://schema.org", "@graph": [
    { "@type": "WebPage", name: p.metaTitle, description: p.description, url: `${SITE}${p.path}`, inLanguage: "fr-FR", publisher: { "@type": "Organization", name: "NeoDrive", url: SITE } },
    { "@type": "FAQPage", mainEntity: p.faq.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    { "@type": "BreadcrumbList", itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: `${SITE}${c.path}` })) },
  ] };
  return <main style={{ fontFamily: "Arial,sans-serif", color: "#111", lineHeight: 1.65 }}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    <nav aria-label="Fil d'Ariane" style={{ ...box, paddingTop: 18, fontSize: 13, color: "#6b7280" }}>{crumbs.map((c, i) => <span key={c.path}>{i ? " › " : ""}{i < crumbs.length - 1 ? <a href={c.path} style={{ color: "#6b7280" }}>{c.name}</a> : c.name}</span>)}</nav>
    <section style={{ ...box, paddingTop: 30, paddingBottom: 30, display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 32, alignItems: "center" }}>
      <div>
        <span style={{ fontSize: 13, fontWeight: 900, letterSpacing: 1.5, color: "#ff5a1f" }}>{p.eyebrow}</span>
        <h1 style={{ fontSize: "clamp(32px,5.5vw,56px)", lineHeight: 1.05, letterSpacing: -1.5, margin: "14px 0" }}>{p.h1}</h1>
        <p style={{ fontSize: 18, color: "#525861" }}>{p.intro}</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
          <a href="/reservation-devis" style={{ padding: "14px 20px", borderRadius: 13, background: "#ff5a1f", color: "white", textDecoration: "none", fontWeight: 800 }}>Réserver sans acompte</a>
          <a href="/produit" style={{ padding: "14px 20px", borderRadius: 13, background: "#111", color: "white", textDecoration: "none", fontWeight: 800 }}>Voir la gamme NeoDrive</a>
        </div>
      </div>
      <Image src="/hero.png" alt="Voiture sans permis électrique NeoDrive" width={680} height={540} style={{ width: "100%", height: "auto", borderRadius: 22 }} priority />
    </section>
    {p.table ? <section style={{ ...box, paddingBottom: 30 }}>
      <h2>{p.table.caption}</h2>
      <div style={{ overflowX: "auto" }}><table style={{ borderCollapse: "collapse", width: "100%", minWidth: 560, fontSize: 15 }}>
        <thead><tr>{p.table.head.map(h => <th key={h} style={{ textAlign: "left", padding: "10px 8px", background: "#111", color: "white" }}>{h}</th>)}</tr></thead>
        <tbody>{p.table.rows.map((r, i) => <tr key={i} style={{ background: /neodrive/i.test(r[0]) ? "#fff7ed" : i % 2 ? "#fafafa" : "white" }}>{r.map((c, j) => <td key={j} style={{ padding: "9px 8px", borderBottom: "1px solid #eee", fontWeight: j === 0 && /neodrive/i.test(r[0]) ? 800 : 400 }}>{c}</td>)}</tr>)}</tbody>
      </table></div>
      {p.table.note ? <p style={{ fontSize: 13, color: "#6b7280" }}>{p.table.note}</p> : null}
    </section> : null}
    {p.sections.map(s => <section key={s.h2} style={{ ...box, paddingBottom: 18 }}>
      <h2>{s.h2}</h2>
      {(s.paras || []).map((t, i) => <p key={i} style={{ color: "#374151" }}>{t}</p>)}
      {s.bullets ? <ul>{s.bullets.map(b => <li key={b} style={{ marginBottom: 6 }}>{b}</li>)}</ul> : null}
    </section>)}
    <PriceBox />
    <section style={{ background: "#f7f7f7", padding: "40px 0", marginTop: 20 }}><div style={box}>
      <h2>Questions fréquentes</h2>
      {p.faq.map(f => <article key={f.q} style={{ padding: "12px 0", borderBottom: "1px solid #e5e7eb" }}><h3 style={{ margin: "0 0 6px" }}>{f.q}</h3><p style={{ margin: 0, color: "#4b5563" }}>{f.a}</p></article>)}
    </div></section>
    <section style={{ ...box, padding: "34px 20px 60px" }}>
      <h2>Pour aller plus loin</h2>
      <ul style={{ lineHeight: 2 }}>{p.related.map(r => <li key={r.href}><a href={r.href}>{r.label}</a></li>)}{[["/reservation-devis", "Réserver ou demander un devis (sans acompte)"], ["/temoignage", "Témoignage vidéo d’une cliente livrée"], ["/videos", "Voir les vidéos de livraisons NeoDrive"], ["/produit", "La gamme NeoDrive et ses prix"]].filter(([h]) => h !== p.path && !p.related.some(r => r.href === h)).map(([h, l]) => <li key={h}><a href={h}>{l}</a></li>)}</ul>
      <a href={WA} style={{ display: "inline-block", padding: "14px 20px", borderRadius: 13, background: "#111", color: "white", textDecoration: "none", fontWeight: 800 }}>Poser une question sur WhatsApp</a>
      {p.sources?.length ? <div style={{ marginTop: 28, fontSize: 13, color: "#6b7280" }}><strong>Sources</strong><ul>{p.sources.map(s => <li key={s.url}><a href={s.url} rel="nofollow noopener" target="_blank" style={{ color: "#6b7280" }}>{s.label}</a></li>)}</ul></div> : null}
    </section>
  </main>;
}

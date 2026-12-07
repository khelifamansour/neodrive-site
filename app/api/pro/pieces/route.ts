import { NextResponse } from "next/server";
import { db } from "../../../../lib/parts-server";
import { shippingHtFor } from "../../../../lib/parts";
import { brevoReady, sendEmail, OWNER_EMAIL, SITE } from "../../../../lib/brevo";
import { dealerDevisPdf, devisNumber } from "../../../../lib/dealer-devis";
import { DEALER_STOCK_DISCOUNT, DEALER_STOCK_MIN_TTC, dealerUnitDiscount, type DealerMode, DEALER_UNIT_DISCOUNT, PACKS, expandPack, PARTS_LEAD_TIME, round2 } from "../../../../lib/parts-factory";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Portail revendeurs (pièces). Accès par code simple. Ne renvoie JAMAIS les prix d'achat. */
const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const norm = (c: unknown) => String(c ?? "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/s$/, "");
const esc = (t: unknown) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const eur = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
type P = { sku: string; name: string; category: string | null; image_url: string | null; sale_price: number; ship_class: string | null; weight_kg: number | null };

async function checkCode(code: unknown) {
  const c = norm(code); if (!c) return null;
  const { data } = await db().from("dealer_codes").select("code,label").eq("active", true);
  return (data || []).find(r => norm(r.code) === c) || null;
}
async function catalogue() {
  const { data } = await db().from("parts").select("sku,name,category,image_url,sale_price,sort_order,ship_class,weight_kg").eq("active", true).not("sale_price", "is", null).order("category").order("sort_order", { nullsFirst: false });
  const parts: P[] = (data || []).map(p => ({ sku: p.sku, name: p.name, category: p.category, image_url: p.image_url, sale_price: Number(p.sale_price), ship_class: p.ship_class, weight_kg: p.weight_kg == null ? null : Number(p.weight_kg) }));
  const map = new Map(parts.map(p => [p.sku, p]));
  const packs = PACKS.map(pk => {
    const items = expandPack(pk, parts.map(p => p.sku)).filter(i => map.has(i.sku)).map(i => { const p = map.get(i.sku)!; return { sku: i.sku, qty: i.qty, name: p.name, image_url: p.image_url, public_ttc: p.sale_price }; });
    const publicTtc = round2(items.reduce((a, i) => a + i.public_ttc * i.qty, 0));
    const dealerTtc = pk.priceTtc;
    return { key: pk.key, name: pk.name, forCars: pk.forCars, tagline: pk.tagline, color: pk.color, when: pk.when, note: pk.note || null, discount: publicTtc ? 1 - dealerTtc / publicTtc : 0, items, publicTtc, dealerTtc, dealerHt: round2(dealerTtc / 1.2) };
  });
  return { parts, map, packs };
}

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const code = await checkCode(b.code).catch(() => null);
  if (!code) return bad("Code incorrect", 401);
  const { parts, map, packs } = await catalogue();

  if (b.action === "catalogue") return NextResponse.json({ ok: true, parts, packs, unit_discount: DEALER_UNIT_DISCOUNT, stock_discount: DEALER_STOCK_DISCOUNT, stock_min: DEALER_STOCK_MIN_TTC, lead_time: PARTS_LEAD_TIME });

  if (b.action === "order") {
    const s = (k: string, n = 200) => String(b[k] ?? "").trim().slice(0, n);
    const contact = s("name"), garage = s("garage"), phone = s("phone", 40), email = s("email"), city = s("city"), siret = s("siret", 40).replace(/\s/g, ""), note = s("note", 2000), adresse = s("adresse", 300), cp = s("cp", 10);
    if (!contact || !garage || phone.replace(/\D/g, "").length < 9) return bad("Indiquez votre nom, le nom de l’entreprise et un téléphone.");
    if (!/^\d{14}$/.test(siret)) return bad("Le numéro SIRET doit contenir 14 chiffres.");
    if (!adresse || !/^\d{5}$/.test(cp) || !city) return bad("Indiquez l’adresse complète de l’entreprise (adresse, code postal, ville).");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("Indiquez un e-mail valide pour recevoir votre devis.");
    const mode: DealerMode = b.mode === "rapide" ? "rapide" : "stock"; const disc = dealerUnitDiscount(mode);
    const qty = (b.qty || {}) as Record<string, number>; const pq = mode === "stock" ? (b.packs || {}) as Record<string, number> : {};
    const lines = Object.entries(qty).map(([sku, n]) => ({ p: map.get(sku), n: Math.min(999, Math.round(Number(n))) })).filter(x => x.p && x.n > 0)
      .map(({ p, n }) => ({ sku: p!.sku, name: p!.name, qty: n, unit_ttc: round2(p!.sale_price * (1 - disc)) }));
    const packLines = packs.map(pk => ({ key: pk.key, name: pk.name, content: pk.items.map(i => ({ name: i.name, qty: i.qty })), qty: Math.min(99, Math.round(Number(pq[pk.key]) || 0)), unit_ttc: pk.dealerTtc })).filter(x => x.qty > 0);
    if (!lines.length && !packLines.length) return bad("Votre commande est vide.");
    const shipHt = mode === "rapide" && lines.length ? shippingHtFor(lines.map(l => { const p = map.get(l.sku)!; return { name: p.name, qty: l.qty, ship_class: p.ship_class, weight_kg: p.weight_kg }; })) : 0;
    const shipTtc = shipHt == null ? 0 : round2(shipHt * 1.2);
    if (shipTtc) lines.push({ sku: "ENVOI", name: "Frais d'envoi (stock France)", qty: 1, unit_ttc: shipTtc });
    const totalTtc = round2(lines.reduce((a, l) => a + l.unit_ttc * l.qty, 0) + packLines.reduce((a, l) => a + l.unit_ttc * l.qty, 0));
    if (mode === "stock" && totalTtc < DEALER_STOCK_MIN_TTC) return bad(`Commande stock : minimum ${DEALER_STOCK_MIN_TTC} € TTC de pièces (actuellement ${eur(totalTtc)}).`);
    const totalHt = round2(totalTtc / 1.2);
    const { data, error } = await db().from("dealer_parts_requests").insert({ code: code.code, contact_name: contact, garage, phone, email, city, siret, adresse, code_postal: cp, lines, packs: packLines.map(({ content: _c, ...l }) => l), total_ttc: totalTtc, total_ht: totalHt, note: note || null, mode }).select("id").single();
    if (error || !data) return bad("Enregistrement impossible, appelez le 06 89 78 17 10.", 500);
    const rows = [...packLines.map(l => `<tr><td><b>${esc(l.name)}</b></td><td>${l.qty}</td><td>${eur(l.unit_ttc)}</td><td>${eur(l.unit_ttc * l.qty)}</td></tr>`), ...lines.map(l => `<tr><td>${esc(l.name)} <small>(${esc(l.sku)})</small></td><td>${l.qty}</td><td>${eur(l.unit_ttc)}</td><td>${eur(l.unit_ttc * l.qty)}</td></tr>`)].join("");
    const table = `<table cellpadding="6" style="border-collapse:collapse;border:1px solid #ddd"><tr style="background:#f3f4f6"><th align="left">Article</th><th>Qté</th><th>Prix revendeur TTC</th><th>Total TTC</th></tr>${rows}</table><p><b>Total : ${eur(totalTtc)} TTC (${eur(totalHt)} HT)</b></p>`;
    const now = new Date().toISOString(); const num = devisNumber(data.id, now);
    let pdf: Buffer | null = null;
    try { pdf = await dealerDevisPdf({ mode, id: data.id, date: now, company: garage, siret, contact, phone, email, address: `${adresse}, ${cp} ${city}`, packs: packLines, lines, totalTtc }); } catch (e) { console.error("[pro-pieces] pdf", e); }
    const att = pdf ? [{ name: `Devis-${num}.pdf`, content: pdf.toString("base64") }] : undefined;
    if (brevoReady()) {
      await sendEmail(OWNER_EMAIL, "Mansour", `Commande pièces revendeur ${num} : ${garage}`, `<div style="font-family:Arial,sans-serif"><p>Nouvelle commande de pièces revendeur n°${data.id}.</p><p><b>${esc(garage)}</b>${city ? `, ${esc(city)}` : ""}<br>${esc(contact)} · ${esc(phone)}${email ? ` · ${esc(email)}` : ""}${siret ? `<br>SIRET ${esc(siret)}` : ""}<br>${esc(adresse)}, ${esc(cp)} ${esc(city)}<br>Code utilisé : ${esc(code.code)}<br><b>Mode : ${mode === "stock" ? "STOCK longue durée (livré avec les voitures)" : "ENVOI RAPIDE (stock France)"}</b></p>${note ? `<p>Note : ${esc(note)}</p>` : ""}${table}<p><a href="${SITE}/pieces/usine">Voir dans le portail pièces</a></p></div>`, att, { priority: true, label: "commande-pieces-pro", replyTo: email }).catch(e => console.error("[pro-pieces] mail owner", e));
      await sendEmail(email, contact, `NeoDrive : votre pro forma ${num}`, `<div style="font-family:Arial,sans-serif"><p>Bonjour ${esc(contact)},</p><p>Merci pour votre demande. Vous trouverez en pièce jointe votre <b>devis / pro forma ${num}</b> au nom de <b>${esc(garage)}</b>. Nous vous appelons pour le confirmer ; pour valider, renvoyez-le signé avec le cachet de l’entreprise.</p><p>Délai : rapide pour les pièces en stock en France, ${PARTS_LEAD_TIME} pour un réassort direct usine. Nous vous le confirmons par téléphone.</p>${table}<p>Une question : 06 89 78 17 10.</p><p>L'équipe NeoDrive</p></div>`, att, { priority: true, label: "commande-pieces-pro", replyTo: OWNER_EMAIL }).catch(e => console.error("[pro-pieces] mail dealer", e));
    }
    return NextResponse.json({ ok: true, id: data.id, number: num, total_ttc: totalTtc, total_ht: totalHt, pdf: pdf ? pdf.toString("base64") : null });
  }
  return bad("Action inconnue");
}

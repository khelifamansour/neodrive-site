import { NextResponse } from "next/server";
import { db } from "../../../../lib/parts-server";
import { brevoReady, sendEmail, OWNER_EMAIL, SITE } from "../../../../lib/brevo";
import { DEALER_UNIT_DISCOUNT, PACKS, expandPack, PARTS_LEAD_TIME, round2 } from "../../../../lib/parts-factory";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Portail revendeurs (pièces). Accès par code simple. Ne renvoie JAMAIS les prix d'achat. */
const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const norm = (c: unknown) => String(c ?? "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/s$/, "");
const esc = (t: unknown) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const eur = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
type P = { sku: string; name: string; category: string | null; image_url: string | null; sale_price: number };

async function checkCode(code: unknown) {
  const c = norm(code); if (!c) return null;
  const { data } = await db().from("dealer_codes").select("code,label").eq("active", true);
  return (data || []).find(r => norm(r.code) === c) || null;
}
async function catalogue() {
  const { data } = await db().from("parts").select("sku,name,category,image_url,sale_price,sort_order").eq("active", true).not("sale_price", "is", null).order("category").order("sort_order", { nullsFirst: false });
  const parts: P[] = (data || []).map(p => ({ sku: p.sku, name: p.name, category: p.category, image_url: p.image_url, sale_price: Number(p.sale_price) }));
  const map = new Map(parts.map(p => [p.sku, p]));
  const packs = PACKS.map(pk => {
    const items = expandPack(pk, parts.map(p => p.sku)).filter(i => map.has(i.sku)).map(i => { const p = map.get(i.sku)!; return { sku: i.sku, qty: i.qty, name: p.name, image_url: p.image_url, public_ttc: p.sale_price }; });
    const publicTtc = round2(items.reduce((a, i) => a + i.public_ttc * i.qty, 0));
    const dealerTtc = round2(publicTtc * (1 - pk.discount));
    return { key: pk.key, name: pk.name, when: pk.when, note: pk.note || null, discount: pk.discount, items, publicTtc, dealerTtc, dealerHt: round2(dealerTtc / 1.2) };
  });
  return { parts, map, packs };
}

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const code = await checkCode(b.code).catch(() => null);
  if (!code) return bad("Code incorrect", 401);
  const { parts, map, packs } = await catalogue();

  if (b.action === "catalogue") return NextResponse.json({ ok: true, parts, packs, unit_discount: DEALER_UNIT_DISCOUNT, lead_time: PARTS_LEAD_TIME });

  if (b.action === "order") {
    const s = (k: string, n = 200) => String(b[k] ?? "").trim().slice(0, n);
    const contact = s("name"), garage = s("garage"), phone = s("phone", 40), email = s("email"), city = s("city"), siret = s("siret", 40), note = s("note", 2000);
    if (!contact || !garage || phone.replace(/\D/g, "").length < 9) return bad("Indiquez votre nom, le nom du garage et un téléphone.");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("E-mail invalide");
    const qty = (b.qty || {}) as Record<string, number>; const pq = (b.packs || {}) as Record<string, number>;
    const lines = Object.entries(qty).map(([sku, n]) => ({ p: map.get(sku), n: Math.min(999, Math.round(Number(n))) })).filter(x => x.p && x.n > 0)
      .map(({ p, n }) => ({ sku: p!.sku, name: p!.name, qty: n, unit_ttc: round2(p!.sale_price * (1 - DEALER_UNIT_DISCOUNT)) }));
    const packLines = packs.map(pk => ({ key: pk.key, name: pk.name, qty: Math.min(99, Math.round(Number(pq[pk.key]) || 0)), unit_ttc: pk.dealerTtc })).filter(x => x.qty > 0);
    if (!lines.length && !packLines.length) return bad("Votre commande est vide.");
    const totalTtc = round2(lines.reduce((a, l) => a + l.unit_ttc * l.qty, 0) + packLines.reduce((a, l) => a + l.unit_ttc * l.qty, 0));
    const totalHt = round2(totalTtc / 1.2);
    const { data, error } = await db().from("dealer_parts_requests").insert({ code: code.code, contact_name: contact, garage, phone, email: email || null, city: city || null, siret: siret || null, lines, packs: packLines, total_ttc: totalTtc, total_ht: totalHt, note: note || null }).select("id").single();
    if (error || !data) return bad("Enregistrement impossible, appelez le 06 89 78 17 10.", 500);
    const rows = [...packLines.map(l => `<tr><td><b>${esc(l.name)}</b></td><td>${l.qty}</td><td>${eur(l.unit_ttc)}</td><td>${eur(l.unit_ttc * l.qty)}</td></tr>`), ...lines.map(l => `<tr><td>${esc(l.name)} <small>(${esc(l.sku)})</small></td><td>${l.qty}</td><td>${eur(l.unit_ttc)}</td><td>${eur(l.unit_ttc * l.qty)}</td></tr>`)].join("");
    const table = `<table cellpadding="6" style="border-collapse:collapse;border:1px solid #ddd"><tr style="background:#f3f4f6"><th align="left">Article</th><th>Qté</th><th>Prix revendeur TTC</th><th>Total TTC</th></tr>${rows}</table><p><b>Total : ${eur(totalTtc)} TTC (${eur(totalHt)} HT)</b></p>`;
    if (brevoReady()) {
      await sendEmail(OWNER_EMAIL, "Mansour", `Commande pièces revendeur n°${data.id} : ${garage}`, `<div style="font-family:Arial,sans-serif"><p>Nouvelle commande de pièces revendeur n°${data.id}.</p><p><b>${esc(garage)}</b>${city ? `, ${esc(city)}` : ""}<br>${esc(contact)} · ${esc(phone)}${email ? ` · ${esc(email)}` : ""}${siret ? `<br>SIRET ${esc(siret)}` : ""}<br>Code utilisé : ${esc(code.code)}</p>${note ? `<p>Note : ${esc(note)}</p>` : ""}${table}<p><a href="${SITE}/pieces/usine">Voir dans le portail pièces</a></p></div>`, undefined, email ? { replyTo: email } : undefined).catch(e => console.error("[pro-pieces] mail owner", e));
      if (email) await sendEmail(email, contact, `NeoDrive : votre commande de pièces n°${data.id}`, `<div style="font-family:Arial,sans-serif"><p>Bonjour ${esc(contact)},</p><p>Nous avons bien reçu votre commande de pièces n°${data.id} pour <b>${esc(garage)}</b>. Nous vous appelons pour la confirmer et vous indiquer le règlement.</p><p>Délai : rapide pour les pièces en stock en France, ${PARTS_LEAD_TIME} pour un réassort direct usine. Nous vous le confirmons par téléphone.</p>${table}<p>Une question : 06 89 78 17 10.</p><p>L'équipe NeoDrive</p></div>`, undefined, { replyTo: OWNER_EMAIL }).catch(e => console.error("[pro-pieces] mail dealer", e));
    }
    return NextResponse.json({ ok: true, id: data.id, total_ttc: totalTtc, total_ht: totalHt });
  }
  return bad("Action inconnue");
}

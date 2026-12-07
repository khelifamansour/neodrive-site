import { NextResponse } from "next/server";
import { authorizeSection } from "../../../../lib/access";
import { db } from "../../../../lib/parts-server";
import { brevoReady, sendEmail, OWNER_EMAIL } from "../../../../lib/brevo";
import { factoryCsv, FACTORY_EMAIL, round2, type FactoryLine, type FactoryOrder, type FactoryPart } from "../../../../lib/parts-factory";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const PART_COLS = "sku,name,category,image_url,sale_price,purchase_usd,factory_ref,name_zh,name_en,qty_per_vehicle,sort_order";
const ORDER_COLS = "id,created_at,created_by,status,vehicles,lines,total_usd,note,sent_at,sent_to";
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const esc = (t: unknown) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Commandes de pièces à l'usine (fondateur ou membre ayant la section « pieces »). Prix d'achat confidentiels. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const access = await authorizeSection(req, b.passcode, "pieces").catch(() => null);
  if (!access) return bad("Accès refusé", 401);
  const sb = db();
  const action = String(b.action || "");

  if (action === "list") {
    const [{ data: parts }, { data: orders }, { data: dealer }] = await Promise.all([
      sb.from("parts").select(PART_COLS).eq("active", true).order("category").order("sort_order", { nullsFirst: false }),
      sb.from("parts_factory_orders").select(ORDER_COLS).order("id", { ascending: false }).limit(50),
      sb.from("dealer_parts_requests").select("*").order("id", { ascending: false }).limit(50),
    ]);
    return NextResponse.json({ ok: true, who: access.name, parts: parts || [], orders: orders || [], dealer: dealer || [], factory_email: FACTORY_EMAIL });
  }

  if (action === "set_price") {
    const sku = String(b.sku || ""); const usd = b.usd === "" || b.usd == null ? null : Number(b.usd);
    if (!sku || (usd != null && (!Number.isFinite(usd) || usd < 0))) return bad("Prix invalide");
    const { error } = await sb.from("parts").update({ purchase_usd: usd }).eq("sku", sku);
    return error ? bad(error.message, 500) : NextResponse.json({ ok: true });
  }

  if (action === "save" || action === "send") {
    const qty = (b.qty || {}) as Record<string, number>;
    const skus = Object.keys(qty).filter(k => Number(qty[k]) > 0);
    if (!skus.length) return bad("Aucune pièce dans la commande");
    const { data: parts } = await sb.from("parts").select(PART_COLS).in("sku", skus);
    const lines: FactoryLine[] = ((parts || []) as FactoryPart[]).map(p => ({
      sku: p.sku, qty: Math.round(Number(qty[p.sku])), ref: p.factory_ref, name: p.name, name_en: p.name_en, name_zh: p.name_zh,
      unit_usd: p.purchase_usd == null ? null : Number(p.purchase_usd), image_url: p.image_url,
    }));
    const total = round2(lines.reduce((a, l) => a + (l.unit_usd ?? 0) * l.qty, 0));
    const vehicles = Number(b.vehicles) > 0 ? Math.round(Number(b.vehicles)) : null;
    const note = String(b.note || "").slice(0, 2000) || null;
    let id = Number(b.id) || 0;
    if (id) {
      const { error } = await sb.from("parts_factory_orders").update({ lines, total_usd: total, vehicles, note }).eq("id", id).is("sent_at", null);
      if (error) return bad(error.message, 500);
    } else {
      const { data, error } = await sb.from("parts_factory_orders").insert({ created_by: access.name, lines, total_usd: total, vehicles, note }).select("id").single();
      if (error || !data) return bad(error?.message || "Enregistrement impossible", 500);
      id = data.id;
    }
    if (action === "save") return NextResponse.json({ ok: true, id, total_usd: total });

    const to = String(b.to || FACTORY_EMAIL).trim();
    if (!emailOk(to)) return bad("Adresse e-mail de l'usine invalide");
    if (!brevoReady()) return bad("E-mail non configuré", 503);
    const order: FactoryOrder = { id, created_at: new Date().toISOString(), created_by: access.name, status: "envoyée", vehicles, lines, total_usd: total, note, sent_at: null, sent_to: to };
    const rows = lines.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.ref || l.sku)}</td><td>${esc(l.name_zh)}</td><td>${esc(l.name_en || l.name)}</td><td style="text-align:right"><b>${l.qty}</b></td></tr>`).join("");
    const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#111">
<p>Hello Kevin,</p>
<p><b>MERCI DE RÉPONDRE À TOUS ET DE M'ÉCRIRE SUR KHELIFAMANSOUR@HOTMAIL.FR</b><br>(Please reply to all and write to khelifamansour@hotmail.fr)</p>
<p>Please find below our spare parts order <b>NeoDrive PO-${id}</b>${vehicles ? ` (for ${vehicles} vehicles)` : ""}. The same list is attached as an Excel/CSV file.</p>
${note ? `<p>${esc(note).replace(/\n/g, "<br>")}</p>` : ""}
<table cellpadding="6" style="border-collapse:collapse;border:1px solid #ccc"><tr style="background:#f2f2f2"><th>No.</th><th>Factory ref / 编码</th><th>品名</th><th>Description</th><th>Qty</th></tr>${rows}</table>
<p>Total quantity: <b>${lines.reduce((a, l) => a + l.qty, 0)}</b> parts, ${lines.length} references.</p>
<p>Please confirm the order, the price and the production time, and pack the parts in the containers with the vehicles, with a detailed parts list (reference, quantity, container number).</p>
<p>Thank you,<br>Mansour<br>NeoDrive (MK HOLDING SAS)</p></div>`;
    const csv = Buffer.from(factoryCsv(order), "utf8").toString("base64");
    try {
      await sendEmail(to, "Kevin", `NeoDrive spare parts order PO-${id}`, html, [{ name: `NeoDrive-PO-${id}.csv`, content: csv }], { priority: true, label: "commande-usine", cc: [OWNER_EMAIL] });
    } catch (e) { return bad(`Envoi impossible : ${(e as Error).message}`, 502); }
    await sb.from("parts_factory_orders").update({ status: "envoyée", sent_at: new Date().toISOString(), sent_to: to }).eq("id", id);
    return NextResponse.json({ ok: true, id, total_usd: total, sent_to: to });
  }

  if (action === "dealer_status") {
    const id = Number(b.id); const status = String(b.status || "");
    if (!id || !["nouvelle", "confirmée", "payée", "commandée usine", "livrée", "annulée"].includes(status)) return bad("Statut invalide");
    const { error } = await sb.from("dealer_parts_requests").update({ status }).eq("id", id);
    return error ? bad(error.message, 500) : NextResponse.json({ ok: true });
  }

  if (action === "status") {
    const id = Number(b.id); const status = String(b.status || "");
    if (!id || !["brouillon", "envoyée", "confirmée", "expédiée", "reçue", "annulée"].includes(status)) return bad("Statut invalide");
    const { error } = await sb.from("parts_factory_orders").update({ status }).eq("id", id);
    return error ? bad(error.message, 500) : NextResponse.json({ ok: true });
  }

  return bad("Action inconnue");
}

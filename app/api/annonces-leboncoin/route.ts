import { NextResponse } from "next/server";
import { authorizeSection } from "../../../lib/access";
import { crmDatabase } from "../../../lib/crm-agent";
import { LBC_STATUTS } from "../../../lib/leboncoin-modele";

export const dynamic = "force-dynamic";

const clean = (v: unknown, n = 120) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Suivi des annonces Leboncoin : registre des villes (table leboncoin_villes), contacts reçus par annonce, ventes par département. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const acc = await authorizeSection(req, b.passcode, "crm");
  if (!acc) return NextResponse.json({ ok: false, error: "Code incorrect" }, { status: 401 });
  const db = crmDatabase();
  try {
    if (b.action === "load") {
      const [villes, contacts, resas] = await Promise.all([
        db.from("leboncoin_villes").select("ville,departement,statut,lot,note,villes_autour,created_at,published_at").order("published_at", { ascending: false, nullsFirst: false }),
        db.from("leboncoin_import_contacts").select("annonce,first_seen").limit(10000),
        db.from("reservations").select("departement,code_postal,statut,source").limit(5000),
      ]);
      for (const r of [villes, contacts, resas]) if (r.error) throw new Error(r.error.message);
      const ads = (contacts.data || []).map(c => norm(String(c.annonce || "")));
      const rows = (villes.data || []).map(v => {
        const k = norm(String(v.ville || ""));
        return { ...v, contacts: k.length > 2 ? ads.filter(a => a.includes(k)).length : 0 };
      });
      const ventes: Record<string, number> = {};
      for (const r of resas.data || []) {
        if (/annul/i.test(String(r.statut || "")) || r.source === "test") continue;
        const d = String(r.departement || "").trim() || String(r.code_postal || "").slice(0, 2);
        if (d) ventes[d] = (ventes[d] || 0) + 1;
      }
      return NextResponse.json({ ok: true, rows, ventes, totalContacts: ads.length });
    }
    if (b.action === "save") {
      const ville = clean(b.ville, 80);
      if (!ville) return NextResponse.json({ ok: false, error: "Ville manquante" }, { status: 400 });
      const statut = LBC_STATUTS.includes(b.statut as typeof LBC_STATUTS[number]) ? String(b.statut) : "préparée";
      const row: Record<string, unknown> = { ville, statut, departement: clean(b.departement, 3) || null, villes_autour: clean(b.villes_autour, 1500) || null };
      if (statut === "publiée") row.published_at = new Date().toISOString();
      if (typeof b.note === "string") row.note = clean(b.note, 300) || null;
      const { error } = await db.from("leboncoin_villes").upsert(row, { onConflict: "ville" });
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }
    if (b.action === "statut") {
      const ville = clean(b.ville, 80); const statut = String(b.statut || "");
      if (!ville || !LBC_STATUTS.includes(statut as typeof LBC_STATUTS[number])) return NextResponse.json({ ok: false, error: "Statut inconnu" }, { status: 400 });
      const patch: Record<string, unknown> = { statut }; if (statut === "publiée") patch.published_at = new Date().toISOString();
      const { error } = await db.from("leboncoin_villes").update(patch).eq("ville", ville);
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: false, error: "Action inconnue" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "Erreur serveur" }, { status: 500 });
  }
}

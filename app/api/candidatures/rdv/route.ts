import { NextResponse } from "next/server";
import { crmDatabase } from "../../../../lib/crm-agent";
import { readRdvToken, t9 } from "../../../../lib/recruit-auto";
import { POSTES, isPoste } from "../../../../lib/hiring";

export const dynamic = "force-dynamic";

/** Choix des créneaux d'appel par un top candidat (lien signé reçu par SMS / e-mail). get : infos ; save : créneaux. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const id = readRdvToken(b.t);
  if (!id) return NextResponse.json({ ok: false, error: "Lien invalide." }, { status: 401 });
  const db = crmDatabase();
  const { data: a } = await db.from("job_applications").select("id,poste,full_name,phone,status,auto_slots").eq("id", id).maybeSingle();
  if (!a) return NextResponse.json({ ok: false, error: "Candidature introuvable." }, { status: 404 });
  const first = String(a.full_name || "").trim().split(/\s+/)[0] || "";
  if (b.action === "get") return NextResponse.json({ ok: true, first, poste: isPoste(a.poste) ? POSTES[a.poste].short : "", slots: a.auto_slots?.slots || [], closed: String(a.status || "").startsWith("écarté") });
  if (b.action !== "save") return NextResponse.json({ ok: false, error: "Action inconnue" }, { status: 400 });
  const slots = (Array.isArray(b.slots) ? b.slots : []).map((x: unknown) => String(x).replace(/[<>]/g, "").slice(0, 60)).filter(Boolean).slice(0, 4);
  if (!slots.length) return NextResponse.json({ ok: false, error: "Choisissez au moins un créneau." }, { status: 400 });
  const note = String(b.note || "").replace(/[<>]/g, "").trim().slice(0, 400);
  await db.from("job_applications").update({ auto_slots: { at: new Date().toISOString(), slots, note } }).eq("id", id);
  await db.from("recruit_log").insert({ poste: a.poste, phone9: t9(a.phone), full_name: a.full_name, kind: "rdv", note: `Créneaux choisis par le candidat : ${slots.join(" · ")}${note ? ` — « ${note} »` : ""}` });
  return NextResponse.json({ ok: true });
}

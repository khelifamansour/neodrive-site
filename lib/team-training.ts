/**
 * Échéances de formation (demande du fondateur, 02/01/2027) : trois modules par jour travaillé, chacun avec son heure limite.
 * Rien d'enregistré : calculé à partir du parcours, du rôle et des modules validés. Serveur uniquement.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { trackFor, trackModules } from "./academy";
import { parisDate, workdaysFor } from "./team-day";

/** Premières échéances : aucun retard compté avant cette date. */
const FROM = "2027-01-04";

export type TrainingPlan = { done: number; total: number; late: number; next: { title: string; due_at: string } | null };

/** Instant correspondant à une heure de Paris un jour donné. */
function parisAt(day: string, hour: number) {
  const guess = new Date(`${day}T${String(hour).padStart(2, "0")}:00:00Z`);
  const shown = Number(guess.toLocaleString("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }));
  return new Date(guess.getTime() - (shown - hour) * 3600e3);
}

function dueDates(role: string, start: string | null, count: number) {
  const days = workdaysFor(role); const hours = role === "closer" ? [12, 16, 19] : [11, 15, 18];
  const first = start && start.slice(0, 10) > FROM ? start.slice(0, 10) : FROM;
  const out: Date[] = [];
  for (let d = new Date(`${first}T12:00:00Z`); out.length < count; d.setUTCDate(d.getUTCDate() + 1)) {
    if (days.includes(d.getUTCDay())) for (const h of hours) out.push(parisAt(d.toISOString().slice(0, 10), h));
  }
  return out.slice(0, count);
}

export async function trainingPlan(db: SupabaseClient, m: { id: number; role: string; start?: string | null }): Promise<TrainingPlan> {
  const mods = trackModules(trackFor(m.role));
  const { data } = await db.from("academy_progress").select("module_key,passed_at").eq("member_id", m.id);
  const passed = new Set((data || []).filter(r => r.passed_at).map(r => String(r.module_key)));
  const due = dueDates(m.role, m.start || null, mods.length);
  let late = 0; let next: TrainingPlan["next"] = null;
  mods.forEach((mod, i) => {
    if (passed.has(mod.key)) return;
    if (!next) next = { title: mod.title, due_at: due[i].toISOString() };
    if (due[i].getTime() < Date.now()) late++;
  });
  return { done: mods.filter(x => passed.has(x.key)).length, total: mods.length, late, next };
}

/** Vrai si l'échéance tombe aujourd'hui (heure de Paris). */
export const dueToday = (iso: string) => parisDate(new Date(iso)) === parisDate();

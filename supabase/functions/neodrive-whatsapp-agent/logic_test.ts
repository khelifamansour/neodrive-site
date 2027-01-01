// Tests de la logique de Hana : deno test supabase/functions/neodrive-whatsapp-agent/logic_test.ts
import { isClosing, isRepeat, sanitize, alertDueAt, quiet, mergeQualif, isHot, missing, parseModelOut, activeReservation, similarity, isRefusal } from "./logic.ts";
const eq = (a: unknown, b: unknown, m: string) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(m + " : " + JSON.stringify(a) + " ≠ " + JSON.stringify(b)); };
Deno.test("clôtures", () => {
  for (const t of ["ok", "Ok merci", "merci", "Merci beaucoup !", "👍", "🙏🙏", "Bonne soirée", "ok merci bonne journée", "Super merci", "d'accord merci", "Merci à vous", "👍🏻", "Parfait merci !"]) eq(isClosing(t, "Je reste à votre disposition."), true, t);
  for (const t of ["Oui", "oui merci", "Ok", "d'accord"]) eq(isClosing(t, "Souhaitez-vous être rappelé ?"), false, "réponse à question : " + t);
  for (const t of ["Combien ça coûte ?", "Je suis à Toulouse", "merci, et pour le 33 ?", "ok pour la confort", "Non merci", "31000", "Le soir"]) eq(isClosing(t, "Je reste à votre disposition."), false, t);
  eq(isClosing("Merci", "Souhaitez-vous être rappelé ?"), true, "merci seul = clôture");
  for (const t of ["السلام عليكم", "كم سعر إلى جنوب فرنسا", "شكرا"]) eq(isClosing(t, "Je reste à votre disposition."), false, "autre alphabet : " + t);
});
Deno.test("répétition", () => {
  const w = "Bonjour 👋 Merci d'avoir contacté NeoDrive ! NeoDrive est une marque toulousaine…";
  eq(isRepeat(w, ["Réponse précédente"]), true, "accueil en cours de conversation");
  eq(isRepeat(w, []), false, "accueil au premier message");
  const a = "La version Confort est la plus demandée car elle offre un excellent compromis entre prix, équipement et autonomie, jusqu'à 70 km.";
  eq(isRepeat(a + " Je reste à votre disposition.", [a]), true, "quasi identique");
  eq(isRepeat("Le 33 (Gironde) est dans la zone de livraison à 690 €, total Confort 6 029 € tout compris.", [a]), false, "différent");
  if (similarity(a, a) !== 1) throw new Error("sim");
});
Deno.test("vocabulaire", () => {
  eq(sanitize("Pardon, je me suis trompée. Notre entrepôt est fermé."), "Je me suis trompée. Notre site est fermé.", "pardon/entrepôt");
  eq(sanitize("Bonne journée. Répondez STOP pour ne plus recevoir."), "Bonne journée.", "STOP");
});
Deno.test("heures calmes", () => {
  const night = new Date("2026-12-05T22:30:00Z"); // 23 h 30 à Paris
  eq(quiet(night), true, "nuit");
  const due = new Date(alertDueAt(night));
  eq(due.toISOString(), "2026-12-06T07:00:00.000Z", "8 h Paris (hiver)");
  const day = new Date("2026-12-05T10:00:00Z"); eq(alertDueAt(day), day.toISOString(), "jour : immédiat");
  eq(alertDueAt(new Date("2026-07-01T05:10:00Z")), "2026-07-01T06:00:00.000Z", "8 h Paris (été)");
});
Deno.test("qualification", () => {
  const a = mergeQualif({}, { ville: "Bordeaux", code_postal: "33000", budget: null, modele: "inconnu" });
  eq(a.changed, ["ville", "code_postal"], "nouveautés");
  const b = mergeQualif(a.q, { ville: "Bordeaux" }); eq(b.changed, [], "rien de neuf");
  eq(isHot(b.q), false, "pas chaud");
  const c = mergeQualif(b.q, { budget_ok: true, delai_moins_1_mois: true, delai: "dès que possible" });
  eq(isHot(c.q), true, "chaud");
  eq(missing(c.q), ["pour qui et quel usage", "combien de km par jour"], "manquants");
  eq(parseModelOut('{"reponse":"Bonjour","infos":{"ville":"Lyon"},"rappel":"oui","creneau_rappel":"soir","jour_rappel":null,"besoin_humain":false,"resume":"x"}').creneau_rappel, "soir", "json");
  eq(parseModelOut("texte libre").reponse, "texte libre", "texte");
});
Deno.test("réservation", () => {
  const rows = [{ telephone: "06 12 34 56 78", statut: "Annulée" }, { telephone: "+33612345678", statut: "Livrée" }];
  eq(activeReservation(rows, "33612345678")?.statut, "Livrée", "non annulée");
  eq(activeReservation([{ telephone: "0612345678", statut: "Annulée" }], "33612345678"), null, "annulée");
});
Deno.test("refus", () => {
  for (const t of ["J'ai dit non", "Non", "non merci", "Je peux pas", "je veux pas", "Trop chère", "Ben trop chère", "350 trop chère", "Écouter vous répéter la même chose non je peux pas 350", "Pas intéressé", "Arrêtez"]) eq(isRefusal(t), true, t);
  for (const t of ["Oui", "Je veux la réserver", "Semaine", "Combien ça coûte ?", "Non, je suis à Toulouse", "Je n'ai pas le permis", "31000"]) eq(isRefusal(t), false, t);
});

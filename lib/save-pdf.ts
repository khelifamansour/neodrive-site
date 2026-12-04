/**
 * Enregistre un PDF jsPDF côté client, y compris sur téléphone.
 *
 * Sur ordinateur : téléchargement classique (pdf.save).
 * Sur téléphone : `pdf.save` échoue souvent (Safari iOS, navigateurs intégrés de TikTok,
 * Facebook, Instagram…). On propose d'abord le menu de partage natif (« Enregistrer dans
 * Fichiers », WhatsApp, e-mail…), puis on ouvre le PDF dans un nouvel onglet, sans quitter
 * la page (le formulaire en cours n'est pas perdu).
 */
type PdfDoc = { output(type: "blob"): Blob; save(filename: string): unknown };

const ua = () => (typeof navigator === "undefined" ? "" : navigator.userAgent);
const isMobile = () =>
  /Android|iPhone|iPad|iPod|Mobile/i.test(ua()) ||
  (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1 && /Macintosh/.test(ua()));
/** Navigateurs intégrés aux applications (les téléchargements y sont souvent bloqués). */
export const isInAppBrowser = () => /FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Bytedance|Snapchat|Line\/|; wv\)/i.test(ua());

export async function savePdf(pdf: PdfDoc, filename: string): Promise<void> {
  if (typeof window === "undefined") return;
  if (!isMobile()) { pdf.save(filename); return; }

  const blob = pdf.output("blob");
  const file = new File([blob], filename, { type: "application/pdf" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  try {
    if (nav.canShare?.({ files: [file] })) { await nav.share({ files: [file], title: filename }); return; }
  } catch (e) {
    // Le client a fermé le menu de partage : rien d'autre à faire.
    if (e instanceof Error && e.name === "AbortError") return;
  }

  const url = URL.createObjectURL(blob);
  const opened = window.open(url, "_blank");
  if (!opened) {
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 120000);
  if (isInAppBrowser()) {
    window.alert("Si le PDF ne s'ouvre pas, ouvrez cette page dans Safari ou Chrome (menu ⋯ → « Ouvrir dans le navigateur »). Une copie vous est aussi envoyée par e-mail après la réservation.");
  }
}

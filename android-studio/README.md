# NeoDrive Studio (Android)

Petite appli native qui envoie les vidéos du téléphone vers la bibliothèque vidéo du Studio
(`/studio/bibliotheque`), **en arrière-plan** (écran éteint, autre appli ouverte, après redémarrage).

- Partage depuis la Galerie (`ACTION_SEND` / `ACTION_SEND_MULTIPLE`, `video/*`) ou bouton « Choisir des vidéos ».
- File persistante `files/queue.json` ; envoi par WorkManager en service de premier plan `dataSync`, 2 vidéos à la fois,
  contrainte réseau (option « Wi-Fi uniquement »), nouvelles tentatives avec délai croissant.
- Même procédure serveur que la page web (`/api/studio/library`) : `init` (ticket, chemin, jeton TUS, vignette, doublons) →
  vignette JPEG → TUS 1.0 signé Supabase en morceaux de 6 Mo (URL d'envoi gardée pour reprendre) → contrôle
  « octets reçus == taille » → `register`. Jeton expiré → `retoken` ; ticket expiré → nouvel `init`.
- Lecture en flux depuis la galerie (aucune copie). Accès durable : autorisation persistante (sélecteur) ou adresse
  MediaStore (permission « vidéos ») ; sinon accès temporaire au partage, signalé dans l'appli.
- Code d'accès stocké dans EncryptedSharedPreferences, jamais journalisé.

## Recrutement (CV) — depuis la version 1.1

- Bouton « Importer des CV » ou Partager › NeoDrive Studio depuis Gmail, WhatsApp, Fichiers : PDF, Word, photos, ZIP Emploitic.
  Le poste est demandé (ou « choix automatique », l'IA choisit).
- Le fichier est **copié dans l'appli** (un partage ne donne qu'un accès temporaire), puis envoyé par la même file
  WorkManager (TUS reprenable, nouvelles tentatives) vers `/api/candidatures/upload` : `init` (code d'accès) → TUS vers
  le bucket privé `job-applications` → `register` (ticket signé). CV seul → `job_invitations` noté par l'IA ;
  ZIP → file `recruit_import_jobs`, traitée sur le serveur (plus besoin de garder Chrome ouvert).
- La suite est automatique : voir `lib/recruit-auto.ts` et l'onglet « 🤖 Automatique » de `/recrutement-admin`.
- L'envoi des vidéos est inchangé.

## Pilotage (appli de gestion) — depuis la version 1.2

L'appli s'appelle « NeoDrive Pilotage » (applicationId inchangé `fr.neodrive.studio` : elle se met à jour par-dessus).

- Onglets du bas : **Accueil** (tuiles de /organisation), **Envois** (file vidéos + CV, inchangée), **Actualités** (bientôt).
- Chaque tuile ouvre la page du site dans l'appli (`shell/WebActivity.kt`) : JavaScript, envoi de fichiers, téléchargements
  (http(s) via DownloadManager, `blob:`/`data:` via un pont réservé au site), retour arrière, tirer pour actualiser.
- Le code d'accès (stocké chiffré) est injecté dans `sessionStorage` (`nd_pc`, …) **uniquement pour https://www.easydrive-auto.fr
  et https://easydrive-auto.fr** (script de début de document limité à ces origines). Les liens d'autres sites s'ouvrent hors de l'appli.
- « Changer de code » efface aussi les données et cookies des pages.
- « Choisir des vidéos » ouvre la **galerie** (sélecteur de photos Android, vidéos seulement ; sinon la galerie classique).
- Structure réutilisable : `shell/Shell.kt` (origine, clés, tuiles) + `shell/Home.kt` + `shell/WebActivity.kt` → autre configuration pour une future appli client ou revendeur.

## Construction

GitHub Actions (`.github/workflows/android-studio.yml`) : à chaque push sur `android-studio/**` ou à la demande.
`versionCode` = numéro d'exécution, release `studio-v1.1.N` (avant la 1.1 : `studio-v1.0.N`).

## Signature

L'API des secrets GitHub Actions n'est pas accessible depuis les sessions Claude Code : la clé de signature n'est donc
**pas** dans GitHub. La release contient `neodrive-studio-unsigned.apk`, signé ensuite hors de GitHub avec la clé de
l'appli (PKCS12, alias `neodrive-studio`, empreinte SHA-256 du certificat
`30:A3:19:A1:3F:0E:55:50:2A:83:31:F0:C0:47:D4:86:66:65:DB:A9:CC:0A:18:B2:4B:D5:72:43:BA:9B:F9:E5`) avec
`tools/SignApk.java` (bibliothèque `com.android.tools.build:apksig` 2.3.0 de Maven Central, signature v2 — minSdk 26) :

    KS_PASS=… java --add-exports java.base/sun.security.x509=ALL-UNNAMED -cp apksig.jar tools/SignApk.java cle.p12 neodrive-studio in.apk out.apk

L'APK signé est publié dans `public/downloads/neodrive-studio.apk` (https://www.easydrive-auto.fr/downloads/neodrive-studio.apk)
et vérifié par `.github/workflows/android-studio-verify.yml` (apksigner, zipalign, aapt2).

Toujours signer avec **la même clé** : sinon Android refuse la mise à jour (il faudrait désinstaller l'appli).
La clé ne doit jamais être commitée. Si les secrets `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS` (même clé) sont ajoutés au dépôt, le workflow signe lui-même.

## NeoDrive Livraison (livraison sans réseau) — appli web installable, prête pour le Play Store

Page : `https://www.easydrive-auto.fr/chauffeur/livraison?k=<lien chauffeur>` (même lien signé que `/chauffeur`, donc
le transporteur ne voit que sa mission). Code : `app/chauffeur/livraison/`, `public/livraison-sw.js` (service worker,
portée `/chauffeur/livraison`), `public/livraison-outbox.js` (file d'envoi IndexedDB), `lib/offline-delivery.ts` (serveur).

- Installation sans Play Store : ouvrir le lien une fois avec du réseau, puis « Ajouter à l'écran d'accueil »
  (Android Chrome : menu ⋮ ; iPhone Safari : Partager → « Sur l'écran d'accueil »). L'icône rouvre la dernière tournée.
- Manifeste : `public/livraison.webmanifest` (nom « NeoDrive Livraison », `start_url`/`scope` `/chauffeur/livraison`,
  `display: standalone`, icônes 192/512 + maskable). Compatible Trusted Web Activity (TWA).
- Tuile possible dans « NeoDrive Pilotage » : ouvrir `/chauffeur/livraison` dans `WebActivity` (service worker et
  IndexedDB fonctionnent dans la WebView). Non construite ici (signature de l'APK manuelle).

### Publier sur le Play Store (plus tard)

1. Générer le projet TWA avec Bubblewrap (`npx @bubblewrap/cli init --manifest https://www.easydrive-auto.fr/livraison.webmanifest`)
   ou PWABuilder, avec un nouvel identifiant (ex. `fr.neodrive.livraison`), puis signer avec la clé d'upload.
2. Remplir `public/.well-known/assetlinks.json` (aujourd'hui `[]`, volontairement vide) avec l'empreinte SHA-256
   **réelle** du certificat de signature de l'appli (Play Console → Intégrité de l'appli → « Certificat de la clé de signature ») :

   ```json
   [{ "relation": ["delegate_permission/common.handle_all_urls"],
      "target": { "namespace": "android_app", "package_name": "fr.neodrive.livraison",
                  "sha256_cert_fingerprints": ["<EMPREINTE SHA-256 DU PLAY STORE>"] } }]
   ```
   Sans ce fichier rempli, l'appli TWA s'ouvre quand même, mais avec une barre d'adresse.

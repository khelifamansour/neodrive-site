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

## Construction

GitHub Actions (`.github/workflows/android-studio.yml`) : à chaque push sur `android-studio/**` ou à la demande.
`versionCode` = numéro d'exécution, release `studio-v1.0.N`.

## Signature

L'API des secrets GitHub Actions n'est pas accessible depuis les sessions Claude Code : la clé de signature n'est donc
**pas** dans GitHub. La release contient `neodrive-studio-unsigned.apk`, signé ensuite hors de GitHub avec la clé
de l'appli (PKCS12, alias `neodrive-studio`), conservée dans la base Supabase (schéma `private`, table
`app_signing_keys`, ligne `neodrive-studio`, non exposée à l'API publique). Outil : `tools/SignApk.java`
(bibliothèque `com.android.tools.build:apksig`, signatures v1 + v2). L'APK signé est publié dans
`public/downloads/neodrive-studio.apk` (servi sur https://www.easydrive-auto.fr/downloads/neodrive-studio.apk) et
vérifié par `.github/workflows/android-studio-verify.yml` (apksigner, zipalign, aapt2).

Toujours signer avec **la même clé** : sinon Android refuse la mise à jour (il faudrait désinstaller l'appli).
Si un jour les secrets `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` sont ajoutés au dépôt
(avec cette même clé), le workflow signe lui-même.

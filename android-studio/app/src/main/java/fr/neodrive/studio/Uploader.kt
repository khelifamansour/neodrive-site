package fr.neodrive.studio

import android.content.Context
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.ForegroundInfo
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

object Uploader {
    private const val WORK = "nd-upload"

    /**
     * Lance (ou relance) le travail d'envoi. APPEND_OR_REPLACE : si un envoi tourne déjà, le nouveau passe juste après
     * (le travail en cours relit de toute façon la file à chaque vidéo). REPLACE : nouvelles contraintes (Wi-Fi).
     */
    fun start(ctx: Context, policy: ExistingWorkPolicy = ExistingWorkPolicy.APPEND_OR_REPLACE) {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(if (Prefs.wifiOnly(ctx)) NetworkType.UNMETERED else NetworkType.CONNECTED)
            .build()
        val req = OneTimeWorkRequestBuilder<UploadWorker>()
            .setConstraints(constraints)
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 20, TimeUnit.SECONDS)
            .addTag(WORK)
            .build()
        WorkManager.getInstance(ctx).enqueueUniqueWork(WORK, policy, req)
    }
}

enum class Step { DONE, NEXT, NETWORK, AUTH }

/** Envoi en arrière-plan : service de premier plan « dataSync » avec notification, 2 vidéos à la fois. */
class UploadWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    private val app = ctx.applicationContext
    @Volatile private var lastNotif = 0L
    @Volatile private var lastFgTry = 0L
    @Volatile private var isForeground = false
    @Volatile private var networkLost = false
    @Volatile private var authLost = false

    private fun info(state: String? = null): ForegroundInfo {
        val n = Notifier.progress(app, state)
        return if (Build.VERSION.SDK_INT >= 29) ForegroundInfo(Notifier.ID_PROGRESS, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        else ForegroundInfo(Notifier.ID_PROGRESS, n)
    }

    override suspend fun getForegroundInfo(): ForegroundInfo = info()

    private suspend fun goForeground() {
        lastFgTry = System.currentTimeMillis()
        isForeground = try { setForeground(info()); true } catch (e: CancellationException) { throw e } catch (e: Exception) {
            // Démarrage en arrière-plan refusé par Android (appli soumise à l'optimisation de batterie) : on envoie quand même,
            // et on retentera dès que possible (ouverture de l'appli).
            false
        }
    }

    /** Progression : notification (au plus 1 fois par seconde), et nouvelle tentative de premier plan si elle avait été refusée. */
    private suspend fun progress() {
        val now = System.currentTimeMillis()
        if (now - lastNotif < 1000) return
        lastNotif = now
        if (!isForeground && now - lastFgTry > 30_000) goForeground()
        else Notifier.update(app, Notifier.progress(app))
    }

    override suspend fun doWork(): Result {
        QueueStore.init(app)
        val pass = Prefs.passcode(app) ?: return Result.success()
        QueueStore.resetStale()
        if (!QueueStore.hasPending()) return Result.success()
        goForeground()
        val api = Api(pass)

        coroutineScope {
            repeat(2) { launch { lane(api) } }
        }

        if (authLost) {
            Prefs.setPasscode(app, null)
            Notifier.finished(app, "Code d’accès refusé", "Ouvrez NeoDrive Studio et entrez le nouveau code : l’envoi reprendra où il s’était arrêté.")
            return Result.success()
        }
        if (QueueStore.hasPending()) return Result.retry()
        val s = QueueStore.summary()
        if (s.total > 0) {
            if (s.errors > 0) Notifier.finished(app, "Envoi terminé avec ${s.errors} erreur(s)", "${s.finished}/${s.total} fichiers envoyés. Ouvrez l’appli pour réessayer les erreurs.")
            else Notifier.finished(app, "✅ Tout est envoyé", "${s.finished}/${s.total} fichiers · ${Fmt.bytes(s.bytesTotal)}. L’analyse se fera automatiquement.")
        }
        return Result.success()
    }

    private suspend fun lane(api: Api) {
        while (true) {
            if (authLost || networkLost) return
            val item = QueueStore.claimNext()
            if (item == null) {
                val wait = QueueStore.nextRetryWait() ?: return
                if (wait > 120_000 || networkLost) return
                delay(maxOf(1000L, wait))
                continue
            }
            when (Processor(app, api, item.id) { progress() }.run()) {
                Step.NETWORK -> { networkLost = true; return }
                Step.AUTH -> { authLost = true; return }
                else -> progress()
            }
        }
    }
}

/** Redémarrer l'envoi de ce fichier depuis le début de la procédure (ticket expiré, nouveau chemin). */
private class RestartException : Exception("Préparation de l’envoi renouvelée")
/** Vidéo retirée de la liste pendant son envoi. */
private class RemovedException : Exception()
/** Erreur passagère du serveur : nouvel essai plus tard. */
private class SoftException(message: String) : Exception(message)

/**
 * Envoi d'une vidéo, même procédure que la page web :
 * init (ticket signé, chemin, jeton TUS, URL de vignette ; doublon → ignorée) → vignette → TUS 6 Mo par 6 Mo
 * (reprise à la position connue du serveur) → vérification taille reçue == taille du fichier → register.
 */
class Processor(private val ctx: Context, private val api: Api, private val id: String, private val onProgress: suspend () -> Unit) {
    companion object {
        const val CHUNK = 6 * 1024 * 1024
        private const val TICKET_MAX_AGE = 24 * 3600_000L   // le ticket du serveur vaut 48 h
        private const val TOKEN_MAX_AGE = 90 * 60_000L      // le jeton de signature vaut 2 h
        private const val MAX_ATTEMPTS = 8
    }

    private val tus = Tus()
    private fun item(): Item = QueueStore.get(id) ?: throw RemovedException()
    private fun now() = System.currentTimeMillis()

    suspend fun run(): Step {
        return try {
            withContext(Dispatchers.IO) { upload() }
        } catch (e: CancellationException) {
            if (QueueStore.get(id) != null) QueueStore.update(id) { it.copy(status = if (it.finished || it.status == Status.ERROR) it.status else Status.PENDING) }
            throw e
        } catch (e: RemovedException) {
            Step.NEXT
        } catch (e: RestartException) {
            soft(e.message ?: "Nouvel essai")
        } catch (e: FileAccessException) {
            fail(e.message ?: "Vidéo illisible")
            Step.NEXT
        } catch (e: ApiException) {
            if (e.status == 401) {
                QueueStore.update(id) { it.copy(status = Status.PENDING, error = "Code d’accès refusé") }
                Step.AUTH
            } else soft(e.message ?: "Erreur du serveur")
        } catch (e: IOException) {
            QueueStore.update(id) { it.copy(status = Status.PENDING, error = "Connexion perdue : reprise automatique dès que le réseau revient") }
            Step.NETWORK
        } catch (e: Exception) {
            soft(e.message ?: e.javaClass.simpleName)
        }
    }

    private fun fail(msg: String) {
        val r = QueueStore.update(id) { it.copy(status = Status.ERROR, error = msg, retryAt = 0) }
        if (r != null) Media.release(ctx, r)
    }

    private fun soft(msg: String): Step {
        val r = QueueStore.update(id) {
            val n = it.attempts + 1
            if (n >= MAX_ATTEMPTS) it.copy(status = Status.ERROR, attempts = n, error = msg)
            else it.copy(status = Status.PENDING, attempts = n, error = "$msg — nouvel essai ($n/$MAX_ATTEMPTS)…",
                retryAt = now() + minOf(10 * 60_000L, 15_000L shl minOf(n, 6)))
        }
        if (r?.status == Status.ERROR) Media.release(ctx, r)
        return Step.NEXT
    }

    private suspend fun upload(): Step {
        ChunkReader(ctx, Uri.parse(item().uri)).use { reader ->
            var it = item()
            if (reader.length == 0L) throw FileAccessException("Fichier vide sur le téléphone (ouvrez-le une fois dans la galerie puis rechoisissez-le)")
            if (reader.length > 0 && reader.length != it.size) {
                // Le fichier a changé (ou la taille annoncée était fausse) : on repart de zéro avec la vraie taille.
                it = QueueStore.update(id) { x -> x.copy(size = reader.length, sent = 0, ticket = null, uploadUrl = null, metaDone = false) }!!
            }
            val size = it.size

            // 1. Ticket + chemin (et vignette) : par vidéo, juste avant son envoi (les tickets du serveur expirent après 48 h).
            if (it.ticket == null || now() - it.ticketAt > TICKET_MAX_AGE || !it.metaDone) {
                if (!(if (item().isCv) initCv() else initSlot())) return Step.NEXT
            }
            // 2. Jeton de signature TUS frais.
            if (item().token == null || now() - item().tokenAt > TOKEN_MAX_AGE) refreshToken()

            // 3. Reprise ou création de l'envoi TUS.
            var url = item().uploadUrl
            var offset = -1L
            if (url != null) {
                // Refus persistant même avec un jeton neuf = envoi inconnu : on le recrée. Erreur serveur → nouvel essai plus tard.
                offset = try { withToken { t -> tus.offset(url!!, t, size) } } catch (e: TusException) { if (e.isAuth) -1L else throw e }
            }
            // Envoi déjà complet avant un arrêt (le serveur peut oublier un envoi TUS terminé) : on passe à l'enregistrement,
            // le serveur vérifie lui-même la taille reçue (sinon 409 → renvoi complet).
            if (url != null && offset < 0 && item().sent >= size) {
                register()
                return Step.DONE
            }
            if (url == null || offset < 0) {
                val it2 = item()
                url = withToken { t -> tus.create(t, size, it2.bucket ?: "studio-video", it2.path!!, it2.mime) }
                offset = 0
            }
            val uploadUrl = url!!
            QueueStore.update(id) { x -> x.copy(uploadUrl = uploadUrl, sent = offset, error = null) }
            onProgress()

            // 4. Morceaux de 6 Mo, lus directement dans la galerie.
            val buf = ByteArray(CHUNK)
            var conflicts = 0
            var confirmed = offset == size && size > 0
            while (offset < size) {
                val len = minOf(CHUNK.toLong(), size - offset).toInt()
                reader.read(offset, buf, len)
                val at = offset
                offset = try {
                    val r = withToken { t ->
                        tus.patch(uploadUrl, t, at, buf, len) { p -> QueueStore.update(id, persist = false) { x -> x.copy(sent = p) } }
                    }
                    confirmed = r != null
                    r ?: (at + len)
                } catch (e: TusException) {
                    // Position différente côté serveur (morceau déjà reçu, envoi parallèle) : on relit la position et on continue.
                    if (e.status == 409 && conflicts++ < 5) {
                        val o = withToken { t -> tus.offset(uploadUrl, t, size) }
                        if (o < 0) { QueueStore.update(id) { x -> x.copy(uploadUrl = null, sent = 0) }; throw SoftException("Envoi expiré côté serveur, il recommence") }
                        confirmed = true
                        o
                    } else throw e
                }
                QueueStore.update(id) { x -> x.copy(sent = offset, error = null) }
                onProgress()
            }

            // 5. Vérification : le serveur a bien tout reçu.
            // (-1 = envoi terminé et oublié par le serveur : accepté seulement si le dernier morceau a été confirmé à la taille exacte.)
            val got = try { withToken { t -> tus.offset(uploadUrl, t, size) } } catch (e: TusException) { if (e.isAuth && confirmed && offset == size) size else throw e }
            if (got != size && !(got < 0 && confirmed && offset == size)) {
                if (got < 0) QueueStore.update(id) { x -> x.copy(uploadUrl = null, sent = 0) }
                throw SoftException("Envoi incomplet (${Fmt.bytes(maxOf(got, 0))} reçus sur ${Fmt.bytes(size)}), reprise")
            }

            // 6. Enregistrement dans la bibliothèque.
            register()
            return Step.DONE
        }
    }

    /** `init` du serveur pour cette vidéo (reprise du même chemin grâce au ticket précédent). false si ignorée ou refusée. */
    private suspend fun initSlot(): Boolean {
        val it = item()
        val f = JSONObject().put("name", it.name).put("size", it.size).put("type", it.mime)
        if (it.ticket != null) f.put("resume", it.ticket)
        val j = api.post(JSONObject().put("action", "init").put("files", JSONArray().put(f)))
        val s = j.getJSONArray("files").getJSONObject(0)
        if (s.optBoolean("duplicate")) {
            val done = QueueStore.update(id) { x -> x.copy(status = Status.DUPLICATE, error = null, sent = x.size, doneAt = now(), token = null) }
            if (done != null) Media.release(ctx, done)
            return false
        }
        val sid = s.optString("id")
        if (sid.isEmpty()) {
            fail(s.optString("error").ifEmpty { "Refusée par le serveur" })
            return false
        }
        val path = s.getString("path")
        val samePath = path == it.path
        var posterPath = if (samePath) it.posterPath else null
        var meta: Media.Meta? = null
        if (!it.metaDone || !samePath) {
            meta = Media.meta(ctx, Uri.parse(it.uri))
            val poster = s.optJSONObject("poster")
            val jpeg = meta.jpeg
            if (jpeg != null && poster != null) {
                val ok = try { api.putPoster(poster.getString("signedUrl"), jpeg) } catch (e: IOException) { throw e } catch (e: Exception) { false }
                if (ok) posterPath = poster.getString("path")
            }
        }
        QueueStore.update(id) { x ->
            x.copy(
                serverId = sid, path = path, bucket = j.optString("bucket", "studio-video"),
                ticket = s.getString("ticket"), ticketAt = now(),
                token = s.optString("token").ifEmpty { null }, tokenAt = now(),
                uploadUrl = if (samePath) x.uploadUrl else null, sent = if (samePath) x.sent else 0,
                posterPath = posterPath, metaDone = true,
                duration = meta?.duration ?: x.duration, width = meta?.width ?: x.width, height = meta?.height ?: x.height,
                error = null,
            )
        }
        return true
    }

    /** Nouveau jeton de signature (action « retoken » avec le ticket). Ticket expiré → on reprend la procédure depuis init. */
    private suspend fun refreshToken() {
        val ticket = item().ticket ?: throw RestartException()
        try {
            val j = api.post(JSONObject().put("action", "retoken").put("ticket", ticket), withPasscode = false, url = endpoint())
            val token = j.optString("token")
            if (token.isEmpty()) throw SoftException("Jeton d’envoi manquant")
            QueueStore.update(id) { x -> x.copy(token = token, tokenAt = now()) }
        } catch (e: ApiException) {
            if (e.status == 401) { QueueStore.update(id) { x -> x.copy(ticket = null) }; throw RestartException() }
            throw e
        }
    }

    /** Exécute un appel de stockage avec le jeton courant ; s'il est refusé (expiré), en redemande un et réessaie une fois. */
    private suspend fun <T> withToken(block: suspend (String) -> T): T {
        val t = item().token ?: run { refreshToken(); item().token!! }
        return try { block(t) } catch (e: TusException) {
            if (!e.isAuth) throw e
            refreshToken()
            block(item().token!!)
        }
    }

    /** CV / ZIP de CV → route du recrutement ; vidéo → bibliothèque vidéo (inchangé). */
    private fun endpoint() = if (item().isCv) Api.CV_ENDPOINT else Api.ENDPOINT

    /** `init` du recrutement pour un CV ou un ZIP (reprise du même chemin grâce au ticket précédent). */
    private suspend fun initCv(): Boolean {
        val it = item()
        val body = JSONObject().put("action", "init").put("name", it.name).put("size", it.size).put("type", it.mime).put("poste", it.poste)
        if (it.ticket != null) body.put("resume", it.ticket)
        val j = try { api.post(body, url = Api.CV_ENDPOINT) } catch (e: ApiException) {
            if (e.status == 400) { fail(e.message ?: "Refusé par le serveur"); return false }
            throw e
        }
        val path = j.getString("path")
        val samePath = path == it.path
        QueueStore.update(id) { x ->
            x.copy(
                path = path, bucket = j.optString("bucket", "job-applications"),
                ticket = j.getString("ticket"), ticketAt = now(),
                token = j.optString("token").ifEmpty { null }, tokenAt = now(),
                uploadUrl = if (samePath) x.uploadUrl else null, sent = if (samePath) x.sent else 0,
                metaDone = true, error = null,
            )
        }
        return true
    }

    private suspend fun register() {
        val it = item()
        if (it.isCv) {
            try { api.post(JSONObject().put("action", "register").put("ticket", it.ticket), withPasscode = false, url = Api.CV_ENDPOINT) }
            catch (e: ApiException) {
                when (e.status) {
                    409 -> { QueueStore.update(id) { x -> x.copy(uploadUrl = null, sent = 0) }; throw SoftException(e.message ?: "Envoi incomplet") }
                    401 -> { QueueStore.update(id) { x -> x.copy(ticket = null) }; throw RestartException() }
                    else -> throw e
                }
            }
            val done = QueueStore.update(id) { x -> x.copy(status = Status.DONE, sent = x.size, error = null, doneAt = now(), token = null, retryAt = 0) }
            if (done != null) Media.release(ctx, done)
            return
        }
        val body = JSONObject()
            .put("action", "register")
            .put("ticket", it.ticket)
            .put("duration", it.duration ?: JSONObject.NULL)
            .put("width", it.width ?: JSONObject.NULL)
            .put("height", it.height ?: JSONObject.NULL)
            .put("poster", it.posterPath ?: JSONObject.NULL)
        try {
            api.post(body, withPasscode = false)
        } catch (e: ApiException) {
            when (e.status) {
                // Le serveur a trouvé le fichier vide ou incomplet : on le renvoie entièrement.
                409 -> { QueueStore.update(id) { x -> x.copy(uploadUrl = null, sent = 0) }; throw SoftException(e.message ?: "Envoi incomplet") }
                401 -> { QueueStore.update(id) { x -> x.copy(ticket = null) }; throw RestartException() }
                else -> throw e
            }
        }
        val done = QueueStore.update(id) { x -> x.copy(status = Status.DONE, sent = x.size, error = null, doneAt = now(), token = null, retryAt = 0) }
        if (done != null) Media.release(ctx, done)
    }
}

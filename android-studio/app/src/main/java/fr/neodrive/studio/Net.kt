package fr.neodrive.studio

import android.util.Base64
import kotlinx.coroutines.suspendCancellableCoroutine
import okhttp3.Call
import okhttp3.Callback
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okio.BufferedSink
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** Appel OkHttp annulable depuis une coroutine (l'arrêt du travail coupe la requête en cours). */
suspend fun Call.await(): Response = suspendCancellableCoroutine { cont ->
    enqueue(object : Callback {
        override fun onFailure(call: Call, e: IOException) {
            if (cont.isActive) cont.resumeWithException(e)
        }
        override fun onResponse(call: Call, response: Response) {
            if (cont.isActive) cont.resume(response) else response.close()
        }
    })
    cont.invokeOnCancellation { try { cancel() } catch (_: Throwable) { } }
}

object Http {
    val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(30, TimeUnit.SECONDS)
        .readTimeout(120, TimeUnit.SECONDS)
        .writeTimeout(120, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()
    val UA = "NeoDriveStudio-Android/${BuildConfig.VERSION_NAME}"
}

class ApiException(val status: Int, message: String) : Exception(message)

/** API de la bibliothèque vidéo du site (même route que la page /studio/bibliotheque). */
class Api(private val passcode: String?) {
    companion object {
        const val BASE = "https://www.easydrive-auto.fr"
        const val ENDPOINT = "$BASE/api/studio/library"
        /** Recrutement : envoi de CV / ZIP de CV (même procédure : init → TUS → register). */
        const val CV_ENDPOINT = "$BASE/api/candidatures/upload"
        /** Envoi reprenable Supabase (TUS signé), comme la page web. */
        const val TUS_ENDPOINT = "https://tzlsdjzcxdjaatcpwqwn.storage.supabase.co/storage/v1/upload/resumable/sign"
        private val JSON_TYPE = "application/json; charset=utf-8".toMediaType()
    }

    /** POST JSON. `withPasscode` = false pour register/retoken (ticket signé). Lève ApiException si ok != true. */
    suspend fun post(body: JSONObject, withPasscode: Boolean = true, url: String = ENDPOINT): JSONObject {
        if (withPasscode) body.put("passcode", passcode ?: "")
        val req = Request.Builder().url(url)
            .header("User-Agent", Http.UA)
            .post(body.toString().toRequestBody(JSON_TYPE))
            .build()
        Http.client.newCall(req).await().use { r ->
            val text = r.body?.string().orEmpty()
            val j = try { JSONObject(text) } catch (e: Exception) { JSONObject() }
            if (!r.isSuccessful || !j.optBoolean("ok")) {
                val msg = j.optString("error").ifEmpty { "Erreur du serveur (${r.code})" }
                throw ApiException(r.code, msg)
            }
            return j
        }
    }

    /** Vignette JPEG vers l'URL signée fournie par `init`. */
    suspend fun putPoster(signedUrl: String, jpeg: ByteArray): Boolean {
        val req = Request.Builder().url(signedUrl)
            .header("x-upsert", "true")
            .header("User-Agent", Http.UA)
            .put(jpeg.toRequestBody("image/jpeg".toMediaType()))
            .build()
        Http.client.newCall(req).await().use { r -> return r.isSuccessful }
    }
}

class TusException(val status: Int, val body: String, private val forceAuth: Boolean = false) :
    Exception("Stockage : erreur $status ${body.take(160)}") {
    /** Jeton de signature expiré ou refusé : il faut en redemander un (action « retoken »). */
    val isAuth: Boolean
        get() = forceAuth || status == 401 || status == 403 ||
            (status == 400 && Regex("jwt|signature|\\bexp\\b|unauthori", RegexOption.IGNORE_CASE).containsMatchIn(body))
}

/** Client TUS 1.0 minimal (POST création, HEAD position, PATCH morceaux) pour l'envoi reprenable signé de Supabase. */
class Tus(private val endpoint: String = Api.TUS_ENDPOINT) {
    private fun b64(s: String) = Base64.encodeToString(s.toByteArray(Charsets.UTF_8), Base64.NO_WRAP)

    private fun base(token: String) = Request.Builder()
        .header("Tus-Resumable", "1.0.0")
        .header("x-signature", token)
        .header("x-upsert", "true")
        .header("User-Agent", Http.UA)

    /** Crée l'envoi et renvoie son URL (à garder pour reprendre). */
    suspend fun create(token: String, size: Long, bucket: String, path: String, contentType: String): String {
        val meta = listOf("bucketName" to bucket, "objectName" to path, "contentType" to contentType, "cacheControl" to "3600")
            .joinToString(",") { (k, v) -> "$k ${b64(v)}" }
        val req = base(token).url(endpoint)
            .header("Upload-Length", size.toString())
            .header("Upload-Metadata", meta)
            .post(ByteArray(0).toRequestBody(null as MediaType?))
            .build()
        Http.client.newCall(req).await().use { r ->
            if (r.code != 201 && r.code != 200) throw TusException(r.code, r.body?.string().orEmpty())
            val loc = r.header("Location") ?: throw TusException(r.code, "réponse sans adresse d’envoi")
            return endpoint.toHttpUrl().resolve(loc)?.toString() ?: loc
        }
    }

    /** Octets déjà reçus par le serveur, ou -1 si l'envoi est inconnu/expiré (il faut le recréer). */
    suspend fun offset(url: String, token: String, size: Long): Long {
        val req = base(token).url(url).head().build()
        Http.client.newCall(req).await().use { r ->
            if (r.code == 404 || r.code == 410) return -1
            // Une réponse HEAD n'a pas de corps : 400/401/403 = jeton probablement expiré.
            if (r.code == 400 || r.code == 401 || r.code == 403) throw TusException(r.code, "", forceAuth = true)
            if (!r.isSuccessful) throw TusException(r.code, "")
            val len = r.header("Upload-Length")?.toLongOrNull()
            if (len != null && len != size) return -1
            return r.header("Upload-Offset")?.toLongOrNull() ?: throw TusException(r.code, "position inconnue")
        }
    }

    /** Envoie `len` octets de `data` à la position `offset`. Renvoie la nouvelle position annoncée par le serveur (null si absente). */
    suspend fun patch(url: String, token: String, offset: Long, data: ByteArray, len: Int, onProgress: (Long) -> Unit): Long? {
        val body = ChunkBody(data, len) { w -> onProgress(offset + w) }
        val req = base(token).url(url)
            .header("Upload-Offset", offset.toString())
            .patch(body)
            .build()
        Http.client.newCall(req).await().use { r ->
            if (r.code != 204 && r.code != 200) throw TusException(r.code, r.body?.string().orEmpty())
            return r.header("Upload-Offset")?.toLongOrNull()
        }
    }
}

/** Corps d'un morceau, écrit par tranches de 64 Ko pour suivre la progression. */
private class ChunkBody(private val data: ByteArray, private val len: Int, private val cb: (Long) -> Unit) : RequestBody() {
    override fun contentType(): MediaType = "application/offset+octet-stream".toMediaType()
    override fun contentLength(): Long = len.toLong()
    override fun writeTo(sink: BufferedSink) {
        var off = 0
        while (off < len) {
            val n = minOf(64 * 1024, len - off)
            sink.write(data, off, n)
            sink.flush()
            off += n
            cb(off.toLong())
        }
    }
}

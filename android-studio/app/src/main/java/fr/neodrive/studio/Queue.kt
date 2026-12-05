package fr.neodrive.studio

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.AtomicFile
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.UUID
import java.util.concurrent.CopyOnWriteArrayList

/** Une vidéo de la file. Les champs serveur (ticket, chemin, URL TUS) permettent de reprendre après arrêt de l'appli ou redémarrage. */
data class Item(
    val id: String,
    val uri: String,
    val name: String,
    val size: Long,
    val mime: String,
    /** persisted (autorisation durable du sélecteur) · media (MediaStore + permission vidéos) · temporary (partage, tant que l'appli vit). */
    val access: String,
    val status: String = Status.PENDING,
    val sent: Long = 0,
    val error: String? = null,
    val serverId: String? = null,
    val path: String? = null,
    val bucket: String? = null,
    val ticket: String? = null,
    val ticketAt: Long = 0,
    val token: String? = null,
    val tokenAt: Long = 0,
    val uploadUrl: String? = null,
    val posterPath: String? = null,
    val metaDone: Boolean = false,
    val duration: Double? = null,
    val width: Int? = null,
    val height: Int? = null,
    val attempts: Int = 0,
    val retryAt: Long = 0,
    val addedAt: Long = System.currentTimeMillis(),
    val doneAt: Long = 0,
    /** video (bibliothèque vidéo) · cv (CV ou ZIP de CV vers le recrutement). */
    val kind: String = "video",
    /** Recrutement : poste choisi (closer, coordinateur, social) ou vide = choix automatique par l'IA. */
    val poste: String = "",
) {
    val isCv get() = kind == "cv"
    val finished get() = status == Status.DONE || status == Status.DUPLICATE

    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id); put("uri", uri); put("name", name); put("size", size); put("mime", mime); put("access", access)
        put("status", status); put("sent", sent); putOpt("error", error)
        putOpt("serverId", serverId); putOpt("path", path); putOpt("bucket", bucket)
        putOpt("ticket", ticket); put("ticketAt", ticketAt); putOpt("token", token); put("tokenAt", tokenAt)
        putOpt("uploadUrl", uploadUrl); putOpt("posterPath", posterPath); put("metaDone", metaDone)
        putOpt("duration", duration); putOpt("width", width); putOpt("height", height)
        put("attempts", attempts); put("retryAt", retryAt); put("addedAt", addedAt); put("doneAt", doneAt)
        put("kind", kind); put("poste", poste)
    }

    companion object {
        private fun JSONObject.str(k: String): String? = if (isNull(k)) null else optString(k).takeIf { has(k) }
        fun fromJson(o: JSONObject) = Item(
            id = o.getString("id"), uri = o.getString("uri"), name = o.optString("name", "video.mp4"),
            size = o.optLong("size"), mime = o.optString("mime", "video/mp4"), access = o.optString("access", "temporary"),
            status = o.optString("status", Status.PENDING), sent = o.optLong("sent"), error = o.str("error"),
            serverId = o.str("serverId"), path = o.str("path"), bucket = o.str("bucket"),
            ticket = o.str("ticket"), ticketAt = o.optLong("ticketAt"), token = o.str("token"), tokenAt = o.optLong("tokenAt"),
            uploadUrl = o.str("uploadUrl"), posterPath = o.str("posterPath"), metaDone = o.optBoolean("metaDone"),
            duration = if (o.has("duration") && !o.isNull("duration")) o.optDouble("duration") else null,
            width = if (o.has("width") && !o.isNull("width")) o.optInt("width") else null,
            height = if (o.has("height") && !o.isNull("height")) o.optInt("height") else null,
            attempts = o.optInt("attempts"), retryAt = o.optLong("retryAt"),
            addedAt = o.optLong("addedAt", System.currentTimeMillis()), doneAt = o.optLong("doneAt"),
            kind = o.optString("kind", "video"), poste = o.optString("poste", ""),
        )
        fun newId(): String = UUID.randomUUID().toString()
    }
}

object Status {
    const val PENDING = "pending"
    const val UPLOADING = "uploading"
    const val DONE = "done"
    const val DUPLICATE = "duplicate"
    const val ERROR = "error"
}

data class Summary(
    val total: Int, val finished: Int, val errors: Int, val pending: Int, val uploading: Int,
    val bytesTotal: Long, val bytesSent: Long,
) {
    val permille: Int get() = if (bytesTotal > 0) ((bytesSent * 1000) / bytesTotal).toInt().coerceIn(0, 1000) else 0
    val line: String get() = "$finished/$total · ${Fmt.bytes(bytesSent)} sur ${Fmt.bytes(bytesTotal)}"
}

object Fmt {
    fun bytes(n: Long): String = if (n >= 1_073_741_824L) String.format(java.util.Locale.FRANCE, "%.1f Go", n / 1_073_741_824.0)
        else "${maxOf(if (n > 0) 1 else 0, Math.round(n / 1_048_576.0).toInt())} Mo"
}

/** File d'envoi persistante (JSON écrit atomiquement dans le stockage privé de l'appli). */
object QueueStore {
    private val items = LinkedHashMap<String, Item>()
    private var file: AtomicFile? = null
    private val listeners = CopyOnWriteArrayList<() -> Unit>()
    private val main = Handler(Looper.getMainLooper())
    @Volatile private var posted = false

    @Synchronized
    fun init(ctx: Context) {
        if (file != null) return
        val f = AtomicFile(File(ctx.applicationContext.filesDir, "queue.json"))
        file = f
        try {
            val arr = JSONArray(String(f.readFully(), Charsets.UTF_8))
            for (i in 0 until arr.length()) {
                val it = Item.fromJson(arr.getJSONObject(i))
                // Nouveau processus : aucun envoi n'est réellement en cours.
                items[it.id] = if (it.status == Status.UPLOADING) it.copy(status = Status.PENDING) else it
            }
        } catch (e: Exception) { /* pas encore de file */ }
    }

    private fun save() {
        val f = file ?: return
        val arr = JSONArray()
        items.values.forEach { arr.put(it.toJson()) }
        var out: java.io.FileOutputStream? = null
        try {
            out = f.startWrite()
            out.write(arr.toString().toByteArray(Charsets.UTF_8))
            f.finishWrite(out)
        } catch (e: Exception) { if (out != null) f.failWrite(out) }
    }

    fun addListener(l: () -> Unit) { listeners.add(l) }
    fun removeListener(l: () -> Unit) { listeners.remove(l) }
    private fun changed() {
        if (posted) return
        posted = true
        main.postDelayed({ posted = false; listeners.forEach { it() } }, 250)
    }

    @Synchronized fun all(): List<Item> = items.values.toList()
    @Synchronized fun get(id: String): Item? = items[id]

    fun add(list: List<Item>) {
        synchronized(this) { list.forEach { items[it.id] = it }; save() }
        changed()
    }

    fun put(item: Item) {
        synchronized(this) { items[item.id] = item; save() }
        changed()
    }

    fun update(id: String, persist: Boolean = true, f: (Item) -> Item): Item? {
        val n = synchronized(this) {
            val cur = items[id] ?: return null
            val x = f(cur)
            items[id] = x
            if (persist) save()
            x
        }
        changed()
        return n
    }

    fun remove(ids: Collection<String>) {
        synchronized(this) { ids.forEach { items.remove(it) }; save() }
        changed()
    }

    /** Prend la prochaine vidéo à envoyer (la plus ancienne prête) et la marque « en cours ». */
    @Synchronized
    fun claimNext(): Item? {
        val now = System.currentTimeMillis()
        val next = items.values.filter { it.status == Status.PENDING && it.retryAt <= now }.minByOrNull { it.addedAt } ?: return null
        val n = next.copy(status = Status.UPLOADING)
        items[n.id] = n
        save()
        changed()
        return n
    }

    /** Délai avant la prochaine vidéo en attente d'un nouvel essai, ou null s'il n'y a plus rien à envoyer. */
    @Synchronized
    fun nextRetryWait(): Long? {
        val now = System.currentTimeMillis()
        return items.values.filter { it.status == Status.PENDING }.minOfOrNull { maxOf(0L, it.retryAt - now) }
    }

    @Synchronized fun hasPending() = items.values.any { it.status == Status.PENDING || it.status == Status.UPLOADING }

    fun resetStale() {
        synchronized(this) {
            items.replaceAll { _, v -> if (v.status == Status.UPLOADING) v.copy(status = Status.PENDING) else v }
            save()
        }
        changed()
    }

    @Synchronized
    fun summary(): Summary {
        val list = items.values
        val counted = list.filter { it.status != Status.DUPLICATE }
        return Summary(
            total = list.size,
            finished = list.count { it.finished },
            errors = list.count { it.status == Status.ERROR },
            pending = list.count { it.status == Status.PENDING },
            uploading = list.count { it.status == Status.UPLOADING },
            bytesTotal = counted.sumOf { it.size },
            bytesSent = counted.sumOf { if (it.status == Status.DONE) it.size else minOf(it.sent, it.size) },
        )
    }
}

package fr.neodrive.studio

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import android.provider.OpenableColumns
import java.io.ByteArrayOutputStream
import java.io.Closeable
import java.io.InputStream
import java.nio.ByteBuffer
import java.nio.channels.FileChannel

/** Vidéo illisible sur le téléphone (accès perdu, fichier supprimé ou vide) : erreur définitive pour ce fichier. */
class FileAccessException(message: String) : Exception(message)

object Media {
    data class Info(val uri: Uri, val name: String, val size: Long, val mime: String, val access: String)
    data class Meta(val duration: Double?, val width: Int?, val height: Int?, val jpeg: ByteArray?)

    fun videoPermission(): String =
        if (Build.VERSION.SDK_INT >= 33) Manifest.permission.READ_MEDIA_VIDEO else Manifest.permission.READ_EXTERNAL_STORAGE

    fun hasVideoPermission(ctx: Context) =
        ctx.checkSelfPermission(videoPermission()) == PackageManager.PERMISSION_GRANTED

    private fun guessMime(name: String): String = when (name.substringAfterLast('.', "").lowercase()) {
        "mov" -> "video/quicktime"
        "webm" -> "video/webm"
        "3gp" -> "video/3gpp"
        "mkv" -> "video/x-matroska"
        "avi" -> "video/x-msvideo"
        else -> "video/mp4"
    }

    /**
     * Nom, taille et accès durable d'une vidéo reçue (sélecteur ou partage).
     * 1. Autorisation persistante (sélecteur de fichiers) : relisible après redémarrage.
     * 2. Sinon, adresse MediaStore (content://media/…) lisible à tout moment grâce à la permission « vidéos ».
     * 3. Sinon (partage d'une autre appli, permission vidéos refusée) : accès temporaire, tant que l'appli n'est pas fermée.
     */
    fun describe(ctx: Context, uri: Uri): Info {
        val cr = ctx.contentResolver
        var name: String? = null
        var size = -1L
        try {
            cr.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { c ->
                if (c.moveToFirst()) {
                    val ni = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    val si = c.getColumnIndex(OpenableColumns.SIZE)
                    if (ni >= 0 && !c.isNull(ni)) name = c.getString(ni)
                    if (si >= 0 && !c.isNull(si)) size = c.getLong(si)
                }
            }
        } catch (e: Exception) { /* fournisseur sans colonnes : on lit la taille ci-dessous */ }
        try { cr.openFileDescriptor(uri, "r")?.use { if (it.statSize >= 0) size = it.statSize } } catch (e: Exception) { }
        val n = (name ?: uri.lastPathSegment?.substringAfterLast('/') ?: "video.mp4").take(140)
        val type = try { cr.getType(uri) } catch (e: Exception) { null }
        val mime = type?.takeIf { it.startsWith("video/") } ?: guessMime(n)

        var target = uri
        var access = "temporary"
        try {
            cr.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
            access = "persisted"
        } catch (e: Exception) { /* partage : pas d'autorisation durable */ }
        if (access == "temporary" && hasVideoPermission(ctx)) {
            if (uri.authority == MediaStore.AUTHORITY) access = "media"
            else findInMediaStore(ctx, n, size)?.let { target = it; access = "media" }
        }
        return Info(target, n, maxOf(size, 0L), mime, access)
    }

    /** Retrouve la même vidéo dans le MediaStore (même nom, même taille) : adresse relisible plus tard. */
    private fun findInMediaStore(ctx: Context, name: String, size: Long): Uri? {
        if (size <= 0) return null
        val base = MediaStore.Video.Media.EXTERNAL_CONTENT_URI
        return try {
            ctx.contentResolver.query(
                base, arrayOf(MediaStore.MediaColumns._ID),
                "${MediaStore.MediaColumns.DISPLAY_NAME}=? AND ${MediaStore.MediaColumns.SIZE}=?",
                arrayOf(name, size.toString()), null,
            )?.use { c -> if (c.moveToFirst()) ContentUris.withAppendedId(base, c.getLong(0)) else null }
                ?.takeIf { u -> try { ctx.contentResolver.openFileDescriptor(u, "r")?.use { true } ?: false } catch (e: Exception) { false } }
        } catch (e: Exception) { null }
    }

    fun release(ctx: Context, item: Item) {
        // CV copié dans l'appli : supprimé une fois envoyé (gardé en cas d'erreur, pour « Réessayer »).
        if (item.access == "copy") { if (item.finished) CvFiles.delete(item); return }
        if (item.access != "persisted") return
        try { ctx.contentResolver.releasePersistableUriPermission(Uri.parse(item.uri), Intent.FLAG_GRANT_READ_URI_PERMISSION) } catch (e: Exception) { }
    }

    /** Durée, dimensions (telles qu'affichées) et vignette JPEG ≈ 1 s, comme la page web. Tout est facultatif. */
    fun meta(ctx: Context, uri: Uri): Meta {
        val r = MediaMetadataRetriever()
        try {
            r.setDataSource(ctx, uri)
            val ms = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()
            var w = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull()
            var h = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull()
            val rot = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
            if (rot == 90 || rot == 270) { val t = w; w = h; h = t }
            val atUs = if (ms != null && ms > 0) minOf(1_000_000L, ms * 1000 / 3) else 1_000_000L
            val frame = try { r.getFrameAtTime(atUs, MediaMetadataRetriever.OPTION_CLOSEST_SYNC) ?: r.frameAtTime } catch (e: Exception) { null }
            val jpeg = frame?.let { bmp ->
                try {
                    val tw = 270
                    val th = minOf(600, maxOf(1, Math.round(tw.toDouble() * bmp.height / maxOf(1, bmp.width)).toInt()))
                    val small = Bitmap.createScaledBitmap(bmp, tw, th, true)
                    val out = ByteArrayOutputStream()
                    small.compress(Bitmap.CompressFormat.JPEG, 72, out)
                    if (small !== bmp) small.recycle()
                    bmp.recycle()
                    out.toByteArray()
                } catch (e: Exception) { null }
            }
            val dur = ms?.takeIf { it > 0 }?.let { Math.round(it / 10.0) / 100.0 }
            return Meta(dur, w?.takeIf { it > 0 }, h?.takeIf { it > 0 }, jpeg)
        } catch (e: Exception) {
            return Meta(null, null, null, null)
        } finally {
            try { r.release() } catch (e: Exception) { }
        }
    }
}

/** Lecture d'un morceau à une position donnée, en flux direct depuis la galerie (aucune copie du fichier). */
class ChunkReader(private val ctx: Context, private val uri: Uri) : Closeable {
    private var stream: ParcelFileDescriptor.AutoCloseInputStream? = null
    private var channel: FileChannel? = null
    private var seq: InputStream? = null
    private var seqPos = 0L
    /** Taille réelle du fichier (-1 si inconnue). */
    val length: Long

    init {
        val pfd = try { ctx.contentResolver.openFileDescriptor(uri, "r") } catch (e: SecurityException) {
            throw FileAccessException("Accès à la vidéo perdu : rechoisissez-la avec « Choisir des vidéos »")
        } catch (e: Exception) {
            throw FileAccessException("Vidéo introuvable sur le téléphone (supprimée ou déplacée ?)")
        } ?: throw FileAccessException("Vidéo introuvable sur le téléphone")
        length = pfd.statSize
        val s = ParcelFileDescriptor.AutoCloseInputStream(pfd)
        stream = s
        if (length >= 0) channel = try { s.channel } catch (e: Exception) { null }
    }

    /** Remplit buf[0, len) avec les octets à partir de `offset`. */
    fun read(offset: Long, buf: ByteArray, len: Int) {
        val ch = channel
        var got = 0
        try {
            if (ch != null) {
                while (got < len) {
                    val n = ch.read(ByteBuffer.wrap(buf, got, len - got), offset + got)
                    if (n < 0) break
                    got += n
                }
            } else {
                // Fournisseur sans accès direct : lecture séquentielle (on rouvre si on doit revenir en arrière).
                if (seq == null || offset < seqPos) {
                    seq?.close()
                    seq = ctx.contentResolver.openInputStream(uri) ?: throw FileAccessException("Vidéo illisible")
                    seqPos = 0
                }
                val s = seq!!
                while (seqPos < offset) {
                    val k = s.skip(offset - seqPos)
                    if (k <= 0) { if (s.read() < 0) break; seqPos++ } else seqPos += k
                }
                while (got < len) {
                    val n = s.read(buf, got, len - got)
                    if (n < 0) break
                    got += n
                }
                seqPos += got
            }
        } catch (e: FileAccessException) { throw e
        } catch (e: SecurityException) { throw FileAccessException("Accès à la vidéo perdu : rechoisissez-la avec « Choisir des vidéos »")
        } catch (e: java.io.IOException) { throw FileAccessException("Lecture de la vidéo impossible : ${e.message ?: ""}".trim()) }
        if (got < len) throw FileAccessException("Vidéo tronquée sur le téléphone (${offset + got} octets lisibles)")
    }

    override fun close() {
        try { seq?.close() } catch (e: Exception) { }
        try { stream?.close() } catch (e: Exception) { }
    }
}

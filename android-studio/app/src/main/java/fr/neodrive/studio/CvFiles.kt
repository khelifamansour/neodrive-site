package fr.neodrive.studio

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import java.io.File

/**
 * CV et ZIP de CV pour le recrutement : copiés tout de suite dans le stockage privé de l'appli
 * (un partage depuis Gmail, WhatsApp ou Fichiers ne donne qu'un accès temporaire), puis envoyés en arrière-plan.
 */
object CvFiles {
    const val MAX_CV = 20L * 1024 * 1024
    const val MAX_ZIP = 300L * 1024 * 1024
    private val EXT = Regex("\\.(pdf|docx?|jpe?g|png|webp|zip)$", RegexOption.IGNORE_CASE)
    val POSTES = listOf("" to "Choix automatique (l’IA choisit le poste)", "closer" to "Commercial(e) closer", "coordinateur" to "Coordinateur(trice) import / logistique", "social" to "Social media manager vidéo")
    fun posteLabel(p: String) = POSTES.firstOrNull { it.first == p }?.second?.substringBefore(" (") ?: "Choix automatique"

    fun mimeOf(name: String): String = when (name.substringAfterLast('.', "").lowercase()) {
        "pdf" -> "application/pdf"
        "doc" -> "application/msword"
        "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        "jpg", "jpeg" -> "image/jpeg"
        "png" -> "image/png"
        "webp" -> "image/webp"
        "zip" -> "application/zip"
        else -> "application/octet-stream"
    }

    private fun extFor(mime: String?): String? = when (mime?.lowercase()) {
        "application/pdf" -> "pdf"
        "application/msword" -> "doc"
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" -> "docx"
        "image/jpeg" -> "jpg"
        "image/png" -> "png"
        "image/webp" -> "webp"
        "application/zip", "application/x-zip-compressed" -> "zip"
        else -> null
    }

    /** Le fichier partagé ressemble-t-il à un CV (ou à un ZIP de CV) ? */
    fun accepts(ctx: Context, uri: Uri): Boolean {
        val type = try { ctx.contentResolver.getType(uri) } catch (e: Exception) { null }
        if (extFor(type) != null || type?.startsWith("image/") == true) return true
        return EXT.containsMatchIn(displayName(ctx, uri) ?: uri.lastPathSegment ?: "")
    }

    private fun displayName(ctx: Context, uri: Uri): String? = try {
        ctx.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst() && !c.isNull(0)) c.getString(0) else null
        }
    } catch (e: Exception) { null }

    private fun dir(ctx: Context) = File(ctx.applicationContext.filesDir, "cv").apply { mkdirs() }

    /** Copie le fichier dans l'appli et renvoie l'élément de file d'envoi (erreur lisible si format ou taille refusés). */
    fun copy(ctx: Context, uri: Uri, poste: String): Item {
        val type = try { ctx.contentResolver.getType(uri) } catch (e: Exception) { null }
        var name = (displayName(ctx, uri) ?: uri.lastPathSegment?.substringAfterLast('/') ?: "cv").replace(Regex("[\\\\/:*?\"<>|\\r\\n]"), "_").take(120)
        if (!EXT.containsMatchIn(name)) extFor(type)?.let { name = "$name.$it" } ?: run { if (type?.startsWith("image/") == true) name = "$name.jpg" }
        val id = Item.newId()
        fun err(msg: String) = Item(id = id, uri = uri.toString(), name = name, size = 0, mime = mimeOf(name), access = "temporary", status = Status.ERROR, error = msg, kind = "cv", poste = poste)
        if (!EXT.containsMatchIn(name)) return err("Format non pris en charge (PDF, Word, photo ou ZIP)")
        val zip = name.lowercase().endsWith(".zip")
        val max = if (zip) MAX_ZIP else MAX_CV
        val f = File(dir(ctx), "$id-${name.replace(Regex("[^\\w.-]+"), "_")}")
        try {
            val input = ctx.contentResolver.openInputStream(uri) ?: return err("Fichier illisible")
            var total = 0L
            input.use { inp -> f.outputStream().use { out ->
                val buf = ByteArray(64 * 1024)
                while (true) {
                    val n = inp.read(buf); if (n < 0) break
                    total += n
                    if (total > max) { f.delete(); return err("Fichier trop lourd (${max / 1048576} Mo maximum)") }
                    out.write(buf, 0, n)
                }
            } }
            if (total == 0L) { f.delete(); return err("Fichier vide") }
            return Item(id = id, uri = Uri.fromFile(f).toString(), name = name, size = total, mime = mimeOf(name), access = "copy", kind = "cv", poste = poste)
        } catch (e: Exception) {
            f.delete()
            return err("Lecture impossible : ${e.message ?: e.javaClass.simpleName}")
        }
    }

    fun delete(item: Item) {
        if (item.access != "copy") return
        try { Uri.parse(item.uri).path?.let { File(it).delete() } } catch (e: Exception) { }
    }
}

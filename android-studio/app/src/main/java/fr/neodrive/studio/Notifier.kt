package fr.neodrive.studio

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat

object Notifier {
    const val CH_PROGRESS = "uploads"
    const val CH_DONE = "uploads_done"
    const val ID_PROGRESS = 1001
    const val ID_DONE = 1002

    fun createChannels(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        nm.createNotificationChannel(NotificationChannel(CH_PROGRESS, "Envoi des vidéos", NotificationManager.IMPORTANCE_LOW).apply {
            description = "Avancement de l’envoi en arrière-plan"
            setShowBadge(false)
        })
        nm.createNotificationChannel(NotificationChannel(CH_DONE, "Fin d’envoi", NotificationManager.IMPORTANCE_DEFAULT).apply {
            description = "Envoi terminé ou problème à régler"
        })
    }

    fun canNotify(ctx: Context) = Build.VERSION.SDK_INT < 33 ||
        ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    private fun openApp(ctx: Context): PendingIntent = PendingIntent.getActivity(
        ctx, 0, Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    fun progress(ctx: Context, state: String? = null): Notification {
        val s = QueueStore.summary()
        val text = s.line + (if (s.errors > 0) " · ${s.errors} erreur(s)" else "")
        return NotificationCompat.Builder(ctx, CH_PROGRESS)
            .setSmallIcon(R.drawable.ic_stat_upload)
            .setContentTitle(state ?: "Envoi des vidéos NeoDrive")
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setProgress(1000, s.permille, s.total == 0)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setContentIntent(openApp(ctx))
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .build()
    }

    fun update(ctx: Context, n: Notification) {
        if (!canNotify(ctx)) return
        try { ctx.getSystemService(NotificationManager::class.java)?.notify(ID_PROGRESS, n) } catch (e: Exception) { }
    }

    fun finished(ctx: Context, title: String, text: String) {
        if (!canNotify(ctx)) return
        val n = NotificationCompat.Builder(ctx, CH_DONE)
            .setSmallIcon(R.drawable.ic_stat_upload)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setAutoCancel(true)
            .setContentIntent(openApp(ctx))
            .build()
        try { ctx.getSystemService(NotificationManager::class.java)?.notify(ID_DONE, n) } catch (e: Exception) { }
    }
}

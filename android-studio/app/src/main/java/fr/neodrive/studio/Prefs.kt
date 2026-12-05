package fr.neodrive.studio

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/** Code d'accès chiffré (EncryptedSharedPreferences, clé dans le Keystore Android) et réglages simples. Le code n'est jamais journalisé. */
object Prefs {
    private const val SECURE = "nd_secure"
    private const val PLAIN = "nd_prefs"

    @Volatile private var secure: SharedPreferences? = null

    private fun create(ctx: Context): SharedPreferences {
        val key = MasterKey.Builder(ctx).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build()
        return EncryptedSharedPreferences.create(
            ctx, SECURE, key,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
        )
    }

    private fun secure(ctx: Context): SharedPreferences {
        secure?.let { return it }
        synchronized(this) {
            secure?.let { return it }
            val app = ctx.applicationContext
            // Fichier illisible (clé du Keystore perdue) : on repart de zéro, le code sera redemandé.
            val p = try { create(app) } catch (e: Exception) { app.deleteSharedPreferences(SECURE); create(app) }
            secure = p
            return p
        }
    }

    fun passcode(ctx: Context): String? =
        try { secure(ctx).getString("passcode", null)?.takeIf { it.isNotEmpty() } } catch (e: Exception) { null }

    fun setPasscode(ctx: Context, v: String?) {
        val e = secure(ctx).edit()
        if (v.isNullOrEmpty()) e.remove("passcode") else e.putString("passcode", v)
        e.apply()
    }

    private fun plain(ctx: Context) = ctx.applicationContext.getSharedPreferences(PLAIN, Context.MODE_PRIVATE)
    fun wifiOnly(ctx: Context) = plain(ctx).getBoolean("wifi_only", false)
    fun setWifiOnly(ctx: Context, v: Boolean) = plain(ctx).edit().putBoolean("wifi_only", v).apply()
    fun flag(ctx: Context, name: String) = plain(ctx).getBoolean(name, false)
    fun setFlag(ctx: Context, name: String, v: Boolean = true) = plain(ctx).edit().putBoolean(name, v).apply()
}

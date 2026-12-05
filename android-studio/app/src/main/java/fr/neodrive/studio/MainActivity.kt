package fr.neodrive.studio

import android.Manifest
import android.app.AlertDialog
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Parcelable
import android.os.PowerManager
import android.provider.MediaStore
import android.provider.Settings
import android.view.KeyEvent
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.BaseAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.ListView
import android.widget.ProgressBar
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import android.widget.LinearLayout
import androidx.activity.ComponentActivity
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.work.ExistingWorkPolicy
import fr.neodrive.studio.shell.Home
import fr.neodrive.studio.shell.Shell
import fr.neodrive.studio.shell.WebActivity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.IOException

/**
 * NeoDrive Pilotage (ex-Studio) : onglets Accueil (tuiles → pages du site dans l'appli), Envois (vidéos et CV en arrière-plan), Actualités (bientôt).
 * applicationId inchangé (fr.neodrive.studio) : mise à jour par-dessus l'ancienne appli.
 */
class MainActivity : ComponentActivity() {
    companion object {
        private const val REQ_PICK = 10
        private const val REQ_PERMS = 11
        private const val REQ_PICK_CV = 12
        private val CV_MIMES = arrayOf(
            "application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "image/*", "application/zip", "application/x-zip-compressed",
        )
    }

    private val scope = MainScope()
    private lateinit var login: View
    private lateinit var list: ListView
    private lateinit var header: View
    private val adapter = ItemsAdapter()
    private val listener: () -> Unit = { refresh() }
    private var tab = "home"

    /** Galerie : sélecteur de photos Android (vidéos seulement). */
    private val pickVideos = registerForActivityResult(ActivityResultContracts.PickMultipleVisualMedia()) { uris -> if (uris.isNotEmpty()) addUris(uris) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        QueueStore.init(this)
        setContentView(R.layout.activity_main)
        login = findViewById(R.id.login)
        list = findViewById(R.id.list)
        header = LayoutInflater.from(this).inflate(R.layout.header, list, false)
        list.addHeaderView(header, null, false)
        list.adapter = adapter
        bindLogin()
        bindHeader()
        bindTabs()
        tab = savedInstanceState?.getString("tab") ?: "home"
        showScreen()
        if (savedInstanceState == null) handleShare(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleShare(intent)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putString("tab", tab)
    }

    override fun onStart() {
        super.onStart()
        QueueStore.addListener(listener)
        refresh()
    }

    override fun onStop() {
        QueueStore.removeListener(listener)
        super.onStop()
    }

    override fun onResume() {
        super.onResume()
        refreshCards()
        kick()
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }

    /** Relance l'envoi s'il reste des vidéos (au premier plan, Android autorise toujours le service d'envoi). */
    private fun kick() {
        if (Prefs.passcode(this) == null || !QueueStore.hasPending()) return
        val running = QueueStore.all().any { it.status == Status.UPLOADING }
        Uploader.start(this, if (running) ExistingWorkPolicy.KEEP else ExistingWorkPolicy.REPLACE)
    }

    // ───────── écran de connexion ─────────
    private fun showScreen() {
        val authed = Prefs.passcode(this) != null
        login.visibility = if (authed) View.GONE else View.VISIBLE
        findViewById<View>(R.id.tabs).visibility = if (authed) View.VISIBLE else View.GONE
        findViewById<View>(R.id.home).visibility = if (authed && tab == "home") View.VISIBLE else View.GONE
        list.visibility = if (authed && tab == "send") View.VISIBLE else View.GONE
        findViewById<View>(R.id.news).visibility = if (authed && tab == "news") View.VISIBLE else View.GONE
        for ((id, t) in listOf(R.id.tab_home to "home", R.id.tab_send to "send", R.id.tab_news to "news")) {
            findViewById<TextView>(id).apply {
                setTextColor(getColor(if (t == tab) R.color.orange else R.color.muted))
                setTypeface(null, if (t == tab) android.graphics.Typeface.BOLD else android.graphics.Typeface.NORMAL)
            }
        }
    }

    private fun showTab(t: String) { tab = t; showScreen(); if (t == "send") refresh() }

    // ───────── onglets et accueil ─────────
    private fun bindTabs() {
        findViewById<View>(R.id.tab_home).setOnClickListener { showTab("home") }
        findViewById<View>(R.id.tab_send).setOnClickListener { showTab("send") }
        findViewById<View>(R.id.tab_news).setOnClickListener { showTab("news") }
        findViewById<View>(R.id.news_day).setOnClickListener { WebActivity.open(this, "/tableau-de-bord", "Ma journée") }
        Home.build(
            this, findViewById<LinearLayout>(R.id.home_box), getString(R.string.app_name),
            "Tout NeoDrive dans l’appli. Les pages s’ouvrent déjà connectées (code d’accès).",
            listOf(
                Home.Action("🎞️", "Envoyer des vidéos", "Galerie → bibliothèque, en arrière-plan.") { showTab("send"); pick() },
                Home.Action("📄", "Importer des CV", "PDF, Word, photos ou ZIP → recrutement.") { showTab("send"); pickCv() },
            ),
            Shell.GROUPS,
        ) { t -> WebActivity.open(this, t.path, t.title) }
    }

    private fun bindLogin() {
        val input = findViewById<EditText>(R.id.passcode)
        val btn = findViewById<Button>(R.id.login_btn)
        val err = findViewById<TextView>(R.id.login_err)
        val go = {
            val code = input.text.toString().trim()
            if (code.isEmpty()) { err.text = "Entrez le code d’accès."; err.visibility = View.VISIBLE }
            else {
                btn.isEnabled = false; btn.text = "Vérification…"; err.visibility = View.GONE
                scope.launch {
                    val problem = try {
                        withContext(Dispatchers.IO) { Api(code).post(JSONObject().put("action", "ping")) }
                        null
                    } catch (e: ApiException) {
                        // 400 « Action inconnue » = code accepté (serveur sans l'action ping).
                        if (e.status == 401) "Code incorrect." else if (e.status == 400) null else e.message
                    } catch (e: IOException) {
                        "Pas de connexion Internet. Réessayez."
                    } catch (e: Exception) {
                        e.message ?: "Erreur"
                    }
                    btn.isEnabled = true; btn.text = "Entrer"
                    if (problem != null) { err.text = problem; err.visibility = View.VISIBLE; return@launch }
                    Prefs.setPasscode(this@MainActivity, code)
                    input.setText("")
                    (getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager)?.hideSoftInputFromWindow(input.windowToken, 0)
                    showScreen()
                    askPermissions()
                    kick()
                    refresh()
                }
            }
        }
        btn.setOnClickListener { go() }
        input.setOnEditorActionListener { _, actionId, event ->
            if (actionId == EditorInfo.IME_ACTION_DONE || event?.keyCode == KeyEvent.KEYCODE_ENTER) { go(); true } else false
        }
    }

    // ───────── en-tête : autorisations, choix, réglages ─────────
    private fun bindHeader() {
        header.findViewById<View>(R.id.logout).setOnClickListener {
            AlertDialog.Builder(this).setTitle("Changer de code ?")
                .setMessage("Le code d’accès enregistré sera effacé. Les vidéos en attente restent dans la liste.")
                .setPositiveButton("Effacer le code") { _, _ -> Prefs.setPasscode(this, null); WebActivity.clearData(); showScreen() }
                .setNegativeButton("Annuler", null).show()
        }
        header.findViewById<View>(R.id.pick_btn).setOnClickListener { pick() }
        header.findViewById<View>(R.id.cv_btn).setOnClickListener { pickCv() }
        header.findViewById<View>(R.id.notif_btn).setOnClickListener {
            if (Build.VERSION.SDK_INT >= 33 && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS) && Prefs.flag(this, "asked_notif")) openAppSettings()
            else if (Build.VERSION.SDK_INT >= 33) { Prefs.setFlag(this, "asked_notif"); requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_PERMS) }
        }
        header.findViewById<View>(R.id.media_btn).setOnClickListener {
            val p = Media.videoPermission()
            if (!shouldShowRequestPermissionRationale(p) && Prefs.flag(this, "asked_media")) openAppSettings()
            else { Prefs.setFlag(this, "asked_media"); requestPermissions(arrayOf(p), REQ_PERMS) }
        }
        header.findViewById<View>(R.id.battery_btn).setOnClickListener { askBattery() }
        header.findViewById<View>(R.id.xiaomi_btn).setOnClickListener { openAutostart() }
        header.findViewById<View>(R.id.xiaomi_ok).setOnClickListener { Prefs.setFlag(this, "xiaomi_ok"); refreshCards() }
        val wifi = header.findViewById<Switch>(R.id.wifi_switch)
        wifi.isChecked = Prefs.wifiOnly(this)
        wifi.setOnCheckedChangeListener { _, on ->
            Prefs.setWifiOnly(this, on)
            if (QueueStore.hasPending()) Uploader.start(this, ExistingWorkPolicy.REPLACE)
            refresh()
        }
        header.findViewById<View>(R.id.retry_all).setOnClickListener {
            val ids = QueueStore.all().filter { it.status == Status.ERROR }.map { it.id }
            ids.forEach { id -> QueueStore.update(id) { it.copy(status = Status.PENDING, error = null, attempts = 0, retryAt = 0) } }
            if (ids.isNotEmpty()) Uploader.start(this)
        }
        header.findViewById<View>(R.id.clear_done).setOnClickListener {
            QueueStore.remove(QueueStore.all().filter { it.finished }.map { it.id })
        }
    }

    private fun askPermissions() {
        val want = mutableListOf<String>()
        if (Build.VERSION.SDK_INT >= 33 && !Notifier.canNotify(this)) { want += Manifest.permission.POST_NOTIFICATIONS; Prefs.setFlag(this, "asked_notif") }
        if (!Media.hasVideoPermission(this)) { want += Media.videoPermission(); Prefs.setFlag(this, "asked_media") }
        if (want.isNotEmpty()) requestPermissions(want.toTypedArray(), REQ_PERMS)
        else if (!batteryOk()) askBattery()
    }

    @Deprecated("Activity API")
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        refreshCards()
        if (Media.hasVideoPermission(this)) upgradeTemporary()
        // Notifications autorisées : le service d'envoi peut maintenant s'afficher.
        kick()
        if (requestCode == REQ_PERMS && !batteryOk() && !Prefs.flag(this, "asked_battery")) askBattery()
    }

    /** Accès vidéos accordé après coup : les vidéos partagées « temporaires » passent sur leur adresse MediaStore durable. */
    private fun upgradeTemporary() {
        val temp = QueueStore.all().filter { it.access == "temporary" && !it.finished && it.status != Status.UPLOADING }
        if (temp.isEmpty()) return
        scope.launch(Dispatchers.IO) {
            for (t in temp) {
                val info = try { Media.describe(this@MainActivity, Uri.parse(t.uri)) } catch (e: Exception) { null } ?: continue
                if (info.access != "temporary" && info.size == t.size) QueueStore.update(t.id) { it.copy(uri = info.uri.toString(), access = info.access) }
            }
        }
    }

    private fun batteryOk(): Boolean = (getSystemService(Context.POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(packageName)

    private fun askBattery() {
        Prefs.setFlag(this, "asked_battery")
        AlertDialog.Builder(this)
            .setTitle("Envoi écran éteint")
            .setMessage("Pour que le téléphone ne mette pas l’envoi en pause quand l’écran est éteint ou que vous utilisez une autre appli, autorisez NeoDrive Studio à ignorer l’optimisation de la batterie.\n\nÀ l’écran suivant, choisissez « Autoriser ».")
            .setPositiveButton("Continuer") { _, _ ->
                try {
                    startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
                } catch (e: Exception) {
                    try { startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) } catch (e2: Exception) { openAppSettings() }
                }
            }
            .setNegativeButton("Plus tard", null).show()
    }

    private val isXiaomi: Boolean
        get() = listOf(Build.MANUFACTURER, Build.BRAND).any { Regex("xiaomi|redmi|poco", RegexOption.IGNORE_CASE).containsMatchIn(it ?: "") }

    /** Réglage « Démarrage automatique » de MIUI / HyperOS, sinon la fiche de l'appli. */
    private fun openAutostart() {
        val tries = listOf(
            Intent().setComponent(ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity")),
            Intent("miui.intent.action.OP_AUTO_START").addCategory(Intent.CATEGORY_DEFAULT),
        )
        for (i in tries) {
            try { startActivity(i); return } catch (e: Exception) { }
        }
        openAppSettings()
    }

    private fun openAppSettings() {
        try { startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))) } catch (e: Exception) { }
    }

    private fun refreshCards() {
        if (!::header.isInitialized) return
        header.findViewById<View>(R.id.notif_card).visibility = if (Notifier.canNotify(this)) View.GONE else View.VISIBLE
        header.findViewById<View>(R.id.media_card).visibility = if (Media.hasVideoPermission(this)) View.GONE else View.VISIBLE
        header.findViewById<View>(R.id.battery_card).visibility = if (batteryOk()) View.GONE else View.VISIBLE
        header.findViewById<View>(R.id.xiaomi_card).visibility = if (isXiaomi && !Prefs.flag(this, "xiaomi_ok")) View.VISIBLE else View.GONE
    }

    // ───────── ajout de vidéos (galerie) ─────────
    /**
     * Sélecteur de photos Android (galerie, vidéos seulement) ; sinon la galerie classique (ACTION_PICK sur MediaStore).
     * L'accès durable est pris dans Media.describe (autorisation persistante, ou adresse MediaStore).
     */
    private fun pick() {
        if (ActivityResultContracts.PickVisualMedia.isPhotoPickerAvailable(this)) {
            try { pickVideos.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.VideoOnly)); return } catch (e: Exception) { }
        }
        val gallery = Intent(Intent.ACTION_PICK)
            .setDataAndType(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, "video/*")
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        try { startActivityForResult(gallery, REQ_PICK); return } catch (e: Exception) { }
        val docs = Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("video/*")
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
        try { startActivityForResult(docs, REQ_PICK) } catch (e: Exception) { toast("Galerie indisponible") }
    }

    // ───────── recrutement : CV et ZIP de CV ─────────
    private fun pickCv() {
        val i = Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("*/*")
            .putExtra(Intent.EXTRA_MIME_TYPES, CV_MIMES)
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        try { startActivityForResult(i, REQ_PICK_CV) } catch (e: Exception) { toast("Sélecteur de fichiers indisponible") }
    }

    /** Poste des CV reçus (ou choix automatique par l'IA), puis copie dans l'appli et envoi en arrière-plan. */
    private fun askPoste(uris: List<Uri>) {
        if (uris.isEmpty()) return
        val labels = CvFiles.POSTES.map { it.second }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("${uris.size} CV pour quel poste ?")
            .setItems(labels) { _, which -> addCvs(uris, CvFiles.POSTES[which].first) }
            .setNegativeButton("Annuler", null)
            .show()
    }

    private fun addCvs(uris: List<Uri>, poste: String) {
        toast("Ajout de ${uris.size} CV…")
        scope.launch {
            val items = withContext(Dispatchers.IO) { uris.map { u -> CvFiles.copy(this@MainActivity, u, poste) } }
            val existing = QueueStore.all().filter { it.isCv && !it.finished }
            val add = items.filter { n -> n.status == Status.ERROR || existing.none { it.name == n.name && it.size == n.size } }
            items.filter { it !in add }.forEach { CvFiles.delete(it) }
            QueueStore.add(add)
            val ok = add.count { it.status == Status.PENDING }
            val bad = add.size - ok
            toast(buildString {
                append(if (ok > 0) "$ok CV ajouté(s) à l’envoi" else "Aucun nouveau CV")
                if (bad > 0) append(" · $bad refusé(s)")
                if (items.size > add.size) append(" · ${items.size - add.size} déjà dans la liste")
            })
            if (Prefs.passcode(this@MainActivity) == null) toast("Entrez le code d’accès pour lancer l’envoi")
            else if (ok > 0 || QueueStore.hasPending()) Uploader.start(this@MainActivity)
            refresh()
        }
    }

    @Deprecated("Activity API")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if ((requestCode != REQ_PICK && requestCode != REQ_PICK_CV) || resultCode != RESULT_OK || data == null) return
        val uris = mutableListOf<Uri>()
        data.clipData?.let { c -> for (k in 0 until c.itemCount) c.getItemAt(k).uri?.let { uris += it } }
        data.data?.let { if (it !in uris) uris += it }
        if (requestCode == REQ_PICK_CV) askPoste(uris) else addUris(uris)
    }

    @Suppress("DEPRECATION")
    private fun handleShare(intent: Intent?) {
        if (intent == null) return
        val uris = mutableListOf<Uri>()
        when (intent.action) {
            Intent.ACTION_SEND -> (intent.getParcelableExtra<Parcelable>(Intent.EXTRA_STREAM) as? Uri)?.let { uris += it }
            Intent.ACTION_SEND_MULTIPLE -> intent.getParcelableArrayListExtra<Parcelable>(Intent.EXTRA_STREAM)?.forEach { p -> (p as? Uri)?.let { uris += it } }
            else -> return
        }
        intent.clipData?.let { c -> for (k in 0 until c.itemCount) c.getItemAt(k).uri?.let { if (it !in uris) uris += it } }
        // Traité une seule fois (pas de nouvel ajout en tournant l'écran).
        setIntent(Intent(this, MainActivity::class.java))
        if (uris.isEmpty()) { toast("Aucun fichier reçu"); return }
        showTab("send")
        // Vidéos → bibliothèque (comme avant) ; PDF, Word, photos, ZIP → CV du recrutement.
        val videos = mutableListOf<Uri>(); val cvs = mutableListOf<Uri>()
        for (u in uris) {
            val type = try { contentResolver.getType(u) } catch (e: Exception) { null }
            if (type == null || type.startsWith("video/")) videos += u
            else if (CvFiles.accepts(this, u)) cvs += u
            else videos += u
        }
        if (videos.isNotEmpty()) addUris(videos)
        if (cvs.isNotEmpty()) askPoste(cvs)
    }

    /** Ajoute à la file (lecture du nom/taille et prise d'accès durable en tâche de fond, tant que l'autorisation du partage est valable). */
    private fun addUris(uris: List<Uri>) {
        if (uris.isEmpty()) return
        toast("Ajout de ${uris.size} vidéo(s)…")
        scope.launch {
            val infos = withContext(Dispatchers.IO) {
                uris.mapNotNull { u -> try { Media.describe(this@MainActivity, u) } catch (e: Exception) { null } }
            }
            val existing = QueueStore.all()
            val add = mutableListOf<Item>()
            var skipped = 0
            for (info in infos) {
                if (!info.mime.startsWith("video/")) { skipped++; continue }
                val same = existing.firstOrNull { it.name == info.name && it.size == info.size } ?: add.firstOrNull { it.name == info.name && it.size == info.size }
                if (same != null) {
                    if (same.status == Status.ERROR && same in existing) {
                        // Vidéo en erreur rechoisie : nouvelle adresse, l'envoi reprend où il s'était arrêté.
                        QueueStore.update(same.id) { it.copy(uri = info.uri.toString(), access = info.access, status = Status.PENDING, error = null, attempts = 0, retryAt = 0) }
                    } else skipped++
                    continue
                }
                add += if (info.size <= 0) Item(id = Item.newId(), uri = info.uri.toString(), name = info.name, size = 0, mime = info.mime, access = info.access,
                    status = Status.ERROR, error = "Fichier vide sur le téléphone (ouvrez-le une fois dans la galerie puis rechoisissez-le)")
                else Item(id = Item.newId(), uri = info.uri.toString(), name = info.name, size = info.size, mime = info.mime, access = info.access)
            }
            QueueStore.add(add)
            val n = add.count { it.status == Status.PENDING }
            toast(buildString {
                append(if (n > 0) "$n vidéo(s) ajoutée(s) à l’envoi" else "Aucune nouvelle vidéo")
                if (skipped > 0) append(" · $skipped déjà dans la liste")
                if (infos.size < uris.size) append(" · ${uris.size - infos.size} illisible(s)")
            })
            if (Prefs.passcode(this@MainActivity) == null) toast("Entrez le code d’accès pour lancer l’envoi")
            else if (n > 0 || QueueStore.hasPending()) Uploader.start(this@MainActivity)
            refresh()
        }
    }

    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_LONG).show()

    // ───────── affichage ─────────
    private fun refresh() {
        if (!::header.isInitialized) return
        val all = QueueStore.all()
        val s = QueueStore.summary()
        header.findViewById<View>(R.id.summary).visibility = if (all.isEmpty()) View.GONE else View.VISIBLE
        header.findViewById<View>(R.id.empty).visibility = if (all.isEmpty()) View.VISIBLE else View.GONE
        header.findViewById<TextView>(R.id.summary_count).text = s.line
        header.findViewById<ProgressBar>(R.id.summary_bar).progress = s.permille
        val authed = Prefs.passcode(this) != null
        header.findViewById<TextView>(R.id.summary_state).text = when {
            !authed -> "Entrez le code d’accès pour envoyer."
            s.uploading > 0 -> "Envoi en cours… Vous pouvez éteindre l’écran ou utiliser une autre appli."
            s.pending > 0 && Prefs.wifiOnly(this) -> "En attente du Wi-Fi (option « Wi-Fi uniquement »)."
            s.pending > 0 -> "En attente du réseau ou d’un nouvel essai…"
            s.errors > 0 -> "Terminé, avec ${s.errors} erreur(s) : touchez « Réessayer »."
            else -> "✅ Tout est envoyé. L’analyse se fait automatiquement sur le site."
        }
        header.findViewById<View>(R.id.retry_all).visibility = if (s.errors > 0) View.VISIBLE else View.GONE
        header.findViewById<View>(R.id.clear_done).visibility = if (s.finished > 0) View.VISIBLE else View.GONE
        val temp = all.count { it.access == "temporary" && !it.finished && it.status != Status.ERROR }
        header.findViewById<TextView>(R.id.temp_warn).apply {
            visibility = if (temp > 0) View.VISIBLE else View.GONE
            text = "⚠️ $temp vidéo(s) partagée(s) ne restent lisibles que tant que l’appli n’est pas fermée (accès aux vidéos non autorisé). Ne balayez pas l’appli, ou autorisez l’accès aux vidéos puis repartagez-les."
        }
        val order = mapOf(Status.UPLOADING to 0, Status.ERROR to 1, Status.PENDING to 2, Status.DONE to 3, Status.DUPLICATE to 3)
        adapter.items = all.sortedWith(compareBy<Item>({ order[it.status] ?: 4 }, { if (it.finished) -it.doneAt else it.addedAt }))
        adapter.notifyDataSetChanged()
    }

    private inner class ItemsAdapter : BaseAdapter() {
        var items: List<Item> = emptyList()
        override fun getCount() = items.size
        override fun getItem(position: Int) = items[position]
        override fun getItemId(position: Int) = items[position].id.hashCode().toLong()

        override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
            val v = convertView ?: LayoutInflater.from(parent.context).inflate(R.layout.row_item, parent, false)
            val it = items[position]
            val pct = if (it.size > 0) (it.sent * 100 / it.size).toInt().coerceIn(0, 100) else 0
            v.findViewById<TextView>(R.id.name).text = it.name
            val detail = v.findViewById<TextView>(R.id.detail)
            detail.text = (if (it.isCv) "📄 ${if (it.name.lowercase().endsWith(".zip")) "ZIP de CV" else "CV"} · ${CvFiles.posteLabel(it.poste)} · " else "") + "${Fmt.bytes(it.size)} · " + when (it.status) {
                Status.UPLOADING -> "$pct %"
                Status.PENDING -> it.error ?: if (it.sent > 0) "en attente ($pct % déjà envoyés)" else "en attente"
                Status.DONE -> if (it.isCv) "✅ envoyé : noté par l’IA sur le site" else "✅ envoyée"
                Status.DUPLICATE -> "✅ déjà dans la bibliothèque"
                else -> "❌ ${it.error ?: "erreur"}"
            }
            detail.setTextColor(getColor(when (it.status) {
                Status.ERROR -> R.color.err
                Status.DONE, Status.DUPLICATE -> R.color.ok
                else -> R.color.muted
            }))
            v.findViewById<ProgressBar>(R.id.bar).apply {
                visibility = if (it.status == Status.UPLOADING) View.VISIBLE else View.GONE
                progress = if (it.size > 0) (it.sent * 1000 / it.size).toInt().coerceIn(0, 1000) else 0
            }
            v.findViewById<Button>(R.id.retry).apply {
                visibility = if (it.status == Status.ERROR) View.VISIBLE else View.GONE
                setOnClickListener { _ ->
                    QueueStore.update(it.id) { x -> x.copy(status = Status.PENDING, error = null, attempts = 0, retryAt = 0) }
                    Uploader.start(this@MainActivity)
                }
            }
            v.findViewById<View>(R.id.remove).apply {
                visibility = if (it.status == Status.UPLOADING) View.INVISIBLE else View.VISIBLE
                setOnClickListener { _ ->
                    if (it.finished) { QueueStore.remove(listOf(it.id)); return@setOnClickListener }
                    AlertDialog.Builder(this@MainActivity).setTitle(if (it.isCv) "Retirer ce fichier ?" else "Retirer cette vidéo ?")
                        .setMessage("« ${it.name} » ne sera pas envoyée.")
                        .setPositiveButton("Retirer") { _, _ -> Media.release(this@MainActivity, it); CvFiles.delete(it); QueueStore.remove(listOf(it.id)) }
                        .setNegativeButton("Annuler", null).show()
                }
            }
            return v
        }
    }
}

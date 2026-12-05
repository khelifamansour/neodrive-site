package fr.neodrive.studio.shell

import android.Manifest
import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.View
import android.webkit.CookieManager
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import fr.neodrive.studio.BuildConfig
import fr.neodrive.studio.Prefs
import fr.neodrive.studio.R
import org.json.JSONObject
import java.io.File

/**
 * Une page du site dans l'appli (WebView) : code d'accès injecté pour easydrive-auto.fr UNIQUEMENT,
 * envoi de fichiers, téléchargements, retour arrière, tirer pour actualiser. Les liens d'autres sites s'ouvrent hors de l'appli.
 */
class WebActivity : ComponentActivity() {
    companion object {
        private const val EXTRA_PATH = "path"
        private const val EXTRA_TITLE = "title"

        fun open(ctx: Context, path: String, title: String) {
            if (path.startsWith("http") && !Shell.isOwnHost(Uri.parse(path).host)) {
                try { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(path))) } catch (e: Exception) { }
                return
            }
            ctx.startActivity(Intent(ctx, WebActivity::class.java).putExtra(EXTRA_PATH, path).putExtra(EXTRA_TITLE, title))
        }

        /** Efface sessions et données des pages (changement de code). */
        fun clearData() {
            try { android.webkit.WebStorage.getInstance().deleteAllData() } catch (e: Exception) { }
            try { CookieManager.getInstance().removeAllCookies(null); CookieManager.getInstance().flush() } catch (e: Exception) { }
        }

        private val ORIGINS = Shell.HOSTS.map { "https://$it" }.toSet()
    }

    private lateinit var web: WebView
    private lateinit var swipe: SwipeRefreshLayout
    private lateinit var progress: ProgressBar
    private lateinit var title: TextView
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var docStart = false

    private val chooser = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val cb = fileCallback ?: return@registerForActivityResult
        fileCallback = null
        val out = mutableListOf<Uri>()
        if (r.resultCode == RESULT_OK) {
            r.data?.clipData?.let { c -> for (k in 0 until c.itemCount) c.getItemAt(k).uri?.let { out += it } }
            r.data?.data?.let { if (it !in out) out += it }
        }
        cb.onReceiveValue(if (out.isEmpty()) null else out.toTypedArray())
    }

    private fun isOwn(url: String?): Boolean {
        val u = Uri.parse(url ?: return false)
        return u.scheme == "https" && Shell.isOwnHost(u.host)
    }

    /** Script exécuté avant ceux de la page (origine easydrive-auto.fr seulement). */
    private fun bootScript(): String {
        val code = Prefs.passcode(this)
        val keys = Shell.PASSCODE_KEYS.joinToString(",") { JSONObject.quote(it) }
        val pc = if (code.isNullOrEmpty()) "" else "try{var c=${JSONObject.quote(code)};[$keys].forEach(function(k){if(!sessionStorage.getItem(k))sessionStorage.setItem(k,c);});}catch(e){}"
        // Téléchargements « blob: » : on garde l'adresse lisible 60 s et on retient le nom du fichier.
        val dl = "try{if(!window.__nd){window.__nd=1;var r=URL.revokeObjectURL.bind(URL);URL.revokeObjectURL=function(x){setTimeout(function(){r(x);},60000);};" +
            "var ck=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download)window.__ndName=this.download;return ck.apply(this,arguments);};" +
            "document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[download]');if(a)window.__ndName=a.getAttribute('download')||'';},true);}}catch(e){}"
        return "(function(){$pc$dl})();"
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_web)
        web = findViewById(R.id.web); swipe = findViewById(R.id.web_swipe); progress = findViewById(R.id.web_progress); title = findViewById(R.id.web_title)
        title.text = intent.getStringExtra(EXTRA_TITLE) ?: "NeoDrive"
        swipe.setColorSchemeResources(R.color.orange)
        swipe.setOnRefreshListener { web.reload() }
        findViewById<View>(R.id.web_back).setOnClickListener { goBack() }
        findViewById<View>(R.id.web_home).setOnClickListener { finish() }

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            mediaPlaybackRequiresUserGesture = false
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = true
            userAgentString = "$userAgentString NeoDrivePilotage/${BuildConfig.VERSION_NAME}"
        }
        CookieManager.getInstance().setAcceptCookie(true)

        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(web, bootScript(), ORIGINS)
            docStart = true
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            // Pont de téléchargement, réservé aux pages easydrive-auto.fr.
            WebViewCompat.addWebMessageListener(web, "NDBridge", ORIGINS) { _, message, _, _, _ -> onBlob(message.data) }
        }

        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (u.scheme == "https" && Shell.isOwnHost(u.host)) return false
                if (u.scheme == "http" && Shell.isOwnHost(u.host)) { view.loadUrl(u.buildUpon().scheme("https").build().toString()); return true }
                if (u.scheme == "blob" || u.scheme == "data" || u.scheme == "about") return false
                // Autres sites, tel:, mailto:, wa.me… → hors de l'appli (le code n'y est jamais envoyé).
                try { startActivity(Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: ActivityNotFoundException) { toast("Aucune appli pour ouvrir ce lien") }
                return true
            }
            override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
                progress.visibility = View.VISIBLE
                if (!docStart && isOwn(url) && isOwn(view.url)) view.evaluateJavascript(bootScript(), null)
            }
            override fun onPageFinished(view: WebView, url: String?) {
                swipe.isRefreshing = false
                progress.visibility = View.GONE
                if (!docStart && isOwn(url) && isOwn(view.url)) view.evaluateJavascript(bootScript(), null)
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, p: Int) { progress.progress = p; if (p >= 100) progress.visibility = View.GONE }
            override fun onReceivedTitle(view: WebView, t: String?) { if (!t.isNullOrBlank() && !t.startsWith("http")) title.text = t.substringBefore(" | ").substringBefore(" – NeoDrive") }
            override fun onShowFileChooser(view: WebView, cb: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = cb
                val i = try { params.createIntent() } catch (e: Exception) { Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*") }
                if (params.mode == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                return try { chooser.launch(Intent.createChooser(i, "Choisir un fichier")); true } catch (e: Exception) { fileCallback = null; false }
            }
        }
        web.setDownloadListener { url, userAgent, disposition, mime, _ -> download(url, userAgent, disposition, mime) }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() = goBack()
        })

        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        else {
            val path = intent.getStringExtra(EXTRA_PATH) ?: "/organisation"
            web.loadUrl(if (path.startsWith("http")) path else Shell.ORIGIN + path)
        }
    }

    private fun goBack() { if (web.canGoBack()) web.goBack() else finish() }

    override fun onSaveInstanceState(outState: Bundle) { super.onSaveInstanceState(outState); web.saveState(outState) }
    override fun onPause() { super.onPause(); web.onPause(); CookieManager.getInstance().flush() }
    override fun onResume() { super.onResume(); web.onResume() }
    override fun onDestroy() { fileCallback?.onReceiveValue(null); fileCallback = null; web.destroy(); super.onDestroy() }

    // ───────── téléchargements ─────────
    private fun download(url: String, userAgent: String?, disposition: String?, mime: String?) {
        when {
            url.startsWith("blob:") -> {
                if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) || !isOwn(web.url)) { toast("Téléchargement impossible dans l’appli : ouvrez la page dans le navigateur."); return }
                val fallback = JSONObject.quote(URLUtil.guessFileName(url, disposition, mime))
                web.evaluateJavascript("(function(){var n=window.__ndName||$fallback;window.__ndName='';fetch(${JSONObject.quote(url)}).then(function(r){return r.blob();}).then(function(b){var f=new FileReader();f.onload=function(){NDBridge.postMessage(JSON.stringify({n:n,d:f.result}));};f.readAsDataURL(b);}).catch(function(e){NDBridge.postMessage(JSON.stringify({err:String(e)}));});})();", null)
            }
            url.startsWith("data:") -> saveDataUrl(url, URLUtil.guessFileName(url, disposition, mime))
            url.startsWith("http") -> {
                if (Build.VERSION.SDK_INT <= 28 && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE), 1); toast("Autorisez le stockage puis relancez le téléchargement."); return
                }
                try {
                    val name = URLUtil.guessFileName(url, disposition, mime)
                    val req = DownloadManager.Request(Uri.parse(url))
                        .setTitle(name)
                        .setMimeType(mime)
                        .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                        .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
                    if (!userAgent.isNullOrEmpty()) req.addRequestHeader("User-Agent", userAgent)
                    if (Shell.isOwnHost(Uri.parse(url).host)) CookieManager.getInstance().getCookie(url)?.let { req.addRequestHeader("Cookie", it) }
                    (getSystemService(DOWNLOAD_SERVICE) as DownloadManager).enqueue(req)
                    toast("Téléchargement de « $name »…")
                } catch (e: Exception) { toast("Téléchargement impossible : ${e.message}") }
            }
        }
    }

    private fun onBlob(data: String?) {
        val j = try { JSONObject(data ?: return) } catch (e: Exception) { return }
        runOnUiThread {
            if (j.has("err")) toast("Téléchargement impossible : ${j.optString("err").take(80)}")
            else saveDataUrl(j.optString("d"), j.optString("n").ifBlank { "document" })
        }
    }

    private fun saveDataUrl(dataUrl: String, rawName: String) {
        try {
            val comma = dataUrl.indexOf(',')
            if (comma < 0) throw IllegalArgumentException("données vides")
            val head = dataUrl.substring(5, comma)
            val mime = head.substringBefore(';').ifBlank { "application/octet-stream" }
            val body = dataUrl.substring(comma + 1)
            val bytes = if (head.endsWith(";base64")) Base64.decode(body, Base64.DEFAULT) else Uri.decode(body).toByteArray()
            val name = rawName.replace(Regex("[\\\\/:*?\"<>|]"), "_").take(120)
            if (Build.VERSION.SDK_INT >= 29) {
                val v = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, name); put(MediaStore.Downloads.MIME_TYPE, mime); put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v) ?: throw IllegalStateException("stockage indisponible")
                contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                contentResolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
            } else {
                if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE), 1); toast("Autorisez le stockage puis relancez le téléchargement."); return
                }
                @Suppress("DEPRECATION")
                val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS).apply { mkdirs() }
                File(dir, name).writeBytes(bytes)
            }
            toast("« $name » enregistré dans Téléchargements")
        } catch (e: Exception) { toast("Enregistrement impossible : ${e.message}") }
    }

    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_LONG).show()
}

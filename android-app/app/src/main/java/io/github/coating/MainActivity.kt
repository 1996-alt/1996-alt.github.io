package io.github.coating

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private lateinit var assetLoader: WebViewAssetLoader
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var cameraUri: Uri? = null
    private var pendingExport: Pair<String, ByteArray>? = null

    private val filePicker = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
            ?: cameraUri?.let { arrayOf(it) }
        fileCallback?.onReceiveValue(uris)
        fileCallback = null
        cameraUri = null
    }

    private val exportPicker = registerForActivityResult(ActivityResultContracts.CreateDocument("*/*")) { uri ->
        val pending = pendingExport
        pendingExport = null
        if (uri == null || pending == null) return@registerForActivityResult
        contentResolver.openOutputStream(uri)?.use { it.write(pending.second) }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        setContentView(webView)
        assetLoader = WebViewAssetLoader.Builder()
            .setDomain(ASSET_HOST)
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = true
            mediaPlaybackRequiresUserGesture = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
        }
        webView.addJavascriptInterface(CoatingAndroidBridge(), "CoatingAndroidBridge")
        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val host = request.url.host ?: return true
                return host != ASSET_HOST && host != "1996-alt.github.io"
            }
        }
        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                view: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = filePathCallback
                val capture = File(cacheDir, "camera/capture.jpg").apply { parentFile?.mkdirs() }
                cameraUri = FileProvider.getUriForFile(this@MainActivity, "$packageName.files", capture)
                val gallery = fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                }
                val camera = Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, cameraUri)
                val chooser = Intent.createChooser(gallery, "选择附件").putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(camera))
                filePicker.launch(chooser)
                return true
            }
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                dispatchBackGesture()
            }
        })
        if (bundledIndexExists()) webView.loadUrl(LOCAL_INDEX)
        else webView.loadUrl("https://1996-alt.github.io/index.html")
    }

    private fun bundledIndexExists(): Boolean {
        return try {
            assets.open("www/index.html").close()
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun dispatchBackGesture() {
        webView.evaluateJavascript(
            "(window.CoatingNativeBridge&&CoatingNativeBridge.handleBack)?CoatingNativeBridge.handleBack():false"
        ) { value ->
            if (value != "true") {
                if (webView.canGoBack()) webView.goBack() else finish()
            }
        }
    }

    inner class CoatingAndroidBridge {
        private fun root(): File = filesDir

        private fun safe(path: String): File {
            require(!path.contains("..") && !path.startsWith("/") && !path.contains("\\")) { "invalid path" }
            val file = File(root(), path).canonicalFile
            require(file.path.startsWith(root().canonicalPath)) { "path escape" }
            return file
        }

        @JavascriptInterface
        fun getRuntimeInfo(): String {
            return JSONObject()
                .put("appVersion", BuildVersion.NAME)
                .put("versionCode", BuildVersion.CODE)
                .put("apiLevel", Build.VERSION.SDK_INT)
                .put("bridgeVersion", BuildVersion.BRIDGE)
                .put("assetOrigin", "https://$ASSET_HOST/assets/www/")
                .toString()
        }

        @JavascriptInterface
        fun checkUpdateUrl(): String = UPDATE_URL

        @JavascriptInterface
        fun handleBackGesture(): Boolean {
            runOnUiThread { dispatchBackGesture() }
            return true
        }

        @JavascriptInterface
        fun readAttachment(path: String): String? {
            val file = safe(path)
            if (!file.exists()) return null
            val bytes = file.readBytes()
            return "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
        }

        @JavascriptInterface
        fun writeAttachment(path: String, payload: String) {
            val json = JSONObject(payload)
            val data = json.optString("data").substringAfter("base64,", json.optString("data"))
            val bytes = Base64.decode(data, Base64.DEFAULT)
            val file = safe(path)
            file.parentFile?.mkdirs()
            val tmp = File(file.parentFile, file.name + ".tmp")
            tmp.writeBytes(bytes)
            if (!tmp.renameTo(file)) {
                file.writeBytes(bytes)
                tmp.delete()
            }
        }

        @JavascriptInterface
        fun deleteAttachment(path: String) {
            safe(path).delete()
        }

        @JavascriptInterface
        fun listAttachments(prefix: String): String {
            val start = if (prefix.isBlank()) root() else safe(prefix)
            val names = mutableListOf<String>()
            if (start.exists()) start.walkTopDown().filter { it.isFile }.forEach {
                names += it.relativeTo(root()).path.replace('\\', '/')
            }
            return names.joinToString(prefix = "[", postfix = "]") { "\"$it\"" }
        }

        @JavascriptInterface
        fun quota(): String {
            val usage = root().walkTopDown().filter { it.isFile }.map { it.length() }.sum()
            val quota = root().usableSpace + usage
            return JSONObject(mapOf("usage" to usage, "quota" to quota, "free" to root().usableSpace)).toString()
        }

        @JavascriptInterface
        fun pickImage(options: String): String? = null

        @JavascriptInterface
        fun exportFile(payload: String): Boolean {
            val json = JSONObject(payload)
            val name = json.optString("name", "export.bin").substringAfterLast('/').substringAfterLast('\\')
            val data = json.optString("data").substringAfter("base64,", json.optString("data"))
            pendingExport = name to Base64.decode(data, Base64.DEFAULT)
            runOnUiThread { exportPicker.launch(name) }
            return true
        }

        @JavascriptInterface
        fun shareFile(payload: String) {
            exportFile(payload)
        }

        @JavascriptInterface
        fun importFile(options: String): String? = null

        @JavascriptInterface
        fun requestPermission(name: String): Boolean = true

        @JavascriptInterface
        fun handleBack(): Boolean = false

        @JavascriptInterface
        fun checkAppUpdate(): String {
            return try {
                val conn = (URL(UPDATE_URL).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 8000
                    readTimeout = 8000
                    useCaches = false
                }
                val body = conn.inputStream.bufferedReader().use { it.readText() }
                val remote = JSONObject(body)
                val remoteCode = remote.optInt("androidVersionCode", 0)
                JSONObject()
                    .put("currentVersionCode", BuildVersion.CODE)
                    .put("androidVersionCode", remoteCode)
                    .put("androidVersionName", remote.optString("androidVersionName"))
                    .put("updateAvailable", remoteCode > BuildVersion.CODE && remote.optString("apkUrl").startsWith("https://"))
                    .toString()
            } catch (_: Exception) {
                JSONObject()
                    .put("currentVersionCode", BuildVersion.CODE)
                    .put("androidVersionCode", 0)
                    .put("androidVersionName", "")
                    .put("updateAvailable", false)
                    .toString()
            }
        }

        @JavascriptInterface
        fun applyWebUpdate(): Boolean = false

        @JavascriptInterface
        fun openApkUpdate(): Boolean {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(UPDATE_URL))
            startActivity(intent)
            return true
        }

        @JavascriptInterface
        fun sha256(path: String): String {
            val digest = MessageDigest.getInstance("SHA-256").digest(safe(path).readBytes())
            return digest.joinToString("") { "%02x".format(it) }
        }
    }

    companion object {
        const val ASSET_HOST = "appassets.androidplatform.net"
        const val LOCAL_INDEX = "https://appassets.androidplatform.net/assets/www/index.html"
        const val UPDATE_URL = "https://1996-alt.github.io/version.json"
    }

    object BuildVersion {
        const val CODE = 170500
        const val NAME = "17.5.0"
        const val BRIDGE = 2
    }
}

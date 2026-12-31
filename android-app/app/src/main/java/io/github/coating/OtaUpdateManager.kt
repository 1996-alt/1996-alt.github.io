package io.github.coating

import android.content.Context
import android.webkit.WebResourceResponse
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileInputStream
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.Locale
import java.util.concurrent.Executors

class OtaUpdateManager(private val context: Context) {
    data class PackInfo(
        val webVersion: String,
        val versionCode: Int,
        val source: String
    )

    data class CheckResult(
        val remote: JSONObject,
        val updateAvailable: Boolean,
        val hasNativeUpdate: Boolean,
        val active: PackInfo
    )

    private val executor = Executors.newSingleThreadExecutor()
    private val otaRoot = File(context.filesDir, "ota-www")
    private val activeFile = File(otaRoot, "active.json")
    private val bundlesDir = File(otaRoot, "bundles")
    private val stagingDir = File(otaRoot, "staging")

    fun executor() = executor

    fun bundledManifest(): JSONObject {
        return try {
            context.assets.open("www-manifest.json").bufferedReader().use { JSONObject(it.readText()) }
        } catch (_: Exception) {
            JSONObject()
                .put("webVersion", "")
                .put("versionCode", 0)
                .put("files", JSONArray())
        }
    }

    fun bundledVersionCode(): Int {
        val manifest = bundledManifest()
        val code = manifest.optInt("versionCode", 0)
        return if (code > 0) code else manifest.optInt("androidVersionCode", 0)
    }

    fun bundledWebVersion(): String = bundledManifest().optString("webVersion")

    fun reconcileOnLaunch() {
        otaRoot.mkdirs()
        bundlesDir.mkdirs()
        val bundled = bundledVersionCode()
        val active = readActive()
        if (active != null && bundled >= active.optInt("versionCode", 0)) {
            clearOtaLocked()
        }
        pruneStaging()
    }

    fun activePack(): PackInfo {
        val bundledCode = bundledVersionCode()
        val bundledVersion = bundledWebVersion()
        val active = readActive()
        val otaCode = active?.optInt("versionCode", 0) ?: 0
        if (active != null && otaCode > bundledCode) {
            val dir = active.optString("dir")
            if (dir.isNotBlank() && File(bundlesDir, dir).isDirectory) {
                return PackInfo(active.optString("webVersion"), otaCode, "ota")
            }
        }
        return PackInfo(bundledVersion, bundledCode, "bundled")
    }

    fun canRollback(): Boolean = activePack().source == "ota"

    fun appVersionInfo(appVersionName: String, appVersionCode: Int): JSONObject {
        val pack = activePack()
        return JSONObject()
            .put("appVersionName", appVersionName)
            .put("appVersionCode", appVersionCode)
            .put("bundledWebVersion", bundledWebVersion())
            .put("bundledVersionCode", bundledVersionCode())
            .put("activeWebVersion", pack.webVersion)
            .put("activeVersionCode", pack.versionCode)
            .put("activeSource", pack.source)
            .put("canRollback", canRollback())
            .put("manifestUrl", DEFAULT_MANIFEST_URL)
    }

    fun resolveManifestUrl(manifestUrl: String?): String {
        val raw = manifestUrl?.trim().orEmpty().ifBlank { DEFAULT_MANIFEST_URL }
        requireAllowedUrl(raw)
        return raw
    }

    fun checkRemote(manifestUrl: String?, appVersionCode: Int): CheckResult {
        val url = resolveManifestUrl(manifestUrl)
        val remote = fetchJson(url)
        validateManifest(remote)
        val pack = activePack()
        val remoteCode = remote.optInt("versionCode", 0)
        val remoteVersion = remote.optString("webVersion")
        val updateAvailable = remoteCode > pack.versionCode ||
            (remoteCode == pack.versionCode && remoteVersion != pack.webVersion)
        val hasNativeUpdate = remote.optInt("minNativeVersionCode", 0) > appVersionCode
        return CheckResult(remote, updateAvailable, hasNativeUpdate, pack)
    }

    fun downloadAndApply(manifestUrl: String?, emit: (JSONObject) -> Unit) {
        val stagingName = "job-" + System.currentTimeMillis()
        val staging = File(stagingDir, stagingName)
        try {
            emit(JSONObject().put("type", "checking"))
            val url = resolveManifestUrl(manifestUrl)
            val remote = fetchJson(url)
            validateManifest(remote)
            val remoteCode = remote.optInt("versionCode", 0)
            val files = remote.getJSONArray("files")
            val total = files.length()
            require(total > 0) { "empty pack" }
            staging.mkdirs()
            val localHashes = currentFileHashes()
            var done = 0
            var downloadedCount = 0
            var reusedCount = 0
            val baseUrl = remote.optString("baseUrl", DEFAULT_BASE_URL)
            requireAllowedUrl(baseUrl)
            for (i in 0 until total) {
                val item = files.getJSONObject(i)
                val rel = safeRelativePath(item.getString("path"))
                val expected = item.getString("sha256").lowercase(Locale.US)
                val dest = safeChild(staging, rel)
                dest.parentFile?.mkdirs()
                val reused = reuseLocal(rel, expected, dest, localHashes)
                if (reused) {
                    reusedCount++
                } else {
                    downloadFile(joinUrl(baseUrl, rel, remoteCode), dest)
                    downloadedCount++
                }
                done++
                val percent = if (total == 0) 100 else (done * 100) / total
                emit(
                    JSONObject()
                        .put("type", "downloading")
                        .put("done", done)
                        .put("total", total)
                        .put("downloadedCount", downloadedCount)
                        .put("reusedCount", reusedCount)
                        .put("percent", percent)
                        .put("currentFile", rel)
                )
            }
            emit(JSONObject().put("type", "verifying").put("total", total))
            for (i in 0 until total) {
                val item = files.getJSONObject(i)
                val rel = safeRelativePath(item.getString("path"))
                val expected = item.getString("sha256").lowercase(Locale.US)
                val dest = safeChild(staging, rel)
                require(dest.isFile) { "missing $rel" }
                require(sha256(dest) == expected) { "hash mismatch $rel" }
            }
            File(staging, ".manifest.json").writeText(remote.toString())
            val bundleName = "v$remoteCode"
            val bundle = File(bundlesDir, bundleName)
            if (bundle.exists()) rimraf(bundle)
            bundlesDir.mkdirs()
            if (!staging.renameTo(bundle)) {
                copyDir(staging, bundle)
                rimraf(staging)
            }
            val active = JSONObject()
                .put("dir", bundleName)
                .put("webVersion", remote.optString("webVersion"))
                .put("versionCode", remoteCode)
                .put("appliedAt", System.currentTimeMillis())
            writeAtomic(activeFile, active.toString())
            pruneOldBundles(bundleName)
            pruneStaging()
            emit(
                JSONObject()
                    .put("type", "applied")
                    .put("webVersion", remote.optString("webVersion"))
                    .put("versionCode", remoteCode)
                    .put("downloadedCount", downloadedCount)
                    .put("reusedCount", reusedCount)
                    .put("fileCount", total)
            )
        } catch (error: Exception) {
            rimraf(staging)
            pruneStaging()
            emit(
                JSONObject()
                    .put("type", "error")
                    .put("message", error.message ?: "update failed")
            )
        }
    }

    fun rollback(): Boolean {
        if (!canRollback()) return false
        clearOtaLocked()
        return true
    }

    fun openWww(path: String): WebResourceResponse {
        val rel = try {
            val trimmed = path.trim().trimStart('/')
            if (trimmed.isEmpty() || trimmed.endsWith("/")) "index.html" else safeRelativePath(trimmed)
        } catch (_: Exception) {
            return notFound()
        }
        val mime = mimeType(rel)
        val encoding = if (isTextMime(mime)) "utf-8" else null
        val otaStream = openOtaStream(rel)
        if (otaStream != null) {
            return WebResourceResponse(mime, encoding, otaStream)
        }
        return try {
            val stream = context.assets.open("www/$rel")
            WebResourceResponse(mime, encoding, stream)
        } catch (_: Exception) {
            notFound()
        }
    }

    fun hasIndex(): Boolean {
        val ota = openOtaStream("index.html")
        if (ota != null) {
            ota.close()
            return true
        }
        return try {
            context.assets.open("www/index.html").close()
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun openOtaStream(rel: String): InputStream? {
        val pack = activePack()
        if (pack.source != "ota") return null
        val active = readActive() ?: return null
        val dir = File(bundlesDir, active.optString("dir"))
        return try {
            val file = safeChild(dir, rel)
            if (file.isFile) FileInputStream(file) else null
        } catch (_: Exception) {
            null
        }
    }

    private fun currentFileHashes(): Map<String, Pair<String, File?>> {
        val result = mutableMapOf<String, Pair<String, File?>>()
        val pack = activePack()
        if (pack.source == "ota") {
            val active = readActive()
            val dirName = active?.optString("dir").orEmpty()
            val dir = File(bundlesDir, dirName)
            val manifestFile = File(dir, ".manifest.json")
            val files = if (manifestFile.isFile) {
                JSONObject(manifestFile.readText()).optJSONArray("files")
            } else {
                null
            }
            if (files != null) {
                for (i in 0 until files.length()) {
                    val item = files.getJSONObject(i)
                    val rel = item.optString("path")
                    val hash = item.optString("sha256")
                    val file = try { safeChild(dir, rel) } catch (_: Exception) { null }
                    if (rel.isNotBlank() && hash.isNotBlank()) result[rel] = hash to file
                }
            } else if (dir.isDirectory) {
                dir.walkTopDown().filter { it.isFile && it.name != ".manifest.json" }.forEach { file ->
                    val rel = file.relativeTo(dir).path.replace('\\', '/')
                    result[rel] = sha256(file) to file
                }
            }
        }
        val bundled = bundledManifest().optJSONArray("files")
        if (bundled != null) {
            for (i in 0 until bundled.length()) {
                val item = bundled.opt(i)
                if (item is JSONObject) {
                    val rel = item.optString("path")
                    val hash = item.optString("sha256")
                    if (rel.isNotBlank() && hash.isNotBlank() && !result.containsKey(rel)) {
                        result[rel] = hash to null
                    }
                }
            }
        } else {
            val legacy = bundledManifest().optJSONObject("files")
            if (legacy != null) {
                val keys = legacy.keys()
                while (keys.hasNext()) {
                    val rel = keys.next()
                    if (!result.containsKey(rel)) result[rel] = legacy.optString(rel) to null
                }
            }
        }
        return result
    }

    private fun reuseLocal(
        rel: String,
        expected: String,
        dest: File,
        localHashes: Map<String, Pair<String, File?>>
    ): Boolean {
        val local = localHashes[rel] ?: return false
        if (local.first.lowercase(Locale.US) != expected) return false
        val file = local.second
        if (file != null && file.isFile && sha256(file) == expected) {
            file.copyTo(dest, overwrite = true)
            return dest.isFile && sha256(dest) == expected
        }
        return try {
            context.assets.open("www/$rel").use { input ->
                dest.outputStream().use { output -> input.copyTo(output) }
            }
            dest.isFile && sha256(dest) == expected
        } catch (_: Exception) {
            dest.delete()
            false
        }
    }

    private fun fetchJson(url: String): JSONObject {
        val body = httpGet(url, MAX_MANIFEST_BYTES)
        return JSONObject(String(body, Charsets.UTF_8))
    }

    private fun downloadFile(url: String, dest: File) {
        val bytes = httpGet(url, MAX_FILE_BYTES)
        dest.parentFile?.mkdirs()
        dest.writeBytes(bytes)
    }

    private fun httpGet(raw: String, maxBytes: Int): ByteArray {
        val start = requireAllowedUrl(raw)
        var current = start
        var redirects = 0
        while (true) {
            val conn = (current.openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = 15000
                readTimeout = 30000
                useCaches = false
                requestMethod = "GET"
                setRequestProperty("Accept", "*/*")
                setRequestProperty("Cache-Control", "no-cache")
            }
            try {
                val code = conn.responseCode
                if (code in 300..399) {
                    val location = conn.getHeaderField("Location") ?: error("redirect without location")
                    val next = URL(current, location)
                    current = requireAllowedUrl(next.toString())
                    redirects++
                    require(redirects <= 3) { "too many redirects" }
                    continue
                }
                require(code == 200) { "http $code" }
                val stream = conn.inputStream
                val bytes = stream.readBytes()
                require(bytes.size <= maxBytes) { "response too large" }
                return bytes
            } finally {
                conn.disconnect()
            }
        }
    }

    private fun validateManifest(manifest: JSONObject) {
        require(manifest.optInt("schemaVersion", 0) == 1) { "schema" }
        require(manifest.optString("webVersion").isNotBlank()) { "webVersion" }
        require(manifest.optInt("versionCode", 0) > 0) { "versionCode" }
        requireAllowedUrl(manifest.optString("baseUrl", DEFAULT_BASE_URL))
        val files = manifest.optJSONArray("files") ?: error("files")
        require(files.length() > 0) { "empty files" }
        require(manifest.optInt("fileCount", files.length()) == files.length()) { "fileCount" }
        val seen = mutableSetOf<String>()
        for (i in 0 until files.length()) {
            val item = files.getJSONObject(i)
            val rel = safeRelativePath(item.getString("path"))
            require(seen.add(rel)) { "duplicate $rel" }
            val hash = item.getString("sha256").lowercase(Locale.US)
            require(hash.matches(Regex("^[a-f0-9]{64}$"))) { "sha256" }
            require(item.optLong("size", -1) >= 0) { "size" }
        }
    }

    private fun readActive(): JSONObject? {
        if (!activeFile.isFile) return null
        return try {
            JSONObject(activeFile.readText())
        } catch (_: Exception) {
            null
        }
    }

    private fun writeAtomic(target: File, text: String) {
        target.parentFile?.mkdirs()
        val tmp = File(target.parentFile, target.name + ".tmp")
        tmp.writeText(text)
        if (target.exists()) target.delete()
        if (!tmp.renameTo(target)) {
            target.writeText(text)
            tmp.delete()
        }
    }

    private fun pruneOldBundles(keep: String) {
        bundlesDir.listFiles()?.forEach { child ->
            if (child.name != keep) rimraf(child)
        }
    }

    private fun pruneStaging() {
        if (stagingDir.exists()) rimraf(stagingDir)
        stagingDir.mkdirs()
    }

    private fun clearOtaLocked() {
        if (activeFile.exists()) activeFile.delete()
        if (bundlesDir.exists()) rimraf(bundlesDir)
        bundlesDir.mkdirs()
        pruneStaging()
    }

    companion object {
        const val DEFAULT_BASE_URL = "https://1996-alt.github.io/"
        const val DEFAULT_MANIFEST_URL = "https://1996-alt.github.io/app-update-manifest.json"
        private const val MAX_MANIFEST_BYTES = 2 * 1024 * 1024
        private const val MAX_FILE_BYTES = 20 * 1024 * 1024

        fun requireAllowedUrl(raw: String): URL {
            val url = URL(raw)
            require(url.protocol.equals("https", ignoreCase = true)) { "https required" }
            require(url.host.equals("1996-alt.github.io", ignoreCase = true)) { "host rejected" }
            require(url.userInfo == null) { "userinfo rejected" }
            require(url.port == -1 || url.port == 443) { "port rejected" }
            return url
        }

        fun safeRelativePath(path: String): String {
            require(path.isNotBlank()) { "empty path" }
            require(!path.startsWith("/") && !path.startsWith("\\")) { "absolute path" }
            require(!path.contains("..") && !path.contains("\\") && !path.contains('\u0000')) { "invalid path" }
            require(!path.contains("//")) { "invalid path" }
            return path
        }

        fun safeChild(root: File, rel: String): File {
            val safe = safeRelativePath(rel)
            val file = File(root, safe).canonicalFile
            val base = root.canonicalFile
            val prefix = if (base.path.endsWith(File.separator)) base.path else base.path + File.separator
            require(file.path == base.path || file.path.startsWith(prefix)) { "path escape" }
            return file
        }

        fun mimeType(path: String): String {
            val name = path.substringAfterLast('/').lowercase(Locale.US)
            return when {
                name.endsWith(".html") -> "text/html"
                name.endsWith(".js") -> "application/javascript"
                name.endsWith(".css") -> "text/css"
                name.endsWith(".json") -> "application/json"
                name.endsWith(".webmanifest") -> "application/manifest+json"
                name.endsWith(".svg") -> "image/svg+xml"
                name.endsWith(".png") -> "image/png"
                name.endsWith(".jpg") || name.endsWith(".jpeg") -> "image/jpeg"
                name.endsWith(".webp") -> "image/webp"
                name.endsWith(".ico") -> "image/x-icon"
                name.endsWith(".woff2") -> "font/woff2"
                name.endsWith(".txt") -> "text/plain"
                else -> "application/octet-stream"
            }
        }

        fun isTextMime(mime: String): Boolean {
            return mime.startsWith("text/") ||
                mime == "application/javascript" ||
                mime == "application/json" ||
                mime == "application/manifest+json" ||
                mime == "image/svg+xml"
        }

        fun sha256(file: File): String {
            val digest = MessageDigest.getInstance("SHA-256")
            file.inputStream().use { input ->
                val buf = ByteArray(8192)
                while (true) {
                    val n = input.read(buf)
                    if (n <= 0) break
                    digest.update(buf, 0, n)
                }
            }
            return digest.digest().joinToString("") { "%02x".format(it) }
        }

        fun joinUrl(baseUrl: String, rel: String, versionCode: Int): String {
            val base = if (baseUrl.endsWith("/")) baseUrl else "$baseUrl/"
            return base + rel + "?v=" + versionCode
        }

        fun rimraf(file: File) {
            if (!file.exists()) return
            file.walkBottomUp().forEach { it.delete() }
        }

        fun copyDir(from: File, to: File) {
            to.mkdirs()
            from.walkTopDown().forEach { src ->
                val dest = File(to, src.relativeTo(from).path)
                if (src.isDirectory) dest.mkdirs() else src.copyTo(dest, overwrite = true)
            }
        }

        fun notFound(): WebResourceResponse {
            return WebResourceResponse(
                "text/plain",
                "utf-8",
                404,
                "Not Found",
                emptyMap(),
                ByteArrayInputStream(ByteArray(0))
            )
        }
    }
}

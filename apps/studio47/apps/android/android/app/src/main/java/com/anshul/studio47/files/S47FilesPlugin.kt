package com.anshul.studio47.files

import android.Manifest
import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.util.Base64
import android.webkit.MimeTypeMap
import androidx.activity.result.ActivityResult
import androidx.core.content.FileProvider
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

/**
 * Files, media picking, export sinks, gallery, share and secrets for the WebView.
 * JS contract: packages/platform/src/capacitor-plugins.ts (S47FilesPlugin).
 */
@CapacitorPlugin(
    name = "S47Files",
    permissions = [Permission(alias = "legacyStorage", strings = [Manifest.permission.WRITE_EXTERNAL_STORAGE])],
)
class S47FilesPlugin : Plugin() {
    private val io = Executors.newFixedThreadPool(2) { r -> Thread(r, "s47-files") }
    /** One thread for every export-sink call, so open/append/writeAt/close/delete run in call order. */
    private val sinkExec = Executors.newSingleThreadExecutor { r -> Thread(r, "s47-sink") }
    private val sinks = ConcurrentHashMap<String, OutputStream>()
    private lateinit var secrets: SecretBox

    override fun load() { secrets = SecretBox(context) }

    override fun handleOnDestroy() {
        sinkExec.execute {
            sinks.values.forEach { try { it.close() } catch (_: Throwable) {} }
            sinks.clear()
        }
        sinkExec.shutdown()
        io.shutdown()
    }

    // ------------------------------------------------------------- helpers
    /** Relative paths live under filesDir; absolute paths must be inside app storage. */
    private fun resolve(path: String): File {
        val p = path.removePrefix("file://")
        val f = if (p.startsWith("/")) File(p) else File(context.filesDir, p)
        // canonical path (resolves "..", symlinks) must be strictly inside app storage
        if (!MediaRoute.allowedFile(context, f)) throw SecurityException("path outside app storage: $path")
        return f.canonicalFile
    }

    private fun mimeFor(name: String, fallback: String = "application/octet-stream"): String {
        val ext = name.substringAfterLast('.', "").lowercase()
        return MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: fallback
    }

    private fun describe(uri: Uri): JSObject {
        var name = uri.lastPathSegment ?: "file"
        var size = -1L
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { c ->
            if (c.moveToFirst()) {
                val ni = c.getColumnIndex(OpenableColumns.DISPLAY_NAME); if (ni >= 0 && !c.isNull(ni)) name = c.getString(ni)
                val si = c.getColumnIndex(OpenableColumns.SIZE); if (si >= 0 && !c.isNull(si)) size = c.getLong(si)
            }
        }
        val mime = context.contentResolver.getType(uri) ?: mimeFor(name)
        return JSObject().apply {
            put("uri", uri.toString()); put("name", name); put("size", size); put("mimeType", mime)
            put("url", MediaRoute.urlFor(bridge, uri.toString(), name))
        }
    }

    private fun fileJson(f: File) = JSObject().apply {
        put("path", f.absolutePath); put("name", f.name); put("size", f.length()); put("mimeType", mimeFor(f.name))
        put("url", MediaRoute.urlFor(bridge, f.absolutePath, f.name))
    }

    private fun run(call: PluginCall, block: () -> Unit) {
        try { block() } catch (e: SecurityException) { call.reject(e.message, "FORBIDDEN") }
        catch (e: Throwable) {
            val msg = e.message ?: e.toString()
            val code = if (msg.startsWith("NO_SPACE")) "NO_SPACE" else "IO_ERROR"
            call.reject(msg, code, Exception(e))
        }
    }
    private fun bg(call: PluginCall, block: () -> Unit) = io.execute { run(call, block) }
    private fun sink(call: PluginCall, block: () -> Unit) = sinkExec.execute { run(call, block) }

    // ------------------------------------------------------------- picking
    @PluginMethod
    fun pickMedia(call: PluginCall) {
        val types = call.getArray("types")?.toList<String>() ?: listOf("video", "audio", "image")
        val mimes = types.map { if (it.contains('/')) it else "$it/*" }.toTypedArray()
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = if (mimes.size == 1) mimes[0] else "*/*"
            if (mimes.size > 1) putExtra(Intent.EXTRA_MIME_TYPES, mimes)
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, call.getBoolean("multiple", true) ?: true)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
        }
        startActivityForResult(call, intent, "onPicked")
    }

    @ActivityCallback
    private fun onPicked(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val data = result.data
        if (result.resultCode != Activity.RESULT_OK || data == null) { call.resolve(JSObject().put("files", JSArray())); return }
        val uris = ArrayList<Uri>()
        data.clipData?.let { cd -> for (i in 0 until cd.itemCount) uris.add(cd.getItemAt(i).uri) }
        if (uris.isEmpty()) data.data?.let { uris.add(it) }
        val arr = JSArray()
        for (u in uris) {
            // keep access across app restarts so projects can re-open their media
            try { context.contentResolver.takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION) } catch (_: SecurityException) {}
            arr.put(describe(u))
        }
        call.resolve(JSObject().put("files", arr))
    }

    @PluginMethod
    fun stat(call: PluginCall) = bg(call) {
        val uri = call.getString("uri"); val path = call.getString("path")
        if (uri != null && uri.startsWith("content://")) call.resolve(describe(Uri.parse(uri)).put("exists", true))
        else {
            val f = resolve(path ?: uri ?: throw IOException("uri or path required"))
            call.resolve(fileJson(f).put("exists", f.exists()))
        }
    }

    @PluginMethod
    fun mediaUrl(call: PluginCall) {
        val target = call.getString("uri") ?: call.getString("path")?.let { resolve(it).absolutePath }
        if (target == null) { call.reject("uri or path required", "BAD_ARGS"); return }
        call.resolve(JSObject().put("url", MediaRoute.urlFor(bridge, target, call.getString("name"))))
    }

    /** Streams a picked document into app storage (optional; media is normally read in place). */
    @PluginMethod
    fun copyToApp(call: PluginCall) = bg(call) {
        val uri = Uri.parse(call.getString("uri") ?: throw IOException("uri required"))
        val info = describe(uri)
        val dir = resolve(call.getString("dir") ?: "media").apply { mkdirs() }
        // DISPLAY_NAME comes from another app's provider: base name only, never a path
        val dest = File(dir, SafeNames.baseName(call.getString("name") ?: info.getString("name"), "media"))
        if (!MediaRoute.allowedFile(context, dest)) throw SecurityException("bad name")
        val total = info.getLong("size")
        val id = call.getString("id") ?: dest.name
        if (total > 0 && context.filesDir.usableSpace < total + 64L * 1024 * 1024) throw IOException("NO_SPACE")
        val tmp = File(dir, dest.name + ".part")
        (context.contentResolver.openInputStream(uri) ?: throw IOException("cannot open")).use { ins ->
            FileOutputStream(tmp).use { os -> pump(ins, os, total) { done -> notifyListeners("copyProgress", JSObject().put("id", id).put("loaded", done).put("total", total)) } }
        }
        if (!tmp.renameTo(dest)) throw IOException("rename failed")
        call.resolve(fileJson(dest))
    }

    private fun pump(ins: InputStream, os: OutputStream, total: Long, onProgress: (Long) -> Unit) {
        val buf = ByteArray(1 shl 20)
        var done = 0L; var last = 0L
        while (true) {
            val n = ins.read(buf); if (n < 0) break
            os.write(buf, 0, n); done += n
            val now = System.nanoTime(); if (now - last > 200_000_000L) { last = now; onProgress(done) }
        }
        onProgress(done)
    }

    // ------------------------------------------------------------- export sink
    @PluginMethod
    fun openWrite(call: PluginCall) = sink(call) {
        val f = resolve(call.getString("path") ?: "exports/${SafeNames.baseName(call.getString("name"), "export.mp4")}")
        f.parentFile?.mkdirs()
        sinks.remove(f.absolutePath)?.close()
        sinks[f.absolutePath] = FileOutputStream(f, call.getBoolean("append", false) ?: false).buffered(1 shl 20)
        call.resolve(JSObject().put("path", f.absolutePath))
    }

    /** data = base64 chunk. Keeps the stream open between calls (no reopen per chunk). */
    @PluginMethod
    fun appendChunk(call: PluginCall) {
        val path = call.getString("path"); val data = call.getString("data")
        if (path == null || data == null) { call.reject("path and data required", "BAD_ARGS"); return }
        sink(call) {
            val f = resolve(path)
            val bytes = Base64.decode(data, Base64.DEFAULT)
            val os = sinks[f.absolutePath]
            if (os != null) os.write(bytes)
            else { f.parentFile?.mkdirs(); FileOutputStream(f, true).use { it.write(bytes) } }
            call.resolve(JSObject().put("written", bytes.size))
        }
    }

    /** Random-access write (mediabunny StreamTarget may patch the moov/mdat header at the end). */
    @PluginMethod
    fun writeAt(call: PluginCall) = sink(call) {
        val f = resolve(call.getString("path") ?: throw IOException("path required"))
        val pos = call.getLong("position") ?: throw IOException("position required")
        val bytes = Base64.decode(call.getString("data") ?: "", Base64.DEFAULT)
        if (pos < 0) throw IOException("position must be >= 0")
        sinks[f.absolutePath]?.flush()
        java.io.RandomAccessFile(f, "rw").use { it.seek(pos); it.write(bytes) }
        call.resolve(JSObject().put("written", bytes.size))
    }

    @PluginMethod
    fun closeWrite(call: PluginCall) = sink(call) {
        val f = resolve(call.getString("path") ?: throw IOException("path required"))
        sinks.remove(f.absolutePath)?.let { it.flush(); it.close() }
        call.resolve(fileJson(f))
    }

    @PluginMethod
    fun deleteFile(call: PluginCall) = sink(call) {
        val f = resolve(call.getString("path") ?: throw IOException("path required"))
        sinks.remove(f.absolutePath)?.close()
        call.resolve(JSObject().put("deleted", if (f.isDirectory) f.deleteRecursively() else f.delete()))
    }

    @PluginMethod
    fun listDir(call: PluginCall) = bg(call) {
        val d = resolve(call.getString("path") ?: "exports")
        val arr = JSArray()
        d.listFiles()?.sortedBy { it.name }?.forEach { arr.put(fileJson(it).put("isDir", it.isDirectory)) }
        call.resolve(JSObject().put("files", arr))
    }

    // ------------------------------------------------------------- gallery + share
    @PluginMethod
    fun saveToGallery(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && getPermissionState("legacyStorage") != PermissionState.GRANTED) {
            requestPermissionForAlias("legacyStorage", call, "onLegacyStorage")
            return
        }
        doSaveToGallery(call)
    }

    @PermissionCallback
    private fun onLegacyStorage(call: PluginCall) {
        if (getPermissionState("legacyStorage") == PermissionState.GRANTED) doSaveToGallery(call)
        else call.reject("Storage permission nahi mili", "PERMISSION_DENIED")
    }

    private fun doSaveToGallery(call: PluginCall) = bg(call) {
        val src = resolve(call.getString("path") ?: throw IOException("path required"))
        if (!src.isFile) throw IOException("file not found: ${src.absolutePath}")
        val name = SafeNames.baseName(call.getString("name") ?: src.name, "studio47.mp4")
        val mime = call.getString("mimeType") ?: mimeFor(name, "video/mp4")
        val album = SafeNames.baseName(call.getString("album"), "Studio47")
        val (collection, dir) = when {
            mime.startsWith("image/") -> MediaStore.Images.Media.EXTERNAL_CONTENT_URI to Environment.DIRECTORY_PICTURES
            mime.startsWith("audio/") -> MediaStore.Audio.Media.EXTERNAL_CONTENT_URI to Environment.DIRECTORY_MUSIC
            else -> MediaStore.Video.Media.EXTERNAL_CONTENT_URI to Environment.DIRECTORY_MOVIES
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                put(MediaStore.MediaColumns.MIME_TYPE, mime)
                put(MediaStore.MediaColumns.RELATIVE_PATH, "$dir/$album")
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
            val resolver = context.contentResolver
            val uri = resolver.insert(collection, values) ?: throw IOException("MediaStore insert failed")
            try {
                (resolver.openOutputStream(uri) ?: throw IOException("cannot open $uri")).use { os ->
                    FileInputStream(src).use { pump(it, os, src.length()) {} }
                }
                values.clear(); values.put(MediaStore.MediaColumns.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
            } catch (e: Throwable) {
                resolver.delete(uri, null, null); throw e
            }
            call.resolve(JSObject().put("uri", uri.toString()).put("relativePath", "$dir/$album/$name"))
        } else {
            @Suppress("DEPRECATION")
            val outDir = File(Environment.getExternalStoragePublicDirectory(dir), album).apply { mkdirs() }
            val dest = File(outDir, name)
            FileInputStream(src).use { ins -> FileOutputStream(dest).use { pump(ins, it, src.length()) {} } }
            MediaScannerConnection.scanFile(context, arrayOf(dest.absolutePath), arrayOf(mime), null)
            call.resolve(JSObject().put("uri", Uri.fromFile(dest).toString()).put("relativePath", "$dir/$album/$name"))
        }
    }

    @PluginMethod
    fun share(call: PluginCall) {
        try {
            val uriStr = call.getString("uri")
            val (uri, name) = if (uriStr != null && uriStr.startsWith("content://")) Uri.parse(uriStr) to (Uri.parse(uriStr).lastPathSegment ?: "file")
            else {
                val f = resolve(call.getString("path") ?: uriStr ?: throw IOException("path or uri required"))
                FileProvider.getUriForFile(context, context.packageName + ".fileprovider", f) to f.name
            }
            val mime = call.getString("mimeType") ?: context.contentResolver.getType(uri) ?: mimeFor(name, "video/mp4")
            val send = Intent(Intent.ACTION_SEND).apply {
                type = mime
                putExtra(Intent.EXTRA_STREAM, uri)
                call.getString("text")?.let { putExtra(Intent.EXTRA_TEXT, it) }
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            val chooser = Intent.createChooser(send, call.getString("title") ?: "Share karo")
            activity.startActivity(chooser)
            call.resolve()
        } catch (e: Throwable) { call.reject(e.message ?: e.toString(), "SHARE_ERROR") }
    }

    // ------------------------------------------------------------- secrets
    @PluginMethod
    fun secretGet(call: PluginCall) = bg(call) {
        val k = call.getString("key") ?: throw IOException("key required")
        val v = secrets.get(k)
        call.resolve(JSObject().apply { put("value", v ?: JSObject.NULL) })
    }

    @PluginMethod
    fun secretSet(call: PluginCall) = bg(call) {
        val k = call.getString("key") ?: throw IOException("key required")
        val v = call.getString("value") ?: throw IOException("value required")
        secrets.set(k, v); call.resolve()
    }

    @PluginMethod
    fun secretDelete(call: PluginCall) = bg(call) {
        secrets.delete(call.getString("key") ?: throw IOException("key required")); call.resolve()
    }

    // ------------------------------------------------------------- device info
    @PluginMethod
    fun deviceInfo(call: PluginCall) {
        val am = context.getSystemService(android.app.ActivityManager::class.java)
        val mi = android.app.ActivityManager.MemoryInfo().also { am.getMemoryInfo(it) }
        val wv = androidx.webkit.WebViewCompat.getCurrentWebViewPackage(context)
        call.resolve(JSObject().apply {
            put("sdkInt", Build.VERSION.SDK_INT)
            put("model", Build.MODEL); put("manufacturer", Build.MANUFACTURER)
            put("abis", JSArray(Build.SUPPORTED_ABIS.toList()))
            put("totalMemBytes", mi.totalMem); put("availMemBytes", mi.availMem)
            put("heapMaxBytes", Runtime.getRuntime().maxMemory())
            put("cpus", Runtime.getRuntime().availableProcessors())
            put("freeBytes", context.filesDir.usableSpace)
            put("webViewPackage", wv?.packageName ?: JSObject.NULL)
            put("webViewVersion", wv?.versionName ?: JSObject.NULL)
        })
    }
}

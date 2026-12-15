package com.anshul.studio47.files

import android.content.Context
import android.content.res.AssetFileDescriptor
import android.net.Uri
import android.util.Base64
import android.webkit.MimeTypeMap
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import com.getcapacitor.Bridge
import com.getcapacitor.BridgeWebViewClient
import java.io.File
import java.io.FileInputStream
import java.io.FilterInputStream
import java.io.InputStream

/**
 * Range-capable media route for the WebView:
 *   https://localhost/_s47_media_/<base64url(content-uri | absolute app path)>/<name>
 *
 * Capacitor's own /_capacitor_content_/ route answers Range requests without seeking
 * (it always streams from byte 0) and caps sizes at 2 GB, which breaks <video> seeking and
 * mediabunny range reads on large files. This route seeks with the file channel and
 * returns proper 206 / Content-Range / Content-Length, so a 500 MB+ video streams in
 * small slices instead of being loaded into JS memory.
 */
object MediaRoute {
    const val PREFIX = "/_s47_media_/"

    fun encode(target: String): String =
        Base64.encodeToString(target.toByteArray(Charsets.UTF_8), Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)

    fun urlFor(bridge: Bridge?, target: String, name: String?): String {
        val base = bridge?.localUrl ?: "https://localhost"
        val safeName = Uri.encode((name ?: target.substringAfterLast('/')).ifEmpty { "media" })
        return "$base$PREFIX${encode(target)}/$safeName"
    }

    fun allowedFile(context: Context, f: File): Boolean {
        val p = f.canonicalPath
        val roots = listOfNotNull(context.filesDir, context.cacheDir, context.getExternalFilesDir(null), context.externalCacheDir)
        return roots.any { p.startsWith(it.canonicalPath + File.separator) }
    }

    private class Bounded(inp: InputStream, private var left: Long) : FilterInputStream(inp) {
        override fun read(): Int { if (left <= 0) return -1; val r = super.read(); if (r >= 0) left--; return r }
        override fun read(b: ByteArray, off: Int, len: Int): Int {
            if (left <= 0) return -1
            val r = super.read(b, off, minOf(len.toLong(), left).toInt()); if (r > 0) left -= r; return r
        }
        override fun available(): Int = minOf(super.available().toLong(), left).toInt()
    }

    fun handle(context: Context, request: WebResourceRequest): WebResourceResponse {
        val headers = HashMap<String, String>().apply {
            put("Accept-Ranges", "bytes"); put("Cache-Control", "no-store"); put("Access-Control-Allow-Origin", "*")
        }
        try {
            val seg = request.url.path!!.removePrefix(PREFIX).substringBefore('/')
            val target = String(Base64.decode(seg, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING), Charsets.UTF_8)
            val stream: FileInputStream
            val total: Long
            var afd: AssetFileDescriptor? = null
            var mime: String? = null
            val base: Long
            if (target.startsWith("content://")) {
                val uri = Uri.parse(target)
                afd = context.contentResolver.openAssetFileDescriptor(uri, "r") ?: return notFound(headers)
                // raw fd stream: its channel position is absolute (AssetFileDescriptor's own stream
                // re-bases the channel on newer Android versions)
                stream = android.os.ParcelFileDescriptor.AutoCloseInputStream(afd.parcelFileDescriptor)
                base = if (afd.startOffset > 0) afd.startOffset else 0L
                total = if (afd.length >= 0) afd.length else afd.parcelFileDescriptor.statSize // -1 = unknown
                mime = context.contentResolver.getType(uri)
            } else {
                val f = File(target.removePrefix("file://"))
                if (!f.isFile || !allowedFile(context, f)) return notFound(headers)
                stream = FileInputStream(f)
                base = 0L
                total = f.length()
            }
            if (mime == null) {
                val ext = MimeTypeMap.getFileExtensionFromUrl(request.url.lastPathSegment ?: target).lowercase()
                mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: "application/octet-stream"
            }
            val range = request.requestHeaders.entries.firstOrNull { it.key.equals("Range", true) }?.value
            when (val r = HttpRange.parse(range, total)) {
                is HttpRange.Result.Unsatisfiable -> {
                    stream.close(); afd?.close()
                    headers["Content-Range"] = "bytes */$total"
                    return WebResourceResponse(mime, null, 416, "Range Not Satisfiable", headers, "".byteInputStream())
                }
                is HttpRange.Result.Partial -> {
                    stream.channel.position(base + r.from)
                    headers["Content-Length"] = r.length.toString()
                    headers["Content-Range"] = "bytes ${r.from}-${r.to}/$total"
                    return WebResourceResponse(mime, null, 206, "Partial Content", headers, Bounded(stream, r.length))
                }
                is HttpRange.Result.Full -> {
                    stream.channel.position(base)
                    if (total >= 0) {
                        headers["Content-Length"] = total.toString()
                        return WebResourceResponse(mime, null, 200, "OK", headers, Bounded(stream, total))
                    }
                    // size unknown (some providers): stream to EOF, no Range support
                    headers.remove("Accept-Ranges")
                    return WebResourceResponse(mime, null, 200, "OK", headers, stream)
                }
            }
        } catch (e: SecurityException) {
            return WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", headers, "no permission".byteInputStream())
        } catch (e: Exception) {
            return notFound(headers)
        }
    }

    private fun notFound(h: Map<String, String>) = WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, "not found".byteInputStream())
}

/** Delegates everything to Capacitor except the /_s47_media_/ route. */
class S47WebViewClient(private val bridge: Bridge) : BridgeWebViewClient(bridge) {
    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
        val path = request.url.path
        if (path != null && path.startsWith(MediaRoute.PREFIX) && request.url.host == Uri.parse(bridge.localUrl).host) {
            return MediaRoute.handle(bridge.context, request)
        }
        return super.shouldInterceptRequest(view, request)
    }
}

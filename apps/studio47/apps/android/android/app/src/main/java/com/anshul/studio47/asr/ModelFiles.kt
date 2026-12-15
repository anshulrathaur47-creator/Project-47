package com.anshul.studio47.asr

import org.apache.commons.compress.archivers.tar.TarArchiveInputStream
import org.apache.commons.compress.compressors.bzip2.BZip2CompressorInputStream
import java.io.BufferedInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.FilterInputStream
import java.io.IOException
import java.io.InputStream
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL
import java.security.DigestInputStream
import java.security.MessageDigest
import java.util.concurrent.CancellationException

/**
 * Pure (Android-free) model-file plumbing, unit-tested on the JVM:
 *  - [ResumableDownload]: HTTP download into a .part file with Range resume
 *  - [verifyFile]: size + sha256
 *  - [extractModelArchive]: tar.bz2 -> flat dir with only the files the app needs
 */
fun interface ModelProgress { fun onProgress(phase: String, loaded: Long, total: Long, file: String) }

class ResumableDownload(
    private val maxAttemptsWithoutProgress: Int = 5,
    private val backoffMs: (Int) -> Long = { 1000L * it },
    private val connectTimeoutMs: Int = 20_000,
    private val readTimeoutMs: Int = 30_000,
) {
    /**
     * Downloads [url] into [part] until it has exactly [expected] bytes, resuming from what is
     * already there. A 206 is only appended when its Content-Range starts at the resume offset;
     * a 200 (server ignored Range) restarts from 0. A failed attempt that still made progress does
     * not count against the retry budget, so a long download survives many network blips.
     */
    fun run(url: String, part: File, expected: Long, name: String, isCancelled: () -> Boolean, p: ModelProgress) {
        part.parentFile?.mkdirs()
        var failures = 0
        var restartedOn416 = false
        while (true) {
            if (isCancelled()) throw CancellationException("cancelled")
            var have = if (part.isFile) part.length() else 0L
            if (have > expected) { part.delete(); have = 0 }
            if (have == expected) return
            val before = have
            val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = true
                connectTimeout = connectTimeoutMs
                readTimeout = readTimeoutMs
                setRequestProperty("User-Agent", "Studio47-Android")
                setRequestProperty("Accept-Encoding", "identity")
                if (have > 0) setRequestProperty("Range", "bytes=$have-")
            }
            try {
                val code = conn.responseCode
                if (code == 416) {
                    // our partial file does not fit the server's file: start over once
                    if (restartedOn416) throw IOException("HTTP_416: $name")
                    restartedOn416 = true
                    part.delete()
                    continue
                }
                if (code != 200 && code != 206) {
                    val err = IOException("HTTP_$code: $name")
                    if (code in 400..499 && code != 408 && code != 429) throw FatalDownloadError(err)
                    throw err
                }
                if (code == 206) {
                    val cr = conn.getHeaderField("Content-Range")
                    val start = parseContentRangeStart(cr)
                    val totalFromServer = parseContentRangeTotal(cr)
                    if (totalFromServer != null && totalFromServer != expected) {
                        throw FatalDownloadError(IOException("SIZE_MISMATCH: $name server=$totalFromServer expected=$expected"))
                    }
                    if (start != have) { // wrong slice: never append it
                        part.delete(); have = 0
                        throw IOException("bad Content-Range '$cr' for resume at $before")
                    }
                } else {
                    if (have > 0) have = 0 // server ignored Range
                    val len = conn.contentLengthLong
                    if (len >= 0 && len != expected) throw FatalDownloadError(IOException("SIZE_MISMATCH: $name server=$len expected=$expected"))
                }
                RandomAccessFile(part, "rw").use { raf ->
                    raf.setLength(have); raf.seek(have)
                    conn.inputStream.use { ins ->
                        val buf = ByteArray(256 * 1024)
                        var loaded = have
                        var lastEmit = 0L
                        while (true) {
                            if (isCancelled()) throw CancellationException("cancelled")
                            val n = ins.read(buf)
                            if (n < 0) break
                            if (loaded + n > expected) throw FatalDownloadError(IOException("SIZE_MISMATCH: $name is bigger than $expected"))
                            raf.write(buf, 0, n)
                            loaded += n
                            val now = System.nanoTime()
                            if (now - lastEmit > 250_000_000L) { lastEmit = now; p.onProgress("download", loaded, expected, name) }
                        }
                        p.onProgress("download", loaded, expected, name)
                    }
                }
                if (part.length() == expected) return
                throw IOException("incomplete: ${part.length()} / $expected")
            } catch (e: CancellationException) {
                throw e
            } catch (e: FatalDownloadError) {
                if (e.cause is IOException && (e.cause as IOException).message?.startsWith("SIZE_MISMATCH") == true) part.delete()
                throw e.cause as IOException
            } catch (e: IOException) {
                val now = if (part.isFile) part.length() else 0L
                if (now > before) failures = 0 else failures++
                if (failures >= maxAttemptsWithoutProgress) throw e
                val wait = backoffMs(failures.coerceAtLeast(1))
                val until = System.currentTimeMillis() + wait
                while (System.currentTimeMillis() < until) {
                    if (isCancelled()) throw CancellationException("cancelled")
                    Thread.sleep(minOf(100L, wait))
                }
            } finally {
                conn.disconnect()
            }
        }
    }

    private class FatalDownloadError(cause: IOException) : RuntimeException(cause)

    companion object {
        private val CR = Regex("""^\s*bytes\s+(\d+)-(\d+)/(\d+|\*)\s*$""", RegexOption.IGNORE_CASE)
        fun parseContentRangeStart(v: String?): Long? = v?.let { CR.find(it)?.groupValues?.get(1)?.toLongOrNull() }
        fun parseContentRangeTotal(v: String?): Long? = v?.let { CR.find(it)?.groupValues?.get(3)?.toLongOrNull() }
    }
}

fun sha256Hex(f: File, isCancelled: () -> Boolean = { false }, onBytes: (Long) -> Unit = {}): String {
    val md = MessageDigest.getInstance("SHA-256")
    FileInputStream(f).use { ins ->
        val buf = ByteArray(1 shl 20)
        var done = 0L
        while (true) {
            if (isCancelled()) throw CancellationException("cancelled")
            val n = ins.read(buf); if (n < 0) break
            md.update(buf, 0, n); done += n; onBytes(done)
        }
    }
    return md.digest().joinToString("") { "%02x".format(it) }
}

/** Throws SIZE_MISMATCH / SHA256_MISMATCH (and deletes the file) when it is not the expected one. */
fun verifyFile(f: File, expected: Long, sha: String, name: String, isCancelled: () -> Boolean, p: ModelProgress) {
    if (f.length() != expected) { val l = f.length(); f.delete(); throw IOException("SIZE_MISMATCH: $name $l != $expected") }
    var lastEmit = 0L
    val hex = sha256Hex(f, isCancelled) { done ->
        val now = System.nanoTime()
        if (now - lastEmit > 250_000_000L) { lastEmit = now; p.onProgress("verify", done, expected, name) }
    }
    if (!hex.equals(sha, ignoreCase = true)) { f.delete(); throw IOException("SHA256_MISMATCH: $name") }
    p.onProgress("verify", expected, expected, name)
}

private class CountingInputStream(inp: InputStream) : FilterInputStream(inp) {
    var count = 0L
    override fun read(): Int { val r = super.read(); if (r >= 0) count++; return r }
    override fun read(b: ByteArray, off: Int, len: Int): Int { val r = super.read(b, off, len); if (r > 0) count += r; return r }
    override fun skip(n: Long): Long { val r = super.skip(n); if (r > 0) count += r; return r }
}

data class ExtractResult(val model: Boolean, val tokens: Boolean, val vad: Boolean, val sha256: String, val compressedBytes: Long)

/**
 * Streams a sherpa-onnx model .tar.bz2 into [outDir] (flat). Only regular-file entries named
 * model.int8.onnx / model.onnx / tokens.txt / LICENSE / silero_vad.onnx are written, by base name
 * only, so "../" names, absolute paths, symlinks and hard links can never escape [outDir].
 * The sha256 of the compressed stream is computed on the way (the rest of the stream is drained).
 */
fun extractModelArchive(input: InputStream, compressedSize: Long, outDir: File, isCancelled: () -> Boolean, p: ModelProgress, label: String = "archive"): ExtractResult {
    outDir.deleteRecursively(); outDir.mkdirs()
    val md = MessageDigest.getInstance("SHA-256")
    val counting = CountingInputStream(DigestInputStream(BufferedInputStream(input, 1 shl 16), md))
    var gotModel = false; var gotTokens = false; var gotVad = false
    val bz = BZip2CompressorInputStream(counting)
    val tar = TarArchiveInputStream(bz)
    val buf = ByteArray(1 shl 16)
    var lastEmit = 0L
    while (true) {
        if (isCancelled()) throw CancellationException("cancelled")
        val entry = tar.nextEntry ?: break
        if (!entry.isFile || entry.isSymbolicLink || entry.isLink) continue
        val base = entry.name.replace('\\', '/').trimEnd('/').substringAfterLast('/')
        val destName = when (base) {
            "model.int8.onnx", "model.onnx" -> "model.int8.onnx"
            "tokens.txt", "LICENSE", "silero_vad.onnx" -> base
            else -> null
        } ?: continue
        val dest = File(outDir, destName)
        FileOutputStream(dest).use { os ->
            while (true) {
                if (isCancelled()) throw CancellationException("cancelled")
                val n = tar.read(buf); if (n < 0) break
                os.write(buf, 0, n)
                val now = System.nanoTime()
                if (now - lastEmit > 250_000_000L) { lastEmit = now; p.onProgress("extract", counting.count, compressedSize, base) }
            }
        }
        when (destName) { "model.int8.onnx" -> gotModel = true; "tokens.txt" -> gotTokens = true; "silero_vad.onnx" -> gotVad = true }
    }
    // drain tar padding / trailing bytes so the digest covers the whole file
    while (true) { if (isCancelled()) throw CancellationException("cancelled"); if (counting.read(buf) < 0) break }
    val hex = md.digest().joinToString("") { "%02x".format(it) }
    p.onProgress("extract", counting.count, maxOf(compressedSize, counting.count), label)
    return ExtractResult(gotModel, gotTokens, gotVad, hex, counting.count)
}

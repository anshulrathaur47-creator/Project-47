package com.anshul.studio47.asr

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream
import java.util.concurrent.CancellationException

/**
 * Owns filesDir/models: download (HTTP Range resume), verify (size + sha256), extract
 * (tar.bz2 via commons-compress), import from SAF, remove.
 *
 * Layout:
 *   filesDir/models/asr/omnilingual-300m/{model.int8.onnx,tokens.txt,LICENSE}
 *   filesDir/models/vad/silero_vad.onnx
 *   filesDir/models/.partial/<file>.part   (resumable downloads)
 */
class ModelStore(private val context: Context) {
    companion object {
        const val MODEL_ID = "sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12"
        const val MODEL_URL =
            "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$MODEL_ID.tar.bz2"
        const val MODEL_ARCHIVE_BYTES = 292_571_207L
        const val MODEL_ARCHIVE_SHA256 = "cdcd0559c7c73efed54209a926e321afc914d046c5fdbf3665f00dc78180e5ed"
        const val MODEL_ONNX_BYTES = 365_352_120L
        const val TOKENS_BYTES = 86_423L
        const val VAD_URL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx"
        const val VAD_BYTES = 643_854L
        const val VAD_SHA256 = "9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6"
        /** archive + unpacked model, with a little headroom */
        const val SPACE_NEEDED_DOWNLOAD = MODEL_ARCHIVE_BYTES + MODEL_ONNX_BYTES + 32L * 1024 * 1024
    }

    fun interface Progress { fun onProgress(phase: String, loaded: Long, total: Long, file: String) }

    private val downloader = ResumableDownload()
    private fun mp(p: Progress) = ModelProgress { ph, l, t, f -> p.onProgress(ph, l, t, f) }

    val root = File(context.filesDir, "models")
    val asrDir = File(root, "asr/omnilingual-300m")
    val vadDir = File(root, "vad")
    val partialDir = File(root, ".partial")
    val modelFile get() = File(asrDir, "model.int8.onnx")
    val tokensFile get() = File(asrDir, "tokens.txt")
    val vadFile get() = File(vadDir, "silero_vad.onnx")
    private val archivePart get() = File(partialDir, "$MODEL_ID.tar.bz2.part")
    private val vadPart get() = File(partialDir, "silero_vad.onnx.part")
    private val verifiedMarker get() = File(asrDir, ".verified")

    fun asrReady(): Boolean = modelFile.isFile && modelFile.length() > 0 && tokensFile.isFile && tokensFile.length() > 0
    fun vadReady(): Boolean = vadFile.isFile && vadFile.length() > 0

    data class Status(
        val installed: Boolean, val vad: Boolean, val verified: Boolean, val modelBytes: Long,
        val partialBytes: Long, val totalBytes: Long, val freeBytes: Long, val dir: String,
    )

    fun status(): Status = Status(
        installed = asrReady(),
        vad = vadReady(),
        verified = verifiedMarker.isFile,
        modelBytes = (if (modelFile.isFile) modelFile.length() else 0) + (if (tokensFile.isFile) tokensFile.length() else 0),
        partialBytes = if (archivePart.isFile) archivePart.length() else 0,
        totalBytes = MODEL_ARCHIVE_BYTES,
        freeBytes = context.filesDir.usableSpace,
        dir = asrDir.absolutePath,
    )

    // ---------------------------------------------------------------- download
    fun download(modelUrl: String?, vadUrl: String?, isCancelled: () -> Boolean, p: Progress) {
        root.mkdirs(); partialDir.mkdirs()
        if (!vadReady()) {
            downloader.run(vadUrl ?: VAD_URL, vadPart, VAD_BYTES, "silero_vad.onnx", isCancelled, mp(p))
            p.onProgress("verify", 0, VAD_BYTES, "silero_vad.onnx")
            verifyFile(vadPart, VAD_BYTES, VAD_SHA256, "silero_vad.onnx", isCancelled, mp(p))
            vadDir.mkdirs()
            if (!vadPart.renameTo(vadFile)) throw IOException("rename failed: $vadFile")
        }
        if (asrReady()) { p.onProgress("done", 1, 1, MODEL_ID); return }
        val already = if (archivePart.isFile) archivePart.length() else 0L
        val need = SPACE_NEEDED_DOWNLOAD - already
        if (context.filesDir.usableSpace < need) {
            throw IOException("NO_SPACE: ${need / (1024 * 1024)} MB khali jagah chahiye, sirf ${context.filesDir.usableSpace / (1024 * 1024)} MB hai")
        }
        downloader.run(modelUrl ?: MODEL_URL, archivePart, MODEL_ARCHIVE_BYTES, "$MODEL_ID.tar.bz2", isCancelled, mp(p))
        p.onProgress("verify", 0, MODEL_ARCHIVE_BYTES, "$MODEL_ID.tar.bz2")
        verifyFile(archivePart, MODEL_ARCHIVE_BYTES, MODEL_ARCHIVE_SHA256, "$MODEL_ID.tar.bz2", isCancelled, mp(p))
        FileInputStream(archivePart).use { extractArchive(it, archivePart.length(), isCancelled, p) }
        archivePart.delete()
        verifiedMarker.writeText(MODEL_ARCHIVE_SHA256)
        p.onProgress("done", 1, 1, MODEL_ID)
    }

    /** Streams a .tar.bz2 into a temp dir, then atomically swaps it in as [asrDir]. Returns the archive sha256. */
    fun extractArchive(input: InputStream, compressedSize: Long, isCancelled: () -> Boolean, p: Progress): String {
        val tmp = File(root, "asr/.extract-tmp")
        val r = try {
            extractModelArchive(input, compressedSize, tmp, isCancelled, { ph, l, t, f -> p.onProgress(ph, l, t, f) }, MODEL_ID)
        } catch (e: Throwable) { tmp.deleteRecursively(); throw e }
        if (!r.model || !r.tokens) { tmp.deleteRecursively(); throw IOException("BAD_ARCHIVE: model.int8.onnx / tokens.txt nahi mila") }
        if (r.vad) { vadDir.mkdirs(); if (!File(tmp, "silero_vad.onnx").renameTo(vadFile)) File(tmp, "silero_vad.onnx").delete() }
        installDir(tmp)
        return r.sha256
    }

    private fun installDir(tmp: File) {
        val old = File(root, "asr/.old")
        old.deleteRecursively()
        if (asrDir.exists() && !asrDir.renameTo(old)) asrDir.deleteRecursively()
        asrDir.parentFile?.mkdirs()
        if (!tmp.renameTo(asrDir)) throw IOException("install rename failed")
        old.deleteRecursively()
    }

    // ---------------------------------------------------------------- import
    data class Picked(val uri: Uri, val name: String, val size: Long)

    fun describe(uri: Uri): Picked {
        var name = uri.lastPathSegment ?: "file"
        var size = -1L
        if (uri.scheme == "file") {
            val f = File(uri.path!!); return Picked(uri, f.name, f.length())
        }
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { c ->
            if (c.moveToFirst()) {
                val ni = c.getColumnIndex(OpenableColumns.DISPLAY_NAME); if (ni >= 0 && !c.isNull(ni)) name = c.getString(ni)
                val si = c.getColumnIndex(OpenableColumns.SIZE); if (si >= 0 && !c.isNull(si)) size = c.getLong(si)
            }
        }
        return Picked(uri, name, size)
    }

    private fun open(uri: Uri): InputStream =
        if (uri.scheme == "file") FileInputStream(uri.path!!)
        else context.contentResolver.openInputStream(uri) ?: throw IOException("cannot open $uri")

    /** Accepts one .tar.bz2, or model .onnx + tokens.txt (+ optional silero_vad.onnx). */
    fun import(uris: List<Uri>, isCancelled: () -> Boolean, p: Progress): Map<String, Any> {
        root.mkdirs()
        val picked = uris.map { describe(it) }
        val archive = picked.firstOrNull { it.name.endsWith(".tar.bz2") || it.name.endsWith(".tbz2") }
        if (archive != null) {
            if (context.filesDir.usableSpace < MODEL_ONNX_BYTES + 16L * 1024 * 1024) throw IOException("NO_SPACE: ~370 MB khali jagah chahiye")
            val size = if (archive.size > 0) archive.size else MODEL_ARCHIVE_BYTES
            val sha = open(archive.uri).use { extractArchive(it, size, isCancelled, p) }
            val exact = modelFile.length() == MODEL_ONNX_BYTES && tokensFile.length() == TOKENS_BYTES
            // the same sha256 as a download -> fully verified; otherwise only an exact size match counts
            when {
                sha.equals(MODEL_ARCHIVE_SHA256, true) -> verifiedMarker.writeText(MODEL_ARCHIVE_SHA256)
                exact -> verifiedMarker.writeText("imported-size-match")
                else -> verifiedMarker.delete()
            }
        } else {
            val vad = picked.firstOrNull { it.name.contains("silero", true) && it.name.endsWith(".onnx") }
            val model = picked.firstOrNull { it.name.endsWith(".onnx") && it !== vad }
            val tokens = picked.firstOrNull { it.name.endsWith(".txt") }
            if (vad != null) { vadDir.mkdirs(); copy(vad, vadFile, isCancelled, p) }
            if (model != null || tokens != null) {
                if (model == null || tokens == null) throw IOException("IMPORT_INCOMPLETE: model.int8.onnx aur tokens.txt dono chuno (ya .tar.bz2)")
                val tmp = File(root, "asr/.extract-tmp"); tmp.deleteRecursively(); tmp.mkdirs()
                copy(model, File(tmp, "model.int8.onnx"), isCancelled, p)
                copy(tokens, File(tmp, "tokens.txt"), isCancelled, p)
                installDir(tmp)
                val exact = modelFile.length() == MODEL_ONNX_BYTES && tokensFile.length() == TOKENS_BYTES
                if (exact) verifiedMarker.writeText("imported-size-match") else verifiedMarker.delete()
            } else if (vad == null) {
                throw IOException("IMPORT_UNKNOWN: .tar.bz2, ya model.int8.onnx + tokens.txt chuno")
            }
        }
        p.onProgress("done", 1, 1, MODEL_ID)
        return mapOf("files" to picked.map { it.name })
    }

    private fun copy(src: Picked, dest: File, isCancelled: () -> Boolean, p: Progress) {
        val tmp = File(dest.parentFile, dest.name + ".tmp")
        open(src.uri).use { ins ->
            FileOutputStream(tmp).use { os ->
                val buf = ByteArray(1 shl 18)
                var done = 0L; var lastEmit = 0L
                while (true) {
                    if (isCancelled()) { tmp.delete(); throw CancellationException("cancelled") }
                    val n = ins.read(buf); if (n < 0) break
                    os.write(buf, 0, n); done += n
                    val now = System.nanoTime()
                    if (now - lastEmit > 250_000_000L) { lastEmit = now; p.onProgress("import", done, src.size, src.name) }
                }
            }
        }
        if (!tmp.renameTo(dest)) throw IOException("rename failed: $dest")
    }

    fun remove(keepPartial: Boolean = false) {
        asrDir.deleteRecursively()
        File(root, "asr/.extract-tmp").deleteRecursively()
        File(root, "asr/.old").deleteRecursively()
        if (!keepPartial) partialDir.deleteRecursively()
    }
}

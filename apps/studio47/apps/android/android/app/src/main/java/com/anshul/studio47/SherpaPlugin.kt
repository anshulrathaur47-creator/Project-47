package com.anshul.studio47

import android.app.Activity
import android.content.Intent
import android.net.Uri
import androidx.activity.result.ActivityResult
import com.anshul.studio47.asr.AsrWordGrouper
import com.anshul.studio47.asr.AudioDecoder
import com.anshul.studio47.asr.ModelStore
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.k2fsa.sherpa.onnx.OfflineModelConfig
import com.k2fsa.sherpa.onnx.OfflineOmnilingualAsrCtcModelConfig
import com.k2fsa.sherpa.onnx.OfflineRecognizer
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig
import com.k2fsa.sherpa.onnx.SileroVadModelConfig
import com.k2fsa.sherpa.onnx.Vad
import com.k2fsa.sherpa.onnx.VadModelConfig
import java.io.BufferedInputStream
import java.io.DataInputStream
import java.io.EOFException
import java.io.File
import java.io.FileInputStream
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.UUID
import java.util.concurrent.CancellationException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Offline ASR for the WebView: sherpa-onnx 2.0.4 + Omnilingual 300M CTC int8 + Silero VAD.
 * JS contract: packages/platform/src/capacitor-plugins.ts (SherpaPlugin).
 */
@CapacitorPlugin(name = "Sherpa")
class SherpaPlugin : Plugin() {
    private lateinit var store: ModelStore
    private val asrExec: ExecutorService = Executors.newSingleThreadExecutor { r -> Thread(r, "s47-asr").apply { priority = Thread.NORM_PRIORITY - 1 } }
    private val modelExec: ExecutorService = Executors.newSingleThreadExecutor { r -> Thread(r, "s47-model") }
    private val modelBusy = AtomicBoolean(false)
    private val modelCancel = AtomicBoolean(false)
    private val jobs = ConcurrentHashMap<String, AtomicBoolean>()
    @Volatile private var recognizer: OfflineRecognizer? = null
    @Volatile private var recognizerThreads = 0

    override fun load() {
        store = ModelStore(context)
    }

    override fun handleOnDestroy() {
        modelCancel.set(true)
        jobs.values.forEach { it.set(true) }
        asrExec.execute { releaseRecognizer() }
        asrExec.shutdown(); modelExec.shutdown()
    }

    private fun releaseRecognizer() {
        try { recognizer?.release() } catch (_: Throwable) {}
        recognizer = null
    }

    // ---------------------------------------------------------------- model
    private fun statusJson(): JSObject {
        val s = store.status()
        return JSObject().apply {
            put("modelId", ModelStore.MODEL_ID)
            put("installed", s.installed)
            put("vad", s.vad)
            put("verified", s.verified)
            put("state", when {
                modelBusy.get() -> "busy"
                s.installed -> "ready"
                s.partialBytes > 0 -> "partial"
                else -> "missing"
            })
            put("modelBytes", s.modelBytes)
            put("partialBytes", s.partialBytes)
            put("totalBytes", s.totalBytes)
            put("freeBytes", s.freeBytes)
            put("dir", s.dir)
            put("loaded", recognizer != null)
        }
    }

    @PluginMethod
    fun modelStatus(call: PluginCall) = call.resolve(statusJson())

    private fun emitModel(phase: String, loaded: Long, total: Long, file: String) {
        notifyListeners("modelProgress", JSObject().apply {
            put("phase", phase); put("loaded", loaded); put("total", total)
            put("fraction", if (total > 0) (loaded.toDouble() / total).coerceIn(0.0, 1.0) else 0.0)
            put("file", file)
        })
    }

    private fun runModelJob(call: PluginCall, job: () -> JSObject?) {
        if (!modelBusy.compareAndSet(false, true)) { call.reject("Model ka kaam pehle se chal raha hai", "BUSY"); return }
        modelCancel.set(false)
        modelExec.execute {
            try {
                // the recognizer must not hold the old files open while they are replaced
                asrExec.submit { releaseRecognizer() }.get()
                val extra = job()
                val res = statusJson()
                extra?.keys()?.forEach { k -> res.put(k, extra.get(k)) }
                call.resolve(res)
            } catch (e: CancellationException) {
                emitModel("cancelled", 0, 0, "")
                call.reject("Cancel ho gaya", "CANCELLED")
            } catch (e: Throwable) {
                val msg = e.message ?: e.toString()
                emitModel("error", 0, 0, msg)
                val code = msg.substringBefore(':').takeIf { it.matches(Regex("[A-Z_]+")) } ?: "MODEL_ERROR"
                call.reject(msg, code, Exception(e))
            } finally {
                modelBusy.set(false)
            }
        }
    }

    @PluginMethod
    fun downloadModel(call: PluginCall) {
        val url = call.getString("url")
        val vadUrl = call.getString("vadUrl")
        runModelJob(call) {
            store.download(url, vadUrl, { modelCancel.get() }) { ph, l, t, f -> emitModel(ph, l, t, f) }
            null
        }
    }

    @PluginMethod
    fun cancelModelJob(call: PluginCall) {
        modelCancel.set(true)
        call.resolve()
    }

    @PluginMethod
    fun importModel(call: PluginCall) {
        val uris = ArrayList<Uri>()
        call.getString("uri")?.let { uris.add(Uri.parse(it)) }
        call.getArray("uris")?.let { arr -> for (i in 0 until arr.length()) uris.add(Uri.parse(arr.getString(i))) }
        if (uris.isEmpty()) {
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "*/*"
                putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            }
            startActivityForResult(call, intent, "onImportPicked")
            return
        }
        doImport(call, uris)
    }

    @ActivityCallback
    private fun onImportPicked(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val data = result.data
        if (result.resultCode != Activity.RESULT_OK || data == null) { call.reject("Koi file nahi chuni", "CANCELLED"); return }
        val uris = ArrayList<Uri>()
        data.clipData?.let { cd -> for (i in 0 until cd.itemCount) uris.add(cd.getItemAt(i).uri) }
        if (uris.isEmpty()) data.data?.let { uris.add(it) }
        doImport(call, uris)
    }

    private fun doImport(call: PluginCall, uris: List<Uri>) {
        runModelJob(call) {
            val r = store.import(uris, { modelCancel.get() }) { ph, l, t, f -> emitModel(ph, l, t, f) }
            JSObject().apply { put("importedFiles", JSArray(r["files"] as List<*>)) }
        }
    }

    @PluginMethod
    fun removeModel(call: PluginCall) {
        val keepPartial = call.getBoolean("keepPartial", false) ?: false
        runModelJob(call) { store.remove(keepPartial); null }
    }

    // ---------------------------------------------------------------- ASR
    @PluginMethod
    fun transcribe(call: PluginCall) {
        val uri = call.getString("uri")
        val path = call.getString("path")
        if (uri.isNullOrEmpty() && path.isNullOrEmpty()) { call.reject("uri ya path dena zaroori hai", "BAD_ARGS"); return }
        if (!store.asrReady()) { call.reject("ASR model abhi install nahi hai. Pehle download ya import karo.", "MODEL_MISSING"); return }
        if (modelBusy.get()) { call.reject("Model abhi download/import ho raha hai", "BUSY"); return }
        val jobId = call.getString("jobId") ?: UUID.randomUUID().toString()
        val lang = call.getString("lang") ?: "auto"
        val threads = (call.getInt("numThreads") ?: minOf(4, Runtime.getRuntime().availableProcessors())).coerceIn(1, 8)
        val cancel = AtomicBoolean(false)
        jobs[jobId] = cancel
        asrExec.execute {
            val pcm = File(context.cacheDir, "asr/$jobId.pcm")
            val t0 = System.currentTimeMillis()
            try {
                pcm.parentFile?.mkdirs()
                emitAsr(jobId, "decode-audio", 0.0)
                val dec = AudioDecoder.decodeTo16kMono(context, uri, path, pcm, { cancel.get() }) { f ->
                    emitAsr(jobId, "decode-audio", 0.25 * f)
                }
                val sr = AudioDecoder.TARGET_RATE
                emitAsr(jobId, "vad", 0.25)
                val segments = if (store.vadReady()) runVad(pcm, dec.samples, cancel) { f -> emitAsr(jobId, "vad", 0.25 + 0.1 * f) } else null
                val chunks = if (segments == null || segments.isEmpty()) AsrWordGrouper.fixedChunks(dec.samples, sr)
                    else AsrWordGrouper.planChunks(segments, dec.samples, sr)
                val rec = ensureRecognizer(threads)
                val lists = ArrayList<List<AsrWordGrouper.Word>>()
                RandomAccessFile(pcm, "r").use { raf ->
                    chunks.forEachIndexed { i, c ->
                        if (cancel.get()) throw CancellationException("cancelled")
                        val samples = readPcm(raf, c.start, c.length.toInt())
                        val stream = rec.createStream()
                        try {
                            stream.acceptWaveform(samples, sr)
                            rec.decode(stream)
                            val r = rec.getResult(stream)
                            val words = AsrWordGrouper.groupTokens(r.tokens, r.timestamps, c.start.toDouble() / sr, c.speechEnd.toDouble() / sr)
                            lists.add(words)
                            emitAsr(jobId, "asr", 0.35 + 0.65 * (i + 1) / chunks.size, i + 1, chunks.size, words)
                        } finally {
                            stream.release()
                        }
                    }
                }
                val words = AsrWordGrouper.mergeChunks(lists)
                val elapsed = System.currentTimeMillis() - t0
                val arr = JSArray()
                for (w in words) arr.put(JSObject().apply { put("w", w.w); put("t", w.t); put("e", w.e) })
                val text = AsrWordGrouper.joinText(words)
                emitAsr(jobId, "done", 1.0)
                call.resolve(JSObject().apply {
                    put("jobId", jobId)
                    put("words", arr)
                    put("text", text)
                    put("durationSec", AsrWordGrouper.round3(dec.durationSec))
                    put("chunks", chunks.size)
                    put("vad", segments != null && segments.isNotEmpty())
                    put("elapsedMs", elapsed)
                    put("rtf", if (dec.durationSec > 0) AsrWordGrouper.round3(elapsed / 1000.0 / dec.durationSec) else 0.0)
                    put("lang", lang)
                    put("script", detectScript(text))
                    put("source", JSObject().apply { put("mime", dec.mime); put("sampleRate", dec.srcRate); put("channels", dec.srcChannels) })
                })
            } catch (e: CancellationException) {
                emitAsr(jobId, "cancelled", 0.0)
                call.reject("ASR cancel ho gaya", "CANCELLED")
            } catch (e: OutOfMemoryError) {
                releaseRecognizer()
                call.reject("Memory kam pad gayi (OOM). Doosre apps band karke dobara try karo.", "OOM")
            } catch (e: Throwable) {
                val msg = e.message ?: e.toString()
                val code = msg.substringBefore(':').takeIf { it.matches(Regex("[A-Z_]+")) } ?: "ASR_ERROR"
                call.reject(msg, code, Exception(e))
            } finally {
                pcm.delete()
                jobs.remove(jobId)
            }
        }
    }

    @PluginMethod
    fun cancelTranscribe(call: PluginCall) {
        val id = call.getString("jobId")
        if (id != null) jobs[id]?.set(true) else jobs.values.forEach { it.set(true) }
        call.resolve()
    }

    /** Frees the ~400 MB native model memory; the next transcribe() reloads it. */
    @PluginMethod
    fun unloadModel(call: PluginCall) {
        asrExec.execute { releaseRecognizer(); call.resolve() }
    }

    private fun ensureRecognizer(threads: Int): OfflineRecognizer {
        recognizer?.let { if (recognizerThreads == threads) return it }
        releaseRecognizer()
        val cfg = OfflineRecognizerConfig(
            modelConfig = OfflineModelConfig(
                omnilingual = OfflineOmnilingualAsrCtcModelConfig(model = store.modelFile.absolutePath),
                tokens = store.tokensFile.absolutePath,
                numThreads = threads,
                debug = false,
                provider = "cpu",
            ),
        )
        val r = OfflineRecognizer(null, cfg)
        recognizer = r
        recognizerThreads = threads
        return r
    }

    private fun readPcm(raf: RandomAccessFile, start: Long, n: Int): FloatArray {
        val bytes = ByteArray(n * 2)
        raf.seek(start * 2)
        raf.readFully(bytes)
        val sb = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
        return FloatArray(n) { sb.get(it) / 32768f }
    }

    private fun runVad(pcm: File, total: Long, cancel: AtomicBoolean, progress: (Double) -> Unit): List<AsrWordGrouper.VadSegment> {
        val vad = Vad(
            null,
            VadModelConfig(
                sileroVadModelConfig = SileroVadModelConfig(
                    model = store.vadFile.absolutePath,
                    threshold = 0.5f,
                    minSilenceDuration = 0.25f,
                    minSpeechDuration = 0.25f,
                    windowSize = 512,
                    maxSpeechDuration = 28f,
                ),
                sampleRate = AudioDecoder.TARGET_RATE,
                numThreads = 1,
                provider = "cpu",
                debug = false,
            ),
        )
        val out = ArrayList<AsrWordGrouper.VadSegment>()
        try {
            DataInputStream(BufferedInputStream(FileInputStream(pcm), 1 shl 16)).use { ins ->
                val win = 512
                val bytes = ByteArray(win * 2)
                var read = 0L
                var lastPct = -1
                while (true) {
                    if (cancel.get()) throw CancellationException("cancelled")
                    var got = 0
                    while (got < bytes.size) { val n = ins.read(bytes, got, bytes.size - got); if (n < 0) break; got += n }
                    if (got <= 0) break
                    val ns = got / 2
                    val sb = ByteBuffer.wrap(bytes, 0, ns * 2).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
                    vad.acceptWaveform(FloatArray(ns) { sb.get(it) / 32768f })
                    while (!vad.empty()) { val s = vad.front(); out.add(AsrWordGrouper.VadSegment(s.start, s.samples.size.toLong())); vad.pop() }
                    read += ns
                    val pct = if (total > 0) (read * 100 / total).toInt() else 0
                    if (pct != lastPct) { lastPct = pct; progress(pct / 100.0) }
                    if (got < bytes.size) break
                }
            }
            vad.flush()
            while (!vad.empty()) { val s = vad.front(); out.add(AsrWordGrouper.VadSegment(s.start, s.samples.size.toLong())); vad.pop() }
        } catch (_: EOFException) {
        } finally {
            vad.release()
        }
        return out
    }

    private fun emitAsr(jobId: String, phase: String, fraction: Double, chunk: Int = 0, chunks: Int = 0, words: List<AsrWordGrouper.Word>? = null) {
        notifyListeners("asrProgress", JSObject().apply {
            put("jobId", jobId); put("phase", phase); put("fraction", fraction.coerceIn(0.0, 1.0))
            if (chunks > 0) { put("chunk", chunk); put("chunks", chunks) }
            if (words != null) {
                val arr = JSArray()
                for (w in words) arr.put(JSObject().apply { put("w", w.w); put("t", w.t); put("e", w.e) })
                put("words", arr)
            }
        })
    }

    private fun detectScript(text: String): String {
        var deva = 0; var arab = 0; var latin = 0
        for (ch in text) when (ch.code) {
            in 0x0900..0x097F -> deva++
            in 0x0600..0x06FF, in 0x0750..0x077F, in 0xFB50..0xFDFF, in 0xFE70..0xFEFF -> arab++
            in 0x41..0x5A, in 0x61..0x7A -> latin++
        }
        val tot = deva + arab + latin
        if (tot == 0) return "unknown"
        return when {
            deva * 10 >= tot * 8 -> "devanagari"
            arab * 10 >= tot * 8 -> "arabic"
            latin * 10 >= tot * 8 -> "latin"
            else -> "mixed"
        }
    }
}

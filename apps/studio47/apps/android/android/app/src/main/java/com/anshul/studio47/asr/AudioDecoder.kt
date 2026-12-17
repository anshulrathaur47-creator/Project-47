package com.anshul.studio47.asr

import android.content.Context
import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.CancellationException

/**
 * Decodes the first audio track of any container MediaExtractor understands
 * (mp4/m4a/aac, mp3, wav, ogg/opus, webm, 3gp...) into 16 kHz mono PCM16 LE,
 * streamed to [outFile] so memory stays flat for long videos.
 */
object AudioDecoder {
    const val TARGET_RATE = 16000

    data class Result(val samples: Long, val durationSec: Double, val srcRate: Int, val srcChannels: Int, val mime: String)

    fun interface Progress { fun onProgress(fraction: Double) }

    fun openExtractor(context: Context, uri: String?, path: String?): MediaExtractor {
        val ex = MediaExtractor()
        when {
            path != null && path.isNotEmpty() -> ex.setDataSource(path.removePrefix("file://"))
            uri != null && uri.startsWith("file://") -> ex.setDataSource(Uri.parse(uri).path!!)
            uri != null && uri.startsWith("/") -> ex.setDataSource(uri)
            uri != null -> {
                val afd = context.contentResolver.openAssetFileDescriptor(Uri.parse(uri), "r")
                    ?: throw IllegalArgumentException("Cannot open $uri")
                afd.use {
                    if (it.declaredLength < 0) ex.setDataSource(it.fileDescriptor)
                    else ex.setDataSource(it.fileDescriptor, it.startOffset, it.declaredLength)
                }
            }
            else -> throw IllegalArgumentException("uri or path required")
        }
        return ex
    }

    fun decodeTo16kMono(
        context: Context,
        uri: String?,
        path: String?,
        outFile: File,
        isCancelled: () -> Boolean,
        progress: Progress,
    ): Result {
        val ex = openExtractor(context, uri, path)
        var codec: MediaCodec? = null
        try {
            var track = -1
            var fmt: MediaFormat? = null
            for (i in 0 until ex.trackCount) {
                val f = ex.getTrackFormat(i)
                if ((f.getString(MediaFormat.KEY_MIME) ?: "").startsWith("audio/")) { track = i; fmt = f; break }
            }
            if (track < 0 || fmt == null) throw IllegalArgumentException("NO_AUDIO_TRACK: is file mein audio nahi mila")
            ex.selectTrack(track)
            val mime = fmt.getString(MediaFormat.KEY_MIME)!!
            val durUs = if (fmt.containsKey(MediaFormat.KEY_DURATION)) fmt.getLong(MediaFormat.KEY_DURATION) else -1L
            var rate = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE)
            var channels = fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
            var pcmEnc = AudioFormat.ENCODING_PCM_16BIT
            codec = MediaCodec.createDecoderByType(mime)
            codec.configure(fmt, null, null, 0)
            codec.start()
            var resampler = Resampler(rate, TARGET_RATE)
            val info = MediaCodec.BufferInfo()
            var inputDone = false
            var outputDone = false
            var written = 0L
            var mono = FloatArray(8192)
            val outBytes = ByteBuffer.allocate(8192 * 2).order(ByteOrder.LITTLE_ENDIAN)
            BufferedOutputStream(FileOutputStream(outFile), 1 shl 16).use { os ->
                fun writeFloats(a: FloatArray) {
                    var off = 0
                    while (off < a.size) {
                        val n = minOf(8192, a.size - off)
                        outBytes.clear()
                        for (k in 0 until n) {
                            val v = (a[off + k].coerceIn(-1f, 1f) * 32767f).toInt()
                            outBytes.putShort(v.toShort())
                        }
                        os.write(outBytes.array(), 0, n * 2)
                        off += n
                    }
                    written += a.size
                }
                var lastPct = -1
                while (!outputDone) {
                    if (isCancelled()) throw CancellationException("cancelled")
                    if (!inputDone) {
                        val inIdx = codec.dequeueInputBuffer(10_000)
                        if (inIdx >= 0) {
                            val ib = codec.getInputBuffer(inIdx)!!
                            val size = ex.readSampleData(ib, 0)
                            if (size < 0) {
                                codec.queueInputBuffer(inIdx, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                                inputDone = true
                            } else {
                                codec.queueInputBuffer(inIdx, 0, size, ex.sampleTime, 0)
                                ex.advance()
                            }
                        }
                    }
                    val outIdx = codec.dequeueOutputBuffer(info, 10_000)
                    when {
                        outIdx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                            val of = codec.outputFormat
                            val newRate = of.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                            channels = of.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                            pcmEnc = if (of.containsKey(MediaFormat.KEY_PCM_ENCODING)) of.getInteger(MediaFormat.KEY_PCM_ENCODING)
                                else AudioFormat.ENCODING_PCM_16BIT
                            if (newRate != rate) { rate = newRate; resampler = Resampler(rate, TARGET_RATE) }
                        }
                        outIdx >= 0 -> {
                            if (info.size > 0) {
                                val ob = codec.getOutputBuffer(outIdx)!!
                                ob.position(info.offset); ob.limit(info.offset + info.size)
                                ob.order(ByteOrder.nativeOrder())
                                val frames = PcmMix.frames(info.size, channels, pcmEnc)
                                if (mono.size < frames) mono = FloatArray(frames)
                                PcmMix.toMono(ob, frames, channels, pcmEnc, mono)
                                writeFloats(resampler.process(mono, frames))
                                if (durUs > 0) {
                                    val pct = (info.presentationTimeUs * 100 / durUs).toInt().coerceIn(0, 100)
                                    if (pct != lastPct) { lastPct = pct; progress.onProgress(pct / 100.0) }
                                }
                            }
                            codec.releaseOutputBuffer(outIdx, false)
                            if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outputDone = true
                        }
                    }
                }
                writeFloats(resampler.process(FloatArray(0), 0, flush = true))
            }
            return Result(written, written.toDouble() / TARGET_RATE, rate, channels, mime)
        } finally {
            try { codec?.stop() } catch (_: Throwable) {}
            try { codec?.release() } catch (_: Throwable) {}
            ex.release()
        }
    }
}

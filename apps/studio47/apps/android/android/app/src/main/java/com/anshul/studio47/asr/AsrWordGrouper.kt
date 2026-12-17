package com.anshul.studio47.asr

import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToLong

/**
 * Pure (Android-free) logic for turning sherpa-onnx results into Studio47 words.
 * Kept free of android.* so it runs in plain JVM unit tests.
 *
 * Rules (shared with the desktop/Node path):
 *  - VAD segments are padded by [padSec] on each side, but never past the midpoint
 *    to a neighbouring segment, so chunks never overlap.
 *  - A chunk longer than [maxSec] is split into equal pieces of at most [maxSec].
 *  - Within a chunk, tokens are grouped into words: a token that is ' ' or starts with
 *    '▁' (or whitespace) starts a new word. word.t = first token timestamp + chunk offset,
 *    word.e = next word's t, or the segment end for the last word of a chunk.
 *  - Empty words are dropped; times are rounded to milliseconds.
 */
object AsrWordGrouper {
    const val SPACE_MARK = '▁'

    data class VadSegment(val start: Long, val n: Long)

    /** Sample ranges: [start, end) is what gets decoded; speech* is the unpadded VAD span. */
    data class Chunk(val start: Long, val end: Long, val speechStart: Long, val speechEnd: Long) {
        val length: Long get() = end - start
    }

    data class Word(val w: String, val t: Double, val e: Double)

    fun planChunks(
        segments: List<VadSegment>,
        totalSamples: Long,
        sampleRate: Int,
        padSec: Double = 0.2,
        maxSec: Double = 30.0,
    ): List<Chunk> {
        val pad = (padSec * sampleRate).roundToLong()
        val maxLen = (maxSec * sampleRate).roundToLong()
        val sorted = segments.asSequence()
            .filter { it.n > 0 }
            .map { longArrayOf(max(0L, it.start), min(totalSamples, it.start + it.n)) }
            .filter { it[1] > it[0] }
            .sortedBy { it[0] }
            .toList()
        val merged = ArrayList<LongArray>()
        for (s in sorted) {
            val last = merged.lastOrNull()
            if (last != null && s[0] <= last[1]) last[1] = max(last[1], s[1]) else merged.add(longArrayOf(s[0], s[1]))
        }
        val out = ArrayList<Chunk>()
        for (i in merged.indices) {
            val (s, e) = merged[i].let { it[0] to it[1] }
            var ps = max(0L, s - pad)
            var pe = min(totalSamples, e + pad)
            if (i > 0) ps = max(ps, Math.floorDiv(merged[i - 1][1] + s, 2L))
            if (i + 1 < merged.size) pe = min(pe, Math.floorDiv(e + merged[i + 1][0], 2L))
            val len = pe - ps
            if (len <= maxLen) {
                out.add(Chunk(ps, pe, s, e))
                continue
            }
            val pieces = ceil(len.toDouble() / maxLen).toLong()
            val step = ceil(len.toDouble() / pieces).toLong()
            for (k in 0 until pieces) {
                val a = ps + k * step
                val b = min(pe, a + step)
                out.add(Chunk(a, b, max(a, s), min(b, e)))
            }
        }
        return out
    }

    /** Fixed windows, used when VAD finds no speech at all (e.g. a song with heavy music). */
    fun fixedChunks(totalSamples: Long, sampleRate: Int, windowSec: Double = 28.0): List<Chunk> {
        if (totalSamples <= 0) return emptyList()
        val win = (windowSec * sampleRate).roundToLong()
        val out = ArrayList<Chunk>()
        var a = 0L
        while (a < totalSamples) {
            val b = min(totalSamples, a + win)
            out.add(Chunk(a, b, a, b))
            a = b
        }
        return out
    }

    private fun isBoundary(tok: String): Boolean =
        tok == " " || (tok.isNotEmpty() && (tok[0] == SPACE_MARK || tok[0].isWhitespace()))

    private fun stripMarks(tok: String): String =
        tok.trim { it == SPACE_MARK || it.isWhitespace() }

    fun round3(x: Double): Double = Math.round(x * 1000.0) / 1000.0

    fun groupTokens(
        tokens: Array<String>,
        timestamps: FloatArray,
        offsetSec: Double,
        segEndSec: Double,
        minWordSec: Double = 0.1,
    ): List<Word> {
        val raw = ArrayList<Pair<StringBuilder, Double>>()
        var cur: Pair<StringBuilder, Double>? = null
        for (i in tokens.indices) {
            val tok = tokens[i]
            val t = (if (i < timestamps.size) timestamps[i].toDouble() else 0.0) + offsetSec
            val text = stripMarks(tok)
            if (isBoundary(tok)) {
                cur?.let { raw.add(it) }
                cur = if (text.isNotEmpty()) StringBuilder(text) to t else null
            } else if (cur == null) {
                cur = if (text.isNotEmpty()) StringBuilder(text) to t else null
            } else {
                cur.first.append(text)
            }
        }
        cur?.let { raw.add(it) }
        val words = raw.map { it.first.toString().trim() to it.second }.filter { it.first.isNotEmpty() }
        return words.mapIndexed { i, (w, t) ->
            var e = if (i + 1 < words.size) words[i + 1].second else max(segEndSec, t + minWordSec)
            if (e < t) e = t
            Word(w, round3(t), round3(e))
        }
    }

    /** Concatenate per-chunk words, keeping time monotonic and ends <= next start. */
    fun mergeChunks(lists: List<List<Word>>): List<Word> {
        val out = ArrayList<Word>()
        for (l in lists) for (w in l) {
            val p = out.lastOrNull()
            if (p != null) {
                if (w.t < p.t) continue
                if (p.e > w.t) out[out.size - 1] = p.copy(e = w.t)
            }
            out.add(w)
        }
        return out
    }

    fun joinText(words: List<Word>): String = words.joinToString(" ") { it.w }
}

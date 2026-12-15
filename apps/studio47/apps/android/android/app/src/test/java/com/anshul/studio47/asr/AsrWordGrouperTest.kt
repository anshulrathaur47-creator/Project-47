package com.anshul.studio47.asr

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AsrWordGrouperTest {
    private fun fixture(): JSONObject {
        val txt = javaClass.classLoader!!.getResourceAsStream("asr/toba20_fixture.json")!!.readBytes().toString(Charsets.UTF_8)
        return JSONObject(txt)
    }

    /** Replays a real sherpa-onnx run (Node addon, same 2.0.4 core) through the Kotlin logic. */
    @Test
    fun replaysRealSherpaRun() {
        val fx = fixture()
        val sr = fx.getInt("sampleRate")
        val total = fx.getLong("totalSamples")
        val segs = fx.getJSONArray("vadSegments").let { a -> (0 until a.length()).map { val o = a.getJSONObject(it); AsrWordGrouper.VadSegment(o.getLong("start"), o.getLong("n")) } }
        val plan = AsrWordGrouper.planChunks(segs, total, sr)
        val chunks = fx.getJSONArray("chunks")
        assertEquals(chunks.length(), plan.size)
        val lists = ArrayList<List<AsrWordGrouper.Word>>()
        for (i in 0 until chunks.length()) {
            val c = chunks.getJSONObject(i)
            assertEquals("chunk $i start", c.getLong("start"), plan[i].start)
            assertEquals("chunk $i end", c.getLong("end"), plan[i].end)
            assertEquals(c.getLong("speechEnd"), plan[i].speechEnd)
            assertTrue("chunk <= 30 s", plan[i].length <= 30L * sr)
            val toks = c.getJSONArray("tokens").let { a -> Array(a.length()) { a.getString(it) } }
            val ts = c.getJSONArray("timestamps").let { a -> FloatArray(a.length()) { a.getDouble(it).toFloat() } }
            val cw = AsrWordGrouper.groupTokens(toks, ts, plan[i].start.toDouble() / sr, plan[i].speechEnd.toDouble() / sr)
            // independent of the JS mirror: the words must spell exactly what sherpa itself returned as text
            assertEquals("chunk $i text", c.getString("text").trim().split(Regex("\\s+")).filter { it.isNotEmpty() }, cw.map { it.w })
            assertEquals(toks.size, ts.size)
            lists.add(cw)
        }
        val words = AsrWordGrouper.mergeChunks(lists)
        val exp = fx.getJSONArray("expectedWords")
        assertEquals(exp.length(), words.size)
        assertTrue("at least 30 Devanagari words", words.count { w -> w.w.any { it.code in 0x0900..0x097F } } >= 30)
        for (i in 0 until exp.length()) {
            val e = exp.getJSONObject(i)
            assertEquals("word $i", e.getString("w"), words[i].w)
            assertEquals("t $i", e.getDouble("t"), words[i].t, 1e-6)
            assertEquals("e $i", e.getDouble("e"), words[i].e, 1e-6)
        }
        assertEquals("एक", words[0].w)
        assertEquals("वक्त", words[1].w)
        // monotonic, non-overlapping, positive durations
        for (i in words.indices) {
            assertTrue(words[i].e >= words[i].t)
            if (i > 0) { assertTrue(words[i].t >= words[i - 1].t); assertTrue(words[i - 1].e <= words[i].t + 1e-9) }
        }
        assertTrue(words.last().e <= total.toDouble() / sr + 1e-9)
    }

    @Test
    fun spaceTokensAndSentencePieceMarks() {
        // character model style: ' ' separates words
        val a = AsrWordGrouper.groupTokens(arrayOf("ए", "क", " ", "व", "क", "्", "त", " "), floatArrayOf(0.04f, 0.12f, 0.18f, 0.2f, 0.3f, 0.32f, 0.36f, 0.5f), 10.0, 10.9)
        assertEquals(listOf("एक", "वक्त"), a.map { it.w })
        assertEquals(10.04, a[0].t, 1e-9); assertEquals(10.2, a[0].e, 1e-9)
        assertEquals(10.2, a[1].t, 1e-9); assertEquals(10.9, a[1].e, 1e-9)
        // BPE style: '▁' starts a word; leading/trailing/double marks and empty tokens are dropped
        val b = AsrWordGrouper.groupTokens(arrayOf("▁", "▁hel", "lo", "▁", "", "▁wor", "ld", "▁"), floatArrayOf(0f, 0.1f, 0.2f, 0.3f, 0.35f, 0.4f, 0.5f, 0.6f), 0.0, 0.55)
        assertEquals(listOf("hello", "world"), b.map { it.w })
        assertEquals(0.1, b[0].t, 1e-9); assertEquals(0.4, b[0].e, 1e-9)
        assertEquals(0.55, b[1].e, 1e-9) // last word ends at the segment end
        // segment end before the last word's start (token in the padding): e = t + minWordSec
        val c = AsrWordGrouper.groupTokens(arrayOf("▁hi"), floatArrayOf(0.7f), 1.0, 1.5)
        assertEquals(1.7, c[0].t, 1e-6); assertEquals(1.8, c[0].e, 1e-6)
        assertTrue(AsrWordGrouper.groupTokens(arrayOf(" ", "▁", ""), floatArrayOf(0f, 0.1f, 0.2f), 0.0, 1.0).isEmpty())
    }

    @Test
    fun paddingNeverOverlapsAndLongSpeechIsSplit() {
        val sr = 16000
        // two segments 0.1 s apart: padding (0.2 s) must stop at the midpoint
        val plan = AsrWordGrouper.planChunks(listOf(AsrWordGrouper.VadSegment(16000, 16000), AsrWordGrouper.VadSegment(33600, 16000)), 100_000, sr)
        assertEquals(2, plan.size)
        assertEquals(16000L - 3200, plan[0].start)
        assertEquals(32800L, plan[0].end)
        assertEquals(32800L, plan[1].start)
        assertEquals(49600L + 3200, plan[1].end)
        // 70 s of speech -> 3 pieces, each <= 30 s, contiguous
        val long = AsrWordGrouper.planChunks(listOf(AsrWordGrouper.VadSegment(0, 70L * sr)), 70L * sr, sr)
        assertEquals(3, long.size)
        assertTrue(long.all { it.length <= 30L * sr })
        assertEquals(0L, long[0].start); assertEquals(70L * sr, long.last().end)
        for (i in 1 until long.size) assertEquals(long[i - 1].end, long[i].start)
        // overlapping / unsorted VAD output is merged
        val m = AsrWordGrouper.planChunks(listOf(AsrWordGrouper.VadSegment(20000, 5000), AsrWordGrouper.VadSegment(1000, 20000)), 40000, sr)
        assertEquals(1, m.size); assertEquals(1000L, m[0].speechStart); assertEquals(25000L, m[0].speechEnd)
        // fixed windows when VAD finds nothing
        val f = AsrWordGrouper.fixedChunks(60L * sr, sr)
        assertEquals(3, f.size); assertEquals(60L * sr, f.last().end)
    }

    @Test
    fun mergeKeepsTimeMonotonic() {
        val m = AsrWordGrouper.mergeChunks(listOf(
            listOf(AsrWordGrouper.Word("a", 0.0, 0.5), AsrWordGrouper.Word("b", 0.5, 2.2)),
            listOf(AsrWordGrouper.Word("c", 2.0, 2.4), AsrWordGrouper.Word("x", 1.0, 1.1), AsrWordGrouper.Word("d", 2.4, 3.0)),
        ))
        assertEquals(listOf("a", "b", "c", "d"), m.map { it.w })
        assertEquals(2.0, m[1].e, 1e-9)
        assertEquals("a b c d", AsrWordGrouper.joinText(m))
    }
}

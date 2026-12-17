package com.anshul.studio47.asr

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.sin
import kotlin.math.sqrt

class ResamplerTest {
    private fun tone(freq: Double, rate: Int, sec: Double) = FloatArray((rate * sec).toInt()) { (0.5 * sin(2 * PI * freq * it / rate)).toFloat() }

    private fun runStreaming(input: FloatArray, inRate: Int, block: Int = 4096): FloatArray {
        val r = Resampler(inRate, 16000)
        val out = ArrayList<FloatArray>()
        var i = 0
        while (i < input.size) {
            val n = minOf(block, input.size - i)
            out.add(r.process(input.copyOfRange(i, i + n), n)); i += n
        }
        out.add(r.process(FloatArray(0), 0, flush = true))
        val total = out.sumOf { it.size }
        val res = FloatArray(total); var o = 0
        for (a in out) { System.arraycopy(a, 0, res, o, a.size); o += a.size }
        return res
    }

    private fun rms(a: FloatArray, from: Int, to: Int): Double { var s = 0.0; for (i in from until to) s += a[i] * a[i]; return sqrt(s / (to - from)) }

    @Test
    fun keepsSpeechBandAndLength() {
        for (rate in intArrayOf(48000, 44100, 22050, 8000)) {
            val out = runStreaming(tone(440.0, rate, 3.0), rate)
            assertEquals("length @$rate", 48000.0, out.size.toDouble(), 3.0)
            val r = rms(out, 1000, out.size - 1000)
            assertEquals("440 Hz amplitude @$rate", 0.5 / sqrt(2.0), r, 0.02)
            var zc = 0
            for (i in 1001 until out.size - 1000) if ((out[i - 1] < 0) != (out[i] < 0)) zc++
            val freq = zc / 2.0 / ((out.size - 2001) / 16000.0)
            assertEquals("frequency @$rate", 440.0, freq, 3.0)
        }
    }

    @Test
    fun removesContentAboveNyquist() {
        // 12 kHz tone in a 48 kHz file would alias to 4 kHz without the low-pass
        val out = runStreaming(tone(12000.0, 48000, 2.0), 48000)
        assertTrue("aliased energy ${rms(out, 1000, out.size - 1000)}", rms(out, 1000, out.size - 1000) < 0.01)
    }

    @Test
    fun throughputSixtySecondsOf48k() {
        val input = tone(300.0, 48000, 60.0)
        val t0 = System.nanoTime()
        val out = runStreaming(input, 48000, 8192)
        val ms = (System.nanoTime() - t0) / 1e6
        println("RESAMPLER 60 s 48k->16k: ${"%.0f".format(ms)} ms (JVM, this machine); ${out.size} samples")
        assertTrue(abs(out.size - 960000) < 5)
    }
}

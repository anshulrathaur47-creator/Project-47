package com.anshul.studio47.asr

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.min
import kotlin.math.sin

/**
 * Streaming windowed-sinc resampler (mono float), pure Kotlin.
 * Low-passes at 0.95 * min(inRate, outRate)/2 so 44.1/48 kHz -> 16 kHz does not alias.
 */
class Resampler(private val inRate: Int, private val outRate: Int, private val halfTaps: Int = 16) {
    private val ratio = inRate.toDouble() / outRate
    private val cutoff = 0.95 * min(1.0, outRate.toDouble() / inRate)
    private val radius = halfTaps / cutoff // in input samples
    private val tableRes = 256
    private val table: FloatArray = FloatArray((radius * tableRes).toInt() + 2) { i ->
        val d = i.toDouble() / tableRes
        val x = d * cutoff
        val sinc = if (x == 0.0) 1.0 else sin(PI * x) / (PI * x)
        val win = if (d >= radius) 0.0 else 0.5 + 0.5 * cos(PI * d / radius) // Hann
        (sinc * win).toFloat()
    }
    private var buf = FloatArray(0)
    private var bufStart = 0L // absolute input index of buf[0]
    private var bufLen = 0
    private var nextOut = 0L // absolute output index

    val passthrough = inRate == outRate

    /** Feed input; returns the output samples that can be produced so far. */
    fun process(input: FloatArray, len: Int = input.size, flush: Boolean = false): FloatArray {
        if (passthrough) return input.copyOf(len)
        ensure(bufLen + len)
        System.arraycopy(input, 0, buf, bufLen, len)
        bufLen += len
        val res = FloatArray(((bufLen + radius.toInt() + 2) / ratio).toInt() + 4)
        var n = 0
        val lastAvail = bufStart + bufLen - 1
        while (true) {
            val center = nextOut * ratio
            if (!flush && center + radius > lastAvail) break
            if (center > lastAvail) break
            val lo = maxOf(bufStart, floor(center - radius).toLong() + 1)
            val hi = minOf(lastAvail, floor(center + radius).toLong())
            var acc = 0.0
            var wsum = 0.0
            var j = lo
            while (j <= hi) {
                val pos = kotlin.math.abs(j - center) * tableRes
                val ti = pos.toInt()
                val k = if (ti + 1 >= table.size) 0.0 else {
                    val f = pos - ti
                    table[ti] * (1 - f) + table[ti + 1] * f
                }
                acc += buf[(j - bufStart).toInt()] * k
                wsum += k
                j++
            }
            if (n >= res.size) break
            res[n++] = if (wsum != 0.0) (acc / wsum).toFloat() else 0f
            nextOut++
        }
        // drop consumed input, keep radius worth of history
        val keepFrom = maxOf(bufStart, floor(nextOut * ratio - radius).toLong() - 1)
        val drop = (keepFrom - bufStart).toInt().coerceIn(0, bufLen)
        if (drop > 0) {
            System.arraycopy(buf, drop, buf, 0, bufLen - drop)
            bufLen -= drop
            bufStart += drop
        }
        return res.copyOf(n)
    }

    private fun ensure(cap: Int) {
        if (buf.size >= cap) return
        buf = buf.copyOf(maxOf(cap, buf.size * 2, 4096))
    }
}

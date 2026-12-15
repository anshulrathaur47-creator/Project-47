package com.anshul.studio47.asr

import java.nio.ByteBuffer

/**
 * Pure (Android-free) down-mix of decoder output to mono float.
 * Encoding ids are android.media.AudioFormat constants (inlined so this runs in JVM tests).
 */
object PcmMix {
    const val PCM_16BIT = 2
    const val PCM_8BIT = 3
    const val PCM_FLOAT = 4
    const val PCM_24BIT_PACKED = 21
    const val PCM_32BIT = 22

    fun bytesPerSample(enc: Int): Int = when (enc) {
        PCM_8BIT -> 1
        PCM_FLOAT, PCM_32BIT -> 4
        PCM_24BIT_PACKED -> 3
        else -> 2
    }

    fun frames(bytes: Int, channels: Int, enc: Int): Int = bytes / (bytesPerSample(enc) * maxOf(1, channels))

    /** [buf] position = first byte, byte order already set (decoder output is native order). */
    fun toMono(buf: ByteBuffer, frames: Int, channels: Int, enc: Int, out: FloatArray) {
        val ch = maxOf(1, channels)
        val base = buf.position()
        val little = buf.order() == java.nio.ByteOrder.LITTLE_ENDIAN
        val bps = bytesPerSample(enc)
        for (f in 0 until frames) {
            var s = 0.0
            for (c in 0 until ch) {
                val at = base + (f * ch + c) * bps
                s += when (enc) {
                    PCM_FLOAT -> buf.getFloat(at).toDouble()
                    PCM_32BIT -> buf.getInt(at) / 2147483648.0
                    PCM_8BIT -> ((buf.get(at).toInt() and 0xff) - 128) / 128.0
                    PCM_24BIT_PACKED -> {
                        val b0 = buf.get(at).toInt() and 0xff
                        val b1 = buf.get(at + 1).toInt() and 0xff
                        val b2 = buf.get(at + 2).toInt()
                        val v = if (little) (b2 shl 16) or (b1 shl 8) or b0
                            else ((buf.get(at).toInt()) shl 16) or (b1 shl 8) or (buf.get(at + 2).toInt() and 0xff)
                        v / 8388608.0
                    }
                    else -> buf.getShort(at) / 32768.0
                }
            }
            out[f] = (s / ch).toFloat()
        }
    }
}

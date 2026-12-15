package com.anshul.studio47.asr

import org.junit.Assert.assertEquals
import org.junit.Test
import java.nio.ByteBuffer
import java.nio.ByteOrder

class PcmMixTest {
    private fun le(n: Int) = ByteBuffer.allocate(n).order(ByteOrder.LITTLE_ENDIAN)

    @Test fun pcm16StereoToMono() {
        val b = le(8); b.putShort(16384).putShort(-16384).putShort(32767).putShort(32767); b.flip()
        val out = FloatArray(2)
        assertEquals(2, PcmMix.frames(8, 2, PcmMix.PCM_16BIT))
        PcmMix.toMono(b, 2, 2, PcmMix.PCM_16BIT, out)
        assertEquals(0f, out[0], 1e-6f); assertEquals(32767 / 32768f, out[1], 1e-6f)
    }

    @Test fun floatAnd32And8And24Bit() {
        val out = FloatArray(1)
        le(4).putFloat(0.25f).flip().let { PcmMix.toMono(it as ByteBuffer, 1, 1, PcmMix.PCM_FLOAT, out) }
        assertEquals(0.25f, out[0], 1e-6f)
        le(4).putInt(Int.MIN_VALUE).flip().let { PcmMix.toMono(it as ByteBuffer, 1, 1, PcmMix.PCM_32BIT, out) }
        assertEquals(-1f, out[0], 1e-6f)
        le(1).put(0.toByte()).flip().let { PcmMix.toMono(it as ByteBuffer, 1, 1, PcmMix.PCM_8BIT, out) }
        assertEquals(-1f, out[0], 1e-6f)
        le(1).put(192.toByte()).flip().let { PcmMix.toMono(it as ByteBuffer, 1, 1, PcmMix.PCM_8BIT, out) }
        assertEquals(0.5f, out[0], 1e-6f)
        // 24-bit little endian: -4194304 = 0xC00000 -> bytes 00 00 C0 = -0.5
        le(3).put(0).put(0).put(0xC0.toByte()).flip().let { PcmMix.toMono(it as ByteBuffer, 1, 1, PcmMix.PCM_24BIT_PACKED, out) }
        assertEquals(-0.5f, out[0], 1e-6f)
        assertEquals(1, PcmMix.frames(6, 2, PcmMix.PCM_24BIT_PACKED))
    }

    @Test fun respectsBufferPosition() {
        val b = le(6); b.putShort(999).putShort(8192).putShort(8192); b.position(2)
        val out = FloatArray(1)
        PcmMix.toMono(b, 1, 2, PcmMix.PCM_16BIT, out)
        assertEquals(0.25f, out[0], 1e-6f)
    }
}

package com.anshul.studio47.files

import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File
import java.io.FileOutputStream
import java.util.Base64

/**
 * Native-side cost of S47Files.appendChunk (base64 decode + buffered append), measured on
 * the build machine's JVM. The WebView->bridge string transfer is NOT included; that part
 * can only be measured on a device (see README manual checklist, "50 MB export likho").
 */
class AppendThroughputTest {
    @Test
    fun base64AppendFiftyMegabytes() {
        val chunk = ByteArray(1 shl 20) { (it * 31).toByte() }
        val b64 = Base64.getEncoder().encodeToString(chunk)
        val f = File.createTempFile("s47-sink", ".bin")
        val t0 = System.nanoTime()
        FileOutputStream(f).buffered(1 shl 20).use { os -> repeat(50) { os.write(Base64.getMimeDecoder().decode(b64)) } }
        val sec = (System.nanoTime() - t0) / 1e9
        println("APPEND 50 MB as 1 MB base64 chunks: ${"%.2f".format(sec)} s = ${"%.0f".format(50 / sec)} MB/s (JVM decode+write)")
        assertEquals(50L shl 20, f.length())
        f.delete()
    }
}

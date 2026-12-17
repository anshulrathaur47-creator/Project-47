package com.anshul.studio47.asr

import com.sun.net.httpserver.HttpServer
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test
import java.io.File
import java.io.IOException
import java.net.InetSocketAddress
import java.nio.file.Files
import java.security.MessageDigest
import java.util.Collections
import java.util.concurrent.CancellationException
import java.util.concurrent.atomic.AtomicInteger
import kotlin.random.Random

/** Real HTTP server on 127.0.0.1 (JDK HttpServer): Range resume, bad servers, cut connections. */
class ResumableDownloadTest {
    private val body = Random(47).nextBytes(3 * 1024 * 1024 + 123)
    private val sha = MessageDigest.getInstance("SHA-256").digest(body).joinToString("") { "%02x".format(it) }
    private lateinit var server: HttpServer
    private lateinit var dir: File
    private val ranges = Collections.synchronizedList(ArrayList<String?>())
    private val requests = AtomicInteger()
    /** behaviour knobs */
    @Volatile private var mode = "ok" // ok | ignoreRange | wrongStart | cutOnce | cutAlways | notFound | otherSize
    @Volatile private var cutAt = 1_000_000
    private val cuts = AtomicInteger()

    @Before fun up() {
        dir = Files.createTempDirectory("s47dl").toFile()
        server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
        server.createContext("/m.bin") { ex ->
            requests.incrementAndGet()
            val range = ex.requestHeaders.getFirst("Range"); ranges.add(range)
            try {
                if (mode == "notFound") { ex.sendResponseHeaders(404, -1); return@createContext }
                val data = if (mode == "otherSize") body.copyOf(body.size - 7) else body
                var from = 0
                if (range != null && mode != "ignoreRange") from = range.removePrefix("bytes=").substringBefore('-').toInt()
                if (mode == "wrongStart" && from > 0 && cuts.get() < 1) { cuts.incrementAndGet(); from = 0 }
                if (from >= data.size) {
                    ex.responseHeaders.add("Content-Range", "bytes */${data.size}"); ex.sendResponseHeaders(416, -1); return@createContext
                }
                val partial = range != null && mode != "ignoreRange"
                if (partial) ex.responseHeaders.add("Content-Range", "bytes $from-${data.size - 1}/${data.size}")
                val len = data.size - from
                ex.sendResponseHeaders(if (partial) 206 else 200, len.toLong())
                ex.responseBody.use { os ->
                    val cut = (mode == "cutOnce" && cuts.get() == 0) || mode == "cutAlways"
                    if (cut) {
                        cuts.incrementAndGet()
                        os.write(data, from, minOf(cutAt, len)); os.flush()
                        throw IOException("simulated cut") // closes the exchange mid-body
                    }
                    os.write(data, from, len)
                }
            } catch (_: IOException) {
                ex.close()
            }
        }
        server.start()
    }

    @After fun down() { server.stop(0); dir.deleteRecursively() }

    private val url get() = "http://127.0.0.1:${server.address.port}/m.bin"
    private val noop = ModelProgress { _, _, _, _ -> }
    private fun dl(part: File, cancel: () -> Boolean = { false }) =
        ResumableDownload(maxAttemptsWithoutProgress = 3, backoffMs = { 10L }, readTimeoutMs = 700).run(url, part, body.size.toLong(), "m.bin", cancel, noop) // a cut stalls the JDK server socket: the read timeout is what fires

    @Test fun freshDownloadThenVerify() {
        val part = File(dir, "m.part")
        dl(part)
        assertArrayEquals(body, part.readBytes())
        verifyFile(part, body.size.toLong(), sha, "m.bin", { false }, noop)
        assertEquals(listOf<String?>(null), ranges.toList())
    }

    @Test fun resumesFromExistingPartialWithRange() {
        val part = File(dir, "m.part"); part.writeBytes(body.copyOf(1_234_567))
        dl(part)
        assertArrayEquals(body, part.readBytes())
        assertEquals(listOf<String?>("bytes=1234567-"), ranges.toList())
    }

    @Test fun connectionCutMidwayIsResumed() {
        mode = "cutOnce"
        val part = File(dir, "m.part")
        dl(part)
        assertArrayEquals(body, part.readBytes())
        assertEquals(2, requests.get())
        assertEquals(null, ranges[0]); assertTrue(ranges[1]!!.startsWith("bytes="))
    }

    @Test fun manyCutsWithProgressDoNotExhaustRetries() {
        mode = "cutAlways"; cutAt = 300_000 // 11 cuts > maxAttemptsWithoutProgress (3), but each makes progress
        val part = File(dir, "m.part")
        dl(part)
        assertArrayEquals(body, part.readBytes())
        assertTrue(requests.get() > 3)
    }

    @Test fun serverIgnoringRangeRestartsFromZero() {
        mode = "ignoreRange"
        val part = File(dir, "m.part"); part.writeBytes(body.copyOf(777_777))
        dl(part)
        assertArrayEquals(body, part.readBytes())
    }

    @Test fun wrongContentRangeStartIsNeverAppended() {
        mode = "wrongStart"
        val part = File(dir, "m.part"); part.writeBytes(body.copyOf(500_000))
        dl(part)
        assertArrayEquals(body, part.readBytes())
    }

    @Test fun corruptPartialIsCaughtBySha() {
        val part = File(dir, "m.part"); part.writeBytes(body.copyOf(100_000).also { it[5] = (it[5] + 1).toByte() })
        dl(part)
        try { verifyFile(part, body.size.toLong(), sha, "m.bin", { false }, noop); fail() }
        catch (e: IOException) { assertTrue(e.message!!.startsWith("SHA256_MISMATCH")) }
        assertTrue("bad file deleted so the next try starts clean", !part.exists())
    }

    @Test fun http404FailsFastWithoutRetries() {
        mode = "notFound"
        try { dl(File(dir, "m.part")); fail() } catch (e: IOException) { assertEquals("HTTP_404: m.bin", e.message) }
        assertEquals(1, requests.get())
    }

    @Test fun wrongServerSizeFailsFast() {
        mode = "otherSize"
        try { dl(File(dir, "m.part")); fail() } catch (e: IOException) { assertTrue(e.message!!, e.message!!.startsWith("SIZE_MISMATCH")) }
        assertEquals(1, requests.get())
    }

    @Test fun partialBiggerThanExpectedOr416StartsOver() {
        val part = File(dir, "m.part"); part.writeBytes(ByteArray(body.size + 10))
        dl(part)
        assertArrayEquals(body, part.readBytes())
    }

    @Test fun cancelKeepsPartialForResume() {
        mode = "cutAlways"; cutAt = 400_000
        val part = File(dir, "m.part")
        val n = AtomicInteger()
        try { dl(part) { n.incrementAndGet() > 3 }; fail() } catch (_: CancellationException) {}
        assertTrue(part.length() in 1 until body.size)
        mode = "ok"
        dl(part)
        assertArrayEquals(body, part.readBytes())
    }

    @Test fun contentRangeParsing() {
        assertEquals(100L, ResumableDownload.parseContentRangeStart("bytes 100-199/1000"))
        assertEquals(1000L, ResumableDownload.parseContentRangeTotal("bytes 100-199/1000"))
        assertEquals(null, ResumableDownload.parseContentRangeTotal("bytes 100-199/*"))
        assertEquals(null, ResumableDownload.parseContentRangeStart(null))
        assertEquals(null, ResumableDownload.parseContentRangeStart("garbage"))
    }
}

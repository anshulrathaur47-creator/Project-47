package com.anshul.studio47.asr

import org.apache.commons.compress.archivers.tar.TarArchiveEntry
import org.apache.commons.compress.archivers.tar.TarArchiveOutputStream
import org.apache.commons.compress.compressors.bzip2.BZip2CompressorOutputStream
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.nio.file.Files
import java.security.MessageDigest
import java.util.concurrent.CancellationException

class ModelArchiveTest {
    private val noop = ModelProgress { _, _, _, _ -> }

    private fun tarBz2(vararg entries: Triple<String, ByteArray?, Byte>): ByteArray {
        val bos = ByteArrayOutputStream()
        TarArchiveOutputStream(BZip2CompressorOutputStream(bos)).use { tar ->
            tar.setLongFileMode(TarArchiveOutputStream.LONGFILE_POSIX)
            for ((name, data, type) in entries) {
                val e = TarArchiveEntry(name, type, true) // preserve "../" exactly as an attacker would
                if (type == TarArchiveEntry.LF_SYMLINK || type == TarArchiveEntry.LF_LINK) e.linkName = "/etc/passwd"
                if (data != null) e.size = data.size.toLong()
                tar.putArchiveEntry(e)
                if (data != null) tar.write(data)
                tar.closeArchiveEntry()
            }
        }
        return bos.toByteArray()
    }

    @Test fun extractsOnlyKnownFilesFlatAndNeverEscapes() {
        val root = Files.createTempDirectory("s47x").toFile()
        val out = File(root, "a/b/out")
        val model = ByteArray(4096) { (it * 7).toByte() }
        val archive = tarBz2(
            Triple("pkg/", null, TarArchiveEntry.LF_DIR),
            Triple("pkg/model.int8.onnx", model, TarArchiveEntry.LF_NORMAL),
            Triple("pkg/tokens.txt", "▁a 0\n".toByteArray(), TarArchiveEntry.LF_NORMAL),
            Triple("../../../evil.txt", "x".toByteArray(), TarArchiveEntry.LF_NORMAL),
            Triple("../../tokens.txt/../../../x", "y".toByteArray(), TarArchiveEntry.LF_NORMAL),
            Triple("pkg/LICENSE", null, TarArchiveEntry.LF_SYMLINK),
            Triple("pkg/silero_vad.onnx", null, TarArchiveEntry.LF_LINK),
            Triple("pkg/test_wavs/0.wav", ByteArray(100), TarArchiveEntry.LF_NORMAL),
        )
        val r = extractModelArchive(archive.inputStream(), archive.size.toLong(), out, { false }, noop)
        assertTrue(r.model); assertTrue(r.tokens); assertFalse(r.vad)
        assertEquals(setOf("model.int8.onnx", "tokens.txt"), out.list()!!.toSet())
        assertTrue(model.contentEquals(File(out, "model.int8.onnx").readBytes()))
        val all = root.walk().filter { it.isFile }.map { it.relativeTo(root).path }.toSet()
        assertEquals(setOf("a/b/out/model.int8.onnx", "a/b/out/tokens.txt"), all)
        val sha = MessageDigest.getInstance("SHA-256").digest(archive).joinToString("") { "%02x".format(it) }
        assertEquals("sha256 covers the whole compressed file", sha, r.sha256)
        assertEquals(archive.size.toLong(), r.compressedBytes)
        root.deleteRecursively()
    }

    @Test fun reportsMissingTokensAndCancels() {
        val root = Files.createTempDirectory("s47x").toFile()
        val a = tarBz2(Triple("d/model.onnx", ByteArray(10), TarArchiveEntry.LF_NORMAL))
        val r = extractModelArchive(a.inputStream(), a.size.toLong(), root, { false }, noop)
        assertTrue(r.model); assertFalse(r.tokens)
        try { extractModelArchive(a.inputStream(), a.size.toLong(), root, { true }, noop); throw AssertionError() } catch (_: CancellationException) {}
        root.deleteRecursively()
    }

    /** Opt-in: S47_REAL_ARCHIVE=/home/user/s47-cache/dl/dl/omni.tar.bz2 ./gradlew testDebugUnitTest */
    @Test fun realOmnilingualArchive() {
        val path = System.getProperty("s47.realArchive") ?: ""
        assumeTrue("set S47_REAL_ARCHIVE to run", path.isNotEmpty() && File(path).isFile)
        val out = Files.createTempDirectory("s47real").toFile()
        val f = File(path)
        val r = FileInputStream(f).use { extractModelArchive(it, f.length(), out, { false }, noop) }
        assertTrue(r.model && r.tokens)
        assertEquals("cdcd0559c7c73efed54209a926e321afc914d046c5fdbf3665f00dc78180e5ed", r.sha256)
        assertEquals(365_352_120L, File(out, "model.int8.onnx").length())
        assertEquals(86_423L, File(out, "tokens.txt").length())
        out.deleteRecursively()
    }
}

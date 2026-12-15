package com.anshul.studio47.files

import com.anshul.studio47.files.HttpRange.Result
import org.junit.Assert.assertEquals
import org.junit.Test

class HttpRangeTest {
    private val T = 1000L

    @Test fun noHeaderOrUnknownSizeIsFull() {
        assertEquals(Result.Full, HttpRange.parse(null, T))
        assertEquals(Result.Full, HttpRange.parse("bytes=0-10", -1))
        assertEquals(Result.Full, HttpRange.parse("items=0-10", T))
    }

    @Test fun closedOpenAndSuffixRanges() {
        assertEquals(Result.Partial(0, 0), HttpRange.parse("bytes=0-0", T))
        assertEquals(Result.Partial(0, 999), HttpRange.parse("bytes=0-", T)) // Chromium <video> first request
        assertEquals(Result.Partial(500, 999), HttpRange.parse("bytes=500-", T))
        assertEquals(Result.Partial(100, 199), HttpRange.parse("bytes=100-199", T))
        assertEquals(Result.Partial(100, 999), HttpRange.parse("bytes=100-5000", T)) // end clipped
        assertEquals(Result.Partial(900, 999), HttpRange.parse("bytes=-100", T))
        assertEquals(Result.Partial(0, 999), HttpRange.parse("bytes=-5000", T))
        assertEquals(Result.Partial(10, 19), HttpRange.parse("BYTES= 10 - 19 , 30-40", T)) // first range only
        assertEquals(100L, (HttpRange.parse("bytes=900-", T) as Result.Partial).length)
    }

    @Test fun unsatisfiableAndMalformed() {
        for (h in listOf("bytes=1000-", "bytes=1000-2000", "bytes=200-100", "bytes=-0", "bytes=-", "bytes=abc", "bytes=1-x", "bytes=5", "bytes=99999999999999999999999-"))
            assertEquals(h, Result.Unsatisfiable, HttpRange.parse(h, T))
        assertEquals(Result.Unsatisfiable, HttpRange.parse("bytes=0-", 0))
    }

    @Test fun largeFilesOver2GB() {
        val big = 5L * 1024 * 1024 * 1024
        assertEquals(Result.Partial(big - 10, big - 1), HttpRange.parse("bytes=${big - 10}-", big))
        assertEquals(Result.Partial(3_000_000_000L, 3_000_000_099L), HttpRange.parse("bytes=3000000000-3000000099", big))
    }
}

class SafeNamesTest {
    @Test fun stripsDirectoriesAndTraversal() {
        assertEquals("evil.xml", SafeNames.baseName("../../shared_prefs/evil.xml"))
        assertEquals("x.mp4", SafeNames.baseName("/data/data/other/x.mp4"))
        assertEquals("a.mp4", SafeNames.baseName("..\\..\\a.mp4"))
        assertEquals("file", SafeNames.baseName(".."))
        assertEquals("file", SafeNames.baseName("."))
        assertEquals("file", SafeNames.baseName("dir/"))
        assertEquals("file", SafeNames.baseName(null))
        assertEquals("ab.mp4", SafeNames.baseName("a\u0000b.mp4"))
        assertEquals("वीडियो 1.mp4", SafeNames.baseName("वीडियो 1.mp4"))
        assertEquals(200, SafeNames.baseName("a".repeat(500) + ".mp4").length)
        assertEquals(true, SafeNames.baseName("a".repeat(500) + ".mp4").endsWith(".mp4"))
    }
}

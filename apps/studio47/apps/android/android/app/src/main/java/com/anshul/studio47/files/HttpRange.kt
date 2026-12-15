package com.anshul.studio47.files

/**
 * Pure (Android-free) HTTP Range parsing for the /_s47_media_/ route.
 * Only the first range of a multi-range request is served (single-part 206).
 */
object HttpRange {
    sealed class Result {
        /** No (usable) Range header: send the whole body with 200. */
        object Full : Result()
        /** Inclusive byte range [from, to] -> 206. */
        data class Partial(val from: Long, val to: Long) : Result() { val length: Long get() = to - from + 1 }
        /** 416 with Content-Range: bytes * /total */
        object Unsatisfiable : Result()
    }

    /**
     * @param header value of the Range request header (may be null)
     * @param total resource size in bytes, or < 0 when unknown (then ranges are ignored)
     */
    fun parse(header: String?, total: Long): Result {
        if (header == null || total < 0) return Result.Full
        val h = header.trim()
        if (!h.startsWith("bytes=", ignoreCase = true)) return Result.Full // unknown unit: ignore (RFC 9110)
        val spec = h.substring(6).substringBefore(',').trim()
        val dash = spec.indexOf('-')
        if (dash < 0) return Result.Unsatisfiable
        val a = spec.substring(0, dash).trim()
        val b = spec.substring(dash + 1).trim()
        if (a.isEmpty() && b.isEmpty()) return Result.Unsatisfiable
        if (!a.all { it.isDigit() } || !b.all { it.isDigit() }) return Result.Unsatisfiable
        if (total == 0L) return Result.Unsatisfiable
        if (a.isEmpty()) { // suffix range: last N bytes
            val n = b.toBigInteger()
            if (n.signum() == 0) return Result.Unsatisfiable
            val from = if (n >= total.toBigInteger()) 0L else total - n.toLong()
            return Result.Partial(from, total - 1)
        }
        val fromBig = a.toBigInteger()
        if (fromBig >= total.toBigInteger()) return Result.Unsatisfiable
        val from = fromBig.toLong()
        val to = if (b.isEmpty()) total - 1 else {
            val tb = b.toBigInteger()
            if (tb < fromBig) return Result.Unsatisfiable
            if (tb >= total.toBigInteger()) total - 1 else tb.toLong()
        }
        return Result.Partial(from, to)
    }
}

/** File-name hygiene for names that come from JS or from a content provider's DISPLAY_NAME. */
object SafeNames {
    /** Base name only: no directories, no "." / "..", no control chars; never empty. */
    fun baseName(name: String?, fallback: String = "file"): String {
        val base = (name ?: "").replace('\\', '/').substringAfterLast('/')
            .filter { it.code >= 0x20 && it != '\u007f' && it != ':' && it != '*' && it != '?' && it != '"' && it != '<' && it != '>' && it != '|' }
            .trim()
        val ok = base.isNotEmpty() && base != "." && base != ".."
        val out = if (ok) base else fallback
        return if (out.length > 200) out.takeLast(200) else out
    }
}

// Waveform peaks for timeline drawing: interleaved [min, max] per bucket.

/** `buckets` (min, max) pairs over x → Float32Array of length 2·buckets. */
export function waveformPeaks(x: Float32Array, buckets: number): Float32Array {
  buckets = Math.max(1, Math.floor(buckets));
  const out = new Float32Array(buckets * 2);
  const per = x.length / buckets;
  for (let b = 0; b < buckets; b++) {
    const a = Math.floor(b * per), e = Math.max(a + 1, Math.floor((b + 1) * per));
    let mn = 0, mx = 0;
    for (let i = a; i < e && i < x.length; i++) { const v = x[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
    out[2 * b] = mn; out[2 * b + 1] = mx;
  }
  return out;
}

// push: the incoming clip pushes the outgoing one off screen (contiguous strip), cubic in-out with a
// directional motion blur that follows the speed.
uniform int uDirection;   // 0 left, 1 right, 2 up, 3 down: the way the picture travels
uniform float uBlur;      // 0..2 motion blur amount

// Contiguous strip; blur taps and pixels past the strip ends read mirrored edges, so the frame edges stay
// opaque instead of fading to transparent black under the blur.
vec4 strip(vec2 uv, vec2 a, float e) {
  vec2 uf = uv - a * e;
  return dot(uf - 0.5, -a) + 0.5 < 1.0 ? fromMirror(uf) : toMirror(uf + a);
}

void main() {
  float p = uProgress;
  float e = easeInOutCubic(p);
  float v = velInOutCubic(p);
  vec2 a = dirVec(uDirection);
  float axisPx = abs(a.x) > 0.5 ? uRes.x : uRes.y;
  float sigmaPx = uBlur * 48.0 * pxScale() * v;
  float sigma = sigmaPx / axisPx;
  int n = int(clamp(ceil(sigmaPx * 6.0 / 2.5), 1.0, 48.0));
  vec4 acc = vec4(0.0); float wsum = 0.0;
  for (int i = 0; i < 48; i++) {
    if (i >= n) break;
    float k = n == 1 ? 0.0 : (float(i) / float(n - 1) * 2.0 - 1.0) * 3.0;
    float w = exp(-0.5 * k * k);
    acc += w * strip(vUv + a * k * sigma, a, e);
    wsum += w;
  }
  outColor = acc / wsum;
}

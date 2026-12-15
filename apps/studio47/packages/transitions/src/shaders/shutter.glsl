// shutter: horizontal blades close over the outgoing clip (staggered top to bottom), meet on the cut and
// open on the incoming clip in the same order. Blade edges catch a thin highlight.
uniform int uBlades;       // 3..16 number of blades
uniform vec3 uColor;       // blade colour
uniform float uEdge;       // 0..1 edge highlight
uniform float uStagger;    // 0..0.6 delay spread across blades (fraction of each half)

void main() {
  float p = uProgress;
  float N = float(max(uBlades, 1));
  float yTop = 1.0 - vUv.y;                       // 0 at the top
  float i = min(floor(yTop * N), N - 1.0);
  float local = fract(yTop * N);
  float delay = N > 1.0 ? uStagger * i / (N - 1.0) : 0.0;
  float span = 1.0 - uStagger;
  float cover = p < 0.5
    ? easeInOutCubic((2.0 * p - delay) / span)
    : 1.0 - easeInOutCubic((2.0 * p - 1.0 - delay) / span);
  if (p <= 0.0) cover = 0.0;
  if (p >= 1.0) cover = 0.0;
  vec4 base = p < 0.5 ? fromClamp(vUv) : toClamp(vUv);
  float halfC = 0.5 * cover;
  float dd = abs(local - 0.5);                     // distance from the blade centre line (band units)
  float aa = N / uRes.y;                           // ~1 px in band units
  float blade = cover > 0.0 ? 1.0 - smoothstep(halfC - aa, halfC + aa, dd) : 0.0;
  if (cover >= 1.0) blade = 1.0;
  float edge = cover > 0.0 && cover < 1.0 ? (1.0 - smoothstep(0.0, 2.5 * aa, abs(dd - halfC))) * uEdge * 4.0 * cover * (1.0 - cover) : 0.0;
  vec4 col = mix(base, vec4(uColor, 1.0), blade);
  outColor = screenAdd(col, vec3(edge));
}

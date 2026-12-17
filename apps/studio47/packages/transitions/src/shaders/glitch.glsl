// glitch: digital break-up. The pattern re-rolls uSteps times per transition (stepped, like dropped frames):
// horizontal slice tearing, block displacement that swaps clips block by block around the cut, RGB split,
// colour quantised blocks, scanlines and grain. Fully deterministic (pcg hash of cell, step and uSeed).
uniform float uIntensity;   // 0..2 overall strength
uniform float uBlockSize;   // block height in px at 1080 wide
uniform float uSplit;       // RGB split in frame widths at peak (0.03)
uniform float uSteps;       // pattern changes per transition (10)

vec4 src(bool useTo, vec2 uv) { return useTo ? toClamp(uv) : fromClamp(uv); }

void main() {
  float p = uProgress;
  if (p <= 0.0) { outColor = fromClamp(vUv); return; }
  if (p >= 1.0) { outColor = toClamp(vUv); return; }
  float env = pow(bump(p), 0.7) * uIntensity;
  float q = floor(p * max(uSteps, 1.0));
  vec2 px = vUv * uRes;
  float bs = max(uBlockSize * pxScale(), 2.0);

  // which clip a block shows: every block cuts over at its own moment in [0.3, 0.7]
  vec2 cell = floor(px / vec2(bs * 4.0, bs));
  bool useTo = p >= 0.3 + 0.4 * hash2(cell, 1.0);

  vec2 uv = vUv;
  // slice tearing: whole rows shift sideways
  float row = floor(px.y / (bs * 0.5));
  float hr = hash2(vec2(row, q), 2.0);
  if (hr > 1.0 - 0.28 * min(env, 1.0)) uv.x += (hash2(vec2(row, q), 3.0) - 0.5) * 0.22 * env;
  // block displacement (the block also may show the other clip for this step)
  vec2 cellQ = floor(px / vec2(bs * 2.0, bs * 1.5));
  float hb = hash2(cellQ + vec2(0.0, q * 37.0), 4.0);
  if (hb > 1.0 - 0.22 * min(env, 1.0)) {
    uv += (vec2(hash2(cellQ, q + 5.0), hash2(cellQ, q + 6.0)) - 0.5) * vec2(0.18, 0.03) * env;
    if (hash2(cellQ, q + 7.0) > 0.5) useTo = !useTo;
  }
  // RGB split
  vec2 off = vec2(uSplit * env * (0.6 + 0.8 * hash2(vec2(q, 1.0), 8.0)), uSplit * 0.15 * env * (hash2(vec2(q, 2.0), 8.0) - 0.5));
  vec4 cr = src(useTo, uv + off), cg = src(useTo, uv), cb = src(useTo, uv - off);
  vec4 col = vec4(cr.r, cg.g, cb.b, max(cg.a, max(cr.a, cb.a)));
  // quantised colour blocks
  if (hb > 1.0 - 0.05 * min(env, 1.0)) col.rgb = floor(col.rgb * 4.0 + 0.5) / 4.0;
  // scanlines + grain
  float scan = 0.5 + 0.5 * sin(px.y * PI / (2.0 * pxScale()));
  col.rgb *= 1.0 - 0.12 * min(env, 1.0) * scan;
  col.rgb += (hash2(floor(px), q + 9.0) - 0.5) * 0.10 * min(env, 1.0) * col.a;
  outColor = clamp(col, 0.0, 1.0);
}

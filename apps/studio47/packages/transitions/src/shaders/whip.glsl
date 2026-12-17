// whip: fast whip-pan. Both clips ride one strip (gap uGap between them) that slides by 1+gap frames with a
// quint in-out (the gap and the corners exposed by the tilt are filled with mirrored edge pixels, so the frame
// stays opaque and no black bar or dark fringe shows through the blur), smeared by a 1D Gaussian motion blur (up to 64 taps) that follows the speed, a small
// speed-driven tilt and light streaks. Ported from ui-explainer-reel / phone-wall-reel `whip`.
uniform int uDirection;   // 0 left, 1 right, 2 up, 3 down: the way the picture travels
uniform float uBlur;      // 0..2 motion blur amount (1 = house look, ~75 px sigma at 1080 wide)
uniform float uGap;       // 0..0.5 extra travel between the clips in frame widths (0.2 = 1.2 W travel), mirror-filled
uniform float uStreaks;   // 0..1 speed streak overlay
uniform float uTilt;      // degrees of speed tilt at peak speed

vec4 strip(vec2 uv, vec2 a, float travel, float e) {
  vec2 uf = uv - a * travel * e;                  // outgoing-frame coordinates
  float s = dot(uf - 0.5, -a) + 0.5;              // along the travel axis; the incoming clip sits at s > travel
  // seam in the middle of the gap: each side is filled by its own clip, mirrored past the frame edge
  return s < 0.5 * (1.0 + travel) ? fromMirror(uf) : toMirror(uf + a * travel);
}

void main() {
  float p = uProgress;
  float e = easeInOutQuint(p);
  float v = velInOutQuint(p);
  vec2 a = dirVec(uDirection);
  float travel = 1.0 + uGap;
  bool horiz = abs(a.x) > 0.5;
  float axisPx = horiz ? uRes.x : uRes.y;

  // speed tilt (+ a little zoom to keep the corners covered), aspect-correct, about the centre
  float ang = radians(uTilt) * v * (a.x + a.y > 0.0 ? 1.0 : -1.0);
  vec2 q = (vUv - 0.5) * uRes;
  q = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * q / (1.0 + 0.05 * v);
  vec2 uv = q / uRes + 0.5;

  // directional Gaussian blur along the travel axis
  float sigmaPx = uBlur * 75.0 * pxScale() * v;     // Gaussian sigma in px
  float sigma = sigmaPx / axisPx;                    // in uv units of the travel axis
  int n = int(clamp(ceil(sigmaPx * 6.0 / 2.5), 1.0, 64.0));
  vec4 acc = vec4(0.0); float wsum = 0.0;
  for (int i = 0; i < 64; i++) {
    if (i >= n) break;
    float k = n == 1 ? 0.0 : (float(i) / float(n - 1) * 2.0 - 1.0) * 3.0;  // -3..3 sigma
    float w = exp(-0.5 * k * k);
    acc += w * strip(uv + a * k * sigma, a, travel, e);
    wsum += w;
  }
  vec4 c = acc / wsum;

  // speed streaks: thin light lines along the travel axis
  if (uStreaks > 0.0 && v > 0.08) {
    float perp = horiz ? vUv.y * uRes.y : vUv.x * uRes.x;
    float along = horiz ? vUv.x : vUv.y;
    float rowH = 44.0 * pxScale();
    float row = floor(perp / rowH);
    float h = hash2(vec2(row, 3.0), 11.0);
    if (h > 0.72) {
      float thick = 1.0 - smoothstep(0.0, 2.0 * pxScale(), abs(perp - (row + 0.5) * rowH));
      float len = 0.25 + 0.3 * hash2(vec2(row, 5.0), 11.0);
      float pos = fract(hash2(vec2(row, 7.0), 11.0) + e * 1.3 * sign(a.x + a.y));
      float d = abs(along - pos);
      float seg = 1.0 - smoothstep(0.0, len * 0.5, d);
      float s = uStreaks * 0.45 * v * thick * seg;
      c = screenAdd(c, vec3(s));
    }
  }
  outColor = c;
}

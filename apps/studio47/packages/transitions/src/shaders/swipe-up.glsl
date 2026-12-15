// swipe-up: the next-Short-in-the-feed swipe. The outgoing clip shrinks a little, dims and flies up; the
// incoming clip rises from below and grows back to full size; rounded card corners appear mid-move;
// vertical motion blur follows the speed (quint in-out, like ui-explainer-reel `push`).
uniform float uScale;   // 0..0.3 how much the cards shrink mid-move
uniform float uDim;     // 0..1 darkening of the outgoing card
uniform float uBlur;    // 0..2 vertical motion blur amount
uniform float uCorner;  // corner radius in px at 1080 wide (at peak shrink)

vec4 card(sampler2D tex, vec2 uv, float offY, float s, float radius, float dim) {
  vec2 local = (uv - vec2(0.5, 0.5 + offY)) / s + 0.5;
  vec4 c = textureLod(tex, sat2(local), 0.0) * inside01(local);
  if (radius > 0.0) {
    vec2 px = (local - 0.5) * uRes;               // card-local px from centre
    vec2 qd = abs(px) - (0.5 * uRes - radius);
    float d = length(max(qd, 0.0)) + min(max(qd.x, qd.y), 0.0) - radius;  // exact rounded-rect SDF (negative inside)
    c *= 1.0 - smoothstep(-1.0, 1.0, d);
  }
  return vec4(c.rgb * (1.0 - dim), c.a);
}

void main() {
  float p = uProgress;
  float e = easeInOutQuint(p);
  float v = velInOutQuint(p);
  float sF = 1.0 - uScale * e;
  float sT = 1.0 - uScale * (1.0 - e);
  float rad = uCorner * pxScale() * bump(e);
  float sigmaPx = uBlur * 80.0 * pxScale() * v;
  float sigma = sigmaPx / uRes.y;
  int n = int(clamp(ceil(sigmaPx * 6.0 / 2.5), 1.0, 64.0));
  vec4 acc = vec4(0.0); float wsum = 0.0;
  for (int i = 0; i < 64; i++) {
    if (i >= n) break;
    float k = n == 1 ? 0.0 : (float(i) / float(n - 1) * 2.0 - 1.0) * 3.0;
    float w = exp(-0.5 * k * k);
    vec2 uv = vUv + vec2(0.0, k * sigma);
    acc += w * (card(uFrom, uv, e, sF, rad, uDim * e) + card(uTo, uv, e - 1.0, sT, rad, 0.0));
    wsum += w;
  }
  outColor = acc / wsum;
}

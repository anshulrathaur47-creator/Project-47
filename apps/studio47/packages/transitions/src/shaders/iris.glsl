// iris: a camera-shutter flash (first ~3 frames), then a circle reveal that grows from 0 to 125% of the
// farthest corner with an ease-out cubic, an accent ring riding its edge, the outgoing clip easing back
// and dimming, the incoming clip settling from 1.08 to 1. From ui-explainer `iris`.
uniform vec2 uCenter;      // circle centre (vUv space; default a little below centre)
uniform vec3 uRingColor;   // accent ring colour
uniform float uRing;       // 0..1 ring opacity
uniform float uFlash;      // 0..1 shutter flash opacity

void main() {
  float p = uProgress;
  float e = easeInOutQuint(p);
  vec2 cpx = uCenter * uRes;
  vec2 px = vUv * uRes;
  float maxR = max(max(length(cpx), length(cpx - vec2(uRes.x, 0.0))), max(length(cpx - vec2(0.0, uRes.y)), length(cpx - uRes)));
  float R = 1.25 * maxR * easeOutCubic((p - 0.12) / 0.88);
  float d = length(px - cpx);

  float sA = 1.0 - 0.07 * e;
  vec4 A = fromMirror(uCenter + (vUv - uCenter) / sA);
  A.rgb *= 1.0 - 0.45 * e;
  float sB = 1.08 - 0.08 * e;
  vec4 B = toClamp(uCenter + (vUv - uCenter) / sB);

  float mask = R > 0.0 ? sat((R - d) / 1.5 + 0.5) : 0.0;
  vec4 col = mix(A, B, mask);

  if (R > 0.0 && uRing > 0.0) {
    float w = (4.0 + 12.0 * (1.0 - e)) * pxScale();
    float ring = (1.0 - smoothstep(0.5 * w - 1.0, 0.5 * w + 1.0, abs(d - R))) * uRing * 0.9 * (1.0 - e);
    col = mix(col, vec4(uRingColor, 1.0), ring);
  }
  float flash = uFlash * (1.0 - sat(p / 0.22)) * sat(p / 0.04);
  col = mix(col, vec4(1.0), flash);
  outColor = col;
}

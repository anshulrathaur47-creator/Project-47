// zoom-through: the camera flies into the outgoing clip (scale 1 -> uMaxZoom, cubic-in, radial blur that
// follows the zoom speed); a bloom flash hides the cut; the incoming clip lands from half size with a
// back overshoot to ~1.06 and settles at 1 (mirror-tiled so no borders show). From ui-explainer `zoom`.
uniform float uMaxZoom;     // 1.5..6 end zoom of the outgoing clip (3.2)
uniform float uBloom;       // 0..1 bloom flash strength (0.6)
uniform vec3 uBloomColor;   // bloom tint
uniform vec2 uCenter;       // zoom centre (vUv space)
uniform float uBlur;        // 0..2 radial blur amount

vec4 radialFrom(vec2 uv, vec2 c, float z, float amt) {
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 24; i++) {
    float k = float(i) / 23.0;
    acc += fromClamp(c + (uv - c) / (z * (1.0 + amt * k)));
  }
  return acc / 24.0;
}
vec4 radialTo(vec2 uv, vec2 c, float z, float amt) {
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 24; i++) {
    float k = float(i) / 23.0;
    acc += toMirror(c + (uv - c) / (z * (1.0 + amt * k)));
  }
  return acc / 24.0;
}

void main() {
  float p = uProgress;
  vec2 c = uCenter;
  // outgoing: accelerate into the frame
  float pa = sat(p / 0.6);
  float zA = 1.0 + (uMaxZoom - 1.0) * pa * pa * pa;
  float bA = uBlur * 0.22 * pa * pa;                 // grows with zoom speed
  // incoming: land from 0.5 with a back overshoot (peak ~1.06), settle at exactly 1
  float pb = sat((p - 0.4) / 0.6);
  float zB = mix(0.5, 1.0, easeOutBack(pb, 1.895));
  float bB = uBlur * 0.18 * (1.0 - pb) * (1.0 - pb) * (1.0 - pb);
  float wB = smoothstep(0.4, 0.62, p);

  vec4 A = wB < 1.0 ? (bA > 0.0 ? radialFrom(vUv, c, zA, bA) : fromClamp(c + (vUv - c) / zA)) : vec4(0.0);
  vec4 B = wB > 0.0 ? (bB > 0.0 ? radialTo(vUv, c, zB, bB) : toMirror(c + (vUv - c) / zB)) : vec4(0.0);
  vec4 col = mix(A, B, wB);

  // bloom: highlights glow and a radial flash peaks on the cut
  float fl = bump((p - 0.3) / 0.4) * uBloom;
  if (fl > 0.0) {
    col.rgb += col.rgb * col.rgb * fl * 0.8;
    vec2 d = (vUv - c) * uRes / uRes.y;
    float g = exp(-dot(d, d) * 9.0);
    col = screenAdd(col, mix(uBloomColor, vec3(1.0), g) * fl * (0.35 + 0.65 * g));
  }
  outColor = col;
}

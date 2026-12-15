// zoom-blur: a radial zoom-blur punch. The outgoing clip rushes in (scale up, radial blur growing), the
// incoming clip arrives zoomed and blurred and decelerates to rest; a short exposure flash covers the cut.
uniform float uStrength;    // 0..2 radial blur strength
uniform float uZoom;        // 0..1 extra scale at the cut (0.3)
uniform vec2 uCenter;       // zoom centre (vUv space)

vec4 rb(bool useTo, vec2 uv, vec2 c, float z, float amt) {
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 32; i++) {
    vec2 s = c + (uv - c) / (z * (1.0 + amt * float(i) / 31.0));
    acc += useTo ? toClamp(s) : fromClamp(s);
  }
  return acc / 32.0;
}

void main() {
  float p = uProgress;
  float x = sat(p * 2.0), y = sat(p * 2.0 - 1.0);
  float zA = 1.0 + uZoom * x * x;
  float bA = uStrength * 0.3 * x * x;
  float zB = 1.0 + uZoom * (1.0 - y) * (1.0 - y);
  float bB = uStrength * 0.3 * (1.0 - y) * (1.0 - y);
  float w = smoothstep(0.42, 0.58, p);
  vec4 A = w < 1.0 ? (bA > 0.0 ? rb(false, vUv, uCenter, zA, bA) : fromClamp(uCenter + (vUv - uCenter) / zA)) : vec4(0.0);
  vec4 B = w > 0.0 ? (bB > 0.0 ? rb(true, vUv, uCenter, zB, bB) : toClamp(uCenter + (vUv - uCenter) / zB)) : vec4(0.0);
  vec4 col = mix(A, B, w);
  float fl = 0.22 * bump((p - 0.4) / 0.2);
  col.rgb += (vec3(1.0) - col.rgb) * fl * col.a;
  outColor = col;
}

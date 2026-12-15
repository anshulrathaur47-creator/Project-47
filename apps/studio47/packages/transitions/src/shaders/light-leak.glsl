// light-leak: a procedural film light leak. Warm soft blobs drift across the frame (screen blend),
// modulated by fBm, with an exposure lift; the clips cross-dissolve under the brightest moment.
uniform vec3 uColor;        // leak colour (outer)
uniform vec3 uColor2;       // hot core colour
uniform float uIntensity;   // 0..2 strength
uniform int uDirection;     // 0 left, 1 right, 2 up, 3 down: drift direction

void main() {
  float p = uProgress;
  vec4 base = mix(fromClamp(vUv), toClamp(vUv), smoothstep(0.35, 0.65, p));
  float env = pow(bump(p), 1.2) * uIntensity;
  if (env <= 0.0) { outColor = base; return; }
  float aspect = uRes.x / uRes.y;
  vec2 a = dirVec(uDirection);
  vec2 q = (vUv - 0.5) * vec2(aspect, 1.0);
  float leak = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float h1 = hash2(vec2(fi, 1.0), 21.0), h2 = hash2(vec2(fi, 2.0), 21.0), h3 = hash2(vec2(fi, 3.0), 21.0);
    float travel = mix(-0.9, 0.9, sat(p * 0.9 + h1 * 0.25));
    vec2 perp = vec2(-a.y, a.x);
    vec2 cpos = a * travel * vec2(aspect, 1.0) + perp * (h2 - 0.5) * 0.9;
    float r = 0.28 + 0.32 * h3;
    vec2 d = q - cpos;
    d -= a * dot(d, a) * 0.45;                    // stretched along the drift
    leak += exp(-dot(d, d) / (r * r)) * (0.55 + 0.45 * h1);
  }
  leak *= 0.55 + 0.9 * fbm(q * 2.2 + a * p * 1.5, 23.0);
  leak = sat(leak);
  vec3 tint = mix(uColor, uColor2, smoothstep(0.45, 1.0, leak));
  base.rgb += base.rgb * 0.25 * env;              // exposure lift
  outColor = clamp(screenAdd(base, tint * leak * env), 0.0, 1.0);
}

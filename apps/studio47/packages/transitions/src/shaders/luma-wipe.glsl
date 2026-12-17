// luma-wipe: the incoming clip burns through along a procedural luma map (noise clouds, linear, radial or
// diamond) with a soft edge and an optional warm glowing front. Exactly from at 0 and to at 1.
uniform int uPattern;       // 0 noise, 1 linear, 2 radial, 3 diamond
uniform float uSoftness;    // 0.01..0.5 edge width in luma units
uniform float uScale;       // noise scale (cells across the short side)
uniform float uAngle;       // degrees, linear pattern direction (90 = bottom to top)
uniform float uInvert;      // 0/1
uniform float uEdge;        // 0..1 glow on the burning front
uniform vec3 uEdgeColor;

void main() {
  float p = uProgress;
  float aspect = uRes.x / uRes.y;
  vec2 q = (vUv - 0.5) * vec2(aspect, 1.0);
  float l;
  if (uPattern == 0) {
    l = sat((fbm(q * uScale + 3.0, 31.0) - 0.22) / 0.56);
  } else if (uPattern == 1) {
    vec2 dir = vec2(cos(radians(uAngle)), sin(radians(uAngle)));
    float ext = 0.5 * (abs(dir.x) * aspect + abs(dir.y));
    l = sat(dot(q, dir) / ext * 0.5 + 0.5);
  } else if (uPattern == 2) {
    l = sat(length(q) / length(vec2(0.5 * aspect, 0.5)));
  } else {
    l = sat((abs(q.x) + abs(q.y)) / (0.5 * aspect + 0.5));
  }
  if (uInvert > 0.5) l = 1.0 - l;
  float s = max(uSoftness, 0.005);
  float t = p * (1.0 + s);
  float w = p <= 0.0 ? 0.0 : p >= 1.0 ? 1.0 : smoothstep(l, l + s, t);
  vec4 col = mix(fromClamp(vUv), toClamp(vUv), w);
  float glow = 4.0 * w * (1.0 - w) * uEdge;
  outColor = screenAdd(col, uEdgeColor * glow);
}

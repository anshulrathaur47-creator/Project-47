// crossfade: a dissolve. uMode 0 = smooth (S-curve, sRGB), 1 = linear (sRGB), 2 = linear-light (S-curve,
// mixed in linear light so bright areas do not dip). CPU reference: cpu.ts.
uniform int uMode;

vec3 toLin(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
vec3 toGam(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }

void main() {
  float p = uProgress;
  float w = uMode == 1 ? sat(p) : sat(p) * sat(p) * (3.0 - 2.0 * sat(p));
  vec4 a = fromClamp(vUv), b = toClamp(vUv);
  if (uMode != 2 || p <= 0.0 || p >= 1.0) { outColor = p <= 0.0 ? a : p >= 1.0 ? b : mix(a, b, w); return; }
  vec3 ua = a.a > 0.0 ? a.rgb / a.a : vec3(0.0);
  vec3 ub = b.a > 0.0 ? b.rgb / b.a : vec3(0.0);
  float al = mix(a.a, b.a, w);
  vec3 lin = mix(toLin(ua) * a.a, toLin(ub) * b.a, w) / max(al, 1e-6);
  outColor = vec4(toGam(lin) * al, al);
}

// cube-flip: a real 3D cube turn. Each pixel casts a ray (perspective uPerspective px at 1080 wide) into a
// cube whose front face is the outgoing clip and whose side face is the incoming clip; the cube turns 90 deg
// about Y with a quint in-out, backs off a little mid-turn, faces shade as they turn away, and the turn is
// temporally super-sampled (7 angles) for true motion blur. From ui-explainer `flip`.
uniform int uDirection;      // 0 left (outgoing turns away to the left), 1 right
uniform float uPerspective;  // camera distance in px at 1080 wide (1200)
uniform float uShade;        // 0..1 darkening of a face turned away
uniform float uMotionBlur;   // 0..2 temporal blur amount
uniform float uBackOff;      // 0..0.3 mid-turn shrink

vec4 cube(vec2 uv, float e) {
  float W = uRes.x, H = uRes.y, h = 0.5 * W;
  float D = uPerspective * pxScale();
  float s = uDirection == 0 ? 1.0 : -1.0;            // side the incoming face sits on (local x = s*h)
  float phi = -s * 0.5 * PI * e;
  float sq = 1.0 - uBackOff * bump(e);
  float push = D * (1.0 / sq - 1.0);
  vec3 C = vec3(0.0, 0.0, -h - push);
  vec3 o = vec3(0.0, 0.0, D);
  vec3 dir = vec3((uv - 0.5) * uRes, -D);
  // world -> local: rotate by -phi about Y
  float cp = cos(phi), sp = sin(phi);
  vec3 ro = o - C;
  vec3 lo = vec3(ro.x * cp - ro.z * sp, ro.y, ro.x * sp + ro.z * cp);
  vec3 ld = vec3(dir.x * cp - dir.z * sp, dir.y, dir.x * sp + dir.z * cp);
  float best = 1e20; vec4 col = vec4(0.0);
  // front face (outgoing): local z = +h
  if (abs(ld.z) > 1e-6) {
    float t = (h - lo.z) / ld.z;
    vec3 P = lo + t * ld;
    if (t > 0.0 && abs(P.x) <= h + 0.5 && abs(P.y) <= 0.5 * H + 0.5 && t < best) {
      best = t;
      col = fromClamp(vec2(P.x / W + 0.5, P.y / H + 0.5)) * vec4(vec3(1.0 - uShade * e), 1.0);
    }
  }
  // side face (incoming): local x = s*h
  if (abs(ld.x) > 1e-6) {
    float t = (s * h - lo.x) / ld.x;
    vec3 P = lo + t * ld;
    if (t > 0.0 && abs(P.z) <= h + 0.5 && abs(P.y) <= 0.5 * H + 0.5 && t < best) {
      best = t;
      col = toClamp(vec2(-s * P.z / W + 0.5, P.y / H + 0.5)) * vec4(vec3(1.0 - uShade * (1.0 - e)), 1.0);
    }
  }
  return col;
}

void main() {
  float p = uProgress;
  float e = easeInOutQuint(p);
  float span = uMotionBlur * 0.06 * velInOutQuint(p);   // fraction of the turn covered by one frame's shutter
  if (span <= 0.0) { outColor = cube(vUv, e); return; }
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 7; i++) acc += cube(vUv, e + (float(i) / 6.0 - 0.5) * span);
  outColor = acc / 7.0;
}

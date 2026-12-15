// dip-black: fade the outgoing clip to a colour (black by default), hold, fade up the incoming clip.
// Exactly the outgoing frame at 0 and the incoming frame at 1. CPU reference: cpu.ts.
uniform vec3 uColor;   // dip colour
uniform float uHold;   // 0..0.8 fraction of the window held on the colour

void main() {
  float p = uProgress;
  float a = max((1.0 - uHold) * 0.5, 1e-4);
  vec4 col = vec4(uColor, 1.0);
  outColor = p < 0.5
    ? mix(fromClamp(vUv), col, easeInOutCubic(p / a))
    : mix(col, toClamp(vUv), easeInOutCubic((p - (1.0 - a)) / a));
}

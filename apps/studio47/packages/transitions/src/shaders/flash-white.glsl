// flash-white: a punchy white (or tinted) flash that peaks on the cut; the clips swap under the flash.
// Exactly the outgoing frame at 0 and the incoming frame at 1. CPU reference: cpu.ts.
uniform vec3 uColor;        // flash colour
uniform float uIntensity;   // 0..1 peak opacity

void main() {
  float p = uProgress;
  float f = uIntensity * sqrt(bump(p));
  float w = smoothstep(0.4, 0.6, p);
  vec4 base = mix(fromClamp(vUv), toClamp(vUv), w);
  outColor = mix(base, vec4(uColor, 1.0), sat(f));
}

// The documentary's locations. Each builder returns { scene, update(t), ...controls }.
// Shots set the controls in their own update(), so every frame stays a pure function of t.
import { THREE, clay, glowMat, mesh, group, sunlight, skyGradient, tree, cloud, rng, lerp, clamp, seg, ease, wobble, TAU } from './kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import DAY from './assets/earth/earth_atmos_2048.jpg';
import NORMAL from './assets/earth/earth_normal_2048.jpg';
import CLOUDS from './assets/earth/earth_clouds_1024.png';
import LIGHTS from './assets/earth/earth_lights_2048.png';
import { human, hRest, blink, FIRE_CAST } from './people.js';

// ---------------------------------------------------------------- shared helpers
function hash(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y, o = 5) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f + i * 17.3, y * f - i * 9.1); f *= 2; a *= 0.5; } return s; };
const ridged = (x, y, o = 5) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(2 * vnoise(x * f + i * 31.7, y * f + i * 7.7) - 1); s += a * n * n; f *= 2.03; a *= 0.5; } return s; };
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

let SOFT = null;
export function softTex() { // radial soft dot used by mist, smoke, glows
  if (SOFT) return SOFT;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); SOFT = new THREE.CanvasTexture(c); return SOFT;
}
export function glowSprite(color, size, opacity = 1, additive = true) {
  const m = new THREE.SpriteMaterial({ map: softTex(), color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false, fog: false });
  const s = new THREE.Sprite(m); s.scale.setScalar(size); return s;
}
function mistLayer(seed, n, xr, yr, zr, size, color, opacity) {
  const r = rng(seed), g = new THREE.Group(), items = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: softTex(), color, transparent: true, opacity, depthWrite: false, fog: true });
    const s = new THREE.Sprite(m); const sz = size * lerp(0.7, 1.4, r()); s.scale.set(sz * 2.2, sz, 1);
    items.push({ s, x: lerp(xr[0], xr[1], r()), y: lerp(yr[0], yr[1], r()), z: lerp(zr[0], zr[1], r()), v: lerp(0.15, 0.45, r()), span: xr[1] - xr[0], x0: xr[0] });
    g.add(s);
  }
  g.update = t => items.forEach(it => { const x = it.x0 + ((it.x - it.x0 + t * it.v) % it.span + it.span) % it.span; it.s.position.set(x, it.y + Math.sin(t * 0.2 + it.z) * 0.2, it.z); });
  return g;
}
// weathered plaster: damp at the bottom, rain streaks from the top, patches of exposed brick (4 seeded variants)
const WALLS = [];
function wallTex(v) {
  if (WALLS[v]) return WALLS[v];
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), r = rng(300 + v);
  g.fillStyle = '#efefef'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 70; i++) { const x = r() * n, y = r() * n, rad = lerp(20, 90, r()), gr = g.createRadialGradient(x, y, 0, x, y, rad); const d = r() < 0.6; gr.addColorStop(0, d ? 'rgba(60,50,40,0.10)' : 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  for (let i = 0; i < 26; i++) { const x = r() * n, w = lerp(3, 16, r()), l = lerp(40, 260, r()), gr = g.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, 'rgba(50,45,38,0.28)'); gr.addColorStop(1, 'rgba(50,45,38,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, l); }
  const damp = g.createLinearGradient(0, n * 0.8, 0, n); damp.addColorStop(0, 'rgba(60,52,40,0)'); damp.addColorStop(0.35, 'rgba(60,52,40,0.22)'); damp.addColorStop(1, 'rgba(45,38,30,0.45)'); g.fillStyle = damp; g.fillRect(0, n * 0.8, n, n * 0.2);
  for (let p = 0; p < 2 + v % 2; p++) { // exposed brick where the plaster fell off
    const px = r() * (n - 140), py = lerp(n * 0.25, n * 0.75, r()), pw = lerp(60, 140, r()), ph = lerp(40, 90, r());
    g.save(); g.beginPath(); for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI * 2, j = lerp(0.7, 1.05, r()); g.lineTo(px + pw / 2 + Math.cos(a) * pw / 2 * j, py + ph / 2 + Math.sin(a) * ph / 2 * j); } g.closePath(); g.clip();
    g.fillStyle = '#9a8a7a'; g.fillRect(px, py, pw, ph);
    for (let by = py; by < py + ph; by += 11) for (let bx = px - ((by / 11) % 2) * 11; bx < px + pw; bx += 22) { g.fillStyle = `rgb(${128 + r() * 30 | 0},${88 + r() * 22 | 0},${70 + r() * 18 | 0})`; g.fillRect(bx + 1, by + 1, 20, 9); }
    g.restore();
  }
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)'; g.fillRect(r() * n, r() * n, 2, 2); }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; WALLS[v] = tx; return tx;
}

// ================================================================= 1. WINTER DAWN: a North Indian lane, fog, a bonfire
export function buildDawn() {
  const scene = new THREE.Scene();
  skyGradient(scene, [[0, '#8ea3b8'], [0.45, '#c3ccd4'], [0.75, '#e3d6c8'], [1, '#e6d2bf']]);
  scene.fog = new THREE.FogExp2('#cdd3d8', 0.05);
  const L = sunlight(scene, { sun: '#ffdcb5', sky: '#c8d6e6', ground: '#57524a', intensity: 1.5, ambient: 1.6, dir: [-8, 5, -12], area: 18 });
  scene.add(mesh(new THREE.PlaneGeometry(260, 260), clay('#6f6f58', 1), { rot: [-Math.PI / 2, 0, 0] }));
  scene.add(mesh(new THREE.PlaneGeometry(5.5, 120), clay('#8d8270', 1), { pos: [0, 0.01, -30], rot: [-Math.PI / 2, 0, 0] }));
  const r = rng(21);
  const plaster = ['#d6c8b0', '#c7b497', '#b98a6c', '#e0d4c0', '#a87a60', '#cfc3a8'];
  const dark = clay('#2a2724', 0.9), wood = clay('#5b3b26', 0.9), tank = clay('#1f2326', 0.6);
  for (const side of [-1, 1]) {
    let z = 12;
    while (z > -70) {
      const w = lerp(4, 6.5, r()), h = lerp(3, 6.8, r()), d = lerp(5, 7, r());
      const x = side * (3.4 + d / 2 + r() * 0.4);
      const mat = new THREE.MeshStandardMaterial({ color: plaster[Math.floor(r() * plaster.length)], map: wallTex(Math.floor(r() * 4)), roughness: 0.95 });
      const hb = group(mesh(new THREE.BoxGeometry(d, h, w), mat, { pos: [0, h / 2, 0] }),
        mesh(new THREE.BoxGeometry(d + 0.15, 0.35, w + 0.15), mat, { pos: [0, h + 0.17, 0] }));
      const fx = -side * (d / 2 + 0.01);
      hb.add(mesh(new THREE.BoxGeometry(0.05, 1.9, 1.0), wood, { pos: [fx, 0.95, lerp(-w / 4, w / 4, r())] }));
      for (let k = 0; k < (h > 4.5 ? 2 : 1); k++) for (let j = -1; j <= 1; j += 2) if (r() > 0.3) hb.add(mesh(new THREE.BoxGeometry(0.05, 0.8, 0.7), dark, { pos: [fx, 2.6 + k * 2.4, j * w * 0.25] }));
      if (r() > 0.45) hb.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 14), tank, { pos: [lerp(-d / 4, d / 4, r()), h + 0.8, lerp(-w / 4, w / 4, r())] }));
      hb.position.set(x, 0, z - w / 2); scene.add(hb);
      z -= w + lerp(0.1, 2.5, r());
    }
  }
  // electricity poles and sagging wires
  const pole = clay('#4d4a45', 0.8), wireMat = new THREE.MeshBasicMaterial({ color: '#2a2826' });
  const tops = [];
  for (let z = 8; z > -70; z -= 11) { scene.add(mesh(new THREE.CylinderGeometry(0.09, 0.13, 7.5, 8), pole, { pos: [2.6, 3.75, z] })); scene.add(mesh(new THREE.BoxGeometry(0.1, 0.1, 1.6), pole, { pos: [2.6, 7.2, z], rot: [0, Math.PI / 2, 0] })); tops.push(z); }
  for (let i = 0; i < tops.length - 1; i++) for (const dx of [-0.7, 0, 0.7]) {
    const a = new THREE.Vector3(2.6 + dx, 7.25, tops[i]), b = new THREE.Vector3(2.6 + dx, 7.25, tops[i + 1]);
    const mid = a.clone().lerp(b, 0.5); mid.y -= 0.7;
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 16, 0.015, 4), wireMat));
  }
  const leaf = clay('#56643f', 1), trunk = clay('#4a3a2c', 1);
  [[-9, 6], [10, -16], [-12, -28], [11, -40], [-10, -55], [9, 2]].forEach(([x, z], i) => { const tr = tree(rng(40 + i), { h: 5.5, leafMat: leaf, trunkMat: trunk }); tr.position.set(x, 0, z); scene.add(tr); });
  // bonfire with people around it
  const fire = new THREE.Group(); fire.position.set(-0.6, 0, 3); scene.add(fire);
  for (let i = 0; i < 4; i++) fire.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.0, 6), wood, { pos: [0, 0.12, 0], rot: [Math.PI / 2 - 0.25, i * Math.PI / 4, 0] }));
  const flames = []; for (let i = 0; i < 18; i++) { const f = glowSprite('#ff9a3a', 0.5, 0.9); fire.add(f); flames.push(f); }
  const core = glowSprite('#ffe2a0', 0.7, 0.9); core.position.set(0, 0.22, 0); fire.add(core);
  const cY = new THREE.Color('#ffd980'), cR = new THREE.Color('#ff5a1f');
  const firelight = new THREE.PointLight('#ff8f45', 18, 14, 1.6); firelight.position.set(0, 0.9, 0); fire.add(firelight);
  const halo = glowSprite('#ff9a50', 3.2, 0.55); halo.position.set(0, 0.6, 0); fire.add(halo);
  // people warming their hands (the user's story3d Human, in winter wear)
  const people = FIRE_CAST.map((c, i) => {
    const a = (i / FIRE_CAST.length) * TAU + 0.4, rad = c.sit ? 1.05 : 1.3;
    const h = human(c.look); h.scale.setScalar(c.scale || 1);
    h.position.set(Math.cos(a) * rad, 0, Math.sin(a) * rad); h.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
    fire.add(h);
    if (c.sit) fire.add(mesh(new THREE.BoxGeometry(0.7, 0.03, 0.6), clay('#8a7350', 1), { pos: [Math.cos(a) * (rad + 0.05), 0.015, Math.sin(a) * (rad + 0.05)], rot: [0, -a, 0] })); // jute sack to sit on
    return { h, c, i };
  });
  const P = hRest();
  const smoke = []; for (let i = 0; i < 14; i++) { const s = glowSprite('#b9b6b0', 1, 0.0, false); fire.add(s); smoke.push(s); }
  const mist = mistLayer(5, 34, [-30, 30], [0.4, 3.2], [-60, 14], 7, '#e4e8eb', 0.32); scene.add(mist);
  const sun = glowSprite('#ffe9cf', 22, 0.85); scene.add(sun);
  const sunCore = glowSprite('#fff6ea', 6, 0.9); scene.add(sunCore);
  const ctl = { fog: 0.05, sunUp: 0 };
  function update(t) {
    scene.fog.density = ctl.fog;
    flames.forEach((f, i) => { const ph = (t * 1.5 + i / flames.length * 1.7) % 1; f.position.set(Math.sin(i * 2.4) * 0.14 * (1 - ph) + wobble(t * 3 + i, i) * 0.05, 0.18 + ph * 0.85, Math.cos(i * 1.7) * 0.12 * (1 - ph)); f.scale.setScalar(0.65 * (1 - ph) + 0.12); f.material.color.copy(cY).lerp(cR, ph); f.material.opacity = Math.sin(Math.PI * Math.min(1, ph * 1.2)) * 0.95; });
    core.material.opacity = 0.8 + wobble(t * 6, 2) * 0.15;
    firelight.intensity = 16 + wobble(t * 5, 3) * 5;
    halo.material.opacity = 0.5 + wobble(t * 4, 8) * 0.12;
    smoke.forEach((s, i) => { const ph = ((t * 0.18 + i / smoke.length) % 1); s.position.set(Math.sin(i * 2.1 + t * 0.4) * 0.4 * ph + ph * 1.2, 0.8 + ph * 5.5, -ph * 0.6); s.scale.setScalar(0.6 + ph * 3.2); s.material.opacity = 0.32 * Math.sin(Math.PI * ph); });
    people.forEach(({ h, c, i }) => {
      const rub = Math.sin(t * 2.6 + i * 1.9) * 0.06, sway = Math.sin(t * 0.5 + i) * 0.08;
      P.sit = c.sit; P.spine = c.sit ? 0.22 : 0.08;
      P.armL = c.sit ? [-1.3, 0.12 + rub] : [-1.05, 0.12 + rub]; P.armR = c.sit ? [-1.3, -0.12 - rub] : [-1.05, -0.12 - rub];
      P.elbowL = P.elbowR = c.sit ? -0.35 : -0.6;
      P.headPitch = c.sit ? 0.12 : 0.32; P.headYaw = sway; P.headRoll = sway * 0.3; P.eyes = blink(t, i * 3 + 1); P.smile = 0.15 + 0.1 * Math.sin(t * 0.3 + i);
      h.pose(P);
    });
    mist.update(t);
    const sy = 6 + ctl.sunUp * 6; sun.position.set(-26, sy, -90); sunCore.position.set(-26, sy, -89.5);
  }
  return { scene, update, ctl, fire: fire.position.clone() };
}

// ================================================================= 2. DATA STAGE: dark, particles, contour lines
export function buildData() {
  const scene = new THREE.Scene();
  skyGradient(scene, [[0, '#050a14'], [0.6, '#0b1628'], [1, '#132542']]);
  const grid = new THREE.GridHelper(240, 120, '#2a5c8f', '#183552'); grid.position.y = -6; grid.material.transparent = true; grid.material.opacity = 0.35; scene.add(grid);
  const N = 1400, r = rng(3), base = new Float32Array(N * 3), pos = new Float32Array(N * 3), spd = new Float32Array(N);
  for (let i = 0; i < N; i++) { base[i * 3] = lerp(-60, 60, r()); base[i * 3 + 1] = lerp(-6, 30, r()); base[i * 3 + 2] = lerp(-70, 10, r()); spd[i] = lerp(0.1, 0.5, r()); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: softTex(), color: '#9fd4ff', size: 0.35, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(pts);
  const lines = [];
  for (let k = 0; k < 9; k++) {
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(160 * 3), 3));
    const l = new THREE.Line(g2, new THREE.LineBasicMaterial({ color: k % 3 ? '#2f7fd0' : '#ff8a4c', transparent: true, opacity: 0.35 }));
    scene.add(l); lines.push(l);
  }
  const back = glowSprite('#1f5fa8', 160, 0.35); back.position.set(0, 4, -90); scene.add(back);
  const tint = { warm: 0 };
  function update(t) {
    for (let i = 0; i < N; i++) { pos[i * 3] = base[i * 3] + Math.sin(t * 0.1 + i) * 0.6; pos[i * 3 + 1] = -6 + ((base[i * 3 + 1] + 6 + t * spd[i]) % 36); pos[i * 3 + 2] = base[i * 3 + 2]; }
    geo.attributes.position.needsUpdate = true;
    lines.forEach((l, k) => { const a = l.geometry.attributes.position.array; for (let j = 0; j < 160; j++) { const x = lerp(-70, 70, j / 159); a[j * 3] = x; a[j * 3 + 1] = -2 + k * 2.4 + Math.sin(x * 0.08 + t * 0.35 + k) * 1.6 + Math.sin(x * 0.21 - t * 0.2 + k * 2) * 0.6; a[j * 3 + 2] = -40 - k * 3; } l.geometry.attributes.position.needsUpdate = true; });
    pts.material.color.set('#9fd4ff').lerp(new THREE.Color('#ffb070'), tint.warm);
  }
  return { scene, update, ctl: tint };
}

// ================================================================= 3. GLOBE
const R = 5;
export function ll(lat, lon, r = R) { // lat/lon in degrees -> position matching SphereGeometry's uv layout
  const th = (90 - lat) * Math.PI / 180, ph = (lon + 180) * Math.PI / 180;
  return new THREE.Vector3(-r * Math.cos(ph) * Math.sin(th), r * Math.cos(th), r * Math.sin(ph) * Math.sin(th));
}
// Real Earth (NASA imagery via the three.js examples, the same textures as the user's GPS documentary):
// day colour, terrain normals, clouds and night lights. Images are embedded; boot() waits for them to decode.
function imgTex(src, srgb = true, onload) {
  const img = new Image(), tx = new THREE.Texture(img);
  if (srgb) tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  (window.__preload ||= []).push(new Promise(res => { img.onload = () => { tx.needsUpdate = true; onload && onload(img); res(); }; img.onerror = res; }));
  img.src = src; return tx;
}
// oceans smooth (sun glint), land rough: made from the day image's colours once it loads
function oceanRoughness() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const tx = new THREE.CanvasTexture(c);
  tx.fill = img => {
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 1024, 512);
    const d = g.getImageData(0, 0, 1024, 512), a = d.data;
    for (let i = 0; i < a.length; i += 4) { const water = a[i + 2] > a[i] + 8 && (a[i] + a[i + 1] + a[i + 2]) / 3 < 95; a[i] = a[i + 1] = a[i + 2] = water ? 80 : 236; }
    g.putImageData(d, 0, 0); tx.needsUpdate = true;
  };
  return tx;
}
function earthMaterial() {
  const rough = oceanRoughness();
  const m = new THREE.MeshStandardMaterial({ map: imgTex(DAY, true, rough.fill), roughnessMap: rough, normalMap: imgTex(NORMAL, false), normalScale: new THREE.Vector2(0.85, 0.85),
    emissiveMap: imgTex(LIGHTS), emissive: new THREE.Color('#ffc884'), emissiveIntensity: 1.6, roughness: 1, metalness: 0 });
  const uSun = { value: new THREE.Vector3(-1, 0.4, 0.8).normalize() };
  m.onBeforeCompile = sh => { // city lights only on the night side
    sh.uniforms.uSun = uSun;
    sh.fragmentShader = 'uniform vec3 uSun;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance *= smoothstep(0.12, -0.28, dot(normal, uSun));');
  };
  m.uSun = uSun; return m;
}
function overlayTex(draw) { // transparent equirectangular layer
  const Wt = 2048, Ht = 1024, c = document.createElement('canvas'); c.width = Wt; c.height = Ht; const g = c.getContext('2d');
  const px = (lat, lon) => [(lon + 180) / 360 * Wt, (90 - lat) / 180 * Ht];
  draw(g, px, Wt, Ht); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
function fresnelMat(color, power = 3, strength = 1.2, side = THREE.BackSide) {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, power: { value: power }, strength: { value: strength } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 color; uniform float power; uniform float strength; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); float i = pow(f, power)*strength; gl_FragColor = vec4(color*i, i); }',
    side, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}
function arcPoints(a, b, n, lift, r = R) {
  const va = ll(a[0], a[1], 1), vb = ll(b[0], b[1], 1), out = [];
  for (let i = 0; i <= n; i++) { const s = i / n; const v = va.clone().lerp(vb, s).normalize(); out.push(v.multiplyScalar(r * (1 + lift * Math.sin(Math.PI * s)))); }
  return out;
}
function growTube(points, radius, color, intensity = 2) {
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 240, radius, 8);
  const m = new THREE.Mesh(geo, glowMat(color, intensity)); m.total = geo.index.count;
  m.grow = k => { m.visible = k > 0.001; geo.setDrawRange(0, Math.floor(k * m.total / 48) * 48); };
  return m;
}
export function buildGlobe() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#02040a');
  // stars
  const r = rng(9), N = 2600, sp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(lerp(150, 300, r())); sp.set([v.x, v.y, v.z], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#cfe0ff', size: 0.7, sizeAttenuation: true, transparent: true, opacity: 0.8 })));
  const amb = new THREE.AmbientLight('#4a6a9a', 0.9); scene.add(amb);
  const sun = new THREE.DirectionalLight('#fff4e6', 3.2); sun.position.set(-18, 8, 14); scene.add(sun);
  const sunBase = sun.position.clone();
  const tilt = new THREE.Group(), spin = new THREE.Group(); tilt.add(spin); scene.add(tilt);
  const eMat = earthMaterial(), earth = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 112), eMat);
  spin.add(earth);
  const sunView = new THREE.Vector3();
  earth.onBeforeRender = (rr, sc, cam) => { sunView.copy(sun.position).normalize().transformDirection(cam.matrixWorldInverse); eMat.uSun.value.copy(sunView); };
  const cloudLayer = new THREE.Mesh(new THREE.SphereGeometry(R * 1.008, 128, 96), new THREE.MeshStandardMaterial({ map: imgTex(CLOUDS), transparent: true, opacity: 0.85, depthWrite: false, roughness: 1 }));
  spin.add(cloudLayer);
  // overlays drawn on the sphere
  const india = overlayTex((g, px) => { const [x, y] = px(23, 79); const gr = g.createRadialGradient(x, y, 0, x, y, 90); gr.addColorStop(0, 'rgba(255,180,90,0.55)'); gr.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = gr; g.fillRect(x - 100, y - 100, 200, 200); });
  const indiaLayer = new THREE.Mesh(new THREE.SphereGeometry(R * 1.002, 96, 64), new THREE.MeshBasicMaterial({ map: india, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  spin.add(indiaLayer);
  const nina = overlayTex((g, px) => {
    g.filter = 'blur(18px)';
    const [x0, y0] = px(4, -170), [x1, y1] = px(-4, -85); g.fillStyle = 'rgba(60,170,255,0.95)'; g.beginPath(); g.ellipse((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, 34, 0, 0, TAU); g.fill();
    const [wx, wy] = px(0, 140); g.fillStyle = 'rgba(255,120,60,0.7)'; g.beginPath(); g.ellipse(wx, wy, 120, 50, 0, 0, TAU); g.fill();
  });
  const ninaLayer = new THREE.Mesh(new THREE.SphereGeometry(R * 1.003, 96, 64), new THREE.MeshBasicMaterial({ map: nina, transparent: true, opacity: 0, depthWrite: false }));
  spin.add(ninaLayer);
  const warmLayer = new THREE.Mesh(new THREE.SphereGeometry(R * 1.004, 96, 64), new THREE.MeshBasicMaterial({ color: '#ff5a2a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  spin.add(warmLayer);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.13, 96, 64), fresnelMat('#4fa3ff', 2.6, 1.1)); scene.add(atmo);
  const blanket = new THREE.Mesh(new THREE.SphereGeometry(R * 1.22, 96, 64), fresnelMat('#ff7a3a', 1.6, 0.0, THREE.FrontSide)); scene.add(blanket);
  // western disturbance path: Mediterranean -> Himalaya
  const wdPath = growTube(arcPoints([36, 14], [34, 76], 200, 0.05), 0.035, '#bfe6ff', 2.4); spin.add(wdPath);
  const wdClouds = [0, 1, 2].map(i => { const c = new THREE.Group(); for (let j = 0; j < 7; j++) { const sp = glowSprite(j % 3 ? '#f2f6fb' : '#dfe8f2', lerp(0.45, 0.8, (j * 37 % 10) / 10), 0.9, false); sp.position.set(Math.sin(j * 2.3) * 0.28, Math.cos(j * 1.7) * 0.06 + 0.05, Math.cos(j * 2.9) * 0.22); c.add(sp); } spin.add(c); return c; });
  const wdPts = arcPoints([36, 14], [34, 76], 200, 0.07);
  // Siberian air -> North India
  const sib = growTube(arcPoints([62, 96], [29, 78], 200, 0.08), 0.045, '#7fd0ff', 2.6); spin.add(sib);
  const sibHead = mesh(new THREE.ConeGeometry(0.14, 0.34, 12), glowMat('#7fd0ff', 2.6), { shadow: false }); spin.add(sibHead);
  const sibPts = arcPoints([62, 96], [29, 78], 200, 0.08);
  // greenhouse: CO2 molecules + sun rays + heat rays
  const co2 = new THREE.Group(); spin.add(co2);
  const cMat = new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: 0.6 }), oMat = new THREE.MeshStandardMaterial({ color: '#e05a4a', roughness: 0.5 });
  const molR = rng(13), mols = [];
  for (let i = 0; i < 90; i++) {
    const m = group(mesh(new THREE.SphereGeometry(0.07, 12, 10), cMat, { shadow: false }), mesh(new THREE.SphereGeometry(0.06, 12, 10), oMat, { pos: [0.11, 0, 0], shadow: false }), mesh(new THREE.SphereGeometry(0.06, 12, 10), oMat, { pos: [-0.11, 0, 0], shadow: false }));
    const lat = lerp(-70, 70, molR()), lon = lerp(-180, 180, molR()); m.base = ll(lat, lon, R * lerp(1.06, 1.2, molR())); m.rot = molR() * TAU; m.at = molR();
    co2.add(m); mols.push(m);
  }
  const rays = new THREE.Group(); scene.add(rays);
  const sunRays = [], heatRays = [];
  for (let i = 0; i < 7; i++) {
    const y = lerp(-3.2, 3.2, i / 6), hit = new THREE.Vector3(-Math.sqrt(R * R - y * y - 1.44), y, 1.2);
    const from = new THREE.Vector3(-16, y + 1.5, 6);
    const l = growTube([from, from.clone().lerp(hit, 0.5), hit], 0.03, '#ffd36b', 2.2); rays.add(l); sunRays.push(l);
    const up = hit.clone().normalize(), top = hit.clone().add(up.clone().multiplyScalar(1.15)), back = top.clone().add(new THREE.Vector3(0, -0.6, 0.3)).normalize().multiplyScalar(R * 1.01);
    const h = growTube([hit.clone().multiplyScalar(1.01), top, back], 0.03, '#ff5a3a', 2.4); rays.add(h); heatRays.push(h);
  }
  const delhi = new THREE.Object3D(); delhi.position.copy(ll(28.6, 77.2, R * 1.01)); spin.add(delhi);
  const ctl = { night: 0, lat: 20, lon: 78, autoSpin: 0, india: 0, wd: 0, wdClouds: 0, nina: 0, sib: 0, warm: 0, blanket: 0, co2: 0, sunRays: 0, heatRays: 0, atmoWarm: 0 };
  const cBlue = new THREE.Color('#4fa3ff'), cOrange = new THREE.Color('#ff8a4a');
  function update(t) {
    const lon = ctl.lon + ctl.autoSpin * t * 4;
    const f = ll(0, lon, 1); spin.rotation.y = Math.atan2(f.x, f.z) * -1; tilt.rotation.x = ctl.lat * Math.PI / 180;
    indiaLayer.material.opacity = ctl.india * (0.75 + 0.25 * Math.sin(t * 2.2));
    ninaLayer.material.opacity = ctl.nina; warmLayer.material.opacity = ctl.warm * 0.32;
    cloudLayer.rotation.y = t * 0.004;
    sun.position.copy(sunBase).applyAxisAngle(new THREE.Vector3(0, 1, 0), -ctl.night * 2.5); amb.intensity = lerp(0.9, 0.3, ctl.night);
    atmo.material.uniforms.color.value.copy(cBlue).lerp(cOrange, ctl.atmoWarm);
    blanket.material.uniforms.strength.value = ctl.blanket * (0.55 + 0.08 * Math.sin(t * 1.5));
    wdPath.grow(ctl.wd); sib.grow(ctl.sib);
    const hp = sibPts[Math.min(sibPts.length - 1, Math.floor(ctl.sib * (sibPts.length - 1)))], hp2 = sibPts[Math.max(0, Math.floor(ctl.sib * (sibPts.length - 1)) - 3)];
    sibHead.visible = ctl.sib > 0.02; sibHead.position.copy(hp); sibHead.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), hp.clone().sub(hp2).normalize());
    wdClouds.forEach((c, i) => { const ph = ((t * 0.045 + i / 3) % 1); const p = wdPts[Math.floor(ph * (wdPts.length - 1))]; c.position.copy(p); c.lookAt(0, 0, 0); c.scale.setScalar(ctl.wdClouds * Math.sin(Math.PI * ph) * 1.4 + 0.001); c.visible = ctl.wdClouds > 0.01; });
    co2.visible = ctl.co2 > 0.01;
    mols.forEach((m, i) => { const k = clamp((ctl.co2 - m.at * 0.7) / 0.3); m.position.copy(m.base).multiplyScalar(1 + Math.sin(t * 0.5 + i) * 0.01); m.rotation.set(t * 0.4 + m.rot, m.rot, t * 0.3); m.scale.setScalar(Math.max(0.001, ease.out(k) * 1.6)); });
    sunRays.forEach((l, i) => l.grow(clamp(ctl.sunRays * 1.3 - i * 0.05)));
    heatRays.forEach((l, i) => l.grow(clamp(ctl.heatRays * 1.3 - i * 0.05)));
  }
  return { scene, update, ctl, delhi, earth, spin };
}

// ================================================================= 4. CITY at night (with a day mode), heat island and future trees
function windowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const r = rng(55);
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if (r() < 0.42) { const k = lerp(0.5, 1, r()); g.fillStyle = `rgba(${255 * k | 0},${(200 + 40 * r()) * k | 0},${(120 + 80 * r()) * k | 0},1)`; g.fillRect(i * 32 + 8, j * 32 + 9, 16, 15); }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
function skyDome(stops) {
  const m = new THREE.ShaderMaterial({
    uniforms: { day: { value: 0 }, tD: { value: new THREE.Color(stops[0]) }, bD: { value: new THREE.Color(stops[1]) }, tN: { value: new THREE.Color(stops[2]) }, bN: { value: new THREE.Color(stops[3]) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float day; uniform vec3 tD,bD,tN,bN; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y*1.6+0.1,0.,1.); vec3 d = mix(bD,tD,h); vec3 n = mix(bN,tN,h); gl_FragColor = vec4(mix(n,d,day),1.); }',
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), m); s.renderOrder = -1; return s;
}
export function buildCity() {
  const scene = new THREE.Scene();
  const sky = skyDome(['#5d8fc4', '#d9c6a8', '#060a16', '#1b2238']); scene.add(sky);
  scene.fog = new THREE.Fog('#141a2a', 40, 160);
  const hemi = new THREE.HemisphereLight('#9db8e0', '#2a2620', 0.5); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe7c6', 0); sun.position.set(-30, 40, 20); scene.add(sun);
  const ground = mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: '#2a3328', roughness: 1 }), { rot: [-Math.PI / 2, 0, 0], shadow: false }); scene.add(ground);
  const cityFloor = mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: '#2b2d31', roughness: 1 }), { pos: [0, 0.01, 0], rot: [-Math.PI / 2, 0, 0], shadow: false }); scene.add(cityFloor);
  const r = rng(31), geos = [], wt = windowTex(), step = 4.2;
  const roads = [];
  for (let i = -7; i <= 7; i++) { roads.push(i * step + step / 2); }
  for (let ix = -7; ix < 7; ix++) for (let iz = -7; iz < 7; iz++) {
    const cx = ix * step + step / 2 + step / 2, cz = iz * step + step / 2 + step / 2, d = Math.hypot(cx, cz); if (d > 27) continue;
    const nB = r() < 0.5 ? 1 : 2;
    for (let b = 0; b < nB; b++) {
      const w = lerp(1.4, nB === 1 ? 3 : 1.6, r()), dp = lerp(1.4, 3, r());
      const h = lerp(1.5, 4, r()) + Math.max(0, 1 - d / 26) * lerp(4, 16, r()) * (r() < 0.8 ? 1 : 0.3);
      const geo = new THREE.BoxGeometry(w, h, dp); const uv = geo.attributes.uv, n = geo.attributes.normal, ou = Math.floor(r() * 8) / 8, ov = Math.floor(r() * 8) / 8;
      for (let i = 0; i < uv.count; i++) {
        const ny = Math.abs(n.getY(i)) > 0.5, side = Math.abs(n.getX(i)) > 0.5 ? dp : w;
        if (ny) uv.setXY(i, 0.01, 0.01); else uv.setXY(i, ou + uv.getX(i) * side / 4, ov + uv.getY(i) * h / 4);
      }
      const shade = lerp(0.18, 0.34, r()); const col = new Float32Array(uv.count * 3).fill(shade); for (let i = 0; i < uv.count; i++) { col[i * 3 + 2] = shade * 1.08; }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.translate(cx + (nB === 2 ? (b ? 0.9 : -0.9) : 0), h / 2, cz);
      geos.push(geo);
    }
  }
  const bMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: '#ffe0b0', emissiveMap: wt, emissiveIntensity: 1.4 });
  scene.add(new THREE.Mesh(mergeGeometries(geos), bMat));
  // street lights and moving car lights
  const lampGeo = new THREE.SphereGeometry(0.09, 8, 6), lampPos = [];
  for (const x of roads) for (let z = -26; z <= 26; z += 2.1) if (Math.hypot(x, z) < 28) lampPos.push([x + 0.55, z]);
  const lamps = new THREE.InstancedMesh(lampGeo, glowMat('#ffb347', 2.5), lampPos.length); const dm = new THREE.Object3D();
  lampPos.forEach(([x, z], i) => { dm.position.set(x, 0.9, z); dm.updateMatrix(); lamps.setMatrixAt(i, dm.matrix); }); scene.add(lamps);
  const NC = 160, cars = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), NC), carData = [];
  const cr = rng(8); for (let i = 0; i < NC; i++) { carData.push({ road: roads[Math.floor(cr() * roads.length)], axis: cr() < 0.5, dir: cr() < 0.5 ? 1 : -1, ph: cr(), sp: lerp(1.5, 3, cr()) }); cars.setColorAt(i, new THREE.Color(i % 2 ? '#ffe6b0' : '#ff3b2a').multiplyScalar(2.5)); }
  scene.add(cars);
  // heat dome and cool countryside
  const heatTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,90,40,0.9)'); gr.addColorStop(0.45, 'rgba(255,140,60,0.45)'); gr.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const heat = mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ map: heatTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), { pos: [0, 0.6, 0], rot: [-Math.PI / 2, 0, 0], shadow: false }); scene.add(heat);
  const dome = glowSprite('#ff7040', 70, 0); dome.position.set(0, 10, 0); scene.add(dome);
  const coolRing = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const gr = g.createRadialGradient(128, 128, 60, 128, 128, 128); gr.addColorStop(0, 'rgba(60,140,255,0)'); gr.addColorStop(0.35, 'rgba(60,140,255,0.55)'); gr.addColorStop(1, 'rgba(60,140,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const cool = mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshBasicMaterial({ map: coolRing, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), { pos: [0, 0.4, 0], rot: [-Math.PI / 2, 0, 0], shadow: false }); scene.add(cool);
  // countryside trees + future street trees
  const leaf = new THREE.MeshStandardMaterial({ color: '#2f4a2c', roughness: 1 }), trunkM = new THREE.MeshStandardMaterial({ color: '#3a2c20', roughness: 1 });
  const rt = rng(19); for (let i = 0; i < 70; i++) { const a = rt() * TAU, d = lerp(34, 70, rt()); const tr = tree(rt, { h: 2.4, leafMat: leaf, trunkMat: trunkM }); tr.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); scene.add(tr); }
  const green = new THREE.MeshStandardMaterial({ color: '#4fa84a', roughness: 0.9, emissive: '#1f5a1c', emissiveIntensity: 0.35 }), futureTrees = [];
  const ft = rng(23); for (const x of roads) for (let z = -24; z <= 24; z += 2.4) { if (Math.hypot(x, z) > 26 || ft() < 0.2) continue; const tr = group(mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.4, 6), trunkM, { pos: [0, 0.7, 0], shadow: false }), mesh(new THREE.IcosahedronGeometry(0.95, 1), green, { pos: [0, 1.9, 0], shadow: false }), mesh(new THREE.IcosahedronGeometry(0.7, 1), green, { pos: [0.4, 2.5, 0.2], shadow: false })); tr.position.set(x - 0.6, 0, z + ft()); tr.at = ft(); scene.add(tr); futureTrees.push(tr); }
  const ctl = { day: 0, heat: 0, cool: 0, green: 0, lights: 1 };
  function update(t) {
    sky.material.uniforms.day.value = ctl.day;
    sun.intensity = 2.6 * ctl.day; hemi.intensity = lerp(0.45, 1.5, ctl.day);
    scene.fog.color.set('#141a2a').lerp(new THREE.Color('#c9c3b6'), ctl.day);
    bMat.emissiveIntensity = 1.4 * (1 - ctl.day * 0.9) * ctl.lights;
    heat.material.opacity = ctl.heat * (0.85 + 0.15 * Math.sin(t * 1.7)); dome.material.opacity = ctl.heat * 0.35;
    cool.material.opacity = ctl.cool * 0.6;
    carData.forEach((c, i) => { const s = ((c.ph + t * c.sp / 56) % 1) * 56 - 28; const along = c.dir * s; if (c.axis) dm.position.set(c.road + 0.25 * c.dir, 0.12, along); else dm.position.set(along, 0.12, c.road + 0.25 * c.dir); dm.updateMatrix(); cars.setMatrixAt(i, dm.matrix); });
    cars.instanceMatrix.needsUpdate = true;
    futureTrees.forEach(tr => { const k = clamp((ctl.green - tr.at * 0.6) / 0.4); tr.scale.setScalar(Math.max(0.001, ease.back(k))); tr.visible = k > 0.001; });
  }
  return { scene, update, ctl };
}

// ================================================================= 5. HIMALAYA: western disturbance clouds, snow, cold winds to the plains
export function buildHimalaya() {
  const scene = new THREE.Scene();
  skyGradient(scene, [[0, '#4f7fb3'], [0.55, '#9dbcd8'], [1, '#d8e2ea']]);
  scene.fog = new THREE.Fog('#c9d6e2', 60, 230);
  sunlight(scene, { sun: '#fff3e2', sky: '#bcd2ec', ground: '#55604a', intensity: 2.6, ambient: 1.1, dir: [-30, 40, 30], area: 120, mapSize: 2048 });
  const SX = 260, SZ = 200, nx = 260, nz = 200;
  const geo = new THREE.PlaneGeometry(SX, SZ, nx, nz); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -SZ / 2 + 30);
  const P = geo.attributes.position, heights = new Float32Array(P.count), slope = new Float32Array(P.count);
  const hf = (x, z) => { const m = smooth(-20, -70, z); return m * (6 + 46 * ridged(x * 0.018 + 3, z * 0.018 + 7, 6) * smooth(-20, -95, z)) + (1 - m) * 0.6 * fbm(x * 0.05, z * 0.05, 3); };
  for (let i = 0; i < P.count; i++) { const h = hf(P.getX(i), P.getZ(i)); P.setY(i, h); heights[i] = h; }
  geo.computeVertexNormals(); const Nn = geo.attributes.normal; for (let i = 0; i < P.count; i++) slope[i] = Nn.getY(i);
  const col = new Float32Array(P.count * 3); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const terr = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: false })); terr.receiveShadow = true; terr.castShadow = true; scene.add(terr);
  const cPlain = new THREE.Color('#6c7a4a'), cForest = new THREE.Color('#3f5a35'), cRock = new THREE.Color('#6d655e'), cSnow = new THREE.Color('#f4f8fc'), tmp = new THREE.Color();
  let lastSnow = -1;
  function paint(snow) {
    const line = lerp(44, 16, snow);
    for (let i = 0; i < P.count; i++) {
      const h = heights[i], x = P.getX(i), z = P.getZ(i), jitter = (fbm(x * 0.08, z * 0.08, 3) - 0.5) * 8;
      if (h < 2) tmp.copy(cPlain).lerp(cForest, clamp(h / 2)); else if (h < 10) tmp.copy(cForest).lerp(cRock, clamp((h - 2) / 8)); else tmp.copy(cRock);
      const s = smooth(line - 3, line + 3, h + jitter) * smooth(0.45, 0.75, slope[i]);
      tmp.lerp(cSnow, s); col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    geo.attributes.color.needsUpdate = true;
  }
  // WD cloud bank
  const cm = new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 1, emissive: '#8a9bb0', emissiveIntensity: 0.2 });
  const clouds = new THREE.Group(); const cr = rng(17);
  for (let i = 0; i < 22; i++) {
    const c = new THREE.Group(), sc = lerp(5, 9, cr());
    for (let j = 0; j < 9; j++) { const m = new THREE.SpriteMaterial({ map: softTex(), color: j < 3 ? '#c9d2dc' : '#f6f8fb', transparent: true, opacity: 0.82, depthWrite: false }); const sp2 = new THREE.Sprite(m); sp2.scale.set(sc * lerp(1.6, 2.6, cr()), sc * lerp(0.9, 1.4, cr()), 1); sp2.position.set(lerp(-1.6, 1.6, cr()) * sc, (j < 3 ? -0.35 : lerp(-0.1, 0.4, cr())) * sc, lerp(-0.6, 0.6, cr()) * sc); c.add(sp2); }
    c.position.set(lerp(-70, 70, cr()), lerp(30, 42, cr()), lerp(-125, -60, cr())); clouds.add(c);
  }
  scene.add(clouds);
  const NS = 5000, sp = new Float32Array(NS * 3), sb = new Float32Array(NS * 3); const sr = rng(4);
  for (let i = 0; i < NS; i++) { sb[i * 3] = lerp(-70, 70, sr()); sb[i * 3 + 1] = sr() * 34; sb[i * 3 + 2] = lerp(-120, -55, sr()); }
  const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const snowPts = new THREE.Points(sgeo, new THREE.PointsMaterial({ map: softTex(), color: '#ffffff', size: 0.55, transparent: true, opacity: 0, depthWrite: false })); scene.add(snowPts);
  // cold wind streaks flowing down to the plains
  const NW = 140, wind = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 4.5), new THREE.MeshBasicMaterial({ color: '#d8f0ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), NW);
  const wd = []; const wr = rng(6); for (let i = 0; i < NW; i++) wd.push({ x: lerp(-60, 60, wr()), y0: lerp(14, 26, wr()), ph: wr(), sp: lerp(0.12, 0.22, wr()) });
  scene.add(wind); const dm = new THREE.Object3D();
  const ctl = { snow: 0.9, clouds: 0, snowing: 0, wind: 0 };
  function update(t) {
    if (Math.abs(ctl.snow - lastSnow) > 0.004) { paint(ctl.snow); lastSnow = ctl.snow; }
    clouds.position.x = lerp(-150, 0, ease.out(ctl.clouds)) + Math.sin(t * 0.03) * 8; clouds.visible = ctl.clouds > 0.01;
    snowPts.material.opacity = ctl.snowing * 0.9;
    for (let i = 0; i < NS; i++) { sp[i * 3] = sb[i * 3] + clouds.position.x * 0.2 + Math.sin(t + i) * 0.4; sp[i * 3 + 1] = 36 - ((sb[i * 3 + 1] + t * 3.2) % 34); sp[i * 3 + 2] = sb[i * 3 + 2]; }
    sgeo.attributes.position.needsUpdate = true;
    wind.material.opacity = ctl.wind * 0.32;
    wd.forEach((w, i) => { const ph = (w.ph + t * w.sp) % 1; const z = lerp(-60, 30, ph), y = lerp(w.y0, 1.5, smooth(0, 0.6, ph)); dm.position.set(w.x + Math.sin(ph * 6 + i) * 2, y, z); dm.lookAt(w.x, lerp(w.y0, 1.5, smooth(0, 0.6, ph + 0.02)), z + 1); dm.scale.set(1, 1, Math.sin(Math.PI * ph)); dm.updateMatrix(); wind.setMatrixAt(i, dm.matrix); });
    wind.instanceMatrix.needsUpdate = true;
  }
  return { scene, update, ctl };
}

// ================================================================= 6. FOG ROAD: Indo-Gangetic plains in dense fog
export function buildFogRoad() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d3d8dc');
  scene.fog = new THREE.FogExp2('#d3d8dc', 0.07);
  sunlight(scene, { sun: '#fff2df', sky: '#e2e7ec', ground: '#6f705c', intensity: 0.9, ambient: 2.0, dir: [10, 20, -20], area: 30 });
  scene.add(mesh(new THREE.PlaneGeometry(300, 300), clay('#6a7254', 1), { rot: [-Math.PI / 2, 0, 0] }));
  scene.add(mesh(new THREE.PlaneGeometry(7, 300), clay('#4b4c4e', 0.9), { pos: [0, 0.01, -100], rot: [-Math.PI / 2, 0, 0] }));
  const dash = clay('#e8e4d8', 0.8); for (let z = 10; z > -200; z -= 6) scene.add(mesh(new THREE.PlaneGeometry(0.18, 2.6), dash, { pos: [0, 0.02, z], rot: [-Math.PI / 2, 0, 0], shadow: false }));
  const leaf = clay('#4f5d3c', 1), trunk = clay('#3d3127', 1);
  const r = rng(12); for (let z = 14; z > -200; z -= lerp(5, 8, r())) for (const s of [-1, 1]) { const tr = tree(r, { h: lerp(5, 7, r()), leafMat: leaf, trunkMat: trunk }); tr.position.set(s * lerp(6, 8, r()), 0, z); scene.add(tr); }
  const pole = clay('#57534d', 0.8); for (let z = 10; z > -200; z -= 14) scene.add(mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.5, 8), pole, { pos: [-4.6, 3.25, z] }));
  // a truck approaching with headlights on
  const truck = new THREE.Group(); const tb = clay('#c9852f', 0.7), cab = clay('#9a3a2a', 0.7), wheel = clay('#1c1c1c', 0.8);
  truck.add(mesh(new THREE.BoxGeometry(2.3, 2.2, 4.2), tb, { pos: [0, 1.75, -1.2] }), mesh(new THREE.BoxGeometry(2.3, 1.8, 1.6), cab, { pos: [0, 1.5, 1.7] }));
  for (const [x, z] of [[-1.1, -2.4], [1.1, -2.4], [-1.1, 1.6], [1.1, 1.6]]) truck.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 14), wheel, { pos: [x, 0.45, z], rot: [0, 0, Math.PI / 2] }));
  const heads = [-0.75, 0.75].map(x => { const s = glowSprite('#fff4d0', 2.6, 0.95); s.position.set(x, 1.0, 2.55); truck.add(s); return s; });
  const beam = new THREE.SpotLight('#fff1d0', 40, 30, 0.45, 0.6, 1.2); beam.position.set(0, 1.1, 2.6); beam.target.position.set(0, 0, 14); truck.add(beam, beam.target);
  scene.add(truck);
  const sun = glowSprite('#ffffff', 16, 0.5); sun.position.set(8, 30, -90); scene.add(sun);
  const mist = mistLayer(8, 40, [-25, 25], [0.5, 4], [-80, 16], 8, '#eef1f3', 0.35); scene.add(mist);
  const ctl = { fog: 0.07, truck: 0, sun: 0.5 };
  function update(t) {
    scene.fog.density = ctl.fog; truck.position.set(1.8, 0, lerp(-70, -9, ctl.truck)); heads.forEach(h => (h.material.opacity = 0.9));
    sun.material.opacity = ctl.sun; mist.update(t);
  }
  return { scene, update, ctl };
}

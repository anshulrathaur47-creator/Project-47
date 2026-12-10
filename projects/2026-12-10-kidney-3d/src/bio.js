// Procedural biology props for the kidney short: kidneys (whole and cut), vessels, blood cells, particles,
// a nephron (glomerulus in its capsule), the filter membrane, a bathtub, a jug, a faucet.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './textures.js';

const shadow = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
const C = (x, y, z) => new THREE.Vector3(x, y, z);

let _noise;
function noiseTex() {
  if (_noise) return _noise;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const r = rng(4);
  const im = g.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) { const v = 110 + r() * 70; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); g.filter = 'blur(1.5px)'; g.drawImage(c, 0, 0);
  _noise = new THREE.CanvasTexture(c); _noise.wrapS = _noise.wrapT = THREE.RepeatWrapping; _noise.repeat.set(3, 3);
  return _noise;
}

// ---------- kidney outline: an ellipse with the hilum notch on the +x side ----------
const KW = 0.62, KH = 1.0;
export function beanPt(a, grow = 0) {
  let d = Math.atan2(Math.sin(a), Math.cos(a));
  const x = 0.5 * KW * Math.cos(a) - 0.3 * KW * Math.exp(-(d * d) / 0.22) * Math.max(0, Math.cos(a));
  const y = 0.5 * KH * Math.sin(a) * (1 - 0.06 * Math.cos(a));
  if (!grow) return new THREE.Vector2(x, y);
  const e = 0.003, p1 = beanPt(a - e), p2 = beanPt(a + e);
  const n = new THREE.Vector2(p2.y - p1.y, -(p2.x - p1.x)).normalize();
  return new THREE.Vector2(x + n.x * grow, y + n.y * grow);
}
const HILUM = new THREE.Vector2(0.2 * KW - 0.02, 0);
function beanShape(grow = 0, n = 160) {
  const pts = []; for (let i = 0; i < n; i++) pts.push(beanPt(i / n * Math.PI * 2, grow));
  return new THREE.Shape(pts);
}
const BEVEL = 0.12, BT = 0.17;
function kidneyGeo() {
  const g = new THREE.ExtrudeGeometry(beanShape(), { depth: 0.12, bevelEnabled: true, bevelThickness: BT, bevelSize: BEVEL, bevelSegments: 10, curveSegments: 64 });
  g.translate(0, 0, -0.06); g.computeVertexNormals();
  return g; // centred in z; x/y match beanPt (outer outline = beanPt grown by BEVEL)
}
export function kidneyMat(glow = false) {
  return new THREE.MeshPhysicalMaterial({ color: 0x9c2c24, roughness: 0.36, clearcoat: 0.8, clearcoatRoughness: 0.25, sheen: 0.6, sheenColor: new THREE.Color(0xff9a80),
    bumpMap: noiseTex(), bumpScale: 0.5, emissive: glow ? 0x5a0a06 : 0x000000, emissiveIntensity: glow ? 0.6 : 0 });
}
// whole kidney, ~1.24 units tall; .notch = where the vessels enter (local)
export function kidney({ glow = false } = {}) {
  const g = new THREE.Group();
  const s = 1 / (KH + 2 * BEVEL);
  const m = new THREE.Mesh(kidneyGeo(), kidneyMat(glow)); m.scale.setScalar(s); g.add(m);
  g.body = m; g.notch = C(HILUM.x * s, 0, 0);
  return shadow(g);
}

// ---------- cut kidney: back half + a painted cross-section ----------
function sectionTexture() {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const R = 0.5 * (KH + 2 * BEVEL) + 0.02; // shape coords -> canvas
  const P = (v) => [N / 2 + v.x / R * N / 2, N / 2 - v.y / R * N / 2];
  const path = (grow, k = 1, hx = HILUM.x) => { g.beginPath(); for (let i = 0; i <= 200; i++) { const p = beanPt(i / 200 * Math.PI * 2, grow); const q = new THREE.Vector2(hx + (p.x - hx) * k, p.y * k); const [x, y] = P(q); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); };
  g.fillStyle = '#7a1c18'; path(BEVEL); g.fill();               // capsule
  g.fillStyle = '#c95a4c'; path(BEVEL - 0.025); g.fill();        // cortex
  const H = HILUM.clone().add(new THREE.Vector2(-0.07, 0));
  const lerp2 = (a, b, k) => new THREE.Vector2(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k);
  const pyrs = [];
  for (let i = 0; i < 7; i++) {
    const a = 0.95 + i * (Math.PI * 2 - 1.9) / 6;
    const b1 = lerp2(H, beanPt(a - 0.2, BEVEL), 0.8), b2 = lerp2(H, beanPt(a + 0.2, BEVEL), 0.8), ap = lerp2(H, beanPt(a, BEVEL), 0.4);
    pyrs.push({ b1, b2, ap, a });
    g.fillStyle = '#86262a'; g.beginPath(); g.moveTo(...P(b1)); g.quadraticCurveTo(...P(lerp2(H, beanPt(a, BEVEL), 0.86)), ...P(b2)); g.lineTo(...P(ap)); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(60,8,10,0.55)'; g.lineWidth = 3;
    for (let k = 1; k < 8; k++) { const q = lerp2(b1, b2, k / 8); g.beginPath(); g.moveTo(...P(q)); g.lineTo(...P(lerp2(q, ap, 0.85))); g.stroke(); }
  }
  // renal pelvis + calyces
  g.fillStyle = '#ecd9a4'; g.strokeStyle = '#b89a58'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(...P(new THREE.Vector2(HILUM.x + 0.12, 0.07))); g.lineTo(...P(new THREE.Vector2(HILUM.x + 0.12, -0.07)));
  g.lineTo(...P(lerp2(H, new THREE.Vector2(H.x, -0.2), 0.6))); g.lineTo(...P(lerp2(H, new THREE.Vector2(H.x - 0.12, 0), 0.5))); g.lineTo(...P(lerp2(H, new THREE.Vector2(H.x, 0.2), 0.6))); g.closePath(); g.fill(); g.stroke();
  for (const p of pyrs) { const cup = lerp2(H, p.ap, 1.0); const w = 0.035; g.lineWidth = 16; g.strokeStyle = '#ecd9a4'; g.beginPath(); g.moveTo(...P(H)); g.lineTo(...P(cup)); g.stroke(); g.beginPath(); g.arc(...P(cup), w / R * N / 2, 0, Math.PI * 2); g.fillStyle = '#ecd9a4'; g.fill(); }
  // arteries (red) and veins (blue) branching out to the cortex
  for (const [col, off] of [['#e0262a', 0.05], ['#3a63d6', -0.05]]) {
    g.strokeStyle = col; g.lineWidth = 7;
    for (const p of pyrs) {
      const s0 = new THREE.Vector2(HILUM.x + 0.1, off), m1 = lerp2(H, beanPt(p.a + 0.32 * Math.sign(off), BEVEL), 0.55), e1 = lerp2(H, beanPt(p.a + 0.34 * Math.sign(off), BEVEL), 0.82);
      g.beginPath(); g.moveTo(...P(s0)); g.quadraticCurveTo(...P(m1), ...P(e1)); g.stroke();
      g.lineWidth = 3; for (const d of [-0.12, 0.12]) { g.beginPath(); g.moveTo(...P(e1)); g.lineTo(...P(lerp2(H, beanPt(p.a + 0.34 * Math.sign(off) + d, BEVEL), 0.95))); g.stroke(); } g.lineWidth = 7;
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { tex: t, R };
}
export function kidneyCut() {
  const g = new THREE.Group();
  const s = 1 / (KH + 2 * BEVEL);
  const mat = kidneyMat(false); const plane = new THREE.Plane(); mat.clippingPlanes = [plane]; mat.side = THREE.DoubleSide;
  const back = new THREE.Mesh(kidneyGeo(), mat); back.scale.setScalar(s); g.add(back);
  const { tex, R } = sectionTexture();
  const cg = new THREE.ShapeGeometry(beanShape(BEVEL), 64);
  const uv = cg.attributes.uv, pos = cg.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / R / 2, 0.5 + pos.getY(i) / R / 2);
  const cap = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, bumpMap: noiseTex(), bumpScale: 0.25 }));
  cap.scale.setScalar(s); cap.position.z = 0.0005; g.add(cap);
  g.section = { s, beanPt, HILUM, BEVEL };
  g.updateClip = () => { g.updateMatrixWorld(true); const n = C(0, 0, -1).transformDirection(g.matrixWorld); plane.setFromNormalAndCoplanarPoint(n, C(0, 0, 0).applyMatrix4(g.matrixWorld)); };
  g.notch = C(HILUM.x * s, 0, 0);
  return shadow(g);
}

// ---------- vessels ----------
export function tube(points, r, color, { glow = 0, opacity = 1, seg = 80, radial = 14 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => Array.isArray(p) ? C(...p) : p));
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, radial, false), new THREE.MeshPhysicalMaterial({
    color, roughness: 0.32, clearcoat: 0.6, emissive: color, emissiveIntensity: glow * 0.35, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }));
  m.curve = curve; m.castShadow = opacity >= 1; m.receiveShadow = true;
  return m;
}
// glass sphere with a liquid that fills from the bottom (setLevel 0..1)
export function liquidBlob(R, color) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 20), new THREE.MeshPhysicalMaterial({ color: 0xffe8e0, roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.28, depthWrite: false }));
  const liq = new THREE.Mesh(new THREE.SphereGeometry(R * 0.93, 32, 20), new THREE.MeshPhysicalMaterial({ color, roughness: 0.15, clearcoat: 1, emissive: color, emissiveIntensity: 0.2 }));
  g.add(liq, glass);
  g.setLevel = k => { k = Math.max(0.02, Math.min(1, k)); liq.scale.set(1, k, 1); liq.position.y = -R * 0.93 * (1 - k); };
  g.setLevel(0.3);
  return g;
}

// ---------- particles ----------
export function rbcGeo() {
  const pts = [], n = 22;
  const half = r => Math.pow(Math.max(0, 1 - r * r), 0.5) * (0.12 + 0.3 * r * r);
  for (let i = 0; i <= n; i++) { const r = i / n; pts.push(new THREE.Vector2(r, half(r))); }
  for (let i = n; i >= 0; i--) { const r = i / n; pts.push(new THREE.Vector2(r, -half(r))); }
  const g = new THREE.LatheGeometry(pts, 32); g.computeVertexNormals(); return g;
}
export function dropGeo() {
  const pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30 * Math.PI; pts.push(new THREE.Vector2(Math.sin(t) * Math.sin(t / 2) * 0.75, Math.cos(t))); }
  return new THREE.LatheGeometry(pts, 24);
}
export const sugarGeo = () => new RoundedBoxGeometry(1, 1, 1, 3, 0.16);
export const saltGeo = () => new THREE.BoxGeometry(1, 1, 1);
export const ureaGeo = () => new THREE.IcosahedronGeometry(0.6, 1);
export const toxinGeo = () => new THREE.OctahedronGeometry(0.6, 0);
export const PM = {
  rbc: () => new THREE.MeshPhysicalMaterial({ color: 0xd31d25, roughness: 0.33, clearcoat: 0.7, sheen: 0.6, sheenColor: new THREE.Color(0xff8080), emissive: 0x400404, emissiveIntensity: 0.4 }),
  water: () => new THREE.MeshPhysicalMaterial({ color: 0x4fb0ff, roughness: 0.04, clearcoat: 1, emissive: 0x0a3a80, emissiveIntensity: 0.5, transparent: true, opacity: 0.9 }),
  sugar: () => new THREE.MeshStandardMaterial({ color: 0xfbf8f0, roughness: 0.85, bumpMap: noiseTex(), bumpScale: 2 }),
  salt: () => new THREE.MeshPhysicalMaterial({ color: 0xe8f4ff, roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.8, emissive: 0x334455, emissiveIntensity: 0.4 }),
  urea: () => new THREE.MeshStandardMaterial({ color: 0xd8c628, roughness: 0.55, emissive: 0x4a4000, emissiveIntensity: 0.5 }),
  toxin: () => new THREE.MeshStandardMaterial({ color: 0x5fd23a, roughness: 0.45, emissive: 0x1a6a08, emissiveIntensity: 0.9 }),
};
// instanced particles riding a curve; update(t, vis?) where vis(i, u) scales each one (0 hides it)
export function flow(curve, { count = 30, geo, mat, speed = 0.2, scale = 0.02, jitter = 0, seed = 1, spin = 1, flat = false } = {}) {
  const im = new THREE.InstancedMesh(geo, mat, count); im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true;
  const r = rng(seed), P = [];
  for (let i = 0; i < count; i++) P.push({ off: (i + r() * 0.6) / count, j: [r() - 0.5, r() - 0.5, r() - 0.5], rot: [r() * 6.3, r() * 6.3, r() * 6.3], s: 0.8 + r() * 0.4, sp: 0.85 + r() * 0.3 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  im.P = P;
  im.update = (t, vis) => {
    for (let i = 0; i < count; i++) {
      const o = P[i]; const u = (((o.off + t * speed * o.sp) % 1) + 1) % 1;
      curve.getPointAt(u, p); p.x += o.j[0] * jitter; p.y += o.j[1] * jitter; p.z += o.j[2] * jitter;
      e.set(o.rot[0] + t * spin * (flat ? 0.3 : 1), o.rot[1] + t * spin, o.rot[2]); q.setFromEuler(e);
      const v = vis ? vis(i, u) : 1; sc.setScalar(Math.max(1e-4, scale * o.s * v));
      m4.compose(p, q, sc); im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  im.update(0);
  return im;
}

// ---------- nephron: glomerulus (a ball of capillary) inside Bowman's capsule, tubule leaving it ----------
export function glomerulus() {
  const g = new THREE.Group();
  const pts = []; for (let i = 0; i <= 260; i++) { const u = i / 260 * Math.PI * 2; pts.push(C(0.2 * (Math.sin(2 * u) + 0.45 * Math.sin(7 * u)), 0.2 * (Math.cos(3 * u) * 0.8 + 0.35 * Math.sin(5 * u)), 0.17 * Math.sin(5 * u + 1) + 0.06 * Math.cos(9 * u))); }
  const knot = tube(pts, 0.032, 0xd42a2e, { glow: 0.3, seg: 600, radial: 12 }); g.add(knot);
  const aff = tube([C(-0.75, 0.75, 0), C(-0.35, 0.45, 0), pts[0]], 0.05, 0xd42a2e, { glow: 0.3 }); g.add(aff);
  const eff = tube([pts[pts.length - 1], C(0.3, 0.5, 0.05), C(0.75, 0.8, 0)], 0.042, 0xb8202a, { glow: 0.3 }); g.add(eff);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.4, 48, 32, 0, Math.PI * 2, 0.62, Math.PI - 0.62), new THREE.MeshPhysicalMaterial({
    color: 0xf3c9b8, roughness: 0.3, clearcoat: 1, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  g.add(cap);
  const tub = tube([C(0, -0.38, 0), C(0.1, -0.7, 0.1), C(0.5, -0.9, 0), C(0.9, -0.7, -0.1), C(1.3, -0.95, 0)], 0.07, 0xf0d070, { opacity: 0.55, glow: 0.4 });
  g.add(tub);
  Object.assign(g, { knot, aff, eff, cap, tub, knotCurve: knot.curve });
  return g;
}

// ---------- filter membrane with holes (alpha-tested), hole centres in .holes (local y,z on the x=0 plane) ----------
export function sieve(size = 2, n = 13, holeR = 0.32) {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); g.fillStyle = '#000';
  const holes = []; const step = size / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n + 1; j++) {
    const y = -size / 2 + (i + 0.5) * step, z = -size / 2 + (j + (i % 2 ? 0.5 : 0)) * step;
    if (Math.abs(z) > size / 2 - step * 0.4) continue;
    holes.push([y, z]);
    g.beginPath(); g.arc((0.5 - z / size) * N, (0.5 - y / size) * N, holeR * step / size * N, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshPhysicalMaterial({ color: 0xe48a92, roughness: 0.45, clearcoat: 0.5, alphaMap: t, alphaTest: 0.5, side: THREE.DoubleSide, sheen: 0.5, sheenColor: new THREE.Color(0xffc0c0) }));
  m.rotation.y = Math.PI / 2; m.castShadow = true; m.receiveShadow = true;
  m.holes = holes; m.holeR = holeR * step;
  return m;
}

// ---------- bathtub (open top, inner size 1.5 x 0.62 x 0.52) with water that fills ----------
function rrect(w, h, r) { const s = new THREE.Shape(); const x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
export function bathtub() {
  const g = new THREE.Group();
  const por = new THREE.MeshPhysicalMaterial({ color: 0xf7f7f4, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1 });
  const ring = rrect(1.7, 0.8, 0.2); ring.holes.push(rrect(1.54, 0.64, 0.14));
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.56, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 3 }), por);
  wall.rotation.x = -Math.PI / 2; wall.position.y = 0.06; g.add(wall);
  const base = new THREE.Mesh(new THREE.ExtrudeGeometry(rrect(1.62, 0.72, 0.18), { depth: 0.06, bevelEnabled: false }), por); base.rotation.x = -Math.PI / 2; base.position.y = 0.04; g.add(base);
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9b35a, metalness: 1, roughness: 0.25 });
  for (const [x, z] of [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]]) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), gold); f.position.set(x, 0.04, z); f.scale.y = 1.4; g.add(f); }
  const wat = new THREE.Mesh(new THREE.ExtrudeGeometry(rrect(1.53, 0.63, 0.135), { depth: 1, bevelEnabled: false }), new THREE.MeshPhysicalMaterial({ color: 0x55b4ff, roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.78, emissive: 0x0b3a7a, emissiveIntensity: 0.35 }));
  wat.rotation.x = -Math.PI / 2; wat.position.y = 0.1; g.add(wat);
  g.setLevel = k => { k = Math.max(0.001, Math.min(1, k)); wat.scale.z = 0.5 * k; wat.visible = k > 0.003; };
  g.waterTop = k => 0.1 + 0.5 * k;
  g.setLevel(0);
  shadow(g); wat.castShadow = false;
  return g;
}
// measuring jug / beaker with a liquid level (setLevel 0..1), height ~0.22
export function jug(color = 0xf2d24a, handle = true) {
  const g = new THREE.Group();
  const outer = []; for (let i = 0; i <= 12; i++) { const y = i / 12 * 0.22; outer.push(new THREE.Vector2(0.07 + 0.008 * (y / 0.22), y)); }
  const glass = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), ...outer], 40), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.066, 1, 40), new THREE.MeshPhysicalMaterial({ color, roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.9, emissive: color, emissiveIntensity: 0.15 }));
  g.add(liq, glass);
  if (handle) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 10, 24, Math.PI), glass.material); h.rotation.z = -Math.PI / 2; h.position.set(0.078, 0.12, 0); g.add(h); }
  const tickM = new THREE.MeshBasicMaterial({ color: 0x3a4a6a });
  for (let i = 1; i < 5; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.003, 0.002), tickM); t.position.set(0, i * 0.044, 0.075); g.add(t); }
  g.setLevel = k => { k = Math.max(0.001, Math.min(1, k)); liq.scale.y = 0.2 * k; liq.position.y = 0.004 + 0.1 * k; };
  g.setLevel(0.7);
  return g;
}
export function faucet() {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9a84a, metalness: 1, roughness: 0.28 });
  const p = tube([C(0, 0, 0), C(0.05, 0, 0), C(0.09, -0.02, 0), C(0.1, -0.06, 0)], 0.016, 0xd9a84a); p.material = brass; g.add(p);
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 10), brass); k.position.set(0.05, 0.03, 0); g.add(k);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 20), brass); hd.rotation.x = Math.PI / 2; hd.position.set(0.05, 0.055, 0); g.add(hd);
  g.spout = C(0.1, -0.075, 0);
  return shadow(g);
}

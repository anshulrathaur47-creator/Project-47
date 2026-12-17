// A casual cartoon person (t-shirt, jeans, shoes) built on makeHuman, with an x-ray mode that shows the organs inside.
import * as THREE from 'three';
import { makeHuman } from './human.js';
import { materials } from './materials.js';
import { kidney, tube, liquidBlob } from './bio.js';

const under = (o, anc) => { for (let p = o; p; p = p.parent) if (p === anc) return true; return false; };

export function makePerson({ shirt = 0x2f8f6f, pants = 0x2b3a5a, shoes = 0x1f1f22, hair = 0x241a14 } = {}) {
  const h = makeHuman('casual');
  const M = materials();
  const own = new Map();
  const clone = m => { if (!own.has(m)) own.set(m, m.clone()); return own.get(m); };
  const tee = M.cloth.clone(); tee.color.set(shirt);
  const jeans = M.cloth.clone(); jeans.color.set(pants); jeans.roughness = 0.8;
  const shoe = new THREE.MeshStandardMaterial({ color: shoes, roughness: 0.55 });
  const sole = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.6 });
  const skin = M.skin.clone();
  const hairM = M.hair.clone(); hairM.color.set(hair);
  const feet = [h.j.lAn, h.j.rAn];
  h.root.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m === M.cloth) {
      if (under(o, h.j.lHip) || under(o, h.j.rHip)) o.material = jeans;
      else if (under(o, h.j.lEl) || under(o, h.j.rEl)) o.material = skin;   // short sleeves: bare forearms
      else o.material = tee;
    } else if (m === M.skin) o.material = feet.some(f => under(o, f)) ? shoe : skin;
    else if (m === M.hair) o.material = hairM;
    else o.material = clone(m);
  });
  for (const f of feet) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.24), sole); s.position.set(0, -0.062, 0.06); f.add(s); }
  // sleeve hems
  for (const k of ['l', 'r']) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 20), tee); c.position.y = -0.27; h.j[k + 'Sh'].add(c); }

  // ---------- organs (spine space: pelvis origin, +y up, +z front, +x = the person's left) ----------
  const organs = new THREE.Group(); organs.visible = false; h.j.spine.add(organs);
  const kid = [];
  for (const s of [1, -1]) {
    const k = kidney({ glow: true }); k.scale.setScalar(0.125); k.position.set(s * 0.078, 0.175, -0.035);
    k.rotation.set(0, s < 0 ? Math.PI : 0, -s * 0.18); // hilum (the notch) faces the spine
    organs.add(k); kid.push(k);
  }
  const red = 0xd8282a, blue = 0x3060e0, yel = 0xf2c838;
  const aortaPts = [[0.03, 0.4, 0.02], [0.02, 0.5, 0.0], [0.0, 0.47, -0.05], [0.0, 0.3, -0.065], [0.0, 0.1, -0.065], [0.0, -0.06, -0.05], [0.06, -0.16, -0.02]];
  const venaPts = [[-0.03, 0.38, 0.0], [-0.032, 0.3, -0.05], [-0.03, 0.1, -0.055], [-0.03, -0.06, -0.04], [-0.07, -0.16, -0.02]];
  const vessels = {
    aorta: tube(aortaPts, 0.012, red, { glow: 0.5 }), vena: tube(venaPts, 0.012, blue, { glow: 0.5 }),
    aorta2: tube([[0.0, -0.06, -0.05], [-0.06, -0.16, -0.02]], 0.01, red, { glow: 0.5 }),
  };
  const ren = [];
  for (const s of [1, -1]) {
    ren.push(tube([[0.0, 0.19, -0.064], [s * 0.03, 0.19, -0.055], [s * 0.052, 0.182, -0.04]], 0.006, red, { glow: 0.5 }));
    ren.push(tube([[-0.03, 0.17, -0.055], [s * 0.02 - 0.01, 0.168, -0.05], [s * 0.052, 0.168, -0.038]], 0.006, blue, { glow: 0.5 }));
  }
  const ureterPts = s => [[s * 0.054, 0.158, -0.035], [s * 0.05, 0.08, -0.04], [s * 0.042, -0.02, -0.02], [s * 0.025, -0.1, 0.03]];
  const ureters = [1, -1].map(s => tube(ureterPts(s), 0.005, yel, { glow: 0.6 }));
  const bladder = liquidBlob(0.05, yel); bladder.position.set(0, -0.125, 0.045); organs.add(bladder);
  // heart (simple glossy shape, pulses)
  const heart = new THREE.Group(); heart.position.set(0.035, 0.4, 0.035);
  const hm = new THREE.MeshPhysicalMaterial({ color: 0xc0252b, roughness: 0.35, clearcoat: 0.7, emissive: 0x5a0808, emissiveIntensity: 0.5 });
  const hb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 32, 20), hm); hb.scale.set(1, 1.15, 0.9); hb.rotation.z = 0.5; heart.add(hb);
  const ha = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.06, 24), hm); ha.position.set(0.018, -0.045, 0); ha.rotation.z = 2.6; heart.add(ha);
  organs.add(heart);
  for (const v of [...Object.values(vessels), ...ren, ...ureters]) organs.add(v);
  Object.assign(h, { organs, kidneys: kid, heart, bladder, vessels, ureterPts, aortaPts, venaPts, red, blue, yel, tee, skin });

  // ---------- x-ray: every body material fades to a see-through blue glass ----------
  const mats = new Set();
  h.root.traverse(o => { if (o.isMesh && !under(o, organs)) mats.add(o.material); });
  const base = new Map([...mats].map(m => [m, { e: m.emissive ? m.emissive.clone() : null, c: m.color ? m.color.clone() : null }]));
  const tint = new THREE.Color(0x7fb8ff);
  h.setXray = (k) => {
    organs.visible = k > 0.02;
    for (const m of mats) {
      const b = base.get(m);
      const tr = k > 0.001; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
      m.opacity = 1 - 0.68 * k; m.depthWrite = k < 0.35;
      if (b.c) m.color.copy(b.c).lerp(tint, 0.65 * k);
      if (b.e) m.emissive.copy(b.e).lerp(new THREE.Color(0x184a8a), 0.6 * k);
    }
  };
  h.setXray(0);
  return h;
}

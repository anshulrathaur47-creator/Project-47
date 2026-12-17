// People for the winter scenes. Ported from the user's story3d kit (tools/story3d/lib/Real.tsx, Human):
// the same proportions (about 1.75 m, origin at the feet, facing +z), joints and face, as plain three.js,
// plus winter wear: a shawl over the shoulders and arms, a monkey cap, a muffler.
import { THREE, lerp, clamp, rng } from './kit.js';
const PI = Math.PI, TAU = PI * 2;

const G = {
  sphere: new THREE.SphereGeometry(1, 24, 18),
  sphereLo: new THREE.SphereGeometry(1, 12, 9),
  capsule: new THREE.CapsuleGeometry(1, 1, 6, 14),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  lidTop: new THREE.SphereGeometry(1, 14, 7, 0, TAU, 0, PI / 2),
  hairCap: new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, PI * 0.55),
  arc: new THREE.TorusGeometry(1, 0.2, 6, 16, PI),
  hood: new THREE.SphereGeometry(1, 28, 18, PI / 2 + 0.95, TAU - 1.9, 0, PI * 0.74),
  cape: new THREE.CylinderGeometry(1, 1, 1, 22, 1, true),
  ring: new THREE.TorusGeometry(1, 0.42, 10, 24),
};

// ------------------------------------------------------------- textures and materials (seeded, cached)
const texCache = new Map(), matCache = new Map();
function canvasTex(key, size, draw, rep = 2) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  let h = 7; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % 2147483647;
  draw(x, size, rng(h));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache.set(key, t); return t;
}
const speck = (x, n, r, count, dark, light, a0, a1, s0, s1) => {
  for (let i = 0; i < count; i++) { x.globalAlpha = lerp(a0, a1, r()); x.fillStyle = r() < 0.5 ? dark : light; const s = lerp(s0, s1, r()); x.fillRect(r() * n, r() * n, s, s); }
  x.globalAlpha = 1;
};
const clothTex = base => canvasTex('cloth' + base, 256, (x, n, r) => {
  x.fillStyle = base; x.fillRect(0, 0, n, n);
  x.globalAlpha = 0.08; x.fillStyle = '#000'; for (let i = 0; i < n; i += 2) { x.fillRect(i, 0, 1, n); x.fillRect(0, i + 1, n, 1); }
  x.globalAlpha = 1; speck(x, n, r, 2500, '#000000', '#ffffff', 0.02, 0.06, 1, 2);
});
const woolTex = base => canvasTex('wool' + base, 256, (x, n, r) => { // knitted ribs for caps, shawls, mufflers
  x.fillStyle = base; x.fillRect(0, 0, n, n);
  for (let i = 0; i < n; i += 8) { x.fillStyle = 'rgba(0,0,0,0.13)'; x.fillRect(i, 0, 2, n); x.fillStyle = 'rgba(255,255,255,0.06)'; x.fillRect(i + 4, 0, 2, n); }
  speck(x, n, r, 3500, '#000000', '#ffffff', 0.03, 0.09, 1, 2.5);
}, 3);
const shawlTex = (base, border) => canvasTex('shawl' + base + border, 256, (x, n, r) => { // shawl with a woven border and stripes
  x.fillStyle = base; x.fillRect(0, 0, n, n);
  x.globalAlpha = 0.1; x.fillStyle = '#000'; for (let i = 0; i < n; i += 3) x.fillRect(0, i, n, 1);
  x.globalAlpha = 1; x.fillStyle = border; x.fillRect(0, n * 0.82, n, n * 0.1); x.fillRect(0, n * 0.12, n, n * 0.03);
  x.globalAlpha = 0.5; x.fillRect(0, n * 0.95, n, n * 0.02); x.globalAlpha = 1;
  speck(x, n, r, 3000, '#000000', '#ffffff', 0.02, 0.07, 1, 2);
}, 1);
const furTex = base => canvasTex('fur' + base, 256, (x, n, r) => {
  x.fillStyle = base; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 2600; i++) { const px = r() * n, py = r() * n, a = PI / 2 + (r() - 0.5) * 0.7, l = 3 + r() * 7; x.strokeStyle = r() < 0.5 ? `rgba(0,0,0,${0.08 + r() * 0.16})` : `rgba(255,240,220,${0.06 + r() * 0.14})`; x.lineWidth = 0.8; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
});
const mat = (key, make) => { if (!matCache.has(key)) matCache.set(key, make()); return matCache.get(key); };
const std = o => new THREE.MeshStandardMaterial(o);
const skinMat = c => mat('skin' + c, () => std({ color: c, roughness: 0.62 }));
const clothMat = c => mat('cl' + c, () => std({ color: '#ffffff', map: clothTex(c), roughness: 0.95 }));
const woolMat = c => mat('wo' + c, () => { const t = woolTex(c); return std({ color: '#ffffff', map: t, bumpMap: t, bumpScale: 0.5, roughness: 1 }); });
const shawlMat = (c, b) => mat('sh' + c + b, () => std({ color: '#ffffff', map: shawlTex(c, b), roughness: 0.97, side: THREE.DoubleSide }));
const furMat = c => mat('fur' + c, () => { const t = furTex(c); return std({ color: '#ffffff', map: t, bumpMap: t, bumpScale: 0.6, roughness: 1 }); });
const plainMat = (c, rough = 0.8, metal = 0) => mat(`p${c}${rough}${metal}`, () => std({ color: c, roughness: rough, metalness: metal }));
const basicMat = c => mat('b' + c, () => new THREE.MeshBasicMaterial({ color: c }));

function M(parent, g, m, p, r, s, shadow = true) {
  const o = new THREE.Mesh(g, m);
  if (p) o.position.set(p[0], p[1], p[2]);
  if (r) o.rotation.set(r[0], r[1], r[2]);
  if (s !== undefined) typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(s[0], s[1], s[2]);
  o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o;
}
const grp = (parent, p, r) => { const g = new THREE.Group(); if (p) g.position.set(...p); if (r) g.rotation.set(...r); parent.add(g); return g; };
// a limb segment hanging down from its joint (local -y)
const Seg = (parent, len, r0, r1, m) => M(parent, G.capsule, m, [0, -len / 2, 0], null, [(r0 + r1) / 2, Math.max(0.001, len / 2 - r0 * 0.3), (r0 + r1) / 2]);

export const hRest = () => ({ walk: 0, phase: 0, armL: [0, 0.1], armR: [0, -0.1], elbowL: -0.15, elbowR: -0.15, headYaw: 0, headPitch: 0, headRoll: 0,
  spine: 0, sit: 0, eyes: 1, brow: 0, smile: 0.1, lookX: 0, lookY: 0 });

// look: { skin, hair, hairStyle: short|bun|kid|bald|bob, top, topStyle: kurta|shirt|frock, bottom, bottomStyle: dhoti|pants|saree|shorts,
//         moustache?, beard?, turban?, bindi?, shawl?: [color, border], mcap?: color, muffler?: color, sweater?: color, pompom?: color }
export function human(look) {
  const root = new THREE.Group(), body = grp(root);
  const top = look.sweater ? woolMat(look.sweater) : clothMat(look.top), bot = clothMat(look.bottom), sk = skinMat(look.skin);
  const sh = look.shawl ? shawlMat(look.shawl[0], look.shawl[1]) : null;
  const legCloth = ['dhoti', 'pants', 'saree'].includes(look.bottomStyle);
  const skirt = look.bottomStyle === 'saree' || look.topStyle === 'frock' || look.topStyle === 'kurta';
  const skirtMat = look.bottomStyle === 'saree' ? bot : top;
  const J = { legs: [], arms: [] };
  // legs
  for (const s of [-1, 1]) {
    const hip = grp(body, [s * 0.09, 0.88, 0], [0, 0, s * 0.03]);
    Seg(hip, 0.42, legCloth ? 0.078 : 0.068, legCloth ? 0.07 : 0.06, legCloth || look.bottomStyle === 'shorts' ? bot : sk);
    const knee = grp(hip, [0, -0.42, 0]);
    Seg(knee, 0.4, 0.052, 0.042, legCloth && look.bottomStyle !== 'dhoti' ? bot : sk);
    if (look.bottomStyle === 'dhoti') M(knee, new THREE.CylinderGeometry(0.072, 0.082, 0.22, 14, 1, true), bot, [0, -0.1, 0]);
    const ankle = grp(knee, [0, -0.4, 0]);
    const foot = grp(ankle, [0, -0.02, 0.035]);
    M(foot, G.sphere, skinMat(look.skin), [0, -0.01, 0.02], null, [0.042, 0.03, 0.105]);
    M(foot, G.box, plainMat('#3a2a20', 0.9), [0, -0.04, 0.02], null, [0.1, 0.014, 0.25]); // chappal
    J.legs.push({ s, hip, knee, ankle });
  }
  // pelvis + upper body
  const pelvis = grp(body, [0, 0.88, 0]);
  M(pelvis, G.sphere, ['shorts', 'dhoti', 'pants'].includes(look.bottomStyle) ? bot : skirtMat, [0, -0.03, 0], null, [0.16, 0.12, 0.11]);
  const skirtMesh = skirt ? M(pelvis, new THREE.CylinderGeometry(0.165, look.bottomStyle === 'saree' ? 0.23 : 0.24, 1, 22, 1, true), skirtMat) : null;
  const spine = grp(pelvis);
  M(spine, G.capsule, top, [0, 0.17, 0], null, [0.135, 0.09, 0.095]);
  M(spine, G.sphere, top, [0, 0.36, 0], null, [0.172, 0.2, 0.108]);
  M(spine, G.capsule, top, [0, 0.47, -0.005], [0, 0, PI / 2], [0.06, 0.1, 0.07]);
  if (sh) { // shawl: round over the shoulders, then hanging as a loose cape
    M(spine, G.sphere, sh, [0, 0.4, -0.004], null, [0.215, 0.17, 0.135]);
    M(spine, G.cape, sh, [0, 0.2, -0.004], null, [0.205, 0.42, 0.14]);
    M(spine, G.box, sh, [0.07, 0.3, 0.12], [0.08, 0, 0.5], [0.13, 0.42, 0.02]); // end thrown across the chest
  }
  for (const s of [-1, 1]) {
    const sho = grp(spine, [s * 0.18, 0.49, 0]);
    const am = sh || top;
    M(sho, G.sphere, am, null, null, sh ? [0.07, 0.07, 0.07] : [0.048, 0.05, 0.048]);
    Seg(sho, 0.29, sh ? 0.062 : 0.044, sh ? 0.055 : 0.039, am);
    const elb = grp(sho, [0, -0.29, 0]);
    Seg(elb, 0.26, sh ? 0.05 : 0.037, sh ? 0.044 : 0.032, sh || top);
    const hand = grp(elb, [0, -0.27, 0]);
    M(hand, G.sphere, sk, [0, -0.03, 0.005], null, [0.032, 0.045, 0.018]);
    M(hand, G.capsule, sk, [s * 0.022, -0.02, 0.016], [0.5, 0, -s * 0.5], [0.009, 0.02, 0.009]);
    J.arms.push({ s, sho, elb });
  }
  M(spine, G.cyl, sk, [0, 0.58, 0], null, [0.045, 0.1, 0.045]);
  if (look.muffler) {
    const mu = woolMat(look.muffler);
    M(spine, G.ring, mu, [0, 0.585, 0.004], [PI / 2, 0, 0], [0.062, 0.066, 0.05]);
    M(spine, G.box, mu, [0.045, 0.45, 0.115], [0.12, 0, 0.12], [0.05, 0.22, 0.02]);
  }
  // head
  const head = grp(spine, [0, 0.72, 0.01]);
  M(head, G.sphere, sk, null, null, [0.104, 0.124, 0.114]);
  M(head, G.sphere, sk, [0, -0.056, 0.028], null, [0.086, 0.074, 0.088]);
  M(head, G.sphere, sk, [0, -0.006, 0.108], [0.25, 0, 0], [0.015, 0.03, 0.018]);
  M(head, G.sphere, sk, [0, -0.028, 0.114], null, [0.019, 0.013, 0.015]);
  for (const s of [-1, 1]) M(head, G.sphere, sk, [s * 0.103, -0.005, -0.006], null, [0.016, 0.03, 0.021]);
  const lids = [], irises = [];
  for (const s of [-1, 1]) {
    const e = grp(head, [s * 0.037, 0.016, 0.09]);
    M(e, G.sphereLo, plainMat('#ece4da', 0.3), null, null, 0.0165, false);
    const iris = grp(e);
    M(iris, G.sphereLo, plainMat('#2c170a', 0.2), [0, 0, 0.0128], null, [0.0088, 0.0088, 0.0045], false);
    M(iris, G.sphereLo, basicMat('#050302'), [0, 0, 0.0158], null, [0.0042, 0.0042, 0.002], false);
    M(iris, G.sphereLo, basicMat('#ffffff'), [-0.003, 0.003, 0.0168], null, 0.0013, false);
    lids.push(M(e, G.lidTop, sk, null, null, 0.0178, false)); irises.push(iris);
    M(e, G.box, plainMat(look.beard === '#d8d4cc' ? '#8a8278' : '#1a120c', 0.9), [0, 0.034, 0.012], [0, 0, -s * 0.12], [0.03, 0.0055, 0.008], false);
  }
  const lip = plainMat('#6e3a32', 0.5);
  const mouth = M(head, G.arc, lip, [0, -0.07, 0.116], [0, 0, PI], [0.024, 0.008, 0.01], false);
  if (look.moustache) M(head, G.capsule, plainMat(look.moustache, 1), [0, -0.049, 0.117], [0, 0, PI / 2], [0.007, 0.02, 0.008], false);
  if (look.bindi) M(head, G.sphereLo, basicMat('#b0101a'), [0, 0.05, 0.107], null, [0.005, 0.005, 0.002], false);
  if (look.beard) {
    M(head, G.sphere, furMat(look.beard), [0, -0.088, 0.035], null, [0.092, 0.062, 0.082]);
    M(head, G.sphere, furMat(look.beard), [0, -0.118, 0.06], null, [0.055, 0.04, 0.045]);
  }
  if (look.mcap) { // monkey cap: knitted hood around the face, a rolled brim, maybe a pompom
    const wm = woolMat(look.mcap);
    M(head, G.hood, wm, [0, 0.005, -0.004], null, [0.124, 0.142, 0.134]);
    if (look.pompom) M(head, G.sphere, woolMat(look.pompom), [0, 0.15, -0.01], null, 0.04);
  } else if (look.turban) {
    const tg = grp(head, [0, 0.085, -0.012], [-0.16, 0, 0]), tm = clothMat(look.turban);
    M(tg, G.sphere, tm, [0, 0.035, 0], null, [0.108, 0.07, 0.118]);
    for (let k = 0; k < 3; k++) M(tg, new THREE.TorusGeometry(0.1 - k * 0.011, 0.022, 8, 26), tm, [0, k * 0.028, 0], [PI / 2, 0, k * 0.4], [1, 1.08, 1]);
  } else if (look.hairStyle !== 'bald') {
    M(head, G.hairCap, furMat(look.hair), [0, 0.02, -0.012], [-0.5, 0, 0], [0.112, 0.118, 0.124]);
    if (look.hairStyle === 'bun') M(head, G.sphere, furMat(look.hair), [0, 0.0, -0.13], null, [0.05, 0.045, 0.045]);
    if (look.hairStyle === 'bob') M(head, G.sphere, furMat(look.hair), [0, -0.03, -0.045], null, [0.122, 0.13, 0.105]);
  }
  if (look.pallu && !look.mcap) M(head, G.hood, shawlMat(look.pallu[0], look.pallu[1]), [0, 0.0, -0.01], null, [0.13, 0.15, 0.14]); // head covered with the shawl

  function pose(p) {
    const swing = Math.sin(p.phase) * 0.45 * p.walk, hipY = lerp(0.88, 0.2, p.sit);
    body.position.y = Math.abs(Math.cos(p.phase)) * 0.025 * p.walk;
    for (const L of J.legs) {
      const th = -2.2 * p.sit + (L.s < 0 ? swing : -swing), kn = 2.1 * p.sit + p.walk * 0.55 * Math.max(0, Math.sin(p.phase + (L.s < 0 ? 0 : PI)));
      L.hip.position.y = hipY; L.hip.rotation.x = th; L.knee.rotation.x = kn; L.ankle.rotation.x = -(th + kn) * 0.6;
    }
    pelvis.position.y = hipY;
    if (skirtMesh) {
      const len = look.bottomStyle === 'saree' ? lerp(0.86, 0.22, p.sit) : look.topStyle === 'frock' ? lerp(0.42, 0.18, p.sit) : lerp(0.5, 0.16, p.sit);
      skirtMesh.position.set(0, 0.08 - len / 2, 0.01); skirtMesh.scale.set(1, len, 1); skirtMesh.rotation.x = swing * 0.08 - p.sit * 0.35;
    }
    spine.rotation.x = p.spine;
    for (const A of J.arms) {
      const arm = A.s < 0 ? p.armL : p.armR; A.sho.rotation.set(arm[0] + (A.s < 0 ? -swing : swing) * 0.7, 0, arm[1]);
      A.elb.rotation.x = A.s < 0 ? p.elbowL : p.elbowR;
    }
    head.rotation.set(p.headPitch, p.headYaw, p.headRoll);
    const lid = lerp(1.62, -0.38, clamp(p.eyes));
    lids.forEach(l => (l.rotation.x = lid));
    irises.forEach(i => i.position.set(p.lookX * 0.005, p.lookY * 0.004, 0));
    mouth.scale.set(0.024, 0.006 + 0.01 * Math.abs(p.smile), 0.01); mouth.rotation.z = p.smile >= 0 ? PI : 0;
  }
  pose(hRest());
  root.pose = pose; return root;
}

// a blink that lasts ~0.15 s every few seconds, different per person
export const blink = (t, seed) => { const per = 3.2 + (seed % 5) * 0.7, ph = (t + seed * 1.37) % per; return ph < 0.15 ? Math.abs(ph / 0.075 - 1) : 1; };

// people warming their hands at the fire (used in the dawn lane, memory and outro)
export const FIRE_CAST = [
  { look: { skin: '#9a6a4a', hair: '#1a1410', hairStyle: 'short', top: '#d8d0bc', topStyle: 'kurta', bottom: '#e4ddcc', bottomStyle: 'dhoti', turban: '#c8762a', moustache: '#e8e4dc', beard: '#d8d4cc', shawl: ['#6d2f2a', '#c9a24a'] }, sit: 1 },   // grandfather
  { look: { skin: '#b07a54', hair: '#120c08', hairStyle: 'kid', top: '#3a5a8a', topStyle: 'shirt', bottom: '#2a2a34', bottomStyle: 'pants', sweater: '#b8342a', mcap: '#2e4f7a', pompom: '#e8d24a' }, sit: 1, scale: 0.72 }, // kid in a monkey cap
  { look: { skin: '#a87452', hair: '#16100c', hairStyle: 'short', top: '#7a7466', topStyle: 'shirt', bottom: '#3a3a40', bottomStyle: 'pants', mcap: '#3a3a3e', muffler: '#8a2a2a', shawl: ['#4a5a3c', '#c8b070'] }, sit: 0 }, // man in a monkey cap
  { look: { skin: '#b88462', hair: '#140e0a', hairStyle: 'bun', top: '#7a2a4a', topStyle: 'kurta', bottom: '#5a2a3a', bottomStyle: 'saree', bindi: true, pallu: ['#8a6a3a', '#c8342a'], shawl: ['#8a6a3a', '#c8342a'] }, sit: 1 }, // woman, shawl over her head
  { look: { skin: '#a06e4c', hair: '#1a120c', hairStyle: 'short', top: '#5a4a3a', topStyle: 'shirt', bottom: '#2c3a4a', bottomStyle: 'pants', sweater: '#4a5a6a', muffler: '#d8c8a0', moustache: '#1a120c' }, sit: 0 }, // young man in a sweater
];

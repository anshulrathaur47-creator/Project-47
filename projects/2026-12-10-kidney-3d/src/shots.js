// "Kidney kaise kaam karti hai" — Zack-style 3D explainer, Hindi VO. One shot per narration line (src/timing.js).
import * as THREE from 'three';
import { glowSprite, sparks } from './props.js';
import { makePerson } from './person.js';
import { kidney, kidneyCut, tube, flow, rbcGeo, dropGeo, sugarGeo, saltGeo, ureaGeo, toxinGeo, PM, glomerulus, sieve, bathtub, jug, faucet, beanPt } from './bio.js';
import { rng } from './textures.js';
import { kf, lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake } from './anim.js';
import { CAPTIONS as CAPS, DURATION as DUR } from './timing.js';

export const DURATION = DUR;
export const CAPTIONS = CAPS;
export const FADES = [[11.28, 11.42, 11.5, 11.66], [63.05, 63.6, 63.69, 63.7]];

const idle = (t, k = 1) => Math.sin(t * 1.6) * 0.012 * k;
const STAND = { lSh: [0.05, 0, 0.16], rSh: [0.05, 0, -0.16], lEl: [-0.25, 0, 0], rEl: [-0.25, 0, 0], lHip: [0, 0, 0.07], rHip: [0, 0, -0.07], lAn: [0, 0, -0.07], rAn: [0, 0, 0.07] };
function pose(h, t, extra = {}) {
  const p = { ...STAND, ...extra };
  p.chest = [idle(t) + (extra.chest?.[0] || 0), extra.chest?.[1] || 0, extra.chest?.[2] || 0];
  h.setPose(p);
}
const beat = t => Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * 1.2)), 4);
// blood + urine flowing inside the person's vessels (organ space)
function bodyFlows(h, { urine = true } = {}) {
  const geo = rbcGeo();
  const venM = PM.rbc(); venM.color.set(0x7a1424);
  const f = [
    flow(h.vessels.aorta.curve, { count: 26, geo, mat: PM.rbc(), speed: 0.5, scale: 0.0085, jitter: 0.008, seed: 2 }),
    flow(h.vessels.vena.curve, { count: 22, geo, mat: venM, speed: -0.45, scale: 0.0085, jitter: 0.008, seed: 3 }),
  ];
  if (urine) for (const [i, s] of [1, -1].entries()) f.push(flow(new THREE.CatmullRomCurve3(h.ureterPts(s).map(p => V(...p))), { count: 7, geo: ureaGeo(), mat: PM.urea(), speed: 0.4, scale: 0.0075, jitter: 0.003, seed: 7 + i }));
  for (const x of f) h.organs.add(x);
  return f;
}
const kidGlow = (h, t, on = 1) => { for (const k of h.kidneys) { const m = k.body.material; m.emissiveIntensity = (0.35 + 0.45 * beat(t)) * on; } };

// ============ 1. x-ray reveal: both kidneys inside him, then they switch off ============
function shot1({ makeStage }) {
  const scene = makeStage({ shadowSize: 2 });
  const man = makePerson({ shirt: 0x2e8b6e }); scene.add(man.root);
  const fl = bodyFlows(man);
  const halo = man.kidneys.map(() => { const g = glowSprite(0xff5040, 0.22); scene.add(g); return g; });
  const c = cam(34);
  const base = man.kidneys.map(k => k.body.material.color.clone());
  return { scene, camera: c, update(t) {
    pose(man, t, { neck: [kf(t, [[1.4, 0], [2.0, 0.35]]), 0, 0], head: [kf(t, [[1.4, 0], [2.0, 0.2]]), 0, 0] });
    man.setMouth(kf(t, [[1.8, 0], [2.3, 0.55]]));
    const x = smooth(range(t, 0.7, 1.4)); man.setXray(x);
    const off = smooth(range(t, 2.2, 2.9));
    man.kidneys.forEach((k, i) => { const m = k.body.material; m.color.copy(base[i]).lerp(new THREE.Color(0x4a4a4e), off); });
    kidGlow(man, t, 1 - off);
    for (const f of fl) f.update(t * (1 - 0.8 * off));
    scene.updateMatrixWorld(true);
    man.kidneys.forEach((k, i) => { k.getWorldPosition(halo[i].position); halo[i].material.opacity = x * (1 - off) * (0.5 + 0.4 * beat(t)); });
    const k = easeInOut(range(t, 0, 3.2)), s = shake(t, 0.8);
    place(c, [lerp(0.1, 0.3, k) + s[0], lerp(1.32, 1.25, k) + s[1], lerp(3.3, 1.5, k)], [0, lerp(1.2, 1.16, k), 0], -0.03 * k);
    return { bloom: 0.7 };
  } };
}

// ============ 2. without them, the blood turns toxic ============
function shot2({ makeStage }) {
  const scene = makeStage({ shadowSize: 3 });
  const path = new THREE.CatmullRomCurve3([V(-3.2, 1.0, 0.4), V(-1.2, 1.15, 0), V(1.0, 1.05, -0.2), V(3.2, 1.25, 0)]);
  const wall = new THREE.Mesh(new THREE.TubeGeometry(path, 120, 0.42, 32, false), new THREE.MeshPhysicalMaterial({ color: 0xd84a4a, roughness: 0.25, clearcoat: 1, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
  const plasma = new THREE.Mesh(new THREE.TubeGeometry(path, 120, 0.4, 24, false), new THREE.MeshBasicMaterial({ color: 0xc03030, transparent: true, opacity: 0.12, depthWrite: false }));
  scene.add(plasma, wall);
  const rm = PM.rbc();
  const cells = flow(path, { count: 70, geo: rbcGeo(), mat: rm, speed: 0.07, scale: 0.1, jitter: 0.5, seed: 11, spin: 0.8 });
  const tox = flow(path, { count: 60, geo: toxinGeo(), mat: PM.toxin(), speed: 0.06, scale: 0.05, jitter: 0.55, seed: 12, spin: 2 });
  scene.add(cells, tox);
  const c = cam(36); const red = new THREE.Color(0xd31d25), dead = new THREE.Color(0x5a3418);
  return { scene, camera: c, update(t) {
    const k = smooth(range(t, 0.5, 3.2));
    cells.update(t); tox.update(t, i => smooth(range(t, 0.4 + (i % 20) * 0.12, 0.9 + (i % 20) * 0.12)) * (1 + 0.15 * Math.sin(t * 6 + i)));
    rm.color.copy(red).lerp(dead, k * 0.7);
    plasma.material.color.set(0xc03030).lerp(new THREE.Color(0x4f7a18), k); plasma.material.opacity = 0.12 + 0.2 * k;
    wall.material.color.set(0xd84a4a).lerp(new THREE.Color(0x6a8a3a), k * 0.8);
    const s = shake(t, 1.4);
    place(c, [lerp(-0.7, 0.3, t / 3.8) + s[0], 1.55 + s[1], 1.9], [lerp(-0.4, 0.5, t / 3.8), 1.08, 0], -0.08);
    return { bloom: 0.5 + 0.5 * k, dof: { focus: 1.9, aperture: 0.012, maxblur: 0.008 } };
  } };
}

// ============ 3. "most people think it only makes pee": a kidney with a tap over a beaker ============
function shot3({ makeStage }) {
  const scene = makeStage({ shadowSize: 2.5 });
  const kid = kidney(); kid.scale.setScalar(0.62); kid.position.set(0.12, 1.42, 0); kid.rotation.y = Math.PI; scene.add(kid);
  scene.updateMatrixWorld(true);
  const n = kid.localToWorld(kid.notch.clone());
  const tap = faucet(); tap.scale.setScalar(1.6); tap.rotation.y = Math.PI; scene.add(tap);
  const tapAt = V(n.x - 0.3, 1.02, 0); tap.position.copy(tapAt);
  const ur = tube([n.clone().add(V(0.02, -0.03, 0)), V(n.x - 0.12, 1.12, 0.02), V(tapAt.x + 0.02, tapAt.y + 0.01, 0)], 0.022, 0xf2c838, { glow: 0.3 }); scene.add(ur);
  scene.add(tube([n.clone().add(V(0.02, 0.05, 0)), V(n.x - 0.2, 1.6, -0.05), V(-0.6, 2.4, -0.2)], 0.03, 0xd8282a, { glow: 0.3 }));
  scene.add(tube([n.clone().add(V(0.02, 0.0, 0.03)), V(n.x - 0.22, 1.45, 0.06), V(-0.7, 2.2, 0.0)], 0.03, 0x3060e0, { glow: 0.3 }));
  const spout = tap.localToWorld(tap.spout.clone());
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.55, 32), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
  stool.position.set(spout.x, 0.275, 0); stool.castShadow = stool.receiveShadow = true; scene.add(stool);
  const bk = jug(0xf2d24a, false); bk.scale.setScalar(1.4); bk.position.set(spout.x, 0.55, 0); scene.add(bk);
  const dm = PM.urea(); dm.color.set(0xf5d84a); dm.transparent = true; dm.opacity = 0.9;
  const drops = Array.from({ length: 4 }, () => { const d = new THREE.Mesh(dropGeo(), dm); d.scale.setScalar(0.022); scene.add(d); return d; });
  const c = cam(34);
  return { scene, camera: c, update(t) {
    kid.rotation.y = Math.PI + 0.25 * Math.sin(t * 0.6);
    drops.forEach((d, i) => { const tau = ((t + i * 0.75) % 3.0) / 3.0 * 3.0; const fall = 0.5 * 4.0 * Math.max(0, tau - 0.25) ** 2; const y = spout.y - 0.01 - fall; d.position.set(spout.x, y, spout.z); d.visible = y > 0.55 + 0.25; d.scale.set(0.022, 0.022 * (tau < 0.25 ? 0.6 + tau * 1.6 : 1.2), 0.022); });
    bk.setLevel(0.25 + 0.1 * range(t, 0, 4.4));
    const k = easeInOut(range(t, 0, 4.4)), s = shake(t, 0.7);
    place(c, [lerp(0.65, 0.35, k) + s[0], lerp(1.1, 1.3, k) + s[1], lerp(3.0, 2.6, k)], [-0.1, lerp(1.08, 1.14, k), 0]);
    return { bloom: 0.35, dof: { focus: 2.3, aperture: 0.006, maxblur: 0.006 } };
  } };
}

// ============ 4. BUT: it is a filter plant (giant cut kidney, tiny man) ============
function shot4({ makeStage }) {
  const scene = makeStage({ shadowSize: 4, sunDir: [-3, 7, 5] });
  const K = kidneyCut(); K.scale.setScalar(3.2); K.position.set(-0.2, 1.95, -1.4); scene.add(K);
  K.updateClip();
  scene.updateMatrixWorld(true);
  const n = K.localToWorld(K.notch.clone());
  const art = tube([n.clone().add(V(-0.05, 0.12, -0.3)), V(n.x + 0.6, n.y + 0.2, -1.7), V(n.x + 1.5, 0.5, -1.9), V(n.x + 2.6, 0.12, -2.2)], 0.13, 0xd8282a, { glow: 0.25 });
  const ven = tube([n.clone().add(V(-0.05, -0.05, -0.4)), V(n.x + 0.6, n.y - 0.15, -1.9), V(n.x + 1.4, 0.4, -2.3), V(n.x + 2.4, 0.12, -2.8)], 0.13, 0x3060e0, { glow: 0.25 });
  const ure = tube([n.clone().add(V(-0.1, -0.35, -0.35)), V(n.x + 0.2, 0.6, -1.5), V(n.x + 0.35, 0.12, -1.2), V(n.x + 1.2, 0.1, -0.7)], 0.09, 0xf2c838, { glow: 0.25 });
  scene.add(art, ven, ure);
  const man = makePerson({ shirt: 0x2e8b6e }); man.root.position.set(0.95, 0, 0.55); man.root.rotation.y = Math.PI + 0.5; scene.add(man.root);
  const sp = sparks(90, { speed: 0.4, spread: 1.2, gravity: 0.05, life: 2.2, size: 0.05, dir: V(0, 0.3, 1), seed: 5, color: [1, 0.8, 0.5] });
  sp.position.set(-0.2, 1.95, -1.35); scene.add(sp);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    pose(man, t, { neck: [-0.35, 0, 0], head: [-0.25, 0.1, 0], lSh: [0.1, 0, 0.3], rSh: [0.1, 0, -0.3] });
    man.setMouth(kf(t, [[0.4, 0], [0.9, 0.7], [3.4, 0.55]]));
    K.updateClip(); sp.update(t - 0.6);
    const k = easeOut(range(t, 0, 3.6)), s = shake(t, 0.9);
    place(c, [lerp(1.75, 1.35, k) + s[0], lerp(0.45, 1.35, k) + s[1], lerp(2.4, 4.6, k)], [lerp(0.4, -0.1, k), lerp(1.9, 1.55, k), -1.0]);
    return { bloom: 0.45 };
  } };
}

// ============ 5. a fifth of the heart's blood goes straight to the kidneys ============
function shot5({ makeStage }) {
  const scene = makeStage({ shadowSize: 3 });
  const hm = new THREE.MeshPhysicalMaterial({ color: 0xbd2229, roughness: 0.32, clearcoat: 0.8, sheen: 0.5, sheenColor: new THREE.Color(0xff8a8a), emissive: 0x4a0606, emissiveIntensity: 0.5 });
  const heart = new THREE.Group(); heart.position.set(-0.15, 2.25, 0); scene.add(heart);
  const hb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 48, 32), hm); hb.scale.set(1, 1.15, 0.92); hb.rotation.z = 0.55; heart.add(hb);
  const hp = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.5, 40), hm); hp.position.set(0.17, -0.38, 0); hp.rotation.z = 2.55; heart.add(hp);
  for (const [x, y] of [[-0.3, 0.32], [0.22, 0.36]]) { const a = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 20), hm); a.position.set(x, y, -0.05); heart.add(a); }
  for (const s of heart.children) s.castShadow = true;
  const aortaC = [V(-0.05, 2.6, 0), V(0.05, 3.05, 0), V(0.45, 3.1, -0.05), V(0.6, 2.7, -0.1), V(0.6, 1.6, -0.1), V(0.6, 0.6, -0.1), V(0.6, -0.4, -0.1)];
  const aorta = tube(aortaC, 0.16, 0xd8282a, { opacity: 0.45, glow: 0.3 }); scene.add(aorta);
  const kid = kidney(); kid.scale.setScalar(0.85); kid.position.set(1.75, 1.0, -0.1); kid.rotation.y = Math.PI; scene.add(kid);
  scene.updateMatrixWorld(true);
  const kn = kid.localToWorld(kid.notch.clone());
  const branchC = [V(0.6, 1.25, -0.1), V(0.95, 1.12, -0.08), V(kn.x - 0.12, kn.y + 0.04, kn.z), kn.clone().add(V(0.12, 0, 0))];
  const branch = tube(branchC, 0.085, 0xd8282a, { opacity: 0.45, glow: 0.3 }); scene.add(branch);
  const geo = rbcGeo();
  const main = flow(aorta.curve, { count: 46, geo, mat: PM.rbc(), speed: 0.13, scale: 0.075, jitter: 0.16, seed: 21 });
  const bm = PM.rbc(); bm.emissive.set(0xff2a1a); bm.emissiveIntensity = 0.9;
  const side = flow(branch.curve, { count: 9, geo, mat: bm, speed: 0.32, scale: 0.06, jitter: 0.07, seed: 22 });
  scene.add(main, side);
  const ring = glowSprite(0xff5a40, 1.0); ring.position.copy(kn); scene.add(ring);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    const b = beat(t); heart.scale.setScalar(1 + 0.07 * b);
    main.update(t); side.update(t, (i, u) => smooth(range(t, 1.4, 2.0)));
    ring.material.opacity = smooth(range(t, 2.0, 2.6)) * (0.45 + 0.35 * b);
    kid.body.material.emissiveIntensity = 0.3 * smooth(range(t, 2.0, 2.6)) * (0.5 + b); kid.body.material.emissive.set(0x6a0a06);
    const k = easeInOut(range(t, 0.2, 4.6)), s = shake(t, 0.8);
    place(c, [lerp(0.9, 1.65, k) + s[0], lerp(2.5, 1.35, k) + s[1], lerp(2.6, 3.3, k)], [lerp(0.0, 1.05, k), lerp(2.3, 1.2, k), 0]);
    return { bloom: 0.55 };
  } };
}

// ============ 6. about a million tiny filters (nephrons) in each kidney ============
function shot6({ makeStage }) {
  const scene = makeStage({ shadowSize: 2 });
  const K = kidneyCut(); K.scale.setScalar(2.0); K.position.set(0, 1.35, 0); scene.add(K);
  const { s, HILUM } = K.section; const r = rng(31);
  const N = 1600; const H = new THREE.Vector2(HILUM.x - 0.07, 0);
  const gm = new THREE.MeshStandardMaterial({ color: 0xe23a3a, roughness: 0.35, emissive: 0x7a0a0a, emissiveIntensity: 0.6 });
  const tm = new THREE.MeshStandardMaterial({ color: 0xf2d27a, roughness: 0.5, emissive: 0x5a4a10, emissiveIntensity: 0.4 });
  const tcurve = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.01, -0.012, 0.004), V(-0.004, -0.024, 0.006), V(0.008, -0.036, 0.004), V(0, -0.05, 0.002)]);
  const glo = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0062, 12, 8), gm, N);
  const tub = new THREE.InstancedMesh(new THREE.TubeGeometry(tcurve, 12, 0.0016, 6, false), tm, N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), P = [];
  for (let i = 0; i < N; i++) {
    const a = 0.7 + r() * (Math.PI * 2 - 1.4), f = 0.8 + r() * 0.17;
    const o = beanPt(a, 0.12); const p = new THREE.Vector2(H.x + (o.x - H.x) * f, o.y * f);
    const dir = new THREE.Vector2(H.x - p.x, -p.y).normalize();
    q.setFromAxisAngle(V(0, 0, 1), Math.atan2(dir.y, dir.x) + Math.PI / 2);
    P.push({ p: V(p.x * s, p.y * s, 0.006), q: q.clone(), d: r() });
  }
  glo.frustumCulled = tub.frustumCulled = false; K.add(glo, tub);
  const target = (() => { const o = beanPt(2.25, 0.12); const f = 0.89; return V((H.x + (o.x - H.x) * f) * s, o.y * f * s, 0.006); })();
  const c = cam(34); const sc = new THREE.Vector3();
  return { scene, camera: c, update(t) {
    K.updateClip();
    for (let i = 0; i < N; i++) { const o = P[i]; const v = smooth(range(t, 0.3 + o.d * 1.6, 0.6 + o.d * 1.6)); sc.setScalar(Math.max(1e-4, v)); m4.compose(o.p, o.q, sc); glo.setMatrixAt(i, m4); tub.setMatrixAt(i, m4); }
    glo.instanceMatrix.needsUpdate = tub.instanceMatrix.needsUpdate = true;
    gm.emissiveIntensity = 0.5 + 0.4 * beat(t);
    scene.updateMatrixWorld(true);
    const T = K.localToWorld(target.clone());
    const k = easeIn(range(t, 0.4, 5.3)) * 0.97 + 0.03 * range(t, 0, 5.3);
    const from = V(0.05, 1.35, 3.0), to = T.clone().add(V(0.02, 0.0, 0.075));
    const p = from.clone().lerp(to, k); const look = V(0, 1.35, 0).lerp(T, smooth(range(t, 0, 3.0)));
    place(c, [p.x, p.y, p.z], [look.x, look.y, look.z], 0.1 * k);
    return { bloom: 0.5, dof: { focus: p.distanceTo(T), aperture: 0.02 * k, maxblur: 0.01 } };
  } };
}

// ============ 7. one nephron: blood goes through the glomerulus "sieve" ============
function shot7({ makeStage }) {
  const scene = makeStage({ shadowSize: 2 });
  const G = glomerulus(); G.position.set(0, 1.4, 0); scene.add(G);
  const geo = rbcGeo();
  const knotF = flow(G.knotCurve, { count: 60, geo, mat: PM.rbc(), speed: 0.06, scale: 0.026, jitter: 0.02, seed: 41 });
  const affF = flow(G.aff.curve, { count: 9, geo, mat: PM.rbc(), speed: 0.4, scale: 0.034, jitter: 0.04, seed: 42 });
  const tubF = flow(G.tub.curve, { count: 22, geo: dropGeo(), mat: PM.water(), speed: 0.22, scale: 0.025, jitter: 0.06, seed: 43 });
  G.add(knotF, affF, tubF);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    knotF.update(t); affF.update(t); tubF.update(t);
    G.rotation.y = 0.2 * Math.sin(t * 0.5);
    const a = lerp(-0.5, 0.35, easeInOut(range(t, 0, 2.8))), d = lerp(2.9, 2.35, range(t, 0, 2.8));
    place(c, [Math.sin(a) * d, 1.6, Math.cos(a) * d], [0.15, 1.22, 0]);
    return { bloom: 0.45, dof: { focus: d, aperture: 0.015, maxblur: 0.01 } };
  } };
}

// ============ 8 + 9. the filter wall: big blood cells bounce back, small stuff passes through ============
function sieveScene({ makeStage }) {
  const scene = makeStage({ shadowSize: 2.5 });
  const Y = 1.25;
  const sv = sieve(2.2, 13, 0.34); sv.position.set(0, Y, 0); scene.add(sv);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(1.1 * Math.SQRT2 * 0.72, 0.03, 8, 4), new THREE.MeshStandardMaterial({ color: 0xb8606a, roughness: 0.4 }));
  frame.rotation.set(0, Math.PI / 2, Math.PI / 4); frame.position.set(0, Y, 0); frame.visible = false; scene.add(frame);
  const r = rng(51);
  // blood cells: drift in, hit the wall, bounce back
  const rbcM = PM.rbc(); const geo = rbcGeo();
  const NR = 16; const cells = new THREE.InstancedMesh(geo, rbcM, NR); cells.castShadow = true; cells.frustumCulled = false; scene.add(cells);
  const RC = Array.from({ length: NR }, () => ({ y: (r() - 0.5) * 1.6, z: (r() - 0.5) * 1.6, o: r() * 3.2, sp: 0.45 + r() * 0.2, rot: r() * 6 }));
  // small particles: through the holes
  const kinds = [[dropGeo(), PM.water(), 0.042], [saltGeo(), PM.salt(), 0.03], [sugarGeo(), PM.sugar(), 0.04], [ureaGeo(), PM.urea(), 0.05]];
  const NS = 22; const smalls = kinds.map(([g, m]) => { const im = new THREE.InstancedMesh(g, m, NS); im.castShadow = true; im.frustumCulled = false; scene.add(im); return im; });
  const SP = kinds.map(() => Array.from({ length: NS }, () => { const h = sv.holes[Math.floor(r() * sv.holes.length)]; return { h, dy: (r() - 0.5) * 0.7, dz: (r() - 0.5) * 0.7, ey: (r() - 0.5) * 0.6 - 0.2, ez: (r() - 0.5) * 0.6, o: r() * 2.5, rot: [r() * 6, r() * 6] }; }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const update = (t, smallAmt) => {
    for (let i = 0; i < NR; i++) {
      const o = RC[i]; const tau = (t + o.o) % 4.2; const hitT = 1.55 / o.sp;
      let x, y = Y + o.y, z = o.z, tilt = 0;
      if (tau < hitT) x = -1.65 + o.sp * tau; else { const b = tau - hitT; x = -0.1 - 0.35 * (1 - Math.exp(-b * 2.5)); y -= 0.15 * b; tilt = 0.6 * (1 - Math.exp(-b * 3)); }
      const vis = smooth(range(tau, 0, 0.3)) * (1 - smooth(range(tau, 3.7, 4.2)));
      e.set(o.rot + tilt, 0, Math.PI / 2 + 0.2 * Math.sin(t + i)); q.setFromEuler(e); p.set(x, y, z); sc.setScalar(0.1 * Math.max(vis, 1e-4)); m4.compose(p, q, sc); cells.setMatrixAt(i, m4);
    }
    cells.instanceMatrix.needsUpdate = true;
    smalls.forEach((im, k) => {
      const s0 = kinds[k][2];
      for (let i = 0; i < NS; i++) {
        const o = SP[k][i]; const tau = ((t * 0.42 + o.o) % 2.5); // 0..1 approach, 1..2.5 leave
        const hy = Y + o.h[0], hz = o.h[1];
        if (tau < 1) { const u = easeOut(tau); p.set(lerp(-1.4, 0, u), lerp(hy + o.dy, hy, u), lerp(hz + o.dz, hz, u)); }
        else { const u = (tau - 1) / 1.5; p.set(lerp(0, 1.3, u), hy + o.ey * u, hz + o.ez * u); }
        const vis = smooth(range(tau, 0, 0.15)) * (1 - smooth(range(tau, 2.2, 2.5))) * (i < NS * smallAmt ? 1 : 0);
        e.set(o.rot[0] + t * 1.5, o.rot[1] + t, 0); q.setFromEuler(e); sc.setScalar(s0 * Math.max(vis, 1e-4)); m4.compose(p, q, sc); im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
    });
  };
  return { scene, update, Y };
}
function shot8(ctx) {
  const S = sieveScene(ctx); const c = cam(36);
  return { scene: S.scene, camera: c, update(t) {
    S.update(t + 1.0, 0.35);
    const k = easeInOut(range(t, 0, 3.8)), s = shake(t, 0.6);
    place(c, [lerp(-1.55, -1.25, k) + s[0], lerp(1.55, 1.4, k) + s[1], lerp(1.55, 1.05, k)], [-0.25, 1.2, 0.05]);
    return { bloom: 0.4, dof: { focus: 1.45, aperture: 0.012, maxblur: 0.01 } };
  } };
}
function shot9(ctx) {
  const S = sieveScene(ctx); const c = cam(36);
  return { scene: S.scene, camera: c, update(t) {
    S.update(t + 4.8, 1);
    const k = easeInOut(range(t, 0, 5.1)), s = shake(t, 0.6);
    place(c, [lerp(1.45, 1.0, k) + s[0], lerp(1.5, 1.35, k) + s[1], lerp(1.35, 1.6, k)], [lerp(0.25, 0.1, k), 1.2, 0]);
    return { bloom: 0.4, dof: { focus: 1.7, aperture: 0.01, maxblur: 0.008 } };
  } };
}

// ============ 10. the useful stuff goes back into the blood ============
function shot10({ makeStage }) {
  const scene = makeStage({ shadowSize: 3 });
  const YT = 1.05, YC = 1.62;
  const tubC = [V(-3, YT, 0), V(-1, YT + 0.04, 0), V(1, YT - 0.03, 0), V(3, YT, 0)];
  const capC = [V(-3, YC, -0.05), V(-1, YC - 0.04, -0.05), V(1, YC + 0.03, -0.05), V(3, YC, -0.05)];
  scene.add(tube(tubC, 0.2, 0xf0d070, { opacity: 0.3, glow: 0.3 }));
  const cap = tube(capC, 0.15, 0xd8282a, { opacity: 0.35, glow: 0.3 }); scene.add(cap);
  scene.add(flow(cap.curve, { count: 40, geo: rbcGeo(), mat: PM.rbc(), speed: 0.08, scale: 0.065, jitter: 0.15, seed: 61 }));
  const capFlow = scene.children[scene.children.length - 1];
  const r = rng(62);
  const kinds = [[sugarGeo(), PM.sugar(), 0.065, true], [dropGeo(), PM.water(), 0.06, true], [saltGeo(), PM.salt(), 0.045, true], [ureaGeo(), PM.urea(), 0.08, false]];
  const N = 12;
  const ims = kinds.map(([g, m]) => { const im = new THREE.InstancedMesh(g, m, N); im.castShadow = true; im.frustumCulled = false; scene.add(im); return im; });
  const D = kinds.map(([, , , back], k) => Array.from({ length: N }, (_, i) => ({ o: (i + r() * 0.7) / N, xr: -1.3 + r() * 2.6, back: back && (k !== 1 || i % 6 !== 0), j: [(r() - 0.5) * 0.22, (r() - 0.5) * 0.22], rot: r() * 6 })));
  const glows = Array.from({ length: 10 }, () => { const g = glowSprite(0xfff0a0, 0.12); scene.add(g); return g; });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const c = cam(36);
  return { scene, camera: c, update(t) {
    capFlow.update(t); let gi = 0;
    ims.forEach((im, k) => {
      for (let i = 0; i < N; i++) {
        const o = D[k][i]; const u = (o.o + t * 0.09) % 1; const x = -3 + 6 * u;
        let y = YT + o.j[0], z = o.j[1];
        if (o.back) { const l = easeInOut(range(x, o.xr, o.xr + 0.55)); y = lerp(y, YC + o.j[0] * 0.5, l); z = lerp(z, -0.05 + o.j[1] * 0.5, l);
          if (l > 0.05 && l < 0.95 && gi < glows.length) { glows[gi].position.set(x, y, z); glows[gi].material.opacity = 0.6 * Math.sin(l * Math.PI); gi++; } }
        e.set(o.rot + t, o.rot * 0.5 + t * 0.7, 0); q.setFromEuler(e); p.set(x, y, z); sc.setScalar(kinds[k][2]); m4.compose(p, q, sc); im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
    });
    for (; gi < glows.length; gi++) glows[gi].material.opacity = 0;
    const k = easeInOut(range(t, 0, 5.8)), s = shake(t, 0.6);
    place(c, [lerp(-0.9, 0.7, k) + s[0], 1.55 + s[1], lerp(2.2, 1.9, k)], [lerp(-0.6, 0.9, k), 1.3, 0]);
    return { bloom: 0.5, dof: { focus: 2.0, aperture: 0.008, maxblur: 0.008 } };
  } };
}

// ============ 11. the leftover waste goes down to the bladder ============
function shot11({ makeStage }) {
  const scene = makeStage({ shadowSize: 2 });
  const man = makePerson({ shirt: 0x2e8b6e }); scene.add(man.root);
  const fl = bodyFlows(man);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    pose(man, t); man.setMouth(0); man.setXray(1); kidGlow(man, t);
    for (const f of fl) f.update(t);
    man.bladder.setLevel(lerp(0.2, 0.85, smooth(range(t, 0.3, 3.8))));
    const k = easeInOut(range(t, 0, 3.9)), s = shake(t, 0.5);
    place(c, [lerp(0.3, 0.18, k) + s[0], lerp(1.18, 0.98, k) + s[1], lerp(0.75, 0.68, k)], [0, lerp(1.1, 0.88, k), 0]);
    return { bloom: 0.65 };
  } };
}

// ============ 12-14. 180 litres a day: a full bathtub; only 1.5 litres leave; 99% goes back ============
function tubScene({ makeStage }, { xray = false } = {}) {
  const scene = makeStage({ shadowSize: 3 });
  const tub = bathtub(); tub.position.set(0.28, 0, -0.6); tub.rotation.y = Math.PI / 2; scene.add(tub);
  const man = makePerson({ shirt: 0x2e8b6e }); man.root.position.set(-0.48, 0, 0.42); man.root.rotation.y = 1.15; scene.add(man.root);
  const jg = jug(0xf2d24a, true); scene.add(jg); jg.visible = false;
  const tap = faucet(); tap.scale.setScalar(2.4); tap.position.set(0.28, 0.8, -1.47); tap.rotation.y = -Math.PI / 2; scene.add(tap);
  const fl = xray ? bodyFlows(man) : [];
  return { scene, tub, man, jg, tap, fl };
}
const holdJug = (S) => { S.man.root.updateMatrixWorld(true); const p = S.man.j.rWr.localToWorld(V(0, -0.06, 0.01)); S.jg.position.copy(p).add(V(-0.07, -0.17, 0.0)); };
function shot12(ctx) {
  const S = tubScene(ctx);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1, 16, 1, true), new THREE.MeshPhysicalMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.6, roughness: 0.05, clearcoat: 1, emissive: 0x1a4a8a, emissiveIntensity: 0.4 }));
  S.scene.add(stream);
  S.scene.updateMatrixWorld(true);
  const sp = S.tap.localToWorld(S.tap.spout.clone());
  const c = cam(36);
  return { scene: S.scene, camera: c, update(t) {
    const lv = smooth(range(t, 0.2, 3.6)); S.tub.setLevel(lv);
    const top = 0.35 + 0.5 * lv * 0 + S.tub.waterTop(lv) - 0.35;
    stream.scale.set(1, Math.max(0.01, sp.y - top), 1); stream.position.set(sp.x, (sp.y + top) / 2, sp.z); stream.visible = t < 3.9;
    pose(S.man, t, { neck: [0.15, 0.35, 0], head: [0.2, 0.25, 0], lSh: [0.05, 0, 0.35], rSh: [0.05, 0, -0.35], lEl: [-0.6, 0, 0], rEl: [-0.6, 0, 0] });
    S.man.setMouth(kf(t, [[0.6, 0], [1.4, 0.75], [4, 0.6]]));
    const k = easeInOut(range(t, 0, 4.1)), s = shake(t, 0.7);
    place(c, [lerp(-0.35, -0.1, k) + s[0], lerp(2.45, 2.25, k) + s[1], lerp(3.4, 3.0, k)], [0.0, lerp(0.7, 0.6, k), -0.45]);
    return { bloom: 0.35 };
  } };
}
function shot13(ctx) {
  const S = tubScene(ctx); S.tub.setLevel(1); S.jg.visible = true;
  const c = cam(34);
  return { scene: S.scene, camera: c, update(t) {
    pose(S.man, t, { rSh: [-0.75, 0.15, -0.12], rEl: [-0.85, 0, 0], neck: [0.2, -0.2, 0], head: [0.15, -0.1, 0] });
    S.man.setMouth(0.15); holdJug(S); S.jg.setLevel(0.72);
    S.scene.updateMatrixWorld(true);
    const J = S.jg.getWorldPosition(new THREE.Vector3()).add(V(0, 0.12, 0));
    const k = easeInOut(range(t, 0.4, 3.4)), s = shake(t, 0.6);
    const from = J.clone().add(V(0.12, 0.12, 0.75)), to = V(-0.25, 2.1, 3.1);
    const p = from.lerp(to, k), look = J.clone().lerp(V(0.0, 0.7, -0.4), k);
    place(c, [p.x + s[0], p.y + s[1], p.z], [look.x, look.y, look.z]);
    return { bloom: 0.35, dof: { focus: c.position.distanceTo(J), aperture: 0.01 * (1 - k), maxblur: 0.01 } };
  } };
}
function shot14(ctx) {
  const S = tubScene(ctx, { xray: true }); S.jg.visible = true;
  S.scene.updateMatrixWorld(true);
  const into = S.man.kidneys[0].getWorldPosition(new THREE.Vector3());
  const back = new THREE.CatmullRomCurve3([V(0.28, 0.55, -0.7), V(0.25, 1.5, -0.3), V(-0.15, 1.6, 0.3), into.clone().add(V(0.05, 0.05, 0.1))]);
  const drops = flow(back, { count: 46, geo: dropGeo(), mat: PM.water(), speed: 0.42, scale: 0.032, jitter: 0.1, seed: 71 });
  S.scene.add(drops);
  const c = cam(36);
  return { scene: S.scene, camera: c, update(t) {
    const x = smooth(range(t, 0, 0.6)); S.man.setXray(x); kidGlow(S.man, t);
    for (const f of S.fl) f.update(t);
    S.tub.setLevel(1 - 0.985 * smooth(range(t, 0.4, 3.2)));
    drops.update(t, () => smooth(range(t, 0.3, 0.7)) * (1 - smooth(range(t, 3.0, 3.4))));
    pose(S.man, t, { rSh: [-0.75, 0.15, -0.12], rEl: [-0.85, 0, 0], neck: [0.05, 0.3, 0], head: [-0.1, 0.2, 0] });
    S.man.setMouth(kf(t, [[0.4, 0.1], [1.0, 0.6]])); holdJug(S); S.jg.setLevel(0.72);
    const k = easeInOut(range(t, 0, 3.4)), s = shake(t, 0.7);
    place(c, [lerp(-0.1, -0.35, k) + s[0], lerp(2.2, 1.9, k) + s[1], lerp(3.3, 2.9, k)], [lerp(0.0, -0.2, k), 0.85, -0.3]);
    return { bloom: 0.6 };
  } };
}

// ============ 15. payoff: day and night, nonstop, they keep your blood clean ============
function shot15({ makeStage }) {
  const scene = makeStage({ shadowSize: 2 });
  const man = makePerson({ shirt: 0x2e8b6e }); scene.add(man.root);
  const fl = bodyFlows(man);
  const halo = man.kidneys.map(() => { const g = glowSprite(0x7ad0ff, 0.26); scene.add(g); return g; });
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const up = smooth(range(t, 1.2, 1.9));
    pose(man, t, { rSh: [lerp(0.05, -0.95, up), 0, lerp(-0.16, -0.35, up)], rEl: [lerp(-0.25, -1.7, up), 0, 0], neck: [0, 0, 0], head: [0, 0, 0.06 * up] });
    man.setMouth(0.22 * up); man.setXray(1); kidGlow(man, t);
    man.heart.scale.setScalar(1 + 0.12 * beat(t));
    for (const f of fl) f.update(t);
    scene.updateMatrixWorld(true);
    man.kidneys.forEach((k, i) => { k.getWorldPosition(halo[i].position); halo[i].material.opacity = 0.45 + 0.35 * beat(t); });
    const k = easeInOut(range(t, 0, 5.2)), a = lerp(0.35, -0.25, k);
    place(c, [Math.sin(a) * lerp(1.0, 3.4, k), lerp(1.15, 1.2, k), Math.cos(a) * lerp(1.0, 3.4, k)], [0, lerp(1.1, 1.0, k), 0]);
    return { bloom: 0.75 };
  } };
}

export const SHOTS = [
  { start: 0, end: 3.25, build: shot1 },
  { start: 3.25, end: 7.0, build: shot2 },
  { start: 7.0, end: 11.45, build: shot3 },
  { start: 11.45, end: 15.1, build: shot4 },
  { start: 15.1, end: 20.6, build: shot5 },
  { start: 20.6, end: 25.9, build: shot6 },
  { start: 25.9, end: 28.7, build: shot7 },
  { start: 28.7, end: 32.45, build: shot8 },
  { start: 32.45, end: 37.55, build: shot9 },
  { start: 37.55, end: 43.35, build: shot10 },
  { start: 43.35, end: 47.3, build: shot11 },
  { start: 47.3, end: 51.42, build: shot12 },
  { start: 51.42, end: 54.9, build: shot13 },
  { start: 54.9, end: 58.3, build: shot14 },
  { start: 58.3, end: 63.7, build: shot15 },
];

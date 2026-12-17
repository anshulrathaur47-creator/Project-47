// "Aakhir 20 saal pehle itni sardi kyun padti thi?" — a ~10 minute data documentary.
// Timing comes from src/timeline.json (built from src/script.json by tools/timeline.mjs).
// Each chapter picks a set, camera moves and the graphics that sit on top. World = global t; cameras = shot-local time.
import { THREE, lerp, seg, ease, clamp, wobble } from './kit.js';
import { buildDawn, buildData, buildGlobe, buildCity, buildHimalaya, buildFogRoad, ll } from './sets.js';
import * as F from './fx.js';
import TL from './timeline.json';

export function buildStory(stage, B) {
  const CH = Object.fromEntries(TL.chapters.map(c => [c.id, c]));
  const A = (id, i) => CH[id].lines[i].a, Bn = (id, i) => CH[id].lines[i].b;
  const S = id => CH[id].start, END = id => CH[id].end;
  const D = TL.duration;
  const subs = TL.chapters.flatMap(c => c.lines.flatMap(l => l.subs));

  const dawn = buildDawn(), data = buildData(), globe = buildGlobe(), city = buildCity(), him = buildHimalaya(), road = buildFogRoad();
  const sets = { dawn, data, globe, city, him, road };
  const marker = (lat, lon) => { const o = new THREE.Object3D(); o.position.copy(ll(lat, lon, 5.05)); globe.spin.add(o); return o; };
  const mk = { med: marker(36, 16), him: marker(34, 76), nina: marker(0, -128), sib: marker(62, 96), india: marker(28.6, 77.2), pac: marker(0, 150) };

  // ---------------------------------------------------------------- camera helpers
  const V = (a, b, p) => [lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], p)];
  const hand = (l, a = 0.03) => [wobble(l * 0.5, 1) * a, wobble(l * 0.45, 2) * a, 0];
  const move = (p0, p1, l0, l1, fov = 40, wob = 0.03) => (l, p) => { const e = ease.io(p), h = hand(l, wob); const q = V(p0, p1, e); return { pos: [q[0] + h[0], q[1] + h[1], q[2]], look: V(l0, l1, e), fov }; };
  const orbit = (c, r0, r1, a0, a1, y0, y1, ly = 2, fov = 38) => (l, p) => { const e = ease.io(p), a = lerp(a0, a1, e), r = lerp(r0, r1, e); return { pos: [c[0] + Math.cos(a) * r, lerp(y0, y1, e), c[2] + Math.sin(a) * r], look: [c[0], ly, c[2]], fov }; };
  const fp = dawn.fire;
  const cam = {
    dawnHigh: move([0, 10, 30], [0, 5.5, 20], [0, 1.5, -25], [0, 2.2, -25], 38),
    dawnFire: orbit([fp.x, 0, fp.z], 7.0, 5.8, 1.15, 1.45, 1.5, 1.25, 0.65, 32),
    dawnFire2: orbit([fp.x, 0, fp.z], 6.6, 5.6, 1.8, 1.55, 1.9, 1.4, 0.7, 32),
    dawnLane: move([1.4, 0.9, 13], [1.2, 1.0, 6], [-0.5, 1.7, -30], [-0.3, 1.8, -30], 42),
    dawnRoof: move([0.8, 8.5, 16], [0.4, 7, 9], [0, 2, -22], [0, 2.4, -24], 40),
    data: (l, p) => { const e = ease.io(p); return { pos: [Math.sin(l * 0.05) * 6, 3 + Math.sin(l * 0.07) * 1.2, lerp(24, 18, e)], look: [0, 4, -20], fov: 45 }; },
    data2: (l, p) => { const e = ease.io(p); return { pos: [lerp(-8, 6, e), 6, 20], look: [0, 3, -25], fov: 48 }; },
    globeL: (d0, d1) => (l, p) => { const e = ease.io(p), d = lerp(d0, d1, e); return { pos: [0, 0.4, d], look: [-d * 0.2, 0, 0], fov: 38 }; },
    globeR: (d0, d1) => (l, p) => { const e = ease.io(p), d = lerp(d0, d1, e); return { pos: [0, 0.4, d], look: [d * 0.2, 0, 0], fov: 38 }; }, // globe on the left
    globeC: (d0, d1) => (l, p) => { const e = ease.io(p), d = lerp(d0, d1, e); return { pos: [Math.sin(l * 0.04) * 0.8, 0.3, d], look: [0, 0, 0], fov: 38 }; },
    cityAir: orbit([0, 0, 0], 62, 50, -0.4, 0.5, 34, 24, 3, 38),
    cityAir2: orbit([0, 0, 0], 48, 56, 2.2, 2.9, 20, 28, 2, 38),
    cityStreet: move([-36, 10, 28], [-24, 6.5, 16], [0, 4, -2], [4, 4, -8], 42), // low drone glide over the rooftops
    himPlain: move([0, 7, 34], [0, 9, 22], [0, 20, -100], [0, 20, -100], 46),
    himAir: move([-60, 34, 10], [-25, 28, -5], [10, 16, -100], [20, 14, -100], 42),
    himWind: move([18, 5, 26], [10, 6, 18], [-10, 14, -80], [-5, 10, -80], 48),
    roadLow: move([-1.3, 1.5, 16], [-1.3, 1.5, 10], [0.4, 1.5, -40], [0.4, 1.5, -40], 42),
    dawnEnd: move([0.6, 2.6, 14], [0.2, 3.4, 10], [fp.x, 1.0, fp.z], [fp.x, 1.4, fp.z - 4], 40),
    roadField: move([14, 2.4, 6], [12, 2.6, -2], [0, 2, -30], [0, 2, -36], 40),
  };

  // ---------------------------------------------------------------- shots: [start time, set, camera, extra]
  const sepia = 'sepia(0.55) saturate(0.85) contrast(1.06) brightness(1.04)';
  const G = 'contrast(1.04) saturate(1.06)';
  const plan = [];
  const add = (at, set, c, o = {}) => plan.push({ at, set, cam: c, ...o });
  const dis = d => ({ in: { type: 'dissolve', dur: d } });
  // open
  add(0, 'dawn', cam.dawnHigh, { update: () => { dawn.ctl.fog = 0.06; dawn.ctl.sunUp = 0; } });
  add(A('open', 2) - 0.3, 'dawn', cam.dawnFire, { ...dis(1.2), update: () => { dawn.ctl.fog = 0.055; } });
  add(A('open', 4) - 0.3, 'dawn', cam.dawnLane, { ...dis(1.2), update: () => { dawn.ctl.fog = 0.05; } });
  add(CH.open.titleAt - 0.5, 'dawn', cam.dawnRoof, { ...dis(1.4), update: (t) => { dawn.ctl.fog = 0.05; dawn.ctl.sunUp = seg(t, CH.open.titleAt, END('open')) * 0.4; } });
  // memory
  add(S('memory'), 'dawn', cam.dawnFire2, { ...dis(1.2), grade: sepia, update: () => { dawn.ctl.fog = 0.045; } });
  add(A('memory', 1) - 0.2, 'dawn', cam.dawnLane, { ...dis(1.0), grade: sepia });
  // the data chapter happens on the globe, over India (panels sit on the side the globe leaves free)
  const ind = (o) => (t) => Object.assign(globe.ctl, { night: 0, lat: 22, lon: 79, autoSpin: 0, india: 0, wd: 0, wdClouds: 0, nina: 0, sib: 0, warm: 0, blanket: 0, co2: 0, sunRays: 0, heatRays: 0, atmoWarm: 0 }, o(t));
  add(A('memory', 2) - 0.4, 'globe', cam.globeC(30, 21), { ...dis(1.4), update: ind(t => ({ lon: 40 + (t - A('memory', 2)) * 2.2, india: seg(t, A('memory', 3), A('memory', 3) + 3) })) });
  // data
  add(S('data'), 'globe', cam.globeL(17.5, 15.5), { ...dis(1.0), update: ind(t => ({ lon: lerp(70, 82, seg(t, S('data'), Bn('data', 1))), india: 1, warm: seg(t, A('data', 0) + 1, A('data', 0) + 6) * 0.25 })) });
  add(A('data', 2) - 0.3, 'globe', cam.globeR(16.5, 15), { ...dis(1.0), update: ind(t => ({ lon: lerp(84, 74, seg(t, A('data', 2), Bn('data', 2))), india: 1, warm: 0.25 + seg(t, A('data', 2), A('data', 2) + 4) * 0.15 })) });
  add(A('data', 3) - 0.3, 'globe', cam.globeL(17.5, 16), { ...dis(1.0), update: ind(t => ({ lat: 24, lon: lerp(74, 80, seg(t, A('data', 3), Bn('data', 3))), india: 1, warm: 0.4 + seg(t, A('data', 3), A('data', 3) + 4) * 0.15, atmoWarm: 0.4 })) });
  add(A('data', 4) - 0.3, 'globe', cam.globeR(15.5, 13.5), { ...dis(1.2), update: ind(t => ({ lat: 24, lon: lerp(86, 78, seg(t, A('data', 4), Bn('data', 5))), night: ease.io(seg(t, A('data', 4) - 0.3, A('data', 4) + 3.5)), india: 0.6, warm: 0.25 })) });
  add(A('data', 6) - 0.3, 'globe', cam.globeC(24, 20), { ...dis(1.2), update: ind(t => ({ lon: 60 + (t - A('data', 6)) * 3, night: 0.15, warm: 0.3, atmoWarm: 0.3 })) });
  // global
  const gl = (o) => (t) => Object.assign(globe.ctl, { night: 0, lat: 15, lon: 40, autoSpin: 0, india: 0, wd: 0, wdClouds: 0, nina: 0, sib: 0, warm: 0, blanket: 0, co2: 0, sunRays: 0, heatRays: 0, atmoWarm: 0 }, o(t));
  add(S('global'), 'globe', cam.globeC(19, 15), { ...dis(1.2), update: gl(t => ({ lon: 20, autoSpin: 1, co2: seg(t, A('global', 1), Bn('global', 1)), blanket: 0 })) });
  add(A('global', 2) - 0.3, 'globe', cam.globeC(15.5, 14.5), { ...dis(1.0), update: gl(t => ({ lon: 30, autoSpin: 0.5, co2: 1, blanket: seg(t, A('global', 2), A('global', 2) + 3), sunRays: seg(t, A('global', 2) + 0.5, A('global', 2) + 3), heatRays: seg(t, A('global', 2) + 3.5, A('global', 2) + 6.5), atmoWarm: seg(t, A('global', 2) + 4, Bn('global', 2)) * 0.6 })) });
  add(A('global', 3) - 0.3, 'globe', cam.globeL(16, 14), { ...dis(1.0), update: gl(t => ({ lon: 40 + (t - A('global', 3)) * 1.5, co2: 1, blanket: 1, atmoWarm: 0.8, warm: seg(t, A('global', 3), A('global', 3) + 4) })) });
  add(A('global', 4) - 0.3, 'globe', cam.globeC(13, 11.5), { ...dis(1.0), update: gl(t => ({ lat: 22, lon: 78, blanket: 0.7, atmoWarm: 0.8, warm: 0.8, india: seg(t, A('global', 4), A('global', 4) + 2) })) });
  // city
  const ci = (o) => (t) => Object.assign(city.ctl, { day: 0, heat: 0, cool: 0, green: 0, lights: 1 }, o(t));
  add(S('city'), 'city', cam.cityAir, { ...dis(1.2), update: ci(t => ({ day: 1 - seg(t, A('city', 2) + 2, Bn('city', 2)) })) });
  add(A('city', 2) - 0.3, 'city', cam.cityStreet, { ...dis(1.0), update: ci(t => ({ day: 1 - seg(t, A('city', 2) + 2, Bn('city', 2)), heat: seg(t, Bn('city', 2) - 2, Bn('city', 2)) * 0.6 })) });
  add(A('city', 3) - 0.3, 'city', cam.cityAir2, { ...dis(1.0), update: ci(t => ({ heat: 0.6 + seg(t, A('city', 3), A('city', 3) + 2) * 0.4, cool: seg(t, A('city', 4), A('city', 4) + 2) })) });
  // western disturbances
  const wdU = (o) => (t) => Object.assign(globe.ctl, { night: 0, lat: 30, lon: 45, autoSpin: 0, india: 0, wd: 0, wdClouds: 0, nina: 0, sib: 0, warm: 0, blanket: 0, co2: 0, sunRays: 0, heatRays: 0, atmoWarm: 0 }, o(t));
  add(S('wd'), 'globe', cam.globeC(15, 12.5), { ...dis(1.2), update: wdU(t => ({ lon: lerp(30, 48, seg(t, S('wd'), A('wd', 3))), wd: ease.io(seg(t, A('wd', 2), A('wd', 2) + 5)), wdClouds: seg(t, A('wd', 2) + 1, A('wd', 2) + 3) })) });
  const hi = (o) => (t) => Object.assign(him.ctl, { snow: 0.9, clouds: 0, snowing: 0, wind: 0 }, o(t));
  add(A('wd', 3) - 0.3, 'him', cam.himAir, { ...dis(1.2), update: hi(t => ({ clouds: seg(t, A('wd', 3) - 0.3, A('wd', 3) + 4), snowing: seg(t, A('wd', 3) + 2, A('wd', 3) + 4), wind: seg(t, Bn('wd', 3) - 3, Bn('wd', 3)) })) });
  add(A('wd', 4) - 0.3, 'him', cam.himPlain, { ...dis(1.0), update: hi(t => ({ clouds: 1 - seg(t, A('wd', 4), A('wd', 4) + 4) * 0.6, snowing: 1 - seg(t, A('wd', 4), A('wd', 4) + 3), wind: 1 - seg(t, A('wd', 4) + 1, A('wd', 4) + 4) * 0.6 })) });
  add(A('wd', 5) - 0.3, 'him', cam.himWind, { ...dis(1.0), update: hi(t => ({ snow: lerp(0.9, 0.3, ease.io(seg(t, A('wd', 5) + 1, A('wd', 5) + 6))), clouds: 0.2, wind: lerp(0.4, 0.15, seg(t, A('wd', 6), Bn('wd', 6))) })) });
  // ocean
  add(S('ocean'), 'globe', cam.globeC(15.5, 14.5), { ...dis(1.2), update: wdU(t => ({ lat: 5, lon: -150, nina: seg(t, A('ocean', 1) + 1, A('ocean', 1) + 3) })) });
  add(A('ocean', 2) - 0.3, 'globe', cam.globeC(14, 12.5), { ...dis(1.2), update: wdU(t => ({ lat: lerp(30, 42, ease.io(seg(t, A('ocean', 2), A('ocean', 2) + 4))), lon: lerp(40, 88, ease.io(seg(t, A('ocean', 2) - 0.3, A('ocean', 2) + 4))), sib: ease.io(seg(t, A('ocean', 2) + 4, A('ocean', 2) + 9)), india: seg(t, A('ocean', 2) + 6, A('ocean', 2) + 8) })) });
  add(A('ocean', 4) - 0.3, 'globe', cam.globeC(13, 12), { ...dis(1.0), update: wdU(t => ({ lat: 22, lon: 80, india: 1, warm: seg(t, A('ocean', 4), A('ocean', 4) + 3) * 0.7, atmoWarm: seg(t, A('ocean', 4), A('ocean', 4) + 3) * 0.6 })) });
  // cold waves
  const cold = 'saturate(0.7) brightness(0.9) contrast(1.06) hue-rotate(-8deg)';
  add(S('coldwave'), 'him', cam.himAir, { ...dis(1.2), grade: cold, update: hi(() => ({ snow: 1, clouds: 0.9, snowing: 1, wind: 0.2 })) });
  add(A('coldwave', 1) - 0.3, 'him', cam.himPlain, { ...dis(1.0), grade: cold, update: hi(t => ({ snow: 1, clouds: 0.7, snowing: 1 - seg(t, A('coldwave', 1) + 4, Bn('coldwave', 1)) * 0.6, wind: 0 })) });
  add(A('coldwave', 2) - 0.3, 'him', cam.himWind, { ...dis(1.0), grade: cold, update: hi(() => ({ snow: 0.8, clouds: 0.4, snowing: 0.35, wind: 0 })) });
  // fog
  const rd = (o) => (t) => Object.assign(road.ctl, { fog: 0.07, truck: seg(t, S('fog'), END('fog')), sun: 0.5 }, o(t));
  add(S('fog'), 'road', cam.roadLow, { ...dis(1.2), update: rd(() => ({})) });
  add(A('fog', 1) - 0.3, 'road', cam.roadField, { ...dis(1.0), update: rd(() => ({ fog: 0.08 })) });
  add(A('fog', 2) - 0.3, 'road', cam.roadLow, { ...dis(1.0), grade: 'brightness(0.55) saturate(0.7)', update: rd(() => ({})) });
  add(A('fog', 3) - 0.3, 'road', cam.roadField, { ...dis(1.0), update: rd(() => ({ fog: 0.09, sun: 0.25 })) });
  add(A('fog', 5) - 0.3, 'road', cam.roadLow, { ...dis(1.0), update: rd(() => ({ fog: 0.06 })) });
  // life
  add(S('life'), 'dawn', cam.dawnFire, { ...dis(1.2), grade: sepia });
  add(A('life', 2) - 0.3, 'city', cam.cityStreet, { ...dis(1.0), update: ci(() => ({ heat: 0.2 })) });
  add(A('life', 3) - 0.3, 'city', cam.cityAir, { ...dis(1.0), update: ci(() => ({ heat: 0.3 })) });
  // future
  add(S('future'), 'globe', cam.globeL(15, 12.5), { ...dis(1.2), update: wdU(t => ({ lat: 22, lon: 78, india: 1, warm: seg(t, A('future', 1), A('future', 1) + 6), atmoWarm: seg(t, A('future', 1), A('future', 1) + 6) })) });
  add(A('future', 3) - 0.3, 'city', cam.cityAir2, { ...dis(1.2), update: ci(t => ({ day: 1, green: ease.io(seg(t, A('future', 3) + 0.5, Bn('future', 3))) })) });
  // outro
  add(S('outro'), 'dawn', cam.dawnHigh, { ...dis(1.4), update: (t) => { dawn.ctl.fog = 0.04; dawn.ctl.sunUp = seg(t, S('outro'), D) * 0.8; } });
  add(A('outro', 2) - 0.3, 'dawn', cam.dawnFire2, { ...dis(1.2), update: () => { dawn.ctl.fog = 0.04; } });
  add(TL.endScreen - 0.6, 'dawn', cam.dawnEnd, { ...dis(1.6), update: (t) => { dawn.ctl.fog = 0.045; dawn.ctl.sunUp = 0.8; } });

  let curSet = 'dawn';
  plan.sort((a, b) => a.at - b.at);
  const shots = plan.map((s, i) => {
    const next = i + 1 < plan.length ? plan[i + 1].at : D;
    const u = s.update;
    return { set: s.set, dur: next - s.at, cam: s.cam, in: i ? s.in : undefined, grade: s.grade || G, update: (t) => { curSet = s.set; u && u(t); } };
  });

  // ---------------------------------------------------------------- 3D -> screen for labels on the globe
  const v3 = new THREE.Vector3();
  function proj(o) {
    o.getWorldPosition(v3); const facing = v3.dot(stage.camera.position) > 5 * 5 * 0.35;
    const n = v3.clone().project(stage.camera); return { x: (n.x + 1) / 2 * F.W, y: (1 - n.y) / 2 * F.H, ok: facing };
  }
  const gpin = (t, a, b, o, s, opt) => { if (curSet !== 'globe') return; const p = proj(o); if (!p.ok) return; F.pin(GC, F.vis(t, a, b, 0.5, 0.5), p.x, p.y, s, opt); };

  // ---------------------------------------------------------------- graphics over the picture
  let GC = null;
  function overlay(g, t) {
    GC = g;
    // open
    F.lowerThird(g, t, A('open', 0), Bn('open', 1) + 1.5, '8 जनवरी 2006', 'दिल्ली · सुबह');
    F.thermo(g, t, A('open', 1) - 0.3, Bn('open', 2), { x: 1580, y: 200, h: 420, from: 12, to: 0.2, ta: A('open', 1), tb: A('open', 1) + 4, min: 0, max: 15, step: 5 });
    F.source(g, t, A('open', 1), Bn('open', 2), 'IMD (Safdarjung) via news reports');
    F.mainTitle(g, t, CH.open.titleAt, 6.0);
    // chapter cards
    TL.chapters.forEach(c => { if (c.card) F.chapterCard(g, t, c.cardAt, c.card[0], c.card[1]); });
    // memory -> data sources
    F.chips(g, t, A('memory', 3), END('memory') + 0.6, ['IMD', 'Ministry of Earth Sciences', 'Copernicus · WMO', 'NASA'], F.H * 0.74);
    gpin(t, A('data', 0) + 1, Bn('data', 1), mk.india, 'भारत', { color: F.C.warm, dx: 100, dy: -90 });
    // data
    F.stat(g, t, A('data', 0) + 0.3, Bn('data', 1) + 0.3, { x: 150, y: 260, w: 760, kicker: '1901 से 2018 तक', from: 0, to: 0.7, prefix: '+', suffix: '°C', label: 'भारत के औसत तापमान में बढ़ोतरी', color: F.C.warm });
    F.source(g, t, A('data', 0), Bn('data', 1), 'MoES, Assessment of Climate Change over the Indian Region (2020)');
    F.bars(g, t, A('data', 2), Bn('data', 2) + 0.4, { x: 1000, y: 160, w: 760, h: 620, title: 'भारत के सबसे गर्म साल', sub: 'औसत तापमान, 1991–2020 के normal से ऊपर', max: 0.8, items: [{ label: '2016', value: 0.54, valueText: '+0.54°C', color: '#ff9a4a' }, { label: '2024', value: 0.65, valueText: '+0.65°C', color: '#ff5f3d' }] });
    F.source(g, t, A('data', 2), Bn('data', 2), 'IMD Annual Climate Summary 2024');
    F.stat(g, t, A('data', 3) + 0.2, Bn('data', 3) + 0.3, { x: 150, y: 260, w: 820, kicker: 'February 2025 · 1901 के बाद सबसे गर्म February', from: 0, to: 1.34, dec: 2, prefix: '+', suffix: '°C', label: 'normal से ज़्यादा (भारत का औसत तापमान)', color: F.C.hot });
    F.source(g, t, A('data', 3), Bn('data', 3), 'IMD Monthly Climate Summary, February 2025');
    F.stat(g, t, A('data', 4) + 0.2, Bn('data', 5) + 0.3, { x: 1000, y: 260, w: 760, kicker: '2024 · रातें (minimum temperature)', from: 0, to: 0.9, prefix: '+', suffix: '°C', label: 'normal से ऊपर: सबसे बड़ा बदलाव रातों में', color: F.C.ice });
    F.source(g, t, A('data', 4), Bn('data', 4), 'IMD Annual Climate Summary 2024');
    F.bigText(g, t, A('data', 6) + 1.5, END('data') + 0.5, 'क्यों?', { px: 200, y: F.H * 0.5, color: F.C.ice });
    // global
    gpin(t, A('global', 1) + 1, Bn('global', 1), mk.pac, 'CO₂ और दूसरी gases', { color: F.C.text, dx: -80, dy: -90 });
    F.stat(g, t, A('global', 3) + 0.3, Bn('global', 3) + 0.4, { x: 130, y: 250, w: 720, kicker: '2024 · पूरी दुनिया का औसत', from: 0, to: 1.6, dec: 2, prefix: '+', suffix: '°C', label: '1850–1900 (औद्योगिक दौर से पहले) के मुक़ाबले: पहली बार 1.5°C के पार', color: F.C.hot });
    F.source(g, t, A('global', 3), Bn('global', 3), 'Copernicus (C3S) Global Climate Highlights 2024; WMO: 1.55 ± 0.13°C');
    gpin(t, A('global', 4) + 1, END('global'), mk.india, 'भारत', { color: F.C.warm, dx: 90, dy: -80 });
    // city
    F.bigText(g, t, A('city', 3), Bn('city', 3) + 1.2, 'Urban Heat Island', { px: 96, y: F.H * 0.2, color: F.C.warm, sub: 'शहर = गर्मी का टापू' });
    F.stat(g, t, A('city', 4) + 0.2, Bn('city', 4) + 0.3, { x: 130, y: 230, w: 760, kicker: 'Nov–Dec की रातें · satellite data', textNum: '4–7°C', label: 'central Delhi की ज़मीन आसपास के गाँवों से ज़्यादा गर्म', color: F.C.hot });
    F.source(g, t, A('city', 4), Bn('city', 4), 'MODIS satellite study of Delhi (2007–2010 data), land surface temperature');
    F.bars(g, t, A('city', 5), Bn('city', 5) + 0.5, { x: 1060, y: 170, w: 720, h: 600, title: 'रात में कितना ठंडा होता है', sub: 'ज़मीन का तापमान कितना गिरता है', max: 14, items: [{ label: 'बाहरी इलाक़े', value: 12.2, valueText: '12.2°C', color: F.C.ice }, { label: 'शहर का बीच', value: 8.5, valueText: '8.5°C', color: F.C.hot }] });
    F.source(g, t, A('city', 5), Bn('city', 5), 'Centre for Science and Environment (CSE), Delhi analysis');
    // western disturbances
    gpin(t, A('wd', 2), A('wd', 3), mk.med, 'Mediterranean Sea', { color: F.C.ice, dx: -100, dy: -80 });
    gpin(t, A('wd', 2) + 3.5, A('wd', 3), mk.him, 'Himalaya', { color: F.C.ice, dx: 80, dy: -90 });
    F.bigText(g, t, A('wd', 1) + 0.3, Bn('wd', 1) + 0.6, 'Western Disturbances', { px: 84, y: F.H * 0.16, color: F.C.ice, sub: 'पश्चिम से आने वाले मौसमी तूफ़ान' });
    F.stat(g, t, A('wd', 4) + 0.2, Bn('wd', 4) + 0.3, { x: 130, y: 220, w: 760, kicker: '1980 से 2019 तक · 39 सर्दियाँ', from: 0, to: -43, dec: 0, suffix: '%', label: 'ताक़तवर और extreme Western Disturbances', color: F.C.ice });
    F.source(g, t, A('wd', 4), Bn('wd', 4), 'WD study (2023), reported by Dialogue Earth');
    F.stat(g, t, A('wd', 5) + 0.2, Bn('wd', 5) + 0.6, { x: 130, y: 220, w: 760, kicker: 'December 2023 · Jammu-Kashmir और Ladakh', from: 0, to: -79, dec: 0, suffix: '%', label: 'normal से कम बारिश और बर्फ़', color: F.C.ice });
    F.source(g, t, A('wd', 5), Bn('wd', 5), 'IMD, via Dialogue Earth');
    // ocean
    gpin(t, A('ocean', 1) + 2, A('ocean', 2) - 0.2, mk.nina, 'La Niña: ठंडा Pacific', { color: F.C.ice, dx: 80, dy: -100 });
    gpin(t, A('ocean', 2) + 6, Bn('ocean', 2), mk.sib, 'Siberia की ठंडी हवा', { color: F.C.ice, dx: 90, dy: -60 });
    gpin(t, A('ocean', 2) + 8, Bn('ocean', 2), mk.india, 'उत्तर भारत', { color: F.C.warm, dx: -110, dy: 90 });
    F.source(g, t, A('ocean', 2), Bn('ocean', 2), 'IMD Met Monograph (cold waves & La Niña years)');
    // cold waves
    F.bigText(g, t, A('coldwave', 0) + 0.3, Bn('coldwave', 0) + 0.3, 'Cold Wave Days', { px: 110, y: F.H * 0.42, color: F.C.ice, sub: 'क्या कम हुए?', scrim: 0.62 });
    F.stat(g, t, A('coldwave', 1) + 0.3, Bn('coldwave', 1) + 0.3, { x: 560, y: 300, w: 800, kicker: '1971–2020 · IMD के 86 stations', from: 0, to: -0.62, dec: 2, suffix: ' दिन', label: 'हर दशक में cold wave days का औसत बदलाव', color: F.C.ice });
    F.source(g, t, A('coldwave', 1), Bn('coldwave', 1), 'IMD, Climatology & trends of cold waves (1971–2020)');
    F.diverging(g, t, A('coldwave', 2), END('coldwave') + 0.4, { x: 420, y: 170, w: 1080, h: 620, title: 'इलाक़े के हिसाब से', sub: 'Cold wave days का बदलाव, 1951–2021', unit: 'दिन / दशक', max: 1.4, items: [{ label: 'Punjab', value: -1.3, dec: 1 }, { label: 'West Rajasthan', value: -1.3, dec: 1 }, { label: 'Bihar', value: 0.16, at: A('coldwave', 3) }, { label: 'Odisha', value: 0.2, dec: 1, at: A('coldwave', 3) }] });
    F.source(g, t, A('coldwave', 2), END('coldwave'), 'Cold wave study on IMD data, 1951–2021 (2025)');
    // fog
    F.source(g, t, A('fog', 1), Bn('fog', 1), 'NASA Earth Observatory (satellite fog studies, Indo-Gangetic Plain)');
    F.fogDiagram(g, t, A('fog', 2) + 0.2, Bn('fog', 2) + 0.4, A('fog', 2) + (Bn('fog', 2) - A('fog', 2)) * 0.5);
    F.lowerThird(g, t, A('fog', 3), Bn('fog', 4) + 0.4, 'January 2024', 'दिल्ली (Safdarjung)');
    F.stat(g, t, A('fog', 3) + 0.4, Bn('fog', 4) + 0.4, { x: 130, y: 330, w: 600, kicker: '4 Jan · maximum', from: 20, to: 12.5, dec: 1, suffix: '°C', label: '\'Severe cold day\'', color: F.C.ice });
    F.stat(g, t, A('fog', 4) + 0.2, Bn('fog', 4) + 0.4, { x: 1190, y: 330, w: 600, kicker: '12 Jan · minimum', from: 10, to: 3.9, dec: 1, suffix: '°C', label: '5 साल में सबसे कम · visibility 0', color: F.C.ice });
    F.source(g, t, A('fog', 3), Bn('fog', 4), 'IMD readings, via Hindustan Times / Business Today');
    // life
    F.memoryFrame(g, t, S('life') + 0.6, A('life', 2), '2006');
    F.thenNow(g, t, A('life', 1), Bn('life', 2) + 0.5, ['ज़्यादा समय बाहर', 'खुले आँगन', 'heater कम'], ['बंद कमरे', 'गाड़ियाँ', 'offices'], A('life', 2));
    // future
    F.stat(g, t, A('future', 1) + 0.3, Bn('future', 1) + 0.3, { x: 130, y: 230, w: 780, kicker: '2100 तक · अगर emissions बहुत ज़्यादा रहे', from: 0, to: 4.4, prefix: '+', suffix: '°C', label: 'भारत का औसत तापमान (1976–2005 के मुक़ाबले)', color: F.C.hot });
    F.stat(g, t, A('future', 2), Bn('future', 2) + 0.3, { x: 130, y: 230, w: 780, kicker: 'सदी के आख़िर तक', textNum: '3–4×', label: 'Heat waves की frequency', color: F.C.hot });
    F.source(g, t, A('future', 1), Bn('future', 2), 'MoES, Assessment of Climate Change over the Indian Region (2020)');
    // outro
    F.checklist(g, t, A('outro', 0) + 0.8, A('outro', 2), ['धरती गर्म हुई', 'शहर गर्म हुए', 'पहाड़ों की ठंडी हवा कमज़ोर', 'हमारी ज़िंदगी बदली'], 1.4);
    F.cta(g, t, A('outro', 2), A('outro', 3), TL.endScreen + 0.4);
    F.endScreen(g, t, TL.endScreen, D, 'Instagram · @anshul_rathaur47');
    // narration as subtitles
    // cinematic bars on the story (lane) scenes, as in the GPS documentary
    const story = [[0, END('open')], [S('memory'), A('memory', 2) - 0.4], [S('life'), A('life', 2) - 0.3], [S('outro'), TL.endScreen]];
    F.letterbox(g, Math.max(...story.map(([a, b]) => F.vis(t, a, b, 1.0, 1.0))));
    F.subtitles(g, t, subs);
  }

  return { sets, shots, overlay, design: [], designTitle: TL.title, finish: { grain: 0.035, vignette: 0.28, fadeIn: 1.2, fadeOut: 2.0 } };
}

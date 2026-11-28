// Instagram reel (9:16): "Claude for Open Source" offer, voiced by the user's own audio.
// One long meadow with six stations; the camera whips from station to station on the voice's sentence breaks.
// The world runs on global t; cameras run on shot-local time.
import { THREE, toon, glowMat, mesh, group, outline, sunlight, skyGradient, scatter, tree, rock, cloud, grass, makeCharacter,
  keys, seg, ease, lerp, clamp, wobble, VIDEO } from './kit.js';
import CAPS from './captions.json';

const INK = '#2a2230', GOLD = '#ffd23f', RED = '#e4572e', BLUE = '#35508a', CREAM = '#fffaf0', GREEN = '#3fa55b';

// ---------------------------------------------------------------- text labels that live in the 3D world
// Drawn lazily on first use, after the fonts have loaded.
const LABELS = [];
function label(text, { w = 1.4, color = INK, bg = CREAM, size = 120, pad = 36, radius = 0.5, stroke = INK } = {}) {
  const c = document.createElement('canvas');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, toneMapped: false, transparent: true, depthWrite: false });
  const s = new THREE.Sprite(mat); s.renderOrder = 10;
  s.draw = () => {
    const g = c.getContext('2d'); g.font = `800 ${size}px Cap, sans-serif`;
    const tw = g.measureText(text).width; c.width = Math.ceil(tw + pad * 2); c.height = Math.ceil(size * 1.45 + pad);
    g.font = `800 ${size}px Cap, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (bg) { const r = c.height * radius; g.fillStyle = bg; g.strokeStyle = stroke; g.lineWidth = 10;
      g.beginPath(); g.roundRect(5, 5, c.width - 10, c.height - 10, r); g.fill(); if (stroke) g.stroke(); }
    g.fillStyle = color; g.fillText(text, c.width / 2, c.height / 2 + size * 0.08);
    tex.needsUpdate = true; s.scale.set(w, w * c.height / c.width, 1); s.baseScale = s.scale.clone();
  };
  LABELS.push(s); return s;
}
let labelsDrawn = false;
const drawLabels = () => { if (!labelsDrawn) { LABELS.forEach(l => l.draw()); labelsDrawn = true; } };
const pop = (obj, k, base = 1) => { const v = Math.max(1e-4, ease.back(clamp(k)) * base); obj.scale.setScalar(v); obj.visible = k > 0.001; };
const popSprite = (s, k) => { const b = s.baseScale || new THREE.Vector3(1, 1, 1), v = Math.max(1e-4, ease.back(clamp(k))); s.scale.set(b.x * v, b.y * v, 1); s.visible = k > 0.001; };

// ---------------------------------------------------------------- builders for this video
const ol = m => outline(m, 0.018);
function giftBox() {
  const red = toon(RED, 3), gold = toon(GOLD, 3);
  const base = group(ol(mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), red, { pos: [0, 0.4, 0] })),
    mesh(new THREE.BoxGeometry(0.2, 0.81, 1.12), gold, { pos: [0, 0.4, 0] }), mesh(new THREE.BoxGeometry(1.12, 0.81, 0.2), gold, { pos: [0, 0.4, 0] }));
  const lid = group(ol(mesh(new THREE.BoxGeometry(1.22, 0.24, 1.22), red, { pos: [0, 0.12, 0] })),
    mesh(new THREE.BoxGeometry(0.2, 0.25, 1.24), gold, { pos: [0, 0.12, 0] }), mesh(new THREE.BoxGeometry(1.24, 0.25, 0.2), gold, { pos: [0, 0.12, 0] }),
    mesh(new THREE.TorusGeometry(0.16, 0.06, 8, 20), gold, { pos: [-0.14, 0.3, 0], rot: [0, 0, 0.5] }),
    mesh(new THREE.TorusGeometry(0.16, 0.06, 8, 20), gold, { pos: [0.14, 0.3, 0], rot: [0, 0, -0.5] }));
  lid.position.y = 0.8; base.add(lid); base.lid = lid; return base;
}
function crown() {
  const gold = toon(GOLD, 3), gem = toon(RED, 3);
  const g = group(ol(mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.28, 24, 1, true), gold, { pos: [0, 0.14, 0] })));
  g.children[0].material = toon(GOLD, 3, { side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    g.add(ol(mesh(new THREE.ConeGeometry(0.1, 0.3, 8), gold, { pos: [Math.sin(a) * 0.38, 0.42, Math.cos(a) * 0.38] })));
    g.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), gem, { pos: [Math.sin(a) * 0.4, 0.14, Math.cos(a) * 0.4] }));
  }
  return g;
}
function hourglass() {
  const wood = toon('#a0683a', 3), sand = toon('#e2c98f', 3), glass = new THREE.MeshToonMaterial({ color: '#cfe6f2', transparent: true, opacity: 0.45 });
  const g = group(ol(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 20), wood, { pos: [0, 0.05, 0] })),
    ol(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 20), wood, { pos: [0, 1.25, 0] })),
    mesh(new THREE.ConeGeometry(0.34, 0.55, 20), glass, { pos: [0, 0.38, 0], rot: [Math.PI, 0, 0], shadow: false }),
    mesh(new THREE.ConeGeometry(0.34, 0.55, 20), glass, { pos: [0, 0.92, 0], shadow: false }),
    mesh(new THREE.ConeGeometry(0.26, 0.28, 20), sand, { pos: [0, 0.24, 0] }),
    mesh(new THREE.ConeGeometry(0.16, 0.2, 20), sand, { pos: [0, 0.76, 0], rot: [Math.PI, 0, 0] }));
  for (const a of [0.8, 2.9, 5]) g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8), wood, { pos: [Math.sin(a) * 0.36, 0.65, Math.cos(a) * 0.36] }));
  return g;
}
function laptop() {
  const body = toon('#9aa3b5', 3), dark = toon('#2a2f3a', 3);
  const c = document.createElement('canvas'); c.width = 512; c.height = 330;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const g = group(ol(mesh(new THREE.BoxGeometry(1.5, 0.07, 1.0), body, { pos: [0, 0.035, 0] })),
    mesh(new THREE.BoxGeometry(1.3, 0.01, 0.55), dark, { pos: [0, 0.075, 0.12] }));
  const lidG = group(ol(mesh(new THREE.BoxGeometry(1.5, 0.98, 0.06), body, { pos: [0, 0.49, 0] })),
    mesh(new THREE.PlaneGeometry(1.36, 0.86), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), { pos: [0, 0.49, 0.032], shadow: false }));
  lidG.position.set(0, 0.07, -0.48); g.add(lidG); g.lid = lidG;
  g.drawScreen = (k) => { // code lines typing in, then the open-source brackets
    const x = c.getContext('2d'); x.fillStyle = '#1e2433'; x.fillRect(0, 0, 512, 330);
    const cols = ['#ffd23f', '#7fd1ff', '#ff8a65', '#9be37a'];
    for (let i = 0; i < 7; i++) { const w = (0.3 + ((i * 37) % 50) / 100) * 300 * clamp(k * 7 - i); x.fillStyle = cols[i % 4]; x.fillRect(30 + (i % 3) * 18, 28 + i * 26, w, 12); }
    x.font = '800 120px Cap, sans-serif'; x.textAlign = 'center'; x.fillStyle = '#fffaf0'; x.globalAlpha = clamp(k * 3 - 1.4); x.fillText('</>', 360, 250); x.globalAlpha = 1;
    tex.needsUpdate = true;
  };
  return g;
}
function clipboard() {
  const board = toon('#c98b4e', 3), paper = toon('#fffaf0', 3), line = toon('#9aa3b5', 3), tick = toon(GREEN, 3);
  const g = group(ol(mesh(new THREE.BoxGeometry(0.95, 1.25, 0.05), board, { pos: [0, 0.62, 0] })),
    mesh(new THREE.BoxGeometry(0.8, 1.05, 0.02), paper, { pos: [0, 0.58, 0.035] }),
    ol(mesh(new THREE.BoxGeometry(0.4, 0.1, 0.08), toon('#9aa3b5', 3), { pos: [0, 1.22, 0.04] })));
  g.ticks = [];
  for (let i = 0; i < 3; i++) {
    const y = 0.92 - i * 0.3;
    g.add(mesh(new THREE.BoxGeometry(0.42, 0.05, 0.01), line, { pos: [0.12, y, 0.05] }));
    g.add(mesh(new THREE.BoxGeometry(0.14, 0.14, 0.01), line, { pos: [-0.24, y, 0.05] }));
    const tk = group(mesh(new THREE.BoxGeometry(0.06, 0.16, 0.03), tick, { pos: [-0.03, 0, 0], rot: [0, 0, 0.7] }),
      mesh(new THREE.BoxGeometry(0.06, 0.28, 0.03), tick, { pos: [0.05, 0.05, 0], rot: [0, 0, -0.6] }));
    tk.position.set(-0.24, y, 0.08); g.add(tk); g.ticks.push(tk);
  }
  return g;
}
const coin = () => { const m = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 24), toon(GOLD, 3)); return ol(m); };
function bubble() {
  const white = toon('#ffffff', 3);
  const g = group(ol(mesh(new THREE.CapsuleGeometry(0.5, 1.3, 8, 24), white, { pos: [0, 0, 0], rot: [0, 0, Math.PI / 2] })),
    ol(mesh(new THREE.ConeGeometry(0.18, 0.4, 12), white, { pos: [-0.55, -0.5, 0], rot: [0, 0, 0.5] })));
  g.children[0].scale.set(1, 1, 0.45); return g;
}
function heart() {
  const s = new THREE.Shape(); s.moveTo(0, -0.35); s.bezierCurveTo(-0.6, 0.05, -0.35, 0.5, 0, 0.22); s.bezierCurveTo(0.35, 0.5, 0.6, 0.05, 0, -0.35);
  return ol(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3 }), toon(RED, 3)));
}

// ---------------------------------------------------------------- the story
export function buildStory(stage, B) {
  const cue = B.cues, D = B.duration;
  const SX = [0, 10, 20, 30, 40, 50];           // station centres along x
  const scene = new THREE.Scene();
  skyGradient(scene, [[0, '#7fb6e8'], [0.55, '#cfe6f2'], [1, '#f6e7c8']]);
  scene.fog = new THREE.Fog('#e9eadb', 16, 48);
  sunlight(scene, { sun: '#fff0d2', sky: '#cfe3ff', ground: '#7d9a52', intensity: 2.8, ambient: 1.3, dir: [-6, 9, 6], area: 8 });
  scene.add(mesh(new THREE.PlaneGeometry(140, 80), toon('#8cc263', 3), { pos: [25, 0, 0], rot: [-Math.PI / 2, 0, 0] }));
  scene.add(scatter(3, 50, r => tree(r), [-15, 65], [-20, -6]));
  scene.add(scatter(9, 30, r => rock(r, { size: lerp(0.12, 0.3, r()) }), [-6, 56], [-3, 3], (x, z) => Math.abs(z) < 1.6 || SX.some(s => Math.abs(x - s) < 2.2)));
  const blades = grass(4, 5500, [-4, 54], [-1.5, 4.5]); scene.add(blades);
  const clouds = scatter(8, 12, r => cloud(r, { scale: lerp(1, 1.8, r()) }), [-20, 70], [-38, -28]); clouds.position.y = 11; scene.add(clouds);
  const shadowFollow = x => { const l = scene.children.find(o => o.isDirectionalLight); if (l) { l.position.set(x - 6, 9, 6); l.target.position.set(x, 0, 0); l.target.updateMatrixWorld(); } };

  const cast = {
    kid: () => makeCharacter({ shirt: BLUE, pants: '#2a3550', hair: '#2b1d16', skin: '#c98f62' }),
    gift: giftBox, crown, hourglass, laptop, clipboard, coin, bubble, heart,
  };
  const kid = cast.kid(); scene.add(kid.root);

  // station 1: gift box + crown
  const gift = cast.gift(); gift.position.set(SX[0] - 0.7, 0, 0); scene.add(gift);
  const cr = cast.crown(); scene.add(cr);
  const lblUltra = label('ULTRA', { w: 1.1, bg: GOLD }); scene.add(lblUltra);
  const lblFree = label('6 महीने FREE', { w: 2.4, bg: RED, color: CREAM }); lblFree.position.set(SX[0], 3.45, 0); scene.add(lblFree);
  // station 2: Pro bar vs 10x bar, hourglass
  const barPro = mesh(new THREE.BoxGeometry(0.55, 1, 0.55), toon('#9aa3b5', 3)); ol(barPro); barPro.position.set(SX[1] - 1.35, 0, 0); scene.add(barPro);
  const barBig = mesh(new THREE.BoxGeometry(0.55, 1, 0.55), toon(GOLD, 3)); ol(barBig); barBig.position.set(SX[1] - 0.6, 0, 0); scene.add(barBig);
  [barPro, barBig].forEach(b => b.geometry.translate(0, 0.5, 0));
  const lblPro = label('Pro', { w: 0.62 }), lbl10 = label('10×', { w: 0.8, bg: GOLD });
  scene.add(lblPro, lbl10);
  const hg = cast.hourglass(); hg.position.set(SX[1] + 0.45, 0, 0.3); hg.scale.setScalar(0.85); scene.add(hg);
  const lbl5 = label('5 घंटे limit', { w: 1.25 }); lbl5.position.set(SX[1] + 0.45, 1.5, 0.4); scene.add(lbl5);
  const lblGone = label('खत्म!', { w: 1.0, bg: RED, color: CREAM }); lblGone.position.set(SX[1] + 0.45, 0.75, 0.6); scene.add(lblGone);
  // station 3: laptop + form
  const lap = cast.laptop(); lap.position.set(SX[2] - 0.95, 0.0, 0.2); lap.rotation.y = 0.25; scene.add(lap);
  const desk = mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.5, 24), toon('#c98b4e', 3)); desk.position.set(SX[2] - 0.95, 0.25, 0.2); ol(desk); scene.add(desk);
  lap.position.y = 0.5;
  const clip = cast.clipboard(); clip.position.set(SX[2] + 0.45, 0.15, 0.5); clip.rotation.y = -0.3; scene.add(clip);
  const lblOS = label('Claude for Open Source', { w: 2.9, bg: CREAM, size: 110 }); lblOS.position.set(SX[2], 3.2, 0); scene.add(lblOS);
  const lblForm = label('Form', { w: 0.8, bg: GREEN, color: CREAM }); lblForm.position.set(SX[2] + 0.45, 1.75, 0.5); scene.add(lblForm);
  // station 4: coins
  const stacks = [];
  for (let s = 0; s < 6; s++) {
    const st = new THREE.Group(); st.position.set(SX[3] - 1.25 + (s % 3) * 0.6, 0, s < 3 ? -0.35 : 0.35);
    for (let i = 0; i < 6; i++) { const c = cast.coin(); c.position.y = 0.035 + i * 0.075; c.rotation.y = i * 0.7; st.add(c); }
    scene.add(st); stacks.push(st);
  }
  const lbl200 = label('$200 / महीना', { w: 1.7 }); lbl200.position.set(SX[3] - 0.65, 1.2, 0.3); scene.add(lbl200);
  const lbl1200 = label('6 × $200 = $1,200', { w: 2.5, bg: GOLD }); lbl1200.position.set(SX[3], 2.6, 0); scene.add(lbl1200);
  const lblZero = label('$0', { w: 1.5, bg: GREEN, color: CREAM, size: 160 }); lblZero.position.set(SX[3] - 0.35, 1.45, 0.9); scene.add(lblZero);
  // station 5: three steps + guide
  const stepMat = [toon('#ffd23f', 3), toon('#ff9f43', 3), toon(RED, 3)];
  const stepsG = new THREE.Group(); stepsG.position.set(SX[4] - 0.9, 0, 0); scene.add(stepsG);
  const stepNums = [];
  for (let i = 0; i < 3; i++) {
    const h = 0.35 * (i + 1); const b = ol(mesh(new THREE.BoxGeometry(0.7, h, 0.9), stepMat[i], { pos: [i * 0.7, h / 2, 0] })); stepsG.add(b);
    const n = label(String(i + 1), { w: 0.38, bg: CREAM, radius: 0.5 }); n.position.set(SX[4] - 0.9 + i * 0.7, h / 2, 0.5); scene.add(n); stepNums.push(n);
  }
  const lblGuide = label('Link + Guide', { w: 1.8, bg: BLUE, color: CREAM }); lblGuide.position.set(SX[4], 3.25, 0); scene.add(lblGuide);
  // station 6: comment bubble, heart, follow
  const bub = cast.bubble(); bub.position.set(SX[5] - 0.3, 2.3, 0); scene.add(bub);
  const lblC = label('Claude', { w: 1.35, bg: null, color: INK, size: 150 }); lblC.position.set(SX[5] - 0.3, 2.3, 0.35); scene.add(lblC);
  const lblCm = label('Comment', { w: 1.1, bg: BLUE, color: CREAM }); lblCm.position.set(SX[5] - 0.9, 3.1, 0.3); scene.add(lblCm);
  const ht = cast.heart(); ht.position.set(SX[5] + 1.35, 1.8, 0.4); scene.add(ht);
  const lblF = label('+ Follow', { w: 1.5, bg: RED, color: CREAM }); lblF.position.set(SX[5] - 0.6, 0.9, 0.9); scene.add(lblF);
  const lblDM = label('DM', { w: 0.7, bg: GOLD }); lblDM.position.set(SX[5] + 1.2, 3.1, 0.3); scene.add(lblDM);

  // kid's spot at each station: beside the main object, facing a little toward camera
  const kidAt = [[SX[0] + 1.0, 0.5], [SX[1] + 1.4, 0.7], [SX[2] + 1.45, 0.7], [SX[3] + 1.2, 0.4], [SX[4] - 1.6, 0.1], [SX[5] + 0.75, 0.25]];
  const station = t => { const st = [0, cue.bars, cue.program, cue.price, cue.steps, cue.comment]; let i = 0; st.forEach((a, k) => { if (t >= a + 0.18) i = k; }); return i; };

  function world(t) {
    drawLabels();
    blades.sway(t); clouds.position.x = t * 0.25;
    const si = station(t); shadowFollow(SX[si]);
    // ---- 1: lid pops, crown rises with ULTRA
    const lidK = seg(t, cue['lid-pop'] - 0.25, cue['lid-pop'] + 0.35);
    gift.lid.position.y = 0.8 + keys(t, [[cue['lid-pop'] - 0.25, 0], [cue['lid-pop'] + 0.1, 0.55, 'out'], [cue['lid-pop'] + 0.45, -0.68, 'in']]);
    gift.lid.position.x = keys(t, [[cue['lid-pop'] - 0.25, 0], [cue['lid-pop'] + 0.45, -0.95, 'out']]);
    gift.lid.rotation.z = keys(t, [[cue['lid-pop'] - 0.25, 0], [cue['lid-pop'] + 0.45, 1.25, 'out']]);
    const crK = seg(t, cue['lid-pop'], cue['lid-pop'] + 0.7);
    cr.position.set(SX[0] - 0.7, 0.6 + ease.back(crK) * 1.15 + Math.sin(t * 2.2) * 0.05 * crK, 0); cr.rotation.y = t * 1.2; pop(cr, crK * 1.2 > 1 ? 1 : crK * 1.2);
    lblUltra.position.set(SX[0] - 0.7, cr.position.y + 0.8, 0.2); popSprite(lblUltra, seg(t, cue['lid-pop'] + 0.3, cue['lid-pop'] + 0.6));
    popSprite(lblFree, seg(t, cue.free, cue.free + 0.35));
    // ---- 2: bars and hourglass
    const proK = seg(t, cue.bars + 0.2, cue.bars + 0.6), bigK = seg(t, cue['bar-grow'], cue['bar-grow'] + 1.3);
    barPro.scale.set(1, Math.max(1e-3, 0.28 * ease.out(proK)), 1);
    barBig.scale.set(1, Math.max(1e-3, lerp(0.28 * ease.out(proK), 2.8, ease.out(bigK))), 1);
    lblPro.position.set(barPro.position.x, barPro.scale.y + 0.25, 0.35); popSprite(lblPro, proK);
    lbl10.position.set(barBig.position.x, barBig.scale.y + 0.28, 0.35); popSprite(lbl10, seg(t, cue['bar-grow'] + 1.0, cue['bar-grow'] + 1.35));
    const hgIn = seg(t, cue.bars + 1.6, cue.bars + 2.0), hgOut = seg(t, cue['limit-gone'], cue['limit-gone'] + 0.3);
    pop(hg, hgIn * (1 - hgOut), 0.85); hg.rotation.z = Math.sin(t * 9) * 0.06 * seg(t, cue['limit-gone'] - 0.5, cue['limit-gone']);
    popSprite(lbl5, hgIn * (1 - hgOut)); popSprite(lblGone, seg(t, cue['limit-gone'] + 0.1, cue['limit-gone'] + 0.4));
    // ---- 3: laptop opens, code types, form ticks
    lap.lid.rotation.x = lerp(1.45, -0.18, ease.out(seg(t, cue.program + 0.2, cue.program + 0.9)));
    lap.drawScreen(seg(t, cue.program + 0.6, cue['open-source'] + 0.6));
    popSprite(lblOS, seg(t, cue['open-source'], cue['open-source'] + 0.35));
    pop(clip, seg(t, cue['open-source'] + 1.2, cue['open-source'] + 1.6));
    clip.ticks.forEach((tk, i) => pop(tk, seg(t, cue.form + 0.2 + i * 0.4, cue.form + 0.45 + i * 0.4)));
    popSprite(lblForm, seg(t, cue.form, cue.form + 0.3));
    // ---- 4: one stack, then six, then $0
    stacks.forEach((st, s) => {
      const a = s === 0 ? cue.price + 0.3 : cue['six-months'] + 0.2 + (s - 1) * 0.3;
      st.children.forEach((c, i) => { const k = seg(t, a + i * 0.06, a + i * 0.06 + 0.25); c.visible = k > 0; c.position.y = 0.035 + i * 0.075 + (1 - ease.out(k)) * 1.2; });
      st.scale.setScalar(1 - 0.25 * ease.io(seg(t, cue.zero, cue.zero + 0.4)));
    });
    popSprite(lbl200, seg(t, cue.price + 1.0, cue.price + 1.3) * (1 - seg(t, cue['six-months'], cue['six-months'] + 0.2)));
    popSprite(lbl1200, seg(t, cue['six-months'] + 1.6, cue['six-months'] + 1.9));
    popSprite(lblZero, seg(t, cue.zero, cue.zero + 0.3));
    // ---- 5: steps rise one by one, guide card
    stepsG.children.forEach((b, i) => { const k = seg(t, cue.steps + 0.3 + i * 0.35, cue.steps + 0.6 + i * 0.35); b.scale.set(1, Math.max(1e-3, ease.back(k)), 1); b.position.y = b.geometry.parameters.height / 2 * b.scale.y; });
    stepNums.forEach((n, i) => { const h = 0.35 * (i + 1); n.position.y = h * 0.5 * Math.max(0, stepsG.children[i].scale.y) + 0.05; popSprite(n, seg(t, cue.steps + 0.6 + i * 0.35, cue.steps + 0.85 + i * 0.35)); });
    popSprite(lblGuide, seg(t, cue.guide + 0.4, cue.guide + 0.75));
    // ---- 6: bubble, Claude text, DM, follow, heart
    pop(bub, seg(t, cue.comment, cue.comment + 0.35)); bub.position.y = 2.3 + Math.sin(t * 2) * 0.04;
    popSprite(lblC, seg(t, cue.comment + 0.6, cue.comment + 0.9)); lblC.position.y = bub.position.y;
    popSprite(lblCm, seg(t, cue.comment + 0.15, cue.comment + 0.45));
    popSprite(lblDM, seg(t, cue.dm + 0.6, cue.dm + 0.9));
    popSprite(lblF, seg(t, cue.follow, cue.follow + 0.3));
    const hk = seg(t, cue.follow + 1.2, cue.follow + 1.55); pop(ht, hk, 1 + 0.08 * Math.sin(t * 8) * hk); ht.rotation.y = Math.sin(t * 1.5) * 0.4;

    // ---- the kid: stands at the current station and reacts to each beat
    const [kx, kz] = kidAt[si]; kid.root.position.set(kx, 0, kz);
    let p = { yaw: -0.35, headYaw: 0.2, blinkT: t, smile: 1 };
    if (si === 0) p = { ...p, yaw: -0.5, armsUp: ease.out(seg(t, cue['lid-pop'] + 0.1, cue['lid-pop'] + 0.5)) * (1 - seg(t, cue.free + 0.8, cue.free + 1.2)), bounce: 0.06 * ease.arc(seg(t, cue['lid-pop'], cue['lid-pop'] + 0.5)) };
    if (si === 1) p = { ...p, yaw: -0.15, headYaw: lerp(-0.5, 0.5, ease.io(seg(t, cue['bar-grow'] + 1.3, cue['limit-gone'] - 0.6))), wave: seg(t, cue['limit-gone'], cue['limit-gone'] + 0.3), waveT: t };
    if (si === 2) p = { ...p, yaw: 0.1, headYaw: t < cue.form ? -0.55 : 0.55 };
    if (si === 3) p = { ...p, yaw: -0.6, headYaw: -0.3, armsUp: ease.out(seg(t, cue.zero + 0.1, cue.zero + 0.5)), bounce: 0.06 * ease.arc(seg(t, cue.zero, cue.zero + 0.5)) };
    if (si === 4) { // hops up the steps, one per "step"
      const hop = i => seg(t, cue.climb + 0.3 + i * 0.7, cue.climb + 0.75 + i * 0.7);
      const hs = [0, 1, 2].map(hop);
      const n = hs.reduce((a, b) => a + ease.io(b), 0);
      const x0 = SX[4] - 1.6, arc = hs.reduce((a, b) => a + ease.arc(b) * 0.3, 0);
      kid.root.position.set(x0 + n * 0.7, 0.35 * n + arc, 0.1);
      p = { ...p, yaw: lerp(Math.PI / 2 - 0.6, -0.3, ease.io(seg(t, cue.climb + 2.0, cue.climb + 2.4))), walk: 0, armsUp: hs[2] >= 1 ? ease.out(seg(t, cue.climb + 2.2, cue.climb + 2.5)) : 0 };
    }
    if (si === 5) p = { ...p, yaw: -0.5, wave: seg(t, cue.comment + 0.2, cue.comment + 0.5), waveT: t };
    kid.pose(p);
  }
  const sets = { meadow: { scene, update: t => world(t) } };

  // ---------------------------------------------------------------- shots (portrait framing, vertical fov 50)
  const hand = (l, a = 0.03) => [wobble(l * 0.7, 1) * a, wobble(l * 0.6, 2) * a, 0];
  const cam = (sx, { y = 1.3, z = 7.9, look = 0.75, push = 0.4, drift = 0.12 } = {}) => (l, p) => { const h = hand(l), e = ease.io(p);
    return { pos: [sx + lerp(-drift, drift, e) + h[0], y + h[1], z - push * e], look: [sx + lerp(-drift, drift, e) * 0.5, look, 0], fov: 50 }; };
  const ends = [cue.bars, cue.program, cue.price, cue.steps, cue.comment, D];
  const starts = [0, ...ends.slice(0, -1)];
  const opts = [{}, {}, {}, {}, {}, { look: 0.95, y: 1.5 }];
  const shots = SX.map((sx, i) => ({ set: 'meadow', dur: ends[i] - starts[i], cam: cam(sx, opts[i]), ...(i ? { in: { type: 'whip', dur: 0.35, dir: 1 } } : {}) }));

  // ---------------------------------------------------------------- captions + header
  const W = VIDEO.width, H = VIDEO.height;
  function wrap(g, words, maxW) {
    const lines = [[]]; let w = 0; const sp = g.measureText(' ').width;
    for (const wd of words) { const ww = g.measureText(wd).width; if (w + ww > maxW && lines[lines.length - 1].length) { lines.push([]); w = 0; } lines[lines.length - 1].push(wd); w += ww + sp; }
    return lines;
  }
  function overlay(g, t) {
    const c = CAPS.find(c => t >= c.a && t < c.b + (c === CAPS[CAPS.length - 1] ? 0.7 : 0)); if (!c) return;
    const k = seg(t, c.a, c.a + 0.18), sc = lerp(0.82, 1, ease.back(k));
    const size = 84; g.save(); g.font = `800 ${size}px Cap, sans-serif`; g.textBaseline = 'middle';
    const words = c.text.split(' '), lines = wrap(g, words, W - 150), sp = g.measureText(' ').width, lh = size * 1.22;
    const cy = H * 0.7; g.translate(W / 2, cy); g.scale(sc, sc); g.globalAlpha = ease.out(k);
    lines.forEach((ln, li) => {
      const lw = ln.reduce((a, wd) => a + g.measureText(wd).width, 0) + sp * (ln.length - 1);
      let x = -lw / 2; const y = (li - (lines.length - 1) / 2) * lh;
      for (const wd of ln) {
        const hi = c.hi.includes(wd), ww = g.measureText(wd).width;
        g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#1a1420'; g.strokeText(wd, x, y);
        g.fillStyle = hi ? GOLD : '#ffffff'; g.fillText(wd, x, y); x += ww + sp;
      }
    });
    g.restore();
  }

  const design = [
    { name: 'The guide', note: 'Our presenter at every station.', make: () => cast.kid().root },
    { name: 'Gift + crown', note: 'Hook: the top plan comes out of the box.', make: () => { const g = cast.gift(); const c = cast.crown(); c.position.y = 1.4; g.add(c); return g; } },
    { name: 'Hourglass', note: 'The 5-hour limit that disappears.', make: () => cast.hourglass() },
    { name: 'Laptop + form', note: 'Open-source work and the sign-up form.', make: () => { const l = cast.laptop(); l.drawScreen(1); return l; } },
  ];
  return { sets, shots, overlay, design, designTitle: B.title, finish: { grain: 0.05, vignette: 0.3, fadeIn: 0.15, fadeOut: 0.5 } };
}

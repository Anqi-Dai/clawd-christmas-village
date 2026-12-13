import * as THREE from 'three';
import { P, mat, glow, rbox, mesh, at, sign, logTexture } from './palette.js';
import { ITEMS, giftBox } from './items.js';
import { buildForest as forest } from './trees.js';
import { buildBonfire, buildStage } from './campfire.js';
import { createBarista, createToasty, setAccessory } from './toasty.js';

// Deterministic random so the village looks the same every load.
let seed = 7;
export const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const rr = (a, b) => a + rand() * (b - a);

// Soft additive glow: a halo sprite around a light, and a warm pool of light on the snow below it.
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.4)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
})();
export function halo(color, size, opacity, x = 0, y = 0, z = 0) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity }));
  s.scale.set(size, size, 1); s.position.set(x, y, z); return s;
}
export function pool(color, size, opacity, x = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.06, z); m.renderOrder = 1; return m;
}

export const LAYOUT = {
  tree: new THREE.Vector3(0, 0, 0),
  cafe: new THREE.Vector3(-30, 0, -8),
  closet: new THREE.Vector3(28, 0, -6),
  booth: new THREE.Vector3(16, 0, 18),
  carousel: new THREE.Vector3(-22, 0, 22),
  lake: new THREE.Vector3(0, 0, 52), lakeR: 17,
  zipStart: new THREE.Vector3(46, 0, -34), zipEnd: new THREE.Vector3(40, 0, 30),
  bonfire: new THREE.Vector3(17, 0, -25), stage: new THREE.Vector3(17, 0, -39),
};

export function terrainY(x, z) {
  const d = Math.hypot(x, z);
  return d > 85 ? Math.min(9, Math.pow((d - 85) / 70, 2) * 7) + Math.sin(x * 0.05) * Math.cos(z * 0.06) * 1.5 * Math.min(1, (d - 85) / 20) : Math.sin(x * 0.2) * Math.cos(z * 0.17) * 0.12;
}

export function buildWorld(scene) {
  const W = { colliders: [], animated: [], twinkles: [], npcs: [], interactables: [] };
  const col = (x, z, r) => W.colliders.push({ x, z, r });

  // ---------- Ground ----------
  const groundGeo = new THREE.PlaneGeometry(640, 640, 160, 160);
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), d = Math.hypot(x, z);
    const lakeD = Math.hypot(x - LAYOUT.lake.x, z - LAYOUT.lake.z);
    let y = terrainY(x, z);
    if (lakeD < LAYOUT.lakeR + 3) y = Math.min(y, -0.15);
    pos.setY(i, y);
  }
  groundGeo.computeVertexNormals();
  const gc = [], cA = new THREE.Color(0xdfe5f0), cB = new THREE.Color(0xaebbd6);
  for (let i = 0; i < pos.count; i++) { const n = 0.5 + 0.5 * Math.sin(pos.getX(i) * 0.13 + Math.cos(pos.getZ(i) * 0.11) * 2); const c = cA.clone().lerp(cB, n * 0.6); gc.push(c.r, c.g, c.b); }
  groundGeo.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3));
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  ground.receiveShadow = true; scene.add(ground);

  // Plaza path ring
  const plaza = new THREE.Mesh(new THREE.RingGeometry(9, 13, 40).rotateX(-Math.PI / 2), mat(0xd8cfc0, { roughness: 1 }));
  plaza.position.y = 0.03; plaza.receiveShadow = true; scene.add(plaza);

  buildMountains(scene);
  buildForest(scene, W, col);
  buildBigTree(scene, W, col);
  buildCafe(scene, W, col);
  buildCloset(scene, W, col);
  buildBooth(scene, W, col);
  buildCarousel(scene, W, col);
  buildLake(scene, W);
  buildZipline(scene, W, col);
  buildHouses(scene, W, col);
  buildLampsAndLights(scene, W, col);
  buildFriends(scene, W);
  buildBonfire(scene, W, col, LAYOUT.bonfire);
  buildStage(scene, W, col, LAYOUT.stage);
  buildDetails(scene, W, col);
  return W;
}

// Broad, massive, snow-capped Colorado-style ranges: wide bases, rounded shoulders.
function buildMountains(scene) {
  const colors = { rock: new THREE.Color(0x56607a), dark: new THREE.Color(0x3c4a63), snow: new THREE.Color(P.snow), pine: new THREE.Color(0x24493d) };
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rr(-0.1, 0.1);
    const dist = rr(200, 250), radius = rr(70, 100), h = rr(55, 90);
    const geo = new THREE.IcosahedronGeometry(1, 5);
    const p = geo.attributes.position; const cols = [];
    for (let j = 0; j < p.count; j++) {
      let x = p.getX(j), y = p.getY(j), z = p.getZ(j);
      if (y < 0) y = 0;
      const ridge = 1 + 0.12 * Math.sin(x * 4 + i) * Math.cos(z * 3 + i * 2) + 0.06 * Math.sin(z * 9);
      const yy = Math.pow(y, 1.35) * ridge;
      p.setXYZ(j, x * radius * (1 + 0.15 * Math.sin(z * 5 + i)), yy * h, z * radius * 0.7);
    }
    const ng = geo.index ? geo.toNonIndexed() : geo; const np = ng.attributes.position;
    for (let j = 0; j < np.count; j += 3) {
      const yAvg = (np.getY(j) + np.getY(j + 1) + np.getY(j + 2)) / 3 / h;
      const c = yAvg > 0.62 + Math.sin(np.getX(j) * 0.05) * 0.08 ? colors.snow : yAvg > 0.3 ? colors.rock : yAvg > 0.08 ? colors.dark : colors.pine;
      for (let k = 0; k < 3; k++) cols.push(c.r, c.g, c.b);
    }
    ng.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    ng.computeVertexNormals();
    const m = new THREE.Mesh(ng, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
    m.position.set(Math.cos(a) * dist, -4, Math.sin(a) * dist);
    m.rotation.y = -a + Math.PI / 2;
    scene.add(m);
  }
}

export function pine(h = 6, snowy = true) {
  const g = new THREE.Group();
  g.add(at(mesh(new THREE.CylinderGeometry(0.2 * h / 6, 0.3 * h / 6, h * 0.2, 6), P.woodDark), 0, h * 0.1, 0));
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const r = (h / 6) * (1.7 - i * 0.35), th = h * 0.34;
    const y = h * 0.18 + i * h * 0.2;
    g.add(at(mesh(new THREE.ConeGeometry(r, th, 11), i % 2 ? P.emeraldDark : 0x1a6347), 0, y + th / 2, 0));
    if (snowy) g.add(at(mesh(new THREE.ConeGeometry(r * 0.55, th * 0.35, 11), P.snow), 0, y + th * 0.84, 0));
  }
  return g;
}

function buildForest(scene, W, col) {
  const avoid = Object.values(LAYOUT).filter(v => v.isVector3);
  const O = new THREE.Vector3();
  const paths = [LAYOUT.cafe, LAYOUT.closet, LAYOUT.booth, LAYOUT.carousel, LAYOUT.lake, LAYOUT.zipStart, LAYOUT.zipEnd, LAYOUT.bonfire].map(t => [O, t]);
  paths.push([LAYOUT.bonfire, LAYOUT.stage]);
  paths.push([LAYOUT.zipStart, LAYOUT.zipEnd]); // keep the zip line's flight path clear
  W.treeCount = forest(scene, { rand, terrainY, avoid, lake: LAYOUT.lake, lakeR: LAYOUT.lakeR, col, paths });
}

// ---------- The big tree with clear glass baubles holding AI treasures ----------
function buildBigTree(scene, W, col) {
  const g = new THREE.Group(); g.position.copy(LAYOUT.tree);
  const H = 17;
  g.add(at(mesh(new THREE.CylinderGeometry(0.7, 1, 3, 8), P.woodDark), 0, 1.5, 0));
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const r = 6.2 - i * 0.95, th = 4.2, y = 1.8 + i * 2.35;
    g.add(at(mesh(new THREE.ConeGeometry(r, th, 18), i % 2 ? 0x1a6347 : P.emerald), 0, y + th / 2, 0));
    g.add(at(mesh(new THREE.ConeGeometry(r * 0.45, th * 0.25, 18), P.snow), 0, y + th * 0.9, 0));
  }
  // star
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.5 : 1.15, a = i / 10 * Math.PI * 2 + Math.PI / 2; shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const star = at(mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 }), glow(P.mustard, 3)), 0, H + 1.6, -0.15);
  g.add(star); W.animated.push(t => { star.rotation.y = Math.sin(t * 0.8) * 0.4; });
  const starLight = at(new THREE.PointLight(0xffc860, 30, 30, 1.6), 0, H + 1.5, 0); g.add(starLight);

  // spiral of twinkly bulbs
  const bulbCount = 170;
  const bulbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbCount);
  const pal = [0xffc860, 0xff5a5a, 0x7dff9b, 0x6bc6ff, 0xfff4d6];
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < bulbCount; i++) {
    const t = i / bulbCount, y = 2.2 + t * 14.2, r = 6.3 * (1 - t * 0.86) - 0.05, a = t * Math.PI * 2 * 7;
    m4.setPosition(Math.cos(a) * r, y, Math.sin(a) * r); bulbs.setMatrixAt(i, m4);
    bulbs.setColorAt(i, c.set(pal[i % pal.length]).multiplyScalar(2.5));
  }
  g.add(bulbs);
  W.twinkles.push({ mesh: bulbs, pal, count: bulbCount });

  // glass baubles with tiny AI things inside
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, roughness: 0.02, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
  const baubleSpots = 22;
  for (let i = 0; i < baubleSpots; i++) {
    const t = (i + 0.5) / baubleSpots, y = 2.6 + t * 12.5, r = 6.0 * (1 - t * 0.84) + 0.5, a = i * 2.39996;
    const b = new THREE.Group(); b.position.set(Math.cos(a) * r, y - 0.6, Math.sin(a) * r);
    const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 3), glass); sphere.renderOrder = 2; b.add(sphere);
    b.add(at(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 8), mat(P.mustard, { metalness: 0.8, roughness: 0.3 })), 0, 0.58, 0));
    b.add(at(mesh(new THREE.TorusGeometry(0.07, 0.02, 4, 8), mat(P.mustard, { metalness: 0.8 })), 0, 0.7, 0));
    const item = ITEMS[i % ITEMS.length].make(); item.scale.setScalar(0.42); item.position.y = -0.22; b.add(item);
    b.userData.item = item;
    g.add(b);
    W.animated.push(tt => { b.rotation.z = Math.sin(tt * 1.3 + i) * 0.06; item.rotation.y = tt * 0.8 + i; });
  }

  // gift pile
  const giftCols = [[P.cranberry, P.mustard], [P.emerald, P.snow], [P.mustard, P.cranberry], [P.snow, P.emerald], [P.rust, P.snow]];
  W.giftPile = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2 + 0.2, d = 6.6 + (i % 2) * 0.9;
    const [cc, rb] = giftCols[i % giftCols.length];
    const gb = giftBox(cc, rb, rr(0.7, 1.2)); gb.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); gb.rotation.y = rand() * 3;
    g.add(gb); W.giftPile.push(gb);
  }
  const sack = at(mesh(new THREE.IcosahedronGeometry(1.0, 1), 0x8c1c2c), 5.2, 0.9, 5.2); sack.scale.set(1, 1.1, 1); g.add(sack);
  g.add(at(mesh(new THREE.CylinderGeometry(0.25, 0.4, 0.5, 6), P.mustard), 5.2, 2.0, 5.2));
  scene.add(g);
  col(LAYOUT.tree.x, LAYOUT.tree.z, 7.6);
  W.interactables.push({ id: 'sack', pos: new THREE.Vector3(5.2, 0, 5.2).add(LAYOUT.tree), r: 3.6, label: 'Pick up the Santa suit and gift sack' });
}

function roofed(w, d, h, wallColor, roofColor) {
  // Log cabin with a pitched gable roof and a thick blanket of snow.
  const g = new THREE.Group();
  const tex = logTexture().clone(); tex.needsUpdate = true; tex.repeat.set(1, Math.max(1, Math.round(h * 0.22)));
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, map: tex, roughness: 0.85, flatShading: true });
  g.add(at(rbox(w, h, d, wallMat, 0.18, 3), 0, h / 2, 0));
  const rh = w * 0.38, ang = Math.atan2(rh, w / 2), len = Math.hypot(w / 2, rh) + 0.55;
  const tri = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rh)]);
  const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: d - 0.1, bevelEnabled: false }), wallMat);
  gable.position.set(0, h - 0.02, -(d - 0.1) / 2); gable.castShadow = gable.receiveShadow = true; g.add(gable);
  for (const s of [-1, 1]) {
    const panel = at(rbox(len, 0.26, d + 0.9, roofColor, 0.08, 3), s * (w / 4 + 0.12), h + rh / 2 + 0.08, 0);
    panel.rotation.z = -s * ang; g.add(panel);
    const sn = at(rbox(len - 0.1, 0.22, d + 0.95, P.snow, 0.1, 3), s * (w / 4 + 0.12 + Math.sin(ang) * 0.22), h + rh / 2 + 0.08 + Math.cos(ang) * 0.22, 0);
    sn.rotation.z = -s * ang; g.add(sn);
  }
  // snow drifts along the base
  for (const s of [-1, 1]) { const dr = at(mesh(new THREE.IcosahedronGeometry(0.9, 2), P.snow), s * (w / 2 + 0.2), 0.05, d / 2 - 0.4); dr.scale.set(0.7, 0.45, 1.2); g.add(dr); }
  return g;
}

function stringLights(points, count, W, parent) {
  const curve = new THREE.CatmullRomCurve3(points);
  const pal = [0xffc860, 0xff5a5a, 0x7dff9b, 0x6bc6ff];
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), count);
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < count; i++) { m4.setPosition(curve.getPoint(i / (count - 1))); im.setMatrixAt(i, m4); im.setColorAt(i, c.set(pal[i % 4]).multiplyScalar(2.5)); }
  const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.015, 3), mat(0x222222));
  parent.add(im, wire);
  W.twinkles.push({ mesh: im, pal, count });
}

function buildCafe(scene, W, col) {
  const g = new THREE.Group(); g.position.copy(LAYOUT.cafe); g.rotation.y = Math.PI / 2;
  const w = 12, d = 8, h = 5;
  // back + side walls (open front)
  g.add(at(rbox(w, h, 0.5, P.rust, 0.1), 0, h / 2, -d / 2));
  g.add(at(rbox(0.5, h, d, P.rust, 0.1), -w / 2, h / 2, 0));
  g.add(at(rbox(0.5, h, d, P.rust, 0.1), w / 2, h / 2, 0));
  g.add(at(rbox(w, 0.2, d, 0x8a5a3a, 0.05), 0, 0.1, 0));
  for (const x of [-w / 2 + 0.4, w / 2 - 0.4]) g.add(at(rbox(0.5, h, 0.5, P.woodDark, 0.08), x, h / 2, d / 2 - 0.2));
  const roofGeo = new THREE.CylinderGeometry(0.01, 1, 1, 4, 1); roofGeo.rotateY(Math.PI / 4);
  const roof = at(mesh(roofGeo, P.cranberry), 0, h + 1.6, 0); roof.scale.set(w * 0.78, 3.2, d * 0.95); g.add(roof);
  const roofSnow = at(mesh(roofGeo.clone(), P.snow), 0, h + 2.3, 0); roofSnow.scale.set(w * 0.55, 1.9, d * 0.65); g.add(roofSnow);
  // striped awning
  for (let i = 0; i < 12; i++) {
    const s = at(rbox(w / 12, 0.1, 2.2, i % 2 ? P.snow : P.cranberry, 0.02), -w / 2 + (i + 0.5) * w / 12, h - 0.2, d / 2 + 0.9);
    s.rotation.x = 0.35; g.add(s);
  }
  const sg = at(sign('Byte Café', 6, 1.3, { bg: '#1f7a55' }), 0, h + 0.75, d / 2 + 0.05); g.add(sg);
  // counter
  g.add(at(rbox(9, 1.2, 1.1, P.woodDark, 0.08), 0, 0.6, 0.6));
  g.add(at(rbox(9.2, 0.12, 1.3, P.snow, 0.04), 0, 1.26, 0.6));
  // espresso machine
  const esp = new THREE.Group(); esp.position.set(-3, 1.3, 0.4);
  esp.add(at(rbox(1.2, 0.9, 0.7, mat(0xc9ced6, { metalness: 0.7, roughness: 0.3 }), 0.08), 0, 0.45, 0));
  esp.add(at(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 6), P.ink), -0.25, 0.2, 0.4));
  esp.add(at(mesh(new THREE.BoxGeometry(0.3, 0.06, 0.04), glow(0xff5a5a, 2)), 0.3, 0.75, 0.36));
  g.add(esp);
  // pastry case
  const caseG = new THREE.Group(); caseG.position.set(2.2, 1.32, 0.6);
  caseG.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 0.9), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false })));
  for (let i = 0; i < 6; i++) {
    const x = -1 + i * 0.4;
    const p = i % 3 === 0 ? at(mesh(new THREE.TorusGeometry(0.13, 0.07, 5, 8, Math.PI * 1.3), P.mustard), x, -0.25, 0.1)
      : i % 3 === 1 ? at(mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.12, 8), 0xe3a6b8), x, -0.28, 0.1)
      : at(mesh(new THREE.IcosahedronGeometry(0.13, 1), 0x8a4b2a), x, -0.25, 0.1);
    caseG.add(p);
  }
  g.add(caseG);
  // menu board
  g.add(at(sign('Latent Latte · Cache Cappuccino · Token Tart', 8, 0.8, { bg: '#2a2320', fg: '#d9a425', w: 1024, h: 96, font: 'bold 44px "Trebuchet MS", sans-serif' }), 0, 3.6, -d / 2 + 0.3));
  // baristas
  const kinds = ['nova', 'pixel', 'echo'];
  W.baristas = kinds.map((k, i) => {
    const b = createBarista(k); b.position.set(-3 + i * 3, 0.2, -1.0); g.add(b);
    W.animated.push(t => {
      b.userData.head.rotation.z = Math.sin(t * 1.5 + i * 2) * 0.08;
      b.position.y = 0.2 + Math.abs(Math.sin(t * 2 + i)) * 0.03;
      if (b.userData.halo) b.userData.halo.rotation.z = t;
      if (b.userData.waveUntil > t) b.userData.arms[1].rotation.z = 2.4 + Math.sin(t * 10) * 0.3; else b.userData.arms[1].rotation.z = 0;
    });
    return b;
  });
  W.baristaNames = ['Nova', 'Pixel', 'Echo'];
  // outdoor tables
  for (const [x, z] of [[-3.5, 6], [3.5, 6]]) {
    const t = new THREE.Group(); t.position.set(x, 0, z);
    t.add(at(mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.1, 10), P.snow), 0, 1.0, 0));
    t.add(at(mesh(new THREE.CylinderGeometry(0.1, 0.25, 1.0, 6), P.ink), 0, 0.5, 0));
    t.add(at(mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.25, 8), P.cranberry), 0.2, 1.18, 0));
    for (const s of [-1, 1]) t.add(at(rbox(0.7, 0.6, 0.7, P.mustard, 0.08), s * 1.3, 0.3, 0));
    g.add(t);
  }
  const warm = at(new THREE.PointLight(0xffb870, 12, 14, 1.8), 0, 4, 1.5); g.add(warm);
  stringLights([new THREE.Vector3(-w / 2, h - 0.1, d / 2 + 2), new THREE.Vector3(-2, h - 0.6, d / 2 + 2.1), new THREE.Vector3(2, h - 0.6, d / 2 + 2.1), new THREE.Vector3(w / 2, h - 0.1, d / 2 + 2)], 30, W, g);
  scene.add(g);
  // colliders (approx; front is open but counter blocks)
  const toWorld = (x, z) => new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y).add(g.position);
  for (let x = -w / 2; x <= w / 2; x += 1.5) { const p = toWorld(x, -d / 2); col(p.x, p.z, 1); const q = toWorld(x, 0.6); col(q.x, q.z, 0.9); }
  for (let z = -d / 2; z <= d / 2; z += 1.5) for (const x of [-w / 2, w / 2]) { const p = toWorld(x, z); col(p.x, p.z, 0.9); }
  for (const [x, z] of [[-3.5, 6], [3.5, 6]]) { const p = toWorld(x, z); col(p.x, p.z, 1.0); }
  W.interactables.push({ id: 'cafe', pos: toWorld(0, 2.6), r: 4.5, label: 'Order at Byte Café' });
  W.cafeGroup = g;
}

function buildCloset(scene, W, col) {
  const g = roofed(9, 7, 4.6, P.emerald, P.cranberry); g.position.copy(LAYOUT.closet); g.rotation.y = -Math.PI / 2;
  const door = at(rbox(1.8, 3, 0.2, P.mustard, 0.06), 0, 1.5, 3.5); g.add(door);
  g.add(at(mesh(new THREE.IcosahedronGeometry(0.12, 0), mat(P.ink)), 0.6, 1.5, 3.65));
  for (const x of [-3, 3]) { // display windows with tiny hats
    g.add(at(rbox(2, 1.8, 0.15, mat(0xffe2a8, { emissive: 0xffc070, emissiveIntensity: 1.2 }), 0.04), x, 2.2, 3.5));
  }
  g.add(at(sign("Toasty's Closet", 5.5, 1.1, { bg: '#d9a425', fg: '#9b1b30' }), 0, 4.0, 3.62));
  // mannequin Toasty showing an outfit
  const mq = createToasty(0xd8d2c8); setAccessory(mq, 'hat', 'tophat'); setAccessory(mq, 'neck', 'bowtie'); setAccessory(mq, 'face', 'sunglasses');
  mq.root.position.set(3.2, 0, 4.8); mq.root.scale.setScalar(0.9); mq.pose('cool', 0); g.add(mq.root);
  scene.add(g); col(g.position.x, g.position.z, 5);
  const front = new THREE.Vector3(0, 0, 5).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y).add(g.position);
  W.interactables.push({ id: 'closet', pos: front, r: 3.8, label: "Try on outfits at Toasty's Closet" });
}

function buildBooth(scene, W, col) {
  const g = new THREE.Group(); g.position.copy(LAYOUT.booth); g.rotation.y = -0.6;
  // backdrop with snowflake pattern
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d');
  const grd = x.createLinearGradient(0, 0, 0, 512); grd.addColorStop(0, '#1f7a55'); grd.addColorStop(1, '#14523a'); x.fillStyle = grd; x.fillRect(0, 0, 512, 512);
  x.fillStyle = 'rgba(244,241,234,0.85)'; x.font = '48px serif';
  for (let i = 0; i < 26; i++) x.fillText('❄', (i * 97) % 512, ((i * 173) % 480) + 30);
  x.fillStyle = '#d9a425'; x.font = 'bold 54px "Trebuchet MS", sans-serif'; x.textAlign = 'center'; x.fillText('Merry Toastymas!', 256, 470);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const back = at(new THREE.Mesh(new THREE.PlaneGeometry(8, 5.2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })), 0, 2.6, -2); g.add(back);
  g.add(at(rbox(8.2, 5.2, 0.2, P.cranberry, 0.05), 0, 2.6, -2.15));
  g.add(at(rbox(8.4, 0.3, 0.3, P.cranberry, 0.06), 0, 5.3, -2));
  for (const s of [-1, 1]) g.add(at(rbox(0.3, 5.4, 0.3, P.cranberry, 0.06), s * 4.1, 2.7, -2));
  g.add(at(rbox(8, 0.12, 4, 0xe8dccb, 0.03), 0, 0.06, 0));
  // camera on a tripod
  const cam = new THREE.Group(); cam.position.set(0, 0, 6.5);
  for (let i = 0; i < 3; i++) { const l = at(mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 5), P.ink), Math.cos(i * 2.1) * 0.35, 1.0, Math.sin(i * 2.1) * 0.35); l.rotation.set(Math.sin(i * 2.1) * 0.3, 0, -Math.cos(i * 2.1) * 0.3); cam.add(l); }
  cam.add(at(rbox(0.9, 0.6, 0.5, P.ink, 0.08), 0, 2.2, 0));
  const lens = at(mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.3, 10), mat(0x333333, { metalness: 0.6 })), 0, 2.2, -0.35); lens.rotation.x = Math.PI / 2; cam.add(lens);
  W.boothFlash = at(new THREE.PointLight(0xffffff, 0, 25, 1), 0, 2.6, 6.0); g.add(W.boothFlash);
  g.add(cam); W.boothTripod = cam;
  g.add(at(sign('Selfie Booth', 4, 0.9, { bg: '#9b1b30' }), 0, 5.95, -2));
  stringLights([new THREE.Vector3(-4.1, 5.5, -1.9), new THREE.Vector3(0, 5.0, -1.8), new THREE.Vector3(4.1, 5.5, -1.9)], 22, W, g);
  scene.add(g);
  g.updateMatrixWorld();
  const toW = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(g.matrixWorld);
  W.booth = { group: g, spot: toW(0, 0, 0), camPos: toW(0, 2.2, 6.6), look: toW(0, 1.45, 0), yaw: g.rotation.y };
  for (let i = -4; i <= 4; i += 1.5) { const p = toW(i, 0, -2); col(p.x, p.z, 0.8); }
  const tp = toW(0, 0, 6.5); col(tp.x, tp.z, 0.7);
  W.interactables.push({ id: 'booth', pos: toW(0, 0, 1.5), r: 3.5, label: 'Strike a pose in the Selfie Booth' });
}

function buildCarousel(scene, W, col) {
  const g = new THREE.Group(); g.position.copy(LAYOUT.carousel);
  g.add(at(mesh(new THREE.CylinderGeometry(7, 7.3, 0.6, 36), P.snow), 0, 0.3, 0));
  const spin = new THREE.Group(); g.add(spin);
  spin.add(at(mesh(new THREE.CylinderGeometry(6.6, 6.6, 0.25, 36), P.mustard), 0, 0.72, 0));
  spin.add(at(mesh(new THREE.CylinderGeometry(0.5, 0.5, 6, 10), P.cranberry), 0, 3.6, 0));
  // striped canopy
  const cg = new THREE.ConeGeometry(7.6, 2.8, 24, 1).toNonIndexed();
  const cols = []; const cA = new THREE.Color(P.cranberry), cB = new THREE.Color(P.snow);
  for (let i = 0; i < cg.attributes.position.count; i += 3) { const face = Math.floor(i / 3); const cc = Math.floor(face / 1) % 2 ? cA : cB; for (let k = 0; k < 3; k++) cols.push(cc.r, cc.g, cc.b); }
  cg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const canopy = at(new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7 })), 0, 7.9, 0); canopy.castShadow = false;
  spin.add(canopy);
  { const rim = at(mesh(new THREE.CylinderGeometry(7.6, 7.6, 0.5, 24, 1, true), mat(P.emerald, { side: THREE.DoubleSide })), 0, 6.3, 0); rim.castShadow = false; spin.add(rim); }
  spin.add(at(mesh(new THREE.IcosahedronGeometry(0.45, 1), glow(P.mustard, 1.5)), 0, 9.5, 0));
  // robot reindeer on poles
  W.carouselSeats = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2, r = 4.8;
    const pole = at(mesh(new THREE.CylinderGeometry(0.07, 0.07, 5.5, 6), mat(P.mustard, { metalness: 0.7, roughness: 0.3 })), Math.cos(a) * r, 3.5, Math.sin(a) * r);
    spin.add(pole);
    const deer = reindeer(i % 2 ? P.rust : P.snow);
    const seat = new THREE.Group(); seat.position.set(Math.cos(a) * r, 2.0, Math.sin(a) * r); seat.rotation.y = Math.PI - a; // face the direction of travel
    seat.add(deer); spin.add(seat);
    W.carouselSeats.push(seat);
    W.animated.push(t => { seat.position.y = 2.0 + Math.sin(t * 2.2 + i * 1.1) * 0.3; }); // hooves stay above the deck
  }
  // lights around canopy rim
  const rim = []; for (let i = 0; i <= 32; i++) { const a = i / 32 * Math.PI * 2; rim.push(new THREE.Vector3(Math.cos(a) * 7.65, 6.05, Math.sin(a) * 7.65)); }
  stringLights(rim, 48, W, spin);
  scene.add(g);
  W.carousel = { group: g, spin, speed: 0.45 };
  W.animated.push((t, dt) => { spin.rotation.y += dt * W.carousel.speed; });
  col(g.position.x, g.position.z, 7.4);
  W.interactables.push({ id: 'carousel', pos: g.position.clone(), r: 9.5, label: 'Ride the merry-go-round' });
}

function reindeer(color) {
  const g = new THREE.Group();
  g.add(at(rbox(0.7, 0.6, 1.5, color, 0.1, 1), 0, 0, 0));
  const head = at(new THREE.Group(), 0, 0.55, 0.85); g.add(head);
  head.add(rbox(0.5, 0.5, 0.6, color, 0.08));
  head.add(at(mesh(new THREE.IcosahedronGeometry(0.1, 1), glow(0xff3344, 2)), 0, -0.05, 0.33));
  for (const s of [-1, 1]) {
    head.add(at(mesh(new THREE.SphereGeometry(0.05, 6, 4), mat(P.ink)), s * 0.14, 0.1, 0.3));
    const ant = at(mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.5, 5), P.wood), s * 0.18, 0.45, -0.05); ant.rotation.z = -s * 0.4; head.add(ant);
    for (const z of [-0.5, 0.5]) g.add(at(rbox(0.16, 0.6, 0.16, P.ink, 0.04), s * 0.22, -0.5, z));
  }
  g.add(at(rbox(0.6, 0.12, 0.6, P.cranberry, 0.04), 0, 0.33, -0.05));
  return g;
}

function buildLake(scene, W) {
  const L = LAYOUT.lake;
  const ice = new THREE.Mesh(new THREE.CircleGeometry(LAYOUT.lakeR, 64).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xb8dcec, roughness: 0.08, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, flatShading: true }));
  ice.position.set(L.x, 0.02, L.z); ice.receiveShadow = true; scene.add(ice);
  // skate marks
  const marks = new THREE.Group(); marks.position.set(L.x, 0.04, L.z);
  for (let i = 0; i < 9; i++) {
    const r = rr(4, 14), a0 = rand() * 6;
    const curve = new THREE.EllipseCurve(rr(-3, 3), rr(-3, 3), r, r * rr(0.5, 1), a0, a0 + rr(1, 3));
    const pts = curve.getPoints(30).map(p => new THREE.Vector3(p.x, 0, p.y));
    marks.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 })));
  }
  scene.add(marks);
  // snow bank rim
  for (let i = 0; i < 46; i++) {
    const a = i / 46 * Math.PI * 2;
    const s = at(mesh(new THREE.IcosahedronGeometry(rr(0.8, 1.6), 2), P.snow), L.x + Math.cos(a) * (LAYOUT.lakeR + 0.9), -0.2, L.z + Math.sin(a) * (LAYOUT.lakeR + 0.9));
    s.scale.y = 0.5; scene.add(s);
  }
  // bench
  for (const a of [Math.PI * 1.25, Math.PI * 1.75]) {
    const b = new THREE.Group(); b.position.set(L.x + Math.cos(a) * (LAYOUT.lakeR + 3.5), 0, L.z + Math.sin(a) * (LAYOUT.lakeR + 3.5)); b.lookAt(L.x, 0, L.z);
    b.add(at(rbox(3, 0.15, 0.8, P.wood, 0.04), 0, 0.8, 0)); b.add(at(rbox(3, 0.8, 0.15, P.wood, 0.04), 0, 1.3, -0.4));
    for (const s of [-1, 1]) b.add(at(rbox(0.15, 0.8, 0.7, P.ink, 0.03), s * 1.3, 0.4, 0));
    scene.add(b);
  }
  W.interactables.push({ id: 'lake', pos: L.clone(), r: LAYOUT.lakeR, label: null });
}

function buildZipline(scene, W, col) {
  const A = LAYOUT.zipStart, B = LAYOUT.zipEnd, hA = 15, hB = 4, HANG = 3.1; // rope sits HANG above the deck so Toasty's feet touch it
  const dir = new THREE.Vector3().subVectors(B, A).setY(0).normalize(), yaw = Math.atan2(dir.x, dir.z);
  const tower = (p, h, isEnd) => {
    const g = new THREE.Group(); g.position.copy(p); g.rotation.y = yaw; // local +z points along the ride
    for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) g.add(at(rbox(0.35, h, 0.35, P.wood, 0.05), x, h / 2, z));
    g.add(at(rbox(3.2, 0.3, 3.2, P.woodDark, 0.06), 0, h, 0));
    g.add(at(rbox(3.4, 0.25, 3.4, P.snow, 0.1), 0, h + 0.2, 0));
    for (let y = 2; y < h - 0.5; y += 2.5) for (const r of [0, Math.PI / 2]) { const brace = at(rbox(2.8, 0.18, 0.18, P.woodDark, 0.03), 0, y, 0); brace.rotation.y = r; g.add(brace); }
    // railings on three sides, open where the rope leaves or arrives
    for (const [x, z, ry] of [[-1.55, 0, Math.PI / 2], [1.55, 0, Math.PI / 2], [0, isEnd ? 1.55 : -1.55, 0]]) {
      const rl = at(rbox(3.1, 0.12, 0.12, P.cranberry, 0.04), x, h + 1.15, z); rl.rotation.y = ry; g.add(rl);
      for (const o of [-1.4, 0, 1.4]) g.add(at(rbox(0.12, 1.0, 0.12, P.woodDark, 0.03), x + (ry ? 0 : o), h + 0.65, z + (ry ? o : 0)));
    }
    // anchor gantry: two tall posts and a crossbeam the cable is shackled to
    const beamY = h + HANG + 0.35, cz = isEnd ? 0.9 : -0.9;
    for (const sx of [-1.3, 1.3]) g.add(at(rbox(0.32, beamY - h + 0.4, 0.32, P.rust, 0.06), sx, h + (beamY - h + 0.4) / 2, cz));
    g.add(at(rbox(3.0, 0.36, 0.4, P.rust, 0.08), 0, beamY, cz));
    g.add(at(rbox(0.5, 0.5, 0.5, mat(0x3a3a40, { metalness: 0.7, roughness: 0.35 }), 0.08), 0, beamY - 0.35, cz)); // pulley block
    const shackle = at(mesh(new THREE.TorusGeometry(0.16, 0.05, 6, 12), mat(0x9aa0a8, { metalness: 0.8, roughness: 0.3 })), 0, beamY - 0.72, cz); g.add(shackle);
    // guy wires to ground stakes behind the gantry keep it from looking like it floats
    for (const sx of [-1.3, 1.3]) {
      const top = new THREE.Vector3(sx, beamY, cz), stake = new THREE.Vector3(sx * 2.2, 0.3, cz + (isEnd ? 7 : -7));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(top, stake), 1, 0.035, 4), mat(0x6b5a48)));
      g.add(at(rbox(0.3, 0.6, 0.3, P.woodDark, 0.05), stake.x, 0.3, stake.z));
    }
    if (isEnd) {
      // padded landing mat and a stairway down to the snow
      g.add(at(rbox(2.4, 0.3, 2.0, P.mustard, 0.12), 0, h + 0.47, 0.2));
      const steps = Math.ceil(h / 0.4);
      for (let i = 0; i < steps; i++) g.add(at(rbox(1.6, 0.14, 0.55, P.wood, 0.03), 0, h - (i + 1) * 0.4 + 0.15, 1.6 + i * 0.45 + 0.25));
      for (const sx of [-0.85, 0.85]) {
        const len = Math.hypot(steps * 0.45, h), st = at(rbox(0.16, len, 0.2, P.woodDark, 0.04), sx, h / 2, 1.6 + steps * 0.45 / 2); st.rotation.x = Math.atan2(steps * 0.45, h); g.add(st);
        const rail = at(rbox(0.1, len, 0.1, P.cranberry, 0.03), sx, h / 2 + 1.0, 1.6 + steps * 0.45 / 2); rail.rotation.x = st.rotation.x; g.add(rail);
      }
      g.add(at(sign('Landing ✓', 2.6, 0.6, { bg: '#1f7a55' }), 0, beamY + 0.55, cz + 0.22));
    } else {
      for (let y = 0.5; y < h; y += 0.6) g.add(at(rbox(0.9, 0.08, 0.08, P.mustard, 0.02), 0, y, -1.45)); // ladder at the back
      g.add(at(sign('Zip Line', 2.6, 0.6, { bg: '#d9a425', fg: '#2a2320' }), 0, beamY + 0.55, cz - 0.22)).children.at(-1).rotation.y = Math.PI;
    }
    scene.add(g); col(p.x, p.z, 2);
    g.updateMatrixWorld();
    return g;
  };
  const tA = tower(A, hA, false), tB = tower(B, hB, true);
  const top = new THREE.Vector3(0, hA + HANG - 0.05, -0.9).applyMatrix4(tA.matrixWorld).setY(hA + HANG - 0.05);
  const bot = new THREE.Vector3(0, hB + HANG - 0.05, 0.9).applyMatrix4(tB.matrixWorld).setY(hB + HANG - 0.05);
  // rope runs from shackle to shackle, sagging in the middle
  const mid = top.clone().lerp(bot, 0.5); mid.y -= 6;
  const curve = new THREE.QuadraticBezierCurve3(top, mid, bot);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 100, 0.06, 6), mat(0x6b5a48)));
  // red spring bumper near the landing slows the trolley
  const bump = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 10), P.cranberry);
  bump.position.copy(curve.getPoint(0.985)); bump.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangent(0.985)); scene.add(bump);
  const trolley = new THREE.Group();
  trolley.add(rbox(0.5, 0.3, 0.3, P.mustard, 0.05));
  for (const sx of [-1, 1]) { // two straps down to Toasty's raised hands
    const len = Math.hypot(0.95, 0.85);
    const strap = at(mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 4), P.cranberry), sx * 0.475, -0.425, 0);
    strap.rotation.z = sx * Math.atan2(0.95, 0.85); trolley.add(strap);
    trolley.add(at(rbox(0.12, 0.22, 0.12, P.ink, 0.03), sx * 0.95, -0.9, 0));
  }
  trolley.position.copy(curve.getPoint(0.02)); scene.add(trolley);
  W.zip = { curve, trolley, top, bot, hA, hB, yaw, dir, endDeck: B.clone().setY(hB + 0.2), stairs: new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw) };
  const front = new THREE.Vector3(0, 0, -2.8).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(A);
  W.interactables.push({ id: 'zip', pos: front, r: 3.2, label: 'Climb up and ride the zip line' });
}

function buildHouses(scene, W, col) {
  const spots = [[-55, -30], [-50, 5], [-60, 40], [55, 5], [62, -15], [-15, -50], [12, -55], [-38, -45], [38, -48], [-48, 60], [30, 72], [-30, 78]];
  const walls = [P.rust, P.emerald, P.mustard, P.cranberry, 0x8a5a3a];
  W.houseSpots = [];
  spots.forEach(([x, z], i) => {
    const w = rr(6, 9), d = rr(5, 7), h = rr(3.5, 5);
    W.houseSpots.push({ x, z, w, d });
    const g = roofed(w, d, h, walls[i % walls.length], i % 2 ? P.cranberry : P.woodDark);
    g.position.set(x, 0, z); g.lookAt(0, 0, 0);
    g.add(at(rbox(1.2, 2.2, 0.15, P.woodDark, 0.04), 0, 1.1, d / 2 + 0.02));
    for (const s of [-1, 1]) {
      const wx = s * w * 0.3, wy = h * 0.55;
      g.add(at(rbox(1.3, 1.3, 0.14, P.woodDark, 0.05), wx, wy, d / 2 + 0.02));
      g.add(at(rbox(1.05, 1.05, 0.14, mat(0xffd590, { emissive: 0xffa040, emissiveIntensity: 2.2 }), 0.03), wx, wy, d / 2 + 0.06));
      g.add(at(mesh(new THREE.BoxGeometry(0.08, 1.05, 0.06), P.woodDark), wx, wy, d / 2 + 0.14));
      g.add(at(mesh(new THREE.BoxGeometry(1.05, 0.08, 0.06), P.woodDark), wx, wy, d / 2 + 0.14));
      const sill = at(rbox(1.4, 0.16, 0.35, P.snow, 0.06), wx, wy - 0.72, d / 2 + 0.15); g.add(sill);
      g.add(halo(0xffa040, 2.6, 0.35, wx, wy, d / 2 + 0.4));
      const wp = pool(0xff9440, 4, 0.25, wx, d / 2 + 1.6); g.add(wp);
    }
    // wreath
    const wr = at(mesh(new THREE.TorusGeometry(0.35, 0.12, 5, 10), P.emerald), 0, 2.6, d / 2 + 0.1); g.add(wr);
    g.add(at(mesh(new THREE.IcosahedronGeometry(0.08, 0), P.cranberry), 0, 2.3, d / 2 + 0.2));
    // chimney
    g.add(at(rbox(0.8, 2, 0.8, 0x7d3b2a, 0.05), w * 0.25, h + 1, -d * 0.15));
    stringLights([new THREE.Vector3(-w / 2, h, d / 2 + 0.15), new THREE.Vector3(0, h - 0.3, d / 2 + 0.2), new THREE.Vector3(w / 2, h, d / 2 + 0.15)], 14, W, g);
    scene.add(g); col(x, z, Math.max(w, d) * 0.62);
  });
}

function buildLampsAndLights(scene, W, col) {
  const lamp = (x, z) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    g.add(at(mesh(new THREE.CylinderGeometry(0.09, 0.14, 3.6, 6), P.ink), 0, 1.8, 0));
    g.add(at(rbox(0.5, 0.6, 0.5, mat(0xffe2a8, { emissive: 0xffb860, emissiveIntensity: 1.3 }), 0.06), 0, 3.85, 0));
    g.add(at(mesh(new THREE.ConeGeometry(0.45, 0.35, 4), P.ink), 0, 4.3, 0)).children.at(-1).rotation.y = Math.PI / 4;
    const ribbon = at(mesh(new THREE.TorusGeometry(0.2, 0.06, 4, 8), P.cranberry), 0, 3.3, 0.12); g.add(ribbon);
    g.add(halo(0xffb060, 3.2, 0.5, 0, 3.85, 0));
    g.add(pool(0xff9a48, 10, 0.32));
    scene.add(g); col(x, z, 0.4);
  };
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + 0.3; lamp(Math.cos(a) * 14, Math.sin(a) * 14); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; lamp(LAYOUT.lake.x + Math.cos(a) * (LAYOUT.lakeR + 2.5), LAYOUT.lake.z + Math.sin(a) * (LAYOUT.lakeR + 2.5)); }
  // a few real warm lights (kept low for performance)
  for (const [x, z] of [[10, 10], [-10, 10], [0, -12], [-12, -6], [14, -14], [-8, 46], [8, 58]]) { const l = new THREE.PointLight(0xffa850, 22, 24, 1.7); l.position.set(x, 5, z); scene.add(l); }
}

// Toasty's friends: wander the plaza, receive gifts, and join group selfies.
function buildFriends(scene, W) {
  const colors = [P.mustard, P.emerald, 0xd8d2c8, 0xb85c7a];
  const looks = [['hat', 'elf'], ['neck', 'scarf'], ['hat', 'beanie'], ['face', 'round']];
  const names = ['Mochi', 'Bolt', 'Snowbyte', 'Jingle'];
  colors.forEach((color, i) => {
    const c = createToasty(color); c.root.scale.setScalar(0.85);
    setAccessory(c, looks[i][0], looks[i][1]);
    const a = i / 4 * Math.PI * 2 + 0.6; c.root.position.set(Math.cos(a) * 11, 0, Math.sin(a) * 11);
    scene.add(c.root);
    W.npcs.push({ c, name: names[i], target: c.root.position.clone(), wait: rr(0, 3), anim: 'idle', animUntil: 0, gifts: 0 });
  });
}

// ---------- Small details that make the village feel lived in ----------
function buildDetails(scene, W, col) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  const near = (x, z, list, d) => list.some(v => Math.hypot(v.x - x, v.z - z) < d);
  const keepClear = [LAYOUT.tree, LAYOUT.cafe, LAYOUT.closet, LAYOUT.booth, LAYOUT.carousel, LAYOUT.zipStart, LAYOUT.zipEnd, LAYOUT.bonfire, LAYOUT.stage];

  // Cobblestone paths from the plaza to every attraction
  const targets = [LAYOUT.cafe, LAYOUT.closet, LAYOUT.booth, LAYOUT.carousel, LAYOUT.lake, LAYOUT.zipStart, LAYOUT.bonfire];
  const stones = [];
  for (const t of targets) {
    const dir = new THREE.Vector3(t.x, 0, t.z); const len = dir.length(); dir.normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    for (let d = 13; d < len - (t === LAYOUT.lake ? LAYOUT.lakeR + 1 : 5); d += 0.75) {
      for (let k = -1; k <= 1; k++) {
        const o = k * 0.85 + rr(-0.15, 0.15);
        stones.push([dir.x * d + side.x * o + rr(-0.2, 0.2), dir.z * d + side.z * o + rr(-0.2, 0.2)]);
      }
    }
  }
  const stoneMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.34, 1), new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 }), stones.length);
  stones.forEach(([x, z], i) => {
    q.setFromEuler(new THREE.Euler(0, rand() * 6, 0)); sc.set(rr(0.8, 1.2), 0.22, rr(0.8, 1.2));
    m4.compose(p.set(x, 0.02, z), q, sc); stoneMesh.setMatrixAt(i, m4);
    stoneMesh.setColorAt(i, c.setHSL(0.07 + rr(-0.02, 0.02), 0.14, rr(0.3, 0.45)));
  });
  stoneMesh.receiveShadow = true; scene.add(stoneMesh);
  // snow banks lining the paths
  const banks = [];
  for (const t of targets) {
    const dir = new THREE.Vector3(t.x, 0, t.z); const len = dir.length(); dir.normalize(); const side = new THREE.Vector3(-dir.z, 0, dir.x);
    for (let d = 14; d < len - 7; d += rr(1.6, 2.6)) for (const k of [-1, 1]) banks.push([dir.x * d + side.x * k * 2.1, dir.z * d + side.z * k * 2.1, rr(0.5, 0.9)]);
  }
  // and random drifts in open snow
  for (let i = 0; i < 90; i++) { const a = rand() * 6.283, d = rr(16, 80), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!near(x, z, keepClear, 10) && Math.hypot(x - LAYOUT.lake.x, z - LAYOUT.lake.z) > LAYOUT.lakeR + 3) banks.push([x, z, rr(0.8, 2.2)]); }
  const bankMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), mat(0xe9eef7, { roughness: 1 }), banks.length);
  banks.forEach(([x, z, s], i) => { q.setFromEuler(new THREE.Euler(0, rand() * 6, 0)); sc.set(s * rr(1, 1.8), s * 0.38, s); m4.compose(p.set(x, terrainY(x, z) - 0.05, z), q, sc); bankMesh.setMatrixAt(i, m4); });
  bankMesh.receiveShadow = true; scene.add(bankMesh);

  // Garland of lights draped between the plaza lamps
  for (let i = 0; i < 10; i++) {
    const a0 = i / 10 * Math.PI * 2 + 0.3, a1 = (i + 1) / 10 * Math.PI * 2 + 0.3, am = (a0 + a1) / 2;
    stringLights([new THREE.Vector3(Math.cos(a0) * 14, 3.6, Math.sin(a0) * 14), new THREE.Vector3(Math.cos(am) * 14.3, 2.7, Math.sin(am) * 14.3), new THREE.Vector3(Math.cos(a1) * 14, 3.6, Math.sin(a1) * 14)], 12, W, scene);
  }

  // Candy canes around the plaza
  const cane = () => {
    const g = new THREE.Group();
    for (let k = 0; k < 6; k++) g.add(at(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.28, 10), k % 2 ? P.snow : P.cranberry), 0, 0.14 + k * 0.28, 0));
    const hook = at(mesh(new THREE.TorusGeometry(0.22, 0.09, 8, 14, Math.PI), P.cranberry), 0.22, 1.68, 0); g.add(hook);
    g.add(at(mesh(new THREE.TorusGeometry(0.22, 0.095, 8, 14, Math.PI * 0.35), P.snow), 0.22, 1.68, 0)).children.at(-1).rotation.z = Math.PI * 0.35;
    return g;
  };
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + 0.62; const cn = cane(); cn.position.set(Math.cos(a) * 12.6, 0, Math.sin(a) * 12.6); cn.rotation.y = -a; scene.add(cn); }

  // Snowmen
  const snowman = (hatColor, scarfColor) => {
    const g = new THREE.Group(), sm = mat(0xf7f8fc, { roughness: 0.95 });
    g.add(at(mesh(new THREE.IcosahedronGeometry(0.9, 3), sm), 0, 0.8, 0));
    g.add(at(mesh(new THREE.IcosahedronGeometry(0.65, 3), sm), 0, 2.0, 0));
    g.add(at(mesh(new THREE.IcosahedronGeometry(0.45, 3), sm), 0, 2.9, 0));
    const nose = at(mesh(new THREE.ConeGeometry(0.08, 0.45, 8), 0xe07a2a), 0, 2.9, 0.6); nose.rotation.x = Math.PI / 2; g.add(nose);
    for (const s of [-1, 1]) g.add(at(mesh(new THREE.IcosahedronGeometry(0.05, 1), P.ink), s * 0.15, 3.02, 0.4));
    for (let k = 0; k < 3; k++) g.add(at(mesh(new THREE.IcosahedronGeometry(0.06, 1), P.ink), 0, 1.75 + k * 0.25, 0.62 - Math.abs(k - 1) * 0.04));
    g.add(at(mesh(new THREE.TorusGeometry(0.47, 0.1, 6, 16), scarfColor), 0, 2.5, 0)).children.at(-1).rotation.x = Math.PI / 2;
    g.add(at(rbox(0.2, 0.55, 0.08, scarfColor, 0.03), 0.25, 2.2, 0.42));
    g.add(at(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 14), hatColor), 0, 3.28, 0));
    g.add(at(mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.5, 14), hatColor), 0, 3.55, 0));
    for (const s of [-1, 1]) { const arm = at(mesh(new THREE.CylinderGeometry(0.03, 0.045, 1.1, 5), P.woodDark), s * 0.95, 2.25, 0); arm.rotation.z = s * -1.0; g.add(arm); }
    return g;
  };
  for (const [x, z, h, sc2, ry] of [[9, 24, P.ink, P.cranberry, 0.4], [-14, 38, P.emerald, P.mustard, -0.5], [22, 44, P.cranberry, P.emerald, -0.9]]) {
    const sm = snowman(h, sc2); sm.position.set(x, 0, z); sm.rotation.y = ry; scene.add(sm); col(x, z, 1);
  }

  // Woodpiles, sleds and picket fences by the cabins
  const woodpile = () => {
    const g = new THREE.Group();
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - r; k++) { const l = at(mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.6, 9), P.wood), -0.6 + k * 0.42 + r * 0.21, 0.2 + r * 0.36, 0); l.rotation.x = Math.PI / 2; g.add(l); }
    g.add(at(rbox(1.9, 0.14, 1.8, P.snow, 0.06), 0, 1.15, 0));
    return g;
  };
  const sled = () => {
    const g = new THREE.Group();
    g.add(at(rbox(0.8, 0.1, 1.6, P.cranberry, 0.04), 0, 0.35, 0));
    for (const s of [-1, 1]) { g.add(at(rbox(0.06, 0.06, 1.8, P.mustard, 0.02), s * 0.35, 0.05, 0.05)); g.add(at(rbox(0.06, 0.3, 0.06, P.mustard, 0.02), s * 0.35, 0.2, -0.5)); g.add(at(rbox(0.06, 0.3, 0.06, P.mustard, 0.02), s * 0.35, 0.2, 0.5)); }
    const tip = at(mesh(new THREE.TorusGeometry(0.15, 0.03, 5, 10, Math.PI), P.mustard), 0, 0.2, 0.95); tip.rotation.y = Math.PI / 2; g.add(tip);
    return g;
  };
  const fence = (len) => {
    const g = new THREE.Group();
    for (let x = -len / 2; x <= len / 2 + 0.01; x += 0.7) { g.add(at(rbox(0.12, 1.0, 0.08, P.snow, 0.03), x, 0.5, 0)); g.add(at(mesh(new THREE.ConeGeometry(0.085, 0.15, 4), P.snow), x, 1.07, 0)).children.at(-1).rotation.y = Math.PI / 4; }
    for (const y of [0.35, 0.75]) g.add(at(rbox(len + 0.2, 0.08, 0.06, P.snow, 0.02), 0, y, -0.06));
    return g;
  };
  W.houseSpots.forEach(({ x, z, w, d }, i) => {
    const a = Math.atan2(-x, -z); // facing the plaza
    const fwd = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), side = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const place = (obj, f, s2, ry = 0) => { obj.position.set(x + fwd.x * f + side.x * s2, 0, z + fwd.z * f + side.z * s2); obj.rotation.y = a + ry; scene.add(obj); return obj; };
    if (i % 3 === 0) place(woodpile(), -0.5, w / 2 + 1.4, Math.PI / 2);
    if (i % 3 === 1) place(sled(), d / 2 + 1.6, w / 2 + 0.2, 0.6);
    if (i % 2 === 0) { place(fence(4.2), d / 2 + 3.2, -w / 2 - 0.5); place(fence(4.2), d / 2 + 3.2, w / 2 + 0.5); }
  });

  // Little frosted shrubs and rocks
  const shrub = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.7, 1), mat(0x1d5c43), 70);
  const shrubSnow = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.55, 1), mat(P.snow), 70);
  for (let i = 0; i < 70; i++) {
    let x, z; do { const a2 = rand() * 6.283, d = rr(15, 75); x = Math.cos(a2) * d; z = Math.sin(a2) * d; } while (near(x, z, keepClear, 9) || Math.hypot(x - LAYOUT.lake.x, z - LAYOUT.lake.z) < LAYOUT.lakeR + 2);
    const s2 = rr(0.6, 1.3);
    m4.compose(p.set(x, 0.3 * s2, z), q.identity(), sc.set(s2, s2 * 0.8, s2)); shrub.setMatrixAt(i, m4);
    m4.compose(p.set(x, 0.62 * s2, z), q, sc.set(s2, s2 * 0.45, s2)); shrubSnow.setMatrixAt(i, m4);
  }
  shrub.castShadow = true; scene.add(shrub, shrubSnow);

  // Glowing paper lanterns along the lake path
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2; const x = LAYOUT.lake.x + Math.cos(a) * (LAYOUT.lakeR + 1.3), z = LAYOUT.lake.z + Math.sin(a) * (LAYOUT.lakeR + 1.3);
    const lan = new THREE.Group(); lan.position.set(x, 0, z);
    lan.add(at(rbox(0.34, 0.45, 0.34, mat(0xffd9a0, { emissive: 0xff9a3c, emissiveIntensity: 1.6 }), 0.08), 0, 0.3, 0));
    lan.add(at(mesh(new THREE.ConeGeometry(0.28, 0.16, 4), P.ink), 0, 0.6, 0)).children.at(-1).rotation.y = Math.PI / 4;
    lan.add(halo(0xff9a3c, 1.4, 0.55, 0, 0.3, 0), pool(0xff8a30, 3.2, 0.35));
    scene.add(lan);
  }
}

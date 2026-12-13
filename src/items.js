// Things an AI agent would love: used as gifts and inside the glass baubles.
import * as THREE from 'three';
import { P, mat, glow, rbox, mesh, at } from './palette.js';

function gpu() {
  const g = new THREE.Group();
  g.add(rbox(1.0, 0.12, 0.6, 0x1d4d33, 0.03));
  const chip = at(rbox(0.32, 0.08, 0.32, 0x222222, 0.02), -0.2, 0.09, 0);
  const fan = at(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10), 0x333333), 0.25, 0.09, 0);
  const hub = at(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 8), P.mustard), 0.25, 0.1, 0);
  const led = at(mesh(new THREE.BoxGeometry(0.5, 0.03, 0.03), glow(0x37ff8b, 3)), 0, 0.08, 0.3);
  g.add(chip, fan, hub, led);
  g.userData.spin = fan;
  return g;
}
function serverRack() {
  const g = new THREE.Group();
  g.add(at(rbox(0.6, 1.1, 0.5, 0x2b2f3a, 0.04), 0, 0.55, 0));
  for (let i = 0; i < 4; i++) {
    g.add(at(rbox(0.5, 0.18, 0.04, 0x3c4252, 0.01), 0, 0.2 + i * 0.24, 0.25));
    const c = [0x37ff8b, 0x55c8ff, 0xffc340, 0x37ff8b][i];
    g.add(at(mesh(new THREE.BoxGeometry(0.06, 0.05, 0.03), glow(c, 3)), 0.17, 0.2 + i * 0.24, 0.28));
    g.add(at(mesh(new THREE.BoxGeometry(0.06, 0.05, 0.03), glow(0x37ff8b, 3)), 0.07, 0.2 + i * 0.24, 0.28));
  }
  return g;
}
function terminalMug() {
  const g = new THREE.Group();
  g.add(at(mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.7, 12), P.ink), 0, 0.35, 0));
  g.add(at(mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 12), 0x5a3420), 0, 0.69, 0));
  const handle = at(mesh(new THREE.TorusGeometry(0.17, 0.05, 6, 10), P.ink), 0.34, 0.38, 0);
  handle.rotation.y = Math.PI / 2; handle.rotation.x = Math.PI / 2; handle.rotation.set(0, 0, 0);
  g.add(handle);
  // ">_" prompt glyph
  const gt = at(mesh(new THREE.BoxGeometry(0.16, 0.04, 0.02), glow(0x37ff8b, 3)), -0.05, 0.42, 0.31); gt.rotation.z = -0.6;
  const gb = at(mesh(new THREE.BoxGeometry(0.16, 0.04, 0.02), glow(0x37ff8b, 3)), -0.05, 0.33, 0.31); gb.rotation.z = 0.6;
  const us = at(mesh(new THREE.BoxGeometry(0.14, 0.04, 0.02), glow(0x37ff8b, 3)), 0.12, 0.27, 0.3);
  g.add(gt, gb, us);
  return g;
}
function battery() {
  const g = new THREE.Group();
  g.add(at(rbox(0.5, 0.9, 0.36, 0xdedede, 0.05), 0, 0.45, 0));
  g.add(at(rbox(0.22, 0.1, 0.2, 0x999999, 0.02), 0, 0.95, 0));
  for (let i = 0; i < 4; i++) g.add(at(mesh(new THREE.BoxGeometry(0.36, 0.14, 0.05), glow(0x37ff8b, 2.5)), 0, 0.17 + i * 0.19, 0.17));
  return g;
}
function tokenCoin() {
  const g = new THREE.Group();
  const c = at(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 14), mat(P.mustard, { metalness: 0.7, roughness: 0.3 })), 0, 0.45, 0);
  c.rotation.x = Math.PI / 2; g.add(c);
  const s = at(mesh(new THREE.OctahedronGeometry(0.16, 0), mat(0xfff1b0, { metalness: 0.6, roughness: 0.3 })), 0, 0.45, 0.06);
  s.scale.z = 0.4; g.add(s);
  return g;
}
function brainChip() {
  // tiny glowing "neural net": nodes and edges
  const g = new THREE.Group();
  const pts = [[-0.3, 0.2], [-0.3, 0.6], [0, 0.1], [0, 0.4], [0, 0.7], [0.3, 0.25], [0.3, 0.55]];
  pts.forEach(([x, y]) => g.add(at(mesh(new THREE.IcosahedronGeometry(0.07, 0), glow(0x8fd8ff, 2.5)), x, y, 0)));
  const lm = new THREE.LineBasicMaterial({ color: 0x8fd8ff });
  const seg = [];
  for (const a of [0, 1]) for (const b of [2, 3, 4]) seg.push(pts[a], pts[b]);
  for (const a of [2, 3, 4]) for (const b of [5, 6]) seg.push(pts[a], pts[b]);
  const geo = new THREE.BufferGeometry().setFromPoints(seg.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  g.add(new THREE.LineSegments(geo, lm));
  return g;
}
function floppy() {
  const g = new THREE.Group();
  g.add(at(rbox(0.7, 0.7, 0.08, 0x2c5ba8, 0.03), 0, 0.4, 0));
  g.add(at(mesh(new THREE.BoxGeometry(0.36, 0.22, 0.1), 0xbfc5cc), 0.0, 0.62, 0));
  g.add(at(mesh(new THREE.BoxGeometry(0.46, 0.28, 0.1), P.snow), 0, 0.24, 0));
  return g;
}

export const ITEMS = [
  { id: 'gpu', name: 'a shiny GPU', make: gpu },
  { id: 'rack', name: 'a mini server rack', make: serverRack },
  { id: 'mug', name: 'a terminal mug', make: terminalMug },
  { id: 'battery', name: 'a full battery', make: battery },
  { id: 'token', name: 'a golden token', make: tokenCoin },
  { id: 'brain', name: 'a tiny neural net', make: brainChip },
  { id: 'floppy', name: 'a retro floppy disk', make: floppy },
];

export function giftBox(color = P.cranberry, ribbon = P.mustard, s = 1) {
  const g = new THREE.Group();
  const box = at(rbox(1 * s, 0.8 * s, 1 * s, color, 0.05 * s), 0, 0.4 * s, 0);
  const lid = at(rbox(1.08 * s, 0.2 * s, 1.08 * s, color, 0.04 * s), 0, 0.85 * s, 0);
  const r1 = at(mesh(new THREE.BoxGeometry(1.1 * s, 0.82 * s, 0.14 * s), ribbon), 0, 0.42 * s, 0);
  const r2 = at(mesh(new THREE.BoxGeometry(0.14 * s, 0.82 * s, 1.1 * s), ribbon), 0, 0.42 * s, 0);
  const lidGroup = new THREE.Group();
  lidGroup.add(lid);
  const bow1 = at(mesh(new THREE.TorusGeometry(0.16 * s, 0.05 * s, 5, 8), ribbon), -0.13 * s, 1.03 * s, 0);
  const bow2 = at(mesh(new THREE.TorusGeometry(0.16 * s, 0.05 * s, 5, 8), ribbon), 0.13 * s, 1.03 * s, 0);
  bow1.rotation.y = bow2.rotation.y = 0.3;
  lidGroup.add(bow1, bow2, at(mesh(new THREE.BoxGeometry(1.14 * s, 0.22 * s, 0.14 * s), ribbon), 0, 0.85 * s, 0));
  g.add(box, r1, r2, lidGroup);
  g.userData.lid = lidGroup;
  return g;
}

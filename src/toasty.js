// Toasty: an angular, boxy rust-orange robot with a cube-ish head, dot eyes,
// a small smile and segmented blocky limbs with dark joints.
import * as THREE from 'three';
import { P, mat, glow, rbox, mesh, at } from './palette.js';

function limb(len, w, color, jointColor) {
  // pivot at top; upper segment, joint, lower pivot
  const upper = new THREE.Group();
  upper.add(at(rbox(w, len, w, color, 0.07, 4), 0, -len / 2, 0));
  const joint = at(rbox(w * 0.85, w * 0.55, w * 0.85, jointColor, 0.04), 0, -len - 0.02, 0);
  upper.add(joint);
  const lower = at(new THREE.Group(), 0, -len - 0.05, 0);
  lower.add(at(rbox(w * 0.95, len * 0.9, w * 0.95, color, 0.07, 4), 0, -len * 0.45, 0));
  upper.add(lower);
  return { upper, lower };
}

export function createToasty(color = P.toasty) {
  const root = new THREE.Group();
  const body = at(new THREE.Group(), 0, 0.88, 0); // hips
  root.add(body);
  const C = color, J = P.ink;

  const torso = at(rbox(0.72, 0.62, 0.52, C, 0.13, 4), 0, 0.36, 0);
  body.add(torso);
  const pelvis = at(rbox(0.6, 0.16, 0.44, J, 0.04), 0, 0.02, 0);
  body.add(pelvis);

  const head = at(new THREE.Group(), 0, 0.7, 0);
  body.add(head);
  head.add(at(rbox(0.16, 0.08, 0.16, J, 0.02), 0, 0.02, 0)); // neck
  const skull = at(rbox(0.98, 0.84, 0.86, C, 0.16, 5), 0, 0.47, 0);
  head.add(skull);
  const eyeM = mat(0x161210, { roughness: 0.3 });
  for (const s of [-1, 1]) {
    const e = at(mesh(new THREE.SphereGeometry(0.075, 14, 10), eyeM), s * 0.19, 0.53, 0.43);
    e.scale.set(0.85, 1.15, 0.4); head.add(e);
  }
  const smile = at(mesh(new THREE.TorusGeometry(0.075, 0.017, 6, 16, Math.PI), eyeM), 0, 0.37, 0.435);
  smile.rotation.z = Math.PI; head.add(smile);
  const blushM = mat(0xe0866a);
  for (const s of [-1, 1]) { const b = at(mesh(new THREE.CircleGeometry(0.06, 8), blushM), s * 0.32, 0.4, 0.432); head.add(b); }

  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const sh = at(new THREE.Group(), s * 0.47, 0.6, 0);
    sh.add(at(rbox(0.2, 0.16, 0.22, J, 0.04), 0, 0, 0));
    const { upper, lower } = limb(0.27, 0.19, C, J);
    upper.position.y = -0.06;
    sh.add(upper);
    lower.add(at(rbox(0.2, 0.17, 0.22, J, 0.05), 0, -0.3, 0)); // hand block
    const handSlot = at(new THREE.Group(), 0, -0.36, 0.05); lower.add(handSlot);
    body.add(sh);
    arms.push({ shoulder: sh, elbow: lower, hand: handSlot, side: s });

    const hip = at(new THREE.Group(), s * 0.17, -0.04, 0);
    const lg = limb(0.33, 0.22, C, J);
    hip.add(lg.upper);
    const foot = at(rbox(0.26, 0.14, 0.36, J === P.ink ? 0x6b3a22 : J, 0.04), 0, -0.36, 0.05);
    lg.lower.add(foot);
    const footSlot = at(new THREE.Group(), 0, -0.43, 0.05); lg.lower.add(footSlot);
    body.add(hip);
    legs.push({ hip, knee: lg.lower, foot: footSlot, side: s });
  }

  const slots = {
    hat: at(new THREE.Group(), 0, 0.89, 0),
    face: at(new THREE.Group(), 0, 0.53, 0.44),
    neck: at(new THREE.Group(), 0, 0.68, 0),
    outfit: new THREE.Group(),
  };
  head.add(slots.hat, slots.face);
  body.add(slots.neck, slots.outfit);

  const shadowBlob = at(new THREE.Mesh(new THREE.CircleGeometry(0.5, 12), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false })), 0, 0.02, 0);
  shadowBlob.rotation.x = -Math.PI / 2; root.add(shadowBlob);

  const c = { root, body, torso, head, arms, legs, slots, color, outfit: {}, held: null, skates: null };
  c.pose = (name, t, amt = 1) => applyPose(c, name, t, amt);
  return c;
}

const lerp = THREE.MathUtils.lerp;
/** Procedural poses. t = time (s), amt = movement intensity 0..1. */
export function applyPose(c, name, t, amt = 1) {
  const [la, ra] = c.arms, [ll, rl] = c.legs;
  let bodyY = 0.88, bodyRotX = 0, bodyRotZ = 0, headRotY = 0, headRotZ = 0;
  const set = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); };
  // defaults
  for (const a of c.arms) { set(a.shoulder, 0, 0, a.side * 0.12); set(a.elbow, -0.2); }
  for (const l of c.legs) { set(l.hip); set(l.knee); }

  if (name === 'idle') {
    const b = Math.sin(t * 2);
    bodyY += b * 0.015; headRotZ = Math.sin(t * 0.9) * 0.05;
    la.shoulder.rotation.z = -0.12 - b * 0.03; ra.shoulder.rotation.z = 0.12 + b * 0.03;
  } else if (name === 'walk' || name === 'run') {
    const sp = name === 'run' ? 11 : 8, s = Math.sin(t * sp) * amt, k = Math.max(0, Math.sin(t * sp + 1.6)) * amt;
    const k2 = Math.max(0, -Math.sin(t * sp + 1.6)) * amt;
    ll.hip.rotation.x = s * 0.65; rl.hip.rotation.x = -s * 0.65;
    ll.knee.rotation.x = k * 0.9; rl.knee.rotation.x = k2 * 0.9;
    la.shoulder.rotation.x = -s * 0.7; ra.shoulder.rotation.x = s * 0.7;
    la.elbow.rotation.x = -0.5; ra.elbow.rotation.x = -0.5;
    bodyY += Math.abs(Math.cos(t * sp)) * 0.06 * amt; bodyRotX = 0.06 * amt;
  } else if (name === 'skate') {
    const s = Math.sin(t * 3.2) * amt;
    bodyRotX = 0.25; bodyRotZ = s * 0.12; bodyY -= 0.08;
    ll.hip.rotation.set(-0.35 + Math.max(0, s) * 0.2, 0, -Math.max(0, -s) * 0.5);
    rl.hip.rotation.set(-0.35 + Math.max(0, -s) * 0.2, 0, Math.max(0, s) * 0.5);
    ll.knee.rotation.x = 0.6; rl.knee.rotation.x = 0.6;
    la.shoulder.rotation.set(-0.3, 0, -0.9 - s * 0.2); ra.shoulder.rotation.set(-0.3, 0, 0.9 - s * 0.2);
  } else if (name === 'sit') {
    ll.hip.rotation.set(-1.5, 0, -0.35); rl.hip.rotation.set(-1.5, 0, 0.35);
    ll.knee.rotation.x = 1.4; rl.knee.rotation.x = 1.4;
    la.shoulder.rotation.x = -0.8; ra.shoulder.rotation.x = -0.8; la.elbow.rotation.x = -0.6; ra.elbow.rotation.x = -0.6;
    bodyY = 0.5; headRotZ = Math.sin(t * 2) * 0.08;
  } else if (name === 'zip') {
    la.shoulder.rotation.set(0, 0, -2.45); ra.shoulder.rotation.set(0, 0, 2.45);
    la.elbow.rotation.x = 0; ra.elbow.rotation.x = 0;
    const s = Math.sin(t * 6) * 0.25;
    ll.hip.rotation.x = -0.6 + s; rl.hip.rotation.x = -0.6 - s; ll.knee.rotation.x = 0.8; rl.knee.rotation.x = 0.8;
    bodyRotX = -0.1;
  } else if (name === 'wave') {
    ra.shoulder.rotation.set(0, 0, 2.5 + Math.sin(t * 9) * 0.35); ra.elbow.rotation.x = -0.3;
    headRotZ = -0.12;
  } else if (name === 'cheer') {
    const h = Math.abs(Math.sin(t * 6));
    la.shoulder.rotation.set(0, 0, -2.35); ra.shoulder.rotation.set(0, 0, 2.35);
    la.elbow.rotation.x = 0; ra.elbow.rotation.x = 0;
    bodyY += h * 0.3; ll.knee.rotation.x = rl.knee.rotation.x = h * 0.5; ll.hip.rotation.x = rl.hip.rotation.x = -h * 0.3;
  } else if (name === 'peace') {
    ra.shoulder.rotation.set(-0.2, 0, 2.0); ra.elbow.rotation.x = -1.5; headRotZ = 0.18;
    la.shoulder.rotation.set(0, 0, -0.5); la.elbow.rotation.x = -1.6;
    bodyRotZ = -0.06;
  } else if (name === 'heart') {
    la.shoulder.rotation.set(0, 0, -2.4); ra.shoulder.rotation.set(0, 0, 2.4);
    la.elbow.rotation.set(0, 0, 1.4); ra.elbow.rotation.set(0, 0, -1.4); headRotZ = Math.sin(t * 2) * 0.1;
  } else if (name === 'cool') {
    la.shoulder.rotation.set(-1.2, 0, 0.4); la.elbow.rotation.x = -1.4;
    ra.shoulder.rotation.set(0, 0, 0.3); ra.elbow.rotation.x = -0.2;
    rl.hip.rotation.set(0, 0, 0.25); bodyRotZ = 0.08; headRotZ = -0.15; headRotY = 0.2;
  } else if (name === 'dance') { // t is in beats here
    const s = Math.sin(t * Math.PI), s2 = Math.sin(t * Math.PI / 2);
    la.shoulder.rotation.set(0, 0, -0.9 - 1.3 * Math.max(0, s)); ra.shoulder.rotation.set(0, 0, 0.9 + 1.3 * Math.max(0, -s));
    la.elbow.rotation.x = -0.8; ra.elbow.rotation.x = -0.8;
    bodyY += Math.abs(s) * 0.08 - 0.04; bodyRotZ = 0.14 * s2; headRotZ = -0.18 * s2; headRotY = 0.2 * s2;
    ll.knee.rotation.x = rl.knee.rotation.x = Math.abs(s) * 0.35; ll.hip.rotation.x = rl.hip.rotation.x = -Math.abs(s) * 0.2;
  } else if (name === 'give') {
    la.shoulder.rotation.x = -1.3; ra.shoulder.rotation.x = -1.3; la.elbow.rotation.x = 0; ra.elbow.rotation.x = 0;
  } else if (name === 'hold') {
    ra.shoulder.rotation.x = -0.6; ra.elbow.rotation.x = -1.2;
  }
  c.body.position.y = bodyY;
  c.body.rotation.set(bodyRotX, 0, bodyRotZ);
  c.head.rotation.set(0, headRotY, headRotZ);
}

// ---------- Accessories ----------
const ACC = {
  hat: {
    none: null,
    santa: () => {
      const g = new THREE.Group();
      const cone = at(mesh(new THREE.ConeGeometry(0.46, 0.85, 10), P.cranberry), 0, 0.42, -0.05);
      cone.rotation.x = -0.35; g.add(cone);
      g.add(at(mesh(new THREE.TorusGeometry(0.47, 0.11, 6, 14), P.snow), 0, 0.03, 0)).children.at(-1).rotation.x = Math.PI / 2;
      g.add(at(mesh(new THREE.IcosahedronGeometry(0.13, 1), P.snow), 0, 0.72, -0.4));
      return g;
    },
    beanie: () => {
      const g = new THREE.Group();
      // snug, short beanie: ribbed cuff, low dome, small pom-pom
      g.add(at(mesh(new THREE.CylinderGeometry(0.56, 0.57, 0.2, 20), 0x7a1826), 0, -0.04, 0));
      g.add(at(mesh(new THREE.CylinderGeometry(0.5, 0.53, 0.1, 20), 0x8c1c2c), 0, 0.1, 0));
      const dome = at(mesh(new THREE.SphereGeometry(0.5, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0x8c1c2c), 0, 0.14, 0); dome.scale.y = 0.55; g.add(dome);
      g.add(at(mesh(new THREE.IcosahedronGeometry(0.13, 2), 0x8c1c2c), 0, 0.46, 0));
      return g;
    },
    tophat: () => {
      const g = new THREE.Group();
      g.add(at(mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 14), P.ink), 0, 0.02, 0));
      g.add(at(mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.6, 14), P.ink), 0, 0.33, 0));
      g.add(at(mesh(new THREE.CylinderGeometry(0.385, 0.385, 0.1, 14), P.cranberry), 0, 0.1, 0));
      g.add(at(mesh(new THREE.IcosahedronGeometry(0.07, 0), P.emerald), 0.3, 0.14, 0.2));
      return g;
    },
    antlers: () => {
      const g = new THREE.Group();
      for (const s of [-1, 1]) {
        const a = at(mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.5, 6), P.wood), s * 0.3, 0.22, 0); a.rotation.z = -s * 0.35; g.add(a);
        const b = at(mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.25, 6), P.wood), s * 0.42, 0.35, 0); b.rotation.z = -s * 1.0; g.add(b);
        const c2 = at(mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.22, 6), P.wood), s * 0.32, 0.47, 0.03); c2.rotation.z = s * 0.3; g.add(c2);
      }
      g.add(at(mesh(new THREE.BoxGeometry(1.0, 0.06, 0.1), P.cranberry), 0, 0.0, 0));
      return g;
    },
    elf: () => {
      const g = new THREE.Group();
      const cone = at(mesh(new THREE.ConeGeometry(0.47, 1.0, 9), P.emerald), 0, 0.5, 0); cone.rotation.z = 0.35; g.add(cone);
      const band = at(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 9), P.mustard), 0, 0.05, 0); g.add(band);
      g.add(at(mesh(new THREE.IcosahedronGeometry(0.09, 0), glow(P.mustard, 1)), -0.33, 0.95, 0));
      return g;
    },
  },
  face: {
    none: null,
    sunglasses: () => {
      const g = new THREE.Group();
      const lens = mat(0x111111, { metalness: 0.6, roughness: 0.15 });
      for (const s of [-1, 1]) g.add(at(rbox(0.3, 0.18, 0.04, lens, 0.03), s * 0.19, 0, 0.02));
      g.add(at(mesh(new THREE.BoxGeometry(0.86, 0.04, 0.04), P.ink), 0, 0.07, 0.02));
      return g;
    },
    stars: () => {
      const g = new THREE.Group();
      const shape = new THREE.Shape();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.08 : 0.19, a = i / 10 * Math.PI * 2 + Math.PI / 2; shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false });
      for (const s of [-1, 1]) g.add(at(mesh(geo, mat(P.mustard, { metalness: 0.5, roughness: 0.3 })), s * 0.2, 0, 0));
      g.add(at(mesh(new THREE.BoxGeometry(0.2, 0.035, 0.04), P.mustard), 0, 0.03, 0.02));
      return g;
    },
    visor: () => {
      const g = new THREE.Group();
      g.add(at(rbox(0.86, 0.17, 0.05, mat(0x55c8ff, { emissive: 0x2288cc, emissiveIntensity: 0.8, metalness: 0.4, roughness: 0.1, transparent: true, opacity: 0.85 }), 0.04), 0, 0, 0.03));
      return g;
    },
    round: () => {
      const g = new THREE.Group();
      for (const s of [-1, 1]) { const r = at(mesh(new THREE.TorusGeometry(0.12, 0.025, 5, 12), P.mustard), s * 0.19, 0, 0.02); g.add(r); }
      g.add(at(mesh(new THREE.BoxGeometry(0.14, 0.03, 0.03), P.mustard), 0, 0.02, 0.02));
      return g;
    },
  },
  neck: {
    none: null,
    scarf: () => {
      const g = new THREE.Group();
      g.add(at(rbox(0.82, 0.18, 0.62, P.emerald, 0.07), 0, 0, 0));
      const tail = at(rbox(0.2, 0.5, 0.08, P.emerald, 0.04), -0.24, -0.25, 0.31); tail.rotation.z = 0.15; g.add(tail);
      const tail2 = at(rbox(0.2, 0.3, 0.08, 0x1a6b4a, 0.04), -0.08, -0.18, 0.32); tail2.rotation.z = -0.1; g.add(tail2);
      g.userData.tail = tail;
      return g;
    },
    bowtie: () => {
      const g = new THREE.Group();
      for (const s of [-1, 1]) { const w = at(mesh(new THREE.ConeGeometry(0.1, 0.18, 4), P.mustard), s * 0.09, -0.06, 0.28); w.rotation.z = s * Math.PI / 2; g.add(w); }
      g.add(at(rbox(0.07, 0.07, 0.06, P.cranberry, 0.02), 0, -0.06, 0.29));
      return g;
    },
    bell: () => {
      const g = new THREE.Group();
      const band = at(mesh(new THREE.TorusGeometry(0.33, 0.05, 5, 12), P.cranberry), 0, 0, 0); band.rotation.x = Math.PI / 2; band.scale.set(1.2, 0.9, 1); g.add(band);
      g.add(at(mesh(new THREE.IcosahedronGeometry(0.1, 1), mat(P.mustard, { metalness: 0.7, roughness: 0.25 })), 0, -0.1, 0.3));
      return g;
    },
  },
  outfit: {
    none: null,
    santa: (c) => {
      const g = new THREE.Group();
      g.add(at(rbox(0.8, 0.66, 0.6, P.cranberry, 0.08, 2), 0, 0.36, 0));
      g.add(at(rbox(0.82, 0.1, 0.62, P.ink, 0.03), 0, 0.12, 0));
      g.add(at(rbox(0.16, 0.12, 0.05, P.mustard, 0.02), 0, 0.12, 0.31));
      g.add(at(rbox(0.12, 0.6, 0.05, P.snow, 0.03), 0, 0.38, 0.305));
      g.add(at(rbox(0.84, 0.09, 0.64, P.snow, 0.04), 0, 0.03, 0));
      // sleeves on upper arms
      for (const a of c.arms) {
        const sl = at(rbox(0.24, 0.24, 0.26, P.cranberry, 0.05), 0, -0.18, 0); sl.userData.acc = true;
        const cuff = at(rbox(0.25, 0.07, 0.27, P.snow, 0.03), 0, -0.3, 0); cuff.userData.acc = true;
        a.shoulder.children[1].add(sl, cuff); g.userData.extra = (g.userData.extra || []).concat([sl, cuff]);
      }
      return g;
    },
    sweater: (c) => {
      const g = new THREE.Group();
      g.add(at(rbox(0.78, 0.64, 0.58, P.emerald, 0.08, 2), 0, 0.36, 0));
      for (let i = 0; i < 5; i++) g.add(at(rbox(0.1, 0.1, 0.04, i % 2 ? P.snow : P.mustard, 0.02), -0.28 + i * 0.14, 0.4, 0.29));
      g.add(at(rbox(0.8, 0.07, 0.6, P.cranberry, 0.03), 0, 0.58, 0));
      g.add(at(rbox(0.8, 0.07, 0.6, P.cranberry, 0.03), 0, 0.12, 0));
      g.add(at(mesh(new THREE.IcosahedronGeometry(0.08, 0), glow(P.mustard, 0.6)), 0, 0.26, 0.29));
      return g;
    },
    tux: () => {
      const g = new THREE.Group();
      g.add(at(rbox(0.78, 0.64, 0.58, 0x1d1d26, 0.08, 2), 0, 0.36, 0));
      g.add(at(rbox(0.26, 0.58, 0.05, P.snow, 0.03), 0, 0.38, 0.285));
      for (let i = 0; i < 3; i++) g.add(at(mesh(new THREE.IcosahedronGeometry(0.025, 0), P.ink), 0, 0.22 + i * 0.12, 0.315));
      return g;
    },
  },
};
export const ACCESSORIES = Object.fromEntries(Object.entries(ACC).map(([k, v]) => [k, Object.keys(v)]));

export function setAccessory(c, slot, name) {
  const holder = c.slots[slot];
  holder.clear();
  if (slot === 'outfit') {
    for (const a of c.arms) for (const ch of [...a.shoulder.children[1].children]) if (ch.userData.acc) a.shoulder.children[1].remove(ch);
  }
  c.outfit[slot] = name;
  const make = ACC[slot][name];
  if (make) holder.add(make(c));
}

export function setSkates(c, on) {
  if (!!c.skates === on) return;
  if (on) {
    c.skates = c.legs.map(l => {
      const g = new THREE.Group();
      g.add(at(rbox(0.28, 0.12, 0.38, P.snow, 0.04), 0, 0.02, 0));
      g.add(at(mesh(new THREE.BoxGeometry(0.03, 0.08, 0.46), mat(0xcfd8e0, { metalness: 0.9, roughness: 0.2 })), 0, -0.07, 0));
      l.foot.add(g); return g;
    });
  } else { c.skates.forEach(s => s.parent.remove(s)); c.skates = null; }
}

export function holdItem(c, obj) {
  const hand = c.arms[1].hand;
  hand.clear(); c.held = obj;
  if (obj) hand.add(obj);
}

/** Original robot baristas: nods to fellow AI agents, not anyone's logo. */
export function createBarista(kind) {
  const g = new THREE.Group();
  let head;
  if (kind === 'nova') { // round teal dome-head with a visor
    g.add(at(mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.9, 10), 0x2a9d8f), 0, 0.85, 0));
    head = at(new THREE.Group(), 0, 1.55, 0);
    head.add(mesh(new THREE.IcosahedronGeometry(0.42, 1), 0x2a9d8f));
    head.add(at(rbox(0.6, 0.18, 0.1, glow(0x9ff7ff, 1.6), 0.04), 0, 0.03, 0.36));
  } else if (kind === 'pixel') { // tall purple bot with antenna and screen face
    g.add(at(rbox(0.7, 1.0, 0.5, 0x6d4bb3, 0.08, 2), 0, 0.9, 0));
    head = at(new THREE.Group(), 0, 1.7, 0);
    head.add(rbox(0.75, 0.6, 0.55, 0x6d4bb3, 0.08, 2));
    head.add(at(rbox(0.56, 0.4, 0.05, 0x111122, 0.04), 0, 0, 0.27));
    for (const s of [-1, 1]) head.add(at(mesh(new THREE.BoxGeometry(0.1, 0.1, 0.02), glow(0xffd36b, 2)), s * 0.13, 0.04, 0.3));
    head.add(at(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 5), P.ink), 0, 0.45, 0));
    head.add(at(mesh(new THREE.IcosahedronGeometry(0.07, 0), glow(0xff6b9a, 2)), 0, 0.64, 0));
  } else { // 'echo': silver bot with a floating halo ring
    g.add(at(mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.95, 8), mat(0xc9ced6, { metalness: 0.5, roughness: 0.35 })), 0, 0.85, 0));
    head = at(new THREE.Group(), 0, 1.6, 0);
    head.add(mesh(new THREE.OctahedronGeometry(0.4, 1), mat(0xc9ced6, { metalness: 0.5, roughness: 0.35 })));
    for (const s of [-1, 1]) head.add(at(mesh(new THREE.SphereGeometry(0.06, 6, 4), glow(0x6bffb5, 2)), s * 0.14, 0.03, 0.33));
    const halo = at(mesh(new THREE.TorusGeometry(0.32, 0.03, 4, 18), glow(P.mustard, 1.5)), 0, 0.55, 0); halo.rotation.x = Math.PI / 2;
    head.add(halo); g.userData.halo = halo;
  }
  g.add(head);
  // apron
  g.add(at(rbox(0.56, 0.6, 0.06, P.snow, 0.03), 0, 0.8, kind === 'pixel' ? 0.26 : 0.4));
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = at(new THREE.Group(), s * (kind === 'pixel' ? 0.42 : 0.45), 1.2, 0);
    sh.add(at(rbox(0.14, 0.55, 0.14, P.ink, 0.04), 0, -0.27, 0));
    g.add(sh); arms.push(sh);
  }
  g.userData.head = head; g.userData.arms = arms;
  return g;
}

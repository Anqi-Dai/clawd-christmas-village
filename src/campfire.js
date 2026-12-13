// The Campfire Stage: a crackling bonfire with log seats, and a little stage where an original
// robot band plays live (see band.js for the music).
import * as THREE from 'three';
import { P, mat, glow, rbox, mesh, at, sign } from './palette.js';

const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const add = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });

export function buildBonfire(scene, W, col, pos) {
  const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
  // stone ring
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2, s = at(mesh(new THREE.IcosahedronGeometry(0.38 + (i % 3) * 0.06, 1), i % 2 ? 0x6d6f7c : 0x5a5c68), Math.cos(a) * 1.55, 0.18, Math.sin(a) * 1.55);
    s.scale.set(1, 0.65, 1.1); s.rotation.y = a; g.add(s);
  }
  g.add(at(mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.08, 16), 0x2a2220), 0, 0.04, 0)); // ash bed
  // teepee of logs
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2, l = at(mesh(new THREE.CylinderGeometry(0.11, 0.15, 2.0, 7), i % 2 ? P.wood : P.woodDark), Math.cos(a) * 0.45, 0.75, Math.sin(a) * 0.45);
    l.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55); g.add(l);
  }
  // embers glowing at the base
  const embers = at(mesh(new THREE.IcosahedronGeometry(0.75, 1), add(0xff5a1a, 0.8)), 0, 0.15, 0); embers.scale.y = 0.3; g.add(embers);
  // flames: layered additive cones that flicker
  const flames = [];
  const fl = (color, r, h, op, x, z) => { const f = at(new THREE.Mesh(new THREE.ConeGeometry(r, h, 8, 1, true), add(color, op)), x, h / 2 + 0.15, z); g.add(f); flames.push({ f, h, ph: Math.random() * 10 }); };
  fl(0xff3a0a, 0.85, 2.6, 0.55, 0, 0);
  fl(0xff7a1a, 0.62, 2.2, 0.6, 0.12, 0.05); fl(0xff7a1a, 0.55, 1.9, 0.6, -0.15, -0.1);
  fl(0xffc24a, 0.38, 1.5, 0.75, 0, 0.02); fl(0xfff0b0, 0.2, 0.9, 0.9, 0, 0);
  const haloS = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff8a30, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.55, depthWrite: false }));
  haloS.scale.set(7, 7, 1); haloS.position.y = 1.4; g.add(haloS);
  const poolM = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xff8030, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.45, depthWrite: false }));
  poolM.rotation.x = -Math.PI / 2; poolM.position.y = 0.07; g.add(poolM);
  const light = at(new THREE.PointLight(0xff8a3a, 40, 22, 1.6), 0, 2, 0); g.add(light);
  // sparks drift up and wink out (GPU-animated)
  const N = 90, sp = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { sp[i * 3] = (Math.random() - 0.5) * 0.8; sp[i * 3 + 2] = (Math.random() - 0.5) * 0.8; seed[i] = Math.random() * 10; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: 'attribute float aSeed; uniform float uT; varying float vA; void main(){ float life = fract(uT * (0.35 + fract(aSeed) * 0.3) + aSeed); vec3 p = position * (1.0 + life * 2.0); p.y = 0.6 + life * 6.0; p.x += sin(uT * 3.0 + aSeed * 7.0) * life * 0.6; p.z += cos(uT * 2.3 + aSeed * 5.0) * life * 0.6; vA = 1.0 - life; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = (40.0 + 30.0 * (1.0 - life)) / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(1.0, 0.6 + 0.3 * vA, 0.2, vA * smoothstep(0.5, 0.0, r)); }',
  });
  const sparks = new THREE.Points(sg, sparkMat); sparks.frustumCulled = false; g.add(sparks);
  // log seats around the fire
  W.fireSeats = [];
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + Math.PI / 4, r = 4.2;
    const lg = at(mesh(new THREE.CylinderGeometry(0.34, 0.36, 2.6, 10), P.wood), Math.cos(a) * r, 0.34, Math.sin(a) * r);
    lg.rotation.set(0, -a, Math.PI / 2); g.add(lg);
    for (const s of [-1, 1]) { const cap = at(mesh(new THREE.CircleGeometry(0.33, 10), 0xc89a6a), 0, s * 1.31, 0); cap.rotation.x = s * -Math.PI / 2; lg.add(cap); }
    const snowTop = at(rbox(2.2, 0.08, 0.4, P.snow, 0.04), Math.cos(a) * r, 0.7, Math.sin(a) * r); snowTop.rotation.y = -a + Math.PI / 2; snowTop.visible = i % 2 === 0; g.add(snowTop);
    // seat: on the log, facing the fire
    const seatPos = new THREE.Vector3(Math.cos(a) * r, 0.18, Math.sin(a) * r).add(pos);
    W.fireSeats.push({ pos: seatPos, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)) });
    col(seatPos.x, seatPos.z, 0.9);
  }
  col(pos.x, pos.z, 2.0);
  W.animated.push((t) => {
    for (const { f, h, ph } of flames) {
      const k = 0.85 + 0.25 * Math.sin(t * 11 + ph) * Math.sin(t * 7.3 + ph * 2);
      f.scale.set(1 + 0.08 * Math.sin(t * 13 + ph), k, 1 + 0.08 * Math.cos(t * 9 + ph)); f.position.y = h * k / 2 + 0.15;
      f.rotation.y = t * 0.6 + ph;
    }
    light.intensity = 34 + 10 * Math.sin(t * 17) * Math.sin(t * 6.1);
    haloS.material.opacity = 0.45 + 0.12 * Math.sin(t * 9);
    sparkMat.uniforms.uT.value = t;
  });
  W.interactables.push({ id: 'fire', pos: pos.clone(), r: 6, label: 'Sit by the bonfire and toast a marshmallow' });
}

// ---------- Robot band ----------
function bandBot(kind) {
  const g = new THREE.Group(); const parts = {};
  const body = { drums: 0x3a7bd5, guitar: P.cranberry, keys: P.mustard, vocals: 0x7d5ab8 }[kind];
  g.add(at(rbox(0.8, 0.9, 0.55, body, 0.14, 4), 0, 1.05, 0));
  g.add(at(rbox(0.6, 0.2, 0.45, P.ink, 0.05), 0, 0.55, 0));
  for (const s of [-1, 1]) g.add(at(rbox(0.22, 0.55, 0.24, P.ink, 0.06), s * 0.2, 0.27, 0));
  const head = at(new THREE.Group(), 0, 1.55, 0); g.add(head); parts.head = head;
  if (kind === 'drums') { head.add(at(mesh(new THREE.IcosahedronGeometry(0.42, 2), body), 0, 0.35, 0)); head.add(at(rbox(0.5, 0.14, 0.08, glow(0x9ff7ff, 1.6), 0.04), 0, 0.4, 0.36)); }
  else if (kind === 'guitar') { head.add(at(rbox(0.66, 0.56, 0.52, body, 0.14, 4), 0, 0.33, 0)); for (const s of [-1, 1]) head.add(at(mesh(new THREE.SphereGeometry(0.07, 10, 8), glow(0xfff0a0, 2)), s * 0.15, 0.38, 0.27)); head.add(at(mesh(new THREE.ConeGeometry(0.2, 0.5, 4), P.ink), 0, 0.82, 0)).children.at(-1).rotation.z = 0.4; }
  else if (kind === 'keys') { head.add(at(mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.55, 14), body), 0, 0.3, 0)); head.add(at(rbox(0.55, 0.12, 0.1, mat(0x111111, { metalness: 0.6, roughness: 0.15 }), 0.04), 0, 0.36, 0.33)); }
  else { head.add(at(mesh(new THREE.OctahedronGeometry(0.42, 1), body), 0, 0.38, 0)); for (const s of [-1, 1]) head.add(at(mesh(new THREE.SphereGeometry(0.06, 8, 6), glow(0xff9fe0, 2)), s * 0.14, 0.42, 0.32)); head.add(at(mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 12, Math.PI), P.ink), 0, 0.27, 0.33)).children.at(-1).rotation.z = Math.PI; }
  const arms = [];
  for (const s of [-1, 1]) { const sh = at(new THREE.Group(), s * 0.5, 1.35, 0); sh.add(at(rbox(0.16, 0.6, 0.16, P.ink, 0.05), 0, -0.3, 0)); g.add(sh); arms.push(sh); }
  parts.arms = arms;
  // instruments
  if (kind === 'drums') {
    const kit = new THREE.Group(); kit.position.z = 0.9;
    const bass = at(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.45, 16), P.snow), 0, 0.5, 0.1); bass.rotation.x = Math.PI / 2; kit.add(bass);
    kit.add(at(mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.47, 16, 1, true), mat(P.cranberry, { side: THREE.DoubleSide })), 0, 0.5, 0.1)).children.at(-1).rotation.x = Math.PI / 2;
    for (const [x, y, r] of [[-0.6, 0.95, 0.28], [0.55, 0.95, 0.3], [0, 1.05, 0.24]]) kit.add(at(mesh(new THREE.CylinderGeometry(r, r, 0.22, 14), P.snow), x, y, -0.15));
    for (const x of [-0.95, 0.95]) { kit.add(at(mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 5), P.ink), x, 0.65, -0.1)); const cym = at(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 16), mat(P.mustard, { metalness: 0.8, roughness: 0.25 })), x, 1.32, -0.1); kit.add(cym); parts['cym' + (x > 0 ? 'R' : 'L')] = cym; }
    g.add(kit); parts.kit = kit;
    for (const a of arms) a.add(at(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 5), P.wood), 0, -0.65, 0.2));
  } else if (kind === 'guitar') {
    const gt = new THREE.Group(); gt.position.set(0.05, 1.0, 0.36); gt.rotation.z = -0.5;
    gt.add(at(mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 14), P.mustard), -0.15, 0, 0)).children.at(-1).rotation.x = Math.PI / 2;
    gt.add(at(mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 14), P.mustard), 0.2, 0, 0)).children.at(-1).rotation.x = Math.PI / 2;
    gt.add(at(rbox(1.0, 0.09, 0.06, P.woodDark, 0.02), 0.75, 0, 0.03));
    gt.add(at(rbox(0.18, 0.16, 0.07, P.ink, 0.02), 1.3, 0, 0.03));
    g.add(gt); parts.guitar = gt;
    arms[0].rotation.set(-0.9, 0, -1.0); // fretting hand
  } else if (kind === 'keys') {
    const kb = new THREE.Group(); kb.position.set(0, 0, 0.85);
    kb.add(at(rbox(1.6, 0.14, 0.55, P.ink, 0.04), 0, 1.0, 0));
    for (let i = 0; i < 12; i++) kb.add(at(rbox(0.11, 0.04, 0.3, P.snow, 0.01), -0.66 + i * 0.12, 1.08, 0.1));
    for (const x of [-0.6, 0.6]) { const leg = at(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 5), P.ink), x, 0.45, 0); leg.rotation.x = x > 0 ? 0.3 : -0.3; kb.add(leg); }
    g.add(kb);
    for (const a of arms) a.rotation.x = -1.1;
  } else {
    const st = new THREE.Group(); st.position.set(0, 0, 0.6);
    st.add(at(mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 6), P.ink), 0, 0.8, 0));
    st.add(at(mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.06, 10), P.ink), 0, 0.03, 0));
    st.add(at(mesh(new THREE.SphereGeometry(0.1, 10, 8), mat(0x999999, { metalness: 0.7, roughness: 0.3 })), 0, 1.65, 0));
    g.add(st);
  }
  g.userData = { kind, ...parts };
  return g;
}

export function buildStage(scene, W, col, pos) {
  const g = new THREE.Group(); g.position.copy(pos); scene.add(g); // faces +z (toward the bonfire)
  const w = 13, d = 7;
  g.add(at(rbox(w, 1.0, d, P.woodDark, 0.12), 0, 0.5, 0));
  g.add(at(rbox(w - 0.3, 0.08, d - 0.3, 0x8a5a3a, 0.04), 0, 1.02, 0));
  for (let i = 0; i < 3; i++) g.add(at(rbox(3, 0.25, 0.6, P.wood, 0.05), 0, 0.12 + i * 0.3, d / 2 + 1.3 - i * 0.5)); // front steps
  // back wall and arch frame
  g.add(at(rbox(w, 6, 0.3, 0x1c2a4a, 0.08), 0, 3.5, -d / 2 + 0.2));
  for (const s of [-1, 1]) g.add(at(rbox(0.5, 7.2, 0.5, P.cranberry, 0.1), s * (w / 2 - 0.2), 3.6, -d / 2 + 0.4));
  const arch = new THREE.Mesh(new THREE.TorusGeometry(w / 2 - 0.2, 0.25, 8, 40, Math.PI), mat(P.cranberry)); arch.position.set(0, 7.0, -d / 2 + 0.4); arch.scale.y = 0.35; g.add(arch);
  const banner = at(sign('Campfire Stage', 6.5, 1.2, { bg: '#1f7a55' }), 0, 6.3, -d / 2 + 0.4); g.add(banner);
  // stars on the back wall
  for (let i = 0; i < 26; i++) { const s = at(mesh(new THREE.OctahedronGeometry(0.08 + Math.random() * 0.08, 0), glow(0xfff2c0, 1.5)), (Math.random() - 0.5) * (w - 1.5), 1.7 + Math.random() * 3.6, -d / 2 + 0.38); g.add(s); }
  // bulb lights along the arch
  const bulbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.13, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), 26), m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < 26; i++) { const a = i / 25 * Math.PI; m4.setPosition(Math.cos(a) * (w / 2 - 0.2), 7.0 + Math.sin(a) * (w / 2 - 0.2) * 0.35, -d / 2 + 0.75); bulbs.setMatrixAt(i, m4); bulbs.setColorAt(i, c.set([0xffc860, 0xff5a5a, 0x7dff9b, 0x6bc6ff][i % 4]).multiplyScalar(2.5)); }
  g.add(bulbs); W.twinkles.push({ mesh: bulbs, pal: [0xffc860, 0xff5a5a, 0x7dff9b, 0x6bc6ff], count: 26 });
  // speakers
  for (const s of [-1, 1]) {
    const sp = new THREE.Group(); sp.position.set(s * (w / 2 + 0.8), 0, d / 2 - 1);
    sp.add(at(rbox(1.2, 2.4, 1.0, 0x1b1b22, 0.08), 0, 1.2, 0));
    for (const [y, r] of [[1.7, 0.3], [0.8, 0.42]]) { const cone = at(mesh(new THREE.CylinderGeometry(r, r * 0.6, 0.1, 16), 0x333344), 0, y, 0.5); cone.rotation.x = Math.PI / 2; sp.add(cone); }
    g.add(sp); W.speakers = (W.speakers || []).concat(sp);
  }
  // spotlight beams sweeping across the stage
  const beams = [];
  for (const [x, color] of [[-4, 0xff6ad5], [0, 0xffe08a], [4, 0x6ad5ff]]) {
    const piv = at(new THREE.Group(), x, 8.2, d / 2 - 0.5); g.add(piv);
    piv.add(at(rbox(0.5, 0.45, 0.6, P.ink, 0.06), 0, 0, 0));
    const beam = new THREE.Mesh(new THREE.ConeGeometry(1.3, 7.5, 20, 1, true), add(color, 0.12)); beam.position.y = -3.75; piv.add(beam);
    beams.push({ piv, ph: x });
    piv.rotation.x = -0.35;
  }
  // the band (original robots)
  const players = [['drums', 0, -1.6], ['guitar', -3.6, 0.4], ['keys', 3.6, -0.2], ['vocals', 0, 1.8]].map(([k, x, z]) => {
    const b = bandBot(k); b.position.set(x, 1.05, z); g.add(b); return b;
  });
  // floating music notes
  const noteTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.font = 'bold 52px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('♪', 32, 34); return new THREE.CanvasTexture(cv); })();
  const notes = [];
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTex, color: [0xffd36b, 0xff8ad8, 0x8ae0ff, 0xb6ff8a][i % 4], transparent: true, depthWrite: false }));
    s.scale.setScalar(0.7); g.add(s); notes.push({ s, ph: i / 10, x: (Math.random() - 0.5) * 9 });
  }
  // the stage is solid: a ring of colliders
  for (let x = -w / 2; x <= w / 2; x += 1.6) for (const z of [-d / 2, d / 2 - 0.6]) col(pos.x + x, pos.z + z, 1.0);
  for (const z of [-1.5, 1]) for (const s of [-1, 1]) col(pos.x + s * w / 2, pos.z + z, 1.0);
  for (const s of [-1, 1]) col(pos.x + s * (w / 2 + 0.8), pos.z + d / 2 - 1, 1.0);

  // beat-driven animation; W.band.beat is supplied by the audio engine (falls back to the clock)
  W.band = { players, beat: null, bpm: 120 };
  W.animated.push((t) => {
    const beat = W.band.beat ?? t * W.band.bpm / 60, ph = beat % 1, hit = Math.exp(-ph * 6);
    for (const b of players) {
      const u = b.userData, bob = Math.abs(Math.sin(beat * Math.PI));
      u.head.rotation.x = 0.12 * bob; b.position.y = 1.05 + 0.05 * bob;
      if (u.kind === 'drums') { u.arms[0].rotation.x = -0.6 - 0.7 * (Math.floor(beat) % 2 ? hit : 0); u.arms[1].rotation.x = -0.6 - 0.7 * (Math.floor(beat) % 2 ? 0 : hit); if (u.cymL) u.cymL.rotation.z = 0.15 * hit; if (u.cymR) u.cymR.rotation.x = 0.15 * Math.exp(-((beat * 2) % 1) * 6); }
      else if (u.kind === 'guitar') { u.arms[1].rotation.set(-0.5 - 0.4 * Math.exp(-((beat * 2) % 1) * 5), 0, 0.3); u.guitar.rotation.z = -0.5 + 0.06 * bob; b.rotation.y = 0.25 * Math.sin(beat * Math.PI / 4); }
      else if (u.kind === 'keys') { u.arms[0].rotation.z = -0.15 + 0.1 * Math.sin(beat * Math.PI * 2); u.arms[1].rotation.z = 0.15 - 0.1 * Math.cos(beat * Math.PI * 2); }
      else { b.rotation.y = 0.3 * Math.sin(beat * Math.PI / 2); u.arms[1].rotation.set(0, 0, 0.4 + 1.4 * (0.5 + 0.5 * Math.sin(beat * Math.PI / 2))); u.arms[0].rotation.set(-1.2, 0, 0); }
    }
    for (const { piv, ph: p2 } of beams) { piv.rotation.z = 0.5 * Math.sin(t * 0.7 + p2); piv.rotation.x = -0.3 + 0.15 * Math.sin(t * 0.9 + p2 * 2); }
    for (const sp of W.speakers) sp.scale.setScalar(1 + 0.03 * hit);
    for (const n of notes) { const k = (t * 0.25 + n.ph) % 1; n.s.position.set(n.x + Math.sin(t + n.ph * 9) * 0.5, 2.5 + k * 6, 1.5); n.s.material.opacity = Math.sin(k * Math.PI); }
  });
  W.interactables.push({ id: 'stage', pos: pos.clone().add(new THREE.Vector3(0, 0, d / 2 + 4)), r: 4.5, label: 'Dance to the band' });
}

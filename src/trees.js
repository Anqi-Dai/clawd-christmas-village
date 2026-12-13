// Forest: a handful of hand-shaped tree variants (spruces, tall firs, young pines, bare birches),
// each merged into one vertex-coloured mesh and drawn with instancing. Trees grow in clusters
// with uneven sizes, so the woods read as natural rather than stamped out.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const nz = (x, y, z) => Math.sin(x * 1.7 + y * 2.3 + z * 1.1) * Math.sin(x * 0.9 - z * 2.1 + y * 0.7) + 0.5 * Math.sin(x * 3.1 + z * 2.7 - y * 1.9);

/** Prepare a piece for merging: non-indexed, vertex colours from fn(x,y,z,normalY) or a flat colour. */
function piece(geo, color, fn) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position, c = new Float32Array(p.count * 3), base = new THREE.Color(color), tmp = new THREE.Color();
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    tmp.copy(base); if (fn) fn(tmp, p.getX(i), p.getY(i), p.getZ(i), n.getY(i));
    c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}

/** A shaggy tier of branches: a cone whose rim droops and juts unevenly. */
function tier(r, h, segs, seed, droop) {
  const g = new THREE.ConeGeometry(r, h, segs, 2, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rad = Math.hypot(x, z);
    if (rad < 1e-3) continue;
    const a = Math.atan2(z, x), k = (rad / r);
    const jut = 1 + 0.18 * Math.sin(a * 3 + seed) * k + 0.1 * Math.sin(a * 7 + seed * 2) * k;
    p.setXYZ(i, x * jut, y - droop * k * k * (0.6 + 0.4 * Math.sin(a * 5 + seed)), z * jut);
  }
  // close the bottom so it doesn't look hollow from below
  const base = new THREE.CircleGeometry(r * 0.92, segs); base.rotateX(Math.PI / 2); base.translate(0, -h / 2 - droop * 0.3, 0);
  return [g, base];
}

function spruce(seed, { tiers = 6, width = 1, snow = 0.6, hue = 0 } = {}) {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.12, 0.22, 1.6, 7); trunk.translate(0, 0.8, 0);
  parts.push(piece(trunk, 0x4a2f1f));
  const green = new THREE.Color().setHSL(0.37 + hue, 0.55, 0.15);
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, r = width * (1.9 - t * 1.55) * (0.92 + 0.16 * Math.sin(seed + i * 2.1)), h = 2.0 - t * 0.7;
    const y = 1.1 + i * (6.4 / tiers) + 0.12 * Math.sin(seed * 3 + i);
    const segs = 9 + (i % 3);
    const [cone, base] = tier(r, h, segs, seed + i * 1.7, 0.35 * (1 - t));
    for (const g of [cone, base]) {
      g.rotateY(seed * 0.7 + i * 0.9); g.translate(0.06 * Math.sin(seed + i), y + h / 2, 0.06 * Math.cos(seed * 2 + i));
      parts.push(piece(g, green, (c, x, yy, z, ny) => {
        // lighter on upper, outer needles; darker deep inside; snow settles on the up-facing outer rim
        const rel = (yy - y) / h, rad = Math.hypot(x, z) / r;
        c.multiplyScalar(0.7 + 0.45 * rel + 0.25 * rad + 0.12 * nz(x * 2, yy * 2, z * 2));
        const snowy = snow * (ny > 0.45 ? 1 : 0) * (rad > 0.45 ? 1 : 0) * (0.5 + 0.5 * nz(x * 3 + seed, yy * 3, z * 3));
        if (snowy > 0.42) c.setRGB(0.88, 0.91, 0.96).multiplyScalar(0.9 + 0.1 * rel);
      }));
    }
  }
  const tip = new THREE.ConeGeometry(0.18 * width, 0.9, 6); tip.translate(0, 1.1 + tiers * (6.4 / tiers) + 0.6, 0);
  parts.push(piece(tip, snow > 0.5 ? 0xe6ebf3 : green));
  return mergeGeometries(parts);
}

function birch(seed) {
  const parts = [];
  const bark = (c, x, y, z) => { const band = Math.sin(y * 9 + seed) * Math.sin(y * 3.3 + x * 5) > 0.55; if (band) c.setRGB(0.12, 0.11, 0.12); };
  const limb = (a, b, r0, r1) => {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const g = new THREE.CylinderGeometry(r1, r0, len, 6); g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z);
    parts.push(piece(g, 0xe9e6df, bark));
  };
  const top = new THREE.Vector3(0.2 * Math.sin(seed), 7.5, 0.2 * Math.cos(seed));
  limb(new THREE.Vector3(0, 0, 0), top, 0.22, 0.07);
  for (let i = 0; i < 7; i++) {
    const y = 2.6 + i * 0.7, a = seed + i * 2.4, len = 2.2 - i * 0.18;
    const s = new THREE.Vector3(top.x * y / 7.5, y, top.z * y / 7.5);
    const e = s.clone().add(new THREE.Vector3(Math.cos(a) * len, len * 0.8, Math.sin(a) * len));
    limb(s, e, 0.08, 0.025);
    const e2 = e.clone().add(new THREE.Vector3(Math.cos(a + 0.8) * 0.7, 0.6, Math.sin(a + 0.8) * 0.7));
    limb(e.clone().lerp(s, 0.35), e2, 0.035, 0.012);
  }
  // a few clumps of snow caught in the forks
  for (let i = 0; i < 4; i++) {
    const b = new THREE.IcosahedronGeometry(0.28, 1); b.scale(1, 0.45, 1); b.translate(Math.cos(seed + i * 2.4) * 0.9, 3.2 + i * 0.75, Math.sin(seed + i * 2.4) * 0.9);
    parts.push(piece(b, 0xeef2f8));
  }
  return mergeGeometries(parts);
}

/** World-space noise mottling so big flat faces don't read as plastic. */
function mottle(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vTW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvTW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvTW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif');
    sh.fragmentShader = 'varying vec3 vTW;\nfloat h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\nfloat n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n' +
      sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat mt = n3(vTW * 3.0) * 0.55 + n3(vTW * 9.0) * 0.45;\ndiffuseColor.rgb *= 0.82 + 0.36 * mt;');
  };
  m.customProgramCacheKey = () => 'mottle';
  return m;
}

export function buildForest(scene, { rand, terrainY, avoid, lake, lakeR, col, paths = [] }) {
  const rr = (a, b) => a + rand() * (b - a);
  const variants = [
    spruce(1.3, { tiers: 6, width: 1.0, snow: 0.7 }),
    spruce(4.1, { tiers: 7, width: 0.85, snow: 0.45, hue: 0.02 }),
    spruce(2.7, { tiers: 5, width: 1.15, snow: 0.7, hue: -0.015 }),
    spruce(6.2, { tiers: 8, width: 0.7, snow: 0.3, hue: 0.03 }),   // tall, narrow fir
    spruce(8.8, { tiers: 4, width: 1.25, snow: 0.6 }),             // squat young pine
    spruce(5.5, { tiers: 6, width: 0.95, snow: 0.15, hue: 0.01 }), // barely dusted
    birch(0.7), birch(3.9),
  ];
  const isBirch = i => i >= 6;
  const mat = mottle(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }));

  // --- placement: clusters, then sparse singles ---
  const spots = [];
  const cell = 2.4, grid = new Map(), key = (x, z) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
  const free = (x, z, r) => {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const s of grid.get(`${Math.floor(x / cell) + dx},${Math.floor(z / cell) + dz}`) || []) if (Math.hypot(s.x - x, s.z - z) < r) return false;
    return true;
  };
  const segDist = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); };
  const ok = (x, z, clear) => !avoid.some(v => Math.hypot(v.x - x, v.z - z) < clear) && !paths.some(([a, b]) => segDist(x, z, a, b) < 6) && Math.hypot(x - lake.x, z - lake.z) > lakeR + 5 && Math.hypot(x, z) < 165;
  const place = (x, z, s, v) => {
    const t = { x, z, s, v, sy: s * rr(0.85, 1.25), ry: rand() * 6.28, lean: rr(-0.04, 0.04) };
    spots.push(t); const k = key(x, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(t);
  };
  const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;
  for (let c = 0; c < 46; c++) {
    const a = rand() * 6.283, d = c < 10 ? rr(26, 55) : rr(58, 150);
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d, sigma = rr(3, 9), n = Math.floor(rr(5, 16) * (d > 60 ? 1 : 0.6));
    const birchy = rand() < 0.25;
    for (let i = 0; i < n * 3 && n > 0; i++) {
      const x = cx + gauss() * sigma * 1.6, z = cz + gauss() * sigma * 1.6, dist = Math.hypot(x - cx, z - cz) / (sigma * 1.6);
      const s = (d < 58 ? rr(0.45, 0.9) : rr(0.7, 1.5)) * (1.25 - 0.5 * Math.min(1, dist)); // tall in the middle, saplings at the edge
      if (!ok(x, z, d < 58 ? 12 : 15) || !free(x, z, 1.8 * s)) continue;
      const v = birchy && rand() < 0.6 ? 6 + Math.floor(rand() * 2) : Math.floor(rand() * 6);
      place(x, z, s, v);
      if (spots.length > 900) break;
    }
  }
  for (let i = 0; i < 60; i++) { // a few loners
    const a = rand() * 6.283, d = rr(22, 150), x = Math.cos(a) * d, z = Math.sin(a) * d, s = rr(0.4, 1.2);
    if (ok(x, z, 13) && free(x, z, 3)) place(x, z, s, Math.floor(rand() * variants.length));
  }

  // --- instancing ---
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), tint = new THREE.Color();
  variants.forEach((geo, vi) => {
    const list = spots.filter(s => s.v === vi);
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((s, i) => {
      e.set(s.lean, s.ry, s.lean * 0.7); q.setFromEuler(e);
      m4.compose(p.set(s.x, terrainY(s.x, s.z) - 0.15, s.z), q, sc.set(s.s * (isBirch(vi) ? 1 : rr(0.85, 1.15)), s.sy, s.s * rr(0.85, 1.15)));
      im.setMatrixAt(i, m4);
      const v = rr(0.85, 1.12); im.setColorAt(i, tint.setRGB(v * rr(0.95, 1.03), v, v * rr(0.95, 1.05)));
      if (Math.hypot(s.x, s.z) < 90) col(s.x, s.z, isBirch(vi) ? 0.45 : 1.0 * s.s);
    });
    im.castShadow = true; im.receiveShadow = true;
    scene.add(im);
  });
  return spots.length;
}

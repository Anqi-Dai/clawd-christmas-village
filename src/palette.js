import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const P = {
  rust: 0xb7472a,
  toasty: 0xc96a3f,
  emerald: 0x1f7a55,
  emeraldDark: 0x14523a,
  mustard: 0xd9a425,
  cranberry: 0x9b1b30,
  snow: 0xf4f1ea,
  ink: 0x2a2320,
  wood: 0x7a4a2e,
  woodDark: 0x4e2f1d,
  ice: 0xa9d3e6,
  night: 0x1b2a45,
  rock: 0x5b6475,
};

const matCache = new Map();
/** Flat-shaded faceted material, cached by color/options. */
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.75, metalness: 0.02, ...opts }));
  }
  return matCache.get(key);
}
export function glow(color, intensity = 2) {
  return mat(color, { emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
}

/** Chamfered box: low-poly, but with bevel facets so it isn't blocky. */
export function rbox(w, h, d, color, r = 0.06, segs = 3, opts) {
  segs = Math.max(segs, 3); // more bevel facets: low-poly, not blocky
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, segs, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), typeof color === 'object' ? color : mat(color, opts));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function mesh(geo, color, opts) {
  const m = new THREE.Mesh(geo, typeof color === 'object' ? color : mat(color, opts));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function at(obj, x = 0, y = 0, z = 0) { obj.position.set(x, y, z); return obj; }

/** Horizontal log-cabin texture (greyscale, tinted by material colour). */
let logTex;
export function logTexture() {
  if (logTex) return logTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    const y = i * 32, grd = g.createLinearGradient(0, y, 0, y + 32);
    grd.addColorStop(0, '#9a9a9a'); grd.addColorStop(0.35, '#ffffff'); grd.addColorStop(0.8, '#c8c8c8'); grd.addColorStop(1, '#5a5a5a');
    g.fillStyle = grd; g.fillRect(0, y, 64, 32);
  }
  logTex = new THREE.CanvasTexture(c); logTex.colorSpace = THREE.SRGBColorSpace;
  logTex.wrapS = logTex.wrapT = THREE.RepeatWrapping;
  return logTex;
}

/** Canvas texture for signs. */
export function signTexture(text, { bg = '#9b1b30', fg = '#f4f1ea', w = 512, h = 128, font = 'bold 64px "Trebuchet MS", sans-serif' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d9a425'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function sign(text, w, h, opts) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: signTexture(text, opts), roughness: 0.8, emissive: 0xffffff, emissiveIntensity: 0.15, emissiveMap: null }));
  m.material.emissiveMap = m.material.map;
  return m;
}

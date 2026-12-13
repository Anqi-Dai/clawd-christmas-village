import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { P, mat, rbox, mesh, at } from './palette.js';
import { createToasty, setAccessory, setSkates, holdItem, ACCESSORIES } from './toasty.js';
import { buildWorld, LAYOUT } from './world.js';
import { ITEMS, giftBox } from './items.js';
import { createBand } from './band.js';

// ---------- Renderer / scene ----------
const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (IS_TOUCH) document.body.classList.add('touch');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_TOUCH ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const FOG = new THREE.Color(0x3a4a78);
scene.fog = new THREE.Fog(FOG, 90, 330);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.25;

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 900);

// twilight sky dome
{
  const geo = new THREE.SphereGeometry(600, 32, 16);
  const top = new THREE.Color(0x081127), mid = new THREE.Color(0x2c3d6e), hor = new THREE.Color(0xb48a9c);
  const cols = []; const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 600; const c = y > 0.25 ? mid.clone().lerp(top, Math.min(1, (y - 0.25) / 0.6)) : hor.clone().lerp(mid, Math.max(0, y / 0.25));
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
  const starGeo = new THREE.BufferGeometry(); const sp = [];
  for (let i = 0; i < 900; i++) { const a = Math.random() * Math.PI * 2, e = Math.random() * 1.3 + 0.25; sp.push(Math.cos(a) * Math.cos(e) * 560, Math.sin(e) * 560, Math.sin(a) * Math.cos(e) * 560); }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })));
  const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(16, 2), new THREE.MeshBasicMaterial({ color: 0xfff3d6, fog: false }));
  moon.position.set(-260, 230, -380); scene.add(moon);
}

scene.add(new THREE.HemisphereLight(0x7f95d0, 0x3d3550, 0.62));
// low warm afterglow from the horizon, opposite the moon
const glowLight = new THREE.DirectionalLight(0xffb37a, 0.4); glowLight.position.set(40, 12, 50); scene.add(glowLight);
const moonLight = new THREE.DirectionalLight(0xaebfff, 1.05);
moonLight.position.set(-30, 50, -20);
moonLight.castShadow = true;
moonLight.shadow.mapSize.setScalar(IS_TOUCH ? 1024 : 2048); moonLight.shadow.radius = 3;
Object.assign(moonLight.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 160 });
moonLight.shadow.bias = -0.0006; moonLight.shadow.normalBias = 0.03;
scene.add(moonLight, moonLight.target);

const W = buildWorld(scene);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
// Guard: a stray NaN pixel would otherwise get smeared into a black block by bloom.
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0); gl_FragColor = clamp(c, 0.0, 64.0); }',
}));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.85, 0.55, 0.72);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------- Snow ----------
// Three kinds of flakes, animated on the GPU: fine powder, six-armed crystals that tumble, and a few
// big soft flakes drifting close to the camera.
const SNOW_N = IS_TOUCH ? 2200 : 5000, SNOW_BOX = new THREE.Vector3(90, 40, 90);
const snowGeo = new THREE.BufferGeometry();
{
  const pos = new Float32Array(SNOW_N * 3), size = new Float32Array(SNOW_N), spd = new Float32Array(SNOW_N), ph = new Float32Array(SNOW_N), kind = new Float32Array(SNOW_N);
  for (let i = 0; i < SNOW_N; i++) {
    pos[i * 3] = Math.random() * SNOW_BOX.x; pos[i * 3 + 1] = Math.random() * SNOW_BOX.y; pos[i * 3 + 2] = Math.random() * SNOW_BOX.z;
    const r = Math.random(); ph[i] = Math.random() * 100;
    if (r < 0.66) { kind[i] = 0; size[i] = 0.06 + Math.random() * 0.1; spd[i] = 1.6 + Math.random() * 1.2; }
    else if (r < 0.96) { kind[i] = 1; size[i] = 0.22 + Math.random() * 0.26; spd[i] = 0.9 + Math.random() * 0.7; }
    else { kind[i] = 2; size[i] = 0.5 + Math.random() * 0.6; spd[i] = 0.5 + Math.random() * 0.4; }
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  snowGeo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  snowGeo.setAttribute('aSpeed', new THREE.BufferAttribute(spd, 1));
  snowGeo.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  snowGeo.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
}
const snowMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: SNOW_BOX }, uPR: { value: renderer.getPixelRatio() * innerHeight / 760 } },
  vertexShader: `
    attribute float aSize, aSpeed, aPhase, aKind; uniform float uT, uPR; uniform vec3 uCam, uBox;
    varying float vKind, vRot, vAlpha;
    void main() {
      vec3 p = position;
      p.y -= uT * aSpeed;
      p.x += sin(uT * 0.6 + aPhase) * (0.6 + aKind * 0.5) + uT * 0.35;  // sway + light breeze
      p.z += cos(uT * 0.45 + aPhase * 1.3) * 0.5;
      p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;           // wrap around the camera
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = aSize * uPR * 420.0 / -mv.z;
      gl_Position = projectionMatrix * mv;
      vKind = aKind; vRot = aPhase + uT * (0.4 + fract(aPhase) * 1.2);
      vAlpha = (aKind > 1.5 ? 0.35 : aKind > 0.5 ? 0.95 : 0.8) * smoothstep(0.5, 3.0, -mv.z);
    }`,
  fragmentShader: `
    varying float vKind, vRot, vAlpha;
    void main() {
      vec2 uv = gl_PointCoord - 0.5; float r = length(uv);
      float a;
      if (vKind > 1.5) a = smoothstep(0.5, 0.0, r);                         // soft bokeh flake
      else if (vKind > 0.5) {                                                // six-armed crystal
        float c = cos(vRot), s = sin(vRot); uv = mat2(c, -s, s, c) * uv;
        float ang = atan(uv.y, uv.x);
        float arm = 1.0 - smoothstep(0.025, 0.06, r * abs(sin(3.0 * ang)));
        a = max(arm * (1.0 - smoothstep(0.38, 0.5, r)), smoothstep(0.12, 0.04, r));
      } else a = smoothstep(0.5, 0.15, r);                                  // fine powder
      if (a < 0.02) discard;
      gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), a * vAlpha);
    }`,
});
const snow = new THREE.Points(snowGeo, snowMat);
snow.frustumCulled = false;
scene.add(snow);

// ---------- Toasty ----------
const toasty = createToasty();
setAccessory(toasty, 'hat', 'beanie');
setAccessory(toasty, 'neck', 'scarf');
toasty.root.position.set(0, 0, 18);
scene.add(toasty.root);
const sack = (() => { const g = new THREE.Group(); g.add(at(mesh(new THREE.IcosahedronGeometry(0.42, 1), 0x8c1c2c), 0, 0, 0)); g.add(at(mesh(new THREE.CylinderGeometry(0.1, 0.18, 0.2, 6), P.mustard), 0, 0.4, 0)); g.position.set(0, 0.45, -0.5); g.visible = false; toasty.body.add(g); return g; })();

const player = { heading: Math.PI, vel: new THREE.Vector3(), y: 0, vy: 0, grounded: true, onIce: false, mode: 'walk', anim: 'idle', animT: 0, seat: null, zipU: 0, gifts: 0, photos: 0 };

// ---------- Input ----------
const keys = new Set();
let camYaw = Math.PI, camPitch = 0.32, camDist = 9;
addEventListener('keydown', e => {
  if (e.repeat) { keys.add(e.code); return; }
  keys.add(e.code);
  if (e.code === 'KeyE') interact();
  else if (e.code === 'KeyC' && player.mode === 'walk') openWardrobe();
  else if (e.code === 'KeyG') giveGift();
  else if (e.code === 'Escape') closePanel();
  else if (e.code === 'Space' && player.mode === 'walk' && player.grounded) { player.vy = 6.5; player.grounded = false; e.preventDefault(); }
  else if (player.mode === 'booth' && /^Digit[1-6]$/.test(e.code)) setBoothPose(BOOTH_POSES[+e.code.slice(5) - 1]?.id);
  else if (player.mode === 'booth' && e.code === 'Enter') snapPhoto();
});
addEventListener('keyup', e => keys.delete(e.code));
let dragId = null, lastX = 0, lastY = 0;
renderer.domElement.addEventListener('pointerdown', e => { if (dragId !== null) return; dragId = e.pointerId; lastX = e.clientX; lastY = e.clientY; try { renderer.domElement.setPointerCapture(e.pointerId); } catch {} });
const endDrag = e => { if (e.pointerId === dragId) dragId = null; };
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
addEventListener('pointermove', e => {
  if (e.pointerId !== dragId) return;
  camYaw -= (e.clientX - lastX) * 0.006; camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - lastY) * 0.004, 0.05, 1.2);
  lastX = e.clientX; lastY = e.clientY;
});
// ---------- Touch: joystick + buttons ----------
const joy = { x: 0, y: 0, id: null };
{
  const stick = document.getElementById('stick'), knob = document.getElementById('knob');
  const upd = e => {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R); const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    joy.x = dx / R; joy.y = dy / R; knob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  stick.addEventListener('pointerdown', e => { joy.id = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch {} upd(e); e.preventDefault(); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === joy.id) upd(e); });
  const end = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  document.getElementById('tbtns').addEventListener('pointerdown', e => {
    const k = e.target.closest('button')?.dataset.k; if (!k) return; e.preventDefault();
    if (k === 'act') interact();
    else if (k === 'jump') { if (player.mode === 'walk' && player.grounded) { player.vy = 6.5; player.grounded = false; } else if (player.mode === 'booth') snapPhoto(); }
    else if (k === 'gift') giveGift();
    else if (k === 'closet' && player.mode === 'walk') openWardrobe();
  });
  document.getElementById('prompt').addEventListener('click', () => interact());
  // two-finger pinch zoom on the scene
  const pts = new Map(); let pinch0 = 0, dist0 = 0;
  renderer.domElement.addEventListener('pointerdown', e => { pts.set(e.pointerId, e); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); dist0 = camDist; } });
  renderer.domElement.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e); if (pts.size === 2 && pinch0) { const [a, b] = [...pts.values()]; camDist = THREE.MathUtils.clamp(dist0 * pinch0 / Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)), 4, 30); } });
  const rm = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; };
  renderer.domElement.addEventListener('pointerup', rm); renderer.domElement.addEventListener('pointercancel', rm);
}
addEventListener('wheel', e => { camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.01, 4, 30); }, { passive: true });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); snowMat.uniforms.uPR.value = renderer.getPixelRatio() * innerHeight / 760;
});

// ---------- Background music ----------
// Looping track at public/audio/bgm.mp3. Starts on the first tap/click/key (browsers block autoplay).
// Two players crossfade over the last few seconds so the loop has no gap or hard cut.
let MUSIC_VOL = 0.45; const XFADE = 3;
const tracks = [new Audio('./audio/bgm.mp3'), new Audio('./audio/bgm.mp3')];
tracks.forEach(t => { t.preload = 'auto'; t.volume = 0; });
let cur = 0, musicOn = false, musicMuted = false;
try { musicMuted = localStorage.getItem('toasty-muted') === '1'; } catch {}
const muteBtn = document.getElementById('mute');
const syncMute = () => { muteBtn.textContent = musicMuted ? '🔇' : '🔊'; muteBtn.title = musicMuted ? 'Unmute music' : 'Mute music'; tracks.forEach(t => t.muted = musicMuted); };
syncMute();
tracks[0].addEventListener('error', () => muteBtn.classList.add('hidden')); // no track
const band = createBand();
const startMusic = () => { band.start(); if (musicOn || musicMuted) return; musicOn = true; tracks[cur].currentTime = 0; tracks[cur].play().catch(() => { musicOn = false; }); };
function updateMusic() {
  if (!musicOn) return;
  const a = tracks[cur], b = tracks[1 - cur], d = a.duration;
  if (!d || !isFinite(d)) { a.volume = MUSIC_VOL; return; }
  const left = d - a.currentTime;
  a.volume = MUSIC_VOL * Math.min(1, a.currentTime / 1.5, left / XFADE); // gentle fade in/out
  if (left <= XFADE && b.paused) { b.currentTime = 0; b.volume = 0; b.play().catch(() => {}); }
  if (!b.paused) b.volume = MUSIC_VOL * Math.min(1, b.currentTime / XFADE);
  if (a.ended || left <= 0.05) { a.pause(); cur = 1 - cur; }
}
addEventListener('pointerdown', startMusic); addEventListener('keydown', startMusic);
muteBtn.addEventListener('pointerdown', e => { e.stopPropagation(); musicMuted = !musicMuted; syncMute(); if (!musicMuted) startMusic(); try { localStorage.setItem('toasty-muted', musicMuted ? '1' : '0'); } catch {} });
addEventListener('keydown', e => { if (e.code === 'KeyM') muteBtn.dispatchEvent(new PointerEvent('pointerdown')); });

// film grain texture for the overlay
{ const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), im = g.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) { const v = Math.random() * 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); document.getElementById('grain').style.backgroundImage = `url(${c.toDataURL()})`; }

// ---------- UI helpers ----------
const $ = id => document.getElementById(id);
let toastTimer;
function toast(msg, ms = 3200) { const t = $('toast'); t.innerHTML = msg; t.classList.remove('hidden'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), ms); }
const bubbles = [];
function bubble(obj, text, ms = 2600, yOff = 3) {
  const el = document.createElement('div'); el.className = 'bubble'; el.textContent = text; $('bubbles').appendChild(el);
  bubbles.push({ obj, el, until: performance.now() + ms, yOff });
}
function updateBubbles() {
  const v = new THREE.Vector3(), now = performance.now();
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    if (now > b.until) { b.el.remove(); bubbles.splice(i, 1); continue; }
    b.obj.getWorldPosition(v); v.y += b.yOff; v.project(camera);
    b.el.style.display = v.z > 1 ? 'none' : '';
    b.el.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; b.el.style.top = ((1 - v.y) / 2 * innerHeight) + 'px';
  }
}
function openPanel(html) { const p = $('panel'); p.innerHTML = html; p.classList.remove('hidden'); return p; }
function closePanel() {
  $('panel').classList.add('hidden');
  if (player.mode === 'menu') player.mode = 'walk';
  if (player.mode === 'booth') exitBooth();
}
function updateStats() { $('stats').textContent = `🎁 Gifts given: ${player.gifts}   📸 Selfies: ${player.photos}`; }
updateStats();

// ---------- Tweens ----------
const tweens = [];
function tween(dur, fn, done) { tweens.push({ t: 0, dur, fn, done }); }

// ---------- Interactions ----------
let nearest = null;
function findNearest() {
  const p = toasty.root.position; let best = null, bd = Infinity;
  for (const it of W.interactables) {
    if (!it.label) continue;
    const d = Math.hypot(p.x - it.pos.x, p.z - it.pos.z);
    if (d < it.r && d < bd) { bd = d; best = it; }
  }
  return best;
}
function interact() {
  if (player.mode === 'carousel') return leaveCarousel();
  if (player.mode === 'sit') return standUp();
  if (player.mode === 'dance') { player.mode = 'walk'; return; }
  if (player.mode === 'booth') return exitBooth();
  if (player.mode !== 'walk' || !nearest) return;
  ({ sack: toggleSanta, cafe: openCafe, closet: openWardrobe, booth: enterBooth, carousel: rideCarousel, zip: rideZip, fire: sitByFire, stage: startDance })[nearest.id]?.();
}

// Santa mode
function toggleSanta() {
  const on = toasty.outfit.outfit !== 'santa';
  setAccessory(toasty, 'outfit', on ? 'santa' : 'none');
  setAccessory(toasty, 'hat', on ? 'santa' : 'beanie');
  sack.visible = on;
  toast(on ? '🎅 <b>Santa Toasty</b> is on duty! Walk up to a friend and ' + (IS_TOUCH ? 'tap 🎁' : 'press <b>G</b>') + ' to give a gift.' : 'Santa suit back on the hook.');
  player.anim = 'cheer'; player.animT = 1.2;
}
function giveGift() {
  if (player.mode !== 'walk') return;
  if (toasty.outfit.outfit !== 'santa') return toast('Put on the Santa suit first: grab the gift sack under the big tree (or pick it in the wardrobe).');
  const p = toasty.root.position;
  const npc = W.npcs.slice().sort((a, b) => a.c.root.position.distanceTo(p) - b.c.root.position.distanceTo(p))[0];
  if (!npc || npc.c.root.position.distanceTo(p) > 5) return toast('Get closer to a friend to give a gift 🎁');
  const item = ITEMS[(player.gifts + W.npcs.indexOf(npc) * 3) % ITEMS.length];
  const box = giftBox([P.cranberry, P.emerald, P.mustard][player.gifts % 3], P.snow, 0.45);
  scene.add(box);
  const from = p.clone().setY(1.6);
  npc.busy = true; npc.anim = 'idle';
  player.anim = 'give'; player.animT = 0.8;
  tween(0.7, k => {
    const to = npc.c.root.position.clone().setY(1.2);
    box.position.lerpVectors(from, to, k); box.position.y += Math.sin(k * Math.PI) * 2; box.rotation.y = k * 6;
  }, () => {
    const lid = box.userData.lid;
    tween(0.5, k => { lid.position.y = k * 0.8; lid.rotation.z = k * 1.2; }, () => {
      const prize = item.make(); prize.scale.setScalar(0.7); scene.add(prize);
      const base = npc.c.root.position.clone();
      tween(2.6, k => { prize.position.copy(base).setY(1.4 + Math.min(k * 4, 1) * 1.6); prize.rotation.y = k * 8; }, () => { scene.remove(prize); npc.busy = false; });
      scene.remove(box);
      npc.anim = 'cheer'; npc.animUntil = clock.elapsedTime + 2.4; npc.gifts++;
      bubble(npc.c.root, `Wow, ${item.name}! Thank you, Santa Toasty!`, 2800, 3.4);
      player.gifts++; updateStats();
    });
  });
  // face each other
  npc.c.root.rotation.y = Math.atan2(p.x - npc.c.root.position.x, p.z - npc.c.root.position.z);
  player.heading = Math.atan2(npc.c.root.position.x - p.x, npc.c.root.position.z - p.z);
}

// Wardrobe
const NAMES = {
  hat: { none: 'No hat', santa: 'Santa hat', beanie: 'Cozy beanie', tophat: 'Top hat', antlers: 'Antlers', elf: 'Elf hat' },
  face: { none: 'None', sunglasses: 'Sunglasses', stars: 'Star shades', visor: 'Cyber visor', round: 'Round specs' },
  neck: { none: 'None', scarf: 'Green scarf', bowtie: 'Bow tie', bell: 'Jingle bell' },
  outfit: { none: 'Just Toasty', santa: 'Santa suit', sweater: 'Holiday sweater', tux: 'Tuxedo' },
};
const SLOT_LABEL = { hat: 'Hats', face: 'Eyewear', neck: 'Neck', outfit: 'Outfits' };
function openWardrobe() {
  player.mode = 'menu'; player.vel.set(0, 0, 0);
  const render = () => {
    const p = openPanel(`<h2>👗 Toasty's Closet</h2><p>Mix and match. Drag to spin the camera.</p>` +
      Object.keys(ACCESSORIES).map(slot => `<h3>${SLOT_LABEL[slot]}</h3><div class="row">` +
        ACCESSORIES[slot].map(n => `<button data-slot="${slot}" data-n="${n}" class="${(toasty.outfit[slot] || 'none') === n ? 'on' : ''}">${NAMES[slot][n]}</button>`).join('') + '</div>').join('') +
      `<div class="actions"><button class="primary" data-done>Looking good! ✨</button></div>`);
    p.querySelectorAll('button[data-slot]').forEach(b => b.onclick = () => {
      setAccessory(toasty, b.dataset.slot, b.dataset.n);
      sack.visible = toasty.outfit.outfit === 'santa';
      player.anim = 'cool'; player.animT = 1.0; render();
    });
    p.querySelector('[data-done]').onclick = closePanel;
  };
  render();
}

// Café
const MENU = [
  { name: 'Latent Latte', kind: 'cup', color: 0xf4f1ea },
  { name: 'Cache Cappuccino', kind: 'cup', color: P.cranberry },
  { name: 'Peppermint Prompt Mocha', kind: 'cup', color: P.emerald },
  { name: 'Gradient Croissant', kind: 'croissant' },
  { name: 'Token Tart', kind: 'tart' },
  { name: 'Gingerbread Bot Cookie', kind: 'cookie' },
];
function treat(kind, color) {
  const g = new THREE.Group();
  if (kind === 'cup') {
    g.add(at(mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.3, 10), color), 0, 0.05, 0.08));
    g.add(at(mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.05, 10), P.woodDark), 0, 0.22, 0.08));
    g.add(at(mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.07, 10), 0x8a5a3a), 0, 0.03, 0.08));
  } else if (kind === 'croissant') { const c = mesh(new THREE.TorusGeometry(0.14, 0.07, 6, 10, Math.PI * 1.3), P.mustard); c.position.z = 0.1; g.add(c); }
  else if (kind === 'tart') { g.add(at(mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.08, 10), 0xc98a4a), 0, 0, 0.1)); g.add(at(mesh(new THREE.IcosahedronGeometry(0.06, 0), P.cranberry), 0, 0.07, 0.1)); }
  else { const c = rbox(0.28, 0.32, 0.05, 0x9a5a2a, 0.02); c.position.z = 0.1; g.add(c); }
  return g;
}
function openCafe() {
  player.mode = 'menu'; player.vel.set(0, 0, 0);
  const p = openPanel(`<h2>☕ Byte Café</h2><p>Served fresh by Nova, Pixel and Echo.</p><div class="row">` +
    MENU.map((m, i) => `<button data-i="${i}">${m.name}</button>`).join('') + `</div><div class="actions"><button class="ghost" data-done>Maybe later</button></div>`);
  p.querySelectorAll('button[data-i]').forEach(b => b.onclick = () => {
    const m = MENU[+b.dataset.i]; const bi = Math.floor(Math.random() * 3); const barista = W.baristas[bi];
    barista.userData.waveUntil = clock.elapsedTime + 1.6;
    bubble(barista.userData.head, `${W.baristaNames[bi]}: One ${m.name}, coming right up!`, 2400, 1);
    closePanel();
    setTimeout(() => { holdItem(toasty, treat(m.kind, m.color)); toast(`Toasty got a <b>${m.name}</b>. Yum! ☕`); player.anim = 'cheer'; player.animT = 1; }, 1100);
  });
  p.querySelector('[data-done]').onclick = closePanel;
}

// Bonfire: sit on a log and toast a marshmallow
let heldBeforeSit = null;
function marshmallowStick() {
  const g = new THREE.Group();
  const stick = mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.6, 5), P.wood); stick.rotation.x = Math.PI / 2; stick.position.z = 0.8; g.add(stick);
  const mm = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 10), 0xfff4e0); mm.rotation.x = Math.PI / 2; mm.position.z = 1.55; g.add(mm);
  g.userData.mm = mm; return g;
}
function sitByFire() {
  const p = toasty.root.position;
  const seat = W.fireSeats.slice().sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0];
  player.mode = 'sit'; player.vel.set(0, 0, 0); setSkates(toasty, false);
  toasty.root.position.copy(seat.pos); player.heading = seat.yaw; player.seatAt = clock.elapsedTime;
  heldBeforeSit = toasty.held; holdItem(toasty, marshmallowStick());
  toast(`Cozy! 🔥 Toasting a marshmallow… ${IS_TOUCH ? 'Tap ✋' : 'Press <b>E</b>'} to stand up.`);
}
function standUp() {
  const toasted = clock.elapsedTime - player.seatAt > 6;
  const away = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading)).multiplyScalar(-1.3);
  toasty.root.position.add(away).setY(0); player.mode = 'walk';
  holdItem(toasty, heldBeforeSit);
  if (toasted) toast('Perfectly golden marshmallow. Yum! 🍡');
}
function startDance() { player.mode = 'dance'; player.vel.set(0, 0, 0); setSkates(toasty, false); toast(`Dance party! 🎶 ${IS_TOUCH ? 'Tap ✋' : 'Press <b>E</b>'} to stop.`); }

// Merry-go-round
function rideCarousel() {
  const seats = W.carouselSeats; const p = toasty.root.position; const wp = new THREE.Vector3();
  let best = seats[0], bd = Infinity;
  for (const s of seats) { s.getWorldPosition(wp); const d = wp.distanceTo(p); if (d < bd) { bd = d; best = s; } }
  player.mode = 'carousel'; player.seat = best;
  best.add(toasty.root); toasty.root.position.set(0, 0.05, -0.15); toasty.root.rotation.set(0, 0, 0);
  W.carousel.speed = 0.9;
  setSkates(toasty, false);
  toast(`Wheee! ${IS_TOUCH ? 'Tap ✋' : 'Press <b>E</b>'} to hop off.`);
}
function leaveCarousel() {
  const wp = new THREE.Vector3(); toasty.root.getWorldPosition(wp);
  scene.add(toasty.root);
  const c = LAYOUT.carousel, a = Math.atan2(wp.z - c.z, wp.x - c.x);
  toasty.root.position.set(c.x + Math.cos(a) * 9, 0, c.z + Math.sin(a) * 9);
  player.heading = Math.atan2(Math.cos(a), Math.sin(a)); player.mode = 'walk'; W.carousel.speed = 0.45;
}

// Zip line
function rideZip() {
  player.mode = 'zip'; player.zipU = 0.02; player.zipSpeed = 0.12;
  setSkates(toasty, false);
  toast('Hold on tight! 🎿');
}
function updateZip(dt) {
  const z = W.zip;
  // fast in the middle, brakes on the bumper at the end
  const brake = player.zipU > 0.9 ? 1 - (player.zipU - 0.9) * 7 : 1;
  player.zipSpeed = Math.max(0.08, Math.min(0.6, player.zipSpeed + dt * 0.4) * brake);
  player.zipU = Math.min(0.975, player.zipU + dt * player.zipSpeed);
  const pt = z.curve.getPoint(player.zipU), tan = z.curve.getTangent(player.zipU);
  z.trolley.position.copy(pt);
  toasty.root.position.set(pt.x, pt.y - 0.85 - 2.06, pt.z);
  player.heading = Math.atan2(z.dir.x, z.dir.z); z.trolley.rotation.y = player.heading;
  if (player.zipU >= 0.975) {
    // let go onto the landing mat, then walk down the stairs
    player.mode = 'landing';
    const start = toasty.root.position.clone(), deck = z.endDeck.clone().add(z.stairs.clone().multiplyScalar(0.4));
    const foot = z.endDeck.clone().add(z.stairs.clone().multiplyScalar(1.6 + Math.ceil(z.hB / 0.4) * 0.45 + 0.8)).setY(0);
    player.anim = 'cheer'; player.animT = 0.7;
    tween(0.35, k => toasty.root.position.lerpVectors(start, deck, k), () => {
      tween(0.4, () => {}, () => {
        player.anim = 'walk'; player.animT = 1.5;
        tween(1.4, k => { toasty.root.position.lerpVectors(deck, foot, k); }, () => {
          player.mode = 'walk'; player.y = 0; player.grounded = true; player.vel.set(0, 0, 0);
        });
      });
    });
    tween(1.4, k => z.trolley.position.copy(z.curve.getPoint(0.975 - k * 0.955)));
  }
}

// ---------- Selfie booth ----------
const BOOTH_POSES = [
  { id: 'wave', label: 'Wave' }, { id: 'peace', label: 'Peace' }, { id: 'cheer', label: 'Jump' },
  { id: 'heart', label: 'Heart' }, { id: 'cool', label: 'Cool' }, { id: 'idle', label: 'Smile' },
];
const booth = { pose: 'wave', group: false };
function enterBooth() {
  player.mode = 'booth'; player.vel.set(0, 0, 0); setSkates(toasty, false);
  const B = W.booth; toasty.root.position.copy(B.spot); player.heading = B.yaw; W.boothTripod.visible = false;
  renderBoothPanel();
}
function renderBoothPanel(photo) {
  const p = openPanel(`<h2>📸 Selfie Booth</h2><p>Pick a pose, invite friends, then snap!</p>
    <h3>Pose (keys 1-6)</h3><div class="row">${BOOTH_POSES.map(b => `<button data-pose="${b.id}" class="${booth.pose === b.id ? 'on' : ''}">${b.label}</button>`).join('')}</div>
    <h3>Who's in it</h3><div class="row"><button data-g="0" class="${!booth.group ? 'on' : ''}">Just Toasty</button><button data-g="1" class="${booth.group ? 'on' : ''}">Group with friends</button></div>
    <div class="actions"><button class="primary" data-snap>📸 Snap (Enter)</button><button class="ghost" data-exit>Leave booth</button></div>
    ${photo ? `<img class="photo" src="${photo}" alt="Selfie"/><a class="save" href="${photo}" download="toasty-selfie-${Date.now()}.png">⬇ Save photo</a>` : ''}`);
  p.querySelectorAll('[data-pose]').forEach(b => b.onclick = () => setBoothPose(b.dataset.pose));
  p.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { booth.group = b.dataset.g === '1'; arrangeGroup(); renderBoothPanel(booth.lastPhoto); });
  p.querySelector('[data-snap]').onclick = snapPhoto;
  p.querySelector('[data-exit]').onclick = exitBooth;
}
function setBoothPose(id) { if (!id) return; booth.pose = id; renderBoothPanel(booth.lastPhoto); }
const GROUP_SPOTS = [[-1.5, -0.4], [1.5, -0.4], [-2.8, -0.9], [2.8, -0.9]];
const GROUP_POSES = ['peace', 'wave', 'cheer', 'heart'];
function arrangeGroup() {
  const B = W.booth;
  W.npcs.forEach((n, i) => {
    if (booth.group) {
      const s = new THREE.Vector3(GROUP_SPOTS[i][0], 0, GROUP_SPOTS[i][1]).applyAxisAngle(new THREE.Vector3(0, 1, 0), B.yaw).add(B.spot);
      n.c.root.position.copy(s); n.c.root.rotation.y = B.yaw; n.posing = GROUP_POSES[i];
    } else if (n.posing) { n.posing = null; n.target.copy(n.c.root.position).add(new THREE.Vector3(0, 0, 6)); }
  });
}
function exitBooth() {
  booth.group = false; arrangeGroup(); W.boothTripod.visible = true;
  $('panel').classList.add('hidden');
  player.mode = 'walk';
  toasty.root.position.add(new THREE.Vector3(0, 0, 4.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), W.booth.yaw));
}
let snapping = false;
function snapPhoto() {
  if (snapping || player.mode !== 'booth') return; snapping = true;
  const cd = $('countdown'); cd.classList.remove('hidden'); $('panel').classList.add('hidden');
  let n = 3; cd.textContent = n;
  const iv = setInterval(() => {
    n--;
    if (n > 0) { cd.textContent = n; return; }
    clearInterval(iv); cd.classList.add('hidden');
    W.boothFlash.intensity = 6;
    renderFrame();
    const shot = composePolaroid(renderer.domElement);
    $('flash').style.transition = 'none'; $('flash').style.opacity = 1;
    requestAnimationFrame(() => { $('flash').style.transition = 'opacity .6s'; $('flash').style.opacity = 0; });
    setTimeout(() => { W.boothFlash.intensity = 0; }, 150);
    booth.lastPhoto = shot; player.photos++; updateStats(); snapping = false;
    renderBoothPanel(shot);
    // auto-save
    const a = document.createElement('a'); a.href = shot; a.download = `toasty-selfie-${player.photos}.png`; a.click();
  }, 700);
}
function composePolaroid(src) {
  // centre crop at 4:3, framed like an instant photo
  const w = src.width, h = src.height, sw = Math.min(w, h * 4 / 3), sh = sw * 3 / 4;
  const cw = 1000, pw = cw - 80, ph = pw * 3 / 4, ch = 40 + ph + 150;
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const g = c.getContext('2d'); g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, cw, ch);
  g.drawImage(src, (w - sw) / 2, (h - sh) / 2, sw, sh, 40, 40, pw, ph);
  g.fillStyle = '#9b1b30'; g.font = 'bold 44px "Trebuchet MS", sans-serif'; g.textAlign = 'center';
  g.fillText(booth.group ? 'Toasty & friends · Merry Toastymas!' : 'Toasty · Merry Toastymas!', cw / 2, ch - 70);
  g.fillStyle = '#1f7a55'; g.font = '26px "Trebuchet MS", sans-serif';
  g.fillText(new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }), cw / 2, ch - 30);
  return c.toDataURL('image/png');
}

// ---------- Update loop ----------
const clock = new THREE.Clock();
const tmp = new THREE.Vector3();
function movePlayer(dt) {
  const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const dir = new THREE.Vector3();
  if (keys.has('KeyW') || keys.has('ArrowUp')) dir.add(fwd);
  if (keys.has('KeyS') || keys.has('ArrowDown')) dir.sub(fwd);
  if (keys.has('KeyD') || keys.has('ArrowRight')) dir.add(right);
  if (keys.has('KeyA') || keys.has('ArrowLeft')) dir.sub(right);
  const jm = Math.hypot(joy.x, joy.y);
  if (dir.lengthSq()) dir.normalize();
  else if (jm > 0.15) dir.addScaledVector(fwd, -joy.y).addScaledVector(right, joy.x).divideScalar(Math.max(1, jm)).multiplyScalar(Math.min(1, jm * 1.2));
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || jm > 0.92;
  const p = toasty.root.position;
  const L = LAYOUT.lake; player.onIce = Math.hypot(p.x - L.x, p.z - L.z) < LAYOUT.lakeR - 0.3 && player.grounded;
  setSkates(toasty, Math.hypot(p.x - L.x, p.z - L.z) < LAYOUT.lakeR - 0.3);
  if (player.onIce) {
    player.vel.addScaledVector(dir, dt * (run ? 16 : 11));
    player.vel.multiplyScalar(Math.pow(0.55, dt));
    if (player.vel.length() > 12) player.vel.setLength(12);
  } else {
    const target = dir.clone().multiplyScalar(run ? 10 : 5.5);
    player.vel.lerp(target, 1 - Math.pow(0.0005, dt));
  }
  p.addScaledVector(player.vel, dt);
  // collisions
  for (const c of W.colliders) {
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), r = c.r + 0.45;
    if (d < r && d > 1e-4) { p.x = c.x + dx / d * r; p.z = c.z + dz / d * r; const n = tmp.set(dx / d, 0, dz / d); const vn = player.vel.dot(n); if (vn < 0) player.vel.addScaledVector(n, -vn * (player.onIce ? 1.6 : 1)); }
  }
  const dc = Math.hypot(p.x, p.z); if (dc > 82) { p.x *= 82 / dc; p.z *= 82 / dc; }
  // gravity / jump
  if (!player.grounded) { player.vy -= 18 * dt; player.y += player.vy * dt; if (player.y <= 0) { player.y = 0; player.vy = 0; player.grounded = true; } }
  p.y = player.y;
  const sp = Math.hypot(player.vel.x, player.vel.z);
  if (player.onIce ? dir.lengthSq() > 0 || sp > 0.5 : sp > 0.3) {
    const want = Math.atan2(player.onIce ? player.vel.x : dir.x || player.vel.x, player.onIce ? player.vel.z : dir.z || player.vel.z);
    let d = want - player.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
    player.heading += d * Math.min(1, dt * 10);
  }
  return sp;
}

function updateNPCs(t, dt) {
  for (const n of W.npcs) {
    const r = n.c.root;
    if (n.posing) { n.c.pose(n.posing, t + W.npcs.indexOf(n)); continue; }
    if (n.busy || t < n.animUntil) { n.c.pose(n.anim, t); continue; }
    const d = tmp.subVectors(n.target, r.position); d.y = 0;
    if (d.length() < 0.5) {
      n.wait -= dt; n.c.pose('idle', t + r.id);
      if (n.wait <= 0) {
        // stroll somewhere in the plaza or around the lake
        const a = Math.random() * Math.PI * 2, rr = 9 + Math.random() * 6;
        n.target.set(Math.cos(a) * rr, 0, Math.sin(a) * rr); n.wait = 2 + Math.random() * 4;
      }
      // wave at Toasty when close
      if (r.position.distanceTo(toasty.root.position) < 4) { r.rotation.y = Math.atan2(toasty.root.position.x - r.position.x, toasty.root.position.z - r.position.z); n.c.pose('wave', t); }
    } else {
      d.normalize(); r.position.addScaledVector(d, dt * 2.5);
      for (const c of W.colliders) { const dx = r.position.x - c.x, dz = r.position.z - c.z, dd = Math.hypot(dx, dz), rad = c.r + 0.4; if (dd < rad && dd > 1e-4) { r.position.x = c.x + dx / dd * rad; r.position.z = c.z + dz / dd * rad; } }
      r.rotation.y = Math.atan2(d.x, d.z); n.c.pose('walk', t, 0.8);
    }
  }
}

let twinkleT = 0;
function updateTwinkles(dt) {
  twinkleT += dt; if (twinkleT < 0.12) return; twinkleT = 0;
  const c = new THREE.Color();
  for (const tw of W.twinkles) {
    for (let k = 0; k < Math.max(3, tw.count / 10); k++) {
      const i = Math.floor(Math.random() * tw.count);
      tw.mesh.setColorAt(i, c.set(tw.pal[Math.floor(Math.random() * tw.pal.length)]).multiplyScalar(0.6 + Math.random() * 2.4));
    }
    tw.mesh.instanceColor.needsUpdate = true;
  }
}

const camTarget = new THREE.Vector3(), camPos = new THREE.Vector3();
function updateCamera(dt) {
  if (player.mode === 'booth') {
    camera.position.lerp(W.booth.camPos, 1 - Math.pow(0.002, dt));
    camera.lookAt(W.booth.look); return;
  }
  const wp = new THREE.Vector3(); toasty.root.getWorldPosition(wp);
  if (player.mode === 'menu') { let d = (player.heading + 0.35) - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d * Math.min(1, dt * 3); }
  const dist = player.mode === 'menu' ? 6 : player.mode === 'zip' ? 12 : player.mode === 'carousel' ? 14 : camDist;
  camTarget.lerp(wp.clone().add(new THREE.Vector3(player.mode === 'menu' ? 0 : 0, 1.6, 0)), 1 - Math.pow(0.0001, dt));
  camPos.set(camTarget.x + Math.sin(camYaw) * Math.cos(camPitch) * dist, camTarget.y + Math.sin(camPitch) * dist, camTarget.z + Math.cos(camYaw) * Math.cos(camPitch) * dist);
  camPos.y = Math.max(camPos.y, 0.8);
  camera.position.lerp(camPos, 1 - Math.pow(0.0005, dt));
  camera.lookAt(camTarget);
}

function renderFrame() { composer.render(); }

function loop() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  for (const f of W.animated) f(t, dt);
  for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.fn(k); if (k >= 1) { tweens.splice(i, 1); tw.done?.(); } }
  updateTwinkles(dt);
  { // live band: louder as Toasty gets closer, panned by where the stage is on screen
    const sp = LAYOUT.stage, d = Math.hypot(toasty.root.position.x - sp.x, toasty.root.position.z - sp.z);
    const level = Math.pow(THREE.MathUtils.clamp(1 - (d - 6) / 55, 0, 1), 1.7);
    const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw)), to = new THREE.Vector3(sp.x - camera.position.x, 0, sp.z - camera.position.z).normalize();
    if (band.playing) band.update(level, right.dot(to), musicMuted);
    W.band.beat = band.beat();
    MUSIC_VOL = 0.45 * (1 - 0.92 * level); // the background track steps aside near the stage
  }
  updateMusic();

  let speed = 0;
  if (player.mode === 'dance' && (['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].some(k => keys.has(k)) || Math.hypot(joy.x, joy.y) > 0.3)) player.mode = 'walk';
  if (player.mode === 'walk') speed = movePlayer(dt);
  else if (player.mode === 'zip') updateZip(dt);
  if (player.mode !== 'carousel') toasty.root.rotation.y = player.heading;

  // animation choice
  player.animT -= dt;
  let anim = 'idle', amt = 1;
  if (player.mode === 'carousel' || player.mode === 'sit') anim = 'sit';
  else if (player.mode === 'dance') anim = 'dance';
  else if (player.mode === 'zip') anim = 'zip';
  else if (player.mode === 'booth') anim = booth.pose;
  else if (player.animT > 0) anim = player.anim;
  else if (player.mode === 'menu') anim = 'idle';
  else if (player.onIce && (speed > 0.6)) anim = 'skate';
  else if (speed > 0.3) { anim = speed > 7 ? 'run' : 'walk'; amt = Math.min(1, speed / 5); }
  toasty.pose(anim, anim === 'dance' ? (W.band.beat ?? t * 2) : t, amt);
  if (player.mode === 'sit' && toasty.held) { // hold the marshmallow out over the fire; it browns over time
    toasty.arms[1].shoulder.rotation.set(-1.15, 0, 0.05); toasty.arms[1].elbow.rotation.x = -0.15;
    const k = Math.min(1, (t - player.seatAt) / 6), mm = toasty.held.userData.mm;
    if (mm) mm.material = mat(new THREE.Color(0xfff4e0).lerp(new THREE.Color(0xc98a3a), k).getHex());
  }
  if (toasty.held && (anim === 'idle' || anim === 'walk' || anim === 'run')) { toasty.arms[1].shoulder.rotation.set(-0.7, 0, 0.1); toasty.arms[1].elbow.rotation.x = -1.1; }
  const scarf = toasty.slots.neck.children[0]?.userData.tail; if (scarf) scarf.rotation.x = Math.min(1.3, speed * 0.12 + (player.mode === 'zip' ? 1.2 : 0)) + Math.sin(t * 8) * 0.05 * (speed > 1 ? 1 : 0);

  updateNPCs(t, dt);

  // prompt
  nearest = player.mode === 'walk' ? findNearest() : null;
  const pr = $('prompt');
  const promptText = player.mode === 'carousel' ? (IS_TOUCH ? '✋ Tap to hop off' : '<kbd>E</kbd>Hop off the merry-go-round')
    : player.mode === 'sit' ? (IS_TOUCH ? '✋ Tap to stand up' : '<kbd>E</kbd>Stand up')
    : player.mode === 'dance' ? (IS_TOUCH ? '✋ Tap to stop dancing' : '<kbd>E</kbd>Stop dancing')
    : nearest ? `${IS_TOUCH ? '✋ Tap: ' : '<kbd>E</kbd>'}${nearest.id === 'sack' && toasty.outfit.outfit === 'santa' ? 'Take off the Santa suit' : nearest.label}`
    : player.onIce ? '⛸ Skating! Glide with WASD' : '';
  pr.innerHTML = promptText; pr.classList.toggle('hidden', !promptText);

  snowMat.uniforms.uT.value = t; snowMat.uniforms.uCam.value.set(camera.position.x, 20, camera.position.z);

  updateCamera(dt);
  // shadow camera follows the player
  const wp = new THREE.Vector3(); toasty.root.getWorldPosition(wp);
  moonLight.target.position.set(wp.x, 0, wp.z); moonLight.position.set(wp.x - 30, 50, wp.z - 20);
  renderFrame();
  updateBubbles();
  requestAnimationFrame(loop);
}

camYaw = Math.PI * 0.0; // look toward the tree from the start
camera.position.set(0, 6, 30);
camTarget.set(0, 1.6, 18);
$('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 700);
toast(IS_TOUCH ? 'Welcome, Toasty! 🎄 Move with the stick, drag to look, pinch to zoom. Tap ✋ to do things.' : 'Welcome to the village, Toasty! 🎄 Explore with <b>WASD</b>. Glowing signs mean things to do.', 5000);
window.__game = { toasty, player, W, setAccessory, scene, camera, renderer, interact, toggleSanta, giveGift, enterBooth, snapPhoto, rideCarousel, rideZip, openWardrobe, setCam: (y, p, d) => { camYaw = y; camPitch = p; camDist = d; } };
loop();

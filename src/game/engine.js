import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GammaCorrectionShader } from 'three/examples/jsm/shaders/GammaCorrectionShader.js';
// ====================== SCHOOL ROYALE – ENGINE ======================

// ---------- UI store (React subscribes to this) ----------
export const settings = { sens: 1, fov: 75, bloom: true, shadows: true, volume: 1, quality: 'high' };
try { Object.assign(settings, JSON.parse(localStorage.getItem('sr-settings') || '{}')); } catch (e) { }
const ui = {
  s: {
    screen: 'loading', result: null, hp: 100, kills: 0, alive: 20, phase: 'plane', alt: 0, zoneText: '', outside: false,
    weapon: null, slots: [null, null, null], cur: 0, prompt: null, msg: null, banner: null, feed: [], flash: null, hit: null,
    scoped: false, spread: 6, hasWeapon: false, nums: [], settings: { ...settings }, yaw: 0, ads: false
  }, subs: new Set(), dirty: false
};
let uid = 0, uiAcc = 0;
function setUI(p) { Object.assign(ui.s, p); ui.dirty = true; }
function flushUI(force) { if (ui.dirty || force) { ui.dirty = false; ui.s = { ...ui.s }; ui.subs.forEach(f => f()); } }
export const getUI = () => ui.s;
export const subscribeUI = f => { ui.subs.add(f); return () => ui.subs.delete(f); };
let windCv = null;
export function attachHud(mini, wind) {
  mctx = mini ? mini.getContext('2d') : null; windCv = wind; wctx = wind ? wind.getContext('2d') : null;
  if (wind) { wind.width = innerWidth; wind.height = innerHeight; }
}
const hexs = c => '#' + c.toString(16).padStart(6, '0');

const R = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const BOTS = 19, RAD = 0.4, G = 22, HALF = 100;
const AUTO = typeof location !== 'undefined' && /[?&]auto/.test(location.search);

// ---------- renderer / scene ----------
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcde3f5, 90, 340);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 700);
camera.rotation.order = 'YXZ';
scene.add(camera);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;


const hemi = new THREE.HemisphereLight(0xbfdcff, 0x7a8a5a, 0.6);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d0, 1.0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 320 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const SUN_OFF = new THREE.Vector3(70, 110, 45);
const muzzleLight = new THREE.PointLight(0xffaa44, 0, 14, 2);
scene.add(muzzleLight);

// ---------- post-processing (bloom) ----------
let composer = null, bloom = null;
function setupPost() {
  try {
    let rt;
    if (renderer.capabilities.isWebGL2) rt = new THREE.WebGLMultisampleRenderTarget(innerWidth, innerHeight, { format: THREE.RGBAFormat });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.3, 0.5, 0.96);
    bloom.enabled = settings.bloom;
    composer.addPass(bloom);
    composer.addPass(new ShaderPass(GammaCorrectionShader));
  } catch (e) { console.warn('post-fx off', e); composer = null; }
}
export function applySettings(p) {
  Object.assign(settings, p);
  if (bloom) bloom.enabled = settings.bloom;
  sun.castShadow = settings.shadows;
  const pr = settings.quality === 'low' ? 1 : settings.quality === 'med' ? 1.25 : Math.min(devicePixelRatio, 1.75);
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
  if (composer) { composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); }
  try { localStorage.setItem('sr-settings', JSON.stringify(settings)); } catch (e) { }
  setUI({ settings: { ...settings } }); flushUI(true);
}
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (composer) composer.setSize(innerWidth, innerHeight);
  if (windCv) { windCv.width = innerWidth; windCv.height = innerHeight; }
});

// ---------- procedural textures ----------
function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  return t;
}
function speckle(g, s, n, rgb, a, sz = 2) {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rgb},${Math.random() * a})`; g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * sz, 1 + Math.random() * sz); }
}
const TEX = {
  grass: canvasTex(256, (g, s) => {
    g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '90,90,90'},${Math.random() * .18})`; g.beginPath(); g.arc(Math.random() * s, Math.random() * s, 6 + Math.random() * 22, 0, 7); g.fill(); }
    for (let i = 0; i < 2500; i++) { g.strokeStyle = `rgba(${Math.random() < .5 ? '70,70,70' : '255,255,255'},${Math.random() * .35})`; const x = Math.random() * s, y = Math.random() * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + R(-2, 2), y - R(2, 6)); g.stroke(); }
  }),
  wall: canvasTex(256, (g, s) => {
    g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, s, s); speckle(g, s, 3500, '0,0,0', .08); speckle(g, s, 800, '255,255,255', .5);
    g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 0, s, 3); g.fillRect(0, s / 2, s, 2);
  }),
  brick: canvasTex(256, (g, s) => {
    g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, s, s);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) {
      const x = c * 64 + (r % 2 ? 32 : 0), y = r * 32; g.fillStyle = `rgba(0,0,0,${R(0, .12)})`; g.fillRect(x + 2, y + 2, 60, 28);
    }
    g.strokeStyle = 'rgba(80,80,80,.55)'; g.lineWidth = 3;
    for (let r = 0; r <= 8; r++) { g.beginPath(); g.moveTo(0, r * 32); g.lineTo(s, r * 32); g.stroke(); }
    for (let r = 0; r < 8; r++) for (let c = 0; c < 5; c++) { const x = c * 64 + (r % 2 ? 32 : 0); g.beginPath(); g.moveTo(x, r * 32); g.lineTo(x, r * 32 + 32); g.stroke(); }
    speckle(g, s, 1500, '0,0,0', .12);
  }),
  tile: canvasTex(256, (g, s) => {
    g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, s, s); speckle(g, s, 2500, '0,0,0', .07);
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 3; g.strokeRect(0, 0, s, s); g.strokeRect(0, 0, s / 2, s / 2); g.strokeRect(s / 2, s / 2, s / 2, s / 2);
  }),
  floor: canvasTex(128, (g, s) => {
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2); speckle(g, s, 500, '0,0,0', .1);
  }),
  roof: canvasTex(128, (g, s) => {
    g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(0,0,0,${i % 2 ? .1 : .02})`; g.fillRect(0, i * 16, s, 16); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, i * 16, s, 2); }
    speckle(g, s, 800, '0,0,0', .12);
  }),
  asphalt: canvasTex(256, (g, s) => { g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, s, s); speckle(g, s, 9000, '0,0,0', .3); speckle(g, s, 3000, '255,255,255', .25); }),
  wood: canvasTex(128, (g, s) => {
    g.fillStyle = '#e0e0e0'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(0,0,0,${R(.05, .22)})`; g.lineWidth = R(1, 2.5); const x = Math.random() * s; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + R(-6, 6), s); g.stroke(); }
  }),
  metal: canvasTex(128, (g, s) => {
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.2)' : 'rgba(255,255,255,.35)'; g.fillRect(i * 8, 0, 4, s); }
    speckle(g, s, 500, '0,0,0', .2);
  })
};
const TILE = { grass: 7, wall: 3, brick: 2.5, tile: 3, floor: 2.5, roof: 2, asphalt: 6, wood: 1.5, metal: 2.2 };
const SOFT = (() => {
  const mk = (stops) => canvasTex(64, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
  const t = { puff: mk([[0, 'rgba(255,255,255,1)'], [.4, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,0)']]),
    flash: mk([[0, 'rgba(255,255,230,1)'], [.25, 'rgba(255,200,90,.9)'], [.6, 'rgba(255,120,30,.35)'], [1, 'rgba(255,80,0,0)']]),
    hole: mk([[0, 'rgba(0,0,0,.9)'], [.5, 'rgba(0,0,0,.6)'], [1, 'rgba(0,0,0,0)']]) };
  Object.values(t).forEach(x => { x.wrapS = x.wrapT = THREE.ClampToEdgeWrapping; });
  return t;
})();

const matCache = {};
function mat(col, tex = null) {
  const k = col + '|' + tex;
  if (matCache[k]) return matCache[k];
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).convertSRGBToLinear(), map: tex ? TEX[tex] : null, roughness: tex === 'metal' ? 0.45 : 0.88, metalness: tex === 'metal' ? 0.5 : 0.02 });
  return matCache[k] = m;
}

// ---------- sky ----------
const sunDir = SUN_OFF.clone().normalize();
const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sunDir: { value: sunDir } },
  vertexShader: 'varying vec3 vP; void main(){vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 vP; uniform vec3 sunDir; void main(){
    vec3 d=normalize(vP); float h=clamp(d.y,0.,1.);
    vec3 hor=vec3(.82,.91,.98), top=vec3(.16,.42,.86);
    vec3 c=mix(hor,top,pow(h,.5));
    float s=max(dot(d,sunDir),0.);
    c+=vec3(1.,.85,.6)*pow(s,48.)*.3; c+=vec3(1.,.95,.8)*pow(s,2500.)*6.;
    if(d.y<0.) c=hor*.92;
    c=pow(c,vec3(2.2));
    gl_FragColor=vec4(c,1.); gl_FragColor=linearToOutputTexel(gl_FragColor);}`
}));
sky.renderOrder = -10; scene.add(sky);
const clouds = [];
{
  const ct = canvasTex(128, (g, s) => {
    for (let i = 0; i < 26; i++) { const x = s * (.2 + Math.random() * .6), y = s * (.35 + Math.random() * .3), r = s * R(.12, .26); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); }
  });
  ct.wrapS = ct.wrapT = THREE.ClampToEdgeWrapping;
  for (let i = 0; i < 46; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, color: 0xe8eef5, transparent: true, opacity: R(.55, .9), depthWrite: false }));
    const sz = R(70, 150); sp.scale.set(sz, sz * .45, 1);
    sp.position.set(R(-300, 300), R(70, 230), R(-300, 300)); scene.add(sp); clouds.push(sp);
  }
}

// ---------- world building (batched boxes) ----------
const boxes = [], buildingRects = [], batches = {};
function addBox(x0, z0, x1, z1, y0, y1, col, solid = true, tex = null) {
  const w = x1 - x0, d = z1 - z0, h = y1 - y0;
  if (w <= 0 || d <= 0 || h <= 0) return;
  const g = new THREE.BoxGeometry(w, h, d);
  if (tex) {
    const uv = g.attributes.uv, tile = TILE[tex] || 2, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
  }
  g.translate(x0 + w / 2, y0 + h / 2, z0 + d / 2);
  const k = col + '|' + tex;
  (batches[k] || (batches[k] = { col, tex, geos: [] })).geos.push(g);
  if (solid) boxes.push({ x0, x1, y0, y1, z0, z1 });
}
function flushBatches() {
  for (const k in batches) {
    const b = batches[k]; let vc = 0, ic = 0;
    for (const g of b.geos) { vc += g.attributes.position.count; ic += g.index.count; }
    const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2), idx = new Uint32Array(ic);
    let vo = 0, io = 0;
    for (const g of b.geos) {
      pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3); uv.set(g.attributes.uv.array, vo * 2);
      for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.array[i] + vo;
      vo += g.attributes.position.count; io += g.index.count; g.dispose();
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); mg.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(mg, mat(b.col, b.tex)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  }
}
function addPlane(x0, z0, x1, z1, col, y = 0.02, tex = null) {
  const w = x1 - x0, d = z1 - z0, g = new THREE.PlaneGeometry(w, d);
  if (tex) { const uv = g.attributes.uv, t = TILE[tex] || 2; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / t, uv.getY(i) * d / t); }
  const m = new THREE.Mesh(g, mat(col, tex)); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m);
}
const T = 0.4;
function wall(horiz, f, a, b, h, ops = [], col = 0xe8dcc0, tex = 'wall') {
  const seg = (p, q, ya, yb) => {
    if (q <= p || yb <= ya) return;
    if (horiz) addBox(p, f - T / 2, q, f + T / 2, ya, yb, col, true, tex);
    else addBox(f - T / 2, p, f + T / 2, q, ya, yb, col, true, tex);
  };
  let cur = a;
  for (const o of [...ops].sort((x, y) => x.c - y.c)) {
    const s = o.c - o.w / 2, e = o.c + o.w / 2;
    seg(cur, s, 0, h); seg(s, e, 0, o.lo); seg(s, e, o.hi, h);
    if (o.lo > 0) { // window frame
      const fc = 0xf8f8f8;
      if (horiz) { addBox(s, f - T / 2 - .05, e, f + T / 2 + .05, o.lo - .08, o.lo + .04, fc, false); addBox(s, f - T / 2 - .05, e, f + T / 2 + .05, o.hi - .04, o.hi + .08, fc, false); }
      else { addBox(f - T / 2 - .05, s, f + T / 2 + .05, e, o.lo - .08, o.lo + .04, fc, false); addBox(f - T / 2 - .05, s, f + T / 2 + .05, e, o.hi - .04, o.hi + .08, fc, false); }
    }
    cur = e;
  }
  seg(cur, b, 0, h);
}
const door = c => ({ c, w: 3, lo: 0, hi: 2.8 });
const win = (c, w = 2.5) => ({ c, w, lo: 1, hi: 2.4 });
function building(x0, z0, x1, z1, h, o, wallCol, roofCol, tex = 'wall') {
  wall(true, z0, x0 - T / 2, x1 + T / 2, h, o.n || [], wallCol, tex);
  wall(true, z1, x0 - T / 2, x1 + T / 2, h, o.s || [], wallCol, tex);
  wall(false, x0, z0, z1, h, o.w || [], wallCol, tex);
  wall(false, x1, z0, z1, h, o.e || [], wallCol, tex);
  addBox(x0 - T / 2, z0 - T / 2, x1 + T / 2, z1 + T / 2, h, h + 0.3, roofCol, true, 'roof');
  addBox(x0 - T / 2 - .1, z0 - T / 2 - .1, x1 + T / 2 + .1, z0 - T / 2, h + .3, h + .7, roofCol, false); // parapet
  addBox(x0 - T / 2 - .1, z1 + T / 2, x1 + T / 2 + .1, z1 + T / 2 + .1, h + .3, h + .7, roofCol, false);
  addPlane(x0, z0, x1, z1, 0xffffff, 0.04, 'floor');
  buildingRects.push([x0 - 3, z0 - 3, x1 + 3, z1 + 3]);
}
function stairs(xw, z0, z1, top, dir, col = 0xbdbdbd) {
  const n = Math.ceil(top / 0.5);
  for (let i = n; i >= 1; i--) { const xa = xw + dir * (n - i), xb = xa + dir; addBox(Math.min(xa, xb), z0, Math.max(xa, xb), z1, 0, top * i / n, col, true, 'tile'); }
}
const desk = (x, z) => { addBox(x - .6, z - .3, x + .6, z + .3, .7, .75, 0xb07a44, true, 'wood'); addBox(x - .55, z - .25, x - .5, z - .2, 0, .7, 0x555555, false); addBox(x + .5, z - .25, x + .55, z - .2, 0, .7, 0x555555, false); addBox(x - .2, z + .35, x + .2, z + .75, .4, .45, 0x3a6ea5, false); };

function buildWorld() {
  addPlane(-500, -500, 500, 500, 0x6aa84f, 0, 'grass');
  addPlane(-60, -16, 60, 20, 0xcfcac0, 0.02, 'tile');
  addPlane(-30, 20, 30, 56, 0xb5b0a5, 0.02, 'tile');
  addPlane(-15, 24, 15, 52, 0x2f6fae, 0.04, 'asphalt');
  addPlane(-15, 37.9, 15, 38.1, 0xffffff, 0.05);
  addPlane(-15, 23.9, 15, 24.1, 0xffffff, 0.05); addPlane(-15, 51.9, 15, 52.1, 0xffffff, 0.05);
  addPlane(-100, 70, 100, 82, 0x55555a, 0.02, 'asphalt');
  for (let x = -96; x < 96; x += 8) addPlane(x, 75.85, x + 4, 76.15, 0xe8d24a, 0.05);
  addPlane(42, -42, 92, -12, 0x66666a, 0.02, 'asphalt');
  for (let x = 45; x <= 90; x += 7) { addPlane(x - .1, -41, x + .1, -31, 0xffffff, 0.05); addPlane(x - .1, -23, x + .1, -13, 0xffffff, 0.05); }
  addPlane(-3, -16, 3, -34, 0xcfcac0, 0.03, 'tile');  // path to main door
  addPlane(-3, 20, 3, 70, 0xcfcac0, 0.03, 'tile');

  // Building A
  const AH = 3.7;
  building(-40, -34, 40, -16, AH, { n: [win(-30), win(-10), win(10), win(30)], s: [door(-25), door(0), door(25), win(-12.5), win(12.5), win(-35), win(35)], w: [door(-20)], e: [door(-20)] }, 0xf0e2bf, 0xb04a3a, 'wall');
  wall(true, -24, -40, 40, AH, [door(-30), door(-10), door(10), door(30)], 0xf5ecd6);
  for (const x of [-20, 0, 20]) wall(false, x, -34, -24, AH, [], 0xf5ecd6);
  for (const c of [-30, -10, 10, 30]) {
    addBox(c - 4, -33.7, c + 4, -33.5, 1.0, 2.3, 0x1f4f35, false);
    addBox(c - 4.15, -33.72, c + 4.15, -33.5, .9, 1.0, 0x8a6a3a, false);
    addBox(c - 1.2, -32.4, c + 1.2, -31.6, 0, 0.8, 0x7a4a2a, true, 'wood');
    for (const z of [-30, -28, -26]) for (const dx of [-7.5, -4.5, 4.5, 7.5]) desk(c + dx, z);
  }
  for (const [a, b] of [[-27, -13], [-7, 7], [13, 27]]) addBox(a, -23.8, b, -23.3, 0, 2, 0x3a6ea5, true, 'metal');
  stairs(40.4, -33, -30, AH + 0.3, 1);
  for (const x of [-30, 5, 25]) addBox(x, -30, x + 2.2, -28, AH + .7, AH + 1.9, 0xbdbdbd, true, 'metal'); // AC units

  // Gym
  building(52, 10, 86, 42, 7, { s: [door(69), win(58, 3), win(80, 3)], n: [door(69), win(58, 3), win(80, 3)], w: [door(26)], e: [door(26)] }, 0xc9d3e6, 0x55657a, 'brick');
  for (let i = 0; i < 4; i++) addBox(54, 12 + i * 1.4, 57 + i * .0, 30, 0, .5 + i * .5, 0x8a7355, true, 'wood');
  addBox(66, 24, 72, 28, 0, 1.4, 0xd9a441, true, 'wood'); addBox(78, 14, 82, 18, 0, 2.4, 0x7a5a3a, true, 'wood'); addBox(60, 34, 63, 37, 0, 1.2, 0xd9a441, true, 'wood');
  addPlane(58, 14, 80, 38, 0xd9a05a, 0.06, 'wood');

  // Library
  const LH = 3.7;
  building(-86, 12, -50, 32, LH, { s: [door(-76), door(-60), win(-68)], n: [door(-68), win(-80), win(-56)], e: [door(22)] }, 0xe6d3b0, 0x3f6e4a, 'brick');
  for (const z of [16, 20, 24, 28]) for (const x of [-82, -76, -70, -64]) { addBox(x, z, x + 4, z + 0.6, 0, 2.1, 0x7a5a3a, true, 'wood'); addBox(x + .2, z + .1, x + 3.8, z + .55, 1.5, 1.8, 0xb04a4a, false); }
  stairs(-86.4, 12.5, 15.5, LH + 0.3, -1);

  // Canteen
  building(20, 0, 40, 12, 3.7, { s: [door(26), door(34)], n: [door(30)], w: [door(6)] }, 0xf6dcb4, 0xcc7a2a, 'wall');
  for (const x of [24, 29, 34]) for (const z of [3, 7]) { addBox(x - 1, z - 0.5, x + 1, z + 0.5, .72, .8, 0xc8965a, true, 'wood'); addBox(x - .9, z - .4, x - .8, z - .3, 0, .72, 0x555555, false); }
  addBox(37, 1, 39.5, 5, 0, 1.1, 0x999999, true, 'metal');

  // Dorm
  building(-62, -12, -46, 2, 3.7, { e: [door(-5)], s: [door(-54)], n: [win(-54)], w: [door(-5)] }, 0xe9cccc, 0x7a3a5a, 'wall');
  for (const x of [-60, -56, -52]) { addBox(x, -10, x + 1.8, -8, 0.3, .7, 0x9a9ad0); addBox(x, -10, x + 1.8, -9.8, 0, .3, 0x444444, false); }

  // outer wall
  const OW = 3.5;
  wall(true, -HALF, -HALF, HALF, OW, [{ c: 0, w: 14, lo: 0, hi: OW }], 0xb0a898, 'brick');
  wall(true, HALF, -HALF, HALF, OW, [{ c: 0, w: 14, lo: 0, hi: OW }], 0xb0a898, 'brick');
  wall(false, -HALF, -HALF, HALF, OW, [], 0xb0a898, 'brick'); wall(false, HALF, -HALF, HALF, OW, [], 0xb0a898, 'brick');
  for (const gx of [-7.5, 7.5]) for (const gz of [-HALF, HALF]) addBox(gx - .6, gz - .6, gx + .6, gz + .6, 0, 4.4, 0xcfc8b8, true, 'brick');

  // yard
  addBox(-0.15, -0.15, 0.15, 0.15, 0, 10, 0xeeeeee, true, 'metal');
  addBox(0.15, -0.1, 2.4, 0.1, 7.6, 9.6, 0xdd2222, false);
  addBox(-1.5, -1.5, 1.5, 1.5, 0, 0.5, 0x999999, true, 'tile');
  for (const [x, z] of [[-15, 24], [15, 24], [-15, 52], [15, 52]]) addBox(x - .1, z - .1, x + .1, z + .1, 0, 3.2, 0x555555, true, 'metal');
  addBox(-1, 24, 1, 24.2, 3, 4.2, 0xffffff, false); addBox(-1, 51.8, 1, 52, 3, 4.2, 0xffffff, false);
  for (const [a, b, c, d] of [[-45, 5, -35, 6], [-20, -8, -10, -7.4], [10, -8, 18, -7.4], [-8, 12, 8, 12.6], [45, 50, 60, 51], [-55, 60, -45, 61], [60, -6, 72, -5.4]]) addBox(a, b, c, d, 0, 1.3, 0xa89f90, true, 'brick');
  for (const [a, b, c, d, col] of [[-40, 45, -34, 47.5, 0x2a6ac0], [-40, 48.5, -34, 51, 0xc0452a], [-34, 45, -28, 47.5, 0xd9a441], [60, 62, 66, 64.5, 0x3a9a5a], [88, -8, 94, -5.5, 0xc0452a], [-92, -20, -86, -17.5, 0x2a6ac0], [20, 62, 26, 64.5, 0xd9a441]]) addBox(a, b, c, d, 0, 2.5, col, true, 'metal');
  for (let x = -50; x <= 50; x += 20) { addBox(x - 1.2, 15, x + 1.2, 15.6, .45, .55, 0x9a6a3a, true, 'wood'); addBox(x - 1.1, 15.4, x + 1.1, 15.5, .55, 1.0, 0x9a6a3a, false); addBox(x - 1.1, 15, x - .9, 15.5, 0, .45, 0x333333, false); addBox(x + .9, 15, x + 1.1, 15.5, 0, .45, 0x333333, false); }
  // lamp posts
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffe9a0, emissiveIntensity: 2 });
  for (const [x, z] of [[-40, 0], [40, 14], [-20, 16], [20, 16], [-45, 40], [45, 40], [0, 62], [-60, 18], [-70, -20], [60, -2]]) {
    addBox(x - .08, z - .08, x + .08, z + .08, 0, 5, 0x333333, true, 'metal');
    const l = new THREE.Mesh(new THREE.SphereGeometry(.28, 8, 6), lampMat); l.position.set(x, 5.2, z); scene.add(l);
  }
  // cars
  const carCols = [0xc02a2a, 0x2a5ac0, 0xe0e0e0, 0x222222, 0xd0b020, 0x2a9a4a];
  const car = (x, z, alongX, col) => {
    const L = 2.2, W = 0.95, [a, b] = alongX ? [L, W] : [W, L];
    addBox(x - a, z - b, x + a, z + b, 0.25, 1.2, col, true, 'metal');
    const [c2, d2] = alongX ? [1.1, 0.85] : [0.85, 1.1];
    addBox(x - c2, z - d2, x + c2, z + d2, 1.2, 1.85, 0x2a3a4a);
    const [wa, wb] = alongX ? [1.4, 0] : [0, 1.4];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const px = alongX ? x + sx * 1.4 : x + sx * (W + .03), pz = alongX ? z + sy * (W + .03) : z + sx * 1.4;
      addBox(px - .3, pz - .3, px + .3, pz + .3, 0, .55, 0x111111, false);
    }
  };
  let ci = 0;
  for (let x = 48; x <= 88; x += 7) { car(x, -36, false, carCols[ci++ % 6]); car(x, -18, false, carCols[ci++ % 6]); }
  for (const x of [-80, -50, 10, 40, 75]) car(x, 72.5, true, carCols[ci++ % 6]);
  flushBatches();
  // trees & bushes (after batching so randomFreePos sees solids)
  const leafMats = [0x2f7a35, 0x3a8a3a, 0x276a2f].map(c => mat(c));
  for (let i = 0; i < 60; i++) {
    const p = randomFreePos(2.5, true); if (!p) continue;
    addTree(p.x, p.z, leafMats);
  }
  for (let i = 0; i < 40; i++) {
    const p = randomFreePos(1.5, true); if (!p) continue;
    const b = new THREE.Mesh(new THREE.SphereGeometry(R(.6, 1.1), 7, 5), leafMats[i % 3]); b.position.set(p.x, .4, p.z); b.scale.y = .75; b.castShadow = b.receiveShadow = true; scene.add(b);
  }
}
function addTree(x, z, leafMats) {
  const h = R(2.8, 3.6);
  boxes.push({ x0: x - .25, x1: x + .25, z0: z - .25, z1: z + .25, y0: 0, y1: h + 2 });
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(.18, .3, h, 7), mat(0x6b4a2a, 'wood')); tr.position.set(x, h / 2, z); tr.castShadow = true; scene.add(tr);
  for (let i = 0; i < 3; i++) {
    const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(R(1.5, 2.2), 1), leafMats[i % 3]);
    lf.position.set(x + R(-.8, .8), h + R(.3, 1.8), z + R(-.8, .8)); lf.castShadow = true; lf.receiveShadow = true; scene.add(lf);
  }
}
function insideSolid(x, z, y, r) {
  for (const b of boxes) if (b.y1 > y && b.y0 < y + 1.5 && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return true;
  return false;
}
function randomFreePos(r = 1, avoidBuildings = false) {
  for (let i = 0; i < 80; i++) {
    const x = R(-HALF + 4, HALF - 4), z = R(-HALF + 4, HALF - 4);
    if (avoidBuildings) {
      if (buildingRects.some(q => x > q[0] && x < q[2] && z > q[1] && z < q[3])) continue;
      if (Math.abs(z - 76) < 8) continue;
      if (x > 40 && x < 94 && z > -44 && z < -10) continue;
      if (x > -16 && x < 16 && z > 23 && z < 53) continue;
    }
    if (!insideSolid(x, z, 0.3, r)) return { x, z };
  }
  return null;
}

// ---------- ray / collision ----------
function rayBox(ox, oy, oz, dx, dy, dz, b) {
  let t0 = 0, t1 = 1e9, ix = 1 / dx, a = (b.x0 - ox) * ix, c = (b.x1 - ox) * ix, t;
  if (a > c) { t = a; a = c; c = t; } t0 = Math.max(t0, a); t1 = Math.min(t1, c);
  ix = 1 / dy; a = (b.y0 - oy) * ix; c = (b.y1 - oy) * ix;
  if (a > c) { t = a; a = c; c = t; } t0 = Math.max(t0, a); t1 = Math.min(t1, c);
  ix = 1 / dz; a = (b.z0 - oz) * ix; c = (b.z1 - oz) * ix;
  if (a > c) { t = a; a = c; c = t; } t0 = Math.max(t0, a); t1 = Math.min(t1, c);
  return t0 <= t1 ? t0 : null;
}
function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const lx = cx - ox, ly = cy - oy, lz = cz - oz, tca = lx * dx + ly * dy + lz * dz;
  if (tca < 0) return null;
  const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
  if (d2 > r * r) return null;
  return tca - Math.sqrt(r * r - d2);
}
const BODY = [[1.62, 0.22], [1.2, 0.42], [0.8, 0.4], [0.4, 0.38]];
function castRay(ox, oy, oz, dx, dy, dz, max, ign) {
  let best = max, hitE = null, head = false, hb = null;
  for (const b of boxes) { const t = rayBox(ox, oy, oz, dx, dy, dz, b); if (t !== null && t < best) { best = t; hitE = null; hb = b; } }
  for (const e of ents) {
    if (e === ign || !e.alive || e.state === 'plane') continue;
    for (let i = 0; i < 4; i++) {
      const t = raySphere(ox, oy, oz, dx, dy, dz, e.x, e.y + BODY[i][0], e.z, BODY[i][1]);
      if (t !== null && t < best) { best = t; hitE = e; head = i === 0; hb = null; }
    }
  }
  return { t: best, e: hitE, head, b: hb };
}
function boxNormal(b, x, y, z) {
  const d = [x - b.x0, b.x1 - x, y - b.y0, b.y1 - y, z - b.z0, b.z1 - z]; let mi = 0;
  for (let i = 1; i < 6; i++) if (Math.abs(d[i]) < Math.abs(d[mi])) mi = i;
  return [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]][mi];
}
function losClear(ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz);
  for (const b of boxes) { const t = rayBox(ax, ay, az, dx / d, dy / d, dz / d, b); if (t !== null && t < d - 0.3) return false; }
  return true;
}

// ---------- entities ----------
const ents = [];
let P = null;
function newEnt(isPlayer, name) {
  return { isPlayer, name, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, hp: 100, alive: true, state: 'fall', ground: false, blocked: false, yaw: 0, kills: 0, mesh: null, phase: 0 };
}
function groundAt(x, z, py) {
  let g = 0;
  for (const b of boxes) if (b.y1 <= py + 0.6 && b.y1 > g && x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3) g = b.y1;
  return g;
}
function step(e, dt, air) {
  const py = e.y;
  e.x = clamp(e.x + e.vx * dt, -HALF - 25, HALF + 25); e.z = clamp(e.z + e.vz * dt, -HALF - 25, HALF + 25);
  e.blocked = false;
  for (let it = 0; it < 2; it++) for (const b of boxes) {
    if (b.y1 <= py + 0.6 || b.y0 >= py + 1.7) continue;
    const cx = clamp(e.x, b.x0, b.x1), cz = clamp(e.z, b.z0, b.z1), dx = e.x - cx, dz = e.z - cz, d2 = dx * dx + dz * dz;
    if (d2 < RAD * RAD) {
      if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (RAD - d) / d; e.x += dx * k; e.z += dz * k; }
      else { const l = e.x - b.x0, r = b.x1 - e.x, t = e.z - b.z0, bt = b.z1 - e.z, m = Math.min(l, r, t, bt); if (m === l) e.x = b.x0 - RAD; else if (m === r) e.x = b.x1 + RAD; else if (m === t) e.z = b.z0 - RAD; else e.z = b.z1 + RAD; }
      e.blocked = true;
    }
  }
  if (!air) e.vy -= G * dt;
  e.y += e.vy * dt;
  const gy = groundAt(e.x, e.z, py);
  if (e.y <= gy) {
    if (!air && e.vy < -16) hurt(e, (-e.vy - 16) * 5, null, false, 'ngã');
    if (!air && e.vy < -5 && e.isPlayer) { puff(e.x, gy + .1, e.z, { n: 5, col: 0xbbb4a0, size: .8, spd: 1.8, life: .6, grow: 2 }); }
    e.y = gy; e.vy = 0; e.ground = true;
  } else e.ground = false;
}
function airControl(e, wx, wz, dt, deploy) {
  let hs;
  if (e.state === 'fall') { e.vy += (-48 - e.vy) * Math.min(1, dt * 1.5); hs = 17; if (deploy || e.y < 38) { e.state = 'chute'; if (e.isPlayer) { shake = 0.5; sound('whoosh', e.x, e.z); } } }
  else { e.vy += (-7 - e.vy) * Math.min(1, dt * 3); hs = 9; }
  e.vx += (wx * hs - e.vx) * Math.min(1, dt * 3); e.vz += (wz * hs - e.vz) * Math.min(1, dt * 3);
}

// ---------- weapons / loot ----------
const WDEF = {
  pistol: { id: 'pistol', name: 'P-9', dmg: 22, rate: 0.2, mag: 12, res: 36, spread: 0.01, recoil: 0.02, reload: 1.3, auto: false, pellets: 1, fov: 62, len: 0.3, color: 0x2a2a2e, w: 5 },
  smg: { id: 'smg', name: 'Vector', dmg: 14, rate: 0.065, mag: 35, res: 105, spread: 0.022, recoil: 0.01, reload: 1.6, auto: true, pellets: 1, fov: 60, len: 0.45, color: 0x303a48, w: 5 },
  ar: { id: 'ar', name: 'AR-47', dmg: 24, rate: 0.1, mag: 30, res: 90, spread: 0.012, recoil: 0.014, reload: 1.9, auto: true, pellets: 1, fov: 52, len: 0.7, color: 0x3a3a30, w: 5 },
  shotgun: { id: 'shotgun', name: 'Pump-12', dmg: 13, rate: 0.85, mag: 6, res: 24, spread: 0.055, recoil: 0.07, reload: 2.4, auto: false, pellets: 8, fov: 66, len: 0.65, color: 0x6a4a2a, w: 3 },
  sniper: { id: 'sniper', name: 'AWM', dmg: 95, rate: 1.4, mag: 5, res: 15, spread: 0.004, recoil: 0.06, reload: 2.6, auto: false, pellets: 1, fov: 14, len: 1.0, color: 0x24331f, w: 2 }
};
const RAR = [
  { n: 'Thường', col: 0xcfcfcf, m: 1, w: 50 }, { n: 'Hiếm', col: 0x4cd964, m: 1.08, w: 26 }, { n: 'Tốt', col: 0x3fa9ff, m: 1.16, w: 14 },
  { n: 'Sử thi', col: 0xb455ff, m: 1.26, w: 8 }, { n: 'Huyền thoại', col: 0xffb02e, m: 1.4, w: 3 }];
const wpick = (arr, bias = 0) => {
  const w = arr.map((a, i) => a.w * (i >= 1 ? 1 + bias : 1)); let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < arr.length; i++) if ((r -= w[i]) <= 0) return arr[i]; return arr[0];
};
const pickRar = bias => RAR.indexOf(wpick(RAR, bias));
const pickDef = () => wpick(Object.values(WDEF));

function gunModel(def, rar) {
  const g = new THREE.Group(), L = def.len, dark = mat(def.color), blk = mat(0x15151a), acc = new THREE.MeshStandardMaterial({ color: RAR[rar].col, emissive: RAR[rar].col, emissiveIntensity: 0.9 });
  const add = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = false; g.add(b); return b; };
  add(0.055, 0.085, L * 0.7, 0, 0, -L * 0.35, dark);
  add(0.03, 0.03, L * 0.45, 0, 0.015, -L * 0.7 - 0.05, blk);
  add(0.05, 0.13, 0.06, 0, -0.1, -0.03, blk);
  add(0.058, 0.01, L * 0.4, 0, 0.048, -L * 0.3, acc);
  if (def.id === 'ar' || def.id === 'smg') { add(0.045, 0.16, 0.06, 0, -0.12, -L * 0.45, blk); add(0.05, 0.075, 0.18, 0, -0.01, 0.1, dark); add(0.03, 0.03, 0.08, 0, 0.07, -L * 0.2, blk); }
  if (def.id === 'shotgun') { add(0.065, 0.06, L * 0.4, 0, -0.045, -L * 0.6, mat(0x8a5a30)); add(0.05, 0.075, 0.28, 0, -0.02, 0.15, mat(0x8a5a30)); }
  if (def.id === 'sniper') { const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 10), blk); sc.rotation.x = Math.PI / 2; sc.position.set(0, 0.09, -L * 0.35); g.add(sc); add(0.05, 0.08, 0.3, 0, -0.02, 0.2, dark); add(0.04, 0.1, 0.06, 0, -0.09, -L * 0.5, blk); }
  if (def.id === 'pistol') { add(0.06, 0.06, 0.2, 0, 0.01, -0.12, dark); }
  g.userData.muzzle = -(def.id === 'pistol' ? 0.28 : L + 0.1);
  return g;
}
let slots = [null, null, null], cur = 0, fireCd = 0, reloadT = 0, ads = false, pitch = 0, yaw = 0, kick = 0, shake = 0;
const gunGroup = new THREE.Group(); gunGroup.scale.setScalar(0.78); camera.add(gunGroup);
let gunMesh = null, flashSprite = null;
{
  flashSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: SOFT.flash, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  flashSprite.scale.set(0.5, 0.5, 1); flashSprite.visible = false; gunGroup.add(flashSprite);
  // arms
  const sleeve = mat(0x36506e), skin = mat(0xe8bf98);
  const arm = (x, y, z, rx, ry, len) => { const a = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, len), sleeve); a.position.set(x, y, z); a.rotation.set(rx, ry, 0); gunGroup.add(a); const h = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.09), skin); h.position.set(x + Math.sin(ry) * -len / 2, y + Math.sin(rx) * len / 2 * -1, z - len / 2 + 0.02); };
  const a1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.55), sleeve); a1.position.set(0.08, -0.17, 0.2); a1.rotation.x = 0.35; gunGroup.add(a1);
  const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.1), skin); h1.position.set(0.02, -0.08, -0.04); gunGroup.add(h1);
  const a2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.6), sleeve); a2.position.set(-0.12, -0.2, -0.15); a2.rotation.set(0.1, -0.35, 0); gunGroup.add(a2);
  const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.1), skin); h2.position.set(-0.0, -0.1, -0.42); gunGroup.add(h2);
  gunGroup.userData.arms = [a1, h1, a2, h2];
}
function buildGun() {
  if (gunMesh) { gunGroup.remove(gunMesh); gunMesh = null; }
  const s = slots[cur];
  gunGroup.userData.arms.forEach(a => a.visible = !!s);
  if (!s) return;
  gunMesh = gunModel(s.def, s.rar); gunGroup.add(gunMesh);
  flashSprite.position.set(0, 0.02, gunMesh.userData.muzzle - 0.05);
}
function curW() { return slots[cur]; }
function switchWeapon(i) {
  if (i === cur || !P.alive || !slots[i]) return;
  cur = i; reloadT = 0; fireCd = 0.25; buildGun(); updateAmmo(); updateInv();
}
function startReload() {
  const w = curW(); if (!w || reloadT > 0 || w.mag >= w.def.mag || w.res <= 0) return;
  reloadT = w.def.reload; sound('click', P.x, P.z);
}
function syncWeaponUI() {
  const w = curW();
  setUI({
    cur,
    weapon: w ? { name: w.def.name, rarName: RAR[w.rar].n, col: hexs(RAR[w.rar].col), mag: w.mag, res: w.res, magMax: w.def.mag, reloading: reloadT > 0, id: w.def.id } : null,
    slots: slots.map(x => x ? { name: x.def.name, col: hexs(RAR[x.rar].col), mag: x.mag, res: x.res, id: x.def.id } : null)
  });
}
const updateAmmo = syncWeaponUI, updateInv = syncWeaponUI;

// loot items
let loots = [];
const beamGeo = new THREE.CylinderGeometry(0.12, 0.12, 40, 8, 1, true);
const ringGeo = new THREE.RingGeometry(0.7, 0.9, 24);
function spawnLoot(def, rar, x, y, z, mag, res) {
  const g = new THREE.Group(), col = RAR[rar].col;
  const model = gunModel(def, rar); model.scale.setScalar(2.0); model.rotation.y = Math.PI / 2; g.add(model);
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.position.y = 20; const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
  const holder = new THREE.Group(); holder.position.set(x, y, z); holder.add(g, beam, ring); g.position.y = 0.9;
  scene.add(holder);
  const it = { def, rar, x, y, z, mag: mag !== undefined ? mag : def.mag, res: res !== undefined ? res : def.res, holder, g, ring, t: Math.random() * 6 };
  loots.push(it); return it;
}
function removeLoot(it) { scene.remove(it.holder); loots.splice(loots.indexOf(it), 1); }
function lootAt(x, z, py, bias = 0) {
  for (let i = 0; i < 12; i++) {
    const px = x + (i ? R(-1.5, 1.5) : 0), pz = z + (i ? R(-1.5, 1.5) : 0), y = groundAt(px, pz, py);
    if (!insideSolid(px, pz, y, 0.5)) { return spawnLoot(pickDef(), pickRar(bias), px, y, pz); }
  }
}
function spawnAllLoot() {
  for (const l of loots) scene.remove(l.holder); loots = [];
  for (const c of [-30, -10, 10, 30]) { lootAt(c + R(-6, 6), R(-33, -25), 2); if (Math.random() < .6) lootAt(c + R(-8, 8), R(-33, -25), 2); lootAt(c + R(-3, 3), -20, 2); }
  for (let i = 0; i < 3; i++) lootAt(R(-34, 34), R(-39, -17), 4.1, 1.2); // roof A
  for (let i = 0; i < 5; i++) lootAt(R(54, 84), R(12, 40), 2, .5);      // gym
  for (let i = 0; i < 4; i++) lootAt(R(-84, -52), R(14, 30), 2, .4);    // library
  lootAt(R(-84, -52), R(14, 30), 4.1, 1.5);
  for (let i = 0; i < 3; i++) lootAt(R(22, 38), R(2, 10), 2);            // canteen
  for (let i = 0; i < 2; i++) lootAt(R(-60, -48), R(-10, 0), 2);         // dorm
  for (let i = 0; i < 4; i++) lootAt(R(-14, 14), R(26, 50), 2, .3);      // court
  for (let i = 0; i < 4; i++) lootAt(R(46, 90), R(-40, -14), 2);         // parking
  for (let i = 0; i < 12; i++) { const q = randomFreePos(1.2, true); if (q) lootAt(q.x, q.z, 2); }
  for (let i = 0; i < 3; i++) lootAt(R(-6, 6), R(-12, 12), 2, .6);       // flagpole
}
function nearestLoot(x, z, maxD) {
  let best = null, bd = maxD;
  for (const l of loots) { const d = Math.hypot(l.x - x, l.z - z); if (d < bd) { bd = d; best = l; } }
  return best;
}
function tryPickup() {
  if (!P.alive || P.state !== 'ground') return;
  const l = nearestLoot(P.x, P.z, 3.2); if (!l || Math.abs(l.y - P.y) > 2.5) return;
  let idx = slots.indexOf(null);
  if (idx < 0) { idx = cur; const o = slots[idx]; spawnLoot(o.def, o.rar, P.x + R(-.6, .6), P.y, P.z + R(-.6, .6), o.mag, o.res); }
  slots[idx] = { def: l.def, rar: l.rar, mag: l.mag, res: l.res };
  removeLoot(l); cur = idx; reloadT = 0; fireCd = 0.3; buildGun(); updateAmmo(); updateInv();
  say('Nhặt ' + l.def.name + ' · ' + RAR[l.rar].n, 1400); sound('pickup', P.x, P.z);
  puff(P.x, P.y + 1, P.z, { n: 14, col: RAR[l.rar].col, size: .22, spd: 3, life: .6, grav: 0, add: true });
}
function updateLoot(dt, time) {
  for (const l of loots) {
    l.t += dt; l.g.rotation.y += dt * 1.6; l.g.position.y = 0.95 + Math.sin(l.t * 2.4) * 0.12;
    l.ring.scale.setScalar(1 + Math.sin(l.t * 3) * 0.12);
  }
  let np = null;
  if (P.alive && P.state === 'ground') {
    const l = nearestLoot(P.x, P.z, 3.2);
    if (l && Math.abs(l.y - P.y) < 2.5) np = l;
  }
  if (np !== promptLoot) { promptLoot = np; setUI({ prompt: np ? { name: np.def.name, rarName: RAR[np.rar].n, col: hexs(RAR[np.rar].col), id: np.def.id } : null }); }
}
let promptLoot = null;

// ---------- medkit / ammo pickups ----------
let pickups = [];
function spawnPickups() {
  for (const p of pickups) scene.remove(p.m); pickups = [];
  const mk = (type, x, z) => {
    const col = type === 'hp' ? 0x33dd55 : 0xffcc22;
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.4), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.5 }));
    g.add(b);
    if (type === 'hp') { const c1 = new THREE.Mesh(new THREE.BoxGeometry(.3, .08, .08), mat(0xffffff)); c1.position.z = .21; const c2 = c1.clone(); c2.rotation.z = Math.PI / 2; g.add(c1, c2); }
    g.position.set(x, groundAt(x, z, 2) + 0.55, z); scene.add(g); pickups.push({ m: g, type, x, z, y: g.position.y });
  };
  for (let i = 0; i < 24; i++) { const q = randomFreePos(0.8); if (q) mk('hp', q.x, q.z); }
  for (let i = 0; i < 26; i++) { const q = randomFreePos(0.8); if (q) mk('ammo', q.x, q.z); }
}
function updatePickups(dt, time) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i]; p.m.rotation.y += dt * 2; p.m.position.y = p.y + Math.sin(time * 3 + i) * 0.08;
    if (P.alive && P.state === 'ground' && Math.hypot(P.x - p.x, P.z - p.z) < 1.4 && Math.abs(P.y - p.y) < 2) {
      if (p.type === 'hp') { if (P.hp >= 100) continue; P.hp = Math.min(100, P.hp + 40); say('+40 máu', 900); }
      else { slots.forEach(s => { if (s) s.res += Math.ceil(s.def.mag * 1.2); }); say('+ đạn', 900); updateAmmo(); updateInv(); }
      sound('pickup', P.x, P.z); scene.remove(p.m); pickups.splice(i, 1);
    }
  }
}

// ---------- audio ----------
let ac = null, noiseBuf = null, windG = null;
function initAudio() {
  if (ac) return;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const wb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), wd = wb.getChannelData(0); for (let i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1;
    const ws2 = ac.createBufferSource(); ws2.buffer = wb; ws2.loop = true;
    const hp = ac.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 900; hp.Q.value = 0.5;
    windG = ac.createGain(); windG.gain.value = 0; ws2.connect(hp); hp.connect(windG); windG.connect(ac.destination); ws2.start();
  } catch (e) { ac = null; }
}
function sound(kind, x, z) {
  if (!ac || !P) return;
  const dist = Math.hypot(x - P.x, z - P.z), base = { shot: .5, sniper: .7, shotgun: .65, bot: .45, click: .15, pickup: .2, whoosh: .3, hit: .25, step: .08 }[kind] || .3;
  const vol = base * settings.volume / (1 + dist * 0.07); if (vol < 0.008) return;
  const now = ac.currentTime;
  if (kind === 'pickup' || kind === 'hit') {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(kind === 'hit' ? 1200 : 520, now); o.frequency.exponentialRampToValueAtTime(kind === 'hit' ? 700 : 1040, now + 0.09);
    g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.12); o.connect(g); g.connect(ac.destination); o.start(); o.stop(now + 0.13); return;
  }
  const s = ac.createBufferSource(); s.buffer = noiseBuf;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = kind === 'whoosh' ? 500 : kind === 'step' ? 400 : kind === 'click' ? 3000 : (kind === 'sniper' ? 1200 : 2200) / (1 + dist * 0.01);
  const g = ac.createGain(); g.gain.value = vol;
  s.playbackRate.value = kind === 'sniper' ? 0.55 : kind === 'shotgun' ? 0.7 : kind === 'whoosh' ? 0.5 : kind === 'click' ? 4 : 1;
  s.connect(f); f.connect(g); g.connect(ac.destination); s.start();
  if (kind === 'shot' || kind === 'sniper' || kind === 'shotgun' || kind === 'bot') {
    const o = ac.createOscillator(), og = ac.createGain(); o.frequency.setValueAtTime(kind === 'sniper' ? 90 : 140, now); o.frequency.exponentialRampToValueAtTime(40, now + 0.12);
    og.gain.setValueAtTime(vol * 1.1, now); og.gain.exponentialRampToValueAtTime(0.001, now + 0.14); o.connect(og); og.connect(ac.destination); o.start(); o.stop(now + 0.15);
  }
}

// ---------- particles / decals ----------
const parts = [], partPool = [];
function getSprite() {
  const s = partPool.pop() || new THREE.Sprite(new THREE.SpriteMaterial({ map: SOFT.puff, transparent: true, depthWrite: false }));
  scene.add(s); return s;
}
function puff(x, y, z, o) {
  for (let i = 0; i < (o.n || 1); i++) {
    const s = getSprite(); s.position.set(x, y, z);
    s.material.color.setHex(o.col || 0xffffff); s.material.blending = o.add ? THREE.AdditiveBlending : THREE.NormalBlending; s.material.opacity = o.op || 0.8; s.material.needsUpdate = true;
    const sz = (o.size || .3) * R(.7, 1.3); s.scale.set(sz, sz, 1);
    const sp = o.spd || 2;
    parts.push({ s, vx: R(-sp, sp) + (o.dx || 0), vy: R(-sp * .3, sp) + (o.dy || 0), vz: R(-sp, sp) + (o.dz || 0), life: (o.life || .5) * R(.7, 1.2), max: 1, t: 0, grav: o.grav === undefined ? 4 : o.grav, grow: o.grow || 0, size: sz, op: o.op || .8 });
    parts[parts.length - 1].max = parts[parts.length - 1].life;
  }
  while (parts.length > 400) killPart(0);
}
function killPart(i) { const p = parts[i]; scene.remove(p.s); partPool.push(p.s); parts.splice(i, 1); }
const tracers = [];
const tracerGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 4); tracerGeo.rotateX(Math.PI / 2); tracerGeo.translate(0, 0, -0.5);
const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
function tracer(ax, ay, az, bx, by, bz) {
  const len = Math.hypot(bx - ax, by - ay, bz - az); if (len < 1) return;
  const m = new THREE.Mesh(tracerGeo, tracerMat); m.position.set(ax, ay, az); m.lookAt(bx, by, bz); m.scale.set(1, 1, len);
  scene.add(m); tracers.push({ m, t: 0.07 });
}
const decals = [], decalGeo = new THREE.PlaneGeometry(0.22, 0.22);
const decalMat = new THREE.MeshBasicMaterial({ map: SOFT.hole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
function decal(x, y, z, n) {
  const m = new THREE.Mesh(decalGeo, decalMat); m.position.set(x + n[0] * 0.012, y + n[1] * 0.012, z + n[2] * 0.012);
  m.lookAt(x + n[0], y + n[1], z + n[2]); m.rotation.z = Math.random() * 6; scene.add(m); decals.push(m);
  if (decals.length > 90) scene.remove(decals.shift());
}
function updateFx(dt) {
  for (let i = tracers.length - 1; i >= 0; i--) { const t = tracers[i]; t.t -= dt; if (t.t <= 0) { scene.remove(t.m); tracers.splice(i, 1); } }
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt; if (p.t >= p.life) { killPart(i); continue; }
    p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt; p.vy -= p.grav * dt;
    p.vx *= 1 - dt * 1.5; p.vz *= 1 - dt * 1.5;
    const k = p.t / p.life, sc = p.size * (1 + p.grow * k); p.s.scale.set(sc, sc, 1); p.s.material.opacity = p.op * (1 - k);
  }
}

// ---------- combat ----------
let over = false;
const dnums = [];
function feed(txt, head) {
  const it = { id: ++uid, text: txt, head };
  setUI({ feed: [...ui.s.feed, it].slice(-6) });
  setTimeout(() => { setUI({ feed: ui.s.feed.filter(x => x.id !== it.id) }); }, 6000);
}
function say(txt, ms = 2200) { setUI({ msg: { id: ++uid, text: txt } }); clearTimeout(say.t); say.t = setTimeout(() => { setUI({ msg: null }); flushUI(); }, ms); }
function banner(txt) { setUI({ banner: { id: ++uid, text: txt } }); clearTimeout(banner.t); banner.t = setTimeout(() => { setUI({ banner: null }); flushUI(); }, 1900); }
function dmgNum(e, v, head) { dnums.push({ id: ++uid, x: e.x + R(-.3, .3), y: e.y + 2.1, z: e.z, t: 0, head, v: Math.round(v) }); }
function hurt(e, dmg, att, head, cause) {
  if (!e.alive || (over && e.isPlayer)) return;
  e.hp -= dmg;
  if (e.isPlayer) { setUI({ flash: { id: ++uid, amt: Math.min(1, .45 + dmg / 40) } }); shake = Math.max(shake, Math.min(1, dmg / 25)); }
  if (att && att.isPlayer && e !== att) { setUI({ hit: { id: ++uid, head } }); dmgNum(e, dmg, head); sound('hit', e.x, e.z); }
  if (e.hp <= 0) kill(e, att, head, cause);
}
function kill(e, att, head, cause) {
  e.alive = false; e.hp = 0;
  if (att && att !== e) { att.kills++; feed(att.name + '|' + e.name, head); if (att.isPlayer) banner('HẠ GỤC ' + e.name.toUpperCase() + (head ? '  ·  BẮN ĐẦU' : '')); }
  else feed(e.name + '~' + (cause || 'ngoài vùng bo'), false);
  puff(e.x, e.y + 1, e.z, { n: 14, col: 0xaa1111, size: .35, spd: 3, life: .8, grav: 8 });
  if (!e.isPlayer) {
    if (e.w) spawnLoot(e.w.def, e.w.rar, e.x, e.y, e.z, e.w.def.mag, Math.floor(e.w.def.res / 2));
    if (e.mesh) { e.deadT = 12; if (e.mesh.userData.chute) e.mesh.userData.chute.visible = false; }
  } else {
    for (const s of slots) if (s) spawnLoot(s.def, s.rar, e.x + R(-1, 1), e.y, e.z + R(-1, 1), s.mag, s.res);
  }
  const alive = ents.filter(x => x.alive).length;
  if (e.isPlayer) endGame(false, alive + 1); else if (alive === 1 && P.alive) endGame(true, 1);
}
function worldImpact(r, ox, oy, oz, dx, dy, dz) {
  const hx = ox + dx * r.t, hy = oy + dy * r.t, hz = oz + dz * r.t;
  if (r.e) { puff(hx, hy, hz, { n: 5, col: 0xcc1111, size: .22, spd: 2.2, life: .45, grav: 9 }); }
  else if (r.b && r.t < 299) {
    const n = boxNormal(r.b, hx, hy, hz); decal(hx, hy, hz, n);
    puff(hx, hy, hz, { n: 4, col: 0xb5aea0, size: .35, spd: 1.2, life: .55, grav: 0, grow: 2.5, op: .55, dx: n[0] * 1.5, dy: n[1] * 1.5, dz: n[2] * 1.5 });
    puff(hx, hy, hz, { n: 5, col: 0xffd070, size: .08, spd: 3.5, life: .25, grav: 12, add: true, dx: n[0] * 2, dy: n[1] * 2, dz: n[2] * 2 });
  }
}
function shootRay(shooter, ox, oy, oz, dx, dy, dz, dmg, mx, my, mz) {
  const r = castRay(ox, oy, oz, dx, dy, dz, 300, shooter);
  tracer(mx, my, mz, ox + dx * r.t, oy + dy * r.t, oz + dz * r.t);
  worldImpact(r, ox, oy, oz, dx, dy, dz);
  if (r.e) hurt(r.e, dmg * (r.head ? 1.8 : 1), shooter, r.head);
}
function playerFire() {
  const w = curW(), d = w.def; w.mag--; fireCd = d.rate; kick = 1;
  pitch += d.recoil * R(0.6, 1.2); yaw += R(-0.5, 0.5) * d.recoil; shake = Math.max(shake, d.pellets > 1 ? 0.35 : d.id === 'sniper' ? 0.5 : 0.12);
  const moving = Math.hypot(P.vx, P.vz) > 1 ? 1.8 : 1, air = P.ground ? 1 : 2.5, sp = d.spread * (ads ? 0.35 : 1) * moving * air;
  const cp = Math.cos(pitch), fx = -Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = -Math.cos(yaw) * cp, rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const ox = P.x, oy = P.y + 1.65, oz = P.z, dm = d.dmg * RAR[w.rar].m;
  const mx = ox + fx * 1.0 + rx * 0.22, my = oy - 0.18 + fy, mz = oz + fz * 1.0 + rz * 0.22;
  for (let i = 0; i < d.pellets; i++) {
    let dx = fx + rx * R(-sp, sp), dy = fy + R(-sp, sp), dz = fz + rz * R(-sp, sp); const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    shootRay(P, ox, oy, oz, dx, dy, dz, dm, mx, my, mz);
  }
  flashSprite.visible = true; flashSprite.material.rotation = Math.random() * 6; flashSprite.scale.setScalar(R(.35, .6)); flashT = 0.05;
  muzzleLight.position.set(mx, my, mz); muzzleLight.intensity = 6;
  puff(mx, my, mz, { n: 2, col: 0xaaaaaa, size: .25, spd: .8, life: .5, grav: -.5, grow: 3, op: .35, dx: fx * 2, dz: fz * 2 });
  // shell casing
  puff(ox + rx * .25 + fx * .4, oy - .2, oz + rz * .25 + fz * .4, { n: 1, col: 0xe8b84a, size: .05, spd: 1, life: .6, grav: 14, dx: rx * 2.5, dy: 2 });
  sound(d.id === 'sniper' ? 'sniper' : d.id === 'shotgun' ? 'shotgun' : 'shot', P.x, P.z);
  updateAmmo(); updateInv();
  if (w.mag <= 0) startReload();
}
let flashT = 0;
function botFire(b, t) {
  const d = b.w.def, ox = b.x, oy = b.y + 1.5, oz = b.z;
  const tx = t.x, ty = t.y + R(0.7, 1.55), tz = t.z;
  let dx = tx - ox, dy = ty - oy, dz = tz - oz; const dist = Math.hypot(dx, dy, dz); dx /= dist; dy /= dist; dz /= dist;
  const err = (0.012 + dist * 0.0016) * b.skill + (d.pellets > 1 ? 0.04 : 0);
  const dm = d.dmg * RAR[b.w.rar].m * 0.36;
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  for (let i = 0; i < d.pellets; i++) {
    let ex = dx + R(-err, err), ey = dy + R(-err, err), ez = dz + R(-err, err); const l = Math.hypot(ex, ey, ez); ex /= l; ey /= l; ez /= l;
    shootRay(b, ox, oy, oz, ex, ey, ez, dm, ox + fx * 0.9, oy - 0.3, oz + fz * 0.9);
  }
  puff(ox + fx * .9, oy - .3, oz + fz * .9, { n: 3, col: 0xffc060, size: .5, spd: .5, life: .08, grav: 0, add: true, op: 1 });
  sound('bot', b.x, b.z);
}

// ---------- humanoid models ----------
const SHIRTS = [0xd04a4a, 0x4a7ad0, 0xd0a04a, 0x6ad04a, 0xa04ad0, 0x4ad0c8, 0xe07a30, 0xd0d0d0, 0xd04a9a, 0x7a8a40];
function makeCanopy(col) {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.SphereGeometry(2.8, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: new THREE.Color(col).convertSRGBToLinear(), side: THREE.DoubleSide, roughness: .7 }));
  c.scale.y = 0.62; c.castShadow = true; g.add(c);
  const stripe = new THREE.Mesh(new THREE.SphereGeometry(2.81, 16, 8, 0, Math.PI / 4, 0, Math.PI / 2), mat(0xffffff)); stripe.scale.y = .62; g.add(stripe);
  const ropeM = new THREE.LineBasicMaterial({ color: 0xdddddd });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.cos(a) * 2.7, 0, Math.sin(a) * 2.7), new THREE.Vector3(0, -2.6, 0)]), ropeM); g.add(l); }
  return g;
}
function makeHuman(col) {
  const g = new THREE.Group(), skin = 0xe8bf98;
  const bx = (w, h, d, x, y, z, c, parent = g) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  bx(0.5, 0.62, 0.28, 0, 1.12, 0, col); bx(0.52, 0.36, 0.3, 0, 1.2, 0, 0x3c4a3c); bx(0.46, 0.22, 0.26, 0, 0.76, 0, 0x2a3350);
  bx(0.26, 0.28, 0.26, 0, 1.62, 0, skin); bx(0.31, 0.13, 0.31, 0, 1.76, 0, 0x2f3a2a); bx(0.2, 0.05, 0.05, 0, 1.64, -0.14, 0x111111);
  bx(0.36, 0.42, 0.16, 0, 1.15, 0.22, 0x2a2a2a);
  const mkLimb = (x, y, w, h, c, c2) => { const p = new THREE.Group(); p.position.set(x, y, 0); bx(w, h, w + .02, 0, -h / 2, 0, c, p); if (c2) bx(w * .9, h * .25, w, 0, -h * .9, 0, c2, p); g.add(p); return p; };
  const legL = mkLimb(-0.13, 0.72, 0.19, 0.72, 0x2a3350, 0x1c1c1c), legR = mkLimb(0.13, 0.72, 0.19, 0.72, 0x2a3350, 0x1c1c1c);
  const armL = mkLimb(-0.33, 1.4, 0.14, 0.58, col, skin), armR = mkLimb(0.33, 1.4, 0.14, 0.58, col, skin);
  const holder = new THREE.Group(); holder.position.set(0.22, 1.18, -0.28); g.add(holder);
  const chute = makeCanopy(col); chute.position.y = 4.4; g.add(chute);
  g.userData = { legL, legR, armL, armR, holder, chute, gun: null };
  return g;
}
function setBotGun(b) {
  const u = b.mesh.userData; if (u.gun) u.holder.remove(u.gun);
  if (!b.w) { u.gun = null; return; }
  u.gun = gunModel(b.w.def, b.w.rar); u.gun.scale.setScalar(1.15); u.holder.add(u.gun);
}
function animHuman(e, dt) {
  const m = e.mesh; if (!m) return; const u = m.userData;
  m.position.set(e.x, e.y, e.z); m.rotation.y = e.yaw;
  if (!e.alive) { m.rotation.x += (-Math.PI / 2 - m.rotation.x) * Math.min(1, dt * 7); return; }
  const sp = Math.hypot(e.vx, e.vz);
  if (e.state === 'fall' || e.state === 'chute') {
    m.rotation.x = e.state === 'fall' ? -1.25 : -0.1;
    u.armL.rotation.set(e.state === 'fall' ? -0.3 : -2.9, 0, e.state === 'fall' ? -1.3 : -0.25); u.armR.rotation.set(e.state === 'fall' ? -0.3 : -2.9, 0, e.state === 'fall' ? 1.3 : 0.25);
    u.legL.rotation.set(0.1, 0, -0.35); u.legR.rotation.set(0.1, 0, 0.35); u.chute.visible = e.state === 'chute';
    if (u.gun) u.gun.visible = false;
    return;
  }
  m.rotation.x = 0; u.chute.visible = false; if (u.gun) u.gun.visible = true;
  e.phase += sp * dt * 1.7; const sw = Math.sin(e.phase) * Math.min(1, sp / 3) * 0.95;
  u.legL.rotation.set(sw, 0, 0); u.legR.rotation.set(-sw, 0, 0);
  if (e.w) { u.armR.rotation.set(-1.45, 0, 0.1); u.armL.rotation.set(-1.25, 0, -0.45); u.holder.visible = true; }
  else { u.armL.rotation.set(-sw, 0, 0); u.armR.rotation.set(sw, 0, 0); }
  m.position.y += Math.abs(Math.sin(e.phase)) * Math.min(1, sp / 3) * 0.05;
}

// ---------- bots ----------
function pickBuildingSpot() { const q = buildingRects[Math.floor(Math.random() * buildingRects.length)]; return { x: R(q[0] + 4, q[2] - 4), z: R(q[1] + 4, q[3] - 4) }; }
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
function spawnBot(i) {
  const b = newEnt(false, 'Bot_' + (i + 1));
  b.state = 'plane'; b.jumpT = R(1.5, 10.5); b.skill = R(0.7, 1.5); b.think = R(0, 0.3); b.cool = 0; b.react = 0; b.strafe = 1; b.strafeT = 0; b.wp = null; b.wpT = 0; b.yaw = R(0, 6.28);
  b.w = null; b.landT = 0; b.burst = 0; b.ammo = 0;
  b.mesh = makeHuman(SHIRTS[i % SHIRTS.length]); b.mesh.visible = false; scene.add(b.mesh);
  return b;
}
function botJump(b) {
  b.state = 'fall'; b.x = plane.x + R(-3, 3); b.z = plane.z + R(-3, 3); b.y = plane.y - 3; b.vx = plane.vx * .6; b.vz = 0; b.vy = 0;
  const lp = Math.random() < 0.7 ? pickBuildingSpot() : randomFreePos(1);
  b.tx = lp ? lp.x : 0; b.tz = lp ? lp.z : 0; b.deployY = R(40, 85); b.mesh.visible = true;
}
function botEquip(b, def, rar) { b.w = { def, rar }; b.ammo = def.mag; setBotGun(b); }
function botUpdate(b, dt) {
  if (b.state === 'plane') { b.jumpT -= dt; if (b.jumpT <= 0) botJump(b); return; }
  if (b.state !== 'ground') {
    const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz) || 1, near = d < 6;
    airControl(b, near ? 0 : dx / d, near ? 0 : dz / d, dt, b.y < b.deployY);
    step(b, dt, true); b.yaw = Math.atan2(-b.vx, -b.vz);
    if (b.ground) { b.state = 'ground'; puff(b.x, b.y + .1, b.z, { n: 4, col: 0xbbb4a0, size: .8, spd: 1.5, life: .6, grow: 2 }); }
    return;
  }
  b.cool -= dt; b.think -= dt; b.strafeT -= dt; b.wpT -= dt; b.react -= dt; b.landT += dt;
  if (b.strafeT <= 0) { b.strafe = Math.random() < 0.5 ? -1 : 1; b.strafeT = R(0.8, 2.2); }
  let wx = 0, wz = 0;
  if (!b.w) { // unarmed → find loot
    const l = nearestLoot(b.x, b.z, 400);
    if (l) {
      const dx = l.x - b.x, dz = l.z - b.z, d = Math.hypot(dx, dz) || 1; wx = dx / d; wz = dz / d;
      b.yaw += clamp(angDiff(b.yaw, Math.atan2(-wx, -wz)), -6 * dt, 6 * dt);
      if (d < 1.7 && Math.abs(l.y - b.y) < 2.5) { botEquip(b, l.def, l.rar); removeLoot(l); }
    } else if (b.landT > 12) botEquip(b, WDEF.pistol, 0);
    const k = Math.min(1, dt * 10); b.vx += (wx * 6 - b.vx) * k; b.vz += (wz * 6 - b.vz) * k;
    if (b.blocked && b.ground) b.vy = 7.2;
    step(b, dt, false); return;
  }
  if (b.think <= 0) {
    b.think = 0.25; let best = null, bd = 60;
    for (const t of ents) {
      if (t === b || !t.alive || t.state === 'fall' || t.state === 'plane') continue;
      const d = Math.hypot(t.x - b.x, t.z - b.z);
      if (d < bd && losClear(b.x, b.y + 1.5, b.z, t.x, t.y + 1.2, t.z)) { bd = d; best = t; }
    }
    if (best && best !== b.target) b.react = R(0.35, 0.8);
    b.target = best;
  }
  const speed = 4.8, t = b.target, def = b.w.def;
  if (t && t.alive) {
    const dx = t.x - b.x, dz = t.z - b.z, d = Math.hypot(dx, dz), want = Math.atan2(-dx, -dz), df = angDiff(b.yaw, want);
    b.yaw += clamp(df, -4.5 * dt, 4.5 * dt);
    const rng = def.id === 'shotgun' ? [6, 3] : def.id === 'sniper' ? [45, 25] : [24, 9];
    const fwd = d > rng[0] ? 1 : d < rng[1] ? -1 : 0;
    const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
    wx = fx * fwd + rx * b.strafe * 0.7; wz = fz * fwd + rz * b.strafe * 0.7;
    if (b.ammo <= 0) { b.cool = def.reload; b.ammo = def.mag; }
    else if (b.cool <= 0 && b.react <= 0 && Math.abs(df) < 0.2) {
      botFire(b, t); b.ammo--;
      if (def.auto) { b.burst--; if (b.burst <= 0) { b.burst = Math.floor(R(3, 9)); b.cool = R(0.5, 1.2); } else b.cool = def.rate * R(1, 1.5); }
      else b.cool = def.rate * R(1.1, 2);
    }
  } else {
    const outside = Math.hypot(b.x - zone.cx, b.z - zone.cz) > zone.r * 0.85;
    if (!b.wp || b.wpT <= 0 || Math.hypot(b.wp.x - b.x, b.wp.z - b.z) < 2) {
      b.wp = outside ? { x: zone.cx + R(-zone.r * 0.5, zone.r * 0.5), z: zone.cz + R(-zone.r * 0.5, zone.r * 0.5) } : (Math.random() < 0.5 ? pickBuildingSpot() : randomFreePos(1) || { x: 0, z: 0 });
      b.wpT = R(6, 14);
    }
    const dx = b.wp.x - b.x, dz = b.wp.z - b.z, d = Math.hypot(dx, dz) || 1; wx = dx / d; wz = dz / d;
    b.yaw += clamp(angDiff(b.yaw, Math.atan2(-wx, -wz)), -5 * dt, 5 * dt);
  }
  const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
  const k = Math.min(1, dt * 10); b.vx += (wx * speed - b.vx) * k; b.vz += (wz * speed - b.vz) * k;
  if (b.blocked && b.ground) { b.vy = 7.2; if (!t) b.wp = null; else b.strafe = -b.strafe; }
  step(b, dt, false);
}

// ---------- plane ----------
const plane = { x: -150, y: 175, z: 0, vx: 26, mesh: null, t: 0 };
{
  const g = new THREE.Group(), body = mat(0x8f98a6), dk = mat(0x333b48), red = mat(0xc03030);
  const bx = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); };
  bx(14, 2.6, 2.6, 0, 0, 0, body); bx(3, 2, 2.4, 7.5, .3, 0, dk); bx(2, 1.4, 1.4, -8, .6, 0, body);
  bx(2.4, .3, 16, 1, -.2, 0, body); bx(2, .2, 6, -7.5, 1.2, 0, body); bx(2, 3, .25, -7.8, 2, 0, red);
  bx(1.2, 1.2, 1.2, 3, -.8, 5, dk); bx(1.2, 1.2, 1.2, 3, -.8, -5, dk);
  bx(5, .1, 2.65, 0, .5, 0, red);
  g.scale.setScalar(1.3); plane.mesh = g; scene.add(g);
}

// ---------- zone ----------
const zone = { cx: 0, cz: 0, r: 150, stage: 0, phase: 'wait', t: 0, from: null, to: null };
const STAGES = [{ wait: 55, shrink: 30, r: 95 }, { wait: 25, shrink: 25, r: 62 }, { wait: 20, shrink: 20, r: 36 }, { wait: 15, shrink: 15, r: 16 }, { wait: 10, shrink: 10, r: 3 }];
const ringTex = canvasTex(64, (g, s) => {
  const gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, 'rgba(80,150,255,0)'); gr.addColorStop(.7, 'rgba(80,150,255,.55)'); gr.addColorStop(1, 'rgba(180,220,255,1)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, 3, s);
});
ringTex.repeat.set(36, 3);
const ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 90, 96, 1, true), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
ring.position.y = 45; scene.add(ring);
function resetZone() { Object.assign(zone, { cx: 0, cz: 0, r: 150, stage: 0, phase: 'wait', t: 0, from: null, to: null }); }
function updateZone(dt) {
  if (zone.stage >= STAGES.length) return;
  const st = STAGES[zone.stage]; zone.t += dt;
  if (zone.phase === 'wait') {
    if (zone.t >= st.wait) {
      zone.phase = 'shrink'; zone.t = 0; zone.from = { cx: zone.cx, cz: zone.cz, r: zone.r };
      const a = R(0, 6.28), m = Math.max(0, zone.r - st.r) * R(0.1, 0.7);
      zone.to = { cx: zone.cx + Math.cos(a) * m, cz: zone.cz + Math.sin(a) * m, r: st.r }; say('⚠ Vòng bo đang thu nhỏ!');
    }
  } else {
    const k = Math.min(1, zone.t / st.shrink);
    zone.cx = zone.from.cx + (zone.to.cx - zone.from.cx) * k; zone.cz = zone.from.cz + (zone.to.cz - zone.from.cz) * k; zone.r = zone.from.r + (zone.to.r - zone.from.r) * k;
    if (k >= 1) { zone.stage++; zone.phase = 'wait'; zone.t = 0; }
  }
  const dps = 2 + zone.stage * 1.8;
  for (const e of ents) if (e.alive && e.state === 'ground' && Math.hypot(e.x - zone.cx, e.z - zone.cz) > zone.r) hurt(e, dps * dt, null, false);
}

// ---------- player ----------
const keys = {}; let mouseDown = false, fireEdge = false, spaceEdge = false, sprinting = false, stepT = 0;
const playerCanopy = makeCanopy(0xff8a2a); playerCanopy.visible = false; scene.add(playerCanopy);
function updatePlayer(dt) {
  if (!P.alive) return;
  if (P.state === 'plane') {
    P.x = plane.x; P.y = plane.y; P.z = plane.z; P.vx = plane.vx; P.vz = 0;
    if (spaceEdge || plane.x > 115) { P.state = 'fall'; P.y -= 3; P.vx = plane.vx * .7; P.vy = 0; say('Nhảy! Nhìn các cột sáng để chọn nơi hạ cánh', 4500); sound('whoosh', P.x, P.z); shake = .6; }
    spaceEdge = false; return;
  }
  const fx = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), sx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), len = Math.hypot(fx, sx) || 1;
  const s = Math.sin(yaw), c = Math.cos(yaw), wx = (-s * fx + c * sx) / len, wz = (-c * fx - s * sx) / len;
  P.yaw = yaw;
  if (P.state !== 'ground') {
    airControl(P, wx, wz, dt, spaceEdge); step(P, dt, true);
    if (P.ground) { P.state = 'ground'; puff(P.x, P.y + .1, P.z, { n: 12, col: 0xbbb4a0, size: 1, spd: 2.5, life: .8, grow: 2.5 }); shake = .4; say('Đã đáp xuống! Tìm súng theo các cột sáng', 3500); }
    playerCanopy.visible = P.state === 'chute'; playerCanopy.position.set(P.x, P.y + 4.4, P.z);
  } else {
    sprinting = !!keys.ShiftLeft && fx > 0 && !ads;
    const speed = ads ? 3.2 : sprinting ? 9 : 6, k = Math.min(1, dt * (P.ground ? 12 : 1.5));
    P.vx += (wx * speed - P.vx) * k; P.vz += (wz * speed - P.vz) * k;
    if (spaceEdge && P.ground) P.vy = 7.2;
    step(P, dt, false);
    const sp = Math.hypot(P.vx, P.vz);
    if (P.ground && sp > 1) { P.phase += sp * dt * 1.5; stepT -= dt * sp; if (stepT <= 0) { stepT = 3.2; sound('step', P.x, P.z); } }
  }
  spaceEdge = false;
}
let reloadAnim = 0;
function updateWeapon(dt) {
  if (!P.alive || P.state !== 'ground') { gunGroup.visible = false; return; }
  const w = curW();
  fireCd -= dt; kick = Math.max(0, kick - dt * 9); flashT -= dt;
  if (flashT <= 0) { flashSprite.visible = false; muzzleLight.intensity = 0; }
  if (w) {
    const d = w.def;
    if (reloadT > 0) { reloadT -= dt; if (reloadT <= 0) { const take = Math.min(d.mag - w.mag, w.res); w.mag += take; w.res -= take; reloadT = 0; updateAmmo(); updateInv(); sound('click', P.x, P.z); } }
    if (mouseDown && fireCd <= 0 && reloadT <= 0 && (d.auto || fireEdge)) { if (w.mag > 0) playerFire(); else startReload(); }
  }
  fireEdge = false;
  const scoped = !!w && ads && w.def.id === 'sniper' && camera.fov < 30;
  const sp = Math.hypot(P.vx, P.vz), bob = Math.sin(P.phase * 1.3) * Math.min(1, sp / 6);
  reloadAnim += ((reloadT > 0 ? 1 : 0) - reloadAnim) * Math.min(1, dt * 10);
  gunGroup.position.set((ads ? 0 : 0.16) + bob * 0.012, (ads ? -0.12 : -0.17) + Math.abs(bob) * 0.012 - reloadAnim * 0.18, -0.35 + kick * 0.07);
  gunGroup.rotation.set(kick * 0.06 + reloadAnim * 0.6, 0, reloadAnim * 0.4);
  gunGroup.visible = !scoped;
  setUI({ scoped, hasWeapon: !!w, spread: 4 + (sp > 1 ? 8 : 0) + kick * 8 + (ads ? -3 : 0), ads });
}

// ---------- HUD ----------
let mctx = null, miniBg = null;
function buildMiniBg() {
  miniBg = document.createElement('canvas'); miniBg.width = miniBg.height = 200; const c = miniBg.getContext('2d');
  c.fillStyle = '#3d6e34'; c.fillRect(0, 0, 200, 200); c.fillStyle = '#8c8c82'; c.fillRect(40, 84, 120, 36); c.fillStyle = '#44444a'; c.fillRect(0, 170, 200, 12);
  for (const b of boxes) { if (b.y1 < 1.2 || (b.y1 - b.y0 < 1.5 && b.y1 > 1.5)) continue; c.fillStyle = b.y1 > 3 ? '#d9c9a8' : '#777'; c.fillRect(b.x0 + 100, b.z0 + 100, Math.max(1, b.x1 - b.x0), Math.max(1, b.z1 - b.z0)); }
}
function drawMini() {
  if (!mctx) return;
  mctx.clearRect(0, 0, 170, 170); mctx.save(); mctx.beginPath(); mctx.arc(85, 85, 85, 0, 7); mctx.clip();
  mctx.drawImage(miniBg, 0, 0, 170, 170); const s = 0.85;
  for (const l of loots) { mctx.fillStyle = '#' + RAR[l.rar].col.toString(16).padStart(6, '0'); mctx.fillRect((l.x + 100) * s - 1.5, (l.z + 100) * s - 1.5, 3, 3); }
  mctx.strokeStyle = '#fff'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc((zone.cx + 100) * s, (zone.cz + 100) * s, zone.r * s, 0, 7); mctx.stroke();
  if (zone.phase === 'wait' && zone.stage < STAGES.length) { mctx.strokeStyle = '#4af'; mctx.lineWidth = 1; mctx.beginPath(); mctx.arc((zone.cx + 100) * s, (zone.cz + 100) * s, STAGES[zone.stage].r * s, 0, 7); mctx.stroke(); }
  mctx.save(); mctx.translate((P.x + 100) * s, (P.z + 100) * s); mctx.rotate(-yaw); mctx.fillStyle = '#ff3'; mctx.strokeStyle = '#000'; mctx.beginPath(); mctx.moveTo(0, -7); mctx.lineTo(5, 6); mctx.lineTo(-5, 6); mctx.closePath(); mctx.fill(); mctx.stroke(); mctx.restore();
  mctx.restore();
}
function updateHUD() {
  const alive = ents.filter(e => e.alive).length; let zt = '';
  if (zone.stage < STAGES.length) { const st = STAGES[zone.stage], left = Math.max(0, Math.ceil((zone.phase === 'wait' ? st.wait : st.shrink) - zone.t)); zt = (zone.phase === 'wait' ? 'Bo thu sau ' : 'Đang thu bo ') + left + 's'; }
  setUI({
    hp: Math.max(0, Math.ceil(P.hp)), kills: P.kills, alive, zoneText: zt, phase: P.state, alt: Math.max(0, Math.round(P.y)), yaw,
    outside: P.state === 'ground' && P.alive && Math.hypot(P.x - zone.cx, P.z - zone.cz) > zone.r
  });
}
let wctx = null;
function drawWind() {
  if (!wctx) return;
  const w = innerWidth, h = innerHeight; wctx.clearRect(0, 0, w, h);
  if (!P || !P.alive || P.state !== 'fall') return;
  const k = clamp(-P.vy / 48, 0, 1); wctx.strokeStyle = `rgba(255,255,255,${.35 * k})`; wctx.lineWidth = 1.5;
  for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, r0 = R(.25, .6) * h, r1 = r0 + R(.1, .35) * h * k; wctx.beginPath(); wctx.moveTo(w / 2 + Math.cos(a) * r0 * 1.3, h / 2 + Math.sin(a) * r0); wctx.lineTo(w / 2 + Math.cos(a) * r1 * 1.3, h / 2 + Math.sin(a) * r1); wctx.stroke(); }
}

// ---------- game flow ----------
let playing = false, started = false, last = performance.now(), gtime = 0;
function resetGame() {
  for (const e of ents) if (e.mesh) scene.remove(e.mesh);
  for (const l of loots) scene.remove(l.holder); loots = [];
  ents.length = 0; over = false;
  plane.x = -150; plane.z = R(-35, 35); plane.t = 0;
  P = newEnt(true, 'Bạn'); P.state = 'plane'; P.x = plane.x; P.y = plane.y; P.z = plane.z; P.vx = plane.vx;
  yaw = -Math.PI / 2 + 0.5; pitch = -0.35; cur = 0; slots = [null, null, null]; reloadT = 0;
  ents.push(P);
  for (let i = 0; i < BOTS; i++) ents.push(spawnBot(i));
  resetZone(); spawnPickups(); spawnAllLoot(); buildGun(); updateAmmo(); updateInv();
  setUI({ feed: [], msg: null, banner: null, scoped: false, nums: [], prompt: null, result: null }); dnums.length = 0; promptLoot = null;
  camera.fov = 75; camera.updateProjectionMatrix(); gtime = 0; shake = 0;
  say('Bạn đang ở trên máy bay – nhìn xuống & nhảy khi sẵn sàng', 5000);
}
function endGame(won, rank) {
  over = true;
  setTimeout(() => {
    playing = false; started = false;
    if (document.exitPointerLock) document.exitPointerLock();
    setUI({ screen: 'over', result: { won, rank, kills: P.kills } }); flushUI(true);
  }, won ? 1500 : 2200);
}
function lock() { const c = renderer.domElement; if (c.requestPointerLock) { try { const p = c.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { } } }
function debugGround() {
  P.state = 'ground'; P.x = 4; P.z = -10; P.y = 0; P.vy = 0; yaw = 0.15; pitch = -0.05; gtime = 30; { const m = location.search.match(/yaw=([0-9.-]+)/); if (m) yaw = +m[1]; }
  slots[0] = { def: WDEF.ar, rar: 3, mag: 30, res: 90 }; slots[1] = { def: WDEF.sniper, rar: 4, mag: 5, res: 15 }; cur = 0; buildGun(); updateAmmo(); updateInv();
  for (const e of ents) if (!e.isPlayer) { e.state = 'ground'; e.mesh.visible = true; e.x = R(-20, 20); e.z = R(-6, 14); e.y = 0; if (Math.random() < .6) botEquip(e, WDEF.ar, 1); }
}
export function startMatch() {
  initAudio(); if (!started) { resetGame(); started = true; if (/[?&]ground/.test(location.search)) debugGround(); }
  playing = true; last = performance.now(); setUI({ screen: 'playing' }); flushUI(true); lock();
}
export function resumeMatch() { playing = true; last = performance.now(); setUI({ screen: 'playing' }); flushUI(true); lock(); }
export function leaveToMenu() { playing = false; started = false; if (document.exitPointerLock) document.exitPointerLock(); setUI({ screen: 'menu' }); flushUI(true); }
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && playing && !over && !AUTO) { playing = false; setUI({ screen: 'paused' }); flushUI(true); }
});
addEventListener('keydown', e => {
  if (!playing) return;
  if (!keys[e.code]) {
    if (e.code === 'Space') spaceEdge = true;
    if (e.code === 'KeyR') startReload();
    if (e.code === 'KeyE') tryPickup();
    if (e.code === 'Digit1') switchWeapon(0); if (e.code === 'Digit2') switchWeapon(1); if (e.code === 'Digit3') switchWeapon(2);
  }
  keys[e.code] = true; if (e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('mousedown', e => { if (!playing) return; if (e.button === 0) { mouseDown = true; fireEdge = true; } if (e.button === 2) ads = true; });
addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; if (e.button === 2) ads = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => {
  if (!playing || !document.pointerLockElement) return;
  const sens = 0.0022 * settings.sens * (camera.fov / 75); yaw -= e.movementX * sens; pitch = clamp(pitch - e.movementY * sens, -1.5, 1.5);
});

const _v = new THREE.Vector3();
function updateCamera(dt, now) {
  let wf = settings.fov;
  if (!P) return;
  if (P.state === 'plane') {
    const cp = Math.cos(pitch);
    camera.position.set(P.x + Math.sin(yaw) * cp * 22, P.y - Math.sin(pitch) * 22 + 3, P.z + Math.cos(yaw) * cp * 22);
    camera.rotation.set(pitch, yaw, 0);
  } else {
    const eye = P.alive ? 1.65 : 5;
    let ox = 0, oy = 0;
    if (shake > 0.01) { ox = R(-1, 1) * shake * 0.03; oy = R(-1, 1) * shake * 0.03; }
    const bob = P.alive && P.state === 'ground' ? Math.sin(P.phase * 2.6) * Math.min(1, Math.hypot(P.vx, P.vz) / 6) * 0.035 : 0;
    camera.position.set(P.x + ox, P.y + eye + bob + oy, P.z);
    camera.rotation.set(P.alive ? pitch : -0.5, yaw, P.alive ? clamp(-(keys.KeyD ? 1 : 0) + (keys.KeyA ? 1 : 0), -1, 1) * 0.012 * Math.min(1, Math.hypot(P.vx, P.vz) / 6) + ox : 0);
    if (P.state === 'fall') wf = 92 + 8 * clamp(-P.vy / 48, 0, 1); else if (P.state === 'chute') wf = 80;
    else if (P.alive) { const w = curW(); wf = ads && w ? w.def.fov : sprinting ? settings.fov + 7 : settings.fov; }
  }
  shake = Math.max(0, shake - dt * 3);
  camera.fov += (wf - camera.fov) * Math.min(1, dt * (ads ? 14 : 8)); camera.updateProjectionMatrix();
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  clouds.forEach((c, i) => { c.position.x += dt * 1.2; if (c.position.x > 320) c.position.x = -320; });
  if (started && P) {
    if (playing) {
      gtime += dt;
      if (gtime < 14) { plane.x += plane.vx * dt; } else plane.x += plane.vx * dt;
      plane.mesh.position.set(plane.x, plane.y, plane.z); plane.mesh.visible = plane.x < 260;
      updatePlayer(dt); updateWeapon(dt);
      for (const e of ents) if (!e.isPlayer && e.alive) botUpdate(e, dt);
      if (P.state === 'ground' || gtime > 20) updateZone(dt);
      updatePickups(dt, gtime); updateLoot(dt, gtime); updateFx(dt);
      for (const e of ents) if (!e.isPlayer) {
        animHuman(e, dt);
        if (!e.alive && e.deadT !== undefined) { e.deadT -= dt; if (e.deadT <= 0 && e.mesh) { scene.remove(e.mesh); e.mesh = null; } }
      }
      ring.scale.set(zone.r, 1, zone.r); ring.position.set(zone.cx, 45, zone.cz); ringTex.offset.y -= dt * 0.25; ringTex.offset.x += dt * 0.02;
      updateHUD(); drawMini(); drawWind();
      if (windG && ac) windG.gain.value += (((P.state === 'fall' ? clamp(-P.vy / 48, 0, 1) * 0.28 : P.state === 'chute' ? 0.05 : 0)) - windG.gain.value) * Math.min(1, dt * 4);
    }
    updateCamera(dt, now);
    // damage numbers
    if (dnums.length || ui.s.nums.length) {
      const arr = [];
      for (let i = dnums.length - 1; i >= 0; i--) {
        const n = dnums[i]; n.t += dt; if (n.t > 0.9) { dnums.splice(i, 1); continue; }
        _v.set(n.x, n.y + n.t * 1.2, n.z).project(camera);
        if (_v.z > 1) continue;
        arr.push({ id: n.id, left: (_v.x * .5 + .5) * innerWidth, top: (-_v.y * .5 + .5) * innerHeight, o: 1 - n.t / .9, head: n.head, v: n.v });
      }
      setUI({ nums: arr });
    }
  } else {
    camera.position.set(Math.sin(t / 9) * 85, 38, Math.cos(t / 9) * 85); camera.lookAt(0, 4, 0);
    plane.mesh.position.set(-200 + (t * 20) % 400, 110, -140);
  }
  // follow-light & sky
  const fx = Math.round(camera.position.x / 4) * 4, fz = Math.round(camera.position.z / 4) * 4;
  sun.target.position.set(fx, 0, fz); sun.position.set(fx + SUN_OFF.x, SUN_OFF.y, fz + SUN_OFF.z);
  sky.position.copy(camera.position);
  if (composer) composer.render(); else renderer.render(scene, camera);
  uiAcc += dt; if (uiAcc > 0.033) { uiAcc = 0; flushUI(); }
}

let mounted = false;
export function mountGame(container) {
  if (mounted) return; mounted = true;
  container.appendChild(renderer.domElement); renderer.domElement.style.display = 'block';
  setTimeout(() => {
    setupPost(); buildWorld(); buildMiniBg(); applySettings({});
    setUI({ screen: 'menu' }); flushUI(true);
    last = performance.now(); requestAnimationFrame(frame);
    if (AUTO) startMatch();
  }, 60);
}

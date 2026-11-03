import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SkeletonUtils } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GammaCorrectionShader } from 'three/examples/jsm/shaders/GammaCorrectionShader.js';
import { BufferGeometryUtils } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { socket, authState } from '../network.js';
import { MAP, SEA, TOWNS, ROAD_W, SCHOOL_Y, rng, terrainHeight, groundHeight, terrainNormal, roadDistance, ROADS } from './terrain.js';
import { createWorld } from './world.js';
import { createAudio } from './audio.js';
// ====================== SCHOOL ROYALE – ENGINE ======================

// ---------- UI store (React subscribes to this) ----------
export const settings = { sens: 1, fov: 75, bloom: true, shadows: true, volume: 1, quality: 'high' };
// phones start on the light preset (saved settings still win)
if (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches) Object.assign(settings, { quality: 'low', bloom: false });
try { Object.assign(settings, JSON.parse(localStorage.getItem('sr-settings') || '{}')); } catch (e) { }
const ui = {
  s: {
    screen: 'menu', result: null, hp: 100, kills: 0, alive: 20, phase: 'plane', alt: 0, zoneText: '', outside: false,
    weapon: null, slots: [null, null, null], cur: 0, prompt: null, msg: null, banner: null, feed: [], flash: null, hit: null,
    scoped: false, spread: 6, hasWeapon: false, nums: [], settings: { ...settings }, yaw: 0, ads: false,
    helmet: 0, vest: 0, backpack: 1, meds: { bandage: 5, firstaid: 2, medkit: 1, energy: 2 },
    scope: 'x1', availableScopes: ['x1'], bagWeight: 75, maxCap: 180
  }, subs: new Set(), dirty: false
};
let uid = 0, uiAcc = 0;
// only mark dirty on real changes so React doesn't re-render the HUD every flush
function setUI(p) { for (const k in p) if (ui.s[k] !== p[k]) { ui.s[k] = p[k]; ui.dirty = true; } }
function flushUI(force) { if (ui.dirty || force) { ui.dirty = false; ui.s = { ...ui.s }; ui.subs.forEach(f => f()); } }
export const getUI = () => ui.s;
export const subscribeUI = f => { ui.subs.add(f); return () => ui.subs.delete(f); };
let windCv = null, bigMapCv = null, bmctx = null;
export function attachHud(mini, wind, bigMap) {
  mctx = mini ? mini.getContext('2d') : null; windCv = wind; wctx = wind ? wind.getContext('2d') : null;
  bigMapCv = bigMap || null; bmctx = bigMap ? bigMap.getContext('2d') : null;
  if (wind) { wind.width = innerWidth; wind.height = innerHeight; }
  if (bigMap) { bigMap.width = 600; bigMap.height = 600; }
}
const hexs = c => '#' + c.toString(16).padStart(6, '0');

const R = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const BOTS = 35, RAD = 0.4, G = 22, HALF = MAP, SCHOOL = 100, SY = SCHOOL_Y;
const AUTO = typeof location !== 'undefined' && /[?&]auto/.test(location.search);

// ---------- renderer / scene ----------
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcde3f5, 400, 2600);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.08, 9000);
camera.rotation.order = 'YXZ';
scene.add(camera);
// log depth: 8km view distance without z-fighting on roads/decals
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', logarithmicDepthBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.info.autoReset = false; // composer renders several passes; count the whole frame
renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoft costs ~2x for little visible gain

const ambient = new THREE.AmbientLight(0xdde8f5, 0.12);
scene.add(ambient);
const hemi = new THREE.HemisphereLight(0xc8e4ff, 0x5a6a4a, 0.4);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfffaea, 1.25);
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
// composer (render target + bloom + gamma pass) only when bloom is on; otherwise draw straight to the screen
const usePost = () => !!composer && settings.bloom;
const FOG_SRGB = new THREE.Color(0xcde3f5);
// fog is mixed in after encoding; through the linear composer target it must be linear too, or the far haze won't match the sky
function syncFog() { scene.fog.color.copy(FOG_SRGB); if (usePost()) scene.fog.color.convertSRGBToLinear(); }

// ---------- dynamic resolution: keep ~55-60fps by trading pixels for frame time ----------
let prMax = 1, prCur = 1, dynT = 0, dynN = 0, dynSum = 0;
function setPR(pr) {
  prCur = pr; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
  if (composer) { composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); }
}
function dynamicResolution(frameDt) {
  if (frameDt > 0.25) return; // tab switch / load hitch
  dynSum += frameDt; dynN++; dynT += frameDt;
  if (dynT < 1) return;
  const avg = dynSum / dynN * 1000; dynT = dynSum = dynN = 0;
  if (avg > 20 && prCur > 0.5) setPR(Math.max(0.5, +(prCur * 0.85).toFixed(2)));
  else if (avg < 17.5 && prCur < prMax) setPR(Math.min(prMax, +(prCur * 1.08).toFixed(2)));
}
export function applySettings(p) {
  Object.assign(settings, p);
  audio.setVolume(settings.volume);
  if (world) world.setQuality(settings.quality);
  sun.shadow.mapSize.setScalar(settings.quality === 'high' ? 2048 : 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  if (bloom) bloom.enabled = settings.bloom;
  sun.castShadow = settings.shadows && settings.quality !== 'low';
  syncFog();
  prMax = settings.quality === 'low' ? 0.85 : settings.quality === 'med' ? 1 : Math.min(devicePixelRatio, 1.5);
  setPR(prMax);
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
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).convertSRGBToLinear(), map: tex ? TEX[tex] : null, roughness: tex === 'metal' ? 0.35 : 0.85, metalness: tex === 'metal' ? 0.7 : 0.04 });
  return matCache[k] = m;
}

function pbrMat({ col, roughness = 0.5, metalness = 0.2, emissive = 0x000000, emissiveIntensity = 0 }) {
  const k = `pbr_${col}_${roughness}_${metalness}_${emissive}_${emissiveIntensity}`;
  if (matCache[k]) return matCache[k];
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(col).convertSRGBToLinear(),
    roughness,
    metalness,
    emissive: new THREE.Color(emissive).convertSRGBToLinear(),
    emissiveIntensity
  });
  return matCache[k] = m;
}

// ---------- GLTF Assets Management ----------
const gltfLoader = new GLTFLoader();
const ASSETS = { soldier: null, gun: null, helmet: null, ready: false };
function loadAllAssets() {
  const p1 = new Promise(resolve => {
    gltfLoader.load('/models/Soldier.glb', gltf => {
      ASSETS.soldier = gltf;
      resolve();
    }, undefined, () => resolve());
  });
  const p2 = new Promise(resolve => {
    gltfLoader.load('/models/Gun.glb', gltf => {
      ASSETS.gun = gltf;
      resolve();
    }, undefined, () => resolve());
  });
  const p3 = new Promise(resolve => {
    gltfLoader.load('/models/Helmet.glb', gltf => {
      ASSETS.helmet = gltf;
      resolve();
    }, undefined, () => resolve());
  });
  return Promise.all([p1, p2, p3]).then(() => {
    ASSETS.ready = true;
    upgradeBots();
  });
}

// ---------- sky ----------
const sunDir = SUN_OFF.clone().normalize();
const sky = new THREE.Mesh(new THREE.SphereGeometry(2800, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sunDir: { value: sunDir } },
  vertexShader: 'varying vec3 vP; void main(){vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 vP; uniform vec3 sunDir; void main(){
    vec3 d=normalize(vP); float h=clamp(d.y,0.,1.);
    vec3 hor=vec3(.82,.91,.98), top=vec3(.16,.42,.86);
    vec3 c=mix(hor,top,pow(h,.5));
    float s=max(dot(d,sunDir),0.);
    c+=vec3(1.,.85,.6)*pow(s,48.)*.3; c+=vec3(1.,.95,.8)*pow(s,2500.)*6.;
    if(d.y<0.) c=vec3(.80,.89,.96);
    c=pow(c,vec3(2.2));
    gl_FragColor=vec4(c,1.); gl_FragColor=linearToOutputTexel(gl_FragColor);}`
}));
sky.renderOrder = -10; scene.add(sky);
// image-based lighting: prefiltered sky/ground environment so PBR metal, glass and paint reflect a real sky
function buildEnvironment() {
  try {
    // equirectangular sky → ground gradient painted on a canvas
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#3c78d8'); gr.addColorStop(0.42, '#bcd8f0'); gr.addColorStop(0.5, '#dfe9f2'); gr.addColorStop(0.53, '#7a7c62'); gr.addColorStop(1, '#4a4a38');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    const sg = g.createRadialGradient(64, 30, 0, 64, 30, 22); sg.addColorStop(0, 'rgba(255,250,230,1)'); sg.addColorStop(1, 'rgba(255,250,230,0)');
    g.fillStyle = sg; g.fillRect(30, 0, 70, 60);
    const tex = new THREE.CanvasTexture(c); tex.mapping = THREE.EquirectangularReflectionMapping; tex.encoding = THREE.sRGBEncoding;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(tex).texture;
    pm.dispose(); tex.dispose();
  } catch (e) { console.warn('env map off', e); }
}
const clouds = [];
{
  const ct = canvasTex(128, (g, s) => {
    for (let i = 0; i < 26; i++) { const x = s * (.2 + Math.random() * .6), y = s * (.35 + Math.random() * .3), r = s * R(.12, .26); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); }
  });
  ct.wrapS = ct.wrapT = THREE.ClampToEdgeWrapping;
  for (let i = 0; i < 80; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, color: 0xe8eef5, transparent: true, opacity: R(.55, .9), depthWrite: false }));
    const sz = R(350, 800); sp.scale.set(sz, sz * .45, 1);
    sp.position.set(R(-4600, 4600), R(750, 1100), R(-4600, 4600)); scene.add(sp); clouds.push(sp);
  }
}

// ---------- world building (batched boxes) ----------
const boxes = [], buildingRects = [], batches = [], vehicles = [];
let world = null;
let currentVehicle = null;
// BY: base height of the site being built (towns sit on terrain plateaus); BATCH: per-site batching so far sites get culled
let BY = 0, BATCH = '';
function addBox(x0, z0, x1, z1, y0, y1, col, solid = true, tex = null) {
  y0 += BY; y1 += BY;
  const w = x1 - x0, d = z1 - z0, h = y1 - y0;
  if (w <= 0 || d <= 0 || h <= 0) return;
  const g = new THREE.BoxGeometry(w, h, d);
  if (tex) {
    const uv = g.attributes.uv, tile = TILE[tex] || 2, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
  }
  g.translate(x0 + w / 2, y0 + h / 2, z0 + d / 2);
  // one batch per site & texture; colour travels as a vertex attribute (few draw calls)
  const k = BATCH + '|' + (col === 'glass' ? 'glass' : tex);
  g.userData.col = col;
  (batches[k] || (batches[k] = { col: col === 'glass' ? 'glass' : null, tex, geos: [] })).geos.push(g);
  if (solid) addCollider({ x0, x1, y0, y1, z0, z1 });
}
function addCollider(b) { boxes.push(b); gridAdd(b); }
function flushBatches() {
  for (const k in batches) {
    const b = batches[k]; let vc = 0, ic = 0;
    for (const g of b.geos) { vc += g.attributes.position.count; ic += g.index.count; }
    const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2), col = new Float32Array(vc * 3), idx = new Uint32Array(ic);
    let vo = 0, io = 0;
    for (const g of b.geos) {
      pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3); uv.set(g.attributes.uv.array, vo * 2);
      if (g.userData.col !== 'glass') { _bc.set(g.userData.col).convertSRGBToLinear(); for (let i = 0; i < g.attributes.position.count; i++) _bc.toArray(col, (vo + i) * 3); }
      for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.array[i] + vo;
      vo += g.attributes.position.count; io += g.index.count; g.dispose();
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); mg.setIndex(new THREE.BufferAttribute(idx, 1));
    if (b.col !== 'glass') mg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    mg.computeBoundingSphere();
    const m = new THREE.Mesh(mg, b.col === 'glass' ? glassMat : vmat(b.tex)); m.castShadow = b.col !== 'glass'; m.receiveShadow = true; scene.add(m);
    farMeshes.push(m);
    delete batches[k];
  }
}
const _bc = new THREE.Color(), vmats = {};
function vmat(tex) {
  return vmats[tex] || (vmats[tex] = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex ? TEX[tex] : null, roughness: tex === 'metal' ? 0.35 : 0.85, metalness: tex === 'metal' ? 0.7 : 0.04 }));
}
// site batches far from the camera are hidden (fog covers them anyway)
const farMeshes = [];
let farT = 0;
function cullFar(dt) {
  if ((farT -= dt) > 0) return; farT = 0.3;
  const c = camera.position, lim = 2600 + Math.max(0, c.y - terrainHeight(c.x, c.z) - 100) * 2.2;
  for (const m of farMeshes) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - c.x, s.center.z - c.z) - s.radius < lim; }
  for (const v of vehicles) v.mesh.visible = Math.hypot(v.x - c.x, v.z - c.z) < 700;
}
const glassMat = new THREE.MeshStandardMaterial({ color: 0x9ec4d8, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.45 });
// pitched roof (visual) over a flat walkable roof; ridge runs along the longer side
function gableRoof(x0, z0, x1, z1, y, col) {
  const o = 0.45, swap = z1 - z0 > x1 - x0, a0 = (swap ? z0 : x0) - o, a1 = (swap ? z1 : x1) + o, b0 = (swap ? x0 : z0) - o, b1 = (swap ? x1 : z1) + o;
  const bm = (b0 + b1) / 2, rh = Math.min(3.2, (b1 - b0) * 0.38), Y = y + BY;
  const P = (a, h, b) => swap ? [b, h, a] : [a, h, b];
  const A = P(a0, Y, b0), B = P(a1, Y, b0), C = P(a1, Y, b1), D = P(a0, Y, b1), Rl = P(a0, Y + rh, bm), Rr = P(a1, Y + rh, bm);
  const tris = [[A, B, Rr], [A, Rr, Rl], [D, C, Rr], [D, Rr, Rl], [A, D, Rl], [B, Rr, C]];
  const pos = [], uv = [], idx = [];
  for (const t of tris) {
    const tt = swap ? [t[0], t[2], t[1]] : t; // axis swap mirrors winding
    for (const v of tt) { pos.push(...v); uv.push((swap ? v[2] : v[0]) / 2, (v[1] - Y + Math.abs((swap ? v[0] : v[2]) - bm)) / 2); }
    idx.push(idx.length, idx.length + 1, idx.length + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const k = BATCH + '|roof';
  g.userData.col = col;
  (batches[k] || (batches[k] = { col: null, tex: 'roof', geos: [] })).geos.push(g);
}
function addPlane(x0, z0, x1, z1, col, y = 0.02, tex = null) {
  y += BY;
  const w = x1 - x0, d = z1 - z0, g = new THREE.PlaneGeometry(w, d);
  if (tex) { const uv = g.attributes.uv, t = TILE[tex] || 2; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / t, uv.getY(i) * d / t); }
  g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); g.userData.col = col;
  const k = BATCH + '|' + tex;
  (batches[k] || (batches[k] = { col: null, tex, geos: [] })).geos.push(g);
}
// collapse a group of coloured meshes into one vertex-coloured mesh (one draw call)
const groupMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.45 });
function mergeGroup(grp) {
  grp.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(grp.matrixWorld).invert(), parts = [];
  grp.traverse(o => {
    if (!o.isMesh) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const c = new THREE.Color().copy(o.material.color || new THREE.Color(1, 1, 1)), a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(n)) g.deleteAttribute(n);
    parts.push(g);
  });
  const m = new THREE.Mesh(BufferGeometryUtils.mergeBufferGeometries(parts), groupMat); m.castShadow = m.receiveShadow = true;
  grp.clear(); grp.add(m);
  return grp;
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
      if (horiz) { addBox(s, f - T / 2 - .05, e, f + T / 2 + .05, o.lo - .08, o.lo + .04, fc, false); addBox(s, f - T / 2 - .05, e, f + T / 2 + .05, o.hi - .04, o.hi + .08, fc, false); addBox(s, f - .025, e, f + .025, o.lo + .04, o.hi - .04, 'glass', false); addBox((s + e) / 2 - .04, f - .06, (s + e) / 2 + .04, f + .06, o.lo, o.hi, fc, false); }
      else { addBox(f - T / 2 - .05, s, f + T / 2 + .05, e, o.lo - .08, o.lo + .04, fc, false); addBox(f - T / 2 - .05, s, f + T / 2 + .05, e, o.hi - .04, o.hi + .08, fc, false); addBox(f - .025, s, f + .025, e, o.lo + .04, o.hi - .04, 'glass', false); addBox(f - .06, (s + e) / 2 - .04, f + .06, (s + e) / 2 + .04, o.lo, o.hi, fc, false); }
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
  addBox(x0 - T / 2, z0 - T / 2, x1 + T / 2, z1 + T / 2, h, h + 0.3, o.gable ? 0xd8d0c0 : roofCol, true, o.gable ? 'wall' : 'roof');
  if (o.gable) gableRoof(x0 - T / 2, z0 - T / 2, x1 + T / 2, z1 + T / 2, h + 0.3, roofCol);
  else {
    addBox(x0 - T / 2 - .1, z0 - T / 2 - .1, x1 + T / 2 + .1, z0 - T / 2, h + .3, h + .7, roofCol, false); // parapet
    addBox(x0 - T / 2 - .1, z1 + T / 2, x1 + T / 2 + .1, z1 + T / 2 + .1, h + .3, h + .7, roofCol, false);
  }
  addPlane(x0, z0, x1, z1, 0xffffff, 0.04, 'floor');
  buildingRects.push([x0 - 3, z0 - 3, x1 + 3, z1 + 3]);
}
function stairs(xw, z0, z1, top, dir, col = 0xbdbdbd) {
  const n = Math.ceil(top / 0.5);
  for (let i = n; i >= 1; i--) { const xa = xw + dir * (n - i), xb = xa + dir; addBox(Math.min(xa, xb), z0, Math.max(xa, xb), z1, 0, top * i / n, col, true, 'tile'); }
}
const desk = (x, z) => { addBox(x - .6, z - .3, x + .6, z + .3, .7, .75, 0xb07a44, true, 'wood'); addBox(x - .55, z - .25, x - .5, z - .2, 0, .7, 0x555555, false); addBox(x + .5, z - .25, x + .55, z - .2, 0, .7, 0x555555, false); addBox(x - .2, z + .35, x + .2, z + .75, .4, .45, 0x3a6ea5, false); };

function buildWorld() {
  // 8km × 8km island: chunked terrain, sea, roads, bridges (see world.js / terrain.js)
  world = createWorld({ scene, mat, TEX });

  // ----- school (on its plateau at SY) -----
  BY = SY; BATCH = 'school';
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
  wall(true, -SCHOOL, -SCHOOL, SCHOOL, OW, [{ c: 0, w: 14, lo: 0, hi: OW }], 0xb0a898, 'brick');
  wall(true, SCHOOL, -SCHOOL, SCHOOL, OW, [{ c: 0, w: 14, lo: 0, hi: OW }], 0xb0a898, 'brick');
  wall(false, -SCHOOL, -SCHOOL, SCHOOL, OW, [], 0xb0a898, 'brick'); wall(false, SCHOOL, -SCHOOL, SCHOOL, OW, [], 0xb0a898, 'brick');
  for (const gx of [-7.5, 7.5]) for (const gz of [-SCHOOL, SCHOOL]) addBox(gx - .6, gz - .6, gx + .6, gz + .6, 0, 4.4, 0xcfc8b8, true, 'brick');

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
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xd8d0b0, emissive: 0x444030, emissiveIntensity: 0.2 });
  for (const [x, z] of [[-40, 0], [40, 14], [-20, 16], [20, 16], [-45, 40], [45, 40], [0, 62], [-60, 18], [-70, -20], [60, -2]]) {
    addBox(x - .08, z - .08, x + .08, z + .08, 0, 5, 0x333333, true, 'metal');
    const l = new THREE.Mesh(new THREE.SphereGeometry(.28, 8, 6), lampMat); l.position.set(x, SY + 5.2, z); scene.add(l);
  }
  // Drivable Vehicles (PUBG UAZ & Dacia Buggy)
  const carCols = [0x2a5ac0, 0xc02a2a, 0x4a7a3a, 0xd0b020, 0x333333];
  const spawnVehicle = (x, z, yaw = 0, col = 0x2a5ac0) => {
    const vg = new THREE.Group();
    // Chassis & Body
    const bodyM = pbrMat({ col, roughness: 0.35, metalness: 0.7 });
    const darkM = pbrMat({ col: 0x1f2326, roughness: 0.5, metalness: 0.5 });
    const wheelM = pbrMat({ col: 0x141414, roughness: 0.8, metalness: 0.1 });
    const glassM = pbrMat({ col: 0x153550, roughness: 0.05, metalness: 0.8, transparent: true, opacity: 0.75 });
    
    // Lower body
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.7, 4.2), bodyM);
    b1.position.y = 0.65; b1.castShadow = true; vg.add(b1);
    // Cabin & Roof
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.8, 2.2), glassM);
    b2.position.set(0, 1.35, -0.2); b2.castShadow = true; vg.add(b2);
    // Roof top
    const b3 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 2.3), bodyM);
    b3.position.set(0, 1.76, -0.2); vg.add(b3);
    // Bumpers
    const fbumper = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.25, 0.3), darkM);
    fbumper.position.set(0, 0.45, -2.15); vg.add(fbumper);
    // Headlights
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff8d0 });
    const hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.1), hlMat); hl1.position.set(-0.65, 0.65, -2.12);
    const hl2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.1), hlMat); hl2.position.set(0.65, 0.65, -2.12);
    vg.add(hl1, hl2);

    // 4 Wheels
    for (const [wx, wz] of [[-1.05, -1.3], [1.05, -1.3], [-1.05, 1.3], [1.05, 1.3]]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 16), wheelM);
      wh.rotation.z = Math.PI / 2; wh.position.set(wx, 0.42, wz); wh.castShadow = true; vg.add(wh);
    }

    mergeGroup(vg);
    const y = groundAt(x, z, terrainHeight(x, z) + 2);
    vg.position.set(x, y, z);
    vg.rotation.y = yaw;
    scene.add(vg);

    const veh = {
      mesh: vg,
      x, y, z,
      vx: 0, vz: 0,
      yaw,
      speed: 0,
      steer: 0,
      driver: null,
      col
    };
    vehicles.push(veh);
    return veh;
  };

  // Spawn drivable vehicles in the school (towns get their own in buildTown)
  spawnVehicle(55, -25, Math.PI / 2, 0x2a5ac0);
  spawnVehicle(15, 68, 0, 0xc02a2a);
  spawnVehicle(-75, 75, Math.PI / 2, 0x4a7a3a);

  // Static decorated prop cars
  const car = (x, z, alongX, col) => {
    spawnVehicle(x, z, alongX ? Math.PI / 2 : 0, col);
  };
  let ci = 0;
  for (let x = 48; x <= 88; x += 7) { car(x, -36, false, carCols[ci++ % 6]); car(x, -18, false, carCols[ci++ % 6]); }
  for (const x of [-80, -50, 10, 40, 75]) car(x, 72.5, true, carCols[ci++ % 6]);
  BY = 0; BATCH = '';

  // ----- towns -----
  TOWNS.forEach((t, i) => { if (t.style !== 'school') buildTown(t, rng(9000 + i * 17), spawnVehicle); });
  buildRural(spawnVehicle);
  flushBatches();

  // ----- forests & rocks: skip the school compound, buildings and town plazas -----
  // building footprints hashed in 64m cells: vegetation/grass placement asks this thousands of times
  const rg = new Map(), RC = 64;
  for (const q of buildingRects) for (let j = Math.floor((q[1] - 2) / RC); j <= Math.floor((q[3] + 2) / RC); j++) for (let i = Math.floor((q[0] - 2) / RC); i <= Math.floor((q[2] + 2) / RC); i++) { const k = i * 4096 + j; (rg.get(k) || rg.set(k, []).get(k)).push(q); }
  const nearBuilding = (x, z) => { const c = rg.get(Math.floor(x / RC) * 4096 + Math.floor(z / RC)); return !!c && c.some(q => x > q[0] - 2 && x < q[2] + 2 && z > q[1] - 2 && z < q[3] + 2); };
  world.plant((x, z) => (Math.abs(x) < SCHOOL + 4 && Math.abs(z) < SCHOOL + 4) || nearBuilding(x, z)
    || TOWNS.some(t => Math.abs(x - t.x) < 28 && Math.abs(z - t.z) < 28 && Math.hypot(x - t.x, z - t.z) < 28), addCollider);
}

// ---------- interiors: furniture placed against walls (never blocking doors or tall pieces over windows) ----------
const WOODS = [0x7a5230, 0x8a6240, 0x5e3f24, 0xa07850, 0x6b4a2e], FABRICS = [0x3a5a8a, 0x8a3a3a, 0x4a6a4a, 0x7a6a5a, 0x5a4a7a, 0x9a7a4a], BOOKS = [0x8a2a2a, 0x2a4a8a, 0x2a6a3a, 0xc0a040, 0x5a3a6a, 0xd0d0c0];
// item: { w, d, hgt, tall, parts: [[u0, u1, v0, v1, y0, y1, col, tex]] } – u along the wall, v away from it
function furnItems(kind, R2) {
  const wood = R2.pick(WOODS), fab = R2.pick(FABRICS), I = {};
  I.bed = { w: 1.5, d: 2.1, hgt: .62, parts: [[0, 1.5, 0, 2.1, 0, .42, wood, 'wood'], [.05, 1.45, .05, 2.05, .42, .62, 0xe8e4dc], [.04, 1.46, .8, 2.08, .58, .66, fab], [.25, 1.25, .12, .5, .6, .75, 0xf4f2ee], [0, 1.5, 0, .08, .42, 1.15, wood, 'wood']] };
  I.wardrobe = { w: 1.3, d: .6, hgt: 2.05, tall: true, parts: [[0, 1.3, 0, .6, 0, 2.05, wood, 'wood'], [.64, .66, .6, .62, .1, 1.95, 0x2a1a10], [.55, .6, .6, .66, .95, 1.15, 0xc0b090], [.7, .75, .6, .66, .95, 1.15, 0xc0b090]] };
  I.shelf = { w: 1.1, d: .35, hgt: 1.9, tall: true, parts: [[0, 1.1, 0, .04, 0, 1.9, wood, 'wood'], [0, .04, 0, .35, 0, 1.9, wood, 'wood'], [1.06, 1.1, 0, .35, 0, 1.9, wood, 'wood'], [0, 1.1, 0, .35, 1.86, 1.9, wood, 'wood'],
    ...[0.02, .48, .94, 1.4].flatMap((y, i) => [[.04, 1.06, .04, .35, y, y + .03, wood, 'wood'], ...[0, 1, 2, 3, 4, 5].map(k => [.08 + k * .16, .2 + k * .16, .06, .3, y + .03, y + .03 + .26 + ((k + i) % 3) * .04, BOOKS[(k + i * 2) % BOOKS.length]])])] };
  I.sofa = { w: 2.0, d: .85, hgt: .95, parts: [[0, 2, 0, .85, 0, .42, fab], [0, 2, 0, .22, .42, .95, fab], [0, .18, 0, .85, .42, .65, fab], [1.82, 2, 0, .85, .42, .65, fab], [.25, .95, .25, .8, .42, .5, 0xe8e0d0], [1.05, 1.75, .25, .8, .42, .5, 0xe8e0d0]] };
  I.tv = { w: 1.4, d: .45, hgt: 1.25, parts: [[0, 1.4, 0, .45, 0, .5, wood, 'wood'], [.1, 1.3, .15, .2, .55, 1.25, 0x0a0a0c], [.6, .8, .15, .3, .5, .56, 0x222222]] };
  I.kitchen = { w: 2.4, d: .62, hgt: .93, tall: true, parts: [[0, 2.4, 0, .62, 0, .88, 0xe8e4dc], [0, 2.4, 0, .64, .88, .93, 0x3a3a3c], [.9, 1.4, .15, .5, .93, .95, 0x9aa0a6], [0, 2.4, 0, .35, 1.45, 2.1, wood, 'wood'], [1.7, 2.2, .1, .5, .93, .97, 0x222222]] };
  I.fridge = { w: .75, d: .7, hgt: 1.85, tall: true, parts: [[0, .75, 0, .7, 0, 1.85, 0xeeeeee], [.62, .66, .7, .74, .9, 1.6, 0x888888], [0, .75, .69, .71, 1.18, 1.2, 0xaaaaaa]] };
  I.desk = { w: 1.3, d: 1.3, hgt: .76, parts: [[0, 1.3, 0, .65, .72, .76, wood, 'wood'], [0, .06, 0, .06, 0, .72, 0x333333], [1.24, 1.3, 0, .06, 0, .72, 0x333333], [0, .06, .59, .65, 0, .72, 0x333333], [1.24, 1.3, .59, .65, 0, .72, 0x333333],
    [.35, .85, .1, .14, .76, 1.1, 0x111111], [.45, .9, .3, .5, .76, .78, 0x2a2a2a], [.45, .95, .85, 1.3, .42, .47, fab], [.45, .95, 1.25, 1.3, .47, .95, fab]] };
  I.dresser = { w: 1.0, d: .5, hgt: .85, parts: [[0, 1, 0, .5, 0, .85, wood, 'wood'], [.05, .95, .5, .52, .3, .32, 0x2a1a10], [.05, .95, .5, .52, .58, .6, 0x2a1a10], [.3, .45, .1, .25, .85, 1.1, 0xd8d0b0]] };
  I.plant = { w: .5, d: .5, hgt: 1.1, parts: [[.1, .4, .1, .4, 0, .35, 0x8a4a2a], [0, .5, 0, .5, .35, .9, 0x3a6a2a], [.1, .4, .1, .4, .9, 1.15, 0x4a7a32]] };
  I.rack = { w: 3, d: .9, hgt: 2.7, tall: true, parts: [[0, .08, 0, .08, 0, 2.7, 0x2a5a9a], [2.92, 3, 0, .08, 0, 2.7, 0x2a5a9a], [0, .08, .82, .9, 0, 2.7, 0x2a5a9a], [2.92, 3, .82, .9, 0, 2.7, 0x2a5a9a],
    ...[.1, .95, 1.8].flatMap((y, i) => [[0, 3, 0, .9, y, y + .06, 0xd06a2a], [.15, .9, .1, .8, y + .06, y + .66, 0xb08a5a], [1.05, 1.9, .1, .8, y + .06, y + .5 + i * .1, 0xa07a4a], [2.1, 2.85, .1, .8, y + .06, y + .6, 0xb8946a]])] };
  I.barrels = { w: 1.4, d: .7, hgt: .95, parts: [[0, .65, 0, .65, 0, .95, R2.pick([0x2a5a9a, 0x9a2a2a, 0x3a6a3a])], [.72, 1.37, 0, .65, 0, .95, R2.pick([0x2a5a9a, 0x9a2a2a, 0x3a6a3a])], [0, .65, 0, .65, .3, .34, 0x333333], [.72, 1.37, 0, .65, .3, .34, 0x333333]] };
  I.bench = { w: 2.2, d: .8, hgt: .95, parts: [[0, 2.2, 0, .8, .85, .95, 0x6a5a4a, 'wood'], [0, .1, 0, .8, 0, .85, 0x444444], [2.1, 2.2, 0, .8, 0, .85, 0x444444], [.3, .9, .2, .6, .95, 1.15, 0x7a7e82], [1.3, 1.6, .25, .5, .95, 1.3, 0x9a3a2a]] };
  I.machine = { w: 2.4, d: 1.4, hgt: 1.7, tall: true, parts: [[0, 2.4, 0, 1.4, 0, 1.4, 0x6a7a6a], [.2, 2.2, .2, 1.2, 1.4, 1.7, 0x4a5a4a], [1.6, 2.1, 1.4, 1.45, .7, 1.2, 0x1a2a1a], [1.7, 1.8, 1.45, 1.5, 1, 1.05, 0xe0c020]] };
  I.bunk = { w: 1.0, d: 2.0, hgt: 1.9, tall: true, parts: [[0, 1, 0, 2, .3, .5, 0x4a5a3a], [0, 1, 0, 2, 1.4, 1.6, 0x4a5a3a], [.05, .95, .05, 1.95, .5, .62, 0x6a7a5a], [.05, .95, .05, 1.95, 1.6, 1.72, 0x6a7a5a], [0, .06, 0, .06, 0, 1.9, 0x333333], [.94, 1, 0, .06, 0, 1.9, 0x333333], [0, .06, 1.94, 2, 0, 1.9, 0x333333], [.94, 1, 1.94, 2, 0, 1.9, 0x333333]] };
  I.locker = { w: .6, d: .5, hgt: 1.9, tall: true, parts: [[0, .6, 0, .5, 0, 1.9, 0x5a6a5a, 'metal'], [.29, .31, .5, .52, .1, 1.8, 0x2a2a2a], [.4, .46, .5, .55, 1, 1.15, 0xaaaaaa]] };
  I.ammo = { w: 1.2, d: .6, hgt: .9, parts: [[0, 1.2, 0, .6, 0, .42, 0x4a5a30], [.05, 1.15, .05, .55, .42, .84, 0x55653a], [.1, .3, .58, .62, .15, .3, 0xd0c040]] };
  const lists = {
    house: ['bed', 'wardrobe', 'sofa', 'tv', 'kitchen', 'fridge', 'shelf', 'desk', 'dresser', 'plant', 'plant', 'shelf'],
    store: ['shelf', 'shelf', 'shelf', 'kitchen', 'fridge', 'fridge', 'desk', 'plant', 'shelf', 'shelf'],
    warehouse: ['rack', 'rack', 'rack', 'barrels', 'barrels', 'rack', 'bench', 'barrels'],
    factory: ['machine', 'machine', 'bench', 'barrels', 'rack', 'machine', 'barrels', 'bench'],
    barracks: ['bunk', 'bunk', 'locker', 'locker', 'bunk', 'ammo', 'locker', 'bunk', 'ammo', 'desk']
  };
  return (lists[kind] || lists.house).map(k => I[k]);
}
function furnish(x0, z0, x1, z1, h, sides, kind, rand) {
  const R2 = { pick: a => a[Math.floor(rand() * a.length)] }, RR = (a, b) => a + rand() * (b - a);
  const ix0 = x0 + T / 2, ix1 = x1 - T / 2, iz0 = z0 + T / 2, iz1 = z1 - T / 2, used = [];
  const free = (r, g = 0.35) => !used.some(q => r[0] < q[2] + g && r[2] > q[0] - g && r[1] < q[3] + g && r[3] > q[1] - g);
  // keep the approach to every door clear
  for (const sd of ['n', 's', 'w', 'e']) for (const o of sides[sd] || []) if (o.lo === 0) {
    const hw = o.w / 2 + 0.6;
    used.push(sd === 'n' ? [o.c - hw, iz0, o.c + hw, iz0 + 2] : sd === 's' ? [o.c - hw, iz1 - 2, o.c + hw, iz1] : sd === 'w' ? [ix0, o.c - hw, ix0 + 2, o.c + hw] : [ix1 - 2, o.c - hw, ix1, o.c + hw]);
  }
  const rectOf = (sd, u0, u1, v0, v1) => sd === 'n' ? [ix0 + u0, iz0 + v0, ix0 + u1, iz0 + v1] : sd === 's' ? [ix0 + u0, iz1 - v1, ix0 + u1, iz1 - v0] : sd === 'w' ? [ix0 + v0, iz0 + u0, ix0 + v1, iz0 + u1] : [ix1 - v1, iz0 + u0, ix1 - v0, iz0 + u1];
  const build = (parts, map) => { for (const [a0, a1, b0, b1, y0, y1, col, tex] of parts) { const q = map(a0, a1, b0, b1); addBox(q[0], q[1], q[2], q[3], y0, y1, col, false, tex || null); } };
  const collide = (r, hgt) => addCollider({ x0: r[0], z0: r[1], x1: r[2], z1: r[3], y0: BY, y1: BY + hgt });
  // small homes get each piece once; big halls cycle through the list to fill the walls
  const area = (ix1 - ix0) * (iz1 - iz0), items = furnItems(kind, R2), n = Math.min(kind === 'house' ? items.length : 26, Math.max(3, Math.round(area / 13)));
  for (let i = 0; i < n; i++) {
    const it = items[i % items.length];
    for (let t = 0; t < 16; t++) {
      const sd = R2.pick(['n', 's', 'w', 'e']), L = sd === 'n' || sd === 's' ? ix1 - ix0 : iz1 - iz0;
      if (L < it.w + 0.4 || (sd === 'n' || sd === 's' ? iz1 - iz0 : ix1 - ix0) < it.d + 1.4) continue;
      const u = RR(0.1, L - it.w - 0.1), r = rectOf(sd, u, u + it.w, 0.02, it.d);
      if (!free(r)) continue;
      if (it.tall) { const a = (sd === 'n' || sd === 's' ? ix0 : iz0) + u; if ((sides[sd] || []).some(o => o.lo > 0 && a < o.c + o.w / 2 + .1 && a + it.w > o.c - o.w / 2 - .1)) continue; }
      used.push(r); collide(r, it.hgt);
      build(it.parts, (a0, a1, b0, b1) => rectOf(sd, u + a0, u + a1, b0, b1));
      break;
    }
  }
  // middle of the room
  const cx = (ix0 + ix1) / 2, cz = (iz0 + iz1) / 2, wood = R2.pick(WOODS);
  if (kind === 'house' && ix1 - ix0 > 5 && iz1 - iz0 > 4.5) {
    const r = [cx - 1.6, cz - 1.3, cx + 1.6, cz + 1.3];
    if (free(r, 0.2)) {
      used.push(r);
      addPlane(cx - 1.6, cz - 1.25, cx + 1.6, cz + 1.25, R2.pick([0x8a3a3a, 0x3a4a6a, 0x6a5a3a, 0x4a5a4a]), 0.06);
      addBox(cx - .8, cz - .45, cx + .8, cz + .45, .74, .78, wood, false, 'wood'); collide([cx - .8, cz - .45, cx + .8, cz + .45], .78);
      for (const [lx, lz] of [[-.72, -.38], [.72, -.38], [-.72, .38], [.72, .38]]) addBox(cx + lx - .03, cz + lz - .03, cx + lx + .03, cz + lz + .03, 0, .74, wood, false);
      for (const [lx, lz, f] of [[-.4, -.8, 0], [.4, -.8, 0], [-.4, .8, 1], [.4, .8, 1]]) {
        addBox(cx + lx - .2, cz + lz - .2, cx + lx + .2, cz + lz + .2, .42, .46, wood, false, 'wood');
        addBox(cx + lx - .2, cz + lz + (f ? .16 : -.2), cx + lx + .2, cz + lz + (f ? .2 : -.16), .46, .9, wood, false, 'wood');
      }
    }
  } else if (kind === 'warehouse' || kind === 'factory' || kind === 'store') {
    // free-standing pallets / crate stacks / shop aisles in the middle
    let m = Math.max(3, Math.min(14, Math.round(area / 40)));
    for (let k = 0, tries = m * 5; m > 0 && k < tries; k++) {
      const w = kind === 'store' ? 3 : 1.2, d = kind === 'store' ? .7 : 1.2, px = cx + RR(-(ix1 - ix0) / 2.8, (ix1 - ix0) / 2.8), pz = cz + RR(-(iz1 - iz0) / 2.8, (iz1 - iz0) / 2.8), r = [px - w / 2, pz - d / 2, px + w / 2, pz + d / 2];
      if (!free(r, 1.2)) continue;
      used.push(r); m--;
      const hh = kind === 'store' ? 1.5 : RR(1, 2.3);
      addBox(r[0], r[1], r[2], r[3], 0, .14, 0x9a7a4a, false, 'wood');
      addBox(r[0] + .05, r[1] + .05, r[2] - .05, r[3] - .05, .14, hh, kind === 'store' ? 0xd0c8b8 : R2.pick([0xb08a5a, 0xa07a4a, 0x8a6a3a]), false, kind === 'store' ? null : 'wood');
      collide(r, hh);
    }
  }
  // ceiling lamp
  addBox(cx - .25, cz - .25, cx + .25, cz + .25, h - .12, h - .02, 0xfff3d0, false);
}

// ---------- procedural towns ----------
const TOWN_STYLE = {
  town: { n: 28, big: .25, walls: [0xf0e2bf, 0xe6d3b0, 0xf6dcb4, 0xe9cccc, 0xd8e0e8], roofs: [0xb04a3a, 0x3f6e4a, 0x55657a, 0x7a3a5a], tex: 'wall' },
  village: { n: 20, big: .18, walls: [0xf2e6cc, 0xe0cfa8, 0xd9c3a0, 0xeadfcf], roofs: [0x9a4a2a, 0x6a4a3a, 0x8a3a2a], tex: 'wall' },
  farm: { n: 16, big: .4, walls: [0xa0522d, 0xc8a878, 0xe8dcc0], roofs: [0x5a3a2a, 0x7a2a2a], tex: 'wood' },
  factory: { n: 18, big: .8, walls: [0xa8a8a0, 0x8a8a84, 0xb8b0a0], roofs: [0x55595e, 0x6a6e72], tex: 'brick' },
  military: { n: 22, big: .6, walls: [0x9aa080, 0xa8a890, 0x8a9078], roofs: [0x5a6050, 0x4a5040], tex: 'brick' },
  port: { n: 18, big: .5, walls: [0xc0c4c8, 0xa8b0b8, 0xd0c8b8], roofs: [0x3a5a7a, 0x7a3a2a], tex: 'wall' }
};
function roadNear(x0, z0, x1, z1, m) {
  for (let z = z0 - m; z <= z1 + m; z += 4) for (let x = x0 - m; x <= x1 + m; x += 4) if (roadDistance(x, z) < ROAD_W / 2 + 1) return true;
  return false;
}
function buildTown(t, rand, spawnVehicle) {
  const RR = (a, b) => a + rand() * (b - a), pick = a => a[Math.floor(rand() * a.length)], st = TOWN_STYLE[t.style];
  BY = t.h; BATCH = t.name; t.lootSpots = [];
  const placed = [];
  addPlane(t.x - 16, t.z - 16, t.x + 16, t.z + 16, 0xb5b0a5, 0.05, 'tile');
  for (let k = 0, tries = 0; k < st.n && tries < 900; tries++) {
    const big = rand() < st.big, w = Math.round(big ? RR(18, 30) : RR(9, 15)), d = Math.round(big ? RR(14, 22) : RR(8, 12));
    const a = rand() * 6.283, r = RR(24, t.r - 18), x0 = Math.round(t.x + Math.cos(a) * r - w / 2), z0 = Math.round(t.z + Math.sin(a) * r - d / 2), x1 = x0 + w, z1 = z0 + d;
    const xr = big ? x1 + 16 : x1; // big buildings get an outside stair to the roof
    if (placed.some(q => x0 < q[2] + 4 && xr > q[0] - 4 && z0 < q[3] + 4 && z1 > q[1] - 4) || roadNear(x0, z0, xr, z1, 3)) continue;
    placed.push([x0, z0, xr, z1]); k++;
    const h = big ? (t.style === 'factory' ? 8 : 6.5) : 3.6, tex = big && (t.style === 'town' || t.style === 'village') ? 'brick' : st.tex;
    const sides = { n: [], s: [], w: [], e: [] }, doorSide = pick(['n', 's', 'w', 'e']), door2 = rand() < .5 ? pick(['n', 's', 'w', 'e']) : null;
    for (const sd of ['n', 's', 'w', 'e']) {
      const horiz = sd === 'n' || sd === 's', lo = horiz ? x0 : z0, hi = horiz ? x1 : z1, dc = sd === doorSide || sd === door2 ? Math.round(RR(lo + 3, hi - 3)) : null;
      if (dc !== null) sides[sd].push(big ? { c: dc, w: 4.5, lo: 0, hi: 4 } : door(dc));
      if (!big || t.style === 'town') for (let c = lo + 3; c <= hi - 3; c += 5) if (dc === null || Math.abs(c - dc) > 4) sides[sd].push(win(c));
    }
    sides.gable = !big && t.style !== 'military' && t.style !== 'factory';
    building(x0, z0, x1, z1, h, sides, pick(st.walls), pick(st.roofs), tex);
    if (sides.gable && rand() < .5) addBox(x1 - 2.2, z0 + 1.2, x1 - 1.4, z0 + 2, h + .3, h + 3.2, 0x8a6a5a, false, 'brick'); // chimney
    furnish(x0, z0, x1, z1, h, sides, t.style === 'military' ? (big ? 'warehouse' : 'barracks') : t.style === 'factory' ? (big ? 'factory' : 'warehouse') : big ? (t.style === 'town' ? 'store' : 'warehouse') : 'house', rand);
    if (big) stairs(x1 + T / 2, z0 + 1, z0 + 3, h + 0.3, 1);
    t.lootSpots.push([(x0 + x1) / 2, (z0 + z1) / 2, t.h + 2]);
    if (w * d > 150) t.lootSpots.push([RR(x0 + 2, x1 - 2), RR(z0 + 2, z1 - 2), t.h + 2]);
    if (big) t.lootSpots.push([(x0 + x1) / 2, (z0 + z1) / 2, t.h + h + 1.5]);
  }
  // style props
  if (t.style === 'port' || t.style === 'factory') {
    const cols = [0xc0452a, 0x2a6ac0, 0xd9a441, 0x3a9a5a, 0x8a3a8a];
    for (let i = 0; i < 14; i++) {
      const a = rand() * 6.283, r = RR(25, t.r - 20), x = Math.round(t.x + Math.cos(a) * r), z = Math.round(t.z + Math.sin(a) * r), alongX = rand() < .5;
      const [hw, hd] = alongX ? [3, 1.2] : [1.2, 3];
      if (placed.some(q => x + hw > q[0] - 2 && x - hw < q[2] + 2 && z + hd > q[1] - 2 && z - hd < q[3] + 2) || roadNear(x - hw, z - hd, x + hw, z + hd, 1)) continue;
      placed.push([x - hw, z - hd, x + hw, z + hd]);
      const c = pick(cols); addBox(x - hw, z - hd, x + hw, z + hd, 0, 2.6, c, true, 'metal');
      if (rand() < .4) addBox(x - hw, z - hd, x + hw, z + hd, 2.6, 5.2, pick(cols), true, 'metal');
    }
  }
  if (t.style === 'factory') for (let i = 0; i < 3; i++) {
    const x = Math.round(t.x + RR(-60, 60)), z = Math.round(t.z + RR(-60, 60));
    if (placed.some(q => x + 2 > q[0] - 2 && x - 2 < q[2] + 2 && z + 2 > q[1] - 2 && z - 2 < q[3] + 2) || roadNear(x - 2, z - 2, x + 2, z + 2, 1)) continue;
    placed.push([x - 2, z - 2, x + 2, z + 2]); addBox(x - 1.5, z - 1.5, x + 1.5, z + 1.5, 0, 28, 0x9a5a4a, true, 'brick');
  }
  if (t.style === 'military') {
    // perimeter fence with gaps where roads enter
    const F = t.r - 8;
    for (let s = -F; s < F; s += 4) for (const [ax, az, bx, bz] of [[t.x + s, t.z - F, t.x + s + 4, t.z - F + .3], [t.x + s, t.z + F - .3, t.x + s + 4, t.z + F], [t.x - F, t.z + s, t.x - F + .3, t.z + s + 4], [t.x + F - .3, t.z + s, t.x + F, t.z + s + 4]])
      if (!roadNear(ax, az, bx, bz, 4)) addBox(ax, az, bx, bz, 0, 2.6, 0xb0b0a4, true, 'wall');
    for (let i = 0; i < 4; i++) { const x = t.x + (i % 2 ? 1 : -1) * (F - 6), z = t.z + (i < 2 ? 1 : -1) * (F - 6); addBox(x - 2, z - 2, x + 2, z + 2, 0, 6, 0x9aa080, true, 'brick'); addBox(x - 2.4, z - 2.4, x + 2.4, z + 2.4, 6, 6.3, 0x4a5040, true); t.lootSpots.push([x, z, t.h + 7]); }
  }
  if (t.style === 'farm') for (let i = 0; i < 8; i++) {
    const x = Math.round(t.x + RR(-t.r + 20, t.r - 20)), z = Math.round(t.z + RR(-t.r + 20, t.r - 20));
    if (placed.some(q => x + 1 > q[0] - 1 && x - 1 < q[2] + 1 && z + 1 > q[1] - 1 && z - 1 < q[3] + 1) || roadNear(x - 1, z - 1, x + 1, z + 1, 1)) continue;
    addBox(x - .8, z - .6, x + .8, z + .6, 0, 1.1, 0xd9b45a, true, 'wood');
  }
  const vcols = [0x2a5ac0, 0xc02a2a, 0x4a7a3a, 0xd0b020, 0x333333];
  for (let i = 0; i < (t.style === 'farm' ? 1 : 2); i++) spawnVehicle(t.x + RR(-9, 9), t.z + RR(-9, 9), rand() * 6.28, pick(vcols));
  BY = 0; BATCH = '';
}

// ---------- countryside: farmsteads & cabins all over the island ----------
const RURAL = [];
function buildRural(spawnVehicle) {
  const r = rng(424242), RR = (a, b) => a + r() * (b - a), pick = a => a[Math.floor(r() * a.length)];
  const walls = [0xefe4cc, 0xe2d2b0, 0xd9c6a4, 0xc9b79a, 0xe8dcd0, 0xb8a58a], roofs = [0x8a3a2a, 0x6a4a3a, 0x4a5a6a, 0x7a2a22, 0x5a5048];
  for (let tries = 0; tries < 5000 && RURAL.length < 220; tries++) {
    let x, z;
    if (r() < 0.6) { const road = pick(ROADS), p = pick(road.pts), a = r() * 6.28, d = RR(18, 55); x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d; }
    else { x = RR(-HALF + 200, HALF - 200); z = RR(-HALF + 200, HALF - 200); }
    if (TOWNS.some(t => Math.hypot(x - t.x, z - t.z) < t.r + 90) || RURAL.some(q => Math.hypot(x - q.x, z - q.z) < 120)) continue;
    const h0 = terrainHeight(x, z); if (h0 < SEA + 3 || h0 > 230) continue;
    const site = { x, z, style: 'rural', lootSpots: [] }, n = 2 + Math.floor(r() * 3);
    BATCH = 'g' + Math.floor(x / 1200) + ',' + Math.floor(z / 1200);
    for (let k = 0; k < n; k++) {
      const w = Math.round(RR(8, 13)), d = Math.round(RR(7, 10)), x0 = Math.round(x + RR(-24, 24) - w / 2), z0 = Math.round(z + RR(-24, 24) - d / 2), x1 = x0 + w, z1 = z0 + d;
      let lo = 1e9, hi = -1e9;
      for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) { const hh = terrainHeight(x0 + w * i / 2, z0 + d * j / 2); lo = Math.min(lo, hh); hi = Math.max(hi, hh); }
      if (hi - lo > 2.4 || lo < SEA + 2) continue;
      if (buildingRects.some(q => x0 < q[2] + 3 && x1 > q[0] - 3 && z0 < q[3] + 3 && z1 > q[1] - 3) || roadNear(x0, z0, x1, z1, 3)) continue;
      BY = hi + 0.15;
      addBox(x0 - .6, z0 - .6, x1 + .6, z1 + .6, lo - 1.2 - BY, -0.02, 0x8a8074, true, 'brick'); // foundation on sloped ground
      const sides = { n: [], s: [], w: [], e: [], gable: true }, ds = pick(['n', 's', 'w', 'e']);
      for (const sd of ['n', 's', 'w', 'e']) {
        const horiz = sd === 'n' || sd === 's', a = horiz ? x0 : z0, b = horiz ? x1 : z1, dc = sd === ds ? Math.round(RR(a + 3, b - 3)) : null;
        if (dc !== null) sides[sd].push(door(dc));
        for (let c = a + 3; c <= b - 3; c += 5) if (dc === null || Math.abs(c - dc) > 4) sides[sd].push(win(c));
      }
      const hgt = 3.4;
      building(x0, z0, x1, z1, hgt, sides, pick(walls), pick(roofs), pick(['wall', 'wall', 'brick', 'wood']));
      furnish(x0, z0, x1, z1, hgt, sides, 'house', r);
      if (r() < .5) addBox(x0 + 1.4, z1 - 2, x0 + 2.2, z1 - 1.2, hgt + .3, hgt + 3, 0x7a6a5a, false, 'brick'); // chimney
      if (r() < .6) addBox(x1 - 1.6, z1 - 1.6, x1 - .4, z1 - .4, 0, RR(.8, 1.4), 0x7a5a3a, true, 'wood');
      site.lootSpots.push([(x0 + x1) / 2, (z0 + z1) / 2, BY + 2]);
    }
    BY = 0;
    if (site.lootSpots.length) {
      RURAL.push(site);
      // fences / hay / woodpile around the yard
      for (let i = 0; i < 4; i++) {
        const fx = Math.round(x + RR(-30, 30)), fz = Math.round(z + RR(-30, 30)), fh = terrainHeight(fx, fz), along = r() < .5, L = RR(4, 9);
        const [ax, az, bx, bz] = along ? [fx, fz, fx + L, fz + .15] : [fx, fz, fx + .15, fz + L];
        if (buildingRects.some(q => ax < q[2] && bx > q[0] && az < q[3] && bz > q[1]) || roadNear(ax, az, bx, bz, 2)) continue;
        BY = fh; addBox(ax, az, bx, bz, -0.3, 1.1, 0x7a5a3a, true, 'wood'); BY = 0;
      }
      if (r() < 0.3) spawnVehicle(x + RR(-10, 10), z + RR(-10, 10), r() * 6.28, pick([0x2a5ac0, 0xc02a2a, 0x4a7a3a, 0xd0b020, 0x6a6a6a]));
    }
  }
  BATCH = '';
}

// ---------- spatial grid (broad-phase for box collision) ----------
const CELL = 16, grid = new Map();
let qStamp = 0;
const qOut = [];
const gkey = (i, j) => (i + 4096) * 8192 + (j + 4096);
function gridAdd(b) {
  const i0 = Math.floor(b.x0 / CELL), i1 = Math.floor(b.x1 / CELL), j0 = Math.floor(b.z0 / CELL), j1 = Math.floor(b.z1 / CELL);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = gkey(i, j); (grid.get(k) || grid.set(k, []).get(k)).push(b); }
}
// boxes overlapping rect [x0,x1]x[z0,z1]; result array is reused, consume before next call
function queryBoxes(x0, z0, x1, z1) {
  qStamp++; qOut.length = 0;
  const i0 = Math.floor(x0 / CELL), i1 = Math.floor(x1 / CELL), j0 = Math.floor(z0 / CELL), j1 = Math.floor(z1 / CELL);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const c = grid.get(gkey(i, j)); if (!c) continue;
    for (const b of c) if (b._q !== qStamp) { b._q = qStamp; qOut.push(b); }
  }
  return qOut;
}
function insideSolid(x, z, y, r) {
  for (const b of queryBoxes(x - r, z - r, x + r, z + r)) if (b.y1 > y && b.y0 < y + 1.5 && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return true;
  return false;
}
// free spot on dry land, optionally around (cx, cz) within rad
function randomFreePos(r = 1, avoidBuildings = false, cx = 0, cz = 0, rad = HALF - 80) {
  for (let i = 0; i < 80; i++) {
    const x = clamp(cx + R(-rad, rad), -HALF + 80, HALF - 80), z = clamp(cz + R(-rad, rad), -HALF + 80, HALF - 80), h = terrainHeight(x, z);
    if (h < SEA + 1.5) continue;
    if (avoidBuildings && buildingRects.some(q => x > q[0] && x < q[2] && z > q[1] && z < q[3])) continue;
    if (!insideSolid(x, z, h + 0.3, r)) return { x, z };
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
// stand / crouch / prone: hitbox height scale, eye height, move speed, spread
const STANCE_H = [1, 0.68, 0.24], STANCE_EYE = [1.65, 1.12, 0.42], STANCE_SPD = [1, 0.55, 0.22], STANCE_SPREAD = [1, 0.75, 0.55];
// first terrain crossing along the ray (march + bisect), or null
function rayTerrain(ox, oy, oz, dx, dy, dz, max) {
  let pt = 0;
  for (let t = 2; t <= max + 2; t += 2) {
    const tt = Math.min(t, max);
    if (oy + dy * tt < terrainHeight(ox + dx * tt, oz + dz * tt)) {
      let a = pt, b = tt;
      for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (oy + dy * m < terrainHeight(ox + dx * m, oz + dz * m)) b = m; else a = m; }
      return b;
    }
    pt = tt; if (tt === max) break;
  }
  return null;
}
function castRay(ox, oy, oz, dx, dy, dz, max, ign) {
  let best = max, hitE = null, head = false, hb = null, ter = false, wat = false;
  // walk the ray in slices so only nearby grid cells are tested
  for (let s = 0; s < best; s += 24) {
    const e = Math.min(s + 24, best), ax = ox + dx * s, az = oz + dz * s, bx = ox + dx * e, bz = oz + dz * e;
    for (const b of queryBoxes(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz))) { const t = rayBox(ox, oy, oz, dx, dy, dz, b); if (t !== null && t < best) { best = t; hb = b; } }
  }
  const tt = rayTerrain(ox, oy, oz, dx, dy, dz, best);
  if (tt !== null) { best = tt; hb = null; ter = true; }
  if (dy < 0 && oy > SEA) { const tw = (SEA - oy) / dy; if (tw < best) { best = tw; hb = null; ter = false; wat = true; } }
  for (const e of ents) {
    if (e === ign || !e.alive || e.state === 'plane') continue;
    for (let i = 0; i < 4; i++) {
      const t = raySphere(ox, oy, oz, dx, dy, dz, e.x, e.y + BODY[i][0] * STANCE_H[e.stance || 0], e.z, BODY[i][1]);
      if (t !== null && t < best) { best = t; hitE = e; head = i === 0; hb = null; ter = wat = false; }
    }
  }
  return { t: best, e: hitE, head, b: hb, ter, wat };
}
function boxNormal(b, x, y, z) {
  const d = [x - b.x0, b.x1 - x, y - b.y0, b.y1 - y, z - b.z0, b.z1 - z]; let mi = 0;
  for (let i = 1; i < 6; i++) if (Math.abs(d[i]) < Math.abs(d[mi])) mi = i;
  return [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]][mi];
}
function losClear(ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz);
  for (const b of queryBoxes(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz))) { const t = rayBox(ax, ay, az, dx / d, dy / d, dz / d, b); if (t !== null && t < d - 0.3) return false; }
  for (let t = 3; t < d - 1; t += 3) { const k = t / d; if (ay + dy * k < terrainHeight(ax + dx * k, az + dz * k) - 0.2) return false; }
  return true;
}

// ---------- entities ----------
const ents = [];
let P = null;
function newEnt(isPlayer, name) {
  return {
    isPlayer, name, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, hp: 100, alive: true,
    state: 'fall', ground: false, blocked: false, yaw: 0, kills: 0, mesh: null, phase: 0,
    helmet: isPlayer ? 0 : Math.floor(Math.random() * 3),
    vest: isPlayer ? 0 : Math.floor(Math.random() * 3),
    backpack: isPlayer ? 1 : 1,
    meds: { bandage: 5, firstaid: 2, medkit: 1, energy: 2 },
    scope: 'x1'
  };
}
// PUBG Erangel-like Terrain Elevation (Hills, Mountains & River)
export const getTerrainHeight = terrainHeight;

function groundAt(x, z, py) {
  let g = groundHeight(x, z, py);
  for (const b of queryBoxes(x - .3, z - .3, x + .3, z + .3)) {
    if (b.y1 <= py + 0.6 && b.y1 > g && x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3) {
      g = b.y1;
    }
  }
  return g;
}
function step(e, dt, air) {
  const py = e.y;
  e.x = clamp(e.x + e.vx * dt, -HALF - 25, HALF + 25); e.z = clamp(e.z + e.vz * dt, -HALF - 25, HALF + 25);
  e.blocked = false;
  const near = queryBoxes(e.x - 1, e.z - 1, e.x + 1, e.z + 1);
  for (let it = 0; it < 2; it++) for (const b of near) {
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
  // deep water: float at the surface and swim
  e.swim = gy < SEA - 1.3 && e.y < SEA - 1.3;
  if (e.swim) { e.y = SEA - 1.3; if (e.vy < 0) e.vy = 0; e.ground = true; }
  else if (e.y <= gy) {
    if (!air && e.vy < -16) hurt(e, (-e.vy - 16) * 5, null, false, 'ngã');
    if (!air && e.vy < -5 && e.isPlayer) { puff(e.x, gy + .1, e.z, { n: 5, col: 0xbbb4a0, size: .8, spd: 1.8, life: .6, grow: 2 }); }
    e.y = gy; e.vy = 0; e.ground = true;
  } else e.ground = false;
}
function airControl(e, wx, wz, dt, deploy) {
  let hs;
  // dive fast & far (≈800m range from the plane); chute opens automatically 150m above ground
  if (e.state === 'fall') { e.vy += (-48 - e.vy) * Math.min(1, dt * 1.5); hs = 38; if (deploy || e.y - terrainHeight(e.x, e.z) < 150) { e.state = 'chute'; if (e.isPlayer) { shake = 0.5; sound('chute', e.x, e.z); } } }
  else { e.vy += (-7 - e.vy) * Math.min(1, dt * 3); hs = 14; }
  e.vx += (wx * hs - e.vx) * Math.min(1, dt * 3); e.vz += (wz * hs - e.vz) * Math.min(1, dt * 3);
}

// ---------- weapons / loot ----------
const WDEF = {
  // Súng lục (Pistols)
  p92: { id: 'p92', name: 'P92', type: 'pistol', dmg: 24, rate: 0.18, mag: 15, res: 45, spread: 0.012, recoil: 0.018, reload: 1.3, auto: false, pellets: 1, fov: 62, len: 0.28, color: 0x222225, w: 5, scopes: ['x1'] },
  deagle: { id: 'deagle', name: 'Deagle', type: 'pistol', dmg: 48, rate: 0.26, mag: 7, res: 28, spread: 0.01, recoil: 0.045, reload: 1.6, auto: false, pellets: 1, fov: 60, len: 0.32, color: 0xc8c8cc, w: 3, scopes: ['x1', 'x2'] },
  
  // Súng tiểu liên (SMGs)
  uzi: { id: 'uzi', name: 'Micro Uzi', type: 'smg', dmg: 18, rate: 0.048, mag: 25, res: 100, spread: 0.024, recoil: 0.009, reload: 1.4, auto: true, pellets: 1, fov: 60, len: 0.38, color: 0x252a30, w: 4, scopes: ['x1'] },
  ump45: { id: 'ump45', name: 'UMP-45', type: 'smg', dmg: 26, rate: 0.088, mag: 30, res: 120, spread: 0.016, recoil: 0.012, reload: 1.7, auto: true, pellets: 1, fov: 58, len: 0.48, color: 0x2e353e, w: 5, scopes: ['x1', 'x2', 'x3'] },
  vector: { id: 'vector', name: 'Vector', type: 'smg', dmg: 22, rate: 0.055, mag: 33, res: 99, spread: 0.018, recoil: 0.011, reload: 1.5, auto: true, pellets: 1, fov: 58, len: 0.45, color: 0x303a48, w: 4, scopes: ['x1', 'x2', 'x3'] },

  // Súng trường tấn công (Assault Rifles)
  m416: { id: 'm416', name: 'M416', type: 'ar', dmg: 34, rate: 0.086, mag: 30, res: 120, spread: 0.01, recoil: 0.013, reload: 1.9, auto: true, pellets: 1, fov: 52, len: 0.72, color: 0x2d343b, w: 5, scopes: ['x1', 'x2', 'x3'] },
  akm: { id: 'akm', name: 'AKM', type: 'ar', dmg: 42, rate: 0.1, mag: 30, res: 90, spread: 0.014, recoil: 0.021, reload: 2.1, auto: true, pellets: 1, fov: 52, len: 0.75, color: 0x4a3220, w: 5, scopes: ['x1', 'x2', 'x3'] },

  // Súng shotgun (Shotguns)
  s686: { id: 's686', name: 'S686 Double', type: 'shotgun', dmg: 16, rate: 0.25, mag: 2, res: 20, spread: 0.058, recoil: 0.08, reload: 2.0, auto: false, pellets: 9, fov: 66, len: 0.78, color: 0x5a3a1f, w: 3, scopes: ['x1'] },
  s1897: { id: 's1897', name: 'Pump-12', type: 'shotgun', dmg: 14, rate: 0.85, mag: 6, res: 24, spread: 0.052, recoil: 0.07, reload: 2.4, auto: false, pellets: 8, fov: 66, len: 0.65, color: 0x6a4a2a, w: 3, scopes: ['x1'] },

  // Súng ngắm bắn tỉa (Sniper Rifles)
  kar98k: { id: 'kar98k', name: 'Kar98k', type: 'sniper', dmg: 79, rate: 1.35, mag: 5, res: 25, spread: 0.003, recoil: 0.055, reload: 2.8, auto: false, pellets: 1, fov: 16, len: 0.95, color: 0x482d1c, w: 3, scopes: ['x2', 'x3'] },
  awm: { id: 'awm', name: 'AWM Magnum', type: 'sniper', dmg: 105, rate: 1.6, mag: 5, res: 15, spread: 0.001, recoil: 0.075, reload: 2.9, auto: false, pellets: 1, fov: 10, len: 1.05, color: 0x1f3322, w: 2, scopes: ['x2', 'x3'] }
};

// Tactical Gear Levels (Mũ, Giáp, Balo)
export const GEAR_TIERS = {
  helmet: [
    { level: 0, name: 'Không có mũ', armor: 0, dmgRed: 0 },
    { level: 1, name: 'Mũ cấp 1 (Xe máy)', armor: 80, dmgRed: 0.30, col: 0x3d443d },
    { level: 2, name: 'Mũ cấp 2 (Quân đội)', armor: 150, dmgRed: 0.40, col: 0x2a382a },
    { level: 3, name: 'Mũ cấp 3 (Spetsnaz)', armor: 230, dmgRed: 0.55, col: 0x181818 }
  ],
  vest: [
    { level: 0, name: 'Không có giáp', armor: 0, dmgRed: 0 },
    { level: 1, name: 'Giáp cấp 1 (Cảnh sát)', armor: 100, dmgRed: 0.30, col: 0x384048 },
    { level: 2, name: 'Giáp cấp 2 (Tác chiến)', armor: 200, dmgRed: 0.40, col: 0x253025 },
    { level: 3, name: 'Giáp cấp 3 (Đặc nhiệm)', armor: 280, dmgRed: 0.55, col: 0x151515 }
  ],
  backpack: [
    { level: 0, name: 'Túi mặc định', cap: 120 },
    { level: 1, name: 'Balo cấp 1 (Nhẹ)', cap: 180, col: 0x4a5a40 },
    { level: 2, name: 'Balo cấp 2 (Tác chiến)', cap: 250, col: 0x354030 },
    { level: 3, name: 'Balo cấp 3 (Quân nhu)', cap: 320, col: 0x222820 }
  ]
};

// Tactical Medkits & Boosts
export const MED_TIERS = {
  bandage: { id: 'bandage', name: 'Băng gạc', hp: 15, maxHp: 75, time: 2.0, col: 0xffffff },
  firstaid: { id: 'firstaid', name: 'Túi cứu thương (First Aid)', hp: 75, maxHp: 75, time: 3.5, col: 0x33dd55 },
  medkit: { id: 'medkit', name: 'Hộp y tế chuyên dụng (Medkit)', hp: 100, maxHp: 100, time: 5.0, col: 0x22aa44 },
  energy: { id: 'energy', name: 'Nước tăng lực (Energy Drink)', boost: 40, time: 2.0, col: 0x38bdf8 }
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
  const g = new THREE.Group(), L = def.len;
  const rarColor = RAR[rar]?.col || 0xffd24a;
  // Subtle soft tint accent instead of blinding glow
  const rarGlow = pbrMat({ col: rarColor, roughness: 0.5, metalness: 0.2, emissive: rarColor, emissiveIntensity: 0.15 });
  
  // Tactical realistic PBR materials
  const gunMetal = pbrMat({ col: 0x1f2226, roughness: 0.38, metalness: 0.8 });
  const darkPolymer = pbrMat({ col: 0x222428, roughness: 0.65, metalness: 0.15 });
  const barrelMetal = pbrMat({ col: 0x16181b, roughness: 0.25, metalness: 0.9 });
  const chromeMetal = pbrMat({ col: 0xa0a8b0, roughness: 0.2, metalness: 0.95 });
  const akWood = pbrMat({ col: 0x5c2c16, roughness: 0.55, metalness: 0.05 });
  const darkWood = pbrMat({ col: 0x3d2012, roughness: 0.6, metalness: 0.05 });
  const scopeGlass = pbrMat({ col: 0x122438, roughness: 0.1, metalness: 0.5, emissive: 0x06121f, emissiveIntensity: 0.2 });
  const desertTan = pbrMat({ col: 0x827055, roughness: 0.5, metalness: 0.2 });
  const awmOlive = pbrMat({ col: 0x2b3826, roughness: 0.55, metalness: 0.2 });

  // High-fidelity Procedural PBR Firearm Construction
  const add = (w, h, d, x, y, z, m) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = true;
    g.add(b);
    return b;
  };
  const addCyl = (rTop, rBot, len, x, y, z, rx, ry, rz, m) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 16), m);
    c.position.set(x, y, z);
    c.rotation.set(rx, ry, rz);
    c.castShadow = true;
    g.add(c);
    return c;
  };

  const id = def.id;

  if (id === 'p92') {
    // Beretta 92FS / P92: Open-top slide, round exposed barrel, polymer grip
    add(0.042, 0.058, 0.22, 0, 0.026, -0.08, gunMetal); // slide
    addCyl(0.012, 0.012, 0.24, 0, 0.038, -0.09, Math.PI / 2, 0, 0, barrelMetal); // exposed barrel
    const grip = add(0.04, 0.125, 0.056, 0, -0.065, -0.01, darkPolymer);
    grip.rotation.x = 0.28;
    add(0.018, 0.04, 0.05, 0, -0.035, -0.04, gunMetal); // trigger guard
    add(0.044, 0.008, 0.08, 0, 0.02, -0.07, rarGlow); // small rarity accent
    g.userData.muzzle = -0.25;
  } else if (id === 'deagle') {
    // Desert Eagle .50: Massive bulky chrome/silver polygonal slide, beaver-tail grip, large bore
    add(0.052, 0.072, 0.27, 0, 0.035, -0.1, chromeMetal); // massive slide
    add(0.046, 0.012, 0.26, 0, 0.072, -0.1, chromeMetal); // top rib
    addCyl(0.016, 0.016, 0.26, 0, 0.038, -0.1, Math.PI / 2, 0, 0, barrelMetal); // big bore
    const grip = add(0.046, 0.14, 0.065, 0, -0.07, -0.01, darkPolymer);
    grip.rotation.x = 0.24;
    add(0.02, 0.048, 0.065, 0, -0.038, -0.05, chromeMetal);
    add(0.054, 0.01, 0.1, 0, 0.025, -0.09, rarGlow);
    g.userData.muzzle = -0.28;
  } else if (id === 'uzi') {
    // Micro Uzi: Boxy receiver, magazine inserted inside pistol grip, top charging handle, folding wire stock
    add(0.048, 0.075, 0.32, 0, 0.02, -0.14, gunMetal); // boxy receiver
    add(0.02, 0.025, 0.04, 0, 0.066, -0.12, darkPolymer); // top cocking knob
    const grip = add(0.044, 0.14, 0.055, 0, -0.085, -0.05, darkPolymer); // grip
    const extMag = add(0.036, 0.16, 0.045, 0, -0.19, -0.05, darkPolymer); // extended stick mag
    addCyl(0.014, 0.014, 0.14, 0, 0.02, -0.34, Math.PI / 2, 0, 0, barrelMetal); // short barrel
    addCyl(0.022, 0.022, 0.045, 0, 0.02, -0.4, Math.PI / 2, 0, 0, darkPolymer); // barrel nut
    // Wire folded stock over receiver
    add(0.054, 0.018, 0.28, 0, 0.06, -0.11, gunMetal);
    add(0.05, 0.008, 0.15, 0, 0.03, -0.14, rarGlow);
    g.userData.muzzle = -0.44;
  } else if (id === 'ump45') {
    // UMP-45: Curved tactical polymer upper, forward charging handle, straight-curved polymer mag, skeleton stock
    add(0.05, 0.085, 0.44, 0, 0.02, -0.22, darkPolymer); // upper & lower receiver
    add(0.042, 0.015, 0.42, 0, 0.068, -0.22, gunMetal); // top picatinny rail
    const grip = add(0.042, 0.13, 0.055, 0, -0.095, -0.04, darkPolymer);
    grip.rotation.x = 0.25;
    // Straight forward-slanting .45 magazine
    const mag = add(0.038, 0.22, 0.055, 0, -0.15, -0.16, darkPolymer);
    mag.rotation.x = 0.18;
    addCyl(0.015, 0.015, 0.2, 0, 0.02, -0.48, Math.PI / 2, 0, 0, barrelMetal); // barrel
    addCyl(0.022, 0.022, 0.08, 0, 0.02, -0.56, Math.PI / 2, 0, 0, darkPolymer); // flash hider
    // Skeleton folding stock
    add(0.044, 0.07, 0.24, 0, 0.01, 0.12, darkPolymer);
    add(0.046, 0.09, 0.03, 0, 0.0, 0.24, darkPolymer); // buttpad
    add(0.052, 0.008, 0.25, 0, 0.045, -0.22, rarGlow);
    g.userData.muzzle = -0.62;
  } else if (id === 'vector') {
    // KRISS Vector: Super-distinctive Super-V recoil mechanism (massive angled lower receiver), short barrel, holo sight
    add(0.052, 0.11, 0.28, 0, 0.01, -0.16, darkPolymer); // main upper body
    add(0.056, 0.14, 0.14, 0, -0.09, -0.22, darkPolymer); // Super-V forward mechanism block
    const grip = add(0.044, 0.13, 0.055, 0, -0.09, -0.04, darkPolymer);
    grip.rotation.x = 0.22;
    // Glock extended magazine in front of trigger
    const mag = add(0.036, 0.21, 0.046, 0, -0.18, -0.15, darkPolymer);
    mag.rotation.x = -0.15;
    // Top full-length rail
    add(0.044, 0.016, 0.38, 0, 0.07, -0.16, gunMetal);
    // Compact holo reflex sight
    add(0.04, 0.042, 0.08, 0, 0.098, -0.16, darkPolymer);
    add(0.03, 0.03, 0.01, 0, 0.1, -0.16, scopeGlass);
    // Short shrouded barrel
    addCyl(0.016, 0.016, 0.15, 0, 0.02, -0.38, Math.PI / 2, 0, 0, barrelMetal);
    // Modern folding stock
    add(0.042, 0.075, 0.22, 0, 0.02, 0.11, darkPolymer);
    add(0.054, 0.008, 0.18, 0, 0.04, -0.16, rarGlow);
    g.userData.muzzle = -0.48;
  } else if (id === 'm416') {
    // M416 / HK416: Free-floating quad-rail handguard, buffer tube with CTR stock, curved STANAG mag, A2 flash hider
    add(0.048, 0.082, 0.36, 0, 0.02, -0.18, gunMetal); // upper/lower receiver
    add(0.048, 0.065, 0.34, 0, 0.02, -0.44, darkPolymer); // quad-rail handguard
    add(0.038, 0.016, 0.65, 0, 0.068, -0.33, barrelMetal); // continuous top Picatinny rail
    const grip = add(0.042, 0.135, 0.055, 0, -0.09, -0.02, darkPolymer);
    grip.rotation.x = 0.26;
    // STANAG 5.56 curved magazine
    const mag = add(0.038, 0.22, 0.07, 0, -0.15, -0.22, gunMetal);
    mag.rotation.x = -0.24;
    // Round barrel & gas block
    addCyl(0.015, 0.015, 0.36, 0, 0.02, -0.66, Math.PI / 2, 0, 0, barrelMetal);
    addCyl(0.022, 0.02, 0.08, 0, 0.02, -0.84, Math.PI / 2, 0, 0, barrelMetal); // muzzle brake
    // Buffer tube & adjustable tactical stock
    addCyl(0.018, 0.018, 0.26, 0, 0.03, 0.12, Math.PI / 2, 0, 0, gunMetal); // buffer tube
    add(0.046, 0.1, 0.22, 0, 0.01, 0.14, darkPolymer); // crane/CTR stock
    add(0.048, 0.12, 0.035, 0, 0.0, 0.25, darkPolymer); // rubber buttpad
    add(0.052, 0.008, 0.3, 0, 0.045, -0.28, rarGlow);
    g.userData.muzzle = -0.9;
  } else if (id === 'akm') {
    // AKM: Stamped steel receiver, wood foregrip handguard, curved banana magazine, slanted muzzle brake, classic wood stock
    add(0.05, 0.08, 0.38, 0, 0.02, -0.18, gunMetal); // stamped receiver & dust cover
    add(0.054, 0.068, 0.3, 0, 0.015, -0.45, akWood); // wooden handguard
    addCyl(0.018, 0.018, 0.26, 0, 0.045, -0.44, Math.PI / 2, 0, 0, gunMetal); // gas piston tube
    const grip = add(0.04, 0.125, 0.052, 0, -0.09, -0.02, akWood); // classic bakelite/wood grip
    grip.rotation.x = 0.24;
    // Iconic AK curved 7.62 banana mag
    const mag = add(0.038, 0.24, 0.085, 0, -0.16, -0.24, gunMetal);
    mag.rotation.x = -0.36;
    // Long barrel with front sight post & slant brake
    addCyl(0.016, 0.016, 0.38, 0, 0.018, -0.68, Math.PI / 2, 0, 0, barrelMetal);
    add(0.016, 0.05, 0.025, 0, 0.065, -0.78, barrelMetal); // front sight post
    addCyl(0.022, 0.02, 0.06, 0, 0.018, -0.86, Math.PI / 2, 0, 0, barrelMetal); // slant muzzle
    // Traditional solid wood buttstock
    const st = add(0.048, 0.11, 0.32, 0, -0.02, 0.16, akWood);
    st.rotation.x = -0.06;
    add(0.05, 0.12, 0.03, 0, -0.03, 0.32, gunMetal); // steel buttplate
    add(0.052, 0.008, 0.28, 0, 0.055, -0.22, rarGlow);
    g.userData.muzzle = -0.92;
  } else if (id === 's686') {
    // S686 Double Barrel Shotgun: Break-action side-by-side / over-under twin long barrels, engraved metal receiver, rich wood stock
    // Twin side-by-side heavy barrels
    addCyl(0.017, 0.017, 0.72, -0.018, 0.02, -0.54, Math.PI / 2, 0, 0, barrelMetal);
    addCyl(0.017, 0.017, 0.72, 0.018, 0.02, -0.54, Math.PI / 2, 0, 0, barrelMetal);
    add(0.06, 0.05, 0.24, 0, 0.01, -0.38, darkWood); // wooden forend
    add(0.054, 0.07, 0.2, 0, 0.01, -0.12, chromeMetal); // break-action box receiver
    add(0.016, 0.02, 0.03, 0, 0.048, -0.03, chromeMetal); // top opening lever
    // Curved hunting straight-grip wooden stock
    const st = add(0.046, 0.095, 0.38, 0, -0.04, 0.18, darkWood);
    st.rotation.x = -0.12;
    add(0.048, 0.11, 0.03, 0, -0.06, 0.36, darkPolymer); // buttpad
    add(0.018, 0.042, 0.06, 0, -0.04, -0.06, gunMetal); // double triggers
    add(0.056, 0.008, 0.18, 0, 0.038, -0.12, rarGlow);
    g.userData.muzzle = -0.94;
  } else if (id === 's1897') {
    // Winchester S1897 Trench Shotgun: Exposed hammer, heat shield perforated barrel, tubular magazine underneath, pump slide
    add(0.052, 0.08, 0.32, 0, 0.02, -0.16, gunMetal); // receiver
    addCyl(0.018, 0.018, 0.64, 0, 0.035, -0.52, Math.PI / 2, 0, 0, barrelMetal); // main shotgun barrel
    addCyl(0.016, 0.016, 0.52, 0, -0.005, -0.46, Math.PI / 2, 0, 0, barrelMetal); // lower tubular magazine
    // Ribbed wooden pump handle
    add(0.058, 0.062, 0.22, 0, -0.005, -0.44, darkWood);
    // Exposed hammer
    add(0.014, 0.03, 0.03, 0, 0.065, 0.01, gunMetal);
    // Classic full wooden stock
    const st = add(0.046, 0.1, 0.34, 0, -0.04, 0.17, darkWood);
    st.rotation.x = -0.1;
    add(0.048, 0.11, 0.03, 0, -0.06, 0.33, darkPolymer);
    add(0.054, 0.008, 0.22, 0, 0.052, -0.16, rarGlow);
    g.userData.muzzle = -0.86;
  } else if (id === 'kar98k') {
    // Karabiner 98k: Bolt-action Mauser, curved turned-down bolt handle, full-length wooden stock running almost to muzzle, iron sights
    // Full length wooden stock casing
    add(0.046, 0.075, 0.72, 0, -0.01, -0.32, akWood);
    // Heavy steel barrel extending past wood
    addCyl(0.016, 0.016, 0.6, 0, 0.025, -0.66, Math.PI / 2, 0, 0, barrelMetal);
    add(0.014, 0.04, 0.03, 0, 0.06, -0.92, barrelMetal); // front hooded sight
    // Receiver & Mauser 98 bolt handle
    add(0.048, 0.06, 0.26, 0, 0.03, -0.14, gunMetal);
    // Turned down bolt handle on right side
    add(0.05, 0.016, 0.02, 0.045, 0.04, -0.12, chromeMetal);
    addCyl(0.014, 0.014, 0.04, 0.075, 0.03, -0.12, 0, 0, Math.PI / 2, darkPolymer); // bolt knob
    // Scope mounts & 4x/8x vintage sniper scope
    addCyl(0.022, 0.022, 0.34, 0, 0.09, -0.22, Math.PI / 2, 0, 0, gunMetal);
    addCyl(0.026, 0.022, 0.06, 0, 0.09, -0.38, Math.PI / 2, 0, 0, darkPolymer); // front bell
    addCyl(0.024, 0.024, 0.01, 0, 0.09, -0.06, Math.PI / 2, 0, 0, scopeGlass); // lens
    // Vintage wooden buttstock with cleaning rod & steel buttplate
    const st = add(0.046, 0.105, 0.36, 0, -0.03, 0.2, akWood);
    st.rotation.x = -0.08;
    add(0.048, 0.11, 0.03, 0, -0.045, 0.38, gunMetal); // steel buttplate
    add(0.05, 0.008, 0.24, 0, 0.045, -0.18, rarGlow);
    g.userData.muzzle = -1.02;
  } else if (id === 'awm') {
    // Accuracy International AWM .300 Winchester: Iconic olive drab polymer chassis, fluted heavy long barrel, massive high-power scope, muzzle brake, folding cheekpad stock
    // Green/Olive Drab tactical chassis with thumbhole stock
    add(0.054, 0.095, 0.58, 0, 0.01, -0.28, awmOlive); // forward chassis
    // Thick fluted sniper barrel
    addCyl(0.019, 0.019, 0.72, 0, 0.03, -0.74, Math.PI / 2, 0, 0, barrelMetal);
    // Massive dual-port muzzle brake
    add(0.038, 0.036, 0.1, 0, 0.03, -1.12, barrelMetal);
    // Straight bolt handle with oversized tactical ball
    add(0.06, 0.018, 0.02, 0.05, 0.05, -0.15, chromeMetal);
    addCyl(0.018, 0.018, 0.04, 0.085, 0.05, -0.15, 0, 0, Math.PI / 2, darkPolymer);
    // Heavy 8x/15x military sniper scope
    addCyl(0.028, 0.028, 0.42, 0, 0.105, -0.32, Math.PI / 2, 0, 0, gunMetal);
    addCyl(0.036, 0.028, 0.08, 0, 0.105, -0.52, Math.PI / 2, 0, 0, darkPolymer); // sunshade bell
    addCyl(0.034, 0.028, 0.06, 0, 0.105, -0.12, Math.PI / 2, 0, 0, darkPolymer); // ocular lens
    addCyl(0.032, 0.032, 0.01, 0, 0.105, -0.1, Math.PI / 2, 0, 0, scopeGlass);
    // Windage and elevation turrets
    add(0.02, 0.025, 0.02, 0, 0.13, -0.32, darkPolymer);
    add(0.025, 0.02, 0.02, 0.028, 0.105, -0.32, darkPolymer);
    // Large detachable 5-round .300 Winchester box magazine
    add(0.044, 0.13, 0.08, 0, -0.09, -0.26, darkPolymer);
    // Ergonomic tactical thumbhole stock with adjustable cheek pad
    add(0.052, 0.1, 0.38, 0, -0.02, 0.22, awmOlive);
    add(0.048, 0.036, 0.18, 0, 0.045, 0.18, darkPolymer); // cheek rest
    add(0.054, 0.11, 0.04, 0, -0.02, 0.4, darkPolymer); // recoil pad
    add(0.056, 0.008, 0.32, 0, 0.05, -0.26, rarGlow);
    g.userData.muzzle = -1.18;
  } else {
    // Default fallback rifle
    add(0.048, 0.075, L * 0.55, 0, 0, -L * 0.25, gunMetal);
    addCyl(0.016, 0.016, L * 0.55, 0, 0.015, -L * 0.65, Math.PI / 2, 0, 0, barrelMetal);
    const grip = add(0.042, 0.13, 0.055, 0, -0.095, -0.02, darkPolymer);
    grip.rotation.x = 0.25;
    g.userData.muzzle = -L - 0.1;
  }

  return g;
}
let slots = [null, null, null], cur = 0, fireCd = 0, reloadT = 0, ads = false, pitch = 0, yaw = 0, kick = 0, shake = 0;
const gunGroup = new THREE.Group(); gunGroup.scale.setScalar(0.78); camera.add(gunGroup);
let gunMesh = null, flashSprite = null;
{
  flashSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: SOFT.flash, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  flashSprite.scale.set(0.5, 0.5, 1); flashSprite.visible = false; gunGroup.add(flashSprite);
  // High detail tactical arms with combat gloves and watch
  const camoFabric = pbrMat({ col: 0x2e3b2e, roughness: 0.8, metalness: 0.05 }); // Army Camo Green
  const tacticalGlove = pbrMat({ col: 0x181a1b, roughness: 0.55, metalness: 0.25 }); // Carbon Knuckle Glove
  const skin = pbrMat({ col: 0xdfb48e, roughness: 0.65, metalness: 0.02 });
  const watchMat = pbrMat({ col: 0x111111, roughness: 0.3, metalness: 0.8 });

  // Right arm (Triger hand)
  const a1 = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.55), camoFabric);
  a1.position.set(0.12, -0.18, 0.2); a1.rotation.set(0.35, -0.08, 0); gunGroup.add(a1);
  const wristR = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.082, 0.08), skin);
  wristR.position.set(0.05, -0.11, -0.03); gunGroup.add(wristR);
  const gloveR = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.086, 0.11), tacticalGlove);
  gloveR.position.set(0.02, -0.08, -0.07); gunGroup.add(gloveR);

  // Left arm (Support hand)
  const a2 = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.6), camoFabric);
  a2.position.set(-0.16, -0.22, -0.12); a2.rotation.set(0.12, -0.38, 0.1); gunGroup.add(a2);
  // Tactical Watch on left wrist
  const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.025, 12), watchMat);
  watch.position.set(-0.06, -0.15, -0.32); watch.rotation.x = Math.PI / 2; gunGroup.add(watch);
  const gloveL = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.086, 0.12), tacticalGlove);
  gloveL.position.set(-0.02, -0.12, -0.42); gloveL.rotation.set(0.2, 0.2, 0); gunGroup.add(gloveL);

  gunGroup.userData.arms = [a1, wristR, gloveR, a2, watch, gloveL];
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
  reloadT = w.def.reload; audio.play('reload', 0, 0, 0, { dur: w.def.reload });
}
function syncWeaponUI() {
  const w = curW();
  const maxCap = GEAR_TIERS.backpack[P?.backpack || 1]?.cap || 180;
  // Calculate total backpack weight used
  let usedWeight = 0;
  if (P?.meds) {
    usedWeight += (P.meds.bandage || 0) * 2 + (P.meds.firstaid || 0) * 10 + (P.meds.medkit || 0) * 20 + (P.meds.energy || 0) * 4;
  }
  slots.forEach(s => { if (s) usedWeight += 25 + Math.round((s.res || 0) * 0.2); });

  const availScopes = w?.def?.scopes || ['x1'];
  if (!availScopes.includes(P?.scope)) {
    if (P) P.scope = availScopes[0];
  }

  setUI({
    cur,
    weapon: w ? {
      name: w.def.name, rarName: RAR[w.rar].n, col: hexs(RAR[w.rar].col),
      mag: w.mag, res: w.res, magMax: w.def.mag, reloading: reloadT > 0, id: w.def.id,
      scopes: availScopes
    } : null,
    slots: slots.map(x => x ? { name: x.def.name, col: hexs(RAR[x.rar].col), mag: x.mag, res: x.res, id: x.def.id } : null),
    helmet: P?.helmet || 0,
    vest: P?.vest || 0,
    backpack: P?.backpack || 1,
    meds: P?.meds ? { ...P.meds } : { bandage: 5, firstaid: 2, medkit: 1, energy: 2 },
    scope: P?.scope || 'x1',
    availableScopes: availScopes,
    bagWeight: usedWeight,
    maxCap
  });
}
const updateAmmo = syncWeaponUI, updateInv = syncWeaponUI;

// Vứt súng đang cầm ra đất cho đồng đội (Press G)
export function dropCurrentWeapon() {
  if (!P || !P.alive || P.state !== 'ground') return;
  const w = curW();
  if (!w) {
    say('Không có súng để vứt');
    return;
  }
  spawnLoot(w.def, w.rar, P.x + Math.sin(yaw) * 1.5, groundAt(P.x, P.z, P.y), P.z + Math.cos(yaw) * 1.5, w.mag, w.res);
  slots[cur] = null;
  // Tự động chuyển sang súng còn lại nếu có
  const nextIdx = slots.findIndex(s => s !== null);
  if (nextIdx !== -1) cur = nextIdx;
  buildGun();
  updateAmmo();
  updateInv();
  say(`Đã vứt ${w.def.name} cho đồng đội!`, 1800);
  sound('click', P.x, P.z);
}

// Đổi ống ngắm x1, x2, x3 tùy súng (Press B hoặc V)
export function cycleScope() {
  if (!P || !P.alive) return;
  const w = curW();
  if (!w) return;
  const avail = w.def.scopes || ['x1'];
  const curIdx = avail.indexOf(P.scope || 'x1');
  const nextScope = avail[(curIdx + 1) % avail.length];
  P.scope = nextScope;
  say(`Đã gắn ống ngắm: ${nextScope.toUpperCase()}`, 1200);
  sound('click', P.x, P.z);
  syncWeaponUI();
}

// Bơm máu / Nước tăng lực (Hotkeys 7, 8, 9, 0)
export function useMedicalItem(type) {
  if (!P || !P.alive || P.state !== 'ground') return;
  if (!P.meds || (P.meds[type] || 0) <= 0) {
    say(`Không còn ${MED_TIERS[type]?.name || 'vật phẩm này'}!`, 1200);
    return;
  }
  const med = MED_TIERS[type];
  if (!med) return;

  if (type === 'energy') {
    P.meds[type]--;
    say(`Đã dùng nước tăng lực (+Tốc độ & hồi máu)`, 1800);
    sound('pickup', P.x, P.z);
    puff(P.x, P.y + 1, P.z, { n: 8, col: 0x38bdf8, size: 0.3, spd: 1.5, life: 0.5, add: true });
    syncWeaponUI();
    return;
  }

  if (P.hp >= med.maxHp) {
    say(`Máu đã đạt mức tối đa cho ${med.name}!`, 1200);
    return;
  }

  P.meds[type]--;
  if (type === 'medkit') {
    P.hp = 100;
  } else if (type === 'firstaid') {
    P.hp = 75;
  } else if (type === 'bandage') {
    P.hp = Math.min(75, P.hp + med.hp);
  }

  say(`Đã hồi máu với ${med.name} (+HP)`, 1600);
  sound('pickup', P.x, P.z);
  puff(P.x, P.y + 1, P.z, { n: 12, col: 0x33dd55, size: 0.35, spd: 2, life: 0.6, add: true });
  syncWeaponUI();
}

// loot items
let loots = [];
const beamGeo = new THREE.CylinderGeometry(0.12, 0.12, 40, 8, 1, true);
const ringGeo = new THREE.RingGeometry(0.7, 0.9, 24);

// Tạo 3D mesh trực quan cho vật phẩm Mũ, Giáp, Balo
function gearModel(kind, level) {
  const g = new THREE.Group();
  const tier = GEAR_TIERS[kind][level];
  const col = tier?.col || 0x445544;
  const gearM = pbrMat({ col, roughness: 0.6, metalness: 0.2 });
  const darkM = pbrMat({ col: 0x181818, roughness: 0.4, metalness: 0.8 });

  if (kind === 'helmet') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12, 0, Math.PI * 2, 0, Math.PI / 1.7), gearM);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.26, 0.05, 16), darkM);
    brim.position.y = -0.06;
    g.add(dome, brim);
  } else if (kind === 'vest') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.16), gearM);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), darkM);
    neck.position.y = 0.22;
    g.add(plate, neck);
  } else if (kind === 'backpack') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.24), gearM);
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.08), darkM);
    strapL.position.set(-0.12, 0, -0.12);
    const strapR = strapL.clone();
    strapR.position.x = 0.12;
    g.add(pack, strapL, strapR);
  }
  return g;
}

function spawnLoot(def, rar, x, y, z, mag, res) {
  const g = new THREE.Group(), col = RAR[rar]?.col || 0xffd24a;
  const model = gunModel(def, rar); model.scale.setScalar(2.0); model.rotation.y = Math.PI / 2; g.add(model);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04;
  const holder = new THREE.Group(); holder.position.set(x, y, z); holder.add(g, ring); g.position.y = 0.8;
  scene.add(holder);
  const it = { kind: 'weapon', def, rar, x, y, z, mag: mag !== undefined ? mag : def.mag, res: res !== undefined ? res : def.res, holder, g, ring, t: Math.random() * 6 };
  loots.push(it); return it;
}

function spawnGearLoot(kind, level, x, y, z) {
  const g = new THREE.Group();
  const tier = GEAR_TIERS[kind][level];
  const col = level === 3 ? 0xffb02e : level === 2 ? 0x3fa9ff : 0x4cd964;
  const model = gearModel(kind, level);
  model.scale.setScalar(1.6);
  g.add(model);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04;
  const holder = new THREE.Group(); holder.position.set(x, y, z); holder.add(g, ring); g.position.y = 0.65;
  scene.add(holder);
  const it = { kind: 'gear', gearKind: kind, level, name: tier.name, col, x, y, z, holder, g, ring, t: Math.random() * 6 };
  loots.push(it);
  return it;
}

function removeLoot(it) { scene.remove(it.holder); loots.splice(loots.indexOf(it), 1); }
function lootAt(x, z, py, bias = 0) {
  for (let i = 0; i < 12; i++) {
    const px = x + (i ? R(-1.5, 1.5) : 0), pz = z + (i ? R(-1.5, 1.5) : 0), y = groundAt(px, pz, py);
    if (!insideSolid(px, pz, y, 0.5)) {
      // 70% spawn vũ khí, 30% spawn trang bị mũ / giáp / balo cấp 1-3
      if (Math.random() < 0.3) {
        const kinds = ['helmet', 'vest', 'backpack'];
        const k = kinds[Math.floor(Math.random() * kinds.length)];
        const lvl = Math.random() < 0.25 ? 3 : Math.random() < 0.6 ? 2 : 1;
        return spawnGearLoot(k, lvl, px, y, pz);
      } else {
        return spawnLoot(pickDef(), pickRar(bias), px, y, pz);
      }
    }
  }
}
function spawnAllLoot() {
  for (const l of loots) scene.remove(l.holder); loots = [];
  
  // Central Main School Compounds (High Tier Loot, Rare Spots)
  for (const c of [-30, -10, 10, 30]) {
    lootAt(c + R(-5, 5), R(-33, -25), SY + 2);
    if (Math.random() < 0.4) lootAt(c + R(-4, 4), -20, SY + 2);
  }
  for (let i = 0; i < 3; i++) lootAt(R(-34, 34), R(-39, -17), SY + 4.1, 1.2); // roof
  for (let i = 0; i < 4; i++) lootAt(R(54, 84), R(12, 40), SY + 2, 0.5);      // gym
  for (let i = 0; i < 4; i++) lootAt(R(-84, -52), R(14, 30), SY + 2, 0.4);    // library
  for (let i = 0; i < 3; i++) lootAt(R(22, 38), R(2, 10), SY + 2);            // canteen

  // towns: one roll per building spot, military gear is better
  for (const t of [...TOWNS, ...RURAL]) for (const [x, z, py] of t.lootSpots || []) {
    const bias = t.style === 'military' ? 1.2 : t.style === 'factory' ? 0.5 : 0.2;
    if (Math.random() < 0.85) lootAt(x + R(-2, 2), z + R(-2, 2), py, bias);
    if (Math.random() < 0.3) lootAt(x + R(-3, 3), z + R(-3, 3), py, bias);
  }
}
function nearestLoot(x, z, maxD, gunsOnly = false) {
  let best = null, bd = maxD;
  for (const l of loots) { if (gunsOnly && !l.def) continue; const d = Math.hypot(l.x - x, l.z - z); if (d < bd) { bd = d; best = l; } }
  return best;
}
function tryPickup() {
  if (!P.alive || P.state !== 'ground') return;
  const l = nearestLoot(P.x, P.z, 3.2); if (!l || Math.abs(l.y - P.y) > 2.5) return;

  if (l.kind === 'gear') {
    // Nhặt Mũ, Giáp, Balo
    if (l.gearKind === 'helmet') {
      P.helmet = l.level;
      say(`Đã trang bị ${l.name} (-${Math.round(GEAR_TIERS.helmet[l.level].dmgRed * 100)}% sát thương đầu)!`, 1800);
    } else if (l.gearKind === 'vest') {
      P.vest = l.level;
      say(`Đã trang bị ${l.name} (-${Math.round(GEAR_TIERS.vest[l.level].dmgRed * 100)}% sát thương thân)!`, 1800);
    } else if (l.gearKind === 'backpack') {
      P.backpack = l.level;
      say(`Đã nâng cấp ${l.name} (Sức chứa ${GEAR_TIERS.backpack[l.level].cap})!`, 1800);
    }
    sound('pickup', P.x, P.z);
    puff(P.x, P.y + 1, P.z, { n: 12, col: l.col, size: .25, spd: 3, life: .6, grav: 0, add: true });
    removeLoot(l);
    syncWeaponUI();
    return;
  }

  // Nhặt súng
  let idx = slots.indexOf(null);
  if (idx < 0) { idx = cur; const o = slots[idx]; spawnLoot(o.def, o.rar, P.x + R(-.6, .6), P.y, P.z + R(-.6, .6), o.mag, o.res); }
  slots[idx] = { def: l.def, rar: l.rar, mag: l.mag, res: l.res };
  removeLoot(l); cur = idx; reloadT = 0; fireCd = 0.3; buildGun(); updateAmmo(); updateInv();
  say('Nhặt ' + l.def.name + ' · ' + RAR[l.rar].n, 1400); sound('pickup', P.x, P.z);
  puff(P.x, P.y + 1, P.z, { n: 14, col: RAR[l.rar].col, size: .22, spd: 3, life: .6, grav: 0, add: true });
}
function updateLoot(dt, time) {
  for (const l of loots) {
    // only animate/draw loot near the camera (hundreds are spread over 64km²)
    l.holder.visible = Math.abs(l.x - camera.position.x) < 260 && Math.abs(l.z - camera.position.z) < 260;
    if (!l.holder.visible) continue;
    l.t += dt; l.g.rotation.y += dt * 1.6; l.g.position.y = 0.85 + Math.sin(l.t * 2.4) * 0.08;
    l.ring.scale.setScalar(1 + Math.sin(l.t * 3) * 0.08);
  }
  let np = null;
  if (P.alive && P.state === 'ground') {
    const l = nearestLoot(P.x, P.z, 3.2);
    if (l && Math.abs(l.y - P.y) < 2.5) np = l;
  }
  if (np !== promptLoot) {
    promptLoot = np;
    if (!np) {
      setUI({ prompt: null });
    } else if (np.kind === 'gear') {
      setUI({ prompt: { name: np.name, rarName: 'TRANG BỊ', col: hexs(np.col), id: np.gearKind } });
    } else {
      setUI({ prompt: { name: np.def.name, rarName: RAR[np.rar].n, col: hexs(RAR[np.rar].col), id: np.def.id } });
    }
  }
}
let promptLoot = null;

// ---------- medkit / ammo pickups ----------
let pickups = [];
function spawnPickups() {
  for (const p of pickups) scene.remove(p.m); pickups = [];
  const mk = (type, x, z, py = terrainHeight(x, z) + 2) => {
    const col = type === 'hp' ? 0x228844 : type === 'nade' ? 0x4a5a3a : 0xaa8822;
    const g = new THREE.Group();
    if (type === 'nade') for (const dx of [-.12, .12]) { const n = new THREE.Mesh(nadeGeo, nadeMat); n.scale.setScalar(1.6); n.position.x = dx; g.add(n); }
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, type === 'nade' ? 0.1 : 0.38, 0.4), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, metalness: 0.1 }));
    if (type === 'nade') b.position.y = -.14;
    g.add(b);
    if (type === 'hp') { const c1 = new THREE.Mesh(new THREE.BoxGeometry(.3, .08, .08), mat(0xeeeeee)); c1.position.z = .21; const c2 = c1.clone(); c2.rotation.z = Math.PI / 2; g.add(c1, c2); }
    g.position.set(x, groundAt(x, z, py) + 0.55, z); scene.add(g); pickups.push({ m: g, type, x, z, y: g.position.y });
  };
  for (let i = 0; i < 12; i++) { const q = randomFreePos(0.8, true, 0, 0, SCHOOL - 10); if (q) mk(i % 2 ? 'hp' : 'ammo', q.x, q.z, SY + 2); }
  for (const t of [...TOWNS, ...RURAL]) for (const [x, z, py] of t.lootSpots || []) if (Math.random() < 0.45) { const r = Math.random(); mk(r < 0.4 ? 'hp' : r < 0.75 ? 'ammo' : 'nade', x + R(-2, 2), z + R(-2, 2), py); }
}
function updatePickups(dt, time) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.m.visible = Math.abs(p.x - camera.position.x) < 200 && Math.abs(p.z - camera.position.z) < 200;
    if (!p.m.visible) continue;
    p.m.rotation.y += dt * 2; p.m.position.y = p.y + Math.sin(time * 3 + i) * 0.08;
    if (P.alive && P.state === 'ground' && Math.hypot(P.x - p.x, P.z - p.z) < 1.4 && Math.abs(P.y - p.y) < 2) {
      if (p.type === 'hp') {
        if (!P.meds) P.meds = { bandage: 5, firstaid: 2, medkit: 1, energy: 2 };
        P.meds.firstaid = (P.meds.firstaid || 0) + 1;
        if (Math.random() < 0.35) P.meds.medkit = (P.meds.medkit || 0) + 1;
        if (P.hp < 100) P.hp = Math.min(100, P.hp + 35);
        say('+1 Túi cứu thương vào Balo! (Bấm [✚] hoặc phím 8 để bơm)', 2200);
        syncWeaponUI();
      }
      else if (p.type === 'nade') { if (P.grenades >= 6) continue; P.grenades = Math.min(6, P.grenades + 2); say('+2 lựu đạn vào túi', 1200); setUI({ grenades: P.grenades }); }
      else { slots.forEach(s => { if (s) s.res += Math.ceil(s.def.mag * 1.2); }); say('+ Hộp tiếp đạn', 1000); updateAmmo(); updateInv(); }
      sound('pickup', P.x, P.z); scene.remove(p.m); pickups.splice(i, 1);
    }
  }
}

// ---------- audio ----------
const audio = createAudio();
function initAudio() { audio.init(); audio.setVolume(settings.volume); }
function surfaceAt(x, z, y) {
  if (y < SEA + 0.4) return 'water';
  if (buildingRects.some(q => x > q[0] + 3 && x < q[2] - 3 && z > q[1] + 3 && z < q[3] - 3)) return 'floor';
  return roadDistance(x, z) < ROAD_W / 2 ? 'road' : 'grass';
}
// legacy call sites pass (kind, x, z); the player's own sounds play at the camera
function sound(kind, x, z, y) {
  if (!P) return;
  const mine = x === P.x && z === P.z, yy = y !== undefined ? y : mine ? P.y + 1.6 : groundAt(x, z, 1e4) + 1.4;
  const map = { click: 'empty', bot: 'gun:ar', shot: 'gun:ar', step: 'step:' + surfaceAt(x, z, P.y) };
  audio.play(map[kind] || kind, x, yy, z, { mine });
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
    s.material.color.setHex(o.col || 0xffffff); s.material.blending = o.add ? THREE.AdditiveBlending : THREE.NormalBlending; s.material.opacity = o.op || 0.8;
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

  // Giảm sát thương theo mũ (nếu bắn vào đầu) và theo giáp (nếu bắn vào thân)
  let finalDmg = dmg;
  if (head) {
    const hT = GEAR_TIERS.helmet[e.helmet || 0] || GEAR_TIERS.helmet[0];
    finalDmg *= (1 - hT.dmgRed);
  } else {
    const vT = GEAR_TIERS.vest[e.vest || 0] || GEAR_TIERS.vest[0];
    finalDmg *= (1 - vT.dmgRed);
  }

  e.hp -= finalDmg;
  if (e.isPlayer) {
    setUI({ flash: { id: ++uid, amt: Math.min(1, .45 + finalDmg / 40) } });
    shake = Math.max(shake, Math.min(1, finalDmg / 25));
    audio.play('hurt');
  }
  if (att && att.isPlayer && e !== att) {
    setUI({ hit: { id: ++uid, head } });
    dmgNum(e, finalDmg, head);
    audio.play(e.hp <= 0 ? 'kill' : head ? 'head' : 'hit');
  }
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
  else if (r.ter && r.t < 299) {
    const n = terrainNormal(hx, hz); decal(hx, hy, hz, n);
    puff(hx, hy, hz, { n: 5, col: 0x8a7a5a, size: .4, spd: 1.4, life: .6, grav: 2, grow: 2.5, op: .6, dx: n[0] * 1.5, dy: n[1] * 2, dz: n[2] * 1.5 });
  }
  else if (r.wat) puff(hx, SEA + .1, hz, { n: 7, col: 0xd8ecf8, size: .3, spd: 1.5, life: .5, grav: 9, dy: 4, op: .8 });
}
function shootRay(shooter, ox, oy, oz, dx, dy, dz, dmg, mx, my, mz) {
  const r = castRay(ox, oy, oz, dx, dy, dz, 300, shooter);
  tracer(mx, my, mz, ox + dx * r.t, oy + dy * r.t, oz + dz * r.t);
  worldImpact(r, ox, oy, oz, dx, dy, dz);
  if (r.e) hurt(r.e, dmg * (r.head ? 1.8 : 1), shooter, r.head);
}
function playerFire() {
  const w = curW(), d = w.def; w.mag--; fireCd = d.rate; kick = 1;
  // recoil pattern: steady climb that grows over a spray + a side-to-side sway; recovered after you stop firing
  const st = P.stance || 0, climb = d.recoil * (0.85 + Math.min(burstN, 14) * 0.045) * STANCE_SPREAD[st];
  pitch += climb; recoilAcc += climb; yaw += Math.sin(burstN * 0.9 + 0.6) * d.recoil * 0.32 * STANCE_SPREAD[st];
  burstN++; sinceShot = 0;
  shake = Math.max(shake, d.pellets > 1 ? 0.35 : d.type === 'sniper' ? 0.5 : 0.12);
  const moving = Math.hypot(P.vx, P.vz) > 1 ? 1.8 : 1, air = P.ground ? 1 : 2.5, sp = d.spread * (ads ? 0.35 : 1) * moving * air * STANCE_SPREAD[st];
  const cp = Math.cos(pitch), fx = -Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = -Math.cos(yaw) * cp, rx = Math.cos(yaw), rz = -Math.sin(yaw);
  // third person shoots along the crosshair ray from the camera; first person from the eye
  const cam = tppActive(), ox = cam ? camera.position.x : P.x, oy = cam ? camera.position.y : P.y + P.eyeH, oz = cam ? camera.position.z : P.z, dm = d.dmg * RAR[w.rar].m;
  const gx = P.x, gy = P.y + P.eyeH, gz = P.z; // tracers leave the gun, not the camera
  const mx = gx + fx * 1.0 + rx * 0.22, my = gy - 0.18 + fy, mz = gz + fz * 1.0 + rz * 0.22;
  for (let i = 0; i < d.pellets; i++) {
    let dx = fx + rx * R(-sp, sp), dy = fy + R(-sp, sp), dz = fz + rz * R(-sp, sp); const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    fireBullet(P, ox, oy, oz, dx, dy, dz, dm, mx, my, mz, d);
  }
  flashSprite.visible = true; flashSprite.material.rotation = Math.random() * 6; flashSprite.scale.setScalar(R(.35, .6)); flashT = 0.05;
  muzzleLight.position.set(mx, my, mz); muzzleLight.intensity = 6;
  puff(mx, my, mz, { n: 2, col: 0xaaaaaa, size: .25, spd: .8, life: .5, grav: -.5, grow: 3, op: .35, dx: fx * 2, dz: fz * 2 });
  // shell casing
  puff(ox + rx * .25 + fx * .4, oy - .2, oz + rz * .25 + fz * .4, { n: 1, col: 0xe8b84a, size: .05, spd: 1, life: .6, grav: 14, dx: rx * 2.5, dy: 2 });
  audio.play('gun:' + d.type, P.x, P.y + 1.6, P.z, { mine: true });
  updateAmmo(); updateInv();
  if (w.mag <= 0) startReload();

  if (socket.connected) {
    socket.emit('player:fire', { mx, my, mz, weaponId: d.id });
  }
}
let flashT = 0, burstN = 0, recoilAcc = 0, sinceShot = 1;
// ---------- ballistics: player bullets travel at muzzle velocity and drop under gravity ----------
const MUZZLE = { pistol: 360, smg: 400, ar: 880, shotgun: 380, sniper: 940 };
const bullets = [];
function fireBullet(owner, ox, oy, oz, dx, dy, dz, dmg, mx, my, mz, def) {
  const v = MUZZLE[def.type] || 800;
  bullets.push({ owner, x: ox, y: oy, z: oz, vx: dx * v, vy: dy * v, vz: dz * v, dmg, life: 2.5, tx: mx, ty: my, tz: mz, first: true });
}
function updateBullets(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i], sp = Math.hypot(b.vx, b.vy, b.vz), seg = sp * dt, dx = b.vx / sp, dy = b.vy / sp, dz = b.vz / sp;
    const r = castRay(b.x, b.y, b.z, dx, dy, dz, seg, b.owner);
    const hit = r.t < seg - 1e-3, ex = b.x + dx * r.t, ey = b.y + dy * r.t, ez = b.z + dz * r.t;
    tracer(b.first ? b.tx : b.x, b.first ? b.ty : b.y, b.first ? b.tz : b.z, ex, ey, ez); b.first = false;
    if (hit) {
      worldImpact(r, b.x, b.y, b.z, dx, dy, dz);
      if (r.e) hurt(r.e, b.dmg * (r.head ? 1.8 : 1), b.owner, r.head);
      else if (!r.wat) audio.play('impact', ex, ey, ez);
      bullets.splice(i, 1); continue;
    }
    b.x = ex; b.y = ey; b.z = ez; b.vy -= 9.8 * dt;
    if ((b.life -= dt) <= 0) bullets.splice(i, 1);
  }
}
function botFire(b, t) {
  const d = b.w.def, ox = b.x, oy = b.y + 1.5, oz = b.z;
  const tx = t.x, ty = t.y + R(0.7, 1.55) * STANCE_H[t.stance || 0], tz = t.z;
  let dx = tx - ox, dy = ty - oy, dz = tz - oz; const dist = Math.hypot(dx, dy, dz); dx /= dist; dy /= dist; dz /= dist;
  const err = (0.012 + dist * 0.0016) * b.skill + (d.pellets > 1 ? 0.04 : 0);
  const dm = d.dmg * RAR[b.w.rar].m * 0.36;
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  for (let i = 0; i < d.pellets; i++) {
    let ex = dx + R(-err, err), ey = dy + R(-err, err), ez = dz + R(-err, err); const l = Math.hypot(ex, ey, ez); ex /= l; ey /= l; ez /= l;
    shootRay(b, ox, oy, oz, ex, ey, ez, dm, ox + fx * 0.9, oy - 0.3, oz + fz * 0.9);
  }
  puff(ox + fx * .9, oy - .3, oz + fz * .9, { n: 3, col: 0xffc060, size: .5, spd: .5, life: .08, grav: 0, add: true, op: 1 });
  audio.play('gun:' + (d.type || 'ar'), b.x, b.y + 1.5, b.z);
}

// ---------- air drops: a crate parachutes into the play zone with top-tier loot + red smoke ----------
const drops = [];
function spawnAirdrop() {
  let x = 0, z = 0;
  for (let i = 0; i < 40; i++) {
    const a = R(0, 6.28), r = R(0, Math.min(zone.r, HALF) * 0.6); x = clamp(zone.cx + Math.cos(a) * r, -HALF + 200, HALF - 200); z = clamp(zone.cz + Math.sin(a) * r, -HALF + 200, HALF - 200);
    if (terrainHeight(x, z) > SEA + 2) break;
  }
  const g = new THREE.Group();
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.6), pbrMat({ col: 0x8a2a22, roughness: 0.6, metalness: 0.3 }));
  crate.position.y = 0.55; crate.castShadow = true; g.add(crate);
  for (const [w, d] of [[1.7, .12], [.12, 1.7]]) { const band = new THREE.Mesh(new THREE.BoxGeometry(w, 1.14, d), pbrMat({ col: 0xd8d0c0, roughness: .5, metalness: .2 })); band.position.y = .55; g.add(band); }
  const chute = makeCanopy(0xd83a2a); chute.position.y = 4.6; g.add(chute);
  g.position.set(x, terrainHeight(x, z) + 380, z); scene.add(g);
  drops.push({ g, chute, x, z, landed: false, smokeT: 0, life: 240 });
  say('📦 Hòm thính đang rơi! Xem điểm đỏ trên bản đồ', 4000); audio.play('zone');
}
function updateAirdrops(dt) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i], gy = groundAt(d.x, d.z, d.g.position.y);
    if (!d.landed) {
      d.g.position.y -= 6 * dt; d.g.rotation.y += dt * 0.3;
      if (d.g.position.y <= gy) {
        d.g.position.y = gy; d.landed = true; d.chute.visible = false; audio.play('bounce', d.x, gy, d.z, { g: 1 });
        // the good stuff: legendary sniper/AR + level 3 gear
        spawnLoot(WDEF.awm, 4, d.x + 1.6, gy, d.z, WDEF.awm.mag, WDEF.awm.res);
        spawnLoot(Math.random() < .5 ? WDEF.m416 : WDEF.akm, 4, d.x - 1.6, gy, d.z);
        spawnGearLoot('helmet', 3, d.x, gy, d.z + 1.6); spawnGearLoot('vest', 3, d.x, gy, d.z - 1.6);
        addCollider({ x0: d.x - .8, x1: d.x + .8, z0: d.z - .8, z1: d.z + .8, y0: gy, y1: gy + 1.1 });
      }
    } else if ((d.smokeT -= dt) <= 0 && d.life > 0) {
      d.smokeT = 0.18;
      if (Math.abs(d.x - camera.position.x) < 1200 && Math.abs(d.z - camera.position.z) < 1200) puff(d.x, d.g.position.y + 1.2, d.z, { n: 1, col: 0xd83030, size: 2.2, spd: .6, life: 6, grav: -3.2, grow: 4, op: .55, dy: 3 });
    }
    d.life -= dt;
  }
}

// ---------- grenades ----------
// hold Q (or the mobile button) to cook & aim with a trajectory preview, release to throw; 4s fuse
const NADE_FUSE = 4, NADE_R = 9, NADE_SPEED = 22, NADE_G = 18;
const nades = [];
const nadeGeo = new THREE.SphereGeometry(0.07, 10, 8), nadeMat = new THREE.MeshStandardMaterial({ color: 0x3d4a2c, roughness: .6, metalness: .3 });
const nadeLight = new THREE.PointLight(0xffaa55, 0, 45, 2); scene.add(nadeLight);
let aimNade = false, cookT = 0, nadeLightT = 0, bounceSndT = 0;
const ARC_N = 70, arcGeo = new THREE.BufferGeometry();
arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARC_N * 3), 3));
const arc = new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ color: 0xffe08a, transparent: true, opacity: .85, depthTest: false }));
arc.frustumCulled = false; arc.visible = false; arc.renderOrder = 5; scene.add(arc);
const arcEnd = new THREE.Mesh(new THREE.RingGeometry(.6, .8, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff6a3a, transparent: true, opacity: .8, depthTest: false, side: THREE.DoubleSide }));
arcEnd.visible = false; arcEnd.renderOrder = 5; scene.add(arcEnd);

// one physics step; returns impact speed (for bounce sounds)
function nadeStep(n, dt) {
  n.vy -= NADE_G * dt;
  if (n.y < SEA) { const k = 1 - Math.min(1, dt * 4); n.vx *= k; n.vy *= k; n.vz *= k; }
  n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt;
  let hit = 0;
  const e = .07;
  for (const b of queryBoxes(n.x - .1, n.z - .1, n.x + .1, n.z + .1)) {
    if (n.x < b.x0 - e || n.x > b.x1 + e || n.y < b.y0 - e || n.y > b.y1 + e || n.z < b.z0 - e || n.z > b.z1 + e) continue;
    const pen = [n.x - b.x0 + e, b.x1 + e - n.x, n.y - b.y0 + e, b.y1 + e - n.y, n.z - b.z0 + e, b.z1 + e - n.z];
    let mi = 0; for (let i = 1; i < 6; i++) if (pen[i] < pen[mi]) mi = i;
    const s = mi & 1 ? 1 : -1, ax = mi >> 1;
    if (ax === 0) { n.x += s * pen[mi]; hit = Math.max(hit, Math.abs(n.vx)); n.vx = -n.vx * .4; n.vz *= .7; }
    else if (ax === 1) { n.y += s * pen[mi]; hit = Math.max(hit, Math.abs(n.vy)); n.vy = -n.vy * .35; n.vx *= .65; n.vz *= .65; }
    else { n.z += s * pen[mi]; hit = Math.max(hit, Math.abs(n.vz)); n.vz = -n.vz * .4; n.vx *= .7; }
  }
  const g = groundHeight(n.x, n.z, n.y + .5) + e;
  if (n.y < g) { n.y = g; if (n.vy < 0) { hit = Math.max(hit, -n.vy); n.vy = -n.vy * .35; } n.vx *= .65; n.vz *= .65; }
  return hit;
}
function nadeLaunch() {
  const p = pitch + 0.15, cp = Math.cos(p), fx = -Math.sin(yaw) * cp, fy = Math.sin(p), fz = -Math.cos(yaw) * cp, rx = Math.cos(yaw), rz = -Math.sin(yaw);
  return { x: P.x + fx * .4 + rx * .2, y: P.y + 1.55, z: P.z + fz * .4 + rz * .2, vx: fx * NADE_SPEED + P.vx * .5, vy: fy * NADE_SPEED + 1.5, vz: fz * NADE_SPEED + P.vz * .5 };
}
function throwNade(owner, n, fuse) {
  const m = new THREE.Mesh(nadeGeo, nadeMat); m.castShadow = true; m.position.set(n.x, n.y, n.z); scene.add(m);
  nades.push({ owner, x: n.x, y: n.y, z: n.z, vx: n.vx, vy: n.vy, vz: n.vz, fuse, m, spin: R(6, 14) });
  audio.play('throw', n.x, n.y, n.z);
}
export function startNadeAim() {
  if (!P || !P.alive || P.state !== 'ground' || currentVehicle || aimNade) return;
  if (P.grenades <= 0) { say('Hết lựu đạn!', 900); return; }
  aimNade = true; cookT = 0; audio.play('pin', P.x, P.y + 1.4, P.z);
}
export function releaseNade() {
  if (!aimNade) return;
  aimNade = false; arc.visible = arcEnd.visible = false;
  P.grenades--; throwNade(P, nadeLaunch(), Math.max(0.05, NADE_FUSE - cookT));
  setUI({ grenades: P.grenades, nadeAim: null });
}
function explode(x, y, z, owner) {
  audio.play('explosion', x, y + .5, z);
  nadeLight.position.set(x, y + 1.2, z); nadeLight.intensity = 45; nadeLightT = .35;
  if (y < SEA + .2) puff(x, SEA + .2, z, { n: 26, col: 0xe8f4fb, size: 1.2, spd: 3, life: 1.6, grav: 9, dy: 14, op: .9 });
  else {
    puff(x, y + .6, z, { n: 16, col: 0xffa040, size: 2.2, spd: 4, life: .35, grav: -2, grow: 1.5, add: true, op: 1 });
    puff(x, y + .6, z, { n: 8, col: 0xfff0b0, size: 1.4, spd: 2, life: .15, grav: 0, add: true, op: 1 });
    puff(x, y + .8, z, { n: 16, col: 0x4a4440, size: 2.4, spd: 2.2, life: 3.2, grav: -1.2, grow: 2.8, op: .55 });
    puff(x, y + .3, z, { n: 22, col: 0x2a2420, size: .14, spd: 11, life: 1.1, grav: 22, dy: 7 });
    puff(x, y + .3, z, { n: 14, col: 0xffd070, size: .08, spd: 14, life: .5, grav: 16, add: true, dy: 5 });
    puff(x, y + .2, z, { n: 12, col: 0x9a8a70, size: 1.6, spd: 5, life: 1.4, grav: 0, grow: 2, op: .5, dy: .5 });
    decal(x, groundAt(x, z, y + .5) + .02, z, [0, 1, 0]); decals[decals.length - 1].scale.setScalar(16);
  }
  for (const e of ents) {
    if (!e.alive || e.state === 'plane') continue;
    const d = Math.hypot(e.x - x, e.y + 1 - y, e.z - z);
    if (d > NADE_R || !losClear(x, y + .4, z, e.x, e.y + 1.1, e.z)) continue;
    hurt(e, 130 * Math.pow(1 - d / NADE_R, 1.4) + 5, owner, false, 'lựu đạn');
  }
  const dc = Math.hypot(camera.position.x - x, camera.position.y - y, camera.position.z - z);
  shake = Math.max(shake, clamp(1.5 * (1 - dc / 45), 0, 1.5));
}
function updateNades(dt) {
  bounceSndT -= dt; nadeLightT -= dt;
  nadeLight.intensity = nadeLightT > 0 ? 45 * nadeLightT / .35 : 0;
  for (let i = nades.length - 1; i >= 0; i--) {
    const n = nades[i];
    for (let s = 0; s < 3; s++) { const hit = nadeStep(n, dt / 3); if (hit > 2.5 && bounceSndT <= 0) { bounceSndT = .06; audio.play('bounce', n.x, n.y, n.z, { g: Math.min(1, hit / 10) }); } }
    n.m.position.set(n.x, n.y, n.z); n.m.rotation.x += n.spin * dt * Math.min(1, Math.hypot(n.vx, n.vz) / 3);
    if ((n.fuse -= dt) <= 0) { explode(n.x, n.y, n.z, n.owner); scene.remove(n.m); nades.splice(i, 1); }
  }
  if (!aimNade) return;
  if (!P.alive || P.state !== 'ground') { aimNade = false; arc.visible = arcEnd.visible = false; setUI({ nadeAim: null }); return; }
  cookT += dt;
  if (cookT >= NADE_FUSE) { // cooked too long: it goes off in your hand
    aimNade = false; arc.visible = arcEnd.visible = false; P.grenades--;
    explode(P.x, P.y + 1, P.z, P); setUI({ grenades: P.grenades, nadeAim: null }); return;
  }
  // trajectory preview
  const n = nadeLaunch(), pos = arcGeo.attributes.position; let k = 0, rest = 0;
  for (; k < ARC_N; k++) {
    pos.setXYZ(k, n.x, n.y, n.z);
    for (let s = 0; s < 3; s++) nadeStep(n, 0.05 / 3);
    if (Math.hypot(n.vx, n.vy, n.vz) < 1.2 && ++rest > 2) break;
  }
  for (let j = k; j < ARC_N; j++) pos.setXYZ(j, n.x, n.y, n.z);
  pos.needsUpdate = true; arc.visible = arcEnd.visible = true; arcEnd.position.set(n.x, n.y + .03, n.z);
  setUI({ nadeAim: Math.ceil((NADE_FUSE - cookT) * 10) / 10 });
}
function botThrow(b, t) {
  const dx = t.x - b.x, dz = t.z - b.z, d = Math.hypot(dx, dz) || 1, th = 0.7, v = Math.min(26, Math.sqrt(NADE_G * d / Math.sin(2 * th)) * R(.9, 1.1));
  b.nades--; b.nadeCd = R(12, 25);
  throwNade(b, { x: b.x, y: b.y + 1.6, z: b.z, vx: dx / d * Math.cos(th) * v, vy: Math.sin(th) * v, vz: dz / d * Math.cos(th) * v }, R(2.4, 3.4));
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
  const g = new THREE.Group();

  // If high-resolution 3D Soldier GLTF is ready, clone with full armature & animations
  if (ASSETS.soldier) {
    const clone = SkeletonUtils.clone(ASSETS.soldier.scene);
    clone.scale.setScalar(1.0);
    clone.position.set(0, 0, 0);
    // Soldier.glb already faces -z (game forward); tint the uniform lightly per bot
    const tint = new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.8);
    const bones = {};
    clone.traverse(child => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.frustumCulled = false; // skinned bounds don't follow the animation
        if (child.material && child.material.name === 'VanguardBodyMat') { child.material = child.material.clone(); child.material.color.copy(tint); }
      }
      if (child.isBone) {
      bones[child.name] = child;
      bones[child.name.replace('mixamorig:', '')] = child;
      bones[child.name.replace('mixamorig', '')] = child;
    }
    });
    g.add(clone);

    const mixer = new THREE.AnimationMixer(clone);
    const actions = {};
    if (ASSETS.soldier.animations && ASSETS.soldier.animations.length) {
      ASSETS.soldier.animations.forEach(clip => {
        actions[clip.name] = mixer.clipAction(clip);
      });
      // Start Idle by default
      if (actions['Idle']) actions['Idle'].play();
    }

    // rifle sits at chest height between the hands (model space, -z forward)
    const holder = new THREE.Group();
    holder.position.set(0.1, 1.32, -0.32);
    clone.add(holder);

    // Tactical Chute
    const chute = makeCanopy(col);
    chute.position.y = 4.4;
    g.add(chute);

    // Head bone attachment for helmet (perfect lock to head bone)
    const headBone = bones['Head'] || bones[':Head'] || bones['mixamorig:Head'];
    if (ASSETS.helmet && headBone) {
      const hlt = ASSETS.helmet.scene.clone();
      hlt.scale.setScalar(0.14);
      hlt.position.set(0, 0.06, 0.02);
      hlt.rotation.set(0, Math.PI, 0);
      headBone.add(hlt);
    }

    g.userData = { isGltf: true, mixer, actions, currentAction: 'Idle', holder, chute, gun: null, model: clone, bones, animAcc: 0 };
    return g;
  }

  // Realistic Procedural Military Tactical Soldier Rig
  const skinMat = pbrMat({ col: 0xdfb48e, roughness: 0.65, metalness: 0.05 });
  const vestMat = pbrMat({ col: 0x222722, roughness: 0.75, metalness: 0.1 });
  const uniformMat = pbrMat({ col: col, roughness: 0.82, metalness: 0.05 });
  const pouchMat = pbrMat({ col: 0x1b1d19, roughness: 0.8, metalness: 0.08 });
  const bootMat = pbrMat({ col: 0x141414, roughness: 0.45, metalness: 0.2 });
  const helmetMat = pbrMat({ col: 0x2b332b, roughness: 0.4, metalness: 0.4 });
  const goggleMat = pbrMat({ col: 0x112233, roughness: 0.05, metalness: 0.8, emissive: 0x091b29, emissiveIntensity: 0.5 });
  const gloveMat = pbrMat({ col: 0x181a18, roughness: 0.6, metalness: 0.15 });

  const bx = (w, h, d, x, y, z, m, parent = g) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = true;
    b.receiveShadow = true;
    parent.add(b);
    return b;
  };
  const cyl = (rt, rb, h, x, y, z, m, parent = g) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 14), m);
    c.position.set(x, y, z);
    c.castShadow = true;
    parent.add(c);
    return c;
  };

  // Torso / Combat Shirt
  bx(0.48, 0.62, 0.28, 0, 1.12, 0, uniformMat);
  // Tactical Molle Body Armor Vest
  bx(0.52, 0.42, 0.32, 0, 1.18, 0, vestMat);
  // Front Molle Pouches & Radio
  bx(0.14, 0.16, 0.09, -0.14, 1.1, -0.17, pouchMat);
  bx(0.14, 0.16, 0.09, 0.14, 1.1, -0.17, pouchMat);
  bx(0.08, 0.18, 0.07, -0.21, 1.25, -0.14, pouchMat); // Radio
  // Utility Belt & Holster
  bx(0.49, 0.14, 0.3, 0, 0.82, 0, pouchMat);
  bx(0.12, 0.18, 0.1, 0.26, 0.72, 0, pouchMat); // Side holster

  // Head & Neck
  cyl(0.08, 0.09, 0.14, 0, 1.48, 0, skinMat); // Neck
  bx(0.24, 0.26, 0.24, 0, 1.62, 0, skinMat);  // Face
  // Tactical Combat Helmet with rails
  bx(0.29, 0.16, 0.29, 0, 1.76, 0, helmetMat);
  cyl(0.15, 0.145, 0.12, 0, 1.74, 0, helmetMat);
  // Tactical Ballistic Goggles
  bx(0.22, 0.065, 0.06, 0, 1.64, -0.13, goggleMat);
  bx(0.25, 0.03, 0.26, 0, 1.64, 0, pouchMat); // Goggle strap

  // Backpack / Parachute harness
  bx(0.36, 0.44, 0.16, 0, 1.15, 0.22, pouchMat);

  // Limbs with knee/elbow pads
  const mkLimb = (x, y, w, h, mainM, endM) => {
    const p = new THREE.Group();
    p.position.set(x, y, 0);
    bx(w, h, w + 0.02, 0, -h / 2, 0, mainM, p);
    if (endM) bx(w * 1.05, h * 0.3, w * 1.12, 0, -h * 0.88, 0.01, endM, p); // Combat boot / Glove
    g.add(p);
    return p;
  };

  const legL = mkLimb(-0.13, 0.72, 0.19, 0.72, uniformMat, bootMat);
  const legR = mkLimb(0.13, 0.72, 0.19, 0.72, uniformMat, bootMat);
  // Knee pads
  bx(0.16, 0.12, 0.07, 0, -0.38, -0.1, vestMat, legL);
  bx(0.16, 0.12, 0.07, 0, -0.38, -0.1, vestMat, legR);

  const armL = mkLimb(-0.33, 1.4, 0.14, 0.58, uniformMat, gloveMat);
  const armR = mkLimb(0.33, 1.4, 0.14, 0.58, uniformMat, gloveMat);

  const holder = new THREE.Group();
  holder.position.set(0.22, 1.18, -0.28);
  g.add(holder);

  const chute = makeCanopy(col);
  chute.position.y = 4.4;
  g.add(chute);

  g.userData = { isGltf: false, legL, legR, armL, armR, holder, chute, gun: null };
  return g;
}

// bots and player spawned before Soldier.glb finished loading get the skinned model now
function upgradeBots() {
  if (!ASSETS.soldier) return;
  if (P && P.mesh && !P.mesh.userData.isGltf) {
    const vis = P.mesh.visible;
    scene.remove(P.mesh);
    P.mesh = makeHuman(0x4a6a8a);
    P.mesh.visible = vis;
    scene.add(P.mesh);
    if (P.w) setBotGun(P);
  }
  for (const e of ents) {
    if (!e.mesh || e.mesh.userData.isGltf || !e.alive) continue;
    const vis = e.mesh.visible; scene.remove(e.mesh);
    e.mesh = makeHuman(e.col || 0x4a6a8a); e.mesh.visible = vis; scene.add(e.mesh);
    if (e.w) setBotGun(e);
  }
}
// two-handed rifle hold on top of the walk/run clip: point upper arms & forearms (model space, -z forward, +x = model's left)
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _mq = new THREE.Quaternion();
const AIM = [['RightArm', [0.25, -0.75, -0.6]], ['RightForeArm', [-0.45, 0.05, -0.9]], ['LeftArm', [-0.3, -0.55, -0.78]], ['LeftForeArm', [0.55, 0.12, -0.83]]];
function pointBone(bone, child, dirModel, model) {
  if (!bone || !child) return;
  model.getWorldQuaternion(_mq);
  const want = _va.set(...dirModel).normalize().applyQuaternion(_mq);
  bone.getWorldQuaternion(_qa);
  const cur = _vb.copy(child.position).normalize().applyQuaternion(_qa);
  _qb.setFromUnitVectors(cur, want).multiply(_qa);                       // desired world rotation
  bone.parent.getWorldQuaternion(_qa); bone.quaternion.copy(_qa.invert().multiply(_qb));
  bone.updateMatrixWorld(true);
}
function aimPose(u) {
  const b = u.bones;
  u.model.updateMatrixWorld(true);
  for (const [name, dir] of AIM) pointBone(b[name], b[name.replace('ForeArm', 'Hand').replace(/Arm$/, 'ForeArm')], dir, u.model);
}

function setBotGun(b) {
  const u = b.mesh.userData;
  if (u.gun) u.holder.remove(u.gun);
  if (!b.w) { u.gun = null; return; }
  u.gun = gunModel(b.w.def, b.w.rar);
  u.gun.scale.setScalar(1.15);
  u.holder.add(u.gun);
}

function animHuman(e, dt) {
  const m = e.mesh;
  if (!m) return;
  const u = m.userData;
  m.position.set(e.x, e.y, e.z);
  m.rotation.y = e.yaw;

  // GLTF Skeletal Animation Handling
  if (u.isGltf) {
    // animation LOD: full rate near the camera, throttled further away, frozen beyond 250m
    const cd = Math.hypot(e.x - camera.position.x, e.z - camera.position.z);
    u.animAcc += dt;
    const every = cd < 40 ? 0 : cd < 120 ? 0.05 : cd < 250 ? 0.15 : Infinity;
    if (u.mixer && u.animAcc >= every) { u.mixer.update(u.animAcc); u.animAcc = 0; if (e.alive && e.w && e.state === 'ground' && cd < 120) aimPose(u); }
    if (!e.alive) {
      // fall over and stay in the last pose
      m.rotation.x += (Math.PI / 2 - m.rotation.x) * Math.min(1, dt * 5);
      if (u.mixer) u.mixer.timeScale = 0;
      return;
    }
    const sp = Math.hypot(e.vx, e.vz);
    let targetAnim = 'Idle';
    if (e.state === 'fall') {
      // Skydiving posture: body tilted forward, arms arched in freefall like PUBG
      targetAnim = 'TPose';
      u.chute.visible = false;
      if (u.gun) u.gun.visible = false;
      m.rotation.x = -1.15;
      const b = u.bones;
      if (b) {
        const la = b['LeftArm'] || b[':LeftArm']; if (la) la.rotation.set(-0.4, 0, -0.6);
        const ra = b['RightArm'] || b[':RightArm']; if (ra) ra.rotation.set(-0.4, 0, 0.6);
        const ll = b['LeftUpLeg'] || b[':LeftUpLeg']; if (ll) ll.rotation.set(0.3, 0, -0.2);
        const rl = b['RightUpLeg'] || b[':RightUpLeg']; if (rl) rl.rotation.set(0.3, 0, 0.2);
      }
    } else if (e.state === 'chute') {
      // Parachuting posture: hanging upright under canopy with legs slightly bent
      targetAnim = 'Idle';
      u.chute.visible = true;
      if (u.gun) u.gun.visible = false;
      m.rotation.x = -0.15;
      const b = u.bones;
      if (b) {
        const la = b['LeftArm'] || b[':LeftArm']; if (la) la.rotation.set(-2.2, 0, -0.3);
        const ra = b['RightArm'] || b[':RightArm']; if (ra) ra.rotation.set(-2.2, 0, 0.3);
      }
    } else {
      m.rotation.x = 0;
      u.chute.visible = false;
      if (u.gun) u.gun.visible = true;
      if (sp > 3.8) targetAnim = 'Run';
      else if (sp > 0.3) targetAnim = 'Walk';
      else targetAnim = 'Idle';
    }

    if (u.currentAction !== targetAnim && u.actions[targetAnim]) {
      if (u.actions[u.currentAction]) u.actions[u.currentAction].fadeOut(0.25);
      u.actions[targetAnim].reset().fadeIn(0.25).play();
      u.currentAction = targetAnim;
    }
    return;
  }

  // Procedural Rig Animation
  if (!e.alive) {
    m.rotation.x += (-Math.PI / 2 - m.rotation.x) * Math.min(1, dt * 7);
    return;
  }
  const sp = Math.hypot(e.vx, e.vz);
  if (e.state === 'fall' || e.state === 'chute') {
    m.rotation.x = e.state === 'fall' ? -1.25 : -0.1;
    u.armL.rotation.set(e.state === 'fall' ? -0.3 : -2.9, 0, e.state === 'fall' ? -1.3 : -0.25);
    u.armR.rotation.set(e.state === 'fall' ? -0.3 : -2.9, 0, e.state === 'fall' ? 1.3 : 0.25);
    u.legL.rotation.set(0.1, 0, -0.35);
    u.legR.rotation.set(0.1, 0, 0.35);
    u.chute.visible = e.state === 'chute';
    if (u.gun) u.gun.visible = false;
    return;
  }
  m.rotation.x = 0;
  u.chute.visible = false;
  if (u.gun) u.gun.visible = true;
  e.phase += sp * dt * 1.7;
  const sw = Math.sin(e.phase) * Math.min(1, sp / 3) * 0.95;
  u.legL.rotation.set(sw, 0, 0);
  u.legR.rotation.set(-sw, 0, 0);
  if (e.w) {
    u.armR.rotation.set(-1.45, 0, 0.1);
    u.armL.rotation.set(-1.25, 0, -0.45);
    u.holder.visible = true;
  } else {
    u.armL.rotation.set(-sw, 0, 0);
    u.armR.rotation.set(sw, 0, 0);
  }
  m.position.y += Math.abs(Math.sin(e.phase)) * Math.min(1, sp / 3) * 0.05;
}

// ---------- bots ----------
// a building within `rad` of (x, z) if there is one, otherwise any building
function pickBuildingSpot(x = 0, z = 0, rad = 1e9) {
  const near = buildingRects.filter(q => Math.hypot((q[0] + q[2]) / 2 - x, (q[1] + q[3]) / 2 - z) < rad);
  if (!near.length) return null;
  const q = near[Math.floor(Math.random() * near.length)]; return { x: R(q[0] + 4, q[2] - 4), z: R(q[1] + 4, q[3] - 4) };
}
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
function spawnBot(i) {
  const b = newEnt(false, 'Bot_' + (i + 1));
  b.state = 'plane'; b.jumpT = R(8, 85); b.skill = R(0.7, 1.5); b.think = R(0, 0.3); b.cool = 0; b.react = 0; b.strafe = 1; b.strafeT = 0; b.wp = null; b.wpT = 0; b.yaw = R(0, 6.28);
  b.w = null; b.landT = 0; b.burst = 0; b.ammo = 0; b.nades = Math.random() < 0.6 ? 1 + Math.floor(Math.random() * 2) : 0; b.nadeCd = R(5, 15);
  b.col = SHIRTS[i % SHIRTS.length]; b.mesh = makeHuman(b.col); b.mesh.visible = false; scene.add(b.mesh);
  return b;
}
function botJump(b) {
  b.state = 'fall'; b.x = plane.x + R(-3, 3); b.z = plane.z + R(-3, 3); b.y = plane.y - 3; b.vx = plane.vx * .6; b.vz = 0; b.vy = 0;
  // land somewhere reachable from the jump point (~800m glide)
  const lp = (Math.random() < 0.75 && pickBuildingSpot(b.x, b.z, 750)) || randomFreePos(1, true, b.x, b.z, 500);
  b.tx = lp ? lp.x : b.x; b.tz = lp ? lp.z : b.z; b.deployAlt = R(120, 220); b.mesh.visible = true;
}
function botEquip(b, def, rar) { b.w = { def, rar }; b.ammo = def.mag; setBotGun(b); }
function botUpdate(b, dt) {
  if (b.frozen) return; // dev: __sr.lineup()
  if (b.state === 'plane') { b.jumpT -= dt; if (b.jumpT <= 0) botJump(b); return; }
  if (b.state !== 'ground') {
    const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz) || 1, near = d < 6;
    airControl(b, near ? 0 : dx / d, near ? 0 : dz / d, dt, b.y - terrainHeight(b.x, b.z) < b.deployAlt);
    step(b, dt, true); b.yaw = Math.atan2(-b.vx, -b.vz);
    if (b.ground) { b.state = 'ground'; puff(b.x, b.y + .1, b.z, { n: 4, col: 0xbbb4a0, size: .8, spd: 1.5, life: .6, grow: 2 }); }
    return;
  }
  b.cool -= dt; b.think -= dt; b.strafeT -= dt; b.wpT -= dt; b.react -= dt; b.landT += dt;
  if (b.strafeT <= 0) { b.strafe = Math.random() < 0.5 ? -1 : 1; b.strafeT = R(0.8, 2.2); }
  let wx = 0, wz = 0;
  if (!b.w) { // unarmed → find loot
    const l = nearestLoot(b.x, b.z, 400, true); // bots only pick up guns (gear loot has no def)
    if (l) {
      const dx = l.x - b.x, dz = l.z - b.z, d = Math.hypot(dx, dz) || 1; wx = dx / d; wz = dz / d;
      b.yaw += clamp(angDiff(b.yaw, Math.atan2(-wx, -wz)), -6 * dt, 6 * dt);
      if (d < 1.7 && Math.abs(l.y - b.y) < 2.5) { botEquip(b, l.def, l.rar); removeLoot(l); }
    } else if (b.landT > 12) botEquip(b, WDEF.p92, 0);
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
    b.nadeCd -= dt;
    if (b.nades > 0 && b.nadeCd <= 0 && d > 12 && d < 38 && Math.random() < dt * 0.4) botThrow(b, t);
    if (b.ammo <= 0) { b.cool = def.reload; b.ammo = def.mag; }
    else if (b.cool <= 0 && b.react <= 0 && Math.abs(df) < 0.2) {
      botFire(b, t); b.ammo--;
      if (def.auto) { b.burst--; if (b.burst <= 0) { b.burst = Math.floor(R(3, 9)); b.cool = R(0.5, 1.2); } else b.cool = def.rate * R(1, 1.5); }
      else b.cool = def.rate * R(1.1, 2);
    }
  } else {
    const outside = Math.hypot(b.x - zone.cx, b.z - zone.cz) > zone.r * 0.85;
    if (!b.wp || b.wpT <= 0 || Math.hypot(b.wp.x - b.x, b.wp.z - b.z) < 2) {
      b.wp = outside ? { x: zone.cx + R(-zone.r * 0.5, zone.r * 0.5), z: zone.cz + R(-zone.r * 0.5, zone.r * 0.5) } : ((Math.random() < 0.5 && pickBuildingSpot(b.x, b.z, 300)) || randomFreePos(1, false, b.x, b.z, 150) || { x: b.x, z: b.z });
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
const PLANE_X0 = -4900, PLANE_X1 = 3900;
const plane = { x: PLANE_X0, y: 720, z: 0, vx: 95, mesh: null, t: 0 };
// four-engine military transport (C-130 style), nose towards +x
{
  const g = new THREE.Group();
  const paint = pbrMat({ col: 0xaeb4b8, roughness: 0.45, metalness: 0.35 }), dark = pbrMat({ col: 0x2a2e33, roughness: 0.5, metalness: 0.4 });
  const glass = pbrMat({ col: 0x0f1a24, roughness: 0.05, metalness: 0.9 }), stripe = pbrMat({ col: 0x9a2a22, roughness: 0.5, metalness: 0.2 }), prop = pbrMat({ col: 0x1a1a1a, roughness: 0.6, metalness: 0.3 });
  const add = (geo, m, x, y, z, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; g.add(o); return o; };
  // fuselage: lathe profile along x (tail cone → cabin → rounded nose)
  const prof = [[0.25, -15], [0.9, -13], [1.6, -10], [2.1, -6], [2.25, -2], [2.25, 8], [2.15, 11], [1.85, 13], [1.25, 14.4], [0.45, 15.15], [0, 15.35]].map(([r, y]) => new THREE.Vector2(r, y));
  add(new THREE.LatheGeometry(prof, 28).rotateZ(-Math.PI / 2), paint, 0, 0, 0);
  add(new THREE.CylinderGeometry(2.27, 2.27, 22, 28, 1, true, Math.PI * 1.05, Math.PI * 0.12).rotateZ(-Math.PI / 2), stripe, 1, 0, 0, false);
  add(new THREE.CylinderGeometry(2.27, 2.27, 22, 28, 1, true, -Math.PI * 0.17, Math.PI * 0.12).rotateZ(-Math.PI / 2), stripe, 1, 0, 0, false);
  // cockpit glazing + cabin windows
  for (const z of [-.7, 0, .7]) add(new THREE.BoxGeometry(.9, .5, .6), glass, 13.6, 1.25, z, false).rotation.z = -0.5;
  for (let x = -6; x <= 9; x += 2.2) for (const s of [-1, 1]) add(new THREE.BoxGeometry(.45, .45, .05), glass, x, .55, s * 2.24, false);
  // high wing with slight taper
  add(new THREE.BoxGeometry(4.2, .45, 18), paint, 1.5, 2.25, 0);
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(3.4, .38, 11.5), paint, 1.2, 2.3, s * 14.6); add(new THREE.BoxGeometry(2.6, .32, 2.2), paint, .9, 2.3, s * 20.8); }
  // engines with spinning 4-blade props
  plane.props = [];
  for (const z of [-12.6, -6.6, 6.6, 12.6]) {
    add(new THREE.CylinderGeometry(.62, .75, 5, 14).rotateZ(-Math.PI / 2), paint, 2.6, 1.75, z);
    add(new THREE.CylinderGeometry(.5, .2, 1, 12).rotateZ(-Math.PI / 2), dark, .2, 1.75, z);
    add(new THREE.ConeGeometry(.4, .9, 14).rotateZ(-Math.PI / 2), dark, 5.55, 1.75, z);
    const pg = new THREE.Group(); pg.position.set(5.25, 1.75, z);
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.08, 2.1, .32), prop); b.position.y = 1.05; const arm = new THREE.Group(); arm.rotation.x = i * Math.PI / 2; arm.add(b); pg.add(arm); }
    g.add(pg); plane.props.push(pg);
  }
  // tail: fin (extruded trapezoid) + stabiliser
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(6, 0); fin.lineTo(3.8, 7.2); fin.lineTo(1.9, 7.2); fin.closePath();
  const fg = new THREE.ExtrudeGeometry(fin, { depth: .32, bevelEnabled: false }); fg.translate(0, 0, -.16);
  add(fg, paint, -15.2, .9, 0);
  add(new THREE.BoxGeometry(1.2, 1.4, .34), stripe, -12.9, 6.6, 0, false);
  add(new THREE.BoxGeometry(3.8, .26, 14), paint, -13.4, 1.6, 0);
  // landing gear sponsons
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(7, 1.2, .9), paint, 1, -1.6, s * 2.1);
  g.scale.setScalar(1.2); plane.mesh = g; scene.add(g);
}

// ---------- zone ----------
const ZONE_R0 = 5800; // covers the whole 8km island
const zone = { cx: 0, cz: 0, r: ZONE_R0, stage: 0, phase: 'wait', t: 0, from: null, to: null };
const STAGES = [
  { wait: 100, shrink: 80, r: 3000 },
  { wait: 80, shrink: 70, r: 1700 },
  { wait: 60, shrink: 55, r: 900 },
  { wait: 50, shrink: 40, r: 450 },
  { wait: 40, shrink: 30, r: 200 },
  { wait: 30, shrink: 25, r: 80 },
  { wait: 20, shrink: 15, r: 20 },
  { wait: 15, shrink: 10, r: 3 }
];
const ringTex = canvasTex(64, (g, s) => {
  const gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, 'rgba(80,150,255,0)'); gr.addColorStop(.7, 'rgba(80,150,255,.55)'); gr.addColorStop(1, 'rgba(180,220,255,1)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, 3, s);
});
ringTex.repeat.set(36, 3);
const ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1400, 128, 1, true), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
ring.position.y = 600; scene.add(ring);
function resetZone() { Object.assign(zone, { cx: 0, cz: 0, r: ZONE_R0, stage: 0, phase: 'wait', t: 0, from: null, to: null }); }
function updateZone(dt) {
  if (zone.stage >= STAGES.length) return;
  const st = STAGES[zone.stage]; zone.t += dt;
  if (zone.phase === 'wait') {
    if (zone.t >= st.wait) {
      if (zone.stage === 0 || zone.stage === 2) spawnAirdrop();
      zone.phase = 'shrink'; zone.t = 0; zone.from = { cx: zone.cx, cz: zone.cz, r: zone.r };
      // next circle must stay inside the current one and be centred on dry land
      let to = null;
      for (let i = 0; i < 30 && !to; i++) {
        const a = R(0, 6.28), m = Math.max(0, Math.min(zone.r, HALF * 0.95) - st.r) * R(0.1, 0.7), cx = zone.cx + Math.cos(a) * m, cz = zone.cz + Math.sin(a) * m;
        if (terrainHeight(cx, cz) > SEA + 2 && Math.abs(cx) < HALF - 300 && Math.abs(cz) < HALF - 300) to = { cx, cz, r: st.r };
      }
      zone.to = to || { cx: zone.cx, cz: zone.cz, r: st.r }; say('⚠ Vòng bo đang thu nhỏ!');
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
    if (spaceEdge || plane.x > PLANE_X1) { P.state = 'fall'; P.y -= 3; P.vx = plane.vx * .7; P.vy = 0; say('Nhảy! Nhìn các vị trí nhà để loot súng', 4500); sound('whoosh', P.x, P.z); shake = .6; }
    spaceEdge = false; return;
  }
  // Interactive Vehicle Driving (Press F to Enter/Exit Vehicle)
  if (currentVehicle) {
    const v = currentVehicle;
    driveVehicle(v, dt);

    // Player sits inside vehicle
    P.x = v.x;
    P.y = v.y;
    P.z = v.z;
    P.vx = -Math.sin(v.yaw) * v.speed;
    P.vz = -Math.cos(v.yaw) * v.speed;
    P.yaw = v.yaw;

    // Water splash check if vehicle drives through river
    if (v.y <= SEA && Math.abs(v.speed) > 1) {
      puff(v.x, SEA + 0.2, v.z, { n: 4, col: 0x90c0ea, size: 0.8, spd: 3, life: 0.4, add: true });
    }

    spaceEdge = false;
    return;
  }

  const fx = clamp((keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + stick.y, -1, 1), sx = clamp((keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x, -1, 1), len = Math.max(1, Math.hypot(fx, sx));
  const s = Math.sin(yaw), c = Math.cos(yaw), wx = (-s * fx + c * sx) / len, wz = (-c * fx - s * sx) / len;
  P.yaw = yaw;
  if (P.state !== 'ground') {
    airControl(P, wx, wz, dt, spaceEdge); step(P, dt, true);
    if (P.ground) { P.state = 'ground'; puff(P.x, P.y + .1, P.z, { n: 12, col: 0xbbb4a0, size: 1, spd: 2.5, life: .8, grow: 2.5 }); shake = .4; say('Đã đáp xuống! Nhặt súng & túi y tế để tác chiến', 3500); }
    playerCanopy.visible = P.state === 'chute' && (!P.mesh || !P.mesh.userData.chute);
    playerCanopy.position.set(P.x, P.y + 4.4, P.z);
  } else {
    // Water wading mechanics
    const inWater = P.swim || P.y <= SEA + 0.1;
    if (inWater && Math.hypot(P.vx, P.vz) > 1 && Math.random() < 0.3) {
      puff(P.x, SEA + 0.1, P.z, { n: 2, col: 0xa0d0f0, size: 0.4, spd: 1.5, life: 0.3, add: true });
    }

    sprinting = (!!keys.ShiftLeft || Math.hypot(stick.x, stick.y) > 0.95) && fx > 0 && !ads;
    if (sprinting && P.stance === 1) P.stance = 0;           // sprinting stands you up from a crouch
    if (inWater) P.stance = 0;
    const baseSpeed = (inWater ? 3.5 : ads ? 3.2 : sprinting && !P.stance ? 9 : 6) * STANCE_SPD[P.stance || 0];
    P.eyeH += (STANCE_EYE[P.stance || 0] - P.eyeH) * Math.min(1, dt * 10);
    const k = Math.min(1, dt * (P.ground ? 12 : 1.5));
    P.vx += (wx * baseSpeed - P.vx) * k; P.vz += (wz * baseSpeed - P.vz) * k;
    if (spaceEdge && P.ground && !P.swim) { if (P.stance) P.stance = 0; else P.vy = 7.2; }
    step(P, dt, false);
    const sp = Math.hypot(P.vx, P.vz);
    if (P.ground && sp > 1) { P.phase += sp * dt * 1.5; stepT -= dt * sp; if (stepT <= 0) { stepT = 3.2; sound('step', P.x, P.z); } }
  }
  spaceEdge = false;
}

// ---------- vehicles ----------
const CAR_HALF_W = 1.0, CAR_HALF_L = 2.15, CAR_MAX = 31, CAR_REV = 9;
// distance from a point to the car's (rotated) body rectangle
function carDist(v, x, z) {
  const dx = x - v.x, dz = z - v.z, c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  const lx = dx * c - dz * s, lz = dx * s + dz * c; // into car space (car forward = -z)
  return Math.hypot(Math.max(0, Math.abs(lx) - CAR_HALF_W), Math.max(0, Math.abs(lz) - CAR_HALF_L));
}
function nearestVehicle(maxD = 2.2) {
  let best = null, bd = maxD;
  for (const v of vehicles) { if (v.driver || Math.abs(v.y - P.y) > 3) continue; const d = carDist(v, P.x, P.z); if (d < bd) { bd = d; best = v; } }
  return best;
}
// does the car body overlap any solid box at (x, z, yaw)? checks corners + side midpoints
function carBlocked(v, x, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), y0 = v.y + 0.5, y1 = v.y + 1.6;
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const px = x + (lx * CAR_HALF_W) * c + (lz * CAR_HALF_L) * s, pz = z - (lx * CAR_HALF_W) * s + (lz * CAR_HALF_L) * c;
    for (const b of queryBoxes(px - .05, pz - .05, px + .05, pz + .05)) if (px > b.x0 && px < b.x1 && pz > b.z0 && pz < b.z1 && b.y1 > y0 && b.y0 < y1) return true;
  }
  return false;
}
function driveVehicle(v, dt) {
  const throttle = clamp((keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + stick.y, -1, 1), steer = clamp((keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0) - stick.x, -1, 1);
  const brake = keys.Space;
  // engine / reverse / braking
  if (throttle > 0) v.speed += (v.speed < 0 ? 30 : 14 * (1 - Math.max(0, v.speed) / CAR_MAX)) * throttle * dt;
  else if (throttle < 0) v.speed += (v.speed > 0 ? 26 : 8 * (1 + v.speed / CAR_REV)) * throttle * dt;
  v.speed -= v.speed * (brake ? 3.2 : throttle ? 0.15 : 0.55) * dt; // handbrake / rolling resistance
  if (Math.abs(v.speed) < 0.05 && !throttle) v.speed = 0;
  // steering grows with speed, tightens a little at high speed, inverts when reversing
  const sp = Math.abs(v.speed), turn = steer * Math.min(1, sp / 6) * (1.9 - Math.min(0.8, sp / 40)) * Math.sign(v.speed || 1);
  const ny = v.yaw + turn * dt;
  // slope slows you uphill
  const fwdX = -Math.sin(ny), fwdZ = -Math.cos(ny), ahead = terrainHeight(v.x + fwdX * 2, v.z + fwdZ * 2) - terrainHeight(v.x - fwdX * 2, v.z - fwdZ * 2);
  v.speed -= clamp(ahead / 4, -0.6, 0.6) * 9.8 * dt;
  const nx = v.x + fwdX * v.speed * dt, nz = v.z + fwdZ * v.speed * dt;
  if (groundAt(nx, nz, v.y + 1.5) < SEA - 0.9) { v.speed *= -0.2; audio.play('splash', nx, SEA, nz); }
  else if (carBlocked(v, nx, nz, ny)) {
    if (sp > 6) { shake = Math.max(shake, Math.min(1, sp / 25)); audio.play('bounce', v.x, v.y + 1, v.z, { g: 1 }); if (sp > 14) hurt(P, (sp - 14) * 2.5, null, false, 'tai nạn'); }
    v.speed *= -0.25;
  } else { v.yaw = ny; v.x = clamp(nx, -HALF - 20, HALF + 20); v.z = clamp(nz, -HALF - 20, HALF + 20); }
  // ride on the ground, pitch & roll with the slope
  const gy = groundAt(v.x, v.z, v.y + 1.5);
  v.y += (gy - v.y) * Math.min(1, dt * 12);
  const hf = terrainHeight(v.x + fwdX * 1.8, v.z + fwdZ * 1.8), hb = terrainHeight(v.x - fwdX * 1.8, v.z - fwdZ * 1.8);
  const rX = Math.cos(v.yaw), rZ = -Math.sin(v.yaw), hr = terrainHeight(v.x + rX, v.z + rZ), hl = terrainHeight(v.x - rX, v.z - rZ);
  v.pitch = (v.pitch || 0) + (Math.atan2(hf - hb, 3.6) - (v.pitch || 0)) * Math.min(1, dt * 8);
  v.roll = (v.roll || 0) + (Math.atan2(hr - hl, 2) - (v.roll || 0)) * Math.min(1, dt * 8);
  v.mesh.position.set(v.x, v.y, v.z);
  v.mesh.rotation.set(v.pitch, v.yaw, v.roll, 'YXZ');
  // run people over
  if (sp > 7) for (const e of ents) {
    if (e === P || !e.alive || e.state !== 'ground' || Math.abs(e.y - v.y) > 2) continue;
    if (carDist(v, e.x, e.z) < 0.5) { hurt(e, sp * 5, P, false, 'tông xe'); e.vx += fwdX * sp; e.vz += fwdZ * sp; e.vy = 5; }
  }
  // chase camera: swing back behind the car when the player isn't looking around
  if (sp > 3 && performance.now() - lastLookT > 1200) yaw += angDiff(yaw, v.yaw + (v.speed < 0 ? Math.PI : 0)) * Math.min(1, dt * 2.2);
  setUI({ speed: Math.round(sp * 3.6) });
}
let lastLookT = 0;
function toggleVehicle() {
  if (currentVehicle) {
    // get out on the left side, or the right side if that's blocked
    const v = currentVehicle, c = Math.cos(v.yaw), s = Math.sin(v.yaw);
    let ex = v.x - c * 2.1, ez = v.z + s * 2.1;
    if (insideSolid(ex, ez, v.y + 0.3, 0.4)) { ex = v.x + c * 2.1; ez = v.z - s * 2.1; }
    P.x = ex; P.z = ez; P.y = groundAt(ex, ez, v.y + 2); P.vx = P.vz = 0;
    v.driver = null; currentVehicle = null;
    setUI({ speed: null });
    say('Đã rời khỏi xe', 1200);
    return;
  }
  const best = nearestVehicle();
  if (best) {
    currentVehicle = best; best.driver = P; P.stance = 0;
    say('Đã lên xe! [W/S] Ga/Lùi · [A/D] Lái · [SPACE] Phanh tay · [F] Xuống', 3000);
  } else say('Không có xe ở gần', 900);
}
let reloadAnim = 0;
function updateWeapon(dt) {
  if (!P.alive || P.state !== 'ground') { gunGroup.visible = false; return; }
  const w = curW();
  fireCd -= dt; kick = Math.max(0, kick - dt * 9); flashT -= dt;
  // recoil recovery once the trigger is released (~75% of the climb comes back)
  sinceShot += dt;
  if (sinceShot > 0.14) { burstN = 0; if (recoilAcc > 0) { const r = Math.min(recoilAcc, dt * 0.8); pitch -= r * 0.75; recoilAcc -= r; } }
  if (flashT <= 0) { flashSprite.visible = false; muzzleLight.intensity = 0; }
  if (w) {
    const d = w.def;
    if (reloadT > 0) { reloadT -= dt; if (reloadT <= 0) { const take = Math.min(d.mag - w.mag, w.res); w.mag += take; w.res -= take; reloadT = 0; updateAmmo(); updateInv(); } }
    if (mouseDown && fireCd <= 0 && reloadT <= 0 && (d.auto || fireEdge)) { if (w.mag > 0) playerFire(); else startReload(); }
  }
  fireEdge = false;
  const currentScope = P?.scope || 'x1';
  const scoped = !!w && ads && (currentScope === 'x2' || currentScope === 'x3' || w.def.type === 'sniper');
  const sp = Math.hypot(P.vx, P.vz), bob = Math.sin(P.phase * 1.3) * Math.min(1, sp / 6);
  reloadAnim += ((reloadT > 0 ? 1 : 0) - reloadAnim) * Math.min(1, dt * 10);
  gunGroup.position.set((ads ? 0 : 0.16) + bob * 0.012, (ads ? -0.12 : -0.17) + Math.abs(bob) * 0.012 - reloadAnim * 0.18, -0.35 + kick * 0.07);
  gunGroup.rotation.set(kick * 0.06 + reloadAnim * 0.6, 0, reloadAnim * 0.4);
  gunGroup.visible = !scoped && !tppActive();
  setUI({ scoped, hasWeapon: !!w, spread: 4 + (sp > 1 ? 8 : 0) + kick * 8 + (ads ? -3 : 0), ads, scopeZoom: currentScope });
}

// ---------- HUD ----------
let mctx = null, miniBg = null;
function buildMiniBg() { miniBg = world.minimap(buildingRects); }

// radar around the player; hold M for the whole island
function drawMini() {
  if (!miniBg) return;
  // Also draw to Big Map Canvas if open
  if (bmctx && (mapOpen || keys.KeyM)) {
    const E = world.MM_EXT, s = 300 / E;
    bmctx.clearRect(0, 0, 600, 600); bmctx.save();
    bmctx.translate(300, 300);
    bmctx.fillStyle = '#1e5a78'; bmctx.fillRect(-300, -300, 600, 600);
    bmctx.drawImage(miniBg, -E * s, -E * s, E * 2 * s, E * 2 * s);
    // Safe Zone and Play Zone
    bmctx.strokeStyle = '#ffffff'; bmctx.lineWidth = 3; bmctx.beginPath(); bmctx.arc(zone.cx * s, zone.cz * s, zone.r * s, 0, 7); bmctx.stroke();
    if (zone.phase === 'wait' && zone.stage < STAGES.length) {
      bmctx.strokeStyle = '#38bdf8'; bmctx.lineWidth = 2; bmctx.beginPath(); bmctx.arc(zone.cx * s, zone.cz * s, STAGES[zone.stage].r * s, 0, 7); bmctx.stroke();
    }
    // Airdrops on Big Map
    for (const d of drops) { bmctx.fillStyle = '#ef4444'; bmctx.fillRect(d.x * s - 5, d.z * s - 5, 10, 10); bmctx.strokeStyle = '#fff'; bmctx.lineWidth = 1.5; bmctx.strokeRect(d.x * s - 5, d.z * s - 5, 10, 10); }
    // Towns labels
    bmctx.font = 'bold 11px sans-serif'; bmctx.textAlign = 'center'; bmctx.fillStyle = '#ffffff';
    for (const t of TOWNS) { bmctx.fillText(t.name.toUpperCase(), t.x * s, t.z * s - 6); bmctx.fillStyle = '#ffd24a'; bmctx.beginPath(); bmctx.arc(t.x * s, t.z * s, 3, 0, 7); bmctx.fill(); bmctx.fillStyle = '#ffffff'; }
    // Player arrow on Big Map
    bmctx.save(); bmctx.translate(P.x * s, P.z * s); bmctx.rotate(yaw);
    bmctx.fillStyle = '#ffd24a'; bmctx.strokeStyle = '#000000'; bmctx.lineWidth = 2;
    bmctx.beginPath(); bmctx.moveTo(0, -9); bmctx.lineTo(6, 7); bmctx.lineTo(0, 4); bmctx.lineTo(-6, 7); bmctx.closePath();
    bmctx.fill(); bmctx.stroke(); bmctx.restore();
    bmctx.restore();
  }
  if (!mctx) return;
  const full = false, E = world.MM_EXT, half = 420, s = 85 / half, cx = P.x, cz = P.z;
  mctx.clearRect(0, 0, 170, 170); mctx.save(); mctx.beginPath(); mctx.arc(85, 85, 85, 0, 7); mctx.clip();
  mctx.translate(85, 85);
  if (!full) mctx.rotate(-yaw);
  mctx.fillStyle = '#1e5a78'; mctx.fillRect(-170, -170, 340, 340);
  mctx.drawImage(miniBg, (-E - cx) * s, (-E - cz) * s, E * 2 * s, E * 2 * s);
  mctx.strokeStyle = '#fff'; mctx.lineWidth = 2.5; mctx.beginPath(); mctx.arc((zone.cx - cx) * s, (zone.cz - cz) * s, zone.r * s, 0, 7); mctx.stroke();
  if (zone.phase === 'wait' && zone.stage < STAGES.length) {
    mctx.strokeStyle = '#38bdf8'; mctx.lineWidth = 1.5; mctx.beginPath(); mctx.arc((zone.cx - cx) * s, (zone.cz - cz) * s, STAGES[zone.stage].r * s, 0, 7); mctx.stroke();
  }
  for (const d of drops) { mctx.fillStyle = '#ef4444'; mctx.fillRect((d.x - cx) * s - 3.5, (d.z - cz) * s - 3.5, 7, 7); mctx.strokeStyle = '#fff'; mctx.lineWidth = 1; mctx.strokeRect((d.x - cx) * s - 3.5, (d.z - cz) * s - 3.5, 7, 7); }
  mctx.fillStyle = '#38bdf8';
  for (const v of vehicles) mctx.fillRect((v.x - cx) * s - 2, (v.z - cz) * s - 2, 4, 4);
  if (full) {
    mctx.font = 'bold 7px sans-serif'; mctx.textAlign = 'center'; mctx.fillStyle = '#fff';
    for (const t of TOWNS) mctx.fillText(t.name, t.x * s, t.z * s - 3);
    if (P.state === 'plane') { mctx.strokeStyle = 'rgba(255,255,255,.7)'; mctx.setLineDash([3, 3]); mctx.beginPath(); mctx.moveTo(PLANE_X0 * s, plane.z * s); mctx.lineTo(PLANE_X1 * s, plane.z * s); mctx.stroke(); mctx.setLineDash([]); }
  }
  mctx.restore();
  mctx.save();
  mctx.translate(full ? 85 + P.x * s : 85, full ? 85 + P.z * s : 85);
  if (full) mctx.rotate(-yaw);
  mctx.fillStyle = '#facc15'; mctx.strokeStyle = '#000'; mctx.lineWidth = 1.5;
  mctx.beginPath(); mctx.moveTo(0, -8); mctx.lineTo(5, 6); mctx.lineTo(-5, 6); mctx.closePath();
  mctx.fill(); mctx.stroke();
  mctx.restore();
}
function updateHUD() {
  setUI({ carNear: !currentVehicle && P.alive && P.state === 'ground' && !!nearestVehicle(), driving: !!currentVehicle });
  const alive = ents.filter(e => e.alive).length; let zt = '';
  if (zone.stage < STAGES.length) { const st = STAGES[zone.stage], left = Math.max(0, Math.ceil((zone.phase === 'wait' ? st.wait : st.shrink) - zone.t)); zt = (zone.phase === 'wait' ? 'Bo thu sau ' : 'Đang thu bo ') + left + 's'; }
  setUI({
    hp: Math.max(0, Math.ceil(P.hp)), kills: P.kills, alive, zoneText: zt, phase: P.state, alt: Math.max(0, Math.round(P.y - terrainHeight(P.x, P.z))), yaw,
    outside: P.state === 'ground' && P.alive && Math.hypot(P.x - zone.cx, P.z - zone.cz) > zone.r,
    mapOpen: !!keys.KeyM || mapOpen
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
let playing = false, started = false, last = performance.now(), gtime = 0, netSyncAcc = 0;
const remotePlayers = new Map(); // socketId -> { ent, mesh }

// Lắng nghe các sự kiện đồng bộ từ Socket.io Server
if (typeof window !== 'undefined') {
  socket.on('player:moved', (data) => {
    if (!playing || !P) return;
    let rp = remotePlayers.get(data.socketId);
    if (!rp) {
      const e = newEnt(false, data.nickname || 'Chiến binh');
      e.socketId = data.socketId;
      e.mesh = makeHuman(SHIRTS[Math.floor(Math.random() * SHIRTS.length)]);
      e.mesh.visible = true;
      scene.add(e.mesh);
      rp = { ent: e, mesh: e.mesh };
      remotePlayers.set(data.socketId, rp);
      ents.push(e);
    }
    const e = rp.ent;
    e.x = data.x;
    e.y = data.y;
    e.z = data.z;
    e.yaw = data.yaw;
    e.pitch = data.pitch;
    e.state = data.state;
    e.hp = data.hp;
    if (data.wDefId && (!e.w || e.w.def.id !== data.wDefId)) {
      botEquip(e, WDEF[data.wDefId] || WDEF.ar, data.wRar || 1);
    }
  });

  socket.on('player:fired', (data) => {
    const rp = remotePlayers.get(data.socketId);
    if (rp && rp.ent) {
      puff(data.mx, data.my, data.mz, { n: 2, col: 0xffaa33, size: .4, spd: 1, life: .1, add: true });
      sound('shot', data.mx, data.mz);
    }
  });

  socket.on('player:damaged', (data) => {
    if (P && data.targetId === socket.id) {
      hurt(P, data.dmg, null, data.head, 'đạn bắn');
    }
  });

  socket.on('player:killed', (data) => {
    feed(`${data.killerName}|${data.victimName}`, data.head);
    if (data.killerId === socket.id) {
      banner('HẠ GỤC ' + data.victimName.toUpperCase() + (data.head ? ' · BẮN ĐẦU' : ''));
    }
  });

  socket.on('player:left', (data) => {
    const rp = remotePlayers.get(data.socketId);
    if (rp) {
      if (rp.mesh) scene.remove(rp.mesh);
      const idx = ents.indexOf(rp.ent);
      if (idx !== -1) ents.splice(idx, 1);
      remotePlayers.delete(data.socketId);
    }
  });
}

function resetGame() {
  for (const e of ents) if (e.mesh) scene.remove(e.mesh);
  for (const l of loots) scene.remove(l.holder); loots = [];
  remotePlayers.clear();
  ents.length = 0; over = false;
  plane.x = PLANE_X0; plane.z = R(-2600, 2600); plane.t = 0;
  
  const playerName = authState.user?.nickname || 'Bạn';
  P = newEnt(true, playerName); P.state = 'plane'; P.x = plane.x; P.y = plane.y; P.z = plane.z; P.vx = plane.vx;
  P.stance = 0; P.eyeH = STANCE_EYE[0]; P.mesh = makeHuman(0x4a6a8a); P.mesh.visible = false; scene.add(P.mesh);
  bullets.length = 0; burstN = 0; recoilAcc = 0;
  yaw = -Math.PI / 2 + 0.5; pitch = -0.35; cur = 0; slots = [null, null, null]; reloadT = 0;
  P.grenades = 2; aimNade = false; arc.visible = arcEnd.visible = false;
  for (const n of nades) scene.remove(n.m); nades.length = 0;
  for (const d of drops) scene.remove(d.g); drops.length = 0;
  setUI({ grenades: P.grenades, nadeAim: null });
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
    setUI({ screen: 'over', result: { id: ++uid, won, rank, kills: P.kills, survived: Math.round(gtime) } }); flushUI(true);
  }, won ? 1500 : 2200);
}
export function lock() {
  const c = renderer.domElement;
  if (!document.pointerLockElement && (c.requestPointerLock || c.mozRequestPointerLock || c.webkitRequestPointerLock)) {
    try {
      const fn = c.requestPointerLock || c.mozRequestPointerLock || c.webkitRequestPointerLock;
      const p = fn.call(c);
      if (p && p.catch) p.catch(() => { });
    } catch (e) { }
  }
}

function debugGround() {
  P.state = 'ground'; P.x = 4; P.z = -10; P.y = SY; P.vy = 0; yaw = 0.15; pitch = -0.05; gtime = 30; { const m = location.search.match(/yaw=([0-9.-]+)/); if (m) yaw = +m[1]; }
  slots[0] = { def: WDEF.m416, rar: 3, mag: 30, res: 90 }; slots[1] = { def: WDEF.awm, rar: 4, mag: 5, res: 15 }; cur = 0; buildGun(); updateAmmo(); updateInv();
  for (const e of ents) if (!e.isPlayer) { e.state = 'ground'; e.mesh.visible = true; e.x = R(-20, 20); e.z = R(-6, 14); e.y = SY; if (Math.random() < .6) botEquip(e, WDEF.m416, 1); }
}
export function startMatch() {
  initAudio();
  // phones: fullscreen + lock to landscape (must run inside the tap that starts the match)
  if (IS_TOUCH && document.documentElement.requestFullscreen && !document.fullscreenElement) {
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => { })).catch(() => { });
  }
  if (!started) {
    resetGame();
    started = true;
    if (/[?&]ground/.test(location.search)) debugGround();
  }
  playing = true;
  last = performance.now();
  setUI({ screen: 'playing' });
  flushUI(true);
  lock();
}
export function resumeMatch() {
  playing = true;
  last = performance.now();
  setUI({ screen: 'playing' });
  flushUI(true);
  lock();
}
export function leaveToMenu() {
  playing = false;
  started = false;
  if (document.exitPointerLock) document.exitPointerLock();
  setUI({ screen: 'menu' });
  flushUI(true);
}

document.addEventListener('pointerlockchange', () => {
  // Chỉ chuyển sang paused nếu đang trong trận, game chưa kết thúc và người chơi chủ động nhấn Esc
  if (!document.pointerLockElement && playing && !over && !AUTO) {
    // Không ép pause ngay nếu đang chuyển cảnh; người dùng có thể nhấp chuột bất kỳ đâu để khóa lại
  }
});
// ---------- touch controls (MobileControls.jsx drives these) ----------
export const IS_TOUCH = typeof window !== 'undefined' && (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) && !matchMedia('(pointer: fine)').matches;
const stick = { x: 0, y: 0 };
let mapOpen = false;
export function touchMove(x, y) { stick.x = clamp(x, -1, 1); stick.y = clamp(y, -1, 1); }
export function touchLook(dx, dy) {
  if (!playing) return;
  const sens = 0.0042 * settings.sens * (camera.fov / 75);
  lastLookT = performance.now();
  yaw -= dx * sens; pitch = clamp(pitch - dy * sens, -1.5, 1.5);
}
export function touchButton(name, down) {
  if (!playing) return;
  if (name === 'fire' || name === 'fireLeft') { mouseDown = down; if (down) fireEdge = true; return; }
  if (name === 'ads') { if (down) ads = !ads; return; }
  if (name === 'nade') { if (down) startNadeAim(); else releaseNade(); return; }
  if (!down) return;
  if (name === 'jump') spaceEdge = true;
  else if (name === 'reload') startReload();
  else if (name === 'pickup') tryPickup();
  else if (name === 'vehicle') toggleVehicle();
  else if (name === 'scope') cycleScope();
  else if (name === 'drop') dropCurrentWeapon();
  else if (name === 'map') { mapOpen = !mapOpen; setUI({ mapOpen }); say(mapOpen ? 'Đã mở toàn bộ bản đồ [M]' : 'Đã đóng bản đồ [M]', 1000); }
  else if (name === 'view') toggleView();
  else if (name === 'crouch') setStance(1);
  else if (name === 'prone') setStance(2);
  else if (name === 'heal') { const m = ['medkit', 'firstaid', 'bandage', 'energy'].find(k => P && P.meds && P.meds[k] > 0 && (k === 'energy' || P.hp < (MED_TIERS[k] ? MED_TIERS[k].maxHp : 100))); if (m) useMedicalItem(m); else say('Không cần hồi máu', 900); }
  else if (name.startsWith('slot')) switchWeapon(+name.slice(4));
}
addEventListener('keydown', e => {
  if (!playing) return;
  if (!keys[e.code]) {
    if (e.code === 'Space') spaceEdge = true;
    if (e.code === 'KeyR') startReload();
    if (e.code === 'KeyE') tryPickup();
    if (e.code === 'KeyF') toggleVehicle();
    if (e.code === 'KeyQ') startNadeAim();
    if (e.code === 'KeyG') dropCurrentWeapon();
    if (e.code === 'KeyM') { mapOpen = !mapOpen; setUI({ mapOpen }); say(mapOpen ? 'Đã mở toàn bộ bản đồ [M]' : 'Đã đóng bản đồ [M]', 1000); }
    if (e.code === 'KeyB') cycleScope();
    if (e.code === 'KeyV') toggleView();
    if (e.code === 'KeyC') setStance(1);
    if (e.code === 'KeyZ') setStance(2);
    if (e.code === 'Digit1') switchWeapon(0);
    if (e.code === 'Digit2') switchWeapon(1);
    if (e.code === 'Digit3') switchWeapon(2);
    if (e.code === 'Digit7') useMedicalItem('bandage');
    if (e.code === 'Digit8') useMedicalItem('firstaid');
    if (e.code === 'Digit9') useMedicalItem('medkit');
    if (e.code === 'Digit0') useMedicalItem('energy');
  }
  keys[e.code] = true; if (e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'KeyQ') releaseNade(); });
addEventListener('mousedown', e => {
  if (!playing || IS_TOUCH) return;
  // Khóa chuột ngay lập tức khi click chuột vào màn hình trận đấu nếu chưa được khóa
  if (!document.pointerLockElement) {
    lock();
  }
  if (e.button === 0) { mouseDown = true; fireEdge = true; }
  if (e.button === 2) ads = true;
});
addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; if (e.button === 2) ads = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => {
  if (!playing) return;
  // Di chuyển chuột khi pointer lock hoạt động
  if (document.pointerLockElement) {
    const sens = 0.0022 * settings.sens * (camera.fov / 75);
    if (e.movementX || e.movementY) lastLookT = performance.now();
    yaw -= e.movementX * sens;
    pitch = clamp(pitch - e.movementY * sens, -1.5, 1.5);
  }
});

const _v = new THREE.Vector3();
// third person unless aiming down sights (PUBG style), only on foot/parachute
let tpp = true;
const tppActive = () => tpp && !ads && P && P.alive && P.state !== 'plane';
export function setPerspective(val) { tpp = val === 'TPP'; }
export function getPerspective() { return tpp ? 'TPP' : 'FPP'; }
export function setDefaultView(v) { tpp = v === 'TPP'; }
// guns for the lobby arsenal screen
export const weaponList = () => Object.values(WDEF).filter(d => d.type && d.dmg && d.mag);
export function toggleView() { tpp = !tpp; say(tpp ? 'Góc nhìn thứ 3 (TPP)' : 'Góc nhìn thứ nhất (FPP)', 900); }
export function setStance(s) {
  if (!P || !P.alive || P.state !== 'ground' || currentVehicle || P.swim) return;
  P.stance = P.stance === s ? 0 : s; setUI({ stance: P.stance });
}
// player body for third person: mirrors the held weapon, hidden in first person
function updatePlayerBody(dt) {
  if (!P.mesh) return;
  const show = tppActive() && !currentVehicle;
  P.mesh.visible = show;
  if (!show) return;
  const w = curW(), id = w ? w.def.id + w.rar : '';
  if (P.mesh.userData.wid !== id) { P.mesh.userData.wid = id; P.w = w ? { def: w.def, rar: w.rar } : null; setBotGun(P); }
  animHuman(P, dt);
  const m = P.mesh, st = P.stance || 0;
  if (P.state === 'ground') {
    m.rotation.x = st === 2 ? -1.45 : 0;
    m.scale.y = st === 1 ? 0.72 : 1;
    if (st === 2) m.position.y += 0.25;
  }
}
function updateCamera(dt, now) {
  let wf = settings.fov;
  if (!P) return;
  if (P.state === 'plane') {
    const cp = Math.cos(pitch);
    camera.position.set(P.x + Math.sin(yaw) * cp * 48, P.y - Math.sin(pitch) * 48 + 5, P.z + Math.cos(yaw) * cp * 48);
    camera.rotation.set(pitch, yaw, 0);
  } else if (tppActive() || currentVehicle) {
    // third person: over the right shoulder (behind the car when driving); pulled in when a wall is in the way
    const cp = Math.cos(pitch), fx = -Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = -Math.cos(yaw) * cp, rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const car = !!currentVehicle, dist = car ? 7.5 : P.state === 'chute' ? 6 : 3.1, side = car ? 0 : 0.62, up = car ? 1.6 : 0.32;
    const px = P.x + rx * side, py = P.y + (car ? 1.2 : P.eyeH) + up, pz = P.z + rz * side;
    const bx = -fx, by = -fy, bz = -fz, hit = castRay(px, py, pz, bx, by, bz, dist, P);
    const k = Math.max(0.4, Math.min(dist, hit.t - 0.3));
    let cx = px + bx * k, cy = py + by * k, cz = pz + bz * k;
    cy = Math.max(cy, terrainHeight(cx, cz) + 0.35);
    let ox = 0, oy = 0;
    if (shake > 0.01) { ox = R(-1, 1) * shake * 0.04; oy = R(-1, 1) * shake * 0.04; }
    camera.position.set(cx + ox, cy + oy, cz);
    camera.rotation.set(P.alive ? pitch : -0.5, yaw, 0);
    if (P.state === 'fall') wf = 92 + 8 * clamp(-P.vy / 48, 0, 1); else if (P.state === 'chute') wf = 80; else wf = sprinting ? settings.fov + 6 : settings.fov;
  } else {
    const eye = P.alive ? P.eyeH : 5;
    let ox = 0, oy = 0;
    if (shake > 0.01) { ox = R(-1, 1) * shake * 0.03; oy = R(-1, 1) * shake * 0.03; }
    const bob = P.alive && P.state === 'ground' ? Math.sin(P.phase * 2.6) * Math.min(1, Math.hypot(P.vx, P.vz) / 6) * 0.035 : 0;
    camera.position.set(P.x + ox, P.y + eye + bob + oy, P.z);
    camera.rotation.set(P.alive ? pitch : -0.5, yaw, P.alive ? clamp(-(keys.KeyD ? 1 : 0) + (keys.KeyA ? 1 : 0), -1, 1) * 0.012 * Math.min(1, Math.hypot(P.vx, P.vz) / 6) + ox : 0);
    if (P.state === 'fall') wf = 92 + 8 * clamp(-P.vy / 48, 0, 1); else if (P.state === 'chute') wf = 80;
    else if (P.alive) {
      const w = curW();
      if (ads && w) {
        const sc = P.scope || 'x1';
        if (sc === 'x3') wf = 18;
        else if (sc === 'x2') wf = 32;
        else wf = w.def.fov || 52;
      } else {
        wf = sprinting ? settings.fov + 7 : settings.fov;
      }
    }
  }
  shake = Math.max(0, shake - dt * 3);
  camera.fov += (wf - camera.fov) * Math.min(1, dt * (ads ? 14 : 8)); camera.updateProjectionMatrix();
}
function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = (now - last) / 1000, dt = Math.min(0.05, rawDt); last = now;
  if (playing) dynamicResolution(rawDt);
  renderer.info.reset();
  const t = now / 1000;
  clouds.forEach(c => { c.position.x += dt * 3; if (c.position.x > 4600) c.position.x = -4600; });
  if (started && P) {
    if (playing) {
      gtime += dt;
      if (gtime < 14) { plane.x += plane.vx * dt; } else plane.x += plane.vx * dt;
      plane.mesh.position.set(plane.x, plane.y, plane.z); plane.mesh.visible = plane.x < HALF + 1500;
      let pt = performance.now();
      updatePlayer(dt); updateWeapon(dt); updatePlayerBody(dt);
      pt = prof('player', pt);
      for (const e of ents) if (!e.isPlayer && e.alive) botUpdate(e, dt);
      pt = prof('bots', pt);
      if (P.state === 'ground' || gtime > 20) updateZone(dt);
      updatePickups(dt, gtime); updateLoot(dt, gtime); updateNades(dt); updateBullets(dt); updateAirdrops(dt); updateFx(dt);
      pt = prof('items', pt);
      for (const e of ents) if (!e.isPlayer) {
        animHuman(e, dt);
        if (!e.alive && e.deadT !== undefined) { e.deadT -= dt; if (e.deadT <= 0 && e.mesh) { scene.remove(e.mesh); e.mesh = null; } }
      }
      pt = prof('anim', pt);
      ring.scale.set(zone.r, 1, zone.r); ring.position.set(zone.cx, 600, zone.cz); ringTex.offset.y -= dt * 0.25; ringTex.offset.x += dt * 0.02;
      updateHUD(); drawMini(); drawWind();
      pt = prof('hud', pt);
      audio.update(camera, dt, {
        wind: P.state === 'fall' ? clamp(-P.vy / 48, 0, 1) * 0.5 : P.state === 'chute' ? 0.12 : P.y - terrainHeight(P.x, P.z) > 40 ? 0.06 : 0.03,
        plane: plane.x < HALF + 1500 ? plane : null, onPlane: P.state === 'plane',
        vehicle: currentVehicle ? currentVehicle.speed : null, ground: P.state === 'ground'
      });
      
      // Đồng bộ vị trí người chơi lên máy chủ Multiplayer
      netSyncAcc += dt;
      if (netSyncAcc >= 0.05 && socket.connected) {
        netSyncAcc = 0;
        const curWeapon = curW();
        socket.emit('player:sync', {
          x: P.x,
          y: P.y,
          z: P.z,
          yaw: P.yaw,
          pitch,
          hp: P.hp,
          state: P.state,
          wDefId: curWeapon ? curWeapon.def.id : null,
          wRar: curWeapon ? curWeapon.rar : 0
        });
      }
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
  } else if (debugView) {
    camera.position.set(debugView.x, debugView.y, debugView.z); camera.rotation.set(debugView.pitch, debugView.yaw, 0);
  } else {
    camera.position.set(Math.sin(t / 12) * 160, SY + 70, Math.cos(t / 12) * 160); camera.lookAt(0, SY + 4, 0);
    plane.mesh.position.set(-400 + (t * 30) % 800, SY + 180, -240);
  }
  let wt = performance.now();
  world.update(camera.position, dt);
  cullFar(dt);
  wt = prof('world', wt);
  if (plane.props) for (const p of plane.props) p.rotation.x += dt * 40;
  // haze is distance based; push it back with altitude so the island stays readable from the plane
  const alt = Math.max(0, camera.position.y - 120);
  scene.fog.near = 400 + alt * 1.2; scene.fog.far = 2600 + alt * 2.2;
  // follow-light & sky (shadow box sits on the ground under the camera)
  const fx = Math.round(camera.position.x / 4) * 4, fz = Math.round(camera.position.z / 4) * 4, fy = Math.round(Math.max(camera.position.y - 60, terrainHeight(fx, fz)));
  sun.target.position.set(fx, fy, fz); sun.position.set(fx + SUN_OFF.x, fy + SUN_OFF.y, fz + SUN_OFF.z);
  sky.position.copy(camera.position);
  if (usePost()) composer.render(); else renderer.render(scene, camera);
  prof('render', wt);
  uiAcc += dt; if (uiAcc > 0.033) { uiAcc = 0; flushUI(); }
  frameMs += ((performance.now() - now) - frameMs) * 0.05;
}

// dev-only hook for screenshots / a free camera from the console: __sr.view(x, y, z, yaw, pitch)
let debugView = null, frameMs = 0;
// per-section frame timing (EMA, ms) – __sr.stats().prof
const PROF = {};
function prof(k, t0) { const t = performance.now(); PROF[k] = (PROF[k] || 0) + ((t - t0) - (PROF[k] || 0)) * 0.05; return t; }
if (import.meta.env && import.meta.env.DEV && typeof window !== 'undefined') {
  window.__sr = {
    view(x, y, z, yaw = 0, pitch = 0) { debugView = { x, y, z, yaw, pitch }; world.prime(x, y, z); },
    stats: () => ({ frameMs: +frameMs.toFixed(2), prof: Object.fromEntries(Object.entries(PROF).map(([k, v]) => [k, +v.toFixed(2)])), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, boxes: boxes.length, buildings: buildingRects.length, loots: loots.length }),
    ground: terrainHeight,
    houses: () => buildingRects.map(q => [q[0] + 3, q[1] + 3, q[2] - 3, q[3] - 3]),
    planePos: () => plane.mesh.position.toArray(), grass: () => world.grassInfo(),
    // in-match: place the player and aim the camera; bots: line up n bots in front, frozen
    pose(x, z, yw, pt) { P.x = x; P.z = z; P.y = groundAt(x, z, terrainHeight(x, z) + 1); yaw = yw; pitch = pt; },
    THREE, scene, camera, ASSETS, drop: () => spawnAirdrop(),
    toCar() { let b = null, bd = 1e9; for (const v of vehicles) { const d = Math.hypot(v.x - P.x, v.z - P.z); if (d < bd) { bd = d; b = v; } } P.x = b.x - Math.cos(b.yaw) * 1.8; P.z = b.z + Math.sin(b.yaw) * 1.8; P.y = groundAt(P.x, P.z, b.y + 2); P.vx = P.vz = 0; yaw = b.yaw; return +carDist(b, P.x, P.z).toFixed(2); },
    veh: () => ({ cur: currentVehicle ? [currentVehicle.x, currentVehicle.y, currentVehicle.z, currentVehicle.speed].map(v => +v.toFixed(2)) : null, near: vehicles.map(v => [Math.round(v.x), Math.round(v.z), +Math.hypot(v.x - P.x, v.z - P.z).toFixed(1)]).sort((a, b) => a[2] - b[2]).slice(0, 2) }),
    info: () => ({ mouseDown, fireCd: +fireCd.toFixed(2), w: curW() && curW().def.id, mag: curW() && curW().mag, touch: IS_TOUCH, tpp, stance: P.stance, bullets: bullets.length, drops: drops.map(d => [Math.round(d.x), Math.round(d.g.position.y), Math.round(d.z), d.landed]), pitch: +pitch.toFixed(3) }),
    lineup(n = 4, d = 6) { let i = 0; for (const e of ents) if (!e.isPlayer && e.alive && i < n) { e.x = P.x - Math.sin(yaw) * d + (i - (n - 1) / 2) * 2.2; e.z = P.z - Math.cos(yaw) * d; e.y = groundAt(e.x, e.z, 1e4); e.vx = e.vz = 0; e.yaw = yaw + Math.PI + (i - 1) * 0.6; e.frozen = true; i++; } },
    breakdown() {
      const out = {}, fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      scene.traverseVisible(o => { if (!(o.isMesh || o.isSprite || o.isLine || o.isPoints)) return; if (o.frustumCulled && !fr.intersectsObject(o)) return; const k = o.isInstancedMesh ? 'instanced' : o.isSprite ? 'sprite' : o.material && o.material.vertexColors ? 'batch/vc' : o.parent && o.parent !== scene ? 'groupChild' : 'mesh'; out[k] = (out[k] || 0) + 1; });
      return out;
    }, rural: () => RURAL.map(r => [r.x, r.z]),
    player: () => P && { x: +P.x.toFixed(1), y: +P.y.toFixed(1), z: +P.z.toFixed(1), state: P.state, hp: Math.round(P.hp), swim: !!P.swim, alive: ents.filter(e => e.alive).length, landed: ents.filter(e => e.state === 'ground').length }
  };
}

let mounted = false;
export function mountGame(container) {
  if (mounted) return; mounted = true;
  container.appendChild(renderer.domElement); renderer.domElement.style.display = 'block';
  
  // Load 3D GLTF models asynchronously in background
  loadAllAssets().then(() => {
    buildGun();
  }).catch(() => {});

  setTimeout(() => {
    setupPost(); buildEnvironment(); buildWorld(); buildMiniBg(); world.prime(0, SY + 70, 0); applySettings({});
    setUI({ screen: 'menu' }); flushUI(true);
    last = performance.now(); requestAnimationFrame(frame);
    if (AUTO) startMatch();
  }, 60);
}

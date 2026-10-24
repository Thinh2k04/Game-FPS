// ====================== OPEN WORLD – TERRAIN (pure math, deterministic) ======================
// 8km × 8km island: rolling hills, mountain ranges, a river, a lake, the sea, towns and a road network.
// Everything here is seeded so every client (multiplayer) generates the exact same map.

export const MAP = 4000;     // land spans ±4000m
export const EDGE = 5200;    // rendered extent (open sea beyond the island)
export const SEA = 0;
export const ROAD_W = 9;

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0; let t = s;
    t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- gradient noise ----------
const perm = new Uint8Array(512);
{
  const r = rng(1337), p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
}
function grad(h, x, z) {
  switch (h & 7) {
    case 0: return x + z; case 1: return -x + z; case 2: return x - z; case 3: return -x - z;
    case 4: return x; case 5: return -x; case 6: return z; default: return -z;
  }
}
export function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, X = xi & 255, Z = zi & 255;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = zf * zf * zf * (zf * (zf * 6 - 15) + 10);
  const a = perm[X] + Z, b = perm[X + 1] + Z;
  return lerp(lerp(grad(perm[a], xf, zf), grad(perm[b], xf - 1, zf), u), lerp(grad(perm[a + 1], xf, zf - 1), grad(perm[b + 1], xf - 1, zf - 1), u), v);
}
export function fbm(x, z, oct) {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += noise(x, z) * a; n += a; a *= 0.5; x *= 2.03; z *= 2.03; }
  return s / n;
}
function ridged(x, z, oct) {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < oct; i++) { const r = 1 - Math.abs(noise(x, z)) * 1.4; s += r * r * a; n += a; a *= 0.5; x *= 2.1; z *= 2.1; }
  return s / n;
}

// ---------- water features ----------
export const riverX = z => -900 + 500 * Math.sin(z / 1100) + 150 * Math.sin(z / 370 + 1);
export const LAKE = { x: 1700, z: -1100, r: 330 };

function rawHeight(x, z) {
  // island mask (square-ish with noisy coast)
  const wx = x + 320 * noise(x / 1800 + 7.1, z / 1800), wz = z + 320 * noise(x / 1800, z / 1800 + 3.7);
  const d = (Math.max(Math.abs(wx), Math.abs(wz)) * 0.55 + Math.hypot(wx, wz) * 0.45) / MAP;
  const land = 1 - smooth(0.93, 1.08, d);
  let h = 18 + 30 * fbm(x / 1400, z / 1400, 4) + 5 * fbm(x / 240, z / 240, 2);
  const mMask = smooth(-0.04, 0.32, fbm(x / 2600 + 50, z / 2600 - 20, 2));
  if (mMask > 0) h += mMask * ridged(x / 1100, z / 1100, 4) ** 2 * 420;
  h = -45 + (h + 45) * land;
  const rd = Math.abs(x - riverX(z)), rw = 32 + 12 * noise(z / 500, 3.3);
  h = lerp(-6, h, smooth(rw, rw + 140, rd));
  const ld = Math.hypot(x - LAKE.x, z - LAKE.z) + 60 * noise(x / 200, z / 200);
  h = lerp(-8, h, smooth(LAKE.r * 0.7, LAKE.r * 1.6, ld));
  return h;
}

// ---------- towns (flattened plateaus) ----------
export const TOWNS = [
  { name: 'Trường Học', x: 0, z: 0, r: 150, blend: 170, style: 'school' },
  { name: 'Thị Trấn Bắc', x: -300, z: -2600, r: 190, blend: 170, style: 'town' },
  { name: 'Nhà Máy', x: 2300, z: -2200, r: 180, blend: 160, style: 'factory' },
  { name: 'Nông Trại', x: -2300, z: -700, r: 150, blend: 160, style: 'farm' },
  { name: 'Làng Đồi', x: 1500, z: 600, r: 160, blend: 170, style: 'village' },
  { name: 'Mỏ Đá', x: -1400, z: 1500, r: 150, blend: 160, style: 'village' },
  { name: 'Làng Chài', x: -2600, z: 2000, r: 160, blend: 150, style: 'port' },
  { name: 'Căn Cứ Quân Sự', x: 2400, z: 2200, r: 190, blend: 170, style: 'military' },
  { name: 'Bến Cảng', x: 300, z: 3200, r: 170, blend: 150, style: 'port' }
];
// ports sit just above the sea, other towns in valleys/low plateaus
for (const t of TOWNS) t.h = clamp(rawHeight(t.x, t.z), SEA + 3.5, t.style === 'port' ? 6 : 60);
export const SCHOOL_Y = TOWNS[0].h;

function baseHeight(x, z) {
  let h = rawHeight(x, z);
  for (const t of TOWNS) {
    const dx = x - t.x, dz = z - t.z, rr = t.r + t.blend;
    if (dx * dx + dz * dz < rr * rr) h = lerp(t.h, h, smooth(t.r, rr, Math.hypot(dx, dz)));
  }
  return h;
}

// ---------- roads ----------
const RCELL = 50, rgrid = new Map(), INFL = ROAD_W / 2 + 30;
const rkey = (i, j) => (i + 512) * 1024 + (j + 512);
export const ROADS = [];
const EDGES = [[0, 1], [0, 3], [0, 4], [0, 5], [0, 8], [1, 2], [4, 2], [4, 7], [8, 7], [8, 6], [6, 5], [5, 3], [3, 1]];
{
  const r = rng(4242);
  for (const [ia, ib] of EDGES) {
    const A = TOWNS[ia], B = TOWNS[ib];
    // school roads start at the gates instead of cutting through the compound
    const ax = A.x, az = ia === 0 ? (B.z < 0 ? -112 : 112) : A.z, bx = B.x, bz = B.z;
    const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 10), px = -(bz - az) / len, pz = (bx - ax) / len;
    const amp = Math.min(160, len * 0.06) * (r() < 0.5 ? -1 : 1), f = 1 + Math.floor(r() * 2), ph = r() * 6.28;
    const pts = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, w = Math.sin(t * Math.PI) * amp * Math.sin(t * Math.PI * f + ph) * Math.sin(t * Math.PI);
      const x = ax + (bx - ax) * t + px * w, z = az + (bz - az) * t + pz * w, h = baseHeight(x, z);
      pts.push({ x, z, h, bridge: h < SEA + 1.2 });
    }
    for (const p of pts) if (p.bridge) p.h = SEA + 7;
    // smooth the profile (cut & fill), keep ends anchored in the towns
    for (let pass = 0; pass < 3; pass++) {
      const src = pts.map(p => p.h);
      for (let k = 3; k < pts.length - 3; k++) {
        let s = 0, c = 0;
        for (let o = -10; o <= 10; o++) { const q = k + o; if (q >= 0 && q < pts.length) { s += src[q]; c++; } }
        pts[k].h = s / c;
      }
      for (const p of pts) if (p.bridge) p.h = Math.max(p.h, SEA + 7);
    }
    const br = pts.map(p => p.bridge);
    for (let k = 0; k < pts.length; k++) pts[k].bridge = br[k] || br[k - 1] || br[k + 1] || false;
    const road = { pts, a: ia, b: ib };
    ROADS.push(road);
    for (let k = 0; k < pts.length - 1; k++) {
      const p = pts[k], q = pts[k + 1];
      const seg = { ax: p.x, az: p.z, bx: q.x, bz: q.z, ha: p.h, hb: q.h, bridge: p.bridge && q.bridge };
      const i0 = Math.floor((Math.min(p.x, q.x) - INFL) / RCELL), i1 = Math.floor((Math.max(p.x, q.x) + INFL) / RCELL);
      const j0 = Math.floor((Math.min(p.z, q.z) - INFL) / RCELL), j1 = Math.floor((Math.max(p.z, q.z) + INFL) / RCELL);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const kk = rkey(i, j); (rgrid.get(kk) || rgrid.set(kk, []).get(kk)).push(seg); }
    }
  }
}
// nearest road segment: writes into NR (d = distance, h = road height there, bridge flag)
const NR = { d: 1e9, h: 0, bridge: false };
function nearestRoad(x, z, wantBridge) {
  NR.d = 1e9;
  const cell = rgrid.get(rkey(Math.floor(x / RCELL), Math.floor(z / RCELL)));
  if (!cell) return NR;
  for (const s of cell) {
    if (s.bridge !== wantBridge) continue;
    const ex = s.bx - s.ax, ez = s.bz - s.az, t = clamp(((x - s.ax) * ex + (z - s.az) * ez) / (ex * ex + ez * ez), 0, 1);
    const d = Math.hypot(x - s.ax - ex * t, z - s.az - ez * t);
    if (d < NR.d) { NR.d = d; NR.h = s.ha + (s.hb - s.ha) * t; NR.bridge = s.bridge; }
  }
  return NR;
}
export function roadDistance(x, z) {
  const a = nearestRoad(x, z, false).d, b = nearestRoad(x, z, true).d;
  return Math.min(a, b);
}

// ---------- public height queries ----------
// rendered terrain surface (roads cut/fill into it, bridges do not)
export function terrainHeight(x, z) {
  let h = baseHeight(x, z);
  const r = nearestRoad(x, z, false);
  if (r.d < INFL) h = lerp(r.h, h, smooth(ROAD_W / 2 + 1, INFL, r.d));
  return h;
}
// walkable surface for physics: terrain, or a bridge deck when standing on/above it
export function groundHeight(x, z, py) {
  const h = terrainHeight(x, z), r = nearestRoad(x, z, true);
  if (r.d < ROAD_W / 2 + 0.6 && r.h > h && py > r.h - 1.5) return r.h;
  return h;
}
export function terrainNormal(x, z, e = 1) {
  const nx = terrainHeight(x - e, z) - terrainHeight(x + e, z), nz = terrainHeight(x, z - e) - terrainHeight(x, z + e), ny = 2 * e;
  const l = Math.hypot(nx, ny, nz);
  return [nx / l, ny / l, nz / l];
}

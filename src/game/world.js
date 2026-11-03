import * as THREE from 'three';
import { BufferGeometryUtils } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAP, EDGE, SEA, ROAD_W, ROADS, rng, fbm, smooth, terrainHeight, roadDistance } from './terrain.js';
// ====================== OPEN WORLD – RENDERING ======================
// Chunked LOD terrain, sea, roads & bridges, instanced forests/rocks and the minimap image.

const CH = 400, NC = Math.ceil(EDGE * 2 / CH), LODS = [64, 32, 16, 8], LOD_D = [600, 1300, 2500];
let VIEW = 3200;
const VIEWS = { pine: 1800, broad: 1800, bush: 800, rock: 2200, near: 350 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lin = c => c.map(v => Math.pow(v, 2.2));
// natural, slightly desaturated palette (olive grass, straw, bare soil, grey-brown rock)
const PAL = {
  sand: lin([.76, .70, .54]), wetSand: lin([.55, .50, .38]), bed: lin([.40, .38, .30]), grass: lin([.36, .46, .21]), lush: lin([.29, .42, .17]),
  dry: lin([.58, .54, .34]), soil: lin([.44, .36, .25]), forest: lin([.22, .30, .14]), rock: lin([.46, .43, .39]), rockDark: lin([.33, .31, .29]), snow: lin([.92, .93, .95])
};
const mix3 = (a, b, t, o) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; return o; };
export const forestAt = (x, z) => smooth(-0.1, 0.35, fbm(x / 900 + 11, z / 900 - 4, 2));

const _c = [0, 0, 0], _r = [0, 0, 0];
function terrainColor(x, z, y, ny) {
  if (y < SEA + 0.6) return mix3(PAL.bed, PAL.wetSand, smooth(SEA - 4, SEA + 0.5, y), _c);
  const n1 = fbm(x / 420, z / 420, 2), n2 = fbm(x / 60 + 3, z / 60, 2);
  mix3(PAL.lush, PAL.grass, smooth(-0.3, 0.2, n1), _c);
  mix3(_c, PAL.dry, smooth(0.0, 0.45, n1) * 0.8, _c);
  mix3(_c, PAL.soil, smooth(0.25, 0.5, n2) * 0.55, _c);              // bare soil patches
  mix3(_c, PAL.forest, forestAt(x, z) * 0.75, _c);
  if (roadDistance(x, z) < ROAD_W / 2 + 3.5) mix3(_c, PAL.soil, 0.7, _c); // dusty road shoulders
  mix3(PAL.sand, _c, smooth(SEA + 1.2, SEA + 3.5, y), _c);
  mix3(PAL.rock, PAL.rockDark, smooth(-0.2, 0.3, n2), _r);
  mix3(_c, _r, smooth(0.86, 0.66, ny), _c);
  return mix3(_c, PAL.snow, smooth(260, 340, y) * smooth(0.6, 0.8, ny), _c);
}

// shared wind uniform; foliage sways in the vertex shader (height-weighted)
export const WIND = { value: 0 };
function addWind(material, amp) {
  material.onBeforeCompile = sh => {
    sh.uniforms.uTime = WIND;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float sway = sin(uTime * 1.7 + ip.x * 0.27 + ip.z * 0.19) + 0.4 * sin(uTime * 3.1 + ip.x * 0.6);
        transformed.x += sway * ${amp.toFixed(3)} * max(position.y, 0.0);
        transformed.z += sway * ${(amp * 0.6).toFixed(3)} * max(position.y, 0.0);
      #endif`);
  };
}

// terrain chunk with a skirt ring (hides LOD cracks)
function buildTerrainGeo(x0, z0, n) {
  const N = n + 3, st = CH / n, H = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = terrainHeight(x0 + (i - 1) * st, z0 + (j - 1) * st);
  const pos = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2);
  let hmax = -1e9;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const ci = clamp(i, 1, n + 1), cj = clamp(j, 1, n + 1), k = j * N + i, c = cj * N + ci;
    const x = x0 + (ci - 1) * st, z = z0 + (cj - 1) * st, y = H[c];
    let nx = H[c - 1] - H[c + 1], nz = H[c - N] - H[c + N], ny = 2 * st; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    pos[k * 3] = x; pos[k * 3 + 1] = ci !== i || cj !== j ? y - 30 : y; pos[k * 3 + 2] = z;
    nor[k * 3] = nx; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = nz;
    const cc = terrainColor(x, z, y, ny); col[k * 3] = cc[0]; col[k * 3 + 1] = cc[1]; col[k * 3 + 2] = cc[2];
    uv[k * 2] = x / 6; uv[k * 2 + 1] = z / 6;
    if (y > hmax) hmax = y;
  }
  const idx = new Uint16Array((N - 1) * (N - 1) * 6); let o = 0;
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const a = j * N + i, b = a + N, c = b + 1, d = a + 1;
    idx[o++] = a; idx[o++] = b; idx[o++] = d; idx[o++] = b; idx[o++] = c; idx[o++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.userData.hmax = hmax;
  return g;
}

// strip along a polyline: lateral offsets l/r and heights yl/yr relative to each point's h
function ribbon(pts, l, r, yl, yr, vScale = 16) {
  const pos = [], uv = [], idx = []; let dist = 0;
  for (let k = 0; k < pts.length; k++) {
    const p = pts[k], a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
    let tx = b.x - a.x, tz = b.z - a.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    if (k) dist += Math.hypot(p.x - pts[k - 1].x, p.z - pts[k - 1].z);
    pos.push(p.x - tz * l, p.h + yl, p.z + tx * l, p.x - tz * r, p.h + yr, p.z + tx * r);
    uv.push(0, dist / vScale, 1, dist / vScale);
    if (k) { const q = (k - 1) * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// vertex-coloured, non-indexed parts merged into one geometry (one draw call per instanced type)
function coloredParts(parts) {
  return BufferGeometryUtils.mergeBufferGeometries(parts.map(([g, c]) => {
    const n = g.index ? g.toNonIndexed() : g, col = lin(c), a = new Float32Array(n.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) { a[i] = col[0]; a[i + 1] = col[1]; a[i + 2] = col[2]; }
    n.setAttribute('color', new THREE.BufferAttribute(a, 3)); n.deleteAttribute('uv');
    return n;
  }));
}

export function createWorld({ scene, mat, TEX }) {
  // ---------- terrain ----------
  const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: TEX.grass, roughness: 0.95, metalness: 0 });
  // break up texture tiling: blend the ground texture at two scales (6m and ~45m)
  terrainMat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec4 t1 = texture2D(map, vUv), t2 = texture2D(map, vUv * 0.137 + 0.31);
        vec4 texelColor = mapTexelToLinear(mix(t1, t2, 0.45) * vec4(1.1, 1.1, 1.1, 1.0));
        diffuseColor *= texelColor;
      #endif`);
  };
  const chunks = [];
  for (let cj = 0; cj < NC; cj++) for (let ci = 0; ci < NC; ci++) {
    const x0 = -EDGE + ci * CH, z0 = -EDGE + cj * CH, g = buildTerrainGeo(x0, z0, LODS[3]);
    const ch = { x0, z0, cx: x0 + CH / 2, cz: z0 + CH / 2, lod: 3, geos: [null, null, null, g], ocean: g.userData.hmax < SEA - 2, veg: [] };
    ch.mesh = new THREE.Mesh(g, terrainMat); ch.mesh.receiveShadow = true; ch.mesh.visible = !ch.ocean;
    if (!ch.ocean) scene.add(ch.mesh);
    chunks.push(ch);
  }
  function setLod(ch, l) {
    const old = ch.lod; ch.mesh.geometry = ch.geos[l]; ch.lod = l; ch.mesh.castShadow = l === 0;
    if (old < 2 && old !== l && ch.geos[old]) { ch.geos[old].dispose(); ch.geos[old] = null; }
  }
  const queue = [];
  function updateTerrain(cx, cy, cz, budget) {
    const hy = Math.max(0, cy - terrainHeight(cx, cz) - 40) * 0.7;
    queue.length = 0;
    for (const ch of chunks) {
      if (ch.ocean) continue;
      const dx = Math.max(Math.abs(cx - ch.cx) - CH / 2, 0), dz = Math.max(Math.abs(cz - ch.cz) - CH / 2, 0), d = Math.hypot(dx, dz, hy);
      ch.mesh.visible = d < VIEW;
      for (const v of ch.veg) { const show = d < VIEWS[v.type], near = d < VIEWS.near; v.mesh.visible = show && near; v.lo.visible = show && !near; }
      if (!ch.mesh.visible) continue;
      const want = d < LOD_D[0] ? 0 : d < LOD_D[1] ? 1 : d < LOD_D[2] ? 2 : 3;
      if (want === ch.lod) continue;
      if (ch.geos[want]) setLod(ch, want); else queue.push({ d, ch, want });
    }
    queue.sort((a, b) => a.d - b.d);
    // spend at most ~3ms per frame on terrain meshing (always at least one chunk) to avoid hitches
    const t0 = performance.now();
    for (let i = 0; i < queue.length && i < budget; i++) {
      if (i > 0 && budget !== Infinity && performance.now() - t0 > 3) break;
      const { ch, want } = queue[i]; ch.geos[want] = buildTerrainGeo(ch.x0, ch.z0, LODS[want]); setLod(ch, want);
    }
  }

  // ---------- sea ----------
  const waterNormal = canvasTexture(128, 128, (g, s) => {
    const H = (u, v) => Math.sin(6.283 * (3 * u + 2 * v)) * .5 + Math.sin(6.283 * (-5 * u + 4 * v) + 1.3) * .3 + Math.sin(6.283 * (7 * u - 9 * v) + 2.1) * .2 + Math.sin(6.283 * (13 * u + 11 * v)) * .1;
    const img = g.createImageData(s, s), e = 1 / s;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const u = x / s, v = y / s, dx = (H(u + e, v) - H(u - e, v)) * 3, dy = (H(u, v + e) - H(u, v - e)) * 3, l = Math.hypot(dx, dy, 1), k = (y * s + x) * 4;
      img.data[k] = (-dx / l * .5 + .5) * 255; img.data[k + 1] = (-dy / l * .5 + .5) * 255; img.data[k + 2] = (1 / l * .5 + .5) * 255; img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  // the sea follows the camera (snapped to whole texture tiles) so its edge is always lost in the fog
  const WS = 20160, WTILE = 28;
  waterNormal.repeat.set(WS / WTILE, WS / WTILE);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x1f5a74, roughness: 0.06, metalness: 0.35, envMapIntensity: 1.6, normalMap: waterNormal, normalScale: new THREE.Vector2(0.6, 0.6), transparent: true, opacity: 0.88 });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(WS, WS).rotateX(-Math.PI / 2), waterMat);
  water.position.y = SEA; water.renderOrder = 1; scene.add(water);

  // ---------- roads & bridges ----------
  const roadTex = canvasTexture(64, 256, (g, w, h) => {
    g.fillStyle = '#4a4a4d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .12})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
    g.fillStyle = '#d8d8d0'; g.fillRect(3, 0, 2, h); g.fillRect(w - 5, 0, 2, h);
    g.fillStyle = '#e0b830'; g.fillRect(31, 0, 2, h / 2);
  });
  roadTex.encoding = THREE.sRGBEncoding; roadTex.wrapS = THREE.ClampToEdgeWrapping;
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const shoulderMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x8a7c66).convertSRGBToLinear(), map: TEX.asphalt, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const concrete = mat(0xb9b5ab, 'wall').clone(); concrete.side = THREE.DoubleSide;
  const deckParts = [], pierParts = [];
  for (const road of ROADS) {
    const rp = road.pts.map(p => ({ x: p.x, z: p.z, h: p.h + (p.bridge ? 0.06 : 0.25) }));
    const m = new THREE.Mesh(ribbon(rp, -ROAD_W / 2, ROAD_W / 2, 0, 0, 16), roadMat); m.receiveShadow = true; scene.add(m);
    // gravel shoulders (only off the bridges)
    const sp = road.pts.filter(p => !p.bridge).length > 1 ? road.pts.map(p => ({ x: p.x, z: p.z, h: p.h + (p.bridge ? -3 : 0.17) })) : null;
    if (sp) { const s = new THREE.Mesh(ribbon(sp, -ROAD_W / 2 - 1.6, ROAD_W / 2 + 1.6, 0, 0, 8), shoulderMat); s.receiveShadow = true; scene.add(s); }
    // contiguous bridge spans
    for (let k = 0; k < road.pts.length; k++) {
      if (!road.pts[k].bridge) continue;
      const s = k; while (k < road.pts.length && road.pts[k].bridge) k++;
      const span = road.pts.slice(Math.max(0, s - 1), Math.min(road.pts.length, k + 1));
      const W = ROAD_W / 2 + 0.8;
      deckParts.push(ribbon(span, -W, W, -0.02, -0.02, 6), ribbon(span, W, -W, -1.4, -1.4, 6), ribbon(span, -W, -W, -1.4, 1.1, 6), ribbon(span, W, W, -1.4, 1.1, 6));
      for (let q = 1; q < span.length - 1; q += 3) {
        const p = span[q], a = span[q - 1], b = span[q + 1], ang = Math.atan2(b.x - a.x, b.z - a.z), hgt = p.h - 1.4 - (SEA - 10);
        for (const off of [-3, 3]) {
          const g = new THREE.CylinderGeometry(0.9, 1.1, hgt, 10); g.translate(Math.cos(ang) * off, SEA - 10 + hgt / 2, -Math.sin(ang) * off); g.translate(p.x, 0, p.z); pierParts.push(g);
        }
        const cap = new THREE.BoxGeometry(ROAD_W + 2, 1, 2); cap.rotateY(ang); cap.translate(p.x, p.h - 1.9, p.z); pierParts.push(cap);
      }
    }
  }
  if (deckParts.length) {
    const d = new THREE.Mesh(BufferGeometryUtils.mergeBufferGeometries(deckParts), concrete); d.castShadow = d.receiveShadow = true; scene.add(d);
    const p = new THREE.Mesh(BufferGeometryUtils.mergeBufferGeometries(pierParts.map(g => g.toNonIndexed())), concrete); p.castShadow = true; scene.add(p);
  }

  // ---------- vegetation & rocks (instanced per chunk) ----------
  const vegMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
  addWind(vegMat, 0.014);
  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
  const tr = (g, x, y, z) => { g.translate(x, y, z); return g; };
  const TYPES = {
    // layered conifer: trunk + 4 tiers of drooping cones
    pine: { geo: coloredParts([[tr(new THREE.CylinderGeometry(.18, .36, 4, 7), 0, 2, 0), [.30, .21, .14]],
      [tr(new THREE.ConeGeometry(2.6, 3.6, 9), 0, 3.6, 0), [.13, .24, .12]], [tr(new THREE.ConeGeometry(2.1, 3.2, 9), 0, 5.4, 0), [.15, .27, .13]],
      [tr(new THREE.ConeGeometry(1.6, 2.8, 8), 0, 7.1, 0), [.17, .30, .14]], [tr(new THREE.ConeGeometry(1.0, 2.2, 7), 0, 8.6, 0), [.19, .33, .15]]]), h: 9.6, mat: vegMat },
    // broadleaf: forked trunk + clustered crown
    broad: { geo: coloredParts([[tr(new THREE.CylinderGeometry(.22, .42, 3.6, 7), 0, 1.8, 0), [.34, .25, .16]], [tr(new THREE.CylinderGeometry(.1, .18, 2, 5).rotateZ(.5), .5, 3.8, 0), [.34, .25, .16]],
      [tr(new THREE.IcosahedronGeometry(2.3, 1), 0, 5.4, 0), [.24, .38, .15]], [tr(new THREE.IcosahedronGeometry(1.8, 0), 1.5, 4.6, .6), [.27, .41, .16]],
      [tr(new THREE.IcosahedronGeometry(1.7, 0), -1.3, 4.8, -.5), [.22, .36, .14]], [tr(new THREE.IcosahedronGeometry(1.5, 0), .2, 6.6, -.8), [.29, .44, .18]]]), h: 7.8, mat: vegMat },
    bush: { geo: coloredParts([[tr(new THREE.IcosahedronGeometry(.9, 1).scale(1, .7, 1), 0, .45, 0), [.24, .36, .15]], [tr(new THREE.IcosahedronGeometry(.6, 1), .6, .4, .2), [.28, .40, .17]]]), mat: vegMat },
    rock: { geo: coloredParts([[tr(new THREE.DodecahedronGeometry(1.4, 1).scale(1, .6, .85), 0, .25, 0), [.5, .47, .43]], [tr(new THREE.DodecahedronGeometry(.7, 0), 1.1, .1, .4), [.45, .43, .4]]]), mat: rockMat }
  };
  TYPES.pine.lo = coloredParts([[tr(new THREE.CylinderGeometry(.2, .34, 3, 5), 0, 1.5, 0), [.30, .21, .14]], [tr(new THREE.ConeGeometry(2.5, 8, 6), 0, 5.6, 0), [.15, .27, .13]]]);
  TYPES.broad.lo = coloredParts([[tr(new THREE.CylinderGeometry(.22, .4, 3.6, 5), 0, 1.8, 0), [.34, .25, .16]], [tr(new THREE.IcosahedronGeometry(2.8, 0).scale(1.15, 1, 1.15), 0, 5.4, 0), [.25, .39, .15]]]);
  TYPES.bush.lo = coloredParts([[tr(new THREE.IcosahedronGeometry(1, 0).scale(1, .7, 1), 0, .45, 0), [.25, .37, .15]]]);
  // jitter rock vertices so every rock reads as natural stone
  // (hash of the position, so shared corners move together and faces stay closed)
  {
    const p = TYPES.rock.geo.attributes.position, hsh = (x, y, z) => { const s = Math.sin(x * 12.99 + y * 78.23 + z * 37.71) * 43758.55; return s - Math.floor(s); };
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .82 + hsh(x, y, z) * .36; p.setXYZ(i, x * k, y * (.8 + hsh(z, x, y) * .4), z * k); }
    TYPES.rock.geo.computeVertexNormals();
    TYPES.rock.lo = TYPES.rock.geo;
  }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _col = new THREE.Color(), _up = new THREE.Vector3(0, 1, 0);
  let blockedFn = () => false;
  function plant(blocked, addCollider) {
    blockedFn = blocked;
    const r = rng(777);
    for (const ch of chunks) {
      if (ch.ocean) continue;
      const lists = { pine: [], broad: [], bush: [], rock: [] };
      let hsum = 0, hn = 0;
      for (let k = 0; k < 420; k++) {
        const x = ch.x0 + r() * CH, z = ch.z0 + r() * CH, roll = r(), keep = r(), sc = 0.75 + r() * 0.6, rot = r() * 6.283, tint = 0.85 + r() * 0.3;
        if (Math.abs(x) > MAP + 200 || Math.abs(z) > MAP + 200) continue;
        const h = terrainHeight(x, z);
        if (h < SEA + 2.5) continue;
        const slope = Math.hypot(terrainHeight(x + 2, z) - h, terrainHeight(x, z + 2) - h) / 2, f = forestAt(x, z);
        let type;
        if (roll < 0.1) { if (keep > 0.25 + smooth(0.2, 0.7, slope) * 0.6 + smooth(80, 200, h) * 0.3) continue; type = 'rock'; }
        else if (roll < 0.3) { if (keep > 0.25 + f * 0.6 || slope > 0.7) continue; type = 'bush'; }
        else { if (keep > f * 0.95 + 0.03 || slope > 0.6 || h > 300) continue; type = h > 110 || r() < 0.45 ? 'pine' : 'broad'; }
        if (roadDistance(x, z) < ROAD_W / 2 + 3 || blocked(x, z)) continue;
        // boulders grow on steep/mountain ground
        const s = type === 'rock' ? sc * (1 + smooth(0.2, 0.8, slope) * 2.5 + (tint > 1.1 ? 1.5 : 0)) : sc;
        lists[type].push([x, h, z, s, rot, tint]); hsum += h; hn++;
        if (type === 'pine' || type === 'broad') addCollider({ x0: x - .35 * s, x1: x + .35 * s, z0: z - .35 * s, z1: z + .35 * s, y0: h - 1, y1: h + TYPES[type].h * s });
        else if (type === 'rock') addCollider({ x0: x - 1.1 * s, x1: x + 1.1 * s, z0: z - 1.1 * s, z1: z + 1.1 * s, y0: h - 1, y1: h + 0.9 * s });
      }
      const cy = hn ? hsum / hn : 0;
      for (const type in lists) {
        const L = lists[type]; if (!L.length) continue;
        const geo = TYPES[type].geo.clone(); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(ch.cx, cy, ch.cz), CH * 0.75 + 60);
        const im = new THREE.InstancedMesh(geo, TYPES[type].mat, L.length);
        L.forEach(([x, h, z, sc, rot, tint], i) => {
          _q.setFromAxisAngle(_up, rot); _s.set(sc, sc * (type === 'rock' ? 0.8 + tint * 0.3 : 1), sc); _p.set(x, h - 0.15, z);
          im.setMatrixAt(i, _m.compose(_p, _q, _s)); im.setColorAt(i, _col.setRGB(tint, tint, tint * 0.95));
        });
        im.castShadow = type !== 'bush'; im.receiveShadow = true; im.visible = false; scene.add(im);
        // far LOD shares the same instance buffers, ~10x fewer triangles, no shadows
        const lgeo = TYPES[type].lo.clone(); lgeo.boundingSphere = geo.boundingSphere;
        const lo = new THREE.InstancedMesh(lgeo, TYPES[type].mat, L.length);
        lo.instanceMatrix = im.instanceMatrix; lo.instanceColor = im.instanceColor; lo.visible = false; scene.add(lo);
        ch.veg.push({ mesh: im, lo, type });
      }
    }
  }

  // ---------- grass: instanced tufts in 24m cells around the camera ----------
  const GCELL = 24;
  let GRAD = 3, GPER = 420;
  const grassGeo = (() => {
    const pos = [], col = [], nor = [], r = rng(31), base = lin([.16, .24, .08]), tip = lin([.50, .58, .28]);
    for (let b = 0; b < 7; b++) {
      const a = r() * 6.28, h = .35 + r() * .5, w = .035 + r() * .03, ox = (r() - .5) * .3, oz = (r() - .5) * .3, lx = (r() - .5) * .25, lz = (r() - .5) * .25;
      const ca = Math.cos(a), sa = Math.sin(a);
      pos.push(ox - ca * w, 0, oz - sa * w, ox + ca * w, 0, oz + sa * w, ox + lx, h, oz + lz);
      col.push(...base, ...base, ...tip); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return g;
  })();
  const grassMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  addWind(grassMat, 0.16);
  const gcells = new Map(), green = new THREE.Color(), straw = new THREE.Color(1.35, 1.15, .7);
  let grassOn = true;
  function grassCell(ci, cj) {
    const r = rng((ci + 5000) * 10007 + cj + 5000), L = [];
    for (let k = 0; k < GPER; k++) {
      const x = (ci + r()) * GCELL, z = (cj + r()) * GCELL, keep = r(), sc = .7 + r() * .8, rot = r() * 6.28;
      if (keep > 0.9) continue;
      const h = terrainHeight(x, z);
      if (h < SEA + 0.8 || h > 280 || roadDistance(x, z) < ROAD_W / 2 + 0.8 || blockedFn(x, z)) continue;
      L.push([x, h, z, sc, rot, smooth(0, 0.45, fbm(x / 420, z / 420, 2))]);
    }
    // per-cell bounding sphere so cells behind the camera are culled
    const geo = grassGeo.clone(); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3((ci + .5) * GCELL, L.length ? L[0][1] : 0, (cj + .5) * GCELL), GCELL * 0.75 + 20);
    const im = new THREE.InstancedMesh(geo, grassMat, Math.max(1, L.length));
    im.count = L.length;
    L.forEach(([x, h, z, sc, rot, dry], i) => {
      _q.setFromAxisAngle(_up, rot); _s.set(sc, sc * (.8 + dry * .4), sc); _p.set(x, h - .03, z);
      im.setMatrixAt(i, _m.compose(_p, _q, _s)); im.setColorAt(i, green.setRGB(1, 1, 1).lerp(straw, dry * .8));
    });
    if (!L.length) im.setColorAt(0, green.setRGB(1, 1, 1)); // shared material expects instanceColor on every cell
    im.receiveShadow = true;
    return im;
  }
  function updateGrass(cx, cy, cz) {
    const gi = Math.floor(cx / GCELL), gj = Math.floor(cz / GCELL), on = grassOn && cy - terrainHeight(cx, cz) < 60;
    for (const [k, m] of gcells) { const [i, j] = k.split(',').map(Number); if (!on || Math.abs(i - gi) > GRAD + 1 || Math.abs(j - gj) > GRAD + 1) { scene.remove(m); m.geometry.dispose(); gcells.delete(k); } }
    if (!on) return;
    // nearest missing cells first, ~2ms budget per frame
    const t0 = performance.now(), todo = [];
    for (let j = gj - GRAD; j <= gj + GRAD; j++) for (let i = gi - GRAD; i <= gi + GRAD; i++) if (!gcells.has(i + ',' + j)) todo.push([Math.abs(i - gi) + Math.abs(j - gj), i, j]);
    todo.sort((a, b) => a[0] - b[0]);
    for (const [, i, j] of todo) {
      if (performance.now() - t0 > 2) break;
      const m = grassCell(i, j); scene.add(m); gcells.set(i + ',' + j, m);
    }
  }

  // ---------- minimap image ----------
  const MM_EXT = MAP * 1.1, MM_S = 512;
  const toMini = v => (v + MM_EXT) / (2 * MM_EXT) * MM_S;
  function minimap(rects) {
    const c = document.createElement('canvas'); c.width = c.height = MM_S; const g = c.getContext('2d'), img = g.createImageData(MM_S, MM_S);
    const st = 2 * MM_EXT / MM_S, H = new Float32Array(MM_S * MM_S);
    for (let j = 0; j < MM_S; j++) for (let i = 0; i < MM_S; i++) H[j * MM_S + i] = terrainHeight(-MM_EXT + (i + .5) * st, -MM_EXT + (j + .5) * st);
    for (let j = 0; j < MM_S; j++) for (let i = 0; i < MM_S; i++) {
      const k = j * MM_S + i, h = H[k], o = k * 4;
      let r, gg, b;
      if (h < SEA) { const d = smooth(0, 40, SEA - h); r = 70 - d * 40; gg = 140 - d * 60; b = 175 - d * 40; }
      else {
        const hl = H[k - (i ? 1 : 0)], hu = H[k - (j ? MM_S : 0)], shade = clamp(1 + ((hl - h) + (hu - h)) * 0.04, 0.6, 1.25);
        const x = -MM_EXT + (i + .5) * st, z = -MM_EXT + (j + .5) * st, cc = terrainColor(x, z, h, clamp(1 - Math.hypot(hl - h, hu - h) / st, 0, 1));
        r = Math.pow(cc[0], 1 / 2.2) * 255 * shade; gg = Math.pow(cc[1], 1 / 2.2) * 255 * shade; b = Math.pow(cc[2], 1 / 2.2) * 255 * shade;
      }
      img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = b; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const road of ROADS) {
      g.strokeStyle = '#8f8676'; g.lineWidth = 2.2; g.beginPath();
      road.pts.forEach((p, k) => k ? g.lineTo(toMini(p.x), toMini(p.z)) : g.moveTo(toMini(p.x), toMini(p.z))); g.stroke();
    }
    g.fillStyle = '#e8dcc0';
    for (const q of rects) g.fillRect(toMini(q[0] + 3), toMini(q[1] + 3), Math.max(1.2, (q[2] - q[0] - 6) / st), Math.max(1.2, (q[3] - q[1] - 6) / st));
    return c;
  }

  return {
    MM_EXT,
    update(cam, dt, budget = 4) {
      updateTerrain(cam.x, cam.y, cam.z, budget);
      updateGrass(cam.x, cam.y, cam.z);
      WIND.value += dt;
      water.position.x = Math.round(cam.x / WTILE) * WTILE; water.position.z = Math.round(cam.z / WTILE) * WTILE;
      waterNormal.offset.x += dt * 0.012; waterNormal.offset.y += dt * 0.007;
    },
    prime(x, y, z) { updateTerrain(x, y, z, Infinity); },
    plant, minimap,
    setGrass(v) { grassOn = v; },
    // low = phones, med = laptops, high = desktop GPUs
    setQuality(q) {
      const Q = { low: [1900, 650, 200, 900, 2, 200, 120], med: [2600, 950, 320, 1200, 2, 300, 200], high: [3200, 1250, 420, 1500, 3, 360, 260] }[q] || [3200, 1250, 420, 1500, 3, 360, 260];
      [VIEW, VIEWS.pine, VIEWS.bush, VIEWS.rock, GRAD, GPER, VIEWS.near] = Q; VIEWS.broad = VIEWS.pine;
      for (const [, m] of gcells) scene.remove(m); gcells.clear();
    },
    grassInfo: () => [...gcells.entries()].map(([k, m]) => k + ':' + m.count + '@' + (m.count ? new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(m.instanceMatrix.array)).toArray().map(v => v.toFixed(0)).join('/') : ''))
  };
}

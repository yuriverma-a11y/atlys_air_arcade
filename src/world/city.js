import * as THREE from 'three';
import { faceShade, rng } from './shade.js';
import { buildLandmark } from './landmarks.js';

/*
 * Procedural poster city, config driven. Towers are merged into one
 * buffer with baked face shading; the hero landmarks for the city are
 * placed as standalone shaded meshes. Two layouts:
 *   canyon  towers flank the avenue the route flies (most cities)
 *   bay     open water with sparse low fabric at the edges (Ha Long)
 *
 * Returns { group, footprints } so the ground painter can draw the
 * long shadows that anchor everything.
 */
const _top = new THREE.Color();

export function createCity(p) {
  const azim = THREE.MathUtils.degToRad(p.sunAzimuth);
  const sunXZ = new THREE.Vector2(Math.sin(azim), -Math.cos(azim)).normalize();

  const pos = [];
  const colArr = [];
  const index = [];
  const footprints = [];
  const _fc = new THREE.Color();

  function pushQuad(a, b, c, d, color) {
    const vi = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i++) colArr.push(color.r, color.g, color.b);
    index.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
  }

  function pushBox(cx, y0, cz, w, h, d, base) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
    pushQuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], faceShade(1, 0, base, p, sunXZ, _fc).clone());
    pushQuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], faceShade(-1, 0, base, p, sunXZ, _fc).clone());
    pushQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], faceShade(0, 1, base, p, sunXZ, _fc).clone());
    pushQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], faceShade(0, -1, base, p, sunXZ, _fc).clone());
    _top.set(base).multiplyScalar(p.topFactor);
    pushQuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], _top.clone());
  }

  function pushWindows(cx, y0, cz, w, h, d, nx, nz, rand) {
    const litColor = new THREE.Color(p.windowLit);
    const darkColor = new THREE.Color(p.windowDark);
    const floors = Math.floor(h / 5.4);
    const faceW = nx !== 0 ? d : w;
    const cols = Math.max(2, Math.floor(faceW / 6.8));
    const e = 0.25;
    const winW = (faceW / cols) * 0.56;
    const winH = (h / floors) * 0.52;
    const sunSide = (nx * sunXZ.x + nz * sunXZ.y) > 0.25;
    for (let f = 0; f < floors; f++) {
      const y = y0 + (f + 0.32) * (h / floors);
      for (let c = 0; c < cols; c++) {
        const t = (c + 0.5) / cols - 0.5;
        const lit = rand() < (sunSide ? p.litRatio * 0.25 : p.litRatio);
        const color = lit ? litColor : darkColor;
        if (!lit && rand() < 0.72) continue;
        if (nx !== 0) {
          const x = cx + (w / 2 + e) * nx;
          const z = cz + t * d * 0.86;
          pushQuad([x, y, z - winW / 2], [x, y, z + winW / 2], [x, y + winH, z + winW / 2], [x, y + winH, z - winW / 2], color);
        } else {
          const z = cz + (d / 2 + e) * nz;
          const x = cx + t * w * 0.86;
          pushQuad([x - winW / 2, y, z], [x + winW / 2, y, z], [x + winW / 2, y + winH, z], [x - winW / 2, y + winH, z], color);
        }
      }
    }
  }

  function tower(cx, cz, w, d, h, base, rand, style) {
    if (style === 'stepped') {
      const tiers = 2 + (rand() < 0.5 ? 1 : 0);
      let y = 0, tw = w, td = d;
      for (let t = 0; t < tiers; t++) {
        const th = h * (t === tiers - 1 ? 0.3 : 0.7 / (tiers - 1));
        pushBox(cx, y, cz, tw, th, td, base);
        for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pushWindows(cx, y, cz, tw, th, td, nx, nz, rand);
        y += th; tw *= 0.74; td *= 0.74;
      }
    } else {
      pushBox(cx, 0, cz, w, h, d, base);
      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pushWindows(cx, 0, cz, w, h, d, nx, nz, rand);
      if (style === 'crown') pushBox(cx, h, cz, w * 0.5, h * 0.08, d * 0.5, p.crown);
    }
    footprints.push({ x: cx, z: cz, w, d, h });
  }

  /* ---------- landmarks first, so the layout can clear room ---------- */
  const group = new THREE.Group();
  const clears = []; // { x, z, r } plazas kept free of towers
  for (const lm of (p.landmarks || [])) {
    const mesh = buildLandmark(lm.type, p, sunXZ);
    mesh.position.set(lm.x, lm.y || 0, lm.z);
    mesh.scale.setScalar(lm.scale || 1);
    if (lm.rotY) mesh.rotation.y = lm.rotY;
    group.add(mesh);
    const sc = lm.scale || 1;
    // a landmark can be one solid box (footprint) or several (footprints,
    // each with a local dx/dz offset) so a structure like India Gate can
    // have solid piers with a clear opening to fly through.
    if (mesh.userData.footprints) {
      for (const f of mesh.userData.footprints) {
        footprints.push({ x: lm.x + (f.dx || 0) * sc, z: lm.z + (f.dz || 0) * sc, w: f.w * sc, d: f.d * sc, h: f.h * sc });
      }
    } else {
      const fp = mesh.userData.footprint;
      if (fp && fp.w > 0) footprints.push({ x: lm.x, z: lm.z, w: fp.w * sc, d: fp.d * sc, h: fp.h * sc });
    }
    clears.push({ x: lm.x, z: lm.z, r: (lm.clear || 180) });
  }
  const inClear = (x, z) => clears.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r);

  /* ---------- tower layout ---------- */
  const L = p.layout || {};
  const seed = L.seed || 20260613;
  const rand = rng(seed);
  const AVENUE = L.avenue ?? 70;

  if (L.kind !== 'bay') {
    const ranks = L.ranks ?? 64;
    for (let i = 0; i < ranks; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const rank = i % 4 < 2 ? 0 : 1;
      const along = -2500 + (i >> 1) * 92 + (rand() - 0.5) * 40;
      const off = side * (AVENUE + 26 + rank * (90 + rand() * 60) + rand() * 50);
      if (inClear(off, along)) continue;
      const w = 24 + rand() * 30;
      const d = 24 + rand() * 30;
      const center = 1 - Math.min(1, Math.abs(along + 700) / 2100);
      const h = (L.baseH ?? 50) + rand() * 80 + center * (70 + rand() * (L.peakH ?? 150));
      const base = p.towers[(rand() * 4) | 0];
      const style = rand() < 0.3 ? 'stepped' : rand() < 0.5 ? 'crown' : 'slab';
      if (rand() < 0.7) pushBox(off, 0, along, w * 1.9, 8 + rand() * 6, d * 1.9, base);
      tower(off, along, w, d, h, base, rand, style);
    }
  }

  // low fabric carpet (sparse for bay layouts)
  const fabric = L.fabric ?? 220;
  for (let i = 0; i < fabric; i++) {
    const x = (rand() - 0.5) * (L.spread ?? 4200);
    const z = -3000 + rand() * 5200;
    if (L.kind !== 'bay' && Math.abs(x) < AVENUE + 14) continue;
    if (inClear(x, z)) continue;
    const w = 16 + rand() * 34;
    const h = 7 + rand() * 24;
    pushBox(x, 0, z, w, h, w * (0.7 + rand() * 0.6), p.towers[(rand() * 6) | 0]);
    if (h > 16) footprints.push({ x, z, w, d: w, h });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colArr), 3));
  geo.setIndex(index);
  group.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true })));

  /* ---------- far skyline: flat haze silhouettes ---------- */
  const farGeo = new THREE.BufferGeometry();
  const fpos = [];
  const find = [];
  const frand = rng(seed + 777);
  for (let i = 0; i < 60; i++) {
    const x = (frand() - 0.5) * 9000;
    const z = -3400 - frand() * 1800;
    const w = 60 + frand() * 160;
    const h = 60 + frand() * 260;
    const vi = fpos.length / 3;
    fpos.push(x - w / 2, 0, z, x + w / 2, 0, z, x + w / 2, h, z, x - w / 2, h, z);
    find.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
  }
  farGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(fpos), 3));
  farGeo.setIndex(find);
  const farMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(p.haze).lerp(new THREE.Color(p.skyMid), 0.35),
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(farGeo, farMat));

  return { group, footprints };
}

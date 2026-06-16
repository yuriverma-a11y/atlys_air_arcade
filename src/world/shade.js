import * as THREE from 'three';

/*
 * Shared poster shading. No GPU lights anywhere: every surface gets its
 * colour baked per face from a fixed sun direction, so the whole world
 * reads like a printed travel poster and runs free on a phone. The city
 * merges its towers into one buffer with these same rules; landmarks are
 * a handful of standalone shaded meshes built here.
 *
 * Frame: +X east, +Y up, +Z south. sunXZ is the sun's horizontal heading.
 */
const _c = new THREE.Color();
const _lit = new THREE.Color();
const _shade = new THREE.Color();

export function sunXZFromAzimuth(azimuthDeg) {
  const a = THREE.MathUtils.degToRad(azimuthDeg);
  return new THREE.Vector2(Math.sin(a), -Math.cos(a)).normalize();
}

/* The poster shading law: a face lit toward the sun warms toward the
 * sun colour, a face away cools and darkens toward the shade tint. */
export function faceShade(nx, nz, baseHex, p, sunXZ, out = new THREE.Color()) {
  const d = nx * sunXZ.x + nz * sunXZ.y; // 1 facing sun, -1 away
  out.set(baseHex);
  if (d > 0.25) return out.lerp(_lit.set(p.sun), 0.1 * d);
  return out.multiplyScalar(p.shadeFactor).lerp(_shade.set(p.shadeTint), 0.22);
}

export function rng(seed) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
}

/* A standalone box mesh with the six faces shaded. For landmark parts. */
export function shadedBox(w, h, d, baseHex, p, sunXZ) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const n = geo.attributes.normal;
  const colors = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) {
    const nx = n.getX(i);
    const ny = n.getY(i);
    const nz = n.getZ(i);
    let col;
    if (ny > 0.5) { col = _c.set(baseHex).multiplyScalar(p.topFactor); }
    else if (ny < -0.5) { col = _c.set(baseHex).multiplyScalar(p.shadeFactor * 0.9); }
    else { col = faceShade(nx, nz, baseHex, p, sunXZ, _c); }
    colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }));
}

/* A cylinder/cone with curved-surface shading banded toward the sun.
 * Pass r1 (top) and r0 (bottom) for tapers and spires. */
export function shadedCylinder(r1, r0, h, baseHex, litHex, p, sunXZ, radial = 20) {
  const geo = new THREE.CylinderGeometry(r1, r0, h, radial, 1, false);
  const n = geo.attributes.normal;
  const base = new THREE.Color(baseHex);
  const lit = new THREE.Color(litHex);
  const colors = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) {
    const d = n.getX(i) * sunXZ.x + n.getZ(i) * sunXZ.y;
    // three banded steps: silhouette, mid, hot rim toward the sun
    const t = d > 0.55 ? 1.0 : d > 0.1 ? 0.4 : 0.0;
    _c.copy(base).lerp(lit, t);
    colors[i * 3] = _c.r; colors[i * 3 + 1] = _c.g; colors[i * 3 + 2] = _c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }));
}

/* A thin shaded strut for lattice work (Eiffel). dir is a unit vector. */
export function strut(from, to, thick, colorHex) {
  const v = to.clone().sub(from);
  const len = v.length();
  const geo = new THREE.BoxGeometry(thick, len, thick);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colorHex }));
  mesh.position.copy(from).addScaledVector(v, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
  return mesh;
}

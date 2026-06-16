import * as THREE from 'three';

/*
 * Poster clouds: clusters of flattened spheres, dusk mauve on top,
 * warm on the underside facing the low sun. Merged per cloud, basic
 * material, slow drift.
 */
const _c = new THREE.Color();

export function createClouds(p, count = 10) {
  const group = new THREE.Group();
  // soften toward the sky so clouds read as vapor, not rocks
  const top = new THREE.Color(p.cloud).lerp(new THREE.Color(p.skyMid), 0.45);
  const warm = new THREE.Color(p.cloudWarm);
  let seed = 4242;
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

  for (let i = 0; i < count; i++) {
    const cloud = new THREE.Group();
    const blobs = 3 + (rand() * 3) | 0;
    for (let b = 0; b < blobs; b++) {
      const r = 90 + rand() * 150;
      const geo = new THREE.SphereGeometry(r, 14, 10);
      const colors = new Float32Array(geo.attributes.position.count * 3);
      const n = geo.attributes.normal;
      for (let v = 0; v < n.count; v++) {
        // underside warms toward the sun
        const t = THREE.MathUtils.clamp(-n.getY(v) * 0.9 + 0.2, 0, 1);
        _c.copy(top).lerp(warm, t);
        colors[v * 3] = _c.r;
        colors[v * 3 + 1] = _c.g;
        colors[v * 3 + 2] = _c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }));
      m.position.set((rand() - 0.5) * r * 3.4, (rand() - 0.5) * r * 0.3, (rand() - 0.5) * r * 1.2);
      m.scale.y = 0.22 + rand() * 0.1;
      cloud.add(m);
    }
    cloud.position.set(
      (rand() - 0.5) * 6000,
      650 + rand() * 700,
      -3800 + rand() * 5200
    );
    cloud.userData.drift = 2 + rand() * 4;
    group.add(cloud);
  }

  function update(dt) {
    for (const c of group.children) {
      c.position.x += c.userData.drift * dt;
      if (c.position.x > 3600) c.position.x = -3600;
    }
  }

  return { group, update };
}

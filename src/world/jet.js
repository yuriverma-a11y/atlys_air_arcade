import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/*
 * The Atlys jet in poster tones: flat colors keyed by the source
 * material names, an ATLYS wordmark on the flanks, ribbon contrails.
 * Base model: "Jet" by jeremy (Poly Pizza, CC-BY 3.0), credited in the
 * README.
 */
const LENGTH = 16;

function wordmarkTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 128);
  g.font = '900 96px Inter, -apple-system, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fbf8f2';
  g.fillText('ATLYS', 256, 60);
  g.fillStyle = '#e8833a';
  g.fillRect(96, 104, 320, 10);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export async function loadJet() {
  const gltf = await new GLTFLoader().loadAsync('/assets/jet.glb');
  const raw = gltf.scene;

  const box = new THREE.Box3().setFromObject(raw);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  raw.position.sub(center);
  const longest = Math.max(size.x, size.y, size.z);
  const model = new THREE.Group();
  model.add(raw);
  model.scale.setScalar(LENGTH / longest);
  if (size.z >= size.x) raw.rotation.y = Math.PI;
  else raw.rotation.y = -Math.PI / 2;

  // poster tones: two-band flat shading per part (top tone as is,
  // a hand-shaded feel without any lights)
  const TONES = {
    '455A64': '#f7eedb', // body: airline cream, pops on the dusk palette
    '78909C': '#2a3d63', // wings and panels: navy
    '1A1A1A': '#e8833a', // engines: brand orange
    '80DEEA': '#ffd9a0', // canopy: catches the sun
  };
  raw.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    o.material = mats.map((m) =>
      new THREE.MeshBasicMaterial({ color: new THREE.Color(TONES[m.name] ?? '#1f3252') })
    );
    if (o.material.length === 1) o.material = o.material[0];
  });

  const wordmark = wordmarkTexture();
  for (const side of [-1, 1]) {
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 1.55),
      new THREE.MeshBasicMaterial({
        map: wordmark,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        color: '#2a3d63', // navy mark on the cream fuselage
      })
    );
    decal.position.set(side * 0.92, 0.45, 0.4);
    decal.rotation.y = side * Math.PI / 2;
    model.add(decal);
  }

  // ribbon contrails: cream bands arcing off the wingtips
  const contrails = new THREE.Group();
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      pts.push(new THREE.Vector3(
        side * (7 + t * 2.5),
        0.1 + t * t * 2,
        4 + t * 34
      ));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 24, 0.35, 6, false);
    const mat = new THREE.MeshBasicMaterial({
      color: '#fbf4e6',
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    contrails.add(new THREE.Mesh(geo, mat));
  }
  model.add(contrails);

  const group = new THREE.Group();
  group.add(model);
  return { group, model };
}

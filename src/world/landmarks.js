import * as THREE from 'three';
import { shadedBox, shadedCylinder, strut, rng } from './shade.js';

/*
 * Hero landmarks, one signature per city, all in the poster shading.
 * buildLandmark(type, p, sunXZ) returns a Group placed at the origin;
 * the caller positions and scales it. Each is built to read as an
 * instantly recognizable silhouette from the route, not to be a
 * faithful model.
 *
 * Footprint (for the ground shadow and collision) is returned via
 * group.userData.footprint = { w, d, h } in local pre scale units.
 */
export function buildLandmark(type, p, sunXZ) {
  const fn = BUILDERS[type];
  if (!fn) { console.warn('[atlys-air] unknown landmark', type); return new THREE.Group(); }
  return fn(p, sunXZ);
}

const BUILDERS = {
  burj: buildBurj,
  sail: buildSail,
  eiffel: buildEiffel,
  watarun: buildWatArun,
  marinabay: buildMarinaBay,
  karst: buildKarst,
  spire: buildSpire,
  indiagate: buildIndiaGate,
  qutub: buildQutub,
};

/* Delhi: India Gate, a sandstone triumphal arch you fly through. The
 * opening axis runs along the route (-Z), so the player threads the
 * archway between the two piers as a hero moment. Only the piers are
 * solid (footprints); the opening and the cornice above are clear.
 *
 * Proportions follow the monument: a tall narrow archway, battered
 * piers on stepped plinths, a deep projecting cornice, an inscription
 * attic and a low crowning block. */
function buildIndiaGate(p, sunXZ) {
  const g = new THREE.Group();
  const stone = p.landmarkColor || '#d8a26a';
  const lit = p.landmarkLit || '#ffd9a0';
  const lightStone = new THREE.Color(stone).lerp(new THREE.Color(lit), 0.25).getStyle();

  const openW = 64;     // archway width (clear)
  const openH = 150;    // height to the springing of the arch
  const legW = 46;      // pier width
  const depth = 60;     // along the route: a real tunnel to fly through
  const pierX = openW / 2 + legW / 2;

  // stepped plinths and battered piers
  for (const sx of [-1, 1]) {
    const plinth = shadedBox(legW + 12, 14, depth + 12, stone, p, sunXZ);
    plinth.position.set(sx * pierX, 7, 0);
    g.add(plinth);
    const pier = shadedBox(legW, openH, depth, stone, p, sunXZ);
    pier.position.set(sx * pierX, 14 + openH / 2, 0);
    g.add(pier);
    // a recessed panel line on the outer face for relief
    const panel = shadedBox(legW * 0.5, openH * 0.7, 1, lightStone, p, sunXZ);
    panel.position.set(sx * pierX, 14 + openH * 0.5, depth / 2 + 0.6);
    g.add(panel);
  }

  // the archway: a half torus springing from the piers, given depth so
  // the soffit reads as a vaulted tunnel
  const archGeo = new THREE.TorusGeometry(openW / 2 + legW / 2, legW / 2, 10, 28, Math.PI);
  const nb = archGeo.attributes.normal;
  const archColors = new Float32Array(nb.count * 3);
  const _c = new THREE.Color();
  for (let i = 0; i < nb.count; i++) {
    const d = nb.getX(i) * sunXZ.x + nb.getZ(i) * sunXZ.y;
    _c.set(stone).lerp(new THREE.Color(lit), d > 0.3 ? 0.5 : 0.0);
    archColors[i * 3] = _c.r; archColors[i * 3 + 1] = _c.g; archColors[i * 3 + 2] = _c.b;
  }
  archGeo.setAttribute('color', new THREE.BufferAttribute(archColors, 3));
  const archMesh = new THREE.Mesh(archGeo, new THREE.MeshBasicMaterial({ vertexColors: true }));
  archMesh.position.y = 14 + openH;
  archMesh.scale.z = depth / legW;
  g.add(archMesh);

  // spandrel block filling above the arch up to the cornice
  const spanY = 14 + openH + openW / 2 + legW / 2;
  const W = pierX * 2 + legW;
  const span = shadedBox(W, 26, depth, stone, p, sunXZ);
  span.position.y = spanY + 13;
  g.add(span);
  // deep projecting cornice
  const cornice = shadedBox(W + 16, 16, depth + 16, lightStone, p, sunXZ);
  cornice.position.y = spanY + 26 + 8;
  g.add(cornice);
  // inscription attic
  const attic = shadedBox(W - 10, 30, depth - 6, stone, p, sunXZ);
  attic.position.y = spanY + 42 + 15;
  g.add(attic);
  const band = shadedBox(W - 20, 6, depth - 4, lightStone, p, sunXZ);
  band.position.y = spanY + 42 + 15;
  g.add(band);
  // low crowning block (the shallow dome sits empty on the real gate)
  const crown = shadedBox(W * 0.5, 12, depth * 0.5, stone, p, sunXZ);
  crown.position.y = spanY + 72 + 6;
  g.add(crown);

  const totalH = spanY + 84;
  // only the piers are solid: the opening between them is flyable
  g.userData.footprints = [
    { dx: -pierX, dz: 0, w: legW + 12, d: depth + 12, h: totalH },
    { dx: pierX, dz: 0, w: legW + 12, d: depth + 12, h: totalH },
  ];
  return g;
}

/* Delhi: Qutub Minar, a tall fluted tapering minaret with balcony
 * rings. Built as stacked tapering drums with overhang bands. */
function buildQutub(p, sunXZ) {
  const g = new THREE.Group();
  const stone = p.landmarkColor || '#c0703e';
  const lit = p.landmarkLit || '#ffce8a';
  const STAGES = 5;
  let y = 0;
  let r = 18;
  for (let s = 0; s < STAGES; s++) {
    const h = 44 - s * 5;
    const drum = shadedCylinder(r * 0.82, r, h, stone, lit, p, sunXZ, 14);
    drum.position.y = y + h / 2;
    g.add(drum);
    // balcony ring overhang
    const ring = shadedCylinder(r * 0.9, r * 0.9, 4, stone, lit, p, sunXZ, 16);
    ring.position.y = y + h;
    ring.scale.set(1.22, 1, 1.22);
    g.add(ring);
    y += h;
    r *= 0.78;
  }
  const cap = shadedCylinder(0.5, r * 1.1, 14, stone, lit, p, sunXZ, 10);
  cap.position.y = y + 7;
  g.add(cap);
  g.userData.footprint = { w: 40, d: 40, h: y + 14 };
  return g;
}

/* Dubai: the Burj Khalifa, trefoil tiers stepping into a spire. */
function buildBurj(p, sunXZ) {
  const g = new THREE.Group();
  const TIERS = 7;
  let y = 0;
  for (let t = 0; t < TIERS; t++) {
    const f = 1 - t / TIERS;
    const h = 52 * f + 16;
    const lobeR = 17 * f + 4;
    const spread = 26 * f + 6;
    for (let l = 0; l < 3; l++) {
      const a = (l / 3) * Math.PI * 2 + Math.PI / 6;
      const m = shadedCylinder(lobeR, lobeR, h, p.burj, p.burjLit, p, sunXZ, 12);
      m.position.set(Math.cos(a) * spread, y + h / 2, Math.sin(a) * spread);
      g.add(m);
    }
    const core = shadedCylinder(lobeR * 1.15, lobeR * 1.15, h * 1.18, p.burj, p.burjLit, p, sunXZ, 16);
    core.position.y = y + h * 1.18 / 2;
    g.add(core);
    y += h * 0.92;
  }
  const spire = shadedCylinder(0.6, 2.4, 150, p.burj, p.burjLit, p, sunXZ, 8);
  spire.position.y = y + 75;
  g.add(spire);
  g.userData.footprint = { w: 100, d: 100, h: y + 150 };
  return g;
}

/* Dubai: the Burj Al Arab sail. */
function buildSail(p, sunXZ) {
  const g = new THREE.Group();
  const H = 380;
  const W = 130;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(W * 0.16, 0);
  shape.bezierCurveTo(W * 1.05, H * 0.18, W * 0.72, H * 0.72, W * 0.1, H);
  shape.lineTo(0, H);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 26, bevelEnabled: false });
  geo.translate(0, 0, -13);
  geo.computeVertexNormals();
  const n = geo.attributes.normal;
  const colors = new Float32Array(n.count * 3);
  const front = new THREE.Color(p.sail || '#f6ecd6').multiplyScalar(0.92);
  const side = new THREE.Color(p.sailShade || p.shadeTint);
  const _c = new THREE.Color();
  for (let i = 0; i < n.count; i++) {
    _c.copy(Math.abs(n.getZ(i)) > 0.6 ? front : side);
    colors[i * 3] = _c.r; colors[i * 3 + 1] = _c.g; colors[i * 3 + 2] = _c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }));
  mesh.rotation.y = -0.18;
  g.add(mesh);
  const mast = shadedBox(5, H * 1.22, 5, p.sailShade || p.shadeTint, p, sunXZ);
  mast.position.set(4, H * 0.61, 0);
  g.add(mast);
  g.userData.footprint = { w: 140, d: 60, h: H };
  return g;
}

/* Paris: the Eiffel Tower, a four legged lattice tapering to a spire. */
function buildEiffel(p, sunXZ) {
  const g = new THREE.Group();
  const iron = p.landmarkColor || '#6b5848';
  const ironLit = p.landmarkLit || '#caa377';
  const H = 300;
  // four legs as box struts curving in, plus two platform decks
  const baseHalf = 52;
  const levels = [0, 0.16, 0.38, 0.66, 1.0];
  const halfAt = (f) => baseHalf * (1 - f) * (1 - f * 0.3) + 3;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let i = 0; i < levels.length - 1; i++) {
        const f0 = levels[i];
        const f1 = levels[i + 1];
        const from = new THREE.Vector3(sx * halfAt(f0), f0 * H, sz * halfAt(f0));
        const to = new THREE.Vector3(sx * halfAt(f1), f1 * H, sz * halfAt(f1));
        const lit = sx * sunXZ.x + sz * sunXZ.y > 0 ? ironLit : iron;
        g.add(strut(from, to, 6 - i, lit));
      }
    }
  }
  // platform decks
  for (const f of [0.16, 0.38]) {
    const hh = halfAt(f);
    const deck = shadedBox(hh * 2 + 8, 7, hh * 2 + 8, iron, p, sunXZ);
    deck.position.y = f * H;
    g.add(deck);
  }
  // cross bracing arches near the base read as the Eiffel curve
  const archMat = new THREE.MeshBasicMaterial({ color: iron });
  for (const sx of [-1, 1]) {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(sx * baseHalf, 0, 0),
      new THREE.Vector3(0, H * 0.13, 0),
      new THREE.Vector3(-sx * baseHalf, 0, 0)
    );
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 2.4, 5, false), archMat);
    g.add(tube);
  }
  // spire
  const spire = shadedCylinder(0.4, 3, 60, iron, ironLit, p, sunXZ, 6);
  spire.position.y = H + 26;
  g.add(spire);
  const top = shadedBox(10, 14, 10, iron, p, sunXZ);
  top.position.y = H - 4;
  g.add(top);
  g.userData.footprint = { w: baseHalf * 2, d: baseHalf * 2, h: H + 56 };
  return g;
}

/* Bangkok: Wat Arun, a tapering stepped prang with a pointed crown. */
function buildWatArun(p, sunXZ) {
  const g = new THREE.Group();
  const stone = p.landmarkColor || '#e8dcc2';
  const lit = p.landmarkLit || '#fff3da';
  const TIERS = 6;
  let y = 0;
  for (let t = 0; t < TIERS; t++) {
    const f = 1 - t / TIERS;
    const r = 30 * f + 4;
    const h = 26 * f + 10;
    const tier = shadedCylinder(r * 0.86, r, h, stone, lit, p, sunXZ, 8);
    tier.position.y = y + h / 2;
    tier.rotation.y = Math.PI / 8;
    g.add(tier);
    // small corner spirelets on the lower tiers
    if (t < 3) {
      for (let c = 0; c < 4; c++) {
        const a = (c / 4) * Math.PI * 2 + Math.PI / 4;
        const sp = shadedCylinder(0.5, 2.4 * f, 16 * f + 5, stone, lit, p, sunXZ, 6);
        sp.position.set(Math.cos(a) * r * 0.95, y + h, Math.sin(a) * r * 0.95);
        g.add(sp);
      }
    }
    y += h * 0.92;
  }
  const crown = shadedCylinder(0.3, 7, 60, stone, lit, p, sunXZ, 8);
  crown.position.y = y + 30;
  g.add(crown);
  g.userData.footprint = { w: 60, d: 60, h: y + 60 };
  return g;
}

/* Singapore: Marina Bay Sands, three leaning towers under a long deck. */
function buildMarinaBay(p, sunXZ) {
  const g = new THREE.Group();
  const tower = p.landmarkColor || '#cfe0ee';
  const H = 200;
  const gap = 60;
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * gap;
    const t = shadedBox(34, H, 26, tower, p, sunXZ);
    t.position.set(x, H / 2, 0);
    t.rotation.z = (i - 1) * 0.06; // slight lean inward
    g.add(t);
  }
  // the boat deck bridging the tops
  const deck = shadedBox(gap * 2 + 60, 12, 40, tower, p, sunXZ);
  deck.position.set(0, H + 8, 0);
  g.add(deck);
  // a green strip and a couple of pods on the deck
  const garden = shadedBox(gap * 2 + 40, 3, 26, p.landmarkLit || '#3f7a52', p, sunXZ);
  garden.position.set(8, H + 16, 0);
  g.add(garden);
  g.userData.footprint = { w: gap * 2 + 60, d: 40, h: H + 16 };
  return g;
}

/* Ha Long Bay: a cluster of karst rock islands rising from the water. */
function buildKarst(p, sunXZ) {
  const g = new THREE.Group();
  const rock = p.landmarkColor || '#6f7a5e';
  const lit = p.landmarkLit || '#aeb78a';
  const rand = rng(91);
  const count = 7;
  let maxh = 0;
  for (let i = 0; i < count; i++) {
    const r = 24 + rand() * 36;
    const h = 90 + rand() * 150;
    maxh = Math.max(maxh, h);
    // a karst: a tall lump, wider at the waterline, rounded top
    const rock1 = shadedCylinder(r * 0.4, r, h, rock, lit, p, sunXZ, 9);
    rock1.position.set((rand() - 0.5) * 520, h / 2 - 8, (rand() - 0.5) * 360);
    rock1.scale.z = 0.7 + rand() * 0.5;
    const cap = shadedCylinder(r * 0.05, r * 0.42, h * 0.22, rock, lit, p, sunXZ, 9);
    cap.position.set(rock1.position.x, h - 8, rock1.position.z);
    cap.scale.z = rock1.scale.z;
    g.add(rock1, cap);
  }
  g.userData.footprint = { w: 0, d: 0, h: maxh }; // islands, no single footprint
  return g;
}

/* New York: an Empire State style stepped spire as the hero. */
function buildSpire(p, sunXZ) {
  const g = new THREE.Group();
  const base = p.landmarkColor || p.towers[0];
  const setbacks = [
    { w: 90, d: 90, h: 110 },
    { w: 64, d: 64, h: 90 },
    { w: 44, d: 44, h: 80 },
    { w: 30, d: 30, h: 70 },
  ];
  let y = 0;
  for (const s of setbacks) {
    const b = shadedBox(s.w, s.h, s.d, base, p, sunXZ);
    b.position.y = y + s.h / 2;
    g.add(b);
    y += s.h;
  }
  const mast = shadedCylinder(0.5, 6, 70, base, p.landmarkLit || p.windowLit, p, sunXZ, 8);
  mast.position.y = y + 35;
  g.add(mast);
  g.userData.footprint = { w: 90, d: 90, h: y + 70 };
  return g;
}

import * as THREE from 'three';

/*
 * Painted ground: one big canvas with the land gradient, the street
 * grid, the city's water body, the long shadows of every building, and
 * a sun glint on the water. Printed-poster shadows: cheap,
 * deterministic, and they anchor every building. The water body and
 * land tone come from the city config; the shape is chosen by
 * p.groundStyle. No GPU lights.
 */
const SIZE = 9000;   // meters covered
const RES = 2048;

export function createGround(p, footprints) {
  const canvas = document.createElement('canvas');
  canvas.width = RES;
  canvas.height = RES;
  const g = canvas.getContext('2d');
  const s = RES / SIZE; // px per meter
  const toX = (x) => (x + SIZE / 2) * s;
  const toZ = (z) => (z + SIZE / 2) * s;

  // land gradient, warmer toward the sun horizon
  const grad = g.createLinearGradient(RES, 0, 0, 0);
  grad.addColorStop(0, p.sand);
  grad.addColorStop(1, p.sandFar);
  g.fillStyle = grad;
  g.fillRect(0, 0, RES, RES);

  // faint plot texture
  g.globalAlpha = 0.06;
  let seed = (p.layout && p.layout.seed) || 12345;
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = rand() < 0.5 ? '#000000' : '#ffffff';
    g.fillRect(rand() * RES, rand() * RES, 8 + rand() * 40, 8 + rand() * 40);
  }
  g.globalAlpha = 1;

  // ---- water body ----
  const glintAt = paintWater(g, p, toX, toZ, s);

  // ---- streets (skipped on open bay layouts) ----
  if (p.groundStyle !== 'islands') {
    g.strokeStyle = p.roadCasing;
    g.lineWidth = 26 * s;
    line(g, toX(0), 0, toX(0), RES);
    g.strokeStyle = p.road;
    g.lineWidth = 20 * s;
    line(g, toX(0), 0, toX(0), RES);
    g.lineWidth = 9 * s;
    for (let z = -2400; z <= 2400; z += 320) {
      line(g, toX(-2800), toZ(z), toX(1250), toZ(z + 140));
    }
    g.lineWidth = 14 * s;
    g.beginPath();
    g.moveTo(toX(-2600), toZ(2200));
    g.bezierCurveTo(toX(-1400), toZ(600), toX(-1500), toZ(-1400), toX(-2700), toZ(-2600));
    g.stroke();
  }

  // ---- long shadows: skewed quads away from the sun ----
  const azim = THREE.MathUtils.degToRad(p.sunAzimuth);
  const sx = -Math.sin(azim);
  const sz = Math.cos(azim);
  const stretch = 1.5;
  g.fillStyle = p.shadowInk;
  for (const f of footprints) {
    const len = f.h * stretch;
    const hw = f.w / 2;
    const hd = f.d / 2;
    g.beginPath();
    g.moveTo(toX(f.x - hw), toZ(f.z + hd));
    g.lineTo(toX(f.x + hw), toZ(f.z + hd));
    g.lineTo(toX(f.x + hw + sx * len), toZ(f.z + hd + sz * len));
    g.lineTo(toX(f.x - hw + sx * len), toZ(f.z - hd + sz * len));
    g.closePath();
    g.fill();
  }

  // ---- sun glint streak over the water ----
  if (glintAt) {
    g.globalAlpha = 0.5;
    const gx = toX(glintAt.x);
    const gz = toZ(glintAt.z);
    const gl = g.createRadialGradient(gx, gz, 0, gx, gz, 520 * s);
    gl.addColorStop(0, p.waterGlint);
    gl.addColorStop(1, 'rgba(255,180,107,0)');
    g.fillStyle = gl;
    g.fillRect(0, 0, RES, RES);
    g.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshBasicMaterial({ map: tex }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

function line(g, x0, y0, x1, y1) {
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
}

/* Paints the city water body and returns where to put the sun glint. */
function paintWater(g, p, toX, toZ, s) {
  g.fillStyle = p.water;
  const style = p.groundStyle;
  if (style === 'creek') {
    g.beginPath();
    g.moveTo(toX(900), toZ(-4500));
    g.bezierCurveTo(toX(700), toZ(-1800), toX(1500), toZ(-300), toX(1250), toZ(1500));
    g.lineTo(toX(1250), toZ(4500));
    g.lineTo(toX(4500), toZ(4500));
    g.lineTo(toX(4500), toZ(-4500));
    g.closePath();
    g.fill();
    return { x: 1500, z: -1000 };
  }
  if (style === 'river') {
    // a broad river curving down the east of the route
    g.lineWidth = 360 * s;
    g.strokeStyle = p.water;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(toX(700), toZ(-4500));
    g.bezierCurveTo(toX(500), toZ(-1500), toX(1100), toZ(800), toX(820), toZ(4500));
    g.stroke();
    return { x: 760, z: -1200 };
  }
  if (style === 'bay') {
    // most of the frame is water, a coastal city on the left
    g.fillRect(toX(-300), 0, RES, RES);
    return { x: 900, z: -1400 };
  }
  if (style === 'islands') {
    // open water everywhere (Ha Long): the rocks sit in it
    g.fillRect(0, 0, RES, RES);
    return { x: 700, z: -1500 };
  }
  // 'grid' (Manhattan): rivers on both sides of the island
  g.fillStyle = p.water;
  g.fillRect(toX(-4500), 0, (4500 - 700) * s, RES);  // west river
  g.fillRect(toX(900), 0, RES, RES);                 // east river
  return { x: 1100, z: -1300 };
}

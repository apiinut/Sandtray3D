import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

// Minimal FileReader polyfill for Node.js so Three.js GLTFExporter can output binary .glb
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = buf;
        if (this.onloadend) this.onloadend({ target: this });
        if (this.onload) this.onload({ target: this });
      });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        const base64 = Buffer.from(buf).toString('base64');
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${base64}`;
        if (this.onloadend) this.onloadend({ target: this });
        if (this.onload) this.onload({ target: this });
      });
    }
  };
}

const MODELS_DIR = path.resolve('public/assets/models');
fs.mkdirSync(MODELS_DIR, { recursive: true });

// Deterministic pseudo-random generator for reproducible organic geometry
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mat(color, roughness = 0.78, metalness = 0.04, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });
}

function addMesh(parent, geo, material, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  parent.add(m);
  return m;
}

/** Displace sphere/cylinder vertices organically */
function perturbGeometry(geo, amount, freq = 3.0, seed = 42) {
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const s1 = seed * 0.13;
  const s2 = seed * 0.27;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * freq + s1) * Math.cos(v.y * freq + s2) +
      0.5 * Math.sin(v.z * freq * 1.7 + s1 * 2.1);
    const factor = 1 + n * amount;
    v.multiplyScalar(factor);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Normalize group so bottom rests at y=0 and centered on X/Z */
function normalizeBottomCenter(group, targetMaxDim = 1.0) {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const s = targetMaxDim / maxDim;

  const wrapper = new THREE.Group();
  group.position.set(-center.x, -box.min.y, -center.z);
  wrapper.add(group);
  wrapper.scale.setScalar(s);
  wrapper.updateMatrixWorld(true);
  return wrapper;
}

// ============================================================================
// 1. VEGETATION (9 Significant Symbols from Appendix J)
// ============================================================================

function buildSmallStandingTimbers() {
  const g = new THREE.Group();
  const barkDark = mat('#6e4b30', 0.92);
  const barkMid = mat('#825a3a', 0.9);
  const barkLight = mat('#946b47', 0.88);
  const woodCut = mat('#d4b48a', 0.82);

  const posts = [
    { x: -0.22, z: 0.08, h: 1.05, r: 0.095, tiltX: 0.04, tiltZ: -0.05, m: barkDark },
    { x: 0.0, z: -0.06, h: 1.25, r: 0.105, tiltX: -0.03, tiltZ: 0.02, m: barkMid },
    { x: 0.21, z: 0.06, h: 0.92, r: 0.09, tiltX: 0.05, tiltZ: 0.06, m: barkLight },
    { x: -0.09, z: 0.22, h: 0.78, r: 0.08, tiltX: -0.04, tiltZ: -0.03, m: barkMid },
    { x: 0.14, z: -0.2, h: 0.86, r: 0.085, tiltX: 0.02, tiltZ: -0.04, m: barkDark },
  ];

  posts.forEach((p, idx) => {
    const postGroup = new THREE.Group();
    const cyl = perturbGeometry(new THREE.CylinderGeometry(p.r * 0.9, p.r * 1.08, p.h, 12, 4), 0.04, 6, idx + 10);
    addMesh(postGroup, cyl, p.m, [0, p.h / 2, 0]);
    // Cut top wood face
    addMesh(postGroup, new THREE.CylinderGeometry(p.r * 0.84, p.r * 0.84, 0.015, 12), woodCut, [0, p.h, 0]);
    // Subtle wood ring
    addMesh(postGroup, new THREE.RingGeometry(p.r * 0.3, p.r * 0.42, 12), barkLight, [0, p.h + 0.009, 0], [-Math.PI / 2, 0, 0]);
    postGroup.position.set(p.x, 0, p.z);
    postGroup.rotation.set(p.tiltX, idx * 1.1, p.tiltZ);
    g.add(postGroup);
  });

  // Natural twine binding them loosely near middle
  addMesh(g, new THREE.TorusGeometry(0.28, 0.02, 8, 24), mat('#b79360', 0.9), [0, 0.42, 0.02], [Math.PI / 2, 0, 0]);
  return normalizeBottomCenter(g, 1.35);
}

function buildPineTree() {
  const g = new THREE.Group();
  const trunkMat = mat('#6b442a', 0.92);
  const foliage1 = mat('#2a5a3c', 0.85);
  const foliage2 = mat('#336b46', 0.84);
  const foliage3 = mat('#3d7c52', 0.82);

  addMesh(g, new THREE.CylinderGeometry(0.08, 0.14, 0.55, 10), trunkMat, [0, 0.275, 0]);
  const tiers = [
    { y: 0.65, r: 0.62, h: 0.58, m: foliage1 },
    { y: 0.98, r: 0.50, h: 0.54, m: foliage2 },
    { y: 1.28, r: 0.37, h: 0.48, m: foliage2 },
    { y: 1.54, r: 0.23, h: 0.40, m: foliage3 },
  ];
  tiers.forEach((t, i) => {
    const cone = perturbGeometry(new THREE.ConeGeometry(t.r, t.h, 11, 3), 0.055, 5.0, i + 20);
    addMesh(g, cone, t.m, [0, t.y, 0], [0, i * 0.5, 0]);
  });
  return normalizeBottomCenter(g, 1.65);
}

function buildStumpWithMushrooms() {
  const g = new THREE.Group();
  const barkMat = mat('#6d4c33', 0.93);
  const woodTopMat = mat('#c8a679', 0.84);
  const ringMat = mat('#9e7a52', 0.86);
  const stemMat = mat('#f3eadb', 0.78);
  const capRed = mat('#c74238', 0.58);
  const capWarm = mat('#d67c3e', 0.62);
  const spotMat = mat('#fff8ef', 0.7);
  const mossMat = mat('#517a41', 0.9);

  // Main gnarled stump
  const stumpGeo = perturbGeometry(new THREE.CylinderGeometry(0.36, 0.48, 0.62, 16, 5), 0.06, 5.5, 101);
  addMesh(g, stumpGeo, barkMat, [0, 0.31, 0]);
  // Cut top
  addMesh(g, new THREE.CylinderGeometry(0.33, 0.33, 0.02, 16), woodTopMat, [0, 0.615, 0]);
  addMesh(g, new THREE.RingGeometry(0.12, 0.16, 16), ringMat, [0, 0.627, 0], [-Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.RingGeometry(0.22, 0.25, 16), ringMat, [0, 0.627, 0], [-Math.PI / 2, 0, 0]);

  // Flared roots
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const root = new THREE.CylinderGeometry(0.06, 0.11, 0.36, 8);
    addMesh(g, root, barkMat, [Math.cos(a) * 0.42, 0.09, Math.sin(a) * 0.42], [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8]);
  }

  // Moss patches at base
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + 0.4;
    const moss = perturbGeometry(new THREE.SphereGeometry(0.13, 10, 8), 0.15, 6, i + 5);
    addMesh(g, moss, mossMat, [Math.cos(a) * 0.39, 0.06, Math.sin(a) * 0.39], [0, 0, 0], [1.2, 0.5, 1.0]);
  }

  // Cluster of mushrooms (on top & around base)
  const mushrooms = [
    { pos: [0.12, 0.62, 0.06], h: 0.24, r: 0.14, cap: capRed, tilt: [0.1, 0, -0.12], spots: true },
    { pos: [-0.08, 0.62, -0.05], h: 0.18, r: 0.10, cap: capRed, tilt: [-0.08, 0, 0.15], spots: true },
    { pos: [0.02, 0.62, 0.16], h: 0.13, r: 0.075, cap: capWarm, tilt: [0.15, 0, 0.05], spots: false },
    { pos: [-0.46, 0.0, 0.22], h: 0.20, r: 0.11, cap: capRed, tilt: [0.05, 0, 0.22], spots: true },
    { pos: [-0.36, 0.0, 0.34], h: 0.14, r: 0.08, cap: capWarm, tilt: [0.12, 0, 0.1], spots: false },
    { pos: [0.44, 0.0, -0.18], h: 0.17, r: 0.095, cap: capWarm, tilt: [-0.1, 0, -0.18], spots: false },
  ];

  mushrooms.forEach((m, idx) => {
    const mg = new THREE.Group();
    addMesh(mg, new THREE.CylinderGeometry(m.r * 0.26, m.r * 0.36, m.h, 10), stemMat, [0, m.h / 2, 0]);
    const capGeo = new THREE.SphereGeometry(m.r, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
    addMesh(mg, capGeo, m.cap, [0, m.h * 0.88, 0], [0, 0, 0], [1, 0.78, 1]);
    // Underside gills
    addMesh(mg, new THREE.CylinderGeometry(m.r * 0.95, m.r * 0.3, 0.015, 14), stemMat, [0, m.h * 0.88, 0]);
    if (m.spots) {
      for (let s = 0; s < 5; s++) {
        const sa = (s / 5) * Math.PI * 2 + idx;
        addMesh(mg, new THREE.SphereGeometry(m.r * 0.14, 6, 6), spotMat, [
          Math.cos(sa) * m.r * 0.58,
          m.h * 0.88 + m.r * 0.45,
          Math.sin(sa) * m.r * 0.58,
        ]);
      }
    }
    mg.position.set(...m.pos);
    mg.rotation.set(...m.tilt);
    g.add(mg);
  });

  return normalizeBottomCenter(g, 1.15);
}

function buildPinecone(targetSize = 0.75, scaleRows = 6, seed = 31) {
  const g = new THREE.Group();
  const coreMat = mat('#4e321e', 0.92);
  const scaleMat1 = mat('#72492c', 0.86);
  const scaleMat2 = mat('#8b5c38', 0.84);
  const tipMat = mat('#a67850', 0.82);

  // Core egg shape
  addMesh(g, new THREE.SphereGeometry(0.24, 12, 10), coreMat, [0, 0.42, 0], [0, 0, 0], [1, 1.55, 1]);

  const rand = mulberry32(seed);
  const goldenAngle = 2.3999632;
  const totalScales = scaleRows * 7;

  for (let i = 0; i < totalScales; i++) {
    const t = i / (totalScales - 1); // 0 bottom -> 1 top
    const angle = i * goldenAngle;
    const y = 0.12 + t * 0.64;
    const radius = Math.sin(t * Math.PI * 0.88 + 0.18) * 0.24;
    const sSize = (0.11 + Math.sin(t * Math.PI) * 0.05) * (0.92 + rand() * 0.16);

    const scaleGroup = new THREE.Group();
    const petal = new THREE.BoxGeometry(sSize * 1.1, sSize * 0.35, sSize * 1.5);
    addMesh(scaleGroup, petal, i % 2 === 0 ? scaleMat1 : scaleMat2, [0, 0, sSize * 0.55]);
    // Lighter woody tip
    addMesh(scaleGroup, new THREE.BoxGeometry(sSize * 0.75, sSize * 0.28, sSize * 0.35), tipMat, [0, 0.005, sSize * 1.25]);

    scaleGroup.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    scaleGroup.rotation.order = 'YXZ';
    scaleGroup.rotation.y = -angle + Math.PI / 2;
    scaleGroup.rotation.x = 0.42 - t * 0.85; // flare out more near bottom, tighter at top
    g.add(scaleGroup);
  }

  // Small stem at base
  addMesh(g, new THREE.CylinderGeometry(0.03, 0.04, 0.12, 8), coreMat, [0, 0.04, 0]);
  return normalizeBottomCenter(g, targetSize);
}

function buildDriedBark() {
  const g = new THREE.Group();
  const outerBark = mat('#644631', 0.94);
  const innerBark = mat('#8c6648', 0.88);
  const ridgeMat = mat('#4d3423', 0.96);

  // Curved bark shell (partial cylinder laid horizontally)
  const shell = new THREE.CylinderGeometry(0.45, 0.48, 1.2, 14, 6, true, -0.75, 1.5);
  perturbGeometry(shell, 0.05, 7.0, 55);
  const shellSolid = mat('#6b4b34', 0.94, 0.02, { side: THREE.DoubleSide });
  addMesh(g, shell, shellSolid, [0, -0.22, 0], [0, 0, Math.PI / 2]);

  // Bark thickness ridges along the curve
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.2;
    const ridge = perturbGeometry(new THREE.BoxGeometry(1.12 - Math.abs(i) * 0.06, 0.045, 0.07), 0.12, 8, i + 70);
    addMesh(g, ridge, i % 2 === 0 ? outerBark : ridgeMat, [0, Math.cos(a) * 0.46 - 0.22, Math.sin(a) * 0.46], [a, 0, 0]);
  }
  // Inner dry fiber layer
  addMesh(g, new THREE.BoxGeometry(1.05, 0.03, 0.42), innerBark, [0, 0.18, 0]);

  return normalizeBottomCenter(g, 1.05);
}

function buildPieceOfMoss() {
  const g = new THREE.Group();
  const mossBase = mat('#4b7338', 0.96);
  const mossLight = mat('#669447', 0.94);
  const mossDark = mat('#355628', 0.96);

  const lumps = [
    { pos: [0, 0.12, 0], s: [0.55, 0.24, 0.46], m: mossBase },
    { pos: [-0.28, 0.10, 0.14], s: [0.32, 0.18, 0.30], m: mossLight },
    { pos: [0.26, 0.11, -0.12], s: [0.34, 0.20, 0.28], m: mossDark },
    { pos: [0.16, 0.15, 0.20], s: [0.26, 0.16, 0.24], m: mossLight },
    { pos: [-0.18, 0.14, -0.20], s: [0.28, 0.17, 0.25], m: mossBase },
    { pos: [0.02, 0.21, -0.02], s: [0.25, 0.15, 0.24], m: mossLight },
  ];
  lumps.forEach((l, i) => {
    const geo = perturbGeometry(new THREE.SphereGeometry(1, 14, 10), 0.14, 5.0, i + 80);
    addMesh(g, geo, l.m, l.pos, [0, i * 0.7, 0], l.s);
  });
  return normalizeBottomCenter(g, 0.95);
}

function buildWalnut() {
  const g = new THREE.Group();
  const shellMat = mat('#8c5d36', 0.82);
  const seamMat = mat('#664123', 0.9);
  const shell2Mat = mat('#9e6c42', 0.8);

  // Pair of walnuts nestled together
  const nuts = [
    { pos: [-0.18, 0.22, 0.05], rot: [0.2, 0.4, 0.3], s: 1.0, m: shellMat },
    { pos: [0.22, 0.19, -0.06], rot: [-0.3, 1.2, -0.2], s: 0.9, m: shell2Mat },
  ];
  nuts.forEach((n, idx) => {
    const ng = new THREE.Group();
    const body = perturbGeometry(new THREE.SphereGeometry(0.24, 16, 12), 0.08, 10.0, idx + 90);
    addMesh(ng, body, n.m, [0, 0, 0], [0, 0, 0], [1.0, 1.18, 0.92]);
    // Classic walnut central ridge seam
    addMesh(ng, new THREE.TorusGeometry(0.23, 0.024, 8, 20), seamMat, [0, 0, 0], [0, Math.PI / 2, 0], [1.0, 1.16, 1.0]);
    ng.position.set(...n.pos);
    ng.rotation.set(...n.rot);
    ng.scale.setScalar(n.s);
    g.add(ng);
  });
  return normalizeBottomCenter(g, 0.78);
}

function buildPinkFlowers() {
  const g = new THREE.Group();
  const stemMat = mat('#4b7b3e', 0.85);
  const leafMat = mat('#5a8f49', 0.82);
  const petalPink = mat('#ee82a8', 0.65);
  const petalSoft = mat('#f7a8c4', 0.62);
  const centerMat = mat('#f3c74a', 0.55);

  // Small earthy tuft base
  addMesh(g, new THREE.CylinderGeometry(0.22, 0.28, 0.08, 12), mat('#557342', 0.92), [0, 0.04, 0]);

  // Basal leaves
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.SphereGeometry(0.14, 8, 6);
    addMesh(g, leaf, leafMat, [Math.cos(a) * 0.22, 0.12, Math.sin(a) * 0.22], [Math.sin(a) * 0.5, -a, -Math.cos(a) * 0.5], [1.4, 0.22, 0.55]);
  }

  const blooms = [
    { x: 0.0, z: 0.0, h: 0.68, tiltX: 0.05, tiltZ: -0.05, r: 0.14, m: petalPink },
    { x: -0.18, z: 0.12, h: 0.52, tiltX: 0.22, tiltZ: 0.22, r: 0.12, m: petalSoft },
    { x: 0.19, z: 0.08, h: 0.56, tiltX: 0.18, tiltZ: -0.24, r: 0.12, m: petalPink },
    { x: -0.08, z: -0.18, h: 0.58, tiltX: -0.22, tiltZ: 0.12, r: 0.11, m: petalSoft },
    { x: 0.14, z: -0.15, h: 0.46, tiltX: -0.25, tiltZ: -0.18, r: 0.10, m: petalPink },
  ];

  blooms.forEach((b) => {
    const bg = new THREE.Group();
    addMesh(bg, new THREE.CylinderGeometry(0.018, 0.024, b.h, 8), stemMat, [0, b.h / 2, 0]);
    const head = new THREE.Group();
    head.position.set(0, b.h, 0);
    // 5 petals
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2;
      addMesh(head, new THREE.SphereGeometry(b.r * 0.62, 10, 8), b.m, [Math.cos(pa) * b.r * 0.72, 0.01, Math.sin(pa) * b.r * 0.72], [0, -pa, 0], [1.15, 0.35, 0.85]);
    }
    addMesh(head, new THREE.SphereGeometry(b.r * 0.42, 10, 8), centerMat, [0, 0.03, 0], [0, 0, 0], [1, 0.65, 1]);
    bg.add(head);
    bg.position.set(b.x, 0.04, b.z);
    bg.rotation.set(b.tiltX, 0, b.tiltZ);
    g.add(bg);
  });

  return normalizeBottomCenter(g, 0.95);
}

// ============================================================================
// 2. NATURAL ITEMS (2 Significant Symbols + 2 Appendix B essentials)
// ============================================================================

function buildBirdNest() {
  const g = new THREE.Group();
  const twig1 = mat('#7a5332', 0.93);
  const twig2 = mat('#986d45', 0.91);
  const twig3 = mat('#5e3f25', 0.95);
  const strawMat = mat('#b68f5c', 0.9);
  const innerMat = mat('#4e341e', 0.96);

  // Hollow concave woven bowl via LatheGeometry
  const bowlProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.42, 0.07),
    new THREE.Vector2(0.46, 0.19),
    new THREE.Vector2(0.42, 0.25),
    new THREE.Vector2(0.35, 0.23),
    new THREE.Vector2(0.27, 0.13),
    new THREE.Vector2(0.14, 0.08),
    new THREE.Vector2(0.0, 0.075),
  ];
  const bowlGeo = new THREE.LatheGeometry(bowlProfile, 24);
  addMesh(g, bowlGeo, innerMat, [0, 0, 0]);

  // Multi-layered woven twigs wrapping the nest exterior and rim
  const rand = mulberry32(174);
  const twigMats = [twig1, twig2, twig3, strawMat];
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2 + (rand() - 0.5) * 0.24;
    const layer = i % 3;
    const r = 0.35 + layer * 0.038 + rand() * 0.04;
    const y = 0.05 + layer * 0.068 + rand() * 0.05;
    const len = 0.22 + rand() * 0.18;
    const rad = 0.013 + rand() * 0.008;
    const twig = new THREE.CylinderGeometry(rad * 0.78, rad, len, 6);
    addMesh(
      g,
      twig,
      twigMats[i % twigMats.length],
      [Math.cos(a) * r, y, Math.sin(a) * r],
      [Math.PI / 2 + (rand() - 0.5) * 0.32, 0, a + (rand() - 0.5) * 0.35]
    );
  }

  // Soft nestling bird sitting cozily inside the nest
  const bird = new THREE.Group();
  const bodyMat = mat('#8b6244', 0.78);
  const wingMat = mat('#66452e', 0.82);
  const breastMat = mat('#e3a268', 0.76);
  const headMat = mat('#7c563a', 0.76);
  const beakMat = mat('#e8a334', 0.45, 0.05);
  const eyeMat = mat('#151515', 0.18, 0.15);
  const eyeHighlightMat = mat('#ffffff', 0.15, 0.05);

  // Plump oval body nestled in the bowl
  addMesh(bird, new THREE.SphereGeometry(0.18, 16, 14), bodyMat, [0, 0.22, 0], [0.12, 0, 0], [0.95, 0.84, 1.25]);
  // Warm robin-orange/cream breast puff
  addMesh(bird, new THREE.SphereGeometry(0.14, 14, 12), breastMat, [0, 0.21, 0.10], [0, 0, 0], [0.88, 0.82, 0.82]);

  // Folded wings tucked on both sides
  addMesh(bird, new THREE.SphereGeometry(0.135, 14, 10), wingMat, [-0.145, 0.23, -0.02], [0.18, -0.18, 0.25], [0.42, 0.68, 1.25]);
  addMesh(bird, new THREE.SphereGeometry(0.135, 14, 10), wingMat, [0.145, 0.23, -0.02], [0.18, 0.18, -0.25], [0.42, 0.68, 1.25]);

  // Upturned fanned tail feathers peeking over the back rim of the nest
  const tailOffsets = [
    { x: 0, ry: 0, s: 1.0 },
    { x: -0.045, ry: -0.22, s: 0.9 },
    { x: 0.045, ry: 0.22, s: 0.9 },
  ];
  for (const t of tailOffsets) {
    addMesh(
      bird,
      new THREE.BoxGeometry(0.055, 0.018, 0.24),
      wingMat,
      [t.x, 0.30, -0.24],
      [0.48, t.ry, 0],
      [t.s, 1, t.s]
    );
  }

  // Round head perched forward and slightly raised
  addMesh(bird, new THREE.SphereGeometry(0.125, 16, 14), headMat, [0, 0.36, 0.14], [0, 0, 0], [0.96, 0.94, 1.02]);

  // Pointed yellow-orange beak
  addMesh(bird, new THREE.ConeGeometry(0.042, 0.13, 10), beakMat, [0, 0.355, 0.29], [Math.PI / 2 + 0.06, 0, 0]);

  // Glossy black eyes with tiny catchlights
  for (const side of [-1, 1]) {
    addMesh(bird, new THREE.SphereGeometry(0.024, 10, 8), eyeMat, [side * 0.088, 0.385, 0.215]);
    addMesh(bird, new THREE.SphereGeometry(0.008, 6, 6), eyeHighlightMat, [side * 0.095, 0.395, 0.232]);
  }

  // Slight natural turn so the bird faces 3/4 toward the camera
  bird.rotation.y = 0.28;
  g.add(bird);

  return normalizeBottomCenter(g, 0.96);
}

function buildNaturalCrystal() {
  const g = new THREE.Group();
  const baseRock = mat('#6e6b68', 0.92);
  const crystalMain = mat('#9b7ede', 0.16, 0.12, { transparent: true, opacity: 0.88 });
  const crystalLight = mat('#c5b3f2', 0.14, 0.12, { transparent: true, opacity: 0.84 });
  const crystalDeep = mat('#7252be', 0.18, 0.15, { transparent: true, opacity: 0.9 });

  // Rock matrix base
  const rock = perturbGeometry(new THREE.DodecahedronGeometry(0.36, 1), 0.12, 4.0, 181);
  addMesh(g, rock, baseRock, [0, 0.14, 0], [0, 0, 0], [1.2, 0.52, 1.1]);

  function addSpire(pos, rot, r, h, m) {
    const sg = new THREE.Group();
    const shaftH = h * 0.72;
    const tipH = h * 0.28;
    addMesh(sg, new THREE.CylinderGeometry(r * 0.92, r, shaftH, 6), m, [0, shaftH / 2, 0]);
    addMesh(sg, new THREE.ConeGeometry(r * 0.92, tipH, 6), m, [0, shaftH + tipH / 2, 0]);
    sg.position.set(...pos);
    sg.rotation.set(...rot);
    g.add(sg);
  }

  addSpire([0, 0.16, 0], [0.06, 0.2, -0.05], 0.14, 0.95, crystalMain);
  addSpire([-0.18, 0.14, 0.10], [0.24, 0.8, 0.32], 0.11, 0.68, crystalLight);
  addSpire([0.19, 0.14, 0.08], [0.18, -0.4, -0.34], 0.10, 0.72, crystalDeep);
  addSpire([0.06, 0.14, -0.18], [-0.32, 0.1, -0.12], 0.10, 0.62, crystalLight);
  addSpire([-0.14, 0.12, -0.14], [-0.26, 0.5, 0.28], 0.085, 0.50, crystalDeep);

  return normalizeBottomCenter(g, 1.05);
}

function buildSeashell() {
  const g = new THREE.Group();

  // Parametric solid scallop shell with curved dome, 11 radiating flutes, wavy scalloped rim,
  // concentric growth bands, and vertex-colored peach/coral-to-ivory gradients.
  const uSegs = 28;
  const vSegs = 56;
  const numRibs = 11;
  const maxAngle = 0.43 * Math.PI; // ~155 deg fan

  const positions = [];
  const colors = [];
  const indices = [];

  const colUmbo = new THREE.Color('#cc6e4c');
  const colRidge = new THREE.Color('#f7e8da');
  const colGroove = new THREE.Color('#d28664');
  const colEdge = new THREE.Color('#fbf2ea');
  const colInner = new THREE.Color('#faeee4');
  const tmpColor = new THREE.Color();

  function evalShellPoint(u, v, isInner) {
    const theta = v * maxAngle;
    // Broad rounded fan outline + wavy scalloped margin
    const baseR = 0.72 * (0.76 + 0.24 * Math.cos(v * Math.PI * 0.5));
    const ribWave = Math.cos(numRibs * Math.PI * v); // +1 on rib crest, -1 in groove
    const scallop = 1 + 0.052 * Math.pow(u, 1.35) * ribWave;
    const r = (0.04 + 0.96 * u) * baseR * scallop;

    const x = Math.sin(theta) * r;
    const z = Math.cos(theta) * r;

    // Smooth convex dome curving down toward the rim and sides
    const dome = 0.23 * Math.sin(u * Math.PI * 0.86) * Math.cos(v * Math.PI * 0.46);
    // Pronounced radiating flutes deepening toward the outer margin
    const ribAmp = isInner ? 0.020 : 0.052;
    const rib = ribAmp * Math.pow(u, 0.82) * (0.5 + 0.5 * ribWave);
    // Subtle concentric growth ridges on outer face
    const growth = isInner ? 0 : 0.006 * Math.sin(u * Math.PI * 16) * (0.3 + 0.7 * u);
    // Solid shell thickness tapering slightly toward the rim
    const thickness = isInner ? -(0.024 + 0.020 * (1 - u)) : 0;

    const y = dome + rib + growth + thickness;
    return { x, y, z, ribWave };
  }

  const rowStride = vSegs + 1;
  const surfaceVerts = (uSegs + 1) * rowStride;

  // 1. Outer ribbed surface
  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = (iv / vSegs) * 2 - 1;
      const { x, y, z, ribWave } = evalShellPoint(u, v, false);
      positions.push(x, y, z);

      // Blend warm coral umbo -> alternating cream ribs & coral-peach grooves -> ivory margin
      const ribT = 0.5 + 0.5 * ribWave;
      tmpColor.copy(colGroove).lerp(colRidge, ribT);
      // Concentric coral growth band around u ~ 0.65
      const band = Math.exp(-Math.pow((u - 0.64) / 0.11, 2)) * 0.42;
      tmpColor.lerp(colUmbo, Math.max(0, 1 - u * 2.1) * 0.8 + band);
      tmpColor.lerp(colEdge, Math.pow(u, 3.0) * 0.3);
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
  }

  // 2. Inner pearlescent concave surface
  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = (iv / vSegs) * 2 - 1;
      const { x, y, z } = evalShellPoint(u, v, true);
      positions.push(x, y, z);
      tmpColor.copy(colInner).lerp(colGroove, (1 - u) * 0.18);
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
  }

  // Outer triangles (CCW looking from +Y)
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * rowStride + iv;
      const b = a + 1;
      const c = (iu + 1) * rowStride + iv;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Inner triangles (reversed winding)
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = surfaceVerts + iu * rowStride + iv;
      const b = a + 1;
      const c = surfaceVerts + (iu + 1) * rowStride + iv;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Stitch outer scalloped margin (u = 1)
  for (let iv = 0; iv < vSegs; iv++) {
    const o0 = uSegs * rowStride + iv;
    const o1 = o0 + 1;
    const i0 = surfaceVerts + o0;
    const i1 = surfaceVerts + o1;
    indices.push(o0, i0, o1);
    indices.push(o1, i0, i1);
  }

  // Stitch left & right side edges (v = -1 and v = +1)
  for (let iu = 0; iu < uSegs; iu++) {
    const oL0 = iu * rowStride;
    const oL1 = (iu + 1) * rowStride;
    const iL0 = surfaceVerts + oL0;
    const iL1 = surfaceVerts + oL1;
    indices.push(oL0, iL0, oL1);
    indices.push(oL1, iL0, iL1);

    const oR0 = iu * rowStride + vSegs;
    const oR1 = (iu + 1) * rowStride + vSegs;
    const iR0 = surfaceVerts + oR0;
    const iR1 = surfaceVerts + oR1;
    indices.push(oR0, oR1, iR0);
    indices.push(oR1, iR1, iR0);
  }

  const shellGeo = new THREE.BufferGeometry();
  shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shellGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shellGeo.setIndex(indices);
  shellGeo.computeVertexNormals();

  const shellMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.06,
  });

  const shellGroup = new THREE.Group();
  shellGroup.add(new THREE.Mesh(shellGeo, shellMat));

  // Classic scallop hinge auricles ("wings/ears") on both sides of the umbo
  const earMat = mat('#e3a786', 0.4, 0.06);
  const earShape = new THREE.Shape();
  earShape.moveTo(-0.24, -0.02);
  earShape.lineTo(0.24, -0.02);
  earShape.lineTo(0.19, 0.14);
  earShape.lineTo(-0.19, 0.14);
  earShape.closePath();
  const earGeo = new THREE.ExtrudeGeometry(earShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  earGeo.rotateX(Math.PI / 2);
  addMesh(shellGroup, earGeo, earMat, [0, 0.04, 0.01]);

  // Rounded umbo (hinge beak)
  addMesh(shellGroup, new THREE.SphereGeometry(0.068, 12, 10), mat('#cc6e4c', 0.38, 0.05), [0, 0.048, 0.038], [0, 0, 0], [1.18, 0.72, 1.0]);

  // Prop the shell upright at ~45 deg with hinge resting at the bottom and ribbed fan facing forward-up
  const pivot = new THREE.Group();
  shellGroup.rotation.y = Math.PI;
  pivot.add(shellGroup);
  pivot.rotation.set(0.76, -0.18, 0);
  g.add(pivot);

  return normalizeBottomCenter(g, 0.85);
}

function buildRiverStones() {
  const g = new THREE.Group();
  const stones = [
    { pos: [0, 0.10, 0], s: [0.42, 0.14, 0.34], c: '#7a7874', ry: 0.2 },
    { pos: [0.02, 0.24, -0.01], s: [0.32, 0.11, 0.26], c: '#9a958d', ry: 0.9 },
    { pos: [-0.01, 0.35, 0.01], s: [0.22, 0.09, 0.19], c: '#b8b2a8', ry: 1.7 },
    { pos: [0.36, 0.07, 0.22], s: [0.20, 0.08, 0.16], c: '#66686b', ry: 0.5 },
  ];
  stones.forEach((st, i) => {
    const geo = perturbGeometry(new THREE.SphereGeometry(1, 14, 10), 0.06, 3.0, i + 175);
    addMesh(g, geo, mat(st.c, 0.42, 0.06), st.pos, [0, st.ry, 0], st.s);
  });
  return normalizeBottomCenter(g, 0.9);
}

// ============================================================================
// 3. SPIRITUAL / MYSTICAL (1 Significant Symbol + 4 Appendix B essentials)
// ============================================================================

function buildSkull() {
  const g = new THREE.Group();
  const boneMat = mat('#ece4d4', 0.62, 0.04);
  const shadowMat = mat('#2a2420', 0.95);
  const toothMat = mat('#f5f0e6', 0.45);

  // Cranium
  addMesh(g, new THREE.SphereGeometry(0.34, 18, 14), boneMat, [0, 0.42, -0.03], [0, 0, 0], [0.95, 1.0, 1.08]);
  // Cheekbones / upper face
  addMesh(g, new THREE.BoxGeometry(0.46, 0.24, 0.30), boneMat, [0, 0.22, 0.16]);
  // Upper jaw / maxilla
  addMesh(g, new THREE.CylinderGeometry(0.18, 0.16, 0.16, 12), boneMat, [0, 0.11, 0.22], [0, 0, 0], [1.1, 1, 0.85]);

  // Eye sockets
  addMesh(g, new THREE.SphereGeometry(0.095, 12, 10), shadowMat, [-0.125, 0.31, 0.27], [0, 0, 0], [1.0, 1.05, 0.55]);
  addMesh(g, new THREE.SphereGeometry(0.095, 12, 10), shadowMat, [0.125, 0.31, 0.27], [0, 0, 0], [1.0, 1.05, 0.55]);

  // Nasal cavity
  addMesh(g, new THREE.ConeGeometry(0.048, 0.11, 4), shadowMat, [0, 0.20, 0.315], [0, Math.PI / 4, 0]);

  // Teeth row
  for (let i = -2; i <= 2; i++) {
    addMesh(g, new THREE.BoxGeometry(0.042, 0.075, 0.04), toothMat, [i * 0.052, 0.055, 0.33]);
  }

  return normalizeBottomCenter(g, 0.88);
}

function buildBuddhaStatue() {
  const g = new THREE.Group();
  const goldMat = mat('#d9a84e', 0.32, 0.65);
  const baseMat = mat('#b88938', 0.42, 0.52);

  // Lotus pedestal
  addMesh(g, new THREE.CylinderGeometry(0.44, 0.48, 0.12, 16), baseMat, [0, 0.06, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    addMesh(g, new THREE.SphereGeometry(0.09, 8, 6), goldMat, [Math.cos(a) * 0.40, 0.14, Math.sin(a) * 0.40], [0, -a, 0], [1.2, 0.65, 0.7]);
  }
  addMesh(g, new THREE.CylinderGeometry(0.36, 0.40, 0.06, 16), goldMat, [0, 0.16, 0]);

  // Crossed legs (meditation posture)
  addMesh(g, new THREE.SphereGeometry(0.30, 14, 10), goldMat, [0, 0.26, 0.04], [0, 0, 0], [1.25, 0.42, 0.88]);
  // Torso
  addMesh(g, new THREE.CylinderGeometry(0.16, 0.24, 0.44, 14), goldMat, [0, 0.52, -0.02]);
  // Shoulders & arms folded to lap
  addMesh(g, new THREE.SphereGeometry(0.11, 10, 8), goldMat, [-0.19, 0.66, -0.02]);
  addMesh(g, new THREE.SphereGeometry(0.11, 10, 8), goldMat, [0.19, 0.66, -0.02]);
  addMesh(g, new THREE.CylinderGeometry(0.06, 0.055, 0.30, 8), goldMat, [-0.21, 0.50, 0.04], [0.35, 0, 0.18]);
  addMesh(g, new THREE.CylinderGeometry(0.06, 0.055, 0.30, 8), goldMat, [0.21, 0.50, 0.04], [0.35, 0, -0.18]);
  // Hands resting in lap
  addMesh(g, new THREE.SphereGeometry(0.08, 10, 8), goldMat, [0, 0.37, 0.15], [0, 0, 0], [1.4, 0.55, 0.9]);
  // Head & Ushnisha (crown/flame topknot)
  addMesh(g, new THREE.SphereGeometry(0.145, 14, 12), goldMat, [0, 0.86, 0], [0, 0, 0], [0.95, 1.08, 0.95]);
  addMesh(g, new THREE.SphereGeometry(0.065, 10, 8), goldMat, [0, 1.01, 0]);
  addMesh(g, new THREE.ConeGeometry(0.032, 0.13, 8), goldMat, [0, 1.10, 0]);

  return normalizeBottomCenter(g, 1.25);
}

function buildAngel() {
  const g = new THREE.Group();
  const robeMat = mat('#f5f3ee', 0.62, 0.04);
  const wingMat = mat('#ffffff', 0.55, 0.05);
  const skinMat = mat('#f1cfb8', 0.72);
  const haloMat = mat('#eab949', 0.25, 0.78);

  // Flowing robe
  addMesh(g, new THREE.ConeGeometry(0.30, 0.86, 16), robeMat, [0, 0.43, 0]);
  // Head
  addMesh(g, new THREE.SphereGeometry(0.13, 14, 12), skinMat, [0, 0.95, 0]);
  // Halo
  addMesh(g, new THREE.TorusGeometry(0.13, 0.018, 8, 20), haloMat, [0, 1.13, -0.02], [Math.PI / 2 - 0.15, 0, 0]);
  // Wings
  for (const side of [-1, 1]) {
    const wg = new THREE.Group();
    addMesh(wg, new THREE.SphereGeometry(0.18, 10, 8), wingMat, [side * 0.22, 0.76, -0.14], [0.15, side * -0.35, side * 0.35], [1.3, 0.65, 0.22]);
    addMesh(wg, new THREE.SphereGeometry(0.15, 10, 8), wingMat, [side * 0.18, 0.60, -0.15], [0.1, side * -0.25, side * 0.55], [1.2, 0.55, 0.2]);
    g.add(wg);
  }
  return normalizeBottomCenter(g, 1.2);
}

function buildCross() {
  const g = new THREE.Group();
  const woodMat = mat('#7c5230', 0.74);
  const trimMat = mat('#d6a84c', 0.32, 0.68);

  // Stepped base
  addMesh(g, new THREE.BoxGeometry(0.46, 0.08, 0.30), woodMat, [0, 0.04, 0]);
  addMesh(g, new THREE.BoxGeometry(0.32, 0.08, 0.22), woodMat, [0, 0.12, 0]);
  // Vertical & horizontal beams
  addMesh(g, new THREE.BoxGeometry(0.12, 0.96, 0.10), woodMat, [0, 0.62, 0]);
  addMesh(g, new THREE.BoxGeometry(0.56, 0.12, 0.10), woodMat, [0, 0.80, 0]);
  // Subtle golden inlay
  addMesh(g, new THREE.BoxGeometry(0.04, 0.86, 0.108), trimMat, [0, 0.62, 0]);
  addMesh(g, new THREE.BoxGeometry(0.48, 0.04, 0.108), trimMat, [0, 0.80, 0]);

  return normalizeBottomCenter(g, 1.15);
}

function buildAltarCandle() {
  const g = new THREE.Group();
  const holderMat = mat('#c69a4b', 0.32, 0.72);
  const waxMat = mat('#f7f0df', 0.68);
  const flameOuter = mat('#ff9b26', 0.2, 0.0, { emissive: '#ff7700', emissiveIntensity: 0.7 });
  const flameInner = mat('#fff1a8', 0.1, 0.0, { emissive: '#ffdd55', emissiveIntensity: 0.9 });

  // Brass candle holder
  addMesh(g, new THREE.CylinderGeometry(0.24, 0.28, 0.06, 16), holderMat, [0, 0.03, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.06, 0.10, 0.16, 12), holderMat, [0, 0.14, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.18, 0.12, 0.05, 16), holderMat, [0, 0.23, 0]);

  // Wax pillar
  addMesh(g, new THREE.CylinderGeometry(0.11, 0.115, 0.48, 16), waxMat, [0, 0.49, 0]);
  // Melted wax drips
  addMesh(g, new THREE.SphereGeometry(0.03, 8, 8), waxMat, [0.10, 0.66, 0.02], [0, 0, 0], [0.7, 2.0, 0.7]);
  addMesh(g, new THREE.SphereGeometry(0.026, 8, 8), waxMat, [-0.08, 0.68, 0.07], [0, 0, 0], [0.7, 1.6, 0.7]);

  // Wick & flame
  addMesh(g, new THREE.CylinderGeometry(0.008, 0.008, 0.05, 6), mat('#2b2520', 0.9), [0, 0.75, 0]);
  addMesh(g, new THREE.ConeGeometry(0.05, 0.16, 10), flameOuter, [0, 0.85, 0]);
  addMesh(g, new THREE.SphereGeometry(0.032, 8, 8), flameInner, [0, 0.81, 0], [0, 0, 0], [0.85, 1.3, 0.85]);

  return normalizeBottomCenter(g, 0.95);
}

// ============================================================================
// 4. HOUSEHOLD ITEMS (5 Significant Symbols + 3 Appendix B essentials)
// ============================================================================

function buildBed() {
  const g = new THREE.Group();
  const woodMat = mat('#8a5c38', 0.72);
  const mattressMat = mat('#f5f1e8', 0.86);
  const blanketMat = mat('#5c85a6', 0.88);
  const pillowMat = mat('#fbf9f4', 0.84);

  // Legs
  for (const [lx, lz] of [[-0.48, -0.72], [0.48, -0.72], [-0.48, 0.72], [0.48, 0.72]]) {
    addMesh(g, new THREE.BoxGeometry(0.08, 0.24, 0.08), woodMat, [lx, 0.12, lz]);
  }
  // Frame
  addMesh(g, new THREE.BoxGeometry(1.04, 0.14, 1.52), woodMat, [0, 0.24, 0]);
  // Headboard & footboard
  addMesh(g, new THREE.BoxGeometry(1.06, 0.62, 0.08), woodMat, [0, 0.50, -0.74]);
  addMesh(g, new THREE.BoxGeometry(1.06, 0.34, 0.08), woodMat, [0, 0.36, 0.74]);
  // Mattress
  addMesh(g, new THREE.BoxGeometry(0.96, 0.18, 1.40), mattressMat, [0, 0.38, 0]);
  // Blanket covering lower 2/3
  addMesh(g, new THREE.BoxGeometry(0.99, 0.19, 0.92), blanketMat, [0, 0.39, 0.24]);
  // Folded white sheet edge
  addMesh(g, new THREE.BoxGeometry(0.99, 0.05, 0.12), mattressMat, [0, 0.48, -0.18]);
  // Two pillows
  addMesh(g, new THREE.BoxGeometry(0.38, 0.10, 0.24), pillowMat, [-0.23, 0.50, -0.52], [0.15, 0, 0]);
  addMesh(g, new THREE.BoxGeometry(0.38, 0.10, 0.24), pillowMat, [0.23, 0.50, -0.52], [0.15, 0, 0]);

  return normalizeBottomCenter(g, 1.45);
}

function buildOldCamera() {
  const g = new THREE.Group();
  const leatherMat = mat('#2a2826', 0.78, 0.08);
  const chromeMat = mat('#cfd4d8', 0.25, 0.85);
  const darkMetal = mat('#3d4045', 0.38, 0.72);
  const glassMat = mat('#2d4b6e', 0.08, 0.25);

  // Main body
  addMesh(g, new THREE.BoxGeometry(0.74, 0.40, 0.30), leatherMat, [0, 0.20, 0]);
  // Top chrome plate & prism housing
  addMesh(g, new THREE.BoxGeometry(0.75, 0.10, 0.31), chromeMat, [0, 0.43, 0]);
  addMesh(g, new THREE.BoxGeometry(0.24, 0.12, 0.22), chromeMat, [0, 0.52, -0.02]);
  // Dials & shutter button
  addMesh(g, new THREE.CylinderGeometry(0.065, 0.065, 0.07, 14), chromeMat, [0.24, 0.51, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.055, 0.055, 0.06, 14), chromeMat, [-0.25, 0.51, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.028, 0.028, 0.05, 10), darkMetal, [0.24, 0.56, 0.05]);
  // Viewfinder window
  addMesh(g, new THREE.BoxGeometry(0.11, 0.06, 0.04), glassMat, [-0.18, 0.43, 0.155]);

  // Lens barrel
  addMesh(g, new THREE.CylinderGeometry(0.17, 0.18, 0.12, 20), chromeMat, [0.02, 0.22, 0.19], [Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.15, 0.16, 0.14, 20), darkMetal, [0.02, 0.22, 0.29], [Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.115, 0.115, 0.04, 20), glassMat, [0.02, 0.22, 0.35], [Math.PI / 2, 0, 0]);

  return normalizeBottomCenter(g, 0.88);
}

function buildLadder() {
  const g = new THREE.Group();
  const woodMat = mat('#a67546', 0.82);
  const rungMat = mat('#ba8856', 0.80);

  // Two side rails (slight lean / sturdy A-frame or straight leaning ladder)
  addMesh(g, new THREE.BoxGeometry(0.06, 1.55, 0.06), woodMat, [-0.22, 0.775, 0]);
  addMesh(g, new THREE.BoxGeometry(0.06, 1.55, 0.06), woodMat, [0.22, 0.775, 0]);
  // 6 rungs
  for (let i = 0; i < 6; i++) {
    const y = 0.20 + i * 0.23;
    addMesh(g, new THREE.CylinderGeometry(0.024, 0.024, 0.42, 8), rungMat, [0, y, 0], [0, 0, Math.PI / 2]);
  }
  // Slight natural lean so it stands nicely on sand
  const wrapper = new THREE.Group();
  g.rotation.x = -0.14;
  wrapper.add(g);
  return normalizeBottomCenter(wrapper, 1.45);
}

function buildBooks() {
  const g = new THREE.Group();
  const pageMat = mat('#f3ebd8', 0.88);
  const books = [
    { y: 0.07, ry: 0.04, w: 0.58, h: 0.13, d: 0.42, c: '#7d3838' },
    { y: 0.20, ry: -0.14, w: 0.54, h: 0.12, d: 0.39, c: '#355c7d' },
    { y: 0.32, ry: 0.12, w: 0.50, h: 0.11, d: 0.36, c: '#486b4c' },
  ];
  books.forEach((b) => {
    const bg = new THREE.Group();
    const coverMat = mat(b.c, 0.72);
    // Pages block
    addMesh(bg, new THREE.BoxGeometry(b.w - 0.03, b.h - 0.03, b.d - 0.04), pageMat, [0.01, 0, 0]);
    // Top & bottom covers
    addMesh(bg, new THREE.BoxGeometry(b.w, 0.02, b.d), coverMat, [0, b.h / 2 - 0.01, 0]);
    addMesh(bg, new THREE.BoxGeometry(b.w, 0.02, b.d), coverMat, [0, -b.h / 2 + 0.01, 0]);
    // Spine
    addMesh(bg, new THREE.BoxGeometry(0.03, b.h, b.d), coverMat, [-b.w / 2 + 0.015, 0, 0]);
    bg.position.set(0, b.y, 0);
    bg.rotation.y = b.ry;
    g.add(bg);
  });
  return normalizeBottomCenter(g, 0.82);
}

function buildDrinkGlass() {
  const g = new THREE.Group();
  const glassMat = mat('#dcecf5', 0.12, 0.08, { transparent: true, opacity: 0.55 });
  const liquidMat = mat('#e89a3c', 0.22, 0.02, { transparent: true, opacity: 0.88 });
  const strawMat = mat('#e35b5b', 0.45);
  const citrusMat = mat('#f5c942', 0.55);

  // Glass tumbler
  addMesh(g, new THREE.CylinderGeometry(0.18, 0.14, 0.52, 18), glassMat, [0, 0.26, 0]);
  // Liquid inside
  addMesh(g, new THREE.CylinderGeometry(0.155, 0.125, 0.36, 16), liquidMat, [0, 0.21, 0]);
  // Straw
  addMesh(g, new THREE.CylinderGeometry(0.016, 0.016, 0.62, 8), strawMat, [0.06, 0.38, 0], [0, 0, -0.22]);
  // Citrus wheel on rim
  addMesh(g, new THREE.CylinderGeometry(0.09, 0.09, 0.02, 12), citrusMat, [-0.16, 0.51, 0], [Math.PI / 2, 0, 0.3]);

  return normalizeBottomCenter(g, 0.78);
}

function buildStandingMirror() {
  const g = new THREE.Group();
  const woodMat = mat('#825432', 0.68);
  const mirrorMat = mat('#d6e5ee', 0.06, 0.92);

  // Stand posts & feet
  for (const sx of [-0.30, 0.30]) {
    addMesh(g, new THREE.BoxGeometry(0.05, 0.95, 0.05), woodMat, [sx, 0.475, 0]);
    addMesh(g, new THREE.BoxGeometry(0.06, 0.05, 0.38), woodMat, [sx, 0.025, 0]);
  }
  addMesh(g, new THREE.BoxGeometry(0.62, 0.05, 0.05), woodMat, [0, 0.14, 0]);

  // Tilted mirror frame
  const fg = new THREE.Group();
  addMesh(fg, new THREE.BoxGeometry(0.50, 0.84, 0.05), woodMat, [0, 0, 0]);
  addMesh(fg, new THREE.BoxGeometry(0.41, 0.75, 0.06), mirrorMat, [0, 0, 0.005]);
  fg.position.set(0, 0.58, 0);
  fg.rotation.x = -0.10;
  g.add(fg);

  return normalizeBottomCenter(g, 1.3);
}

function buildWoodenTable() {
  const g = new THREE.Group();
  const topMat = mat('#9e6c42', 0.72);
  const legMat = mat('#7c5230', 0.78);

  addMesh(g, new THREE.BoxGeometry(1.10, 0.08, 0.72), topMat, [0, 0.56, 0]);
  for (const [lx, lz] of [[-0.46, -0.28], [0.46, -0.28], [-0.46, 0.28], [0.46, 0.28]]) {
    addMesh(g, new THREE.BoxGeometry(0.07, 0.54, 0.07), legMat, [lx, 0.27, lz]);
  }
  return normalizeBottomCenter(g, 1.15);
}

function buildArmchair() {
  const g = new THREE.Group();
  const fabricMat = mat('#b85d4b', 0.88);
  const cushionMat = mat('#cc6f5c', 0.86);
  const legMat = mat('#5c3d26', 0.76);

  for (const [lx, lz] of [[-0.32, -0.28], [0.32, -0.28], [-0.32, 0.28], [0.32, 0.28]]) {
    addMesh(g, new THREE.CylinderGeometry(0.035, 0.025, 0.18, 8), legMat, [lx, 0.09, lz]);
  }
  addMesh(g, new THREE.BoxGeometry(0.76, 0.18, 0.68), fabricMat, [0, 0.25, 0]);
  addMesh(g, new THREE.BoxGeometry(0.56, 0.12, 0.58), cushionMat, [0, 0.38, 0.04]);
  // Backrest
  addMesh(g, new THREE.BoxGeometry(0.74, 0.56, 0.16), fabricMat, [0, 0.60, -0.26], [-0.1, 0, 0]);
  // Armrests
  addMesh(g, new THREE.BoxGeometry(0.13, 0.26, 0.64), fabricMat, [-0.33, 0.44, 0.0]);
  addMesh(g, new THREE.BoxGeometry(0.13, 0.26, 0.64), fabricMat, [0.33, 0.44, 0.0]);

  return normalizeBottomCenter(g, 1.0);
}

// ============================================================================
// 5. VEHICLES (Appendix B #147-166)
// ============================================================================

function buildCar() {
  const g = new THREE.Group();
  const bodyMat = mat('#c84d42', 0.42, 0.25);
  const cabinMat = mat('#98b8cc', 0.15, 0.35);
  const wheelMat = mat('#2a2a2c', 0.85);
  const rimMat = mat('#d0d4d8', 0.3, 0.7);
  const lightMat = mat('#ffe899', 0.2, 0.1);

  // Lower chassis
  addMesh(g, new THREE.BoxGeometry(0.68, 0.22, 1.32), bodyMat, [0, 0.24, 0]);
  // Upper cabin
  addMesh(g, new THREE.BoxGeometry(0.58, 0.22, 0.68), bodyMat, [0, 0.44, -0.05]);
  // Windows
  addMesh(g, new THREE.BoxGeometry(0.60, 0.16, 0.60), cabinMat, [0, 0.44, -0.05]);
  addMesh(g, new THREE.BoxGeometry(0.52, 0.16, 0.70), cabinMat, [0, 0.44, -0.05]);
  // Headlights
  addMesh(g, new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10), lightMat, [-0.22, 0.25, 0.66], [Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10), lightMat, [0.22, 0.25, 0.66], [Math.PI / 2, 0, 0]);
  // 4 Wheels
  for (const [wx, wz] of [[-0.35, 0.40], [0.35, 0.40], [-0.35, -0.40], [0.35, -0.40]]) {
    addMesh(g, new THREE.CylinderGeometry(0.14, 0.14, 0.10, 14), wheelMat, [wx, 0.14, wz], [0, 0, Math.PI / 2]);
    addMesh(g, new THREE.CylinderGeometry(0.07, 0.07, 0.11, 10), rimMat, [wx, 0.14, wz], [0, 0, Math.PI / 2]);
  }

  return normalizeBottomCenter(g, 1.35);
}

function buildTruck() {
  const g = new THREE.Group();
  const cabMat = mat('#487858', 0.45, 0.2);
  const bedMat = mat('#8f633d', 0.8);
  const glassMat = mat('#98b8cc', 0.15, 0.35);
  const wheelMat = mat('#2a2a2c', 0.85);
  const rimMat = mat('#cfd4d8', 0.3, 0.7);

  // Chassis
  addMesh(g, new THREE.BoxGeometry(0.72, 0.16, 1.48), mat('#3a3d40', 0.7), [0, 0.22, 0]);
  // Cab
  addMesh(g, new THREE.BoxGeometry(0.68, 0.46, 0.56), cabMat, [0, 0.50, 0.40]);
  addMesh(g, new THREE.BoxGeometry(0.70, 0.18, 0.42), glassMat, [0, 0.57, 0.42]);
  addMesh(g, new THREE.BoxGeometry(0.58, 0.18, 0.58), glassMat, [0, 0.57, 0.40]);
  // Wooden cargo bed
  addMesh(g, new THREE.BoxGeometry(0.70, 0.26, 0.84), bedMat, [0, 0.40, -0.32]);
  // Hollow bed interior illusion
  addMesh(g, new THREE.BoxGeometry(0.58, 0.08, 0.72), mat('#6e4a2c', 0.88), [0, 0.50, -0.32]);

  for (const [wx, wz] of [[-0.37, 0.44], [0.37, 0.44], [-0.37, -0.44], [0.37, -0.44]]) {
    addMesh(g, new THREE.CylinderGeometry(0.16, 0.16, 0.12, 14), wheelMat, [wx, 0.16, wz], [0, 0, Math.PI / 2]);
    addMesh(g, new THREE.CylinderGeometry(0.08, 0.08, 0.13, 10), rimMat, [wx, 0.16, wz], [0, 0, Math.PI / 2]);
  }
  return normalizeBottomCenter(g, 1.45);
}

function buildAirplane() {
  const g = new THREE.Group();
  const bodyMat = mat('#e8ecef', 0.35, 0.32);
  const accentMat = mat('#3c6e9c', 0.42, 0.25);
  const glassMat = mat('#2a455e', 0.12, 0.3);

  // Fuselage
  addMesh(g, new THREE.CylinderGeometry(0.14, 0.11, 1.35, 16), bodyMat, [0, 0.24, 0], [Math.PI / 2, 0, 0]);
  // Nose cone
  addMesh(g, new THREE.SphereGeometry(0.14, 14, 10), accentMat, [0, 0.24, 0.67], [0, 0, 0], [1, 1, 1.45]);
  // Cockpit window
  addMesh(g, new THREE.SphereGeometry(0.11, 12, 8), glassMat, [0, 0.31, 0.44], [0, 0, 0], [0.95, 0.65, 1.4]);
  // Main wings
  addMesh(g, new THREE.BoxGeometry(1.52, 0.04, 0.30), bodyMat, [0, 0.22, 0.08]);
  addMesh(g, new THREE.BoxGeometry(1.54, 0.045, 0.06), accentMat, [0, 0.22, 0.20]);
  // Tail fin & horizontal stabilizer
  addMesh(g, new THREE.BoxGeometry(0.04, 0.34, 0.24), accentMat, [0, 0.42, -0.56], [-0.25, 0, 0]);
  addMesh(g, new THREE.BoxGeometry(0.56, 0.035, 0.16), bodyMat, [0, 0.26, -0.58]);
  // Landing gear wheels
  addMesh(g, new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), mat('#222', 0.8), [0, 0.05, 0.45], [0, 0, Math.PI / 2]);
  addMesh(g, new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), mat('#222', 0.8), [-0.22, 0.05, 0.05], [0, 0, Math.PI / 2]);
  addMesh(g, new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), mat('#222', 0.8), [0.22, 0.05, 0.05], [0, 0, Math.PI / 2]);

  return normalizeBottomCenter(g, 1.5);
}

function buildSailboat() {
  const g = new THREE.Group();
  const hullMat = mat('#8d5834', 0.74);
  const trimMat = mat('#f0e7d8', 0.68);
  const sailMat = mat('#faf8f2', 0.82, 0.02, { side: THREE.DoubleSide });
  const mastMat = mat('#6b4426', 0.82);

  // Hull
  addMesh(g, new THREE.CylinderGeometry(0.32, 0.20, 0.22, 12), hullMat, [0, 0.11, 0], [0, 0, 0], [0.85, 1.0, 2.0]);
  addMesh(g, new THREE.CylinderGeometry(0.30, 0.30, 0.04, 12), trimMat, [0, 0.22, 0], [0, 0, 0], [0.82, 1.0, 1.92]);
  // Mast & boom
  addMesh(g, new THREE.CylinderGeometry(0.024, 0.03, 1.05, 8), mastMat, [0, 0.72, 0.05]);
  addMesh(g, new THREE.CylinderGeometry(0.018, 0.018, 0.56, 8), mastMat, [0, 0.38, -0.22], [Math.PI / 2, 0, 0]);

  // Main sail (triangle)
  const mainShape = new THREE.Shape();
  mainShape.moveTo(0, 0);
  mainShape.lineTo(0.52, 0);
  mainShape.lineTo(0, 0.80);
  mainShape.closePath();
  const mainSailGeo = new THREE.ExtrudeGeometry(mainShape, { depth: 0.02, bevelEnabled: false });
  addMesh(g, mainSailGeo, sailMat, [-0.01, 0.40, 0.02], [0, Math.PI / 2, 0]);

  // Jib sail
  const jibShape = new THREE.Shape();
  jibShape.moveTo(0, 0);
  jibShape.lineTo(-0.36, 0);
  jibShape.lineTo(0, 0.68);
  jibShape.closePath();
  const jibGeo = new THREE.ExtrudeGeometry(jibShape, { depth: 0.015, bevelEnabled: false });
  addMesh(g, jibGeo, mat('#e8eef5', 0.82), [-0.008, 0.38, 0.09], [0, Math.PI / 2, 0]);

  return normalizeBottomCenter(g, 1.35);
}

// ============================================================================
// 6. BUILDINGS (Appendix B #136-146)
// ============================================================================

function buildLighthouse() {
  const g = new THREE.Group();
  const whiteMat = mat('#f3f1ec', 0.74);
  const redMat = mat('#c8443a', 0.68);
  const darkMat = mat('#2e3338', 0.55, 0.35);
  const glowMat = mat('#ffeb99', 0.15, 0.0, { emissive: '#ffcc44', emissiveIntensity: 0.75 });

  // Stone base
  addMesh(g, new THREE.CylinderGeometry(0.40, 0.48, 0.18, 16), mat('#8a857e', 0.9), [0, 0.09, 0]);
  // Striped tower
  const bands = [
    { y: 0.32, r1: 0.34, r2: 0.38, h: 0.28, m: whiteMat },
    { y: 0.60, r1: 0.30, r2: 0.34, h: 0.28, m: redMat },
    { y: 0.88, r1: 0.26, r2: 0.30, h: 0.28, m: whiteMat },
    { y: 1.16, r1: 0.22, r2: 0.26, h: 0.28, m: redMat },
  ];
  bands.forEach((b) => addMesh(g, new THREE.CylinderGeometry(b.r1, b.r2, b.h, 16), b.m, [0, b.y, 0]));
  // Gallery balcony
  addMesh(g, new THREE.CylinderGeometry(0.29, 0.26, 0.06, 16), darkMat, [0, 1.33, 0]);
  // Lantern room
  addMesh(g, new THREE.CylinderGeometry(0.18, 0.18, 0.22, 12), glowMat, [0, 1.46, 0]);
  // Dome roof
  addMesh(g, new THREE.ConeGeometry(0.23, 0.20, 14), redMat, [0, 1.66, 0]);
  // Door
  addMesh(g, new THREE.BoxGeometry(0.14, 0.24, 0.06), darkMat, [0, 0.28, 0.36]);

  return normalizeBottomCenter(g, 1.65);
}

function buildWoodenHut() {
  const g = new THREE.Group();
  const woodMat = mat('#94673e', 0.84);
  const darkWood = mat('#6b472a', 0.88);
  const thatchMat = mat('#c7a463', 0.92);

  // Stilts & deck
  for (const [sx, sz] of [[-0.42, -0.34], [0.42, -0.34], [-0.42, 0.34], [0.42, 0.34]]) {
    addMesh(g, new THREE.CylinderGeometry(0.04, 0.045, 0.26, 8), darkWood, [sx, 0.13, sz]);
  }
  addMesh(g, new THREE.BoxGeometry(1.04, 0.07, 0.88), darkWood, [0, 0.28, 0]);
  // Hut walls
  addMesh(g, new THREE.BoxGeometry(0.86, 0.54, 0.72), woodMat, [0, 0.58, 0]);
  // Door & window
  addMesh(g, new THREE.BoxGeometry(0.22, 0.38, 0.05), darkWood, [0, 0.50, 0.36]);
  addMesh(g, new THREE.BoxGeometry(0.18, 0.18, 0.05), mat('#3a3228', 0.7), [-0.26, 0.62, 0.36]);
  // Pitched thatch roof
  addMesh(g, new THREE.ConeGeometry(0.76, 0.52, 4), thatchMat, [0, 1.09, 0], [0, Math.PI / 4, 0]);

  return normalizeBottomCenter(g, 1.35);
}

// ============================================================================
// 7. FENCES & SIGNS (Appendix B #167-170)
// ============================================================================

function buildTrafficSign() {
  const g = new THREE.Group();
  const poleMat = mat('#7c8288', 0.42, 0.65);
  const redMat = mat('#cc3333', 0.48);
  const whiteMat = mat('#f5f5f5', 0.55);

  // Base & pole
  addMesh(g, new THREE.CylinderGeometry(0.16, 0.20, 0.06, 12), mat('#6a6c70', 0.8), [0, 0.03, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.032, 0.036, 1.05, 10), poleMat, [0, 0.55, 0]);
  // Octagonal STOP sign
  addMesh(g, new THREE.CylinderGeometry(0.26, 0.26, 0.03, 8), whiteMat, [0, 1.06, 0.02], [Math.PI / 2, Math.PI / 8, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.23, 0.23, 0.036, 8), redMat, [0, 1.06, 0.02], [Math.PI / 2, Math.PI / 8, 0]);
  // White horizontal bar symbol
  addMesh(g, new THREE.BoxGeometry(0.26, 0.065, 0.044), whiteMat, [0, 1.06, 0.02]);

  return normalizeBottomCenter(g, 1.25);
}

function buildBarricade() {
  const g = new THREE.Group();
  const legMat = mat('#6e6860', 0.78);
  const yellowMat = mat('#e8b82e', 0.52);
  const blackMat = mat('#2a2a2c', 0.72);

  // A-frame legs
  for (const sx of [-0.46, 0.46]) {
    addMesh(g, new THREE.BoxGeometry(0.06, 0.72, 0.06), legMat, [sx, 0.34, 0.14], [-0.28, 0, 0]);
    addMesh(g, new THREE.BoxGeometry(0.06, 0.72, 0.06), legMat, [sx, 0.34, -0.14], [0.28, 0, 0]);
  }
  // Striped horizontal boards
  for (const y of [0.58, 0.34]) {
    addMesh(g, new THREE.BoxGeometry(1.12, 0.15, 0.05), yellowMat, [0, y, 0.16]);
    for (let i = -2; i <= 2; i++) {
      addMesh(g, new THREE.BoxGeometry(0.11, 0.155, 0.056), blackMat, [i * 0.22, y, 0.16]);
    }
  }
  return normalizeBottomCenter(g, 1.15);
}

// ============================================================================
// 8. FANTASY (Appendix B #182-203)
// ============================================================================

function buildDragon() {
  const g = new THREE.Group();
  const scaleMat = mat('#3f7a58', 0.52, 0.12);
  const bellyMat = mat('#d6b978', 0.65);
  const wingMembrane = mat('#2c5842', 0.62);
  const hornMat = mat('#e8dcc4', 0.55);

  // Body & belly
  addMesh(g, new THREE.SphereGeometry(0.32, 14, 12), scaleMat, [0, 0.34, 0], [0, 0, 0], [0.9, 1.05, 1.25]);
  addMesh(g, new THREE.SphereGeometry(0.24, 12, 10), bellyMat, [0, 0.32, 0.12], [0, 0, 0], [0.85, 0.9, 0.9]);
  // Neck & Head
  addMesh(g, new THREE.CylinderGeometry(0.11, 0.16, 0.42, 10), scaleMat, [0, 0.68, 0.24], [0.35, 0, 0]);
  addMesh(g, new THREE.BoxGeometry(0.22, 0.18, 0.34), scaleMat, [0, 0.90, 0.38]);
  // Horns
  addMesh(g, new THREE.ConeGeometry(0.035, 0.18, 6), hornMat, [-0.08, 1.04, 0.26], [-0.5, 0, 0.2]);
  addMesh(g, new THREE.ConeGeometry(0.035, 0.18, 6), hornMat, [0.08, 1.04, 0.26], [-0.5, 0, -0.2]);
  // Tail
  addMesh(g, new THREE.ConeGeometry(0.14, 0.72, 10), scaleMat, [0, 0.18, -0.58], [-Math.PI / 2 + 0.18, 0, 0]);
  // Spread wings
  for (const side of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.64, 0.42, 0.03), wingMembrane, [side * 0.44, 0.64, -0.06], [0.22, side * -0.28, side * 0.38]);
    addMesh(g, new THREE.CylinderGeometry(0.025, 0.03, 0.66, 6), scaleMat, [side * 0.42, 0.80, -0.04], [0, 0, side * 1.15]);
  }
  // Legs
  for (const [lx, lz] of [[-0.22, 0.22], [0.22, 0.22], [-0.24, -0.18], [0.24, -0.18]]) {
    addMesh(g, new THREE.CylinderGeometry(0.07, 0.08, 0.24, 8), scaleMat, [lx, 0.12, lz]);
  }

  return normalizeBottomCenter(g, 1.35);
}

function buildCrystalBall() {
  const g = new THREE.Group();
  const goldMat = mat('#cfa044', 0.28, 0.78);
  const orbMat = mat('#8ac6f2', 0.06, 0.12, { transparent: true, opacity: 0.78, emissive: '#4d7ac4', emissiveIntensity: 0.25 });
  const coreMat = mat('#e4f0ff', 0.1, 0.0, { emissive: '#9cc8ff', emissiveIntensity: 0.55 });

  // Ornate pedestal
  addMesh(g, new THREE.CylinderGeometry(0.24, 0.30, 0.09, 16), goldMat, [0, 0.045, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.14, 0.20, 0.16, 12), goldMat, [0, 0.16, 0]);
  addMesh(g, new THREE.TorusGeometry(0.17, 0.03, 8, 18), goldMat, [0, 0.26, 0], [Math.PI / 2, 0, 0]);
  // Glowing orb
  addMesh(g, new THREE.SphereGeometry(0.28, 22, 16), orbMat, [0, 0.50, 0]);
  addMesh(g, new THREE.SphereGeometry(0.11, 12, 10), coreMat, [0, 0.50, 0]);

  return normalizeBottomCenter(g, 0.92);
}

function buildWizardHat() {
  const g = new THREE.Group();
  const hatMat = mat('#363c78', 0.82);
  const bandMat = mat('#d6a83e', 0.42, 0.55);

  // Wide brim
  addMesh(g, new THREE.CylinderGeometry(0.48, 0.50, 0.04, 20), hatMat, [0, 0.02, 0]);
  // Band
  addMesh(g, new THREE.CylinderGeometry(0.25, 0.27, 0.09, 16), bandMat, [0, 0.08, 0]);
  // Bent conical crown
  addMesh(g, new THREE.ConeGeometry(0.25, 0.56, 16), hatMat, [0, 0.38, 0]);
  addMesh(g, new THREE.ConeGeometry(0.10, 0.32, 12), hatMat, [0.08, 0.72, -0.05], [-0.25, 0, -0.45]);
  // Little gold stars
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6;
    addMesh(g, new THREE.OctahedronGeometry(0.035, 0), bandMat, [Math.cos(a) * 0.21, 0.25 + i * 0.07, Math.sin(a) * 0.21]);
  }
  return normalizeBottomCenter(g, 0.95);
}

// ============================================================================
// 9. LANDSCAPING & ACCESSORIES (Appendix B #227-244)
// ============================================================================

function buildWishingWell() {
  const g = new THREE.Group();
  const stoneMat = mat('#8a8680', 0.9);
  const stoneDark = mat('#706c66', 0.92);
  const woodMat = mat('#875b36', 0.82);
  const roofMat = mat('#9e4c38', 0.84);
  const waterMat = mat('#3b7da6', 0.15, 0.2);

  // Stone well ring
  addMesh(g, new THREE.CylinderGeometry(0.42, 0.45, 0.42, 16), stoneMat, [0, 0.21, 0]);
  addMesh(g, new THREE.TorusGeometry(0.41, 0.06, 8, 16), stoneDark, [0, 0.42, 0], [Math.PI / 2, 0, 0]);
  // Water inside well
  addMesh(g, new THREE.CylinderGeometry(0.34, 0.34, 0.04, 14), waterMat, [0, 0.36, 0]);
  // Two wooden posts
  addMesh(g, new THREE.BoxGeometry(0.07, 0.78, 0.07), woodMat, [-0.36, 0.78, 0]);
  addMesh(g, new THREE.BoxGeometry(0.07, 0.78, 0.07), woodMat, [0.36, 0.78, 0]);
  // Crossbar & hanging bucket
  addMesh(g, new THREE.CylinderGeometry(0.028, 0.028, 0.78, 8), woodMat, [0, 0.88, 0], [0, 0, Math.PI / 2]);
  addMesh(g, new THREE.CylinderGeometry(0.11, 0.085, 0.16, 10), woodMat, [0, 0.62, 0]);
  // Pitched roof
  addMesh(g, new THREE.ConeGeometry(0.62, 0.40, 4), roofMat, [0, 1.32, 0], [0, Math.PI / 4, 0]);

  return normalizeBottomCenter(g, 1.45);
}

function buildWoodBench() {
  const g = new THREE.Group();
  const woodMat = mat('#9c6b42', 0.78);
  const ironMat = mat('#36383b', 0.48, 0.65);

  // Iron side frames
  for (const sx of [-0.48, 0.48]) {
    addMesh(g, new THREE.BoxGeometry(0.06, 0.34, 0.42), ironMat, [sx, 0.17, 0]);
    addMesh(g, new THREE.BoxGeometry(0.05, 0.42, 0.05), ironMat, [sx, 0.52, -0.18], [-0.15, 0, 0]);
  }
  // Seat slats
  for (const sz of [-0.12, 0.0, 0.12]) {
    addMesh(g, new THREE.BoxGeometry(1.16, 0.04, 0.10), woodMat, [0, 0.35, sz]);
  }
  // Backrest slats
  for (const sy of [0.50, 0.64]) {
    addMesh(g, new THREE.BoxGeometry(1.16, 0.09, 0.035), woodMat, [0, sy, -0.19 - (sy - 0.5) * 0.16], [-0.15, 0, 0]);
  }
  return normalizeBottomCenter(g, 1.2);
}

function buildTreasureChest() {
  const g = new THREE.Group();
  const woodMat = mat('#7c4c29', 0.78);
  const goldMat = mat('#d9a844', 0.28, 0.76);

  // Lower box
  addMesh(g, new THREE.BoxGeometry(0.76, 0.38, 0.48), woodMat, [0, 0.19, 0]);
  // Rounded lid
  addMesh(g, new THREE.CylinderGeometry(0.24, 0.24, 0.76, 12, 1, false, 0, Math.PI), woodMat, [0, 0.38, 0], [0, 0, Math.PI / 2]);
  // Gold metal bands
  for (const bx of [-0.26, 0.26]) {
    addMesh(g, new THREE.BoxGeometry(0.07, 0.40, 0.50), goldMat, [bx, 0.19, 0]);
    addMesh(g, new THREE.CylinderGeometry(0.252, 0.252, 0.07, 12, 1, false, 0, Math.PI), goldMat, [bx, 0.38, 0], [0, 0, Math.PI / 2]);
  }
  // Gold lock plate
  addMesh(g, new THREE.BoxGeometry(0.12, 0.14, 0.05), goldMat, [0, 0.34, 0.25]);

  return normalizeBottomCenter(g, 0.95);
}

function buildCampfire() {
  const g = new THREE.Group();
  const stoneMat = mat('#787570', 0.92);
  const logMat = mat('#5c3c24', 0.9);
  const flame1 = mat('#ff6a1a', 0.25, 0.0, { emissive: '#ff4800', emissiveIntensity: 0.75 });
  const flame2 = mat('#ffb833', 0.2, 0.0, { emissive: '#ff9900', emissiveIntensity: 0.85 });

  // Ring of stones
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const s = perturbGeometry(new THREE.DodecahedronGeometry(0.11, 0), 0.12, 4, i + 200);
    addMesh(g, s, stoneMat, [Math.cos(a) * 0.40, 0.07, Math.sin(a) * 0.40], [0, a, 0], [1.1, 0.72, 1.0]);
  }
  // Crossed logs
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    addMesh(g, new THREE.CylinderGeometry(0.05, 0.06, 0.62, 8), logMat, [0, 0.09, 0], [0.22, a, Math.PI / 2 - 0.15]);
  }
  // Layered flames
  addMesh(g, new THREE.ConeGeometry(0.18, 0.46, 7), flame1, [0, 0.32, 0]);
  addMesh(g, new THREE.ConeGeometry(0.12, 0.34, 7), flame2, [0.05, 0.28, 0.04], [0.1, 0, -0.15]);
  addMesh(g, new THREE.ConeGeometry(0.11, 0.30, 7), flame2, [-0.06, 0.26, -0.04], [-0.12, 0, 0.14]);

  return normalizeBottomCenter(g, 0.95);
}

// ============================================================================
// MODEL MANIFEST (All 17 Appendix J significant symbols + essential category fillers)
// ============================================================================

const MODELS = [
  // --- Appendix J: 17 Significant Symbols ---
  { file: 'Small Standing Timbers.glb', build: buildSmallStandingTimbers },
  { file: 'Pine Tree.glb', build: buildPineTree },
  { file: 'Stump With Mushrooms.glb', build: buildStumpWithMushrooms },
  { file: 'Small Pinecone.glb', build: () => buildPinecone(0.62, 5, 120) },
  { file: 'Dried Bark.glb', build: buildDriedBark },
  { file: 'Piece Of Moss.glb', build: buildPieceOfMoss },
  { file: 'Big Pinecone.glb', build: () => buildPinecone(0.95, 7, 124) },
  { file: 'Walnut.glb', build: buildWalnut },
  { file: 'Pink Flowers.glb', build: buildPinkFlowers },
  { file: 'Bird Nest.glb', build: buildBirdNest },
  { file: 'Natural Crystal.glb', build: buildNaturalCrystal },
  { file: 'Skull.glb', build: buildSkull },
  { file: 'Bed.glb', build: buildBed },
  { file: 'Old Camera.glb', build: buildOldCamera },
  { file: 'Ladder.glb', build: buildLadder },
  { file: 'Books.glb', build: buildBooks },
  { file: 'Drink Glass.glb', build: buildDrinkGlass },

  // --- Essential Appendix B Models for Empty/Sparse Categories ---
  { file: 'Seashell.glb', build: buildSeashell },
  { file: 'River Stones.glb', build: buildRiverStones },
  { file: 'Buddha Statue.glb', build: buildBuddhaStatue },
  { file: 'Angel.glb', build: buildAngel },
  { file: 'Cross.glb', build: buildCross },
  { file: 'Altar Candle.glb', build: buildAltarCandle },
  { file: 'Standing Mirror.glb', build: buildStandingMirror },
  { file: 'Wooden Table.glb', build: buildWoodenTable },
  { file: 'Armchair.glb', build: buildArmchair },
  { file: 'Car.glb', build: buildCar },
  { file: 'Truck.glb', build: buildTruck },
  { file: 'Airplane.glb', build: buildAirplane },
  { file: 'Sailboat.glb', build: buildSailboat },
  { file: 'Lighthouse.glb', build: buildLighthouse },
  { file: 'Wooden Hut.glb', build: buildWoodenHut },
  { file: 'Traffic Sign.glb', build: buildTrafficSign },
  { file: 'Barricade.glb', build: buildBarricade },
  { file: 'Dragon.glb', build: buildDragon },
  { file: 'Crystal Ball.glb', build: buildCrystalBall },
  { file: 'Wizard Hat.glb', build: buildWizardHat },
  { file: 'Wishing Well.glb', build: buildWishingWell },
  { file: 'Wood Bench.glb', build: buildWoodBench },
  { file: 'Treasure Chest.glb', build: buildTreasureChest },
  { file: 'Campfire.glb', build: buildCampfire },
];

const exporter = new GLTFExporter();

function exportGLB(object3D) {
  return new Promise((resolve, reject) => {
    exporter.parse(
      object3D,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(Buffer.from(result));
        } else {
          reject(new Error('Expected ArrayBuffer from GLTFExporter'));
        }
      },
      (err) => reject(err),
      { binary: true }
    );
  });
}

async function main() {
  let ok = 0;
  for (const entry of MODELS) {
    const scene = new THREE.Scene();
    const model = entry.build();
    scene.add(model);
    const buf = await exportGLB(scene);
    const outPath = path.join(MODELS_DIR, entry.file);
    fs.writeFileSync(outPath, buf);
    ok++;
  }
  console.log(`Generated ${ok} GLB models in ${MODELS_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

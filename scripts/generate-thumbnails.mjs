import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT_DIR = process.cwd();
const CATALOG_PATH = path.resolve(ROOT_DIR, 'public/assets/catalog.json');
const THUMB_DIR = path.resolve(ROOT_DIR, 'public/assets/thumbnails');
const FORCE = process.argv.includes('--force');
const THUMB_SIZE = 192;

const BROWSER_CANDIDATES = [
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];

function findBrowser() {
  for (const candidate of BROWSER_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('Could not find Chrome or Edge executable.');
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
};

fs.mkdirSync(THUMB_DIR, { recursive: true });

const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8'));
const PROCEDURAL_IDS = new Set([
  'tree', 'pine', 'rock', 'house', 'castle',
  'bridge', 'fence', 'boat', 'star', 'heart',
]);
const targets = catalog.filter((item) => {
  if (!item.modelUrl && !PROCEDURAL_IDS.has(item.id)) return false;
  if (FORCE) return true;
  const outFile = path.join(THUMB_DIR, `${item.id}.webp`);
  return !fs.existsSync(outFile);
});

if (targets.length === 0) {
  console.log('All thumbnails already exist. Pass --force to re-render.');
  process.exit(0);
}

console.log(`Rendering ${targets.length} thumbnails (${THUMB_SIZE}x${THUMB_SIZE} WebP)...`);

const RENDER_HTML = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { margin: 0; background: transparent; overflow: hidden; }
    canvas { display: block; width: ${THUMB_SIZE}px; height: ${THUMB_SIZE}px; }
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "/nm/three/build/three.module.js",
        "three/addons/": "/nm/three/examples/jsm/"
      }
    }
  </script>
</head>
<body>
  <script type="module">
    import * as THREE from 'three';
    import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
    import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

    const SIZE = ${THUMB_SIZE};
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(SIZE, SIZE, false);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setClearColor(0x000000, 0);
    document.body.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Warm studio 3-point lighting matching SandtrayScene
    const hemi = new THREE.HemisphereLight(0xfff8ec, 0xb8a895, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.85);
    keyLight.position.set(3.5, 5.0, 4.0);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdce8f8, 0.75);
    fillLight.position.set(-4.0, 2.5, 2.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfff0d4, 0.65);
    rimLight.position.set(-1.5, 3.0, -4.0);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 100);
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/nm/three/examples/jsm/libs/draco/gltf/');
    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    function addMesh(parent, geo, matOpts, pos, rot, scale) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(matOpts));
      if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
      if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
      if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
      parent.add(mesh);
      return mesh;
    }

    function buildProceduralModel(type) {
      const g = new THREE.Group();
      if (type === 'tree') {
        addMesh(g, new THREE.CylinderGeometry(0.09, 0.14, 0.7, 10), { color: '#7c5436', roughness: 0.85 }, [0, 0.35, 0]);
        addMesh(g, new THREE.DodecahedronGeometry(0.48, 1), { color: '#518253', roughness: 0.8 }, [0, 0.92, 0]);
        addMesh(g, new THREE.DodecahedronGeometry(0.3, 1), { color: '#5e925d', roughness: 0.8 }, [0.24, 0.78, 0.15]);
        addMesh(g, new THREE.DodecahedronGeometry(0.28, 1), { color: '#467349', roughness: 0.8 }, [-0.22, 0.82, -0.14]);
      } else if (type === 'pine') {
        addMesh(g, new THREE.CylinderGeometry(0.08, 0.11, 0.44, 8), { color: '#6e4a30', roughness: 0.88 }, [0, 0.22, 0]);
        addMesh(g, new THREE.ConeGeometry(0.48, 0.65, 8), { color: '#2f6547', roughness: 0.82 }, [0, 0.58, 0]);
        addMesh(g, new THREE.ConeGeometry(0.37, 0.58, 8), { color: '#387352', roughness: 0.82 }, [0, 0.95, 0]);
        addMesh(g, new THREE.ConeGeometry(0.24, 0.46, 8), { color: '#43835f', roughness: 0.82 }, [0, 1.28, 0]);
      } else if (type === 'house') {
        addMesh(g, new THREE.BoxGeometry(0.92, 0.68, 0.78), { color: '#efe5d5', roughness: 0.78 }, [0, 0.34, 0]);
        addMesh(g, new THREE.ConeGeometry(0.74, 0.52, 4), { color: '#c45c42', roughness: 0.7 }, [0, 0.9, 0], [0, Math.PI / 4, 0]);
        addMesh(g, new THREE.BoxGeometry(0.14, 0.38, 0.14), { color: '#9e5340', roughness: 0.82 }, [0.22, 0.95, -0.14]);
        addMesh(g, new THREE.BoxGeometry(0.22, 0.38, 0.04), { color: '#7d4f32', roughness: 0.75 }, [0, 0.2, 0.4]);
        addMesh(g, new THREE.BoxGeometry(0.16, 0.16, 0.03), { color: '#f6d186', emissive: '#d99a36', emissiveIntensity: 0.25, roughness: 0.35 }, [-0.27, 0.4, 0.4]);
        addMesh(g, new THREE.BoxGeometry(0.16, 0.16, 0.03), { color: '#f6d186', emissive: '#d99a36', emissiveIntensity: 0.25, roughness: 0.35 }, [0.27, 0.4, 0.4]);
      } else if (type === 'castle') {
        const stone = '#b5aba0';
        const roof = '#526f8f';
        addMesh(g, new THREE.BoxGeometry(0.88, 0.9, 0.88), { color: stone, roughness: 0.85 }, [0, 0.45, 0]);
        addMesh(g, new THREE.CylinderGeometry(0.22, 0.25, 0.55, 10), { color: '#c2b8ad', roughness: 0.82 }, [0, 1.05, 0]);
        addMesh(g, new THREE.ConeGeometry(0.28, 0.38, 10), { color: roof, roughness: 0.62 }, [0, 1.48, 0]);
        for (const [cx, cz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) {
          addMesh(g, new THREE.CylinderGeometry(0.16, 0.18, 1.12, 10), { color: stone, roughness: 0.85 }, [cx, 0.56, cz]);
          addMesh(g, new THREE.ConeGeometry(0.21, 0.32, 10), { color: roof, roughness: 0.62 }, [cx, 1.26, cz]);
        }
        addMesh(g, new THREE.BoxGeometry(0.28, 0.44, 0.05), { color: '#6e472d', roughness: 0.8 }, [0, 0.22, 0.45]);
      } else if (type === 'rock') {
        addMesh(g, new THREE.DodecahedronGeometry(0.38, 0), { color: '#87827b', roughness: 0.92, flatShading: true }, [0, 0.24, 0], [0.2, 0.5, 0.1], [1.15, 0.72, 0.95]);
        addMesh(g, new THREE.DodecahedronGeometry(0.24, 0), { color: '#9b958d', roughness: 0.9, flatShading: true }, [0.3, 0.15, 0.18], [0.4, 1.1, 0.2], [0.9, 0.65, 0.85]);
        addMesh(g, new THREE.DodecahedronGeometry(0.22, 0), { color: '#75706a', roughness: 0.94, flatShading: true }, [-0.28, 0.12, -0.14], [0.1, 2.0, 0.3], [0.85, 0.58, 0.9]);
      } else if (type === 'boat') {
        addMesh(g, new THREE.CylinderGeometry(0.42, 0.26, 0.48, 8), { color: '#9b5f38', roughness: 0.68 }, [0, 0.14, 0], null, [1.6, 0.55, 0.75]);
        addMesh(g, new THREE.CylinderGeometry(0.4, 0.4, 0.35, 8), { color: '#c99562', roughness: 0.75 }, [0, 0.26, 0], null, [1.45, 0.1, 0.65]);
        addMesh(g, new THREE.CylinderGeometry(0.025, 0.03, 0.95, 8), { color: '#6e4429', roughness: 0.8 }, [0.05, 0.7, 0]);
        addMesh(g, new THREE.BoxGeometry(0.42, 0.64, 0.03), { color: '#f7f3eb', roughness: 0.7 }, [-0.14, 0.75, 0], [0, 0, -0.06]);
        addMesh(g, new THREE.BoxGeometry(0.16, 0.07, 0.02), { color: '#cf5343', roughness: 0.6 }, [0.13, 1.13, 0]);
      } else if (type === 'bridge') {
        for (const x of [-0.66, -0.44, -0.22, 0, 0.22, 0.44, 0.66]) {
          const norm = x / 0.72;
          const archY = 0.08 + (1 - norm * norm) * 0.22;
          addMesh(g, new THREE.BoxGeometry(0.19, 0.06, 0.64), { color: '#a67244', roughness: 0.78 }, [x, archY, 0], [0, 0, -norm * 0.34]);
        }
        for (const z of [-0.29, 0.29]) {
          for (const x of [-0.65, 0, 0.65]) {
            const norm = x / 0.72;
            const baseY = 0.08 + (1 - norm * norm) * 0.22;
            addMesh(g, new THREE.BoxGeometry(0.06, 0.34, 0.06), { color: '#7e522e', roughness: 0.8 }, [x, baseY + 0.18, z]);
          }
          addMesh(g, new THREE.BoxGeometry(0.72, 0.05, 0.05), { color: '#8f5f37', roughness: 0.76 }, [-0.33, 0.43, z], [0, 0, 0.28]);
          addMesh(g, new THREE.BoxGeometry(0.72, 0.05, 0.05), { color: '#8f5f37', roughness: 0.76 }, [0.33, 0.43, z], [0, 0, -0.28]);
        }
      } else if (type === 'fence') {
        addMesh(g, new THREE.BoxGeometry(1.22, 0.07, 0.06), { color: '#9c6a3e', roughness: 0.8 }, [0, 0.16, 0]);
        addMesh(g, new THREE.BoxGeometry(1.22, 0.07, 0.06), { color: '#9c6a3e', roughness: 0.8 }, [0, 0.38, 0]);
        for (const x of [-0.54, -0.36, -0.18, 0, 0.18, 0.36, 0.54]) {
          addMesh(g, new THREE.BoxGeometry(0.1, 0.52, 0.04), { color: '#b58050', roughness: 0.78 }, [x, 0.26, 0.03]);
          addMesh(g, new THREE.ConeGeometry(0.068, 0.08, 4), { color: '#b58050', roughness: 0.78 }, [x, 0.55, 0.03], [0, Math.PI / 4, 0]);
        }
      } else if (type === 'star') {
        const shape = new THREE.Shape();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 0.4 : 0.18;
          const a = (i * Math.PI) / 5 + Math.PI / 2;
          if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 2 });
        geo.center();
        addMesh(g, geo, { color: '#f0be4a', metalness: 0.35, roughness: 0.28, emissive: '#c48a1c', emissiveIntensity: 0.12 }, [0, 0.42, 0]);
      } else if (type === 'heart') {
        const shape = new THREE.Shape();
        shape.moveTo(0, -0.32);
        shape.bezierCurveTo(0.05, -0.25, 0.42, 0.02, 0.42, 0.22);
        shape.bezierCurveTo(0.42, 0.42, 0.16, 0.48, 0, 0.28);
        shape.bezierCurveTo(-0.16, 0.48, -0.42, 0.42, -0.42, 0.22);
        shape.bezierCurveTo(-0.42, 0.02, -0.05, -0.25, 0, -0.32);
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3 });
        geo.center();
        addMesh(g, geo, { color: '#df5c72', roughness: 0.36, metalness: 0.08, emissive: '#9e2a40', emissiveIntensity: 0.08 }, [0, 0.42, 0]);
      }
      return g;
    }

    function disposeObject(obj) {
      obj.traverse((child) => {
        if (child.isMesh) {
          if (child.geometry) child.geometry.dispose();
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) {
            if (!m) continue;
            for (const key of Object.keys(m)) {
              const val = m[key];
              if (val && val.isTexture) val.dispose();
            }
            m.dispose();
          }
        }
      });
    }

    async function run() {
      const res = await fetch('/targets.json');
      const items = await res.json();
      let okCount = 0;
      let errCount = 0;

      for (const item of items) {
        let holder = null;
        try {
          let clone;
          if (item.modelUrl) {
            const gltf = await loader.loadAsync(item.modelUrl);
            clone = cloneSkeleton(gltf.scene);
          } else {
            clone = buildProceduralModel(item.id);
          }
          clone.updateMatrixWorld(true);

          clone.traverse((child) => {
            if (child.isMesh && child.isSkinnedMesh) {
              child.frustumCulled = false;
            }
          });

          const box = new THREE.Box3().setFromObject(clone);
          if (box.isEmpty()) throw new Error('Empty bounding box');

          const center = new THREE.Vector3();
          const size = new THREE.Vector3();
          box.getCenter(center);
          box.getSize(size);

          clone.position.x -= center.x;
          clone.position.y -= center.y;
          clone.position.z -= center.z;

          holder = new THREE.Group();
          holder.add(clone);
          scene.add(holder);
          holder.updateMatrixWorld(true);

          // Frame tightly from an appealing 3/4 isometric studio angle
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const sphere = new THREE.Sphere();
          new THREE.Box3().setFromObject(holder).getBoundingSphere(sphere);
          const radius = Math.max(sphere.radius, maxDim * 0.5);

          const fovRad = THREE.MathUtils.degToRad(camera.fov);
          const dist = (radius / Math.sin(fovRad / 2)) * 0.92;

          // 3/4 view slightly above center
          const dir = new THREE.Vector3(0.68, 0.42, 0.85).normalize();
          camera.position.copy(dir.multiplyScalar(dist));
          camera.near = Math.max(0.01, dist - radius * 3);
          camera.far = dist + radius * 3;
          camera.lookAt(0, 0, 0);
          camera.updateProjectionMatrix();

          renderer.render(scene, camera);
          const dataUrl = renderer.domElement.toDataURL('image/webp', 0.88);

          await fetch('/save?id=' + encodeURIComponent(item.id), {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: dataUrl,
          });
          okCount++;
        } catch (err) {
          errCount++;
          await fetch('/error?id=' + encodeURIComponent(item.id), {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: String(err && err.message ? err.message : err),
          });
        } finally {
          if (holder) {
            scene.remove(holder);
            disposeObject(holder);
          }
        }
      }

      await fetch('/done?ok=' + okCount + '&err=' + errCount, { method: 'POST' });
    }

    run();
  </script>
</body>
</html>`;

let savedCount = 0;
let failedCount = 0;
let browserProc = null;
let server = null;
const tempProfileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sandtray-thumbs-'));

function finish(code) {
  if (browserProc && !browserProc.killed) {
    try { browserProc.kill(); } catch {}
  }
  const cleanup = () => {
    try { fs.rmSync(tempProfileDir, { recursive: true, force: true }); } catch {}
    process.exit(code);
  };
  if (server) {
    server.close(cleanup);
  } else {
    cleanup();
  }
}

server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const pathname = decodeURIComponent(url.pathname);

  if (pathname === '/render.html') {
    res.writeHead(200, { 'Content-Type': MIME_TYPES['.html'] });
    res.end(RENDER_HTML);
    return;
  }

  if (pathname === '/targets.json') {
    res.writeHead(200, { 'Content-Type': MIME_TYPES['.json'] });
    res.end(JSON.stringify(targets));
    return;
  }

  if (pathname === '/save' && req.method === 'POST') {
    const id = url.searchParams.get('id');
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const dataUrl = Buffer.concat(chunks).toString('utf8');
      const base64 = dataUrl.replace(/^data:image\/\w+;base64,/, '');
      fs.writeFileSync(path.join(THUMB_DIR, `${id}.webp`), Buffer.from(base64, 'base64'));
      savedCount++;
      if (savedCount % 25 === 0 || savedCount === targets.length) {
        console.log(`Rendered ${savedCount}/${targets.length}...`);
      }
      res.writeHead(200);
      res.end('ok');
    });
    return;
  }

  if (pathname === '/error' && req.method === 'POST') {
    const id = url.searchParams.get('id');
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      failedCount++;
      console.error(`Failed ${id}: ${Buffer.concat(chunks).toString('utf8')}`);
      res.writeHead(200);
      res.end('logged');
    });
    return;
  }

  if (pathname === '/done' && req.method === 'POST') {
    res.writeHead(200);
    res.end('bye');
    console.log(`Done! Saved ${savedCount} thumbnails, ${failedCount} errors.`);
    setTimeout(() => finish(failedCount > 0 ? 1 : 0), 200);
    return;
  }

  // Serve node_modules under /nm/
  if (pathname.startsWith('/nm/')) {
    const rel = pathname.slice(4);
    const filePath = path.resolve(ROOT_DIR, 'node_modules', rel);
    if (filePath.startsWith(path.resolve(ROOT_DIR, 'node_modules')) && fs.existsSync(filePath)) {
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
      return;
    }
  }

  // Serve public files
  const pubPath = path.resolve(ROOT_DIR, 'public', pathname.replace(/^\/+/, ''));
  if (pubPath.startsWith(path.resolve(ROOT_DIR, 'public')) && fs.existsSync(pubPath) && fs.statSync(pubPath).isFile()) {
    const ext = path.extname(pubPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(pubPath).pipe(res);
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(0, '127.0.0.1', () => {
  const { port } = server.address();
  const browserPath = findBrowser();
  const renderUrl = `http://127.0.0.1:${port}/render.html`;

  console.log(`Launching headless browser: ${path.basename(browserPath)}`);
  browserProc = spawn(
    browserPath,
    [
      '--headless=new',
      ...(process.platform === 'linux' ? ['--no-sandbox', '--enable-unsafe-swiftshader'] : []),
      `--user-data-dir=${tempProfileDir}`,
      '--disable-gpu-sandbox',
      '--use-gl=angle',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--no-first-run',
      '--no-default-browser-check',
      `--window-size=${THUMB_SIZE},${THUMB_SIZE}`,
      renderUrl,
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );

  browserProc.stderr.on('data', (chunk) => {
    const text = chunk.toString();
    if (text.includes('CONSOLE') || text.includes('ERROR')) {
      process.stderr.write(text);
    }
  });

  browserProc.on('exit', (code) => {
    if (savedCount + failedCount < targets.length) {
      console.error(`Browser exited early with code ${code} (${savedCount}/${targets.length} rendered).`);
      finish(1);
    }
  });
});

// Safety timeout (4 minutes)
setTimeout(() => {
  console.error('Timed out rendering thumbnails.');
  finish(1);
}, 240_000);

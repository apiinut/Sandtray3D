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
const targets = catalog.filter((item) => {
  if (!item.modelUrl) return false;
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
          const gltf = await loader.loadAsync(item.modelUrl);
          const clone = cloneSkeleton(gltf.scene);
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

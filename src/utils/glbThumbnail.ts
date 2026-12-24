import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface GeneratedThumbnail {
  dataUrl: string;
  blob: Blob;
}

/**
 * Renders a 192x192 transparent PNG thumbnail directly from a local .glb File
 * using an offscreen Three.js WebGLRenderer.
 */
export async function generateGlbThumbnail(file: File): Promise<GeneratedThumbnail | null> {
  const buffer = await file.arrayBuffer();
  const loader = new GLTFLoader();

  const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
    loader.parse(
      buffer,
      '',
      (result) => resolve(result),
      (err) => reject(err)
    );
  });

  const width = 192;
  const height = 192;
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();

  // Warm studio lighting matching SandtrayScene
  const hemi = new THREE.HemisphereLight('#fff6e8', '#c7b8a3', 1.1);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fff4e0', 2.0);
  keyLight.position.set(4, 6, 5);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#dce7f5', 0.85);
  fillLight.position.set(-4, 3, -3);
  scene.add(fillLight);

  const model = gltf.scene;
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model);
  if (box.isEmpty()) {
    renderer.dispose();
    return null;
  }

  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  model.position.sub(center);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = 1.55 / maxDim;
  model.scale.setScalar(scale);
  scene.add(model);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(2.1, 1.55, 2.5);
  camera.lookAt(0, 0, 0);

  renderer.render(scene, camera);

  const dataUrl = renderer.domElement.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) => {
    renderer.domElement.toBlob((b) => resolve(b), 'image/png');
  });

  // Dispose GPU resources cleanly
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m && typeof m.dispose === 'function') m.dispose();
      }
    }
  });
  renderer.dispose();

  if (!blob) return null;
  return { dataUrl, blob };
}

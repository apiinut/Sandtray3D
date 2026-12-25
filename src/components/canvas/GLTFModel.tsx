import { Component, Suspense, useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { registerModelBounds } from '../../utils/objectPhysics';

const SHARED_HITBOX_GEO = new THREE.BoxGeometry(1, 1, 1);
const SHARED_HITBOX_MAT = new THREE.MeshBasicMaterial({
  transparent: true,
  opacity: 0,
  depthWrite: false,
  colorWrite: false,
});
const NOOP_RAYCAST = () => {};

interface GLTFModelInnerProps {
  url: string;
  sizeFactor: number;
  catalogId?: string;
}

/**
 * Loads a .glb/.gltf model via drei's useGLTF, clones it (including SkinnedMesh
 * skeletons via SkeletonUtils.clone) so multiple instances can coexist and move
 * independently, enables shadows, and normalizes its pivot to bottom-center (0, 0, 0).
 */
function GLTFModelInner({ url, sizeFactor, catalogId }: GLTFModelInnerProps) {
  const { scene } = useGLTF(url);

  const { normalizedScene, hitBox, measuredBounds } = useMemo(() => {
    const clone = cloneSkeleton(scene);
    clone.updateMatrixWorld(true);

    // Enable shadow casting & receiving, disable per-triangle raycast (handled by 12-tri hitbox),
    // and prevent SkinnedMesh culling glitches
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.raycast = NOOP_RAYCAST;
        if ((child as THREE.SkinnedMesh).isSkinnedMesh) {
          child.frustumCulled = false;
        }
      }
    });

    // Compute bounding box to normalize pivot to bottom-center
    const box = new THREE.Box3().setFromObject(clone);
    if (!box.isEmpty()) {
      const center = new THREE.Vector3();
      box.getCenter(center);
      const size = new THREE.Vector3();
      box.getSize(size);

      // Wrap in a pivot group shifted so bottom-center sits at (0, 0, 0)
      const wrapper = new THREE.Group();
      clone.position.x -= center.x;
      clone.position.y -= box.min.y;
      clone.position.z -= center.z;

      // Normalize model dimensions to a consistent miniature size (~1.15 units max extent),
      // then apply the catalog's intrinsic size factor so relative proportions are kept
      // (e.g. a walnut stays much smaller than a bed).
      const maxDim = Math.max(size.x, size.y, size.z);
      const normScale = (maxDim > 0 ? 1.15 / maxDim : 1) * sizeFactor;
      wrapper.scale.setScalar(normScale);
      wrapper.add(clone);

      const actualW = size.x * normScale;
      const actualH = size.y * normScale;
      const actualD = size.z * normScale;

      // Keep a minimum hit-box so tiny items remain easy to pick
      const hitW = Math.max(actualW, 0.3);
      const hitH = Math.max(actualH, 0.3);
      const hitD = Math.max(actualD, 0.3);

      return {
        normalizedScene: wrapper,
        hitBox: { size: [hitW, hitH, hitD] as [number, number, number], centerY: hitH / 2 },
        measuredBounds: { width: actualW, height: actualH, depth: actualD },
      };
    }

    return {
      normalizedScene: clone,
      hitBox: { size: [0.6, 0.6, 0.6] as [number, number, number], centerY: 0.3 },
      measuredBounds: { width: 0.6, height: 0.6, depth: 0.6 },
    };
  }, [scene, sizeFactor]);

  useEffect(() => {
    if (catalogId) {
      registerModelBounds(catalogId, measuredBounds);
    }
  }, [catalogId, measuredBounds]);

  return (
    <group>
      <primitive object={normalizedScene} />
      {/* Invisible hit-box for reliable picking/dragging on SkinnedMesh and thin models */}
      <mesh
        position={[0, hitBox.centerY, 0]}
        scale={hitBox.size}
        geometry={SHARED_HITBOX_GEO}
        material={SHARED_HITBOX_MAT}
      />
    </group>
  );
}

interface ErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ModelErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface GLTFModelWithFallbackProps {
  url: string;
  sizeFactor?: number;
  catalogId?: string;
  fallback: ReactNode;
}

export function GLTFModelWithFallback({
  url,
  sizeFactor = 1,
  catalogId,
  fallback,
}: GLTFModelWithFallbackProps) {
  return (
    <ModelErrorBoundary key={url} fallback={fallback}>
      <Suspense fallback={fallback}>
        <GLTFModelInner url={url} sizeFactor={sizeFactor} catalogId={catalogId} />
      </Suspense>
    </ModelErrorBoundary>
  );
}

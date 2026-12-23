import { Component, Suspense, useMemo } from 'react';
import type { ReactNode } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';

interface GLTFModelInnerProps {
  url: string;
}

/**
 * Loads a .glb/.gltf model via drei's useGLTF, clones it so multiple instances
 * can coexist independently, enables shadows, and normalizes its pivot to the
 * bottom center (X=0, Z=0, minY=0).
 */
function GLTFModelInner({ url }: GLTFModelInnerProps) {
  const { scene } = useGLTF(url);

  const normalizedScene = useMemo(() => {
    const clone = scene.clone(true);

    // Enable shadow casting & receiving on all meshes
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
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
      clone.position.set(-center.x, -box.min.y, -center.z);

      // Normalize model dimensions to a consistent miniature size (~1.15 units max extent)
      const maxDim = Math.max(size.x, size.y, size.z);
      if (maxDim > 0) {
        const normScale = 1.15 / maxDim;
        wrapper.scale.setScalar(normScale);
      }

      wrapper.add(clone);
      return wrapper;
    }

    return clone;
  }, [scene]);

  return <primitive object={normalizedScene} />;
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
  fallback: ReactNode;
}

export function GLTFModelWithFallback({ url, fallback }: GLTFModelWithFallbackProps) {
  return (
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <GLTFModelInner url={url} />
      </Suspense>
    </ModelErrorBoundary>
  );
}

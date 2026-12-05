import { Component, Suspense, useEffect, useRef, type ComponentRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { AnatomyLabels, HoverTooltip } from "@/features/anatomy/scene/anatomy-labels";
import { AttachmentMarkers } from "@/features/anatomy/scene/attachment-markers";
import { SkeletonModel } from "@/features/anatomy/scene/skeleton-model";
import {
  BODYPARTS3D_MUSCLES_URL,
  BODYPARTS3D_SKELETON_URL,
  HRA_LIGAMENTS_URL,
  UM_LOWER_LIMB_URL,
} from "@/features/anatomy/data/bodyparts3d-asset";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { CameraRequest, Vec3 } from "@/features/anatomy/types/anatomy";

const DEFAULT_TARGET: Vec3 = [0, 0.85, 0];
const DEFAULT_DISTANCE = 8.15;

function cameraPose(request: CameraRequest): { position: THREE.Vector3; target: THREE.Vector3 } {
  const targetArray = request.target ?? DEFAULT_TARGET;
  const target = new THREE.Vector3(...targetArray);
  const distance = Math.max(request.distance ?? DEFAULT_DISTANCE, 1.25);

  if (request.kind === "focus") {
    return {
      position: new THREE.Vector3(target.x + distance * 0.28, target.y + distance * 0.18, target.z + distance),
      target,
    };
  }

  if (request.kind === "reset") {
    return {
      position: new THREE.Vector3(0, 1.05, DEFAULT_DISTANCE),
      target: new THREE.Vector3(...DEFAULT_TARGET),
    };
  }

  switch (request.view) {
    case "back":
      return { position: new THREE.Vector3(target.x, target.y + 0.2, target.z - distance), target };
    case "left":
      return { position: new THREE.Vector3(target.x - distance, target.y + 0.2, target.z), target };
    case "right":
      return { position: new THREE.Vector3(target.x + distance, target.y + 0.2, target.z), target };
    case "top":
      return { position: new THREE.Vector3(target.x, target.y + distance, target.z + 0.05), target };
    case "bottom":
      return { position: new THREE.Vector3(target.x, target.y - distance, target.z + 0.05), target };
    case "front":
    default:
      return { position: new THREE.Vector3(target.x, target.y + 0.2, target.z + distance), target };
  }
}

function StoreInvalidator() {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => useAnatomyViewerStore.subscribe(() => invalidate()), [invalidate]);
  return null;
}

function ShadowMapInvalidator() {
  const get = useThree((state) => state.get);

  useEffect(() => {
    const gl = get().gl;
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    const unsubscribe = useAnatomyViewerStore.subscribe(() => {
      gl.shadowMap.needsUpdate = true;
    });
    return () => {
      unsubscribe();
      gl.shadowMap.autoUpdate = true;
    };
  }, [get]);

  return null;
}

function CameraRig() {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const request = useAnatomyViewerStore((state) => state.cameraRequest);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const desiredPositionRef = useRef<THREE.Vector3 | null>(null);
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    if (!request) return;
    const pose = cameraPose(request);
    desiredPositionRef.current = pose.position;
    desiredTargetRef.current = pose.target;
  }, [request]);

  useFrame(() => {
    const controls = controlsRef.current;
    const desiredPosition = desiredPositionRef.current;
    const desiredTarget = desiredTargetRef.current;
    if (!controls || !desiredPosition || !desiredTarget) return;

    camera.position.lerp(desiredPosition, 0.105);
    controls.target.lerp(desiredTarget, 0.13);
    controls.update();

    if (camera.position.distanceTo(desiredPosition) < 0.015 && controls.target.distanceTo(desiredTarget) < 0.01) {
      desiredPositionRef.current = null;
      desiredTargetRef.current = null;
    } else {
      invalidate();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={DEFAULT_TARGET}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.72}
      zoomSpeed={0.8}
      panSpeed={0.65}
      minDistance={0.55}
      maxDistance={10}
    />
  );
}



class ContactShadowsErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

function AnatomyContactShadows() {
  useGLTF(BODYPARTS3D_SKELETON_URL);
  useGLTF(HRA_LIGAMENTS_URL);
  useGLTF(UM_LOWER_LIMB_URL);
  useGLTF(BODYPARTS3D_MUSCLES_URL);
  const movementPlaying = useAnatomyViewerStore((state) => state.movementPlaying);
  const shadowVersion = useAnatomyViewerStore((state) => state.movementPlaying
    ? "playing"
    : [
      Object.values(state.jointAngles).join(","),
      state.hiddenIds.join(","),
      state.isolatedId ?? "",
      Object.entries(state.layerVisibility).map(([type, visible]) => `${type}:${visible}`).join(","),
      state.muscleLayerVisibility.superficial,
      state.muscleLayerVisibility.deep,
      state.superficialMuscleMode,
    ].join("|"));

  return (
    <ContactShadows
      key={shadowVersion}
      frames={movementPlaying ? Infinity : 1}
      position={[0, -1.8, 0]}
      opacity={0.38}
      scale={6}
      blur={2.4}
      far={4}
      resolution={256}
      smooth={false}
      color="#000000"
    />
  );
}

export function AnatomyScene() {
  const clearSelection = useAnatomyViewerStore((state) => state.clearSelection);

  return (
    <Canvas
      role="img"
      aria-label="Interactive 3D human anatomy viewer using BodyParts3D skeletal meshes. Drag to rotate, scroll to zoom, and click anatomical structures to select them."
      camera={{ position: [0, 1.05, DEFAULT_DISTANCE], fov: 42, near: 0.05, far: 80 }}
      dpr={[1, 2]}
      frameloop="demand"
      shadows
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      onPointerMissed={() => clearSelection()}
    >
      <color attach="background" args={["#0B0E13"]} />
      <fog attach="fog" args={["#0B0E13", 6.5, 11]} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[3.5, 5, 4]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} />
      <directionalLight position={[-4, 2, -3]} intensity={0.42} color="#9CCFFF" />
      <pointLight position={[0, 2.4, 2.2]} intensity={0.35} color="#E7D5B2" />
      <SkeletonModel />
      <AttachmentMarkers />
      <AnatomyLabels />
      <HoverTooltip />
      <group position={[0, -1.82, 0]}>
        <gridHelper args={[7, 14, "#29333F", "#151B23"]} />
      </group>
      <ContactShadowsErrorBoundary>
        <Suspense fallback={null}>
          <AnatomyContactShadows />
        </Suspense>
      </ContactShadowsErrorBoundary>
      <CameraRig />
      <StoreInvalidator />
      <ShadowMapInvalidator />
    </Canvas>
  );
}

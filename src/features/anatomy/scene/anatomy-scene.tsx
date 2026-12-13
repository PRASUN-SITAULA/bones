import { Component, Suspense, useEffect, useRef, type ComponentRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { AnatomyLabels, HoverTooltip } from "@/features/anatomy/scene/anatomy-labels";
import { AttachmentMarkers } from "@/features/anatomy/scene/attachment-markers";
import { JointRomGuide } from "@/features/anatomy/scene/joint-rom-guide";
import { MuscleFiberOverlay } from "@/features/anatomy/scene/muscle-fiber-overlay";
import { CrossSectionSlicer } from "@/features/anatomy/scene/cross-section-slicer";
import { SkeletonModel } from "@/features/anatomy/scene/skeleton-model";
import {
  BODYPARTS3D_SKELETON_URL,
  HRA_LIGAMENTS_URL,
  UM_LOWER_LIMB_URL,
} from "@/features/anatomy/data/bodyparts3d-asset";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { CameraRequest, Vec3 } from "@/features/anatomy/types/anatomy";

const DEFAULT_TARGET: Vec3 = [0, 0.85, 0];
const DEFAULT_DISTANCE = 8.15;
const MIN_TARGET_Y = -1.9;
const MAX_TARGET_Y = 3.8;
const MAX_TARGET_X = 2.5;

function cameraPose(
  request: CameraRequest,
  currentTarget: THREE.Vector3,
  currentPosition: THREE.Vector3,
): { position: THREE.Vector3; target: THREE.Vector3 } {
  if (request.kind === "nudge-y") {
    const deltaY = request.deltaY ?? 0;
    const nextTargetY = Math.max(MIN_TARGET_Y, Math.min(MAX_TARGET_Y, currentTarget.y + deltaY));
    const appliedDelta = nextTargetY - currentTarget.y;
    return {
      position: new THREE.Vector3(currentPosition.x, currentPosition.y + appliedDelta, currentPosition.z),
      target: new THREE.Vector3(currentTarget.x, nextTargetY, currentTarget.z),
    };
  }

  const hasExplicitTarget = Boolean(request.target);
  const targetArray = request.target ?? DEFAULT_TARGET;
  const target = hasExplicitTarget ? new THREE.Vector3(...targetArray) : currentTarget.clone();
  const distance = Math.max(
    request.distance ?? (hasExplicitTarget ? DEFAULT_DISTANCE : Math.max(currentPosition.distanceTo(currentTarget), 1.25)),
    1.25,
  );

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
    const unsubscribe = useAnatomyViewerStore.subscribe((state, previous) => {
      if (
        state.jointAngles !== previous.jointAngles
        || state.movementPlaying !== previous.movementPlaying
        || state.hiddenIds !== previous.hiddenIds
        || state.isolatedId !== previous.isolatedId
        || state.layerVisibility !== previous.layerVisibility
        || state.muscleLayerVisibility !== previous.muscleLayerVisibility
        || state.superficialMuscleMode !== previous.superficialMuscleMode
        || state.musclePeel !== previous.musclePeel
        || state.articulationSide !== previous.articulationSide
        || state.activeNerveLesion !== previous.activeNerveLesion
      ) {
        gl.shadowMap.needsUpdate = true;
      }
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
  const cameraControlMode = useAnatomyViewerStore((state) => state.cameraControlMode);
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const desiredPositionRef = useRef<THREE.Vector3 | null>(null);
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    if (!request) return;
    const currentTarget = controlsRef.current?.target ?? new THREE.Vector3(...DEFAULT_TARGET);
    const pose = cameraPose(request, currentTarget, camera.position);
    desiredPositionRef.current = pose.position;
    desiredTargetRef.current = pose.target;
    invalidate();
  }, [request, camera, invalidate]);

  useEffect(() => {
    const applyWorldOffset = (dx: number, dy: number, dz: number) => {
      const controls = controlsRef.current;
      if (!controls) return;
      desiredPositionRef.current = null;
      desiredTargetRef.current = null;
      const nextTargetY = Math.max(MIN_TARGET_Y, Math.min(MAX_TARGET_Y, controls.target.y + dy));
      const nextTargetX = Math.max(-MAX_TARGET_X, Math.min(MAX_TARGET_X, controls.target.x + dx));
      const appliedY = nextTargetY - controls.target.y;
      const appliedX = nextTargetX - controls.target.x;
      controls.target.x += appliedX;
      controls.target.y += appliedY;
      controls.target.z += dz;
      camera.position.x += appliedX;
      camera.position.y += appliedY;
      camera.position.z += dz;
      controls.update();
      invalidate();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
      if (target instanceof HTMLElement && target.isContentEditable) return;
      const controls = controlsRef.current;
      if (!controls) return;
      const step = Math.max(0.08, camera.position.distanceTo(controls.target) * 0.08);
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
      switch (event.key) {
        case "ArrowUp":
        case "w":
        case "W":
        case "e":
        case "E":
          event.preventDefault();
          applyWorldOffset(0, step, 0);
          break;
        case "ArrowDown":
        case "s":
        case "S":
        case "q":
        case "Q":
          event.preventDefault();
          applyWorldOffset(0, -step, 0);
          break;
        case "ArrowLeft":
        case "a":
        case "A":
          event.preventDefault();
          applyWorldOffset(-right.x * step, 0, -right.z * step);
          break;
        case "ArrowRight":
        case "d":
        case "D":
          event.preventDefault();
          applyWorldOffset(right.x * step, 0, right.z * step);
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [camera, invalidate]);

  useEffect(() => {
    const domElement = gl.domElement;
    const handleWheel = (event: WheelEvent) => {
      if (!event.shiftKey) return;
      const controls = controlsRef.current;
      if (!controls) return;
      event.preventDefault();
      event.stopPropagation();
      desiredPositionRef.current = null;
      desiredTargetRef.current = null;
      const deltaY = -event.deltaY * 0.0022 * Math.max(camera.position.distanceTo(controls.target) * 0.28, 0.4);
      const nextTargetY = Math.max(MIN_TARGET_Y, Math.min(MAX_TARGET_Y, controls.target.y + deltaY));
      const appliedDelta = nextTargetY - controls.target.y;
      controls.target.y = nextTargetY;
      camera.position.y += appliedDelta;
      controls.update();
      invalidate();
    };
    domElement.addEventListener("wheel", handleWheel, { capture: true, passive: false });
    return () => domElement.removeEventListener("wheel", handleWheel, { capture: true });
  }, [gl, camera, invalidate]);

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
      enablePan
      screenSpacePanning
      panSpeed={0.85}
      mouseButtons={{
        LEFT: cameraControlMode === "pan" ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.PAN,
        RIGHT: THREE.MOUSE.PAN,
      }}
      onStart={() => {
        desiredPositionRef.current = null;
        desiredTargetRef.current = null;
      }}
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
  const theme = useAnatomyViewerStore((state) => state.theme);
  useGLTF(BODYPARTS3D_SKELETON_URL);
  useGLTF(HRA_LIGAMENTS_URL);
  useGLTF(UM_LOWER_LIMB_URL);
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
      state.musclePeel,
      state.articulationSide,
    ].join("|"));

  return (
    <ContactShadows
      key={shadowVersion}
      frames={movementPlaying ? Infinity : 1}
      position={[0, -1.8, 0]}
      opacity={theme === "dark" ? 0.5 : 0.32}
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
  const theme = useAnatomyViewerStore((state) => state.theme);
  const sceneBackground = theme === "dark" ? "#0B0E13" : "#E8EEF5";

  return (
    <Canvas
      role="img"
      aria-label="Interactive 3D human anatomy viewer using BodyParts3D skeletal meshes. Drag to rotate, scroll to zoom, right-drag or arrow keys to pan, shift-scroll or W/S to move along the vertical Y-axis, and click anatomical structures to select them."
      camera={{ position: [0, 1.05, DEFAULT_DISTANCE], fov: 42, near: 0.05, far: 80 }}
      dpr={[1, 1.5]}
      frameloop="demand"
      shadows
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      onPointerMissed={() => clearSelection()}
    >
      <color attach="background" args={[sceneBackground]} />
      <fog attach="fog" args={[sceneBackground, 6.5, 11]} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[3.5, 5, 4]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      <directionalLight position={[-4, 2, -3]} intensity={0.42} color="#9CCFFF" />
      <pointLight position={[0, 2.4, 2.2]} intensity={0.35} color="#E7D5B2" />
      <SkeletonModel />
      <AttachmentMarkers />
      <JointRomGuide />
      <MuscleFiberOverlay />
      <CrossSectionSlicer />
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

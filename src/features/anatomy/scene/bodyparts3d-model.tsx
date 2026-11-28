import { Component, Suspense, useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Bvh, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { BODYPARTS3D_SKELETON_URL } from "@/features/anatomy/data/bodyparts3d-asset";
import { structureById } from "@/features/anatomy/data/mock-structures";
import { kneePivotForSide } from "@/features/anatomy/scene/dynamic-connectors";
import { anatomyIdFromObject, type RealMeshEntry } from "@/features/anatomy/scene/real-mesh-utils";
import { resolveMovementAngle } from "@/features/anatomy/stores/movement-runtime";
import { useRealMeshPresentation } from "@/features/anatomy/scene/use-real-mesh-presentation";
import { KNEE_MOVING_BASE_IDS, parseSidedId } from "@/features/anatomy/scene/visual-specs";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { StructureSide } from "@/features/anatomy/types/anatomy";

interface PreparedBodyPartsModel {
  staticRoot: THREE.Group;
  movingLeftRoot: THREE.Group;
  movingRightRoot: THREE.Group;
  entries: RealMeshEntry[];
}

function movingSideFor(structureId: string): StructureSide | null {
  const parsed = parseSidedId(structureId);
  if (!parsed.side || !KNEE_MOVING_BASE_IDS.has(parsed.baseId)) return null;
  return parsed.side;
}

function prepareBodyPartsScene(sourceScene: THREE.Group): PreparedBodyPartsModel {
  const clonedScene = sourceScene.clone(true);
  const staticRoot = new THREE.Group();
  const movingLeftRoot = new THREE.Group();
  const movingRightRoot = new THREE.Group();
  const entries: RealMeshEntry[] = [];

  for (const child of [...clonedScene.children]) {
    const anatomyId = anatomyIdFromObject(child);
    const structure = anatomyId ? structureById.get(anatomyId) : undefined;
    const movingSide = anatomyId ? movingSideFor(anatomyId) : null;
    if (movingSide === "left") movingLeftRoot.add(child);
    else if (movingSide === "right") movingRightRoot.add(child);
    else staticRoot.add(child);

    child.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      const material = new THREE.MeshStandardMaterial({
        roughness: 0.58,
        metalness: 0.04,
      });
      object.material = material;
      if (structure) entries.push({ mesh: object, material, structure });
    });
  }

  return { staticRoot, movingLeftRoot, movingRightRoot, entries };
}

export function BodyParts3DModel() {
  const gltf = useGLTF(BODYPARTS3D_SKELETON_URL);
  const prepared = useMemo(() => prepareBodyPartsScene(gltf.scene), [gltf.scene]);
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);
  const setHoveredId = useAnatomyViewerStore((state) => state.setHoveredId);
  const leftPivot = kneePivotForSide("left");
  const rightPivot = kneePivotForSide("right");
  const movingLeftRef = useRef<THREE.Group>(null);

  useRealMeshPresentation(prepared.entries);

  useFrame(() => {
    if (movingLeftRef.current) {
      movingLeftRef.current.rotation.x = (resolveMovementAngle(useAnatomyViewerStore.getState()) * Math.PI) / 180;
    }
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    const anatomyId = anatomyIdFromObject(event.object);
    if (!anatomyId) return;
    event.stopPropagation();
    selectStructure(anatomyId, {
      additive: event.shiftKey || event.metaKey || event.ctrlKey,
    });
  };

  const handlePointerOver = (event: ThreeEvent<PointerEvent>) => {
    const anatomyId = anatomyIdFromObject(event.object);
    if (!anatomyId) return;
    event.stopPropagation();
    setHoveredId(anatomyId);
    document.body.style.cursor = "pointer";
  };

  const handlePointerOut = () => {
    setHoveredId(null);
    document.body.style.cursor = "";
  };

  const interactionProps = {
    onClick: handleClick,
    onPointerOver: handlePointerOver,
    onPointerOut: handlePointerOut,
  };

  return (
    <Bvh firstHitOnly>
      <group name="bodyparts3d-real-skeleton">
      <primitive object={prepared.staticRoot} {...interactionProps} />
      <group ref={movingLeftRef} position={leftPivot}>
        <group position={[-leftPivot[0], -leftPivot[1], -leftPivot[2]]}>
          <primitive object={prepared.movingLeftRoot} {...interactionProps} />
        </group>
      </group>
      <group position={rightPivot}>
        <group position={[-rightPivot[0], -rightPivot[1], -rightPivot[2]]}>
          <primitive object={prepared.movingRightRoot} {...interactionProps} />
        </group>
      </group>
      </group>
    </Bvh>
  );
}

useGLTF.preload(BODYPARTS3D_SKELETON_URL);

class BodyParts3DErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export function BodyParts3DModelWithFallback({ fallback }: { fallback: ReactNode }) {
  return (
    <BodyParts3DErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <BodyParts3DModel />
      </Suspense>
    </BodyParts3DErrorBoundary>
  );
}

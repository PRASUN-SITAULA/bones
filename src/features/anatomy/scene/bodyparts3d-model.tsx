import { Component, Suspense, useMemo, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Bvh, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { BODYPARTS3D_SKELETON_URL } from "@/features/anatomy/data/bodyparts3d-asset";
import { structureById } from "@/features/anatomy/data/mock-structures";
import {
  applyJointGroupTransforms,
  createSegmentRoots,
  segmentForStructureId,
  segmentRootFor,
  type KinematicSegmentRoots,
} from "@/features/anatomy/scene/joint-kinematics";
import { anatomyIdFromObject, type RealMeshEntry } from "@/features/anatomy/scene/real-mesh-utils";
import { resolveJointAngles } from "@/features/anatomy/stores/movement-runtime";
import { useRealMeshPresentation } from "@/features/anatomy/scene/use-real-mesh-presentation";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";

interface PreparedBodyPartsModel {
  roots: KinematicSegmentRoots;
  entries: RealMeshEntry[];
}

function prepareBodyPartsScene(sourceScene: THREE.Group): PreparedBodyPartsModel {
  const clonedScene = sourceScene.clone(true);
  const roots = createSegmentRoots();
  const entries: RealMeshEntry[] = [];

  for (const child of [...clonedScene.children]) {
    const anatomyId = anatomyIdFromObject(child);
    const structure = anatomyId ? structureById.get(anatomyId) : undefined;
    const segment = anatomyId ? segmentForStructureId(anatomyId) : "static";
    segmentRootFor(roots, segment).add(child);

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

  return { roots, entries };
}

export function BodyParts3DModel() {
  const gltf = useGLTF(BODYPARTS3D_SKELETON_URL);
  const prepared = useMemo(() => prepareBodyPartsScene(gltf.scene), [gltf.scene]);
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);
  const setHoveredId = useAnatomyViewerStore((state) => state.setHoveredId);

  useRealMeshPresentation(prepared.entries);

  useFrame(() => {
    const state = useAnatomyViewerStore.getState();
    applyJointGroupTransforms(prepared.roots, resolveJointAngles(state), state.articulationSide);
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
        <primitive object={prepared.roots.staticRoot} {...interactionProps} />
        <primitive object={prepared.roots.neckPivot} {...interactionProps} />
        <primitive object={prepared.roots.claviclePivot} {...interactionProps} />
        <primitive object={prepared.roots.hipPivot} {...interactionProps} />
        <primitive object={prepared.roots.rightClaviclePivot} {...interactionProps} />
        <primitive object={prepared.roots.rightHipPivot} {...interactionProps} />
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

export function BodyParts3DModelWithFallback() {
  return (
    <BodyParts3DErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <BodyParts3DModel />
      </Suspense>
    </BodyParts3DErrorBoundary>
  );
}

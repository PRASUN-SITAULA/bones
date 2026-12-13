import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Bvh, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { HRA_LIGAMENTS_URL } from "@/features/anatomy/data/bodyparts3d-asset";
import { structureById } from "@/features/anatomy/data/mock-structures";
import {
  applyJointGroupTransforms,
  computeKneeKinematics,
  createSegmentRoots,
  segmentForStructureId,
  segmentRootFor,
  smoothstep,
  type KinematicSegmentRoots,
} from "@/features/anatomy/scene/joint-kinematics";
import { applyAnatomicalRigPose, buildSkinnedMesh, createAnatomicalRig, sideBones, type AnatomicalRig, type RigBoneIndex } from "@/features/anatomy/scene/anatomical-rig";
import { applyBiomechanicsOverlayToEntries, biomechanicsAnglesChanged, createOverlayAngleTracker } from "@/features/anatomy/scene/biomechanics-overlay";
import {
  anatomyIdFromObject,
  applyRealMeshPresentation,
  type RealMeshEntry,
} from "@/features/anatomy/scene/real-mesh-utils";
import { resolveJointAngles } from "@/features/anatomy/stores/movement-runtime";
import { useRealMeshPresentation } from "@/features/anatomy/scene/use-real-mesh-presentation";
import { parseSidedId } from "@/features/anatomy/scene/visual-specs";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";

type HraMeshEntry = RealMeshEntry;

interface PreparedHraModel {
  roots: KinematicSegmentRoots;
  entries: HraMeshEntry[];
  rig: AnatomicalRig;
  skinnedRoot: THREE.Group;
}

const HRA_STRUCTURES_REPLACED_BY_UM = new Set([
  "acl-left",
  "acl-right",
  "pcl-left",
  "pcl-right",
  "mcl-left",
  "mcl-right",
  "lcl-left",
  "lcl-right",
  "patellar-ligament-left",
  "patellar-ligament-right",
]);

function isDeformableKneeLigament(structureId: string) {
  const parsed = parseSidedId(structureId);
  return parsed.side !== null && ["acl", "pcl", "mcl", "lcl", "patellar-ligament"].includes(parsed.baseId);
}

function hraSkinWeights(structureId: string, mesh: THREE.Mesh) {
  const position = mesh.geometry.getAttribute("position");
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < position.count; index += 1) {
    const y = position.getY(index);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const yRange = Math.max(maxY - minY, 0.0001);
  const parsed = parseSidedId(structureId);
  const bones = sideBones(parsed.side === "right" ? "right" : "left");
  const isPatellar = parsed.baseId === "patellar-ligament";
  return (point: [number, number, number]): [RigBoneIndex, number][] => {
    const longitudinal = Math.max(0, Math.min(1, (maxY - point[1]) / yRange));
    const w = smoothstep(0.08, 0.92, longitudinal);
    return isPatellar
      ? [[bones.patella, 1 - w], [bones.lowerLeg, w]]
      : [[bones.thigh, 1 - w], [bones.lowerLeg, w]];
  };
}

function prepareHraScene(sourceScene: THREE.Group, excludeStructuresReplacedByUm: boolean): PreparedHraModel {
  const clonedScene = sourceScene.clone(true);
  const roots = createSegmentRoots();
  const entries: HraMeshEntry[] = [];
  const rig = createAnatomicalRig();
  const skinnedRoot = new THREE.Group();
  skinnedRoot.name = "hra-skinned-root";
  skinnedRoot.add(rig.rootBone);

  for (const child of [...clonedScene.children]) {
    const anatomyId = anatomyIdFromObject(child);
    if (excludeStructuresReplacedByUm && anatomyId && HRA_STRUCTURES_REPLACED_BY_UM.has(anatomyId)) continue;
    const structure = anatomyId ? structureById.get(anatomyId) : undefined;
    const segment = anatomyId ? segmentForStructureId(anatomyId) : "static";
    const skinned = anatomyId ? isDeformableKneeLigament(anatomyId) : false;
    if (!skinned) {
      segmentRootFor(roots, segment).add(child);
    }

    child.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !structure) return;
      const material = new THREE.MeshStandardMaterial({
        roughness: 0.54,
        metalness: 0.02,
      });
      if (skinned && anatomyId) {
        const skinnedMesh = buildSkinnedMesh(object, material, rig, (point) => hraSkinWeights(anatomyId, object)(point));
        skinnedMesh.userData.anatomyId = anatomyId;
        skinnedRoot.add(skinnedMesh);
        entries.push({ mesh: skinnedMesh, material, structure });
        return;
      }
      object.castShadow = true;
      object.receiveShadow = true;
      object.material = material;
      entries.push({ mesh: object, material, structure });
    });
  }

  return { roots, entries, rig, skinnedRoot };
}

function applyMeniscusGlide(entries: HraMeshEntry[], rollbackZ: number) {
  for (const entry of entries) {
    if (entry.structure.id === "meniscus-left" || entry.structure.id === "meniscus-right") entry.mesh.position.z = rollbackZ;
  }
}

export function HraKneeLigamentModel({
  onReady,
  excludeStructuresReplacedByUm,
}: {
  onReady: (loaded: boolean) => void;
  excludeStructuresReplacedByUm: boolean;
}) {
  const gltf = useGLTF(HRA_LIGAMENTS_URL);
  const prepared = useMemo(
    () => prepareHraScene(gltf.scene, excludeStructuresReplacedByUm),
    [gltf.scene, excludeStructuresReplacedByUm],
  );
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);
  const setHoveredId = useAnatomyViewerStore((state) => state.setHoveredId);

  useEffect(() => {
    onReady(true);
  }, [onReady]);

  useRealMeshPresentation(prepared.entries);

  const overlayAnglesRef = useRef<number[]>(createOverlayAngleTracker());

  useFrame(() => {
    const state = useAnatomyViewerStore.getState();
    const angles = resolveJointAngles(state);
    applyJointGroupTransforms(prepared.roots, angles, state.articulationSide);
    const meniscusRollbackZ = computeKneeKinematics(angles.knee).meniscusRollbackZ;
    applyAnatomicalRigPose(prepared.rig, angles, state.articulationSide);
    applyMeniscusGlide(prepared.entries, meniscusRollbackZ);
    if (biomechanicsAnglesChanged(overlayAnglesRef.current, angles)) {
      applyBiomechanicsOverlayToEntries(prepared.entries, state, applyRealMeshPresentation);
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
      <group name="hra-real-knee-ligaments">
        <primitive object={prepared.roots.staticRoot} {...interactionProps} />
        <primitive object={prepared.roots.neckPivot} {...interactionProps} />
        <primitive object={prepared.roots.claviclePivot} {...interactionProps} />
        <primitive object={prepared.roots.hipPivot} {...interactionProps} />
        <primitive object={prepared.roots.rightClaviclePivot} {...interactionProps} />
        <primitive object={prepared.roots.rightHipPivot} {...interactionProps} />
        <primitive object={prepared.skinnedRoot} {...interactionProps} />
      </group>
    </Bvh>
  );
}

useGLTF.preload(HRA_LIGAMENTS_URL);

class HraAssetErrorBoundary extends Component<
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

export function HraKneeLigamentModelWithFallback({
  onReady,
  excludeStructuresReplacedByUm,
}: {
  onReady: (loaded: boolean) => void;
  excludeStructuresReplacedByUm: boolean;
}) {
  return (
    <HraAssetErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <HraKneeLigamentModel
          onReady={onReady}
          excludeStructuresReplacedByUm={excludeStructuresReplacedByUm}
        />
      </Suspense>
    </HraAssetErrorBoundary>
  );
}

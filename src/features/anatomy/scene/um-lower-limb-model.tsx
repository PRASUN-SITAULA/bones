import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Bvh, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { UM_LOWER_LIMB_URL } from "@/features/anatomy/data/bodyparts3d-asset";
import { structureById } from "@/features/anatomy/data/mock-structures";
import { createConnectiveTissueMaterial, LIGAMENT_NATURAL_BASE_COLOR, TENDON_NATURAL_BASE_COLOR } from "@/features/anatomy/scene/connective-tissue-material";
import {
  applyJointGroupTransforms,
  createSegmentRoots,
  mirrorX,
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
import type { Vec3 } from "@/features/anatomy/types/anatomy";

type UmSkinKind = "knee-ligament" | "quadriceps-tendon" | "patellar-ligament" | "achilles";

interface PreparedUmModel {
  roots: KinematicSegmentRoots;
  entries: RealMeshEntry[];
  rig: AnatomicalRig;
  skinnedRoot: THREE.Group;
}

function skinKindFor(structureId: string): UmSkinKind | null {
  const parsed = parseSidedId(structureId);
  if (["acl", "pcl", "mcl", "lcl"].includes(parsed.baseId)) return "knee-ligament";
  if (parsed.baseId === "quadriceps-tendon") return "quadriceps-tendon";
  if (parsed.baseId === "patellar-ligament") return "patellar-ligament";
  if (parsed.baseId === "achilles") return "achilles";
  return null;
}

const KNEE_LIGAMENT_AXES: Record<string, { from: Vec3; to: Vec3 }> = {
  "acl-left": { from: [0.256, -0.288, -0.118], to: [0.232, -0.342, -0.052] },
  "pcl-left": { from: [0.208, -0.285, -0.112], to: [0.236, -0.360, -0.145] },
  "mcl-left": { from: [0.118, -0.265, -0.090], to: [0.132, -0.435, -0.088] },
  "lcl-left": { from: [0.348, -0.262, -0.105], to: [0.344, -0.402, -0.138] },
};

function axisProgress(point: Vec3, from: Vec3, to: Vec3) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const lengthSq = dx * dx + dy * dy + dz * dz;
  if (lengthSq < 1e-8) return 0;
  const dot = (point[0] - from[0]) * dx + (point[1] - from[1]) * dy + (point[2] - from[2]) * dz;
  return Math.max(0, Math.min(1, dot / lengthSq));
}

function meshYRange(mesh: THREE.Mesh) {
  const position = mesh.geometry.getAttribute("position");
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < position.count; index += 1) {
    const y = position.getY(index);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minY, maxY };
}

function umSkinWeights(kind: UmSkinKind, structureId: string, mesh: THREE.Mesh) {
  const { minY, maxY } = kind === "achilles" ? meshYRange(mesh) : { minY: 0, maxY: 0 };
  const parsed = parseSidedId(structureId);
  const bones = sideBones(parsed.side === "right" ? "right" : "left");
  const leftAxisKey = `${parsed.baseId}-left`;
  return (point: Vec3): [RigBoneIndex, number][] => {
    if (kind === "knee-ligament") {
      const leftAxis = KNEE_LIGAMENT_AXES[leftAxisKey];
      const axis = parsed.side === "right" && leftAxis
        ? { from: mirrorX(leftAxis.from), to: mirrorX(leftAxis.to) }
        : leftAxis;
      const t = axis ? axisProgress(point, axis.from, axis.to) : 0;
      const w = smoothstep(0.08, 0.92, t);
      return [[bones.thigh, 1 - w], [bones.lowerLeg, w]];
    }
    if (kind === "quadriceps-tendon") {
      const w = smoothstep(-0.02, -0.24, point[1]);
      return [[bones.thigh, 1 - w], [bones.patella, w]];
    }
    if (kind === "patellar-ligament") {
      const w = smoothstep(-0.348, -0.455, point[1]);
      return [[bones.patella, 1 - w], [bones.lowerLeg, w]];
    }
    const longitudinal = Math.max(0, Math.min(1, (maxY - point[1]) / Math.max(maxY - minY, 0.0001)));
    const w = smoothstep(0.08, 0.92, longitudinal);
    return [[bones.lowerLeg, 1 - w], [bones.foot, w]];
  };
}

function prepareUmScene(sourceScene: THREE.Group): PreparedUmModel {
  const clonedScene = sourceScene.clone(true);
  const roots = createSegmentRoots();
  const entries: RealMeshEntry[] = [];
  const rig = createAnatomicalRig();
  const skinnedRoot = new THREE.Group();
  skinnedRoot.name = "um-skinned-root";
  skinnedRoot.add(rig.rootBone);

  for (const child of [...clonedScene.children]) {
    const anatomyId = anatomyIdFromObject(child);
    const structure = anatomyId ? structureById.get(anatomyId) : undefined;
    const segment = anatomyId ? segmentForStructureId(anatomyId) : "static";
    const skinKind = anatomyId ? skinKindFor(anatomyId) : null;
    if (!skinKind) {
      segmentRootFor(roots, segment).add(child);
    }

    child.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !structure) return;
      const material = createConnectiveTissueMaterial(structure.type === "ligament" ? "ligament" : "tendon");
      if (skinKind && anatomyId) {
        const skinned = buildSkinnedMesh(object, material, rig, (point) => umSkinWeights(skinKind, anatomyId, object)(point));
        skinned.userData.anatomyId = anatomyId;
        skinnedRoot.add(skinned);
        entries.push({
          mesh: skinned,
          material,
          structure,
          naturalBaseColor: structure.type === "ligament" ? LIGAMENT_NATURAL_BASE_COLOR : TENDON_NATURAL_BASE_COLOR,
        });
        return;
      }
      object.castShadow = true;
      object.receiveShadow = true;
      object.material = material;
      entries.push({
        mesh: object,
        material,
        structure,
        naturalBaseColor: structure.type === "ligament" ? LIGAMENT_NATURAL_BASE_COLOR : TENDON_NATURAL_BASE_COLOR,
      });
    });
  }

  return { roots, entries, rig, skinnedRoot };
}

export function UmLowerLimbModel({ onReady }: { onReady: (loaded: boolean) => void }) {
  const gltf = useGLTF(UM_LOWER_LIMB_URL);
  const prepared = useMemo(() => prepareUmScene(gltf.scene), [gltf.scene]);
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
    applyAnatomicalRigPose(prepared.rig, angles, state.articulationSide);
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
      <group name="um-real-lower-limb-soft-tissues">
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

useGLTF.preload(UM_LOWER_LIMB_URL);

class UmAssetErrorBoundary extends Component<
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

export function UmLowerLimbModelWithFallback({ onReady }: { onReady: (loaded: boolean) => void }) {
  return (
    <UmAssetErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <UmLowerLimbModel onReady={onReady} />
      </Suspense>
    </UmAssetErrorBoundary>
  );
}

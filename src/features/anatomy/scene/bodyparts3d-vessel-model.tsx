import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Bvh, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { BODYPARTS3D_VESSELS_URL, vesselRoleForId } from "@/features/anatomy/data/bodyparts3d-asset";
import { structureById } from "@/features/anatomy/data/mock-structures";
import { smoothstep } from "@/features/anatomy/scene/joint-kinematics";
import { applyAnatomicalRigPose, buildSkinnedMesh, createAnatomicalRig, RIG_BONE, sideBones, type AnatomicalRig, type RigBoneIndex } from "@/features/anatomy/scene/anatomical-rig";
import { applyBiomechanicsOverlayToEntries, biomechanicsAnglesChanged, createOverlayAngleTracker } from "@/features/anatomy/scene/biomechanics-overlay";
import {
  anatomyIdFromObject,
  applyRealMeshPresentation,
  type RealMeshEntry,
} from "@/features/anatomy/scene/real-mesh-utils";
import { resolveJointAngles } from "@/features/anatomy/stores/movement-runtime";
import { useRealMeshPresentation } from "@/features/anatomy/scene/use-real-mesh-presentation";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { Vec3 } from "@/features/anatomy/types/anatomy";

type VesselSkinFn = (point: Vec3) => [RigBoneIndex, number][];

function vesselSkinFor(structureId: string): VesselSkinFn | null {
  if (!structureId.endsWith("-left") && !structureId.endsWith("-right")) return null;
  const isRight = structureId.endsWith("-right");
  const baseKey = isRight ? structureId.slice(0, -"-right".length) : structureId.slice(0, -"-left".length);
  const bones = sideBones(isRight ? "right" : "left");
  switch (baseKey) {
    case "subclavian-artery":
    case "subclavian-vein":
      return (point) => {
        const w = smoothstep(0.18, 0.42, Math.abs(point[0]));
        return [[RIG_BONE.root, 1 - w], [bones.clavicle, w]];
      };
    case "axillary-artery":
      return (point) => {
        const w = smoothstep(0.42, 0.56, Math.abs(point[0]));
        return [[bones.clavicle, 1 - w], [bones.humerus, w]];
      };
    case "brachial-artery":
    case "brachial-vein":
      return (point) => {
        const w = smoothstep(1.94, 1.68, point[1]);
        return [[bones.humerus, 1 - w], [bones.forearm, w]];
      };
    case "radial-artery":
    case "ulnar-artery":
      return (point) => {
        const w = smoothstep(1.14, 0.96, point[1]);
        return [[bones.forearm, 1 - w], [bones.hand, w]];
      };
    case "femoral-artery":
    case "femoral-vein":
      return (point) => {
        const w = smoothstep(1.18, 0.88, point[1]);
        return [[RIG_BONE.root, 1 - w], [bones.thigh, w]];
      };
    case "popliteal-artery":
      return (point) => {
        const w = smoothstep(-0.18, -0.44, point[1]);
        return [[bones.thigh, 1 - w], [bones.lowerLeg, w]];
      };
    default:
      return null;
  }
}

interface PreparedVesselModel {
  staticRoot: THREE.Group;
  entries: RealMeshEntry[];
  rig: AnatomicalRig;
  skinnedRoot: THREE.Group;
}

function prepareVesselScene(sourceScene: THREE.Group): PreparedVesselModel {
  const clonedScene = sourceScene.clone(true);
  const entries: RealMeshEntry[] = [];
  const rig = createAnatomicalRig();
  const skinnedRoot = new THREE.Group();
  skinnedRoot.name = "vessel-skinned-root";
  skinnedRoot.add(rig.rootBone);
  const staticRoot = new THREE.Group();
  staticRoot.name = "vessel-static-root";

  for (const child of [...clonedScene.children]) {
    const anatomyId = anatomyIdFromObject(child);
    const structure = anatomyId ? structureById.get(anatomyId) : undefined;
    const skinFn = anatomyId ? vesselSkinFor(anatomyId) : null;

    if (!skinFn) {
      staticRoot.add(child);
    }

    child.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !structure) return;
      const role = vesselRoleForId(structure.id) ?? "artery";
      const naturalBaseColor = role === "vein" ? "#32589C" : "#B83232";
      const material = new THREE.MeshStandardMaterial({
        color: role === "vein" ? "#32589C" : "#B83232",
        roughness: role === "vein" ? 0.5 : 0.48,
        metalness: 0.04,
      });
      if (skinFn && anatomyId) {
        const skinnedMesh = buildSkinnedMesh(object, material, rig, skinFn);
        skinnedMesh.userData.anatomyId = anatomyId;
        skinnedRoot.add(skinnedMesh);
        entries.push({ mesh: skinnedMesh, material, structure, naturalBaseColor });
        return;
      }
      object.castShadow = true;
      object.receiveShadow = true;
      object.material = material;
      entries.push({ mesh: object, material, structure, naturalBaseColor });
    });
  }

  return { staticRoot, entries, rig, skinnedRoot };
}

export function BodyParts3DVesselModel({ onReady }: { onReady: (loaded: boolean) => void }) {
  const gltf = useGLTF(BODYPARTS3D_VESSELS_URL);
  const prepared = useMemo(() => prepareVesselScene(gltf.scene), [gltf.scene]);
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
      <group name="bodyparts3d-real-vessels">
        <primitive object={prepared.staticRoot} {...interactionProps} />
        <primitive object={prepared.skinnedRoot} {...interactionProps} />
      </group>
    </Bvh>
  );
}

class VesselAssetErrorBoundary extends Component<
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

export function BodyParts3DVesselModelWithFallback({ onReady }: { onReady: (loaded: boolean) => void }) {
  return (
    <VesselAssetErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <BodyParts3DVesselModel onReady={onReady} />
      </Suspense>
    </VesselAssetErrorBoundary>
  );
}

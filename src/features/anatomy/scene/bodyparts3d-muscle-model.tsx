import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Bvh, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { BODYPARTS3D_MUSCLES_URL } from "@/features/anatomy/data/bodyparts3d-asset";
import { structureById } from "@/features/anatomy/data/mock-structures";
import { createConnectiveTissueMaterial, TENDON_NATURAL_BASE_COLOR } from "@/features/anatomy/scene/connective-tissue-material";
import { createMuscleTissueMaterial, MUSCLE_NATURAL_BASE_COLOR } from "@/features/anatomy/scene/muscle-tissue-material";
import {
  applyJointGroupTransforms,
  createSegmentRoots,
  segmentForStructureId,
  segmentRootFor,
  smoothstep,
  type KinematicSegmentRoots,
} from "@/features/anatomy/scene/joint-kinematics";
import { applyAnatomicalRigPose, buildSkinnedMesh, createAnatomicalRig, RIG_BONE, type AnatomicalRig, type RigBoneIndex } from "@/features/anatomy/scene/anatomical-rig";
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

type MuscleSkinKind =
  | "knee-gastrocnemius"
  | "knee-gracilis"
  | "knee-hamstring-tendons"
  | "knee-quadriceps"
  | "shoulder-deltoid"
  | "shoulder-rotator-cuff"
  | "shoulder-biceps-tendon"
  | "shoulder-pectoralis"
  | "shoulder-trapezius"
  | "shoulder-serratus"
  | "arm-biceps"
  | "arm-triceps"
  | "forearm-elbow-proximal"
  | "forearm-wrist-distal"
  | "neck-scm"
  | "cuff-deep"
  | "pectoralis-minor"
  | "iliopsoas"
  | "piriformis"
  | "sartorius"
  | "tensor-fasciae-latae"
  | "ankle";

interface PreparedBodyPartsMuscleModel {
  roots: KinematicSegmentRoots;
  entries: RealMeshEntry[];
  rig: AnatomicalRig;
  skinnedRoot: THREE.Group;
}

function skinKindFor(structureId: string): MuscleSkinKind | null {
  const parsed = parseSidedId(structureId);
  if (parsed.baseId === "sternocleidomastoid") return "neck-scm";
  if (parsed.side !== "left") return null;
  if (parsed.baseId === "gastrocnemius") return "knee-gastrocnemius";
  if (parsed.baseId === "gracilis") return "knee-gracilis";
  if (parsed.baseId === "hamstring-tendons") return "knee-hamstring-tendons";
  if (["rectus-femoris", "vastus-lateralis", "vastus-medialis", "vastus-intermedius"].includes(parsed.baseId)) return "knee-quadriceps";
  if (parsed.baseId === "deltoid") return "shoulder-deltoid";
  if (parsed.baseId === "rotator-cuff") return "shoulder-rotator-cuff";
  if (parsed.baseId === "biceps-tendon") return "shoulder-biceps-tendon";
  if (parsed.baseId === "pectoralis-major") return "shoulder-pectoralis";
  if (parsed.baseId === "trapezius") return "shoulder-trapezius";
  if (parsed.baseId === "serratus-anterior") return "shoulder-serratus";
  if (parsed.baseId === "biceps-muscle") return "arm-biceps";
  if (parsed.baseId === "triceps-brachii") return "arm-triceps";
  if (["brachioradialis", "extensor-carpi-radialis-longus", "extensor-carpi-radialis-brevis", "extensor-digitorum", "extensor-carpi-ulnaris", "flexor-carpi-radialis", "flexor-digitorum-superficialis"].includes(parsed.baseId)) return "forearm-elbow-proximal";
  if (parsed.baseId === "flexor-digitorum-profundus") return "forearm-wrist-distal";
  if (["supraspinatus", "infraspinatus", "teres-minor", "subscapularis", "teres-major"].includes(parsed.baseId)) return "cuff-deep";
  if (parsed.baseId === "pectoralis-minor") return "pectoralis-minor";
  if (parsed.baseId === "iliopsoas") return "iliopsoas";
  if (parsed.baseId === "piriformis") return "piriformis";
  if (parsed.baseId === "sartorius") return "sartorius";
  if (parsed.baseId === "tensor-fasciae-latae") return "tensor-fasciae-latae";
  if (["soleus", "tibialis-anterior"].includes(parsed.baseId)) return "ankle";
  return null;
}

function proximalElbowWeightFor(structureId: string, y: number) {
  if (structureId === "brachioradialis-left") return smoothstep(1.68, 1.88, y);
  if (structureId === "extensor-carpi-radialis-longus-left") return smoothstep(1.68, 1.86, y);
  if (structureId === "extensor-carpi-radialis-brevis-left") return smoothstep(1.68, 1.83, y);
  return smoothstep(1.68, 1.80, y);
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

function muscleSkinWeights(kind: MuscleSkinKind, structureId: string, mesh: THREE.Mesh) {
  const { minY, maxY } = kind === "ankle" ? meshYRange(mesh) : { minY: 0, maxY: 0 };
  const yRange = Math.max(maxY - minY, 0.0001);
  return (point: Vec3): [RigBoneIndex, number][] => {
    switch (kind) {
      case "knee-gastrocnemius": {
        const w = smoothstep(-0.16, -0.42, point[1]);
        return [[RIG_BONE.thigh, 1 - w], [RIG_BONE.lowerLeg, w]];
      }
      case "knee-gracilis": {
        const w = smoothstep(-0.18, -0.42, point[1]);
        return [[RIG_BONE.thigh, 1 - w], [RIG_BONE.lowerLeg, w]];
      }
      case "knee-hamstring-tendons": {
        const w = smoothstep(-0.20, -0.40, point[1]);
        return [[RIG_BONE.thigh, 1 - w], [RIG_BONE.lowerLeg, w]];
      }
      case "knee-quadriceps": {
        const w = point[1] < -0.02 ? smoothstep(-0.02, -0.24, point[1]) : 0;
        return [[RIG_BONE.thigh, 1 - w], [RIG_BONE.patella, w]];
      }
      case "shoulder-deltoid": {
        const w = smoothstep(2.68, 2.32, point[1]);
        return [[RIG_BONE.scapula, 1 - w], [RIG_BONE.humerus, w]];
      }
      case "shoulder-rotator-cuff": {
        const w = smoothstep(0.445, 0.545, point[0]);
        return [[RIG_BONE.scapula, 1 - w], [RIG_BONE.humerus, w]];
      }
      case "shoulder-biceps-tendon": {
        const w = smoothstep(2.66, 2.46, point[1]);
        return [[RIG_BONE.scapula, 1 - w], [RIG_BONE.humerus, w]];
      }
      case "shoulder-pectoralis": {
        const w = smoothstep(0.30, 0.52, point[0]);
        return [[RIG_BONE.root, 1 - w], [RIG_BONE.humerus, w]];
      }
      case "shoulder-trapezius": {
        const w = smoothstep(0.18, 0.44, point[0]);
        return [[RIG_BONE.root, 1 - w], [RIG_BONE.scapula, w]];
      }
      case "shoulder-serratus": {
        const w = smoothstep(-0.12, -0.28, point[2]);
        return [[RIG_BONE.root, 1 - w], [RIG_BONE.scapula, w]];
      }
      case "arm-biceps": {
        const wScap = smoothstep(2.46, 2.66, point[1]);
        const wFore = smoothstep(1.94, 1.68, point[1]);
        const wHum = Math.max(0, 1 - wScap - wFore);
        return [[RIG_BONE.scapula, wScap], [RIG_BONE.humerus, wHum], [RIG_BONE.forearm, wFore]];
      }
      case "arm-triceps": {
        const wScap = smoothstep(0.50, 0.43, point[0]) * smoothstep(2.42, 2.58, point[1]);
        const wFore = smoothstep(1.92, 1.76, point[1]);
        const wHum = Math.max(0, 1 - wScap - wFore);
        return [[RIG_BONE.scapula, wScap], [RIG_BONE.humerus, wHum], [RIG_BONE.forearm, wFore]];
      }
      case "forearm-elbow-proximal": {
        const wHum = proximalElbowWeightFor(structureId, point[1]);
        const wHand = smoothstep(1.14, 0.96, point[1]);
        const wFore = Math.max(0, 1 - wHum - wHand);
        return [[RIG_BONE.humerus, wHum], [RIG_BONE.forearm, wFore], [RIG_BONE.hand, wHand]];
      }
      case "forearm-wrist-distal": {
        const w = smoothstep(1.14, 0.96, point[1]);
        return [[RIG_BONE.forearm, 1 - w], [RIG_BONE.hand, w]];
      }
      case "cuff-deep": {
        const w = smoothstep(0.42, 0.54, point[0]);
        return [[RIG_BONE.scapula, 1 - w], [RIG_BONE.humerus, w]];
      }
      case "pectoralis-minor": {
        const w = smoothstep(2.42, 2.68, point[1]);
        return [[RIG_BONE.root, 1 - w], [RIG_BONE.scapula, w]];
      }
      case "iliopsoas": {
        const w = smoothstep(1.22, 0.90, point[1]);
        return [[RIG_BONE.root, 1 - w], [RIG_BONE.thigh, w]];
      }
      case "piriformis": {
        const w = smoothstep(0.18, 0.36, point[0]);
        return [[RIG_BONE.root, 1 - w], [RIG_BONE.thigh, w]];
      }
      case "sartorius": {
        const wRoot = smoothstep(1.10, 1.32, point[1]);
        const wLow = smoothstep(-0.20, -0.44, point[1]);
        const wThigh = Math.max(0, 1 - wRoot - wLow);
        return [[RIG_BONE.root, wRoot], [RIG_BONE.thigh, wThigh], [RIG_BONE.lowerLeg, wLow]];
      }
      case "tensor-fasciae-latae": {
        const w = smoothstep(1.22, 0.96, point[1]);
        return [[RIG_BONE.root, 1 - w], [RIG_BONE.thigh, w]];
      }
      case "neck-scm": {
        const w = smoothstep(2.74, 3.08, point[1]);
        return [[RIG_BONE.root, 1 - w], [RIG_BONE.neck, w]];
      }
      default: {
        const longitudinal = Math.max(0, Math.min(1, (maxY - point[1]) / yRange));
        const w = smoothstep(0.55, 0.98, longitudinal);
        return [[RIG_BONE.lowerLeg, 1 - w], [RIG_BONE.foot, w]];
      }
    }
  };
}

function prepareBodyPartsMuscleScene(sourceScene: THREE.Group): PreparedBodyPartsMuscleModel {
  const clonedScene = sourceScene.clone(true);
  const roots = createSegmentRoots();
  const entries: RealMeshEntry[] = [];
  const rig = createAnatomicalRig();
  const skinnedRoot = new THREE.Group();
  skinnedRoot.name = "bodyparts3d-muscle-skinned-root";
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
      const material = structure.type === "muscle" ? createMuscleTissueMaterial() : createConnectiveTissueMaterial();
      const naturalBaseColor = structure.type === "muscle" ? MUSCLE_NATURAL_BASE_COLOR : TENDON_NATURAL_BASE_COLOR;
      if (skinKind && anatomyId) {
        const skinnedMesh = buildSkinnedMesh(object, material, rig, (point) => muscleSkinWeights(skinKind, anatomyId, object)(point));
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

  return { roots, entries, rig, skinnedRoot };
}

export function BodyParts3DMuscleModel({ onReady }: { onReady: (loaded: boolean) => void }) {
  const gltf = useGLTF(BODYPARTS3D_MUSCLES_URL);
  const prepared = useMemo(() => prepareBodyPartsMuscleScene(gltf.scene), [gltf.scene]);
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
    applyJointGroupTransforms(prepared.roots, angles);
    applyAnatomicalRigPose(prepared.rig, angles);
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
      <group name="bodyparts3d-real-muscles-and-tendons">
        <primitive object={prepared.roots.staticRoot} {...interactionProps} />
        <primitive object={prepared.roots.neckPivot} {...interactionProps} />
        <primitive object={prepared.roots.claviclePivot} {...interactionProps} />
        <primitive object={prepared.roots.hipPivot} {...interactionProps} />
        <primitive object={prepared.skinnedRoot} {...interactionProps} />
      </group>
    </Bvh>
  );
}

useGLTF.preload(BODYPARTS3D_MUSCLES_URL);

class BodyPartsMuscleAssetErrorBoundary extends Component<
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

export function BodyParts3DMuscleModelWithFallback({ onReady }: { onReady: (loaded: boolean) => void }) {
  return (
    <BodyPartsMuscleAssetErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <BodyParts3DMuscleModel onReady={onReady} />
      </Suspense>
    </BodyPartsMuscleAssetErrorBoundary>
  );
}

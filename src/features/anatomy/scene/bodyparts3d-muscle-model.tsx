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
  inverseElbowPoint,
  inverseGlenohumeralPoint,
  LEFT_JOINT_PIVOTS,
  rotatePointAroundX,
  rotatePointAroundY,
  segmentForStructureId,
  segmentRootFor,
  smoothstep,
  transformElbowPoint,
  transformGlenohumeralPoint,
  transformKneePoint,
  transformPatellaPoint,
  transformWorldHumerusPoint,
  transformWorldScapulaPoint,
  type KinematicSegmentRoots,
} from "@/features/anatomy/scene/joint-kinematics";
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
import type { JointId } from "@/features/anatomy/scene/joint-kinematics";
import type { Vec3 } from "@/features/anatomy/types/anatomy";

function ensureFloatNormals(mesh: THREE.Mesh) {
  const normal = mesh.geometry.getAttribute("normal");
  if (!normal || normal.array instanceof Float32Array) return;
  const values = new Float32Array(normal.count * 3);
  for (let index = 0; index < normal.count; index += 1) {
    values[index * 3] = normal.getX(index);
    values[index * 3 + 1] = normal.getY(index);
    values[index * 3 + 2] = normal.getZ(index);
  }
  mesh.geometry.setAttribute("normal", new THREE.BufferAttribute(values, 3));
}

type MuscleDeformationKind =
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
  | "ankle";

interface DeformationData {
  kind: MuscleDeformationKind;
  attribute: THREE.BufferAttribute;
  basePositions: Float32Array;
  centerX: number;
  centerZ: number;
  minY: number;
  maxY: number;
  lastAngleA: number;
  lastAngleB: number;
  lastAngleC: number;
}

interface BodyPartsMuscleMeshEntry extends RealMeshEntry {
  deformation?: DeformationData;
}

interface PreparedBodyPartsMuscleModel {
  roots: KinematicSegmentRoots;
  entries: BodyPartsMuscleMeshEntry[];
}

function deformationKindFor(structureId: string): MuscleDeformationKind | null {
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
  if (["soleus", "tibialis-anterior"].includes(parsed.baseId)) return "ankle";
  return null;
}

function prepareBodyPartsMuscleScene(sourceScene: THREE.Group): PreparedBodyPartsMuscleModel {
  const clonedScene = sourceScene.clone(true);
  const roots = createSegmentRoots();
  const entries: BodyPartsMuscleMeshEntry[] = [];

  for (const child of [...clonedScene.children]) {
    const anatomyId = anatomyIdFromObject(child);
    const structure = anatomyId ? structureById.get(anatomyId) : undefined;
    const segment = anatomyId ? segmentForStructureId(anatomyId) : "static";
    const deformationKind = anatomyId ? deformationKindFor(anatomyId) : null;
    segmentRootFor(roots, segment).add(child);

    child.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !structure) return;
      object.castShadow = true;
      object.receiveShadow = true;
      ensureFloatNormals(object);
      const material = structure.type === "muscle" ? createMuscleTissueMaterial() : createConnectiveTissueMaterial();
      object.material = material;
      const entry: BodyPartsMuscleMeshEntry = {
        mesh: object,
        material,
        structure,
        naturalBaseColor: structure.type === "muscle" ? MUSCLE_NATURAL_BASE_COLOR : TENDON_NATURAL_BASE_COLOR,
      };

      if (deformationKind) {
        object.geometry = object.geometry.clone();
        const attribute = object.geometry.getAttribute("position");
        if (attribute instanceof THREE.BufferAttribute && attribute.array instanceof Float32Array) {
          const basePositions = new Float32Array(attribute.array);
          let minY = Number.POSITIVE_INFINITY;
          let maxY = Number.NEGATIVE_INFINITY;
          let xTotal = 0;
          let zTotal = 0;
          let count = 0;
          for (let index = 0; index < basePositions.length; index += 3) {
            minY = Math.min(minY, basePositions[index + 1]);
            maxY = Math.max(maxY, basePositions[index + 1]);
            xTotal += basePositions[index];
            zTotal += basePositions[index + 2];
            count += 1;
          }
          entry.deformation = {
            kind: deformationKind,
            attribute,
            basePositions,
            centerX: xTotal / Math.max(count, 1),
            centerZ: zTotal / Math.max(count, 1),
            minY,
            maxY,
            lastAngleA: Number.NaN,
            lastAngleB: Number.NaN,
            lastAngleC: Number.NaN,
          };
        }
      }
      entries.push(entry);
    });
  }

  return { roots, entries };
}

function longitudinalFor(deformation: DeformationData, y: number) {
  return Math.max(0, Math.min(1, (deformation.maxY - y) / Math.max(deformation.maxY - deformation.minY, 0.0001)));
}

function finishDeformation(entry: BodyPartsMuscleMeshEntry, deformation: DeformationData) {
  deformation.attribute.needsUpdate = true;
  entry.mesh.geometry.computeVertexNormals();
  (entry.mesh.geometry as THREE.BufferGeometry & { boundsTree?: { refit: () => void } }).boundsTree?.refit();
}

function proximalElbowWeightFor(structureId: string, y: number) {
  if (structureId === "brachioradialis-left") return smoothstep(1.68, 1.88, y);
  if (structureId === "extensor-carpi-radialis-longus-left") return smoothstep(1.68, 1.86, y);
  if (structureId === "extensor-carpi-radialis-brevis-left") return smoothstep(1.68, 1.83, y);
  return smoothstep(1.68, 1.80, y);
}

function applyMuscleDeformation(
  entry: BodyPartsMuscleMeshEntry,
  angles: Record<JointId, number>,
) {
  const deformation = entry.deformation;
  if (!deformation) return;
  const kind = deformation.kind;
  const knee = angles.knee;
  const shoulderAbd = angles.shoulder;
  const shoulderFlex = angles["shoulder-flexion"];
  const elbow = angles.elbow;
  const ankle = angles.ankle;

  let angleA = 0;
  let angleB = 0;
  let angleC = 0;
  if (kind.startsWith("shoulder-")) {
    angleA = shoulderAbd;
    angleB = shoulderFlex;
  } else if (kind.startsWith("arm-")) {
    angleA = elbow;
    angleB = shoulderAbd;
    angleC = shoulderFlex;
  } else if (kind === "forearm-elbow-proximal" || kind === "forearm-wrist-distal") {
    angleA = elbow;
    angleB = angles.wrist;
  } else if (kind === "neck-scm") {
    angleA = angles.neck;
  } else if (kind.startsWith("knee-")) {
    angleA = knee;
  } else {
    angleA = ankle;
  }
  if (
    Math.abs(angleA - deformation.lastAngleA) < 0.01
    && Math.abs(angleB - deformation.lastAngleB) < 0.01
    && Math.abs(angleC - deformation.lastAngleC) < 0.01
  ) return;
  deformation.lastAngleA = angleA;
  deformation.lastAngleB = angleB;
  deformation.lastAngleC = angleC;

  const positions = deformation.attribute.array;
  if (!(positions instanceof Float32Array)) return;
  const base = deformation.basePositions;
  const isBiceps = entry.structure.id.startsWith("biceps-muscle-");
  const ankleRad = (ankle * Math.PI) / 180;

  for (let index = 0; index < base.length; index += 3) {
    const point: Vec3 = [base[index], base[index + 1], base[index + 2]];
    const longitudinal = longitudinalFor(deformation, point[1]);
    let transformed: Vec3 = point;
    switch (kind) {
      case "knee-gastrocnemius":
        transformed = transformKneePoint(point, smoothstep(-0.16, -0.42, point[1]), knee);
        break;
      case "knee-gracilis":
        transformed = transformKneePoint(point, smoothstep(-0.18, -0.42, point[1]), knee);
        break;
      case "knee-hamstring-tendons":
        transformed = transformKneePoint(point, smoothstep(-0.20, -0.40, point[1]), knee);
        break;
      case "knee-quadriceps":
        transformed = point[1] < -0.02
          ? transformPatellaPoint(point, smoothstep(-0.02, -0.24, point[1]), knee)
          : point;
        break;
      case "shoulder-deltoid":
        transformed = transformGlenohumeralPoint(point, smoothstep(2.68, 2.32, point[1]), shoulderAbd, shoulderFlex);
        break;
      case "shoulder-rotator-cuff":
        transformed = transformGlenohumeralPoint(point, smoothstep(0.445, 0.545, point[0]), shoulderAbd, shoulderFlex);
        break;
      case "shoulder-biceps-tendon":
        transformed = transformGlenohumeralPoint(point, smoothstep(2.66, 2.46, point[1]), shoulderAbd, shoulderFlex);
        break;
      case "shoulder-pectoralis":
        transformed = transformWorldHumerusPoint(point, smoothstep(0.30, 0.52, point[0]), shoulderAbd, shoulderFlex);
        break;
      case "shoulder-trapezius":
        transformed = transformWorldScapulaPoint(point, smoothstep(0.18, 0.44, point[0]), shoulderAbd, shoulderFlex);
        break;
      case "shoulder-serratus":
        transformed = transformWorldScapulaPoint(point, smoothstep(-0.12, -0.28, point[2]), shoulderAbd, shoulderFlex);
        break;
      case "arm-biceps": {
        const wProx = smoothstep(2.46, 2.66, point[1]);
        let p: Vec3 = wProx > 0 ? inverseGlenohumeralPoint(point, wProx, shoulderAbd, shoulderFlex) : point;
        const wDist = smoothstep(1.94, 1.68, point[1]);
        if (wDist > 0) p = transformElbowPoint(p, wDist, elbow);
        transformed = p;
        break;
      }
      case "arm-triceps": {
        const wProx = smoothstep(0.50, 0.43, point[0]) * smoothstep(2.42, 2.58, point[1]);
        let p: Vec3 = wProx > 0 ? inverseGlenohumeralPoint(point, wProx, shoulderAbd, shoulderFlex) : point;
        const wDist = smoothstep(1.92, 1.76, point[1]);
        if (wDist > 0) p = transformElbowPoint(p, wDist, elbow);
        transformed = p;
        break;
      }
      case "forearm-elbow-proximal":
      case "forearm-wrist-distal": {
        let p: Vec3 = point;
        if (kind === "forearm-elbow-proximal") {
          const wProx = proximalElbowWeightFor(entry.structure.id, point[1]);
          if (wProx > 0) p = inverseElbowPoint(point, wProx, elbow);
        }
        const wWrist = smoothstep(1.14, 0.96, point[1]);
        if (wWrist > 0) p = rotatePointAroundX(p, LEFT_JOINT_PIVOTS.wrist, -(angles.wrist * Math.PI / 180) * wWrist);
        transformed = p;
        break;
      }
      case "neck-scm":
        transformed = rotatePointAroundY(point, LEFT_JOINT_PIVOTS.neck, (angles.neck * Math.PI / 180) * smoothstep(2.74, 3.08, point[1]));
        break;
      default:
        transformed = rotatePointAroundX(point, LEFT_JOINT_PIVOTS.ankle, ankleRad * smoothstep(0.55, 0.98, longitudinal));
        break;
    }

    let x = transformed[0];
    let z = transformed[2];
    if (isBiceps) {
      const belly = Math.sin(smoothstep(1.88, 2.40, point[1]) * Math.PI);
      const flexFactor = Math.min(Math.max(elbow, 0) / 120, 1);
      const bulge = 1 + 0.08 * belly * flexFactor;
      x = deformation.centerX + (x - deformation.centerX) * bulge;
      z = deformation.centerZ + (z - deformation.centerZ) * bulge + 0.012 * belly * flexFactor;
    }
    positions[index] = x;
    positions[index + 1] = transformed[1];
    positions[index + 2] = z;
  }
  finishDeformation(entry, deformation);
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
    for (const entry of prepared.entries) applyMuscleDeformation(entry, angles);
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

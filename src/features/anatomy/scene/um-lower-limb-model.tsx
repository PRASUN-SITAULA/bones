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
  LEFT_JOINT_PIVOTS,
  rotatePointAroundX,
  segmentForStructureId,
  segmentRootFor,
  smoothstep,
  transformKneePoint,
  transformPatellaPoint,
  type JointId,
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

type UmDeformationKind = "knee-ligament" | "quadriceps-tendon" | "patellar-ligament" | "achilles";

interface DeformationData {
  kind: UmDeformationKind;
  attribute: THREE.BufferAttribute;
  basePositions: Float32Array;
  minY: number;
  maxY: number;
  lastAngle: number;
}

interface UmMeshEntry extends RealMeshEntry {
  deformation?: DeformationData;
}

interface PreparedUmModel {
  roots: KinematicSegmentRoots;
  entries: UmMeshEntry[];
}

function deformationKindFor(structureId: string): UmDeformationKind | null {
  const parsed = parseSidedId(structureId);
  if (parsed.side !== "left") return null;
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

function prepareUmScene(sourceScene: THREE.Group): PreparedUmModel {
  const clonedScene = sourceScene.clone(true);
  const roots = createSegmentRoots();
  const entries: UmMeshEntry[] = [];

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
      const material = createConnectiveTissueMaterial(structure.type === "ligament" ? "ligament" : "tendon");
      object.material = material;
      const entry: UmMeshEntry = {
        mesh: object,
        material,
        structure,
        naturalBaseColor: structure.type === "ligament" ? LIGAMENT_NATURAL_BASE_COLOR : TENDON_NATURAL_BASE_COLOR,
      };

      if (deformationKind) {
        object.geometry = object.geometry.clone();
        const attribute = object.geometry.getAttribute("position");
        if (attribute instanceof THREE.BufferAttribute && attribute.array instanceof Float32Array) {
          const basePositions = new Float32Array(attribute.array);
          let minY = Number.POSITIVE_INFINITY;
          let maxY = Number.NEGATIVE_INFINITY;
          for (let index = 1; index < basePositions.length; index += 3) {
            minY = Math.min(minY, basePositions[index]);
            maxY = Math.max(maxY, basePositions[index]);
          }
          entry.deformation = {
            kind: deformationKind,
            attribute,
            basePositions,
            minY,
            maxY,
            lastAngle: Number.NaN,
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

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function applyUmDeformation(entry: UmMeshEntry, angles: Record<JointId, number>) {
  const deformation = entry.deformation;
  if (!deformation) return;
  const angle = deformation.kind === "achilles" ? angles.ankle : angles.knee;
  if (Math.abs(angle - deformation.lastAngle) < 0.01) return;
  deformation.lastAngle = angle;

  const positions = deformation.attribute.array;
  if (!(positions instanceof Float32Array)) return;
  const base = deformation.basePositions;

  for (let index = 0; index < base.length; index += 3) {
    const point: Vec3 = [base[index], base[index + 1], base[index + 2]];
    const longitudinal = longitudinalFor(deformation, point[1]);
    let transformed: Vec3 = point;
    if (deformation.kind === "knee-ligament") {
      const axis = KNEE_LIGAMENT_AXES[entry.structure.id];
      const t = axis ? axisProgress(point, axis.from, axis.to) : longitudinal;
      transformed = transformKneePoint(point, smoothstep(0.08, 0.92, t), angle);
    } else if (deformation.kind === "quadriceps-tendon") {
      transformed = transformPatellaPoint(point, smoothstep(-0.02, -0.24, point[1]), angle);
    } else if (deformation.kind === "patellar-ligament") {
      const patellaPosition = transformPatellaPoint(point, 1, angle);
      const tibiaPosition = transformKneePoint(point, 1, angle);
      transformed = lerpVec3(patellaPosition, tibiaPosition, smoothstep(-0.348, -0.455, point[1]));
    } else {
      transformed = rotatePointAroundX(
        point,
        LEFT_JOINT_PIVOTS.ankle,
        (angle * Math.PI / 180) * smoothstep(0.08, 0.92, longitudinal),
      );
    }
    positions[index] = transformed[0];
    positions[index + 1] = transformed[1];
    positions[index + 2] = transformed[2];
  }
  deformation.attribute.needsUpdate = true;
  entry.mesh.geometry.computeVertexNormals();
  (entry.mesh.geometry as THREE.BufferGeometry & { boundsTree?: { refit: () => void } }).boundsTree?.refit();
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
    applyJointGroupTransforms(prepared.roots, angles);
    for (const entry of prepared.entries) applyUmDeformation(entry, angles);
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

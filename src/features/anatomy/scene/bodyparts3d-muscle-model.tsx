import { Component, Suspense, useEffect, useMemo, type ReactNode } from "react";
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
  LEFT_JOINT_PIVOTS,
  rotatePointAroundX,
  rotatePointAroundZ,
  segmentForStructureId,
  segmentRootFor,
  smoothstep,
  transformKneePoint,
  type KinematicSegmentRoots,
} from "@/features/anatomy/scene/joint-kinematics";
import {
  anatomyIdFromObject,
  type RealMeshEntry,
} from "@/features/anatomy/scene/real-mesh-utils";
import { resolveJointAngles } from "@/features/anatomy/stores/movement-runtime";
import { useRealMeshPresentation } from "@/features/anatomy/scene/use-real-mesh-presentation";
import { parseSidedId } from "@/features/anatomy/scene/visual-specs";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { JointId } from "@/features/anatomy/scene/joint-kinematics";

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

type MuscleDeformationKind = "knee" | "elbow" | "shoulder" | "ankle";

interface DeformationData {
  kind: MuscleDeformationKind;
  attribute: THREE.BufferAttribute;
  basePositions: Float32Array;
  centerX: number;
  centerZ: number;
  minY: number;
  maxY: number;
  lastAngle: number;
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
  if (parsed.side !== "left") return null;
  if (parsed.baseId === "hamstring-tendons" || parsed.baseId === "gastrocnemius") return "knee";
  if (parsed.baseId === "biceps-muscle" || parsed.baseId === "triceps-brachii") return "elbow";
  if (parsed.baseId === "deltoid") return "shoulder";
  if (parsed.baseId === "soleus" || parsed.baseId === "tibialis-anterior") return "ankle";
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

function finishDeformation(entry: BodyPartsMuscleMeshEntry, deformation: DeformationData) {
  deformation.attribute.needsUpdate = true;
  entry.mesh.geometry.computeVertexNormals();
  (entry.mesh.geometry as THREE.BufferGeometry & { boundsTree?: { refit: () => void } }).boundsTree?.refit();
}

function applyMuscleDeformation(
  entry: BodyPartsMuscleMeshEntry,
  angles: Record<JointId, number>,
) {
  const deformation = entry.deformation;
  if (!deformation) return;
  const angle = angles[deformation.kind];
  if (Math.abs(angle - deformation.lastAngle) < 0.01) return;
  deformation.lastAngle = angle;

  const positions = deformation.attribute.array;
  if (!(positions instanceof Float32Array)) return;
  const base = deformation.basePositions;
  const isBiceps = entry.structure.id.startsWith("biceps-muscle-");

  for (let index = 0; index < base.length; index += 3) {
    const point: [number, number, number] = [base[index], base[index + 1], base[index + 2]];
    const longitudinal = longitudinalFor(deformation, point[1]);
    let transformed = point;
    if (deformation.kind === "knee") {
      transformed = transformKneePoint(point, smoothstep(0.08, 0.92, longitudinal), angle);
    } else if (deformation.kind === "elbow") {
      transformed = rotatePointAroundX(point, LEFT_JOINT_PIVOTS.elbow, -(angle * Math.PI / 180) * smoothstep(0.25, 0.95, longitudinal));
    } else if (deformation.kind === "shoulder") {
      transformed = rotatePointAroundZ(point, LEFT_JOINT_PIVOTS.shoulder, (angle * Math.PI / 180) * smoothstep(0.15, 0.92, longitudinal));
    } else {
      transformed = rotatePointAroundX(point, LEFT_JOINT_PIVOTS.ankle, (angle * Math.PI / 180) * smoothstep(0.55, 0.98, longitudinal));
    }

    let x = transformed[0];
    let z = transformed[2];
    if (isBiceps) {
      const bulge = 1 + 0.06 * Math.sin(longitudinal * Math.PI) * Math.min(Math.max(angle, 0) / 120, 1);
      x = deformation.centerX + (x - deformation.centerX) * bulge;
      z = deformation.centerZ + (z - deformation.centerZ) * bulge;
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

  useFrame(() => {
    const angles = resolveJointAngles(useAnatomyViewerStore.getState());
    applyJointGroupTransforms(prepared.roots, angles);
    for (const entry of prepared.entries) applyMuscleDeformation(entry, angles);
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
        <primitive object={prepared.roots.shoulderPivot} {...interactionProps} />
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

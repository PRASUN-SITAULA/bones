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

interface DeformationData {
  attribute: THREE.BufferAttribute;
  basePositions: Float32Array;
  minY: number;
  maxY: number;
  lastAngle: number;
}

interface HraMeshEntry extends RealMeshEntry {
  deformation?: DeformationData;
}

interface PreparedHraModel {
  roots: KinematicSegmentRoots;
  entries: HraMeshEntry[];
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
  return parsed.side === "left" && ["acl", "pcl", "mcl", "lcl", "patellar-ligament"].includes(parsed.baseId);
}

function prepareHraScene(sourceScene: THREE.Group, excludeStructuresReplacedByUm: boolean): PreparedHraModel {
  const clonedScene = sourceScene.clone(true);
  const roots = createSegmentRoots();
  const entries: HraMeshEntry[] = [];

  for (const child of [...clonedScene.children]) {
    const anatomyId = anatomyIdFromObject(child);
    if (excludeStructuresReplacedByUm && anatomyId && HRA_STRUCTURES_REPLACED_BY_UM.has(anatomyId)) continue;
    const structure = anatomyId ? structureById.get(anatomyId) : undefined;
    const segment = anatomyId ? segmentForStructureId(anatomyId) : "static";
    const deformable = anatomyId ? isDeformableKneeLigament(anatomyId) : false;
    segmentRootFor(roots, segment).add(child);

    child.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !structure) return;
      object.castShadow = true;
      object.receiveShadow = true;
      ensureFloatNormals(object);
      const material = new THREE.MeshStandardMaterial({
        roughness: 0.54,
        metalness: 0.02,
      });
      object.material = material;
      const entry: HraMeshEntry = { mesh: object, material, structure };

      if (deformable) {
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

function applyKneeDeformation(entry: HraMeshEntry, angles: Record<JointId, number>) {
  const kneeAngle = angles.knee;
  const deformation = entry.deformation;
  if (!deformation) return;
  if (Math.abs(kneeAngle - deformation.lastAngle) < 0.01) return;
  deformation.lastAngle = kneeAngle;

  const positions = deformation.attribute.array;
  if (!(positions instanceof Float32Array)) return;
  const base = deformation.basePositions;
  const yRange = Math.max(deformation.maxY - deformation.minY, 0.0001);

  for (let index = 0; index < base.length; index += 3) {
    const point: [number, number, number] = [base[index], base[index + 1], base[index + 2]];
    const longitudinal = Math.max(0, Math.min(1, (deformation.maxY - point[1]) / yRange));
    let transformed = transformKneePoint(point, smoothstep(0.08, 0.92, longitudinal), kneeAngle);
    if (entry.structure.id === "patellar-ligament-left") {
      const weight = smoothstep(0.08, 0.92, longitudinal);
      const patellaPosition = transformPatellaPoint(point, 1, kneeAngle);
      const tibiaPosition = transformKneePoint(point, 1, kneeAngle);
      transformed = [
        patellaPosition[0] + (tibiaPosition[0] - patellaPosition[0]) * weight,
        patellaPosition[1] + (tibiaPosition[1] - patellaPosition[1]) * weight,
        patellaPosition[2] + (tibiaPosition[2] - patellaPosition[2]) * weight,
      ];
    }
    positions[index] = transformed[0];
    positions[index + 1] = transformed[1];
    positions[index + 2] = transformed[2];
  }
  deformation.attribute.needsUpdate = true;
  entry.mesh.geometry.computeVertexNormals();
  (entry.mesh.geometry as THREE.BufferGeometry & { boundsTree?: { refit: () => void } }).boundsTree?.refit();
}

function applyMeniscusGlide(entries: HraMeshEntry[], rollbackZ: number) {
  for (const entry of entries) {
    if (entry.structure.id === "meniscus-left") entry.mesh.position.z = rollbackZ;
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
    applyJointGroupTransforms(prepared.roots, angles);
    const meniscusRollbackZ = computeKneeKinematics(angles.knee).meniscusRollbackZ;
    for (const entry of prepared.entries) applyKneeDeformation(entry, angles);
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

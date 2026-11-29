import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Bvh, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { HRA_LIGAMENTS_URL } from "@/features/anatomy/data/bodyparts3d-asset";
import { structureById } from "@/features/anatomy/data/mock-structures";
import {
  anatomyIdFromObject,
  type RealMeshEntry,
} from "@/features/anatomy/scene/real-mesh-utils";
import { resolveMovementAngle } from "@/features/anatomy/stores/movement-runtime";
import { useRealMeshPresentation } from "@/features/anatomy/scene/use-real-mesh-presentation";
import { kneePivotForSide } from "@/features/anatomy/scene/dynamic-connectors";
import { parseSidedId } from "@/features/anatomy/scene/visual-specs";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { StructureSide } from "@/features/anatomy/types/anatomy";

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
  pivot: [number, number, number];
  side: StructureSide;
  lastAngle: number;
}

interface HraMeshEntry extends RealMeshEntry {
  deformation?: DeformationData;
}

interface PreparedHraModel {
  staticRoot: THREE.Group;
  movingLeftRoot: THREE.Group;
  movingRightRoot: THREE.Group;
  entries: HraMeshEntry[];
}

const RIGID_MOVING_BASE_IDS = new Set(["patellar-ligament", "meniscus"]);
const DEFORMABLE_BASE_IDS = new Set(["acl", "pcl", "mcl", "lcl"]);

function rigidMovingSideFor(structureId: string): StructureSide | null {
  const parsed = parseSidedId(structureId);
  if (!parsed.side || !RIGID_MOVING_BASE_IDS.has(parsed.baseId)) return null;
  return parsed.side;
}

function deformableSideFor(structureId: string): StructureSide | null {
  const parsed = parseSidedId(structureId);
  if (!parsed.side || !DEFORMABLE_BASE_IDS.has(parsed.baseId)) return null;
  return parsed.side;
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

function prepareHraScene(sourceScene: THREE.Group, excludeStructuresReplacedByUm: boolean): PreparedHraModel {
  const clonedScene = sourceScene.clone(true);
  const staticRoot = new THREE.Group();
  const movingLeftRoot = new THREE.Group();
  const movingRightRoot = new THREE.Group();
  const entries: HraMeshEntry[] = [];

  for (const child of [...clonedScene.children]) {
    const anatomyId = anatomyIdFromObject(child);
    if (excludeStructuresReplacedByUm && anatomyId && HRA_STRUCTURES_REPLACED_BY_UM.has(anatomyId)) continue;
    const structure = anatomyId ? structureById.get(anatomyId) : undefined;
    const movingSide = anatomyId ? rigidMovingSideFor(anatomyId) : null;
    const deformableSide = anatomyId ? deformableSideFor(anatomyId) : null;
    if (movingSide === "left") movingLeftRoot.add(child);
    else if (movingSide === "right") movingRightRoot.add(child);
    else staticRoot.add(child);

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

      if (deformableSide) {
        object.geometry = object.geometry.clone();
        const attribute = object.geometry.getAttribute("position") as THREE.BufferAttribute;
        const basePositions = new Float32Array(attribute.array as ArrayLike<number>);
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
          pivot: kneePivotForSide(deformableSide),
          side: deformableSide,
          lastAngle: Number.NaN,
        };
      }
      entries.push(entry);
    });
  }

  return { staticRoot, movingLeftRoot, movingRightRoot, entries };
}

function applyKneeDeformation(entry: HraMeshEntry, movementAngle: number) {
  const deformation = entry.deformation;
  if (!deformation) return;
  const angle = deformation.side === "left" ? movementAngle : 0;
  if (Math.abs(angle - deformation.lastAngle) < 0.01) return;
  deformation.lastAngle = angle;

  const positions = deformation.attribute.array as Float32Array;
  const base = deformation.basePositions;
  const angleScale = (angle * Math.PI) / 180;
  const yRange = Math.max(deformation.maxY - deformation.minY, 0.0001);
  const [, pivotY, pivotZ] = deformation.pivot;

  for (let index = 0; index < base.length; index += 3) {
    const x = base[index];
    const y = base[index + 1];
    const z = base[index + 2];
    const linear = Math.max(0, Math.min(1, (deformation.maxY - y) / yRange));
    const weight = linear * linear * (3 - 2 * linear);
    const theta = angleScale * weight;
    const cosine = Math.cos(theta);
    const sine = Math.sin(theta);
    const relativeY = y - pivotY;
    const relativeZ = z - pivotZ;
    positions[index] = x;
    positions[index + 1] = pivotY + relativeY * cosine - relativeZ * sine;
    positions[index + 2] = pivotZ + relativeY * sine + relativeZ * cosine;
  }
  deformation.attribute.needsUpdate = true;
  entry.mesh.geometry.computeVertexNormals();
  (entry.mesh.geometry as THREE.BufferGeometry & { boundsTree?: { refit: () => void } }).boundsTree?.refit();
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
  const leftPivot = kneePivotForSide("left");
  const rightPivot = kneePivotForSide("right");
  const movingLeftRef = useRef<THREE.Group>(null);

  useEffect(() => {
    onReady(true);
  }, [onReady]);

  useRealMeshPresentation(prepared.entries);

  useFrame(() => {
    const angle = resolveMovementAngle(useAnatomyViewerStore.getState());
    if (movingLeftRef.current) movingLeftRef.current.rotation.x = (angle * Math.PI) / 180;
    for (const entry of prepared.entries) applyKneeDeformation(entry, angle);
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

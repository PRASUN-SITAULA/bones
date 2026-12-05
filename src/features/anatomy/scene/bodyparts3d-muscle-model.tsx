import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Bvh, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { BODYPARTS3D_MUSCLES_URL } from "@/features/anatomy/data/bodyparts3d-asset";
import { structureById } from "@/features/anatomy/data/mock-structures";
import { createConnectiveTissueMaterial, TENDON_NATURAL_BASE_COLOR } from "@/features/anatomy/scene/connective-tissue-material";
import { createMuscleTissueMaterial, MUSCLE_NATURAL_BASE_COLOR } from "@/features/anatomy/scene/muscle-tissue-material";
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
  positions: Float32Array;
  basePositions: Float32Array;
  centerX: number;
  minY: number;
  maxY: number;
  pivot: [number, number, number];
  side: StructureSide;
  lastAngle: number;
}

interface BodyPartsMuscleMeshEntry extends RealMeshEntry {
  deformation?: DeformationData;
}

interface PreparedBodyPartsMuscleModel {
  staticRoot: THREE.Group;
  movingLeftRoot: THREE.Group;
  movingRightRoot: THREE.Group;
  entries: BodyPartsMuscleMeshEntry[];
}

const RIGID_MOVING_BASE_IDS = new Set(["gastrocnemius", "soleus", "tibialis-anterior", "abductor-hallucis", "flexor-digitorum-brevis", "abductor-digiti-minimi-foot", "hallucis-deep-muscles", "foot-lumbricals-interossei"]);
const DEFORMABLE_BASE_IDS = new Set(["hamstring-tendons"]);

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

function smoothstep(edge0: number, edge1: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function prepareBodyPartsMuscleScene(sourceScene: THREE.Group): PreparedBodyPartsMuscleModel {
  const clonedScene = sourceScene.clone(true);
  const staticRoot = new THREE.Group();
  const movingLeftRoot = new THREE.Group();
  const movingRightRoot = new THREE.Group();
  const entries: BodyPartsMuscleMeshEntry[] = [];

  for (const child of [...clonedScene.children]) {
    const anatomyId = anatomyIdFromObject(child);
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
      const material = structure.type === "muscle" ? createMuscleTissueMaterial() : createConnectiveTissueMaterial();
      object.material = material;
      const entry: BodyPartsMuscleMeshEntry = {
        mesh: object,
        material,
        structure,
        naturalBaseColor: structure.type === "muscle" ? MUSCLE_NATURAL_BASE_COLOR : TENDON_NATURAL_BASE_COLOR,
      };

      if (deformableSide) {
        object.geometry = object.geometry.clone();
        const attribute = object.geometry.getAttribute("position");
        if (!(attribute instanceof THREE.BufferAttribute) || !(attribute.array instanceof Float32Array)) {
          entries.push(entry);
          return;
        }
        const positions = attribute.array;
        const basePositions = new Float32Array(positions);
        let minY = Number.POSITIVE_INFINITY;
        let maxY = Number.NEGATIVE_INFINITY;
        let xTotal = 0;
        let xCount = 0;
        for (let index = 0; index < basePositions.length; index += 3) {
          minY = Math.min(minY, basePositions[index + 1]);
          maxY = Math.max(maxY, basePositions[index + 1]);
          xTotal += basePositions[index];
          xCount += 1;
        }
        entry.deformation = {
          attribute,
          positions,
          basePositions,
          centerX: xTotal / Math.max(xCount, 1),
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

function applyAttachmentAwareKneeDeformation(entry: BodyPartsMuscleMeshEntry, movementAngle: number) {
  const deformation = entry.deformation;
  if (!deformation) return;
  const angle = deformation.side === "left" ? movementAngle : 0;
  if (Math.abs(angle - deformation.lastAngle) < 0.01) return;
  deformation.lastAngle = angle;

  const positions = deformation.positions;
  const base = deformation.basePositions;
  const angleScale = (angle * Math.PI) / 180;
  const yRange = Math.max(deformation.maxY - deformation.minY, 0.0001);
  const [, pivotY, pivotZ] = deformation.pivot;

  for (let index = 0; index < base.length; index += 3) {
    const x = base[index];
    const y = base[index + 1];
    const z = base[index + 2];
    const longitudinal = Math.max(0, Math.min(1, (deformation.maxY - y) / yRange));
    const attachmentWeight = smoothstep(0.08, 0.92, longitudinal);
    const theta = angleScale * attachmentWeight;
    const cosine = Math.cos(theta);
    const sine = Math.sin(theta);
    const relativeY = y - pivotY;
    const relativeZ = z - pivotZ;
    const tension = Math.sin(longitudinal * Math.PI) * Math.min(angle / 120, 1);
    const crossSectionScale = 1 - tension * 0.045;

    positions[index] = deformation.centerX + (x - deformation.centerX) * crossSectionScale;
    positions[index + 1] = pivotY + relativeY * cosine - relativeZ * sine;
    positions[index + 2] = pivotZ + relativeY * sine + relativeZ * cosine;
  }
  deformation.attribute.needsUpdate = true;
  entry.mesh.geometry.computeVertexNormals();
  (entry.mesh.geometry as THREE.BufferGeometry & { boundsTree?: { refit: () => void } }).boundsTree?.refit();
}

export function BodyParts3DMuscleModel({ onReady }: { onReady: (loaded: boolean) => void }) {
  const gltf = useGLTF(BODYPARTS3D_MUSCLES_URL);
  const prepared = useMemo(() => prepareBodyPartsMuscleScene(gltf.scene), [gltf.scene]);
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
    for (const entry of prepared.entries) applyAttachmentAwareKneeDeformation(entry, angle);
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

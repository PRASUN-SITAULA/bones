import { useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ANATOMICAL_STRUCTURES } from "@/features/anatomy/data/mock-structures";
import { kneePivotForSide } from "@/features/anatomy/scene/dynamic-connectors";
import {
  isBodyParts3DMuscleStructure,
  isHraKneeStructure,
  isRealBoneStructure,
  isUmLowerLimbStructure,
} from "@/features/anatomy/data/bodyparts3d-asset";
import { BodyParts3DModelWithFallback } from "@/features/anatomy/scene/bodyparts3d-model";
import { BodyParts3DMuscleModelWithFallback } from "@/features/anatomy/scene/bodyparts3d-muscle-model";
import { SchematicTrunkMuscles } from "@/features/anatomy/scene/schematic-trunk-muscles";
import { DynamicConnectorMesh } from "@/features/anatomy/scene/dynamic-connector-mesh";
import { HraKneeLigamentModelWithFallback } from "@/features/anatomy/scene/hra-ligament-model";
import { UmLowerLimbModelWithFallback } from "@/features/anatomy/scene/um-lower-limb-model";
import { StructureMesh } from "@/features/anatomy/scene/structure-mesh";
import { connectorSpecFor } from "@/features/anatomy/scene/dynamic-connectors";
import { movementRuntime, resolveMovementAngle } from "@/features/anatomy/stores/movement-runtime";
import { KNEE_MOVING_BASE_IDS, parseSidedId } from "@/features/anatomy/scene/visual-specs";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { AnatomicalStructure, StructureSide } from "@/features/anatomy/types/anatomy";

function isMovingStructure(structure: AnatomicalStructure, side: StructureSide) {
  const parsed = parseSidedId(structure.id);
  return parsed.side === side && KNEE_MOVING_BASE_IDS.has(parsed.baseId);
}

function MovingLowerLeg({
  side,
  excludeBodyPartsMuscles,
  excludeHraKnee,
  excludeUmLowerLimb,
}: {
  side: StructureSide;
  excludeBodyPartsMuscles: boolean;
  excludeHraKnee: boolean;
  excludeUmLowerLimb: boolean;
}) {
  const pivot = kneePivotForSide(side);
  const groupRef = useRef<THREE.Group>(null);
  const movingStructures = ANATOMICAL_STRUCTURES.filter(
    (structure) => isMovingStructure(structure, side)
      && !isRealBoneStructure(structure)
      && !(excludeBodyPartsMuscles && isBodyParts3DMuscleStructure(structure))
      && !(excludeHraKnee && isHraKneeStructure(structure))
      && !(excludeUmLowerLimb && isUmLowerLimbStructure(structure)),
  );

  useFrame(() => {
    if (!groupRef.current) return;
    const angle = side === "left" ? resolveMovementAngle(useAnatomyViewerStore.getState()) : 0;
    groupRef.current.rotation.x = (angle * Math.PI) / 180;
  });

  return (
    <group ref={groupRef} position={pivot}>
      <group position={[-pivot[0], -pivot[1], -pivot[2]]}>
        {movingStructures.map((structure) => (
          <StructureMesh key={structure.id} structure={structure} />
        ))}
      </group>
    </group>
  );
}

function MovementAnimator() {
  const directionRef = useRef(1);
  const wasPlayingRef = useRef(false);
  const syncElapsedRef = useRef(0);
  const invalidate = useThree((state) => state.invalidate);

  useFrame((_, delta) => {
    const state = useAnatomyViewerStore.getState();
    if (!state.movementPlaying) {
      wasPlayingRef.current = false;
      return;
    }

    if (!wasPlayingRef.current) {
      movementRuntime.angle = state.movementAngle;
      wasPlayingRef.current = true;
      syncElapsedRef.current = 0;
    }

    const next = movementRuntime.angle + directionRef.current * delta * 48;
    if (next >= 120) directionRef.current = -1;
    if (next <= 0) directionRef.current = 1;
    movementRuntime.angle = Math.max(0, Math.min(120, next));

    invalidate();
    syncElapsedRef.current += delta;
    if (syncElapsedRef.current >= 0.1) {
      useAnatomyViewerStore.setState({ movementAngle: movementRuntime.angle });
      syncElapsedRef.current = 0;
    }
  });
  return null;
}

function ProceduralBoneFallback() {
  const boneStructures = ANATOMICAL_STRUCTURES.filter(isRealBoneStructure);
  return (
    <group>
      {boneStructures.map((structure) => (
        <StructureMesh key={structure.id} structure={structure} />
      ))}
    </group>
  );
}

export function SkeletonModel() {
  const [hraKneeLoaded, setHraKneeLoaded] = useState(false);
  const [umLowerLimbLoaded, setUmLowerLimbLoaded] = useState(false);
  const [bp3dMusclesLoaded, setBp3dMusclesLoaded] = useState(false);
  const dynamicConnectorStructures = ANATOMICAL_STRUCTURES.filter((structure) => {
    if (!connectorSpecFor(structure.id)) return false;
    if (bp3dMusclesLoaded && isBodyParts3DMuscleStructure(structure)) return false;
    if (umLowerLimbLoaded && isUmLowerLimbStructure(structure)) return false;
    if (!hraKneeLoaded) return true;
    const parsed = parseSidedId(structure.id);
    return !isHraKneeStructure(structure) && parsed.baseId !== "patellar-tendon";
  });
  const dynamicIds = new Set(dynamicConnectorStructures.map((structure) => structure.id));
  const staticStructures = ANATOMICAL_STRUCTURES.filter((structure) => {
    const parsed = parseSidedId(structure.id);
    return !dynamicIds.has(structure.id)
      && !isRealBoneStructure(structure)
      && !(hraKneeLoaded && isHraKneeStructure(structure))
      && !(umLowerLimbLoaded && isUmLowerLimbStructure(structure))
      && !(bp3dMusclesLoaded && isBodyParts3DMuscleStructure(structure))
      && !(parsed.side && KNEE_MOVING_BASE_IDS.has(parsed.baseId))
      && parsed.baseId !== "rectus-abdominis"
      && parsed.baseId !== "latissimus-dorsi";
  });

  return (
    <group>
      <MovementAnimator />
      <BodyParts3DModelWithFallback fallback={<ProceduralBoneFallback />} />
      <HraKneeLigamentModelWithFallback
        onReady={setHraKneeLoaded}
        excludeStructuresReplacedByUm={umLowerLimbLoaded}
      />
      <UmLowerLimbModelWithFallback onReady={setUmLowerLimbLoaded} />
      <BodyParts3DMuscleModelWithFallback onReady={setBp3dMusclesLoaded} />
      <SchematicTrunkMuscles />
      {staticStructures.map((structure) => (
        <StructureMesh key={structure.id} structure={structure} />
      ))}
      <MovingLowerLeg
        side="left"
        excludeBodyPartsMuscles={bp3dMusclesLoaded}
        excludeHraKnee={hraKneeLoaded}
        excludeUmLowerLimb={umLowerLimbLoaded}
      />
      <MovingLowerLeg
        side="right"
        excludeBodyPartsMuscles={bp3dMusclesLoaded}
        excludeHraKnee={hraKneeLoaded}
        excludeUmLowerLimb={umLowerLimbLoaded}
      />
      {dynamicConnectorStructures.map((structure) => {
        const parsed = parseSidedId(structure.id);
        const side = parsed.side ?? "left";
        return (
          <DynamicConnectorContainer key={structure.id} structure={structure} side={side} />
        );
      })}
    </group>
  );
}

function DynamicConnectorContainer({
  structure,
  side,
}: {
  structure: AnatomicalStructure;
  side: StructureSide;
}) {
  return <DynamicConnectorMesh structure={structure} pivot={kneePivotForSide(side)} />;
}

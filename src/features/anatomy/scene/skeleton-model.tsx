import { useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { ANATOMICAL_STRUCTURES } from "@/features/anatomy/data/mock-structures";
import { JOINT_MOVEMENTS } from "@/features/anatomy/data/mock-movements";
import {
  isBodyParts3DMuscleStructure,
  isHraKneeStructure,
  isRealBoneStructure,
  isUmLowerLimbStructure,
} from "@/features/anatomy/data/bodyparts3d-asset";
import { ArticulatedLimbGroups } from "@/features/anatomy/scene/articulated-limb-groups";
import { BodyParts3DModelWithFallback } from "@/features/anatomy/scene/bodyparts3d-model";
import { BodyParts3DMuscleModelWithFallback } from "@/features/anatomy/scene/bodyparts3d-muscle-model";
import { BodyParts3DVesselModelWithFallback } from "@/features/anatomy/scene/bodyparts3d-vessel-model";
import { SchematicJointLigaments, SCHEMATIC_JOINT_LIGAMENT_BASE_IDS } from "@/features/anatomy/scene/schematic-joint-ligaments";
import { SchematicTrunkMuscles } from "@/features/anatomy/scene/schematic-trunk-muscles";
import { DynamicConnectorMesh } from "@/features/anatomy/scene/dynamic-connector-mesh";
import { HraKneeLigamentModelWithFallback } from "@/features/anatomy/scene/hra-ligament-model";
import { segmentForStructureId, type KinematicSegment } from "@/features/anatomy/scene/joint-kinematics";
import { UmLowerLimbModelWithFallback } from "@/features/anatomy/scene/um-lower-limb-model";
import { StructureMesh } from "@/features/anatomy/scene/structure-mesh";
import { connectorSpecFor } from "@/features/anatomy/scene/dynamic-connectors";
import { movementRuntime } from "@/features/anatomy/stores/movement-runtime";
import { parseSidedId } from "@/features/anatomy/scene/visual-specs";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { AnatomicalStructure } from "@/features/anatomy/types/anatomy";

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
      movementRuntime.angles = { ...state.jointAngles };
      movementRuntime.angle = state.jointAngles[state.activeJoint];
      wasPlayingRef.current = true;
      syncElapsedRef.current = 0;
    }

    const movement = JOINT_MOVEMENTS[state.activeJoint];
    const current = movementRuntime.angles[state.activeJoint];
    const next = current + directionRef.current * delta * 48;
    if (next >= movement.maxAngle) directionRef.current = -1;
    if (next <= movement.minAngle) directionRef.current = 1;
    const clamped = Math.max(movement.minAngle, Math.min(movement.maxAngle, next));
    movementRuntime.angles[state.activeJoint] = clamped;
    movementRuntime.angle = clamped;

    invalidate();
    syncElapsedRef.current += delta;
    if (syncElapsedRef.current >= 0.1) {
      const latest = useAnatomyViewerStore.getState();
      useAnatomyViewerStore.setState({
        jointAngles: { ...latest.jointAngles, [latest.activeJoint]: clamped },
        movementAngle: clamped,
      });
      syncElapsedRef.current = 0;
    }
  });
  return null;
}

function renderStructures(structures: AnatomicalStructure[]) {
  return structures.map((structure) => <StructureMesh key={structure.id} structure={structure} />);
}

export function SkeletonModel() {
  const [hraKneeLoaded, setHraKneeLoaded] = useState(false);
  const [umLowerLimbLoaded, setUmLowerLimbLoaded] = useState(false);
  const [bp3dMusclesLoaded, setBp3dMusclesLoaded] = useState(false);
  const showVessels = useAnatomyViewerStore((state) => state.layerVisibility.vessel);
  const dynamicConnectorStructures = ANATOMICAL_STRUCTURES.filter((structure) => {
    if (!connectorSpecFor(structure.id)) return false;
    if (bp3dMusclesLoaded && isBodyParts3DMuscleStructure(structure)) return false;
    if (umLowerLimbLoaded && isUmLowerLimbStructure(structure)) return false;
    if (!hraKneeLoaded) return true;
    const parsed = parseSidedId(structure.id);
    return !isHraKneeStructure(structure) && parsed.baseId !== "patellar-tendon";
  });
  const dynamicIds = new Set(dynamicConnectorStructures.map((structure) => structure.id));
  const isSchematicAvailable = (structure: AnatomicalStructure) => {
    const parsed = parseSidedId(structure.id);
    return !dynamicIds.has(structure.id)
      && !isRealBoneStructure(structure)
      && !(hraKneeLoaded && isHraKneeStructure(structure))
      && !(umLowerLimbLoaded && isUmLowerLimbStructure(structure))
      && !(bp3dMusclesLoaded && isBodyParts3DMuscleStructure(structure))
      && parsed.baseId !== "rectus-abdominis"
      && parsed.baseId !== "latissimus-dorsi"
      && !SCHEMATIC_JOINT_LIGAMENT_BASE_IDS.has(parsed.baseId);
  };
  const schematicStructures = ANATOMICAL_STRUCTURES.filter(isSchematicAvailable);
  const staticStructures = schematicStructures.filter((structure) => segmentForStructureId(structure.id) === "static");
  const articulatedBySegment: Record<Exclude<KinematicSegment, "static">, AnatomicalStructure[]> = {
    "head-neck": [],
    "left-hand": [],
    "left-clavicle": [],
    "left-scapula": [],
    "left-upper-arm": [],
    "left-forearm": [],
    "left-thigh": [],
    "left-patella": [],
    "left-lower-leg": [],
    "left-foot": [],
    "right-hand": [],
    "right-clavicle": [],
    "right-scapula": [],
    "right-upper-arm": [],
    "right-forearm": [],
    "right-thigh": [],
    "right-patella": [],
    "right-lower-leg": [],
    "right-foot": [],
  };
  for (const structure of schematicStructures) {
    const segment = segmentForStructureId(structure.id);
    if (segment !== "static") articulatedBySegment[segment].push(structure);
  }

  return (
    <group>
      <MovementAnimator />
      <BodyParts3DModelWithFallback />
      <HraKneeLigamentModelWithFallback
        onReady={setHraKneeLoaded}
        excludeStructuresReplacedByUm={umLowerLimbLoaded}
      />
      <UmLowerLimbModelWithFallback onReady={setUmLowerLimbLoaded} />
      <BodyParts3DMuscleModelWithFallback onReady={setBp3dMusclesLoaded} />
      {showVessels ? <BodyParts3DVesselModelWithFallback onReady={() => undefined} /> : null}
      <SchematicTrunkMuscles />
      <SchematicJointLigaments />
      {renderStructures(staticStructures)}
      <ArticulatedLimbGroups
        headNeck={renderStructures(articulatedBySegment["head-neck"])}
        hand={renderStructures(articulatedBySegment["left-hand"])}
        clavicle={renderStructures(articulatedBySegment["left-clavicle"])}
        scapula={renderStructures(articulatedBySegment["left-scapula"])}
        upperArm={renderStructures(articulatedBySegment["left-upper-arm"])}
        forearm={renderStructures(articulatedBySegment["left-forearm"])}
        thigh={renderStructures(articulatedBySegment["left-thigh"])}
        patella={renderStructures(articulatedBySegment["left-patella"])}
        lowerLeg={renderStructures(articulatedBySegment["left-lower-leg"])}
        foot={renderStructures(articulatedBySegment["left-foot"])}
        rightClavicle={renderStructures(articulatedBySegment["right-clavicle"])}
        rightScapula={renderStructures(articulatedBySegment["right-scapula"])}
        rightUpperArm={renderStructures(articulatedBySegment["right-upper-arm"])}
        rightForearm={renderStructures(articulatedBySegment["right-forearm"])}
        rightHand={renderStructures(articulatedBySegment["right-hand"])}
        rightThigh={renderStructures(articulatedBySegment["right-thigh"])}
        rightPatella={renderStructures(articulatedBySegment["right-patella"])}
        rightLowerLeg={renderStructures(articulatedBySegment["right-lower-leg"])}
        rightFoot={renderStructures(articulatedBySegment["right-foot"])}
      />
      {dynamicConnectorStructures.map((structure) => (
        <DynamicConnectorMesh key={structure.id} structure={structure} />
      ))}
    </group>
  );
}

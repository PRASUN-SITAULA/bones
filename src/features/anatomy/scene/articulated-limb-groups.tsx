import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  applyJointGroupTransforms,
  LEFT_AC_PIVOT,
  LEFT_JOINT_PIVOTS,
  LEFT_SC_PIVOT,
  LEFT_TROCHLEA_CENTER,
} from "@/features/anatomy/scene/joint-kinematics";
import { resolveJointAngles } from "@/features/anatomy/stores/movement-runtime";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { Vec3 } from "@/features/anatomy/types/anatomy";

function negative(value: Vec3): Vec3 {
  return [-value[0], -value[1], -value[2]];
}

function subtract(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function ArticulatedLimbGroups({
  clavicle,
  scapula,
  upperArm,
  forearm,
  thigh,
  patella,
  lowerLeg,
  foot,
}: {
  clavicle?: ReactNode;
  scapula?: ReactNode;
  upperArm?: ReactNode;
  forearm?: ReactNode;
  thigh?: ReactNode;
  patella?: ReactNode;
  lowerLeg?: ReactNode;
  foot?: ReactNode;
}) {
  const clavicleRef = useRef<THREE.Group>(null);
  const scapulaRef = useRef<THREE.Group>(null);
  const shoulderRef = useRef<THREE.Group>(null);
  const elbowRef = useRef<THREE.Group>(null);
  const hipRef = useRef<THREE.Group>(null);
  const patellaRef = useRef<THREE.Group>(null);
  const kneeRef = useRef<THREE.Group>(null);
  const ankleRef = useRef<THREE.Group>(null);
  const shoulder = LEFT_JOINT_PIVOTS.shoulder;
  const elbow = LEFT_JOINT_PIVOTS.elbow;
  const hip = LEFT_JOINT_PIVOTS.hip;
  const knee = LEFT_JOINT_PIVOTS.knee;
  const ankle = LEFT_JOINT_PIVOTS.ankle;

  useFrame(() => {
    const claviclePivot = clavicleRef.current;
    const scapulaPivot = scapulaRef.current;
    const shoulderPivot = shoulderRef.current;
    const elbowPivot = elbowRef.current;
    const hipPivot = hipRef.current;
    const patellaPivot = patellaRef.current;
    const kneePivot = kneeRef.current;
    const anklePivot = ankleRef.current;
    if (!claviclePivot || !scapulaPivot || !shoulderPivot || !elbowPivot || !hipPivot || !patellaPivot || !kneePivot || !anklePivot) return;
    applyJointGroupTransforms(
      { claviclePivot, scapulaPivot, shoulderPivot, elbowPivot, hipPivot, patellaPivot, kneePivot, anklePivot },
      resolveJointAngles(useAnatomyViewerStore.getState()),
    );
  });

  return (
    <>
      <group ref={clavicleRef} position={LEFT_SC_PIVOT} name="left-clavicle-schematic-pivot">
        <group position={negative(LEFT_SC_PIVOT)}>{clavicle}</group>
        <group ref={scapulaRef} position={subtract(LEFT_AC_PIVOT, LEFT_SC_PIVOT)} rotation-order="ZXY">
          <group position={negative(LEFT_AC_PIVOT)}>{scapula}</group>
          <group ref={shoulderRef} position={subtract(shoulder, LEFT_AC_PIVOT)} rotation-order="ZXY" name="left-shoulder-schematic-pivot">
            <group position={negative(shoulder)}>{upperArm}</group>
            <group ref={elbowRef} position={subtract(elbow, shoulder)}>
              <group position={negative(elbow)}>{forearm}</group>
            </group>
          </group>
        </group>
      </group>
      <group ref={hipRef} position={hip} name="left-hip-schematic-pivot">
        <group position={negative(hip)}>{thigh}</group>
        <group ref={patellaRef} position={subtract(LEFT_TROCHLEA_CENTER, hip)}>
          <group position={negative(LEFT_TROCHLEA_CENTER)}>{patella}</group>
        </group>
        <group ref={kneeRef} position={subtract(knee, hip)}>
          <group position={negative(knee)}>{lowerLeg}</group>
          <group ref={ankleRef} position={subtract(ankle, knee)}>
            <group position={negative(ankle)}>{foot}</group>
          </group>
        </group>
      </group>
    </>
  );
}

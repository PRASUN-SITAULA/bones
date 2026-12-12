import * as THREE from "three";
import {
  computeElbowKinematics,
  computeKneeKinematics,
  computeShoulderKinematics,
  LEFT_AC_PIVOT,
  LEFT_JOINT_PIVOTS,
  LEFT_SC_PIVOT,
  LEFT_TROCHLEA_CENTER,
  type JointId,
} from "@/features/anatomy/scene/joint-kinematics";
import type { Vec3 } from "@/features/anatomy/types/anatomy";

export const RIG_BONE = {
  root: 0,
  neck: 1,
  clavicle: 2,
  scapula: 3,
  humerus: 4,
  forearm: 5,
  hand: 6,
  thigh: 7,
  patella: 8,
  lowerLeg: 9,
  foot: 10,
} as const;

export type RigBoneIndex = (typeof RIG_BONE)[keyof typeof RIG_BONE];

export interface AnatomicalRig {
  rootBone: THREE.Bone;
  bones: THREE.Bone[];
  skeleton: THREE.Skeleton;
  lastAngles: number[];
}

function subtractVec3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function namedBone(name: string, position: Vec3) {
  const bone = new THREE.Bone();
  bone.name = name;
  bone.position.set(...position);
  return bone;
}

export function createAnatomicalRig(): AnatomicalRig {
  const shoulder = LEFT_JOINT_PIVOTS.shoulder;
  const elbow = LEFT_JOINT_PIVOTS.elbow;
  const wrist = LEFT_JOINT_PIVOTS.wrist;
  const hip = LEFT_JOINT_PIVOTS.hip;
  const knee = LEFT_JOINT_PIVOTS.knee;
  const ankle = LEFT_JOINT_PIVOTS.ankle;

  const rootBone = namedBone("rig-root", [0, 0, 0]);
  const neck = namedBone("rig-neck", LEFT_JOINT_PIVOTS.neck);
  rootBone.add(neck);
  const clavicle = namedBone("rig-clavicle", LEFT_SC_PIVOT);
  rootBone.add(clavicle);
  const scapula = namedBone("rig-scapula", subtractVec3(LEFT_AC_PIVOT, LEFT_SC_PIVOT));
  scapula.rotation.order = "ZXY";
  clavicle.add(scapula);
  const humerus = namedBone("rig-humerus", subtractVec3(shoulder, LEFT_AC_PIVOT));
  humerus.rotation.order = "ZXY";
  scapula.add(humerus);
  const forearm = namedBone("rig-forearm", subtractVec3(elbow, shoulder));
  humerus.add(forearm);
  const hand = namedBone("rig-hand", subtractVec3(wrist, elbow));
  forearm.add(hand);
  const thigh = namedBone("rig-thigh", hip);
  rootBone.add(thigh);
  const patella = namedBone("rig-patella", subtractVec3(LEFT_TROCHLEA_CENTER, hip));
  thigh.add(patella);
  const lowerLeg = namedBone("rig-lower-leg", subtractVec3(knee, hip));
  thigh.add(lowerLeg);
  const foot = namedBone("rig-foot", subtractVec3(ankle, knee));
  lowerLeg.add(foot);

  const bones = [rootBone, neck, clavicle, scapula, humerus, forearm, hand, thigh, patella, lowerLeg, foot];
  rootBone.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  return { rootBone, bones, skeleton, lastAngles: new Array<number>(9).fill(Number.NaN) };
}

export function applyAnatomicalRigPose(rig: AnatomicalRig, angles: Record<JointId, number>): boolean {
  const keys = [angles.knee, angles.shoulder, angles["shoulder-flexion"], angles.elbow, angles.wrist, angles.hip, angles["hip-abduction"], angles.ankle, angles.neck];
  let changed = false;
  for (let index = 0; index < keys.length; index += 1) {
    if (Number.isNaN(rig.lastAngles[index]) || Math.abs(keys[index] - rig.lastAngles[index]) >= 0.001) {
      changed = true;
    }
    rig.lastAngles[index] = keys[index];
  }
  if (!changed) return false;

  const knee = computeKneeKinematics(angles.knee);
  const shoulder = computeShoulderKinematics(angles.shoulder, angles["shoulder-flexion"]);
  const elbow = computeElbowKinematics(angles.elbow);
  const hip = LEFT_JOINT_PIVOTS.hip;
  const kneePivot = LEFT_JOINT_PIVOTS.knee;
  const bones = rig.bones;

  bones[RIG_BONE.neck].rotation.y = (angles.neck * Math.PI) / 180;
  bones[RIG_BONE.clavicle].rotation.z = shoulder.clavicleElevationRad;
  bones[RIG_BONE.scapula].rotation.order = "ZXY";
  bones[RIG_BONE.scapula].rotation.x = shoulder.scapulaTiltX;
  bones[RIG_BONE.scapula].rotation.z = shoulder.scapulaRelativeZ;
  bones[RIG_BONE.humerus].rotation.order = "ZXY";
  bones[RIG_BONE.humerus].rotation.y = shoulder.humeralExternalRotY;
  bones[RIG_BONE.humerus].rotation.x = shoulder.glenohumeralFlexionRad;
  bones[RIG_BONE.humerus].rotation.z = shoulder.glenohumeralAbductionRad;
  bones[RIG_BONE.forearm].rotation.x = elbow.flexionRad;
  bones[RIG_BONE.forearm].rotation.z = elbow.carryingConvergenceZ;
  bones[RIG_BONE.hand].rotation.x = -(angles.wrist * Math.PI) / 180;
  bones[RIG_BONE.thigh].rotation.x = -(angles.hip * Math.PI) / 180;
  bones[RIG_BONE.thigh].rotation.z = (angles["hip-abduction"] * Math.PI) / 180;
  bones[RIG_BONE.patella].rotation.x = knee.patellaArcRad;
  bones[RIG_BONE.lowerLeg].position.set(
    kneePivot[0] - hip[0],
    kneePivot[1] - hip[1] + knee.rollbackY,
    kneePivot[2] - hip[2] + knee.rollbackZ,
  );
  bones[RIG_BONE.lowerLeg].rotation.x = knee.flexionRad;
  bones[RIG_BONE.lowerLeg].rotation.y = knee.internalRotY;
  bones[RIG_BONE.foot].rotation.x = (angles.ankle * Math.PI) / 180;

  rig.rootBone.updateMatrixWorld(true);
  return true;
}

export function buildSkinnedMesh(
  sourceMesh: THREE.Mesh,
  material: THREE.MeshStandardMaterial,
  rig: AnatomicalRig,
  computeWeights: (point: Vec3, vertexIndex: number) => [RigBoneIndex, number][],
): THREE.SkinnedMesh {
  const geometry = sourceMesh.geometry.clone();
  const position = geometry.getAttribute("position");
  const count = position.count;
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);

  for (let index = 0; index < count; index += 1) {
    const point: Vec3 = [position.getX(index), position.getY(index), position.getZ(index)];
    const influences = computeWeights(point, index)
      .filter((influence): influence is [RigBoneIndex, number] => Boolean(influence) && influence[1] > 0)
      .slice(0, 4);
    if (influences.length === 0) influences.push([RIG_BONE.root, 1]);
    const total = influences.reduce((sum, influence) => sum + influence[1], 0);
    for (let slot = 0; slot < 4; slot += 1) {
      const influence = influences[slot];
      skinIndex[index * 4 + slot] = influence ? influence[0] : 0;
      skinWeight[index * 4 + slot] = influence ? influence[1] / total : 0;
    }
  }

  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skinWeight, 4));

  const skinned = new THREE.SkinnedMesh(geometry, material);
  skinned.name = sourceMesh.name;
  skinned.userData = { ...sourceMesh.userData };
  skinned.castShadow = true;
  skinned.receiveShadow = true;
  skinned.frustumCulled = false;
  skinned.bind(rig.skeleton);
  return skinned;
}

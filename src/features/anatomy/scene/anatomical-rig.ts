import * as THREE from "three";
import {
  computeElbowKinematics,
  computeKneeKinematics,
  computeShoulderKinematics,
  LEFT_AC_PIVOT,
  LEFT_JOINT_PIVOTS,
  LEFT_SC_PIVOT,
  LEFT_TROCHLEA_CENTER,
  mirrorX,
  RIGHT_AC_PIVOT,
  RIGHT_SC_PIVOT,
  RIGHT_TROCHLEA_CENTER,
  type JointId,
} from "@/features/anatomy/scene/joint-kinematics";
import type { ArticulationSide, Vec3 } from "@/features/anatomy/types/anatomy";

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
  rightClavicle: 11,
  rightScapula: 12,
  rightHumerus: 13,
  rightForearm: 14,
  rightHand: 15,
  rightThigh: 16,
  rightPatella: 17,
  rightLowerLeg: 18,
  rightFoot: 19,
} as const;

export interface LimbBoneIndices {
  clavicle: RigBoneIndex;
  scapula: RigBoneIndex;
  humerus: RigBoneIndex;
  forearm: RigBoneIndex;
  hand: RigBoneIndex;
  thigh: RigBoneIndex;
  patella: RigBoneIndex;
  lowerLeg: RigBoneIndex;
  foot: RigBoneIndex;
}

export function sideBones(side: "left" | "right"): LimbBoneIndices {
  if (side === "right") {
    return {
      clavicle: RIG_BONE.rightClavicle,
      scapula: RIG_BONE.rightScapula,
      humerus: RIG_BONE.rightHumerus,
      forearm: RIG_BONE.rightForearm,
      hand: RIG_BONE.rightHand,
      thigh: RIG_BONE.rightThigh,
      patella: RIG_BONE.rightPatella,
      lowerLeg: RIG_BONE.rightLowerLeg,
      foot: RIG_BONE.rightFoot,
    };
  }
  return {
    clavicle: RIG_BONE.clavicle,
    scapula: RIG_BONE.scapula,
    humerus: RIG_BONE.humerus,
    forearm: RIG_BONE.forearm,
    hand: RIG_BONE.hand,
    thigh: RIG_BONE.thigh,
    patella: RIG_BONE.patella,
    lowerLeg: RIG_BONE.lowerLeg,
    foot: RIG_BONE.foot,
  };
}

export type RigBoneIndex = (typeof RIG_BONE)[keyof typeof RIG_BONE];

export interface AnatomicalRig {
  rootBone: THREE.Bone;
  bones: THREE.Bone[];
  skeleton: THREE.Skeleton;
  lastAngles: number[];
  lastSide: ArticulationSide | null;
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

  const rShoulder = mirrorX(shoulder);
  const rElbow = mirrorX(elbow);
  const rWrist = mirrorX(wrist);
  const rHip = mirrorX(hip);
  const rKnee = mirrorX(knee);
  const rAnkle = mirrorX(ankle);

  const rightClavicle = namedBone("rig-right-clavicle", RIGHT_SC_PIVOT);
  rootBone.add(rightClavicle);
  const rightScapula = namedBone("rig-right-scapula", subtractVec3(RIGHT_AC_PIVOT, RIGHT_SC_PIVOT));
  rightScapula.rotation.order = "ZXY";
  rightClavicle.add(rightScapula);
  const rightHumerus = namedBone("rig-right-humerus", subtractVec3(rShoulder, RIGHT_AC_PIVOT));
  rightHumerus.rotation.order = "ZXY";
  rightScapula.add(rightHumerus);
  const rightForearm = namedBone("rig-right-forearm", subtractVec3(rElbow, rShoulder));
  rightHumerus.add(rightForearm);
  const rightHand = namedBone("rig-right-hand", subtractVec3(rWrist, rElbow));
  rightForearm.add(rightHand);
  const rightThigh = namedBone("rig-right-thigh", rHip);
  rootBone.add(rightThigh);
  const rightPatella = namedBone("rig-right-patella", subtractVec3(RIGHT_TROCHLEA_CENTER, rHip));
  rightThigh.add(rightPatella);
  const rightLowerLeg = namedBone("rig-right-lower-leg", subtractVec3(rKnee, rHip));
  rightThigh.add(rightLowerLeg);
  const rightFoot = namedBone("rig-right-foot", subtractVec3(rAnkle, rKnee));
  rightLowerLeg.add(rightFoot);

  const bones = [
    rootBone, neck, clavicle, scapula, humerus, forearm, hand, thigh, patella, lowerLeg, foot,
    rightClavicle, rightScapula, rightHumerus, rightForearm, rightHand, rightThigh, rightPatella, rightLowerLeg, rightFoot,
  ];
  rootBone.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  return { rootBone, bones, skeleton, lastAngles: new Array<number>(9).fill(Number.NaN), lastSide: null };
}

function poseLimbBones(
  bones: THREE.Bone[],
  indices: LimbBoneIndices,
  angles: Record<JointId, number>,
  mirrorSign: 1 | -1,
  hipPosition: Vec3,
  kneePivotPosition: Vec3,
) {
  const knee = computeKneeKinematics(angles.knee);
  const shoulder = computeShoulderKinematics(angles.shoulder, angles["shoulder-flexion"]);
  const elbow = computeElbowKinematics(angles.elbow);

  bones[indices.clavicle].rotation.z = shoulder.clavicleElevationRad * mirrorSign;
  bones[indices.scapula].rotation.order = "ZXY";
  bones[indices.scapula].rotation.x = shoulder.scapulaTiltX;
  bones[indices.scapula].rotation.z = shoulder.scapulaRelativeZ * mirrorSign;
  bones[indices.humerus].rotation.order = "ZXY";
  bones[indices.humerus].rotation.y = shoulder.humeralExternalRotY * mirrorSign;
  bones[indices.humerus].rotation.x = shoulder.glenohumeralFlexionRad;
  bones[indices.humerus].rotation.z = shoulder.glenohumeralAbductionRad * mirrorSign;
  bones[indices.forearm].rotation.x = elbow.flexionRad;
  bones[indices.forearm].rotation.z = elbow.carryingConvergenceZ * mirrorSign;
  bones[indices.hand].rotation.x = -(angles.wrist * Math.PI) / 180;
  bones[indices.thigh].rotation.x = -(angles.hip * Math.PI) / 180;
  bones[indices.thigh].rotation.z = ((angles["hip-abduction"] * Math.PI) / 180) * mirrorSign;
  bones[indices.patella].rotation.x = knee.patellaArcRad;
  bones[indices.lowerLeg].position.set(
    kneePivotPosition[0] - hipPosition[0],
    kneePivotPosition[1] - hipPosition[1] + knee.rollbackY,
    kneePivotPosition[2] - hipPosition[2] + knee.rollbackZ,
  );
  bones[indices.lowerLeg].rotation.x = knee.flexionRad;
  bones[indices.lowerLeg].rotation.y = knee.internalRotY * mirrorSign;
  bones[indices.foot].rotation.x = (angles.ankle * Math.PI) / 180;
}

const ZERO_ANGLES: Record<JointId, number> = { knee: 0, shoulder: 0, "shoulder-flexion": 0, elbow: 0, wrist: 0, hip: 0, "hip-abduction": 0, ankle: 0, neck: 0 };

export function applyAnatomicalRigPose(rig: AnatomicalRig, angles: Record<JointId, number>, side: ArticulationSide = "left"): boolean {
  const keys = [angles.knee, angles.shoulder, angles["shoulder-flexion"], angles.elbow, angles.wrist, angles.hip, angles["hip-abduction"], angles.ankle, angles.neck];
  let changed = rig.lastSide !== side;
  for (let index = 0; index < keys.length; index += 1) {
    if (Number.isNaN(rig.lastAngles[index]) || Math.abs(keys[index] - rig.lastAngles[index]) >= 0.001) {
      changed = true;
    }
    rig.lastAngles[index] = keys[index];
  }
  if (!changed) return false;
  rig.lastSide = side;

  const bones = rig.bones;
  bones[RIG_BONE.neck].rotation.y = (angles.neck * Math.PI) / 180;
  poseLimbBones(bones, sideBones("left"), side === "right" ? ZERO_ANGLES : angles, 1, LEFT_JOINT_PIVOTS.hip, LEFT_JOINT_PIVOTS.knee);
  poseLimbBones(
    bones,
    sideBones("right"),
    side === "left" ? ZERO_ANGLES : angles,
    -1,
    mirrorX(LEFT_JOINT_PIVOTS.hip),
    mirrorX(LEFT_JOINT_PIVOTS.knee),
  );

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

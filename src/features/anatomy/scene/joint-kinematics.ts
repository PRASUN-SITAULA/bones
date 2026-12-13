import * as THREE from "three";
import type { ArticulationSide, Vec3 } from "@/features/anatomy/types/anatomy";

export type JointId = "knee" | "shoulder" | "shoulder-flexion" | "elbow" | "wrist" | "hip" | "hip-abduction" | "ankle" | "neck";
export type KinematicSegment =
  | "static"
  | "left-clavicle"
  | "left-scapula"
  | "left-upper-arm"
  | "left-forearm"
  | "left-thigh"
  | "left-patella"
  | "left-lower-leg"
  | "left-foot"
  | "left-hand"
  | "right-clavicle"
  | "right-scapula"
  | "right-upper-arm"
  | "right-forearm"
  | "right-thigh"
  | "right-patella"
  | "right-lower-leg"
  | "right-foot"
  | "right-hand"
  | "head-neck";

export function mirrorX(point: Vec3): Vec3 {
  return [-point[0], point[1], point[2]];
}

export const RIGHT_SC_PIVOT: Vec3 = [-0.045, 2.690, 0.095];
export const RIGHT_AC_PIVOT: Vec3 = [-0.445, 2.725, -0.145];
export const RIGHT_TROCHLEA_CENTER: Vec3 = [-0.263, -0.282, -0.106];

export function mirrorPivot(point: Vec3): Vec3 {
  return mirrorX(point);
}

export function rightJointPivot(joint: JointId): Vec3 {
  return mirrorX(LEFT_JOINT_PIVOTS[joint]);
}

export const LEFT_JOINT_PIVOTS: Record<JointId, Vec3> = {
  shoulder: [0.534, 2.645, -0.102],
  "shoulder-flexion": [0.534, 2.645, -0.102],
  elbow: [0.695, 1.778, -0.138],
  wrist: [0.785, 1.045, 0.045],
  hip: [0.315, 1.055, -0.104],
  "hip-abduction": [0.315, 1.055, -0.104],
  knee: [0.234, -0.282, -0.106],
  ankle: [0.228, -1.490, -0.113],
  neck: [0, 2.86, -0.155],
};

export const LEFT_SC_PIVOT: Vec3 = [0.045, 2.690, 0.095];
export const LEFT_AC_PIVOT: Vec3 = [0.445, 2.725, -0.145];
export const LEFT_TROCHLEA_CENTER: Vec3 = [0.263, -0.282, -0.106];
export const LEFT_PATELLA_CENTER: Vec3 = [0.263, -0.296, 0.006];

export function smoothstep(edge0: number, edge1: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function computeKneeKinematics(angleDeg: number) {
  const flexionRad = (angleDeg * Math.PI) / 180;
  return {
    flexionRad,
    internalRotY: -0.14 * smoothstep(0, 30, angleDeg),
    rollbackY: -0.008 * Math.sin(flexionRad * 0.65),
    rollbackZ: -0.028 * (1 - Math.cos(flexionRad * 0.6)),
    patellaArcRad: flexionRad * 0.78,
    meniscusRollbackZ: -0.018 * (1 - Math.cos(flexionRad * 0.6)),
  };
}

export function computeShoulderKinematics(abductionDeg: number, flexionDeg = 0) {
  const abdRad = (abductionDeg * Math.PI) / 180;
  const flexRad = (flexionDeg * Math.PI) / 180;
  const effectiveDeg = Math.min(150, Math.hypot(abductionDeg, flexionDeg));
  const rhythmRatio = 0.08 + 0.22 * smoothstep(20, 60, effectiveDeg);
  const scapulaUpwardWorldRad = Math.min((42 * Math.PI) / 180, abdRad * rhythmRatio + flexRad * rhythmRatio * 0.65);
  const clavicleElevationRad = scapulaUpwardWorldRad * 0.5;
  const scapulaRelativeZ = scapulaUpwardWorldRad - clavicleElevationRad;
  const scapulaTiltX = -0.22 * smoothstep(25, 130, flexionDeg);
  const glenohumeralAbductionRad = abdRad - scapulaUpwardWorldRad;
  const glenohumeralFlexionRad = -flexRad - scapulaTiltX;
  const humeralExternalRotY =
    0.44 * smoothstep(30, 120, abductionDeg) + 0.14 * smoothstep(60, 145, flexionDeg);
  return {
    clavicleElevationRad,
    scapulaUpwardWorldRad,
    scapulaRelativeZ,
    scapulaTiltX,
    glenohumeralAbductionRad,
    glenohumeralFlexionRad,
    humeralExternalRotY,
  };
}

export function computeElbowKinematics(angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    flexionRad: -rad,
    carryingConvergenceZ: -0.09 * Math.sin(rad),
  };
}

function rotateX(point: Vec3, pivot: Vec3, angle: number): Vec3 {
  const y = point[1] - pivot[1];
  const z = point[2] - pivot[2];
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return [point[0], pivot[1] + y * cosine - z * sine, pivot[2] + y * sine + z * cosine];
}

function rotateY(point: Vec3, pivot: Vec3, angle: number): Vec3 {
  const x = point[0] - pivot[0];
  const z = point[2] - pivot[2];
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return [pivot[0] + x * cosine + z * sine, point[1], pivot[2] - x * sine + z * cosine];
}

function rotateZ(point: Vec3, pivot: Vec3, angle: number): Vec3 {
  const x = point[0] - pivot[0];
  const y = point[1] - pivot[1];
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return [pivot[0] + x * cosine - y * sine, pivot[1] + x * sine + y * cosine, point[2]];
}

export function rotatePointAroundX(point: Vec3, pivot: Vec3, angle: number): Vec3 {
  return rotateX(point, pivot, angle);
}

export function rotatePointAroundZ(point: Vec3, pivot: Vec3, angle: number): Vec3 {
  return rotateZ(point, pivot, angle);
}

export function rotatePointAroundY(point: Vec3, pivot: Vec3, angle: number): Vec3 {
  return rotateY(point, pivot, angle);
}

export function transformKneePoint(point: Vec3, weight: number, angleDeg: number): Vec3 {
  const kinematics = computeKneeKinematics(angleDeg);
  const pivot = LEFT_JOINT_PIVOTS.knee;
  const spun = rotateY(point, pivot, kinematics.internalRotY * weight);
  const rotated = rotateX(spun, pivot, kinematics.flexionRad * weight);
  return [
    rotated[0],
    rotated[1] + kinematics.rollbackY * weight,
    rotated[2] + kinematics.rollbackZ * weight,
  ];
}

export function transformPatellaPoint(point: Vec3, weight: number, angleDeg: number): Vec3 {
  const kinematics = computeKneeKinematics(angleDeg);
  return rotateX(point, LEFT_TROCHLEA_CENTER, kinematics.patellaArcRad * weight);
}

export function transformGlenohumeralPoint(point: Vec3, weight: number, abductionDeg: number, flexionDeg = 0): Vec3 {
  const s = computeShoulderKinematics(abductionDeg, flexionDeg);
  const pivot = LEFT_JOINT_PIVOTS.shoulder;
  const spun = rotateY(point, pivot, s.humeralExternalRotY * weight);
  const flexed = rotateX(spun, pivot, s.glenohumeralFlexionRad * weight);
  return rotateZ(flexed, pivot, s.glenohumeralAbductionRad * weight);
}

export function inverseGlenohumeralPoint(point: Vec3, weight: number, abductionDeg: number, flexionDeg = 0): Vec3 {
  const s = computeShoulderKinematics(abductionDeg, flexionDeg);
  const pivot = LEFT_JOINT_PIVOTS.shoulder;
  const unAbducted = rotateZ(point, pivot, -s.glenohumeralAbductionRad * weight);
  const unFlexed = rotateX(unAbducted, pivot, -s.glenohumeralFlexionRad * weight);
  return rotateY(unFlexed, pivot, -s.humeralExternalRotY * weight);
}

export function transformWorldScapulaPoint(point: Vec3, weight: number, abductionDeg: number, flexionDeg = 0): Vec3 {
  const s = computeShoulderKinematics(abductionDeg, flexionDeg);
  const tilted = rotateX(point, LEFT_AC_PIVOT, s.scapulaTiltX * weight);
  const rotated = rotateZ(tilted, LEFT_AC_PIVOT, s.scapulaRelativeZ * weight);
  return rotateZ(rotated, LEFT_SC_PIVOT, s.clavicleElevationRad * weight);
}

export function transformWorldHumerusPoint(point: Vec3, weight: number, abductionDeg: number, flexionDeg = 0): Vec3 {
  const inScapula = transformGlenohumeralPoint(point, weight, abductionDeg, flexionDeg);
  return transformWorldScapulaPoint(inScapula, weight, abductionDeg, flexionDeg);
}

export function transformElbowPoint(point: Vec3, weight: number, angleDeg: number): Vec3 {
  const e = computeElbowKinematics(angleDeg);
  const pivot = LEFT_JOINT_PIVOTS.elbow;
  const converged = rotateZ(point, pivot, e.carryingConvergenceZ * weight);
  return rotateX(converged, pivot, e.flexionRad * weight);
}

export function inverseElbowPoint(point: Vec3, weight: number, angleDeg: number): Vec3 {
  const e = computeElbowKinematics(angleDeg);
  const pivot = LEFT_JOINT_PIVOTS.elbow;
  const unFlexed = rotateX(point, pivot, -e.flexionRad * weight);
  return rotateZ(unFlexed, pivot, -e.carryingConvergenceZ * weight);
}

const RIGHT_TO_LEFT_SEGMENT: Partial<Record<KinematicSegment, KinematicSegment>> = {
  "right-clavicle": "left-clavicle",
  "right-scapula": "left-scapula",
  "right-upper-arm": "left-upper-arm",
  "right-forearm": "left-forearm",
  "right-thigh": "left-thigh",
  "right-patella": "left-patella",
  "right-lower-leg": "left-lower-leg",
  "right-foot": "left-foot",
  "right-hand": "left-hand",
};

export function transformWorldPointForSegment(
  point: Vec3,
  segment: KinematicSegment,
  angles: Record<JointId, number>,
  side: ArticulationSide = "left",
): Vec3 {
  const leftEquivalent = RIGHT_TO_LEFT_SEGMENT[segment];
  if (leftEquivalent) {
    if (side === "left") return point;
    return mirrorX(transformWorldPointForSegment(mirrorX(point), leftEquivalent, angles, "left"));
  }
  if (segment.startsWith("left-") && side === "right") return point;
  switch (segment) {
    case "left-clavicle":
      return rotateZ(point, LEFT_SC_PIVOT, computeShoulderKinematics(angles.shoulder, angles["shoulder-flexion"]).clavicleElevationRad);
    case "left-scapula":
      return transformWorldScapulaPoint(point, 1, angles.shoulder, angles["shoulder-flexion"]);
    case "left-upper-arm":
      return transformWorldHumerusPoint(point, 1, angles.shoulder, angles["shoulder-flexion"]);
    case "left-forearm":
      return transformWorldHumerusPoint(transformElbowPoint(point, 1, angles.elbow), 1, angles.shoulder, angles["shoulder-flexion"]);
    case "left-thigh":
      return transformHipPoint(point, angles);
    case "left-patella":
      return transformHipPoint(transformPatellaPoint(point, 1, angles.knee), angles);
    case "left-lower-leg":
      return transformHipPoint(transformKneePoint(point, 1, angles.knee), angles);
    case "left-foot":
      return transformHipPoint(
        transformKneePoint(rotateX(point, LEFT_JOINT_PIVOTS.ankle, (angles.ankle * Math.PI) / 180), 1, angles.knee),
        angles,
      );
    case "left-hand":
      return transformWorldHumerusPoint(
        transformElbowPoint(rotateX(point, LEFT_JOINT_PIVOTS.wrist, -(angles.wrist * Math.PI) / 180), 1, angles.elbow),
        1,
        angles.shoulder,
        angles["shoulder-flexion"],
      );
    case "head-neck":
      return rotateY(point, LEFT_JOINT_PIVOTS.neck, (angles.neck * Math.PI) / 180);
    default:
      return point;
  }
}

export function transformHipPoint(point: Vec3, angles: Record<JointId, number>): Vec3 {
  const abducted = rotateZ(point, LEFT_JOINT_PIVOTS.hip, (angles["hip-abduction"] * Math.PI) / 180);
  return rotateX(abducted, LEFT_JOINT_PIVOTS.hip, -(angles.hip * Math.PI) / 180);
}

export function segmentForStructureId(structureId: string): KinematicSegment {
  if (["skull", "mandible", "cervical-vertebrae"].includes(structureId)) return "head-neck";
  const isLeft = structureId.endsWith("-left");
  const isRight = structureId.endsWith("-right");
  if (!isLeft && !isRight) return "static";
  const baseId = structureId.slice(0, isLeft ? -"-left".length : -"-right".length);
  const prefix = isLeft ? "left" : "right";
  if (baseId === "clavicle") return `${prefix}-clavicle`;
  if (["scapula", "coracoclavicular-ligament", "shoulder-joint", "glenohumeral-ligaments", "deltoid", "rotator-cuff", "biceps-tendon"].includes(baseId)) return `${prefix}-scapula`;
  if (["humerus", "elbow-joint", "biceps-muscle", "triceps-brachii"].includes(baseId)) return `${prefix}-upper-arm`;
  if (["radius", "ulna", "flexor-carpi-radialis", "flexor-digitorum-superficialis", "flexor-digitorum-profundus", "brachioradialis", "extensor-carpi-radialis-longus", "extensor-carpi-radialis-brevis", "extensor-digitorum", "extensor-carpi-ulnaris"].includes(baseId)) return `${prefix}-forearm`;
  if (["hand-bones", "thenar-muscles", "hypothenar-muscles", "hand-lumbricals", "hand-interossei"].includes(baseId)) return `${prefix}-hand`;
  if (["femur", "hip-joint", "knee-joint", "rectus-femoris", "vastus-lateralis", "vastus-medialis", "vastus-intermedius", "biceps-femoris", "semitendinosus", "semimembranosus", "adductor-longus", "adductor-brevis", "adductor-magnus", "gracilis", "acl", "pcl", "mcl", "lcl", "quadriceps-tendon", "patellar-ligament", "hamstring-tendons", "gastrocnemius"].includes(baseId)) return `${prefix}-thigh`;
  if (baseId === "patella") return `${prefix}-patella`;
  if (["tibia", "fibula", "meniscus", "soleus", "tibialis-anterior", "achilles"].includes(baseId)) return `${prefix}-lower-leg`;
  if (["talus", "calcaneus", "foot-bones", "deltoid-ligament", "atfl", "cfl", "ptfl", "ankle-joint", "abductor-hallucis", "flexor-digitorum-brevis", "abductor-digiti-minimi-foot", "hallucis-deep-muscles", "foot-lumbricals-interossei"].includes(baseId)) return `${prefix}-foot`;
  return "static";
}

export interface LimbPivotGroups {
  claviclePivot: THREE.Group;
  scapulaPivot: THREE.Group;
  shoulderPivot: THREE.Group;
  elbowPivot: THREE.Group;
  wristPivot: THREE.Group;
  hipPivot: THREE.Group;
  patellaPivot: THREE.Group;
  kneePivot: THREE.Group;
  anklePivot: THREE.Group;
}

export interface KinematicPivotGroups extends LimbPivotGroups {
  neckPivot: THREE.Group;
  rightClaviclePivot: THREE.Group;
  rightScapulaPivot: THREE.Group;
  rightShoulderPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  rightWristPivot: THREE.Group;
  rightHipPivot: THREE.Group;
  rightPatellaPivot: THREE.Group;
  rightKneePivot: THREE.Group;
  rightAnklePivot: THREE.Group;
}

export function rightLimbPivots(roots: KinematicPivotGroups): LimbPivotGroups {
  return {
    claviclePivot: roots.rightClaviclePivot,
    scapulaPivot: roots.rightScapulaPivot,
    shoulderPivot: roots.rightShoulderPivot,
    elbowPivot: roots.rightElbowPivot,
    wristPivot: roots.rightWristPivot,
    hipPivot: roots.rightHipPivot,
    patellaPivot: roots.rightPatellaPivot,
    kneePivot: roots.rightKneePivot,
    anklePivot: roots.rightAnklePivot,
  };
}

export interface KinematicSegmentRoots extends KinematicPivotGroups {
  staticRoot: THREE.Group;
  headNeckRoot: THREE.Group;
  handRoot: THREE.Group;
  clavicleRoot: THREE.Group;
  scapulaRoot: THREE.Group;
  upperArmRoot: THREE.Group;
  forearmRoot: THREE.Group;
  thighRoot: THREE.Group;
  patellaRoot: THREE.Group;
  lowerLegRoot: THREE.Group;
  footRoot: THREE.Group;
  rightClavicleRoot: THREE.Group;
  rightScapulaRoot: THREE.Group;
  rightUpperArmRoot: THREE.Group;
  rightForearmRoot: THREE.Group;
  rightHandRoot: THREE.Group;
  rightThighRoot: THREE.Group;
  rightPatellaRoot: THREE.Group;
  rightLowerLegRoot: THREE.Group;
  rightFootRoot: THREE.Group;
}

function namedGroup(name: string, position: Vec3 = [0, 0, 0]) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...position);
  return group;
}

function subtractVec3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function negativeVec3(value: Vec3): Vec3 {
  return [-value[0], -value[1], -value[2]];
}

export function createSegmentRoots(): KinematicSegmentRoots {
  const staticRoot = namedGroup("kinematic-static-root");
  const shoulder = LEFT_JOINT_PIVOTS.shoulder;
  const elbow = LEFT_JOINT_PIVOTS.elbow;
  const wrist = LEFT_JOINT_PIVOTS.wrist;
  const neck = LEFT_JOINT_PIVOTS.neck;
  const hip = LEFT_JOINT_PIVOTS.hip;
  const knee = LEFT_JOINT_PIVOTS.knee;
  const ankle = LEFT_JOINT_PIVOTS.ankle;

  const claviclePivot = namedGroup("left-clavicle-pivot", LEFT_SC_PIVOT);
  const clavicleRoot = namedGroup("left-clavicle-root", negativeVec3(LEFT_SC_PIVOT));
  claviclePivot.add(clavicleRoot);
  const scapulaPivot = namedGroup("left-scapula-pivot", subtractVec3(LEFT_AC_PIVOT, LEFT_SC_PIVOT));
  scapulaPivot.rotation.order = "ZXY";
  claviclePivot.add(scapulaPivot);
  const scapulaRoot = namedGroup("left-scapula-root", negativeVec3(LEFT_AC_PIVOT));
  scapulaPivot.add(scapulaRoot);
  const shoulderPivot = namedGroup("left-shoulder-pivot", subtractVec3(shoulder, LEFT_AC_PIVOT));
  shoulderPivot.rotation.order = "ZXY";
  scapulaPivot.add(shoulderPivot);
  const upperArmRoot = namedGroup("left-upper-arm-root", negativeVec3(shoulder));
  shoulderPivot.add(upperArmRoot);
  const elbowPivot = namedGroup("left-elbow-pivot", subtractVec3(elbow, shoulder));
  shoulderPivot.add(elbowPivot);
  const forearmRoot = namedGroup("left-forearm-root", negativeVec3(elbow));
  elbowPivot.add(forearmRoot);
  const wristPivot = namedGroup("left-wrist-pivot", subtractVec3(wrist, elbow));
  elbowPivot.add(wristPivot);
  const handRoot = namedGroup("left-hand-root", negativeVec3(wrist));
  wristPivot.add(handRoot);

  const neckPivot = namedGroup("neck-pivot", neck);
  const headNeckRoot = namedGroup("head-neck-root", negativeVec3(neck));
  neckPivot.add(headNeckRoot);

  const hipPivot = namedGroup("left-hip-pivot", hip);
  const thighRoot = namedGroup("left-thigh-root", negativeVec3(hip));
  hipPivot.add(thighRoot);
  const patellaPivot = namedGroup("left-patella-pivot", subtractVec3(LEFT_TROCHLEA_CENTER, hip));
  hipPivot.add(patellaPivot);
  const patellaRoot = namedGroup("left-patella-root", negativeVec3(LEFT_TROCHLEA_CENTER));
  patellaPivot.add(patellaRoot);
  const kneePivot = namedGroup("left-knee-pivot", subtractVec3(knee, hip));
  hipPivot.add(kneePivot);
  const lowerLegRoot = namedGroup("left-lower-leg-root", negativeVec3(knee));
  kneePivot.add(lowerLegRoot);
  const anklePivot = namedGroup("left-ankle-pivot", subtractVec3(ankle, knee));
  kneePivot.add(anklePivot);
  const footRoot = namedGroup("left-foot-root", negativeVec3(ankle));
  anklePivot.add(footRoot);

  const rShoulder = mirrorX(shoulder);
  const rElbow = mirrorX(elbow);
  const rWrist = mirrorX(wrist);
  const rHip = mirrorX(hip);
  const rKnee = mirrorX(knee);
  const rAnkle = mirrorX(ankle);

  const rightClaviclePivot = namedGroup("right-clavicle-pivot", RIGHT_SC_PIVOT);
  const rightClavicleRoot = namedGroup("right-clavicle-root", negativeVec3(RIGHT_SC_PIVOT));
  rightClaviclePivot.add(rightClavicleRoot);
  const rightScapulaPivot = namedGroup("right-scapula-pivot", subtractVec3(RIGHT_AC_PIVOT, RIGHT_SC_PIVOT));
  rightScapulaPivot.rotation.order = "ZXY";
  rightClaviclePivot.add(rightScapulaPivot);
  const rightScapulaRoot = namedGroup("right-scapula-root", negativeVec3(RIGHT_AC_PIVOT));
  rightScapulaPivot.add(rightScapulaRoot);
  const rightShoulderPivot = namedGroup("right-shoulder-pivot", subtractVec3(rShoulder, RIGHT_AC_PIVOT));
  rightShoulderPivot.rotation.order = "ZXY";
  rightScapulaPivot.add(rightShoulderPivot);
  const rightUpperArmRoot = namedGroup("right-upper-arm-root", negativeVec3(rShoulder));
  rightShoulderPivot.add(rightUpperArmRoot);
  const rightElbowPivot = namedGroup("right-elbow-pivot", subtractVec3(rElbow, rShoulder));
  rightShoulderPivot.add(rightElbowPivot);
  const rightForearmRoot = namedGroup("right-forearm-root", negativeVec3(rElbow));
  rightElbowPivot.add(rightForearmRoot);
  const rightWristPivot = namedGroup("right-wrist-pivot", subtractVec3(rWrist, rElbow));
  rightElbowPivot.add(rightWristPivot);
  const rightHandRoot = namedGroup("right-hand-root", negativeVec3(rWrist));
  rightWristPivot.add(rightHandRoot);

  const rightHipPivot = namedGroup("right-hip-pivot", rHip);
  const rightThighRoot = namedGroup("right-thigh-root", negativeVec3(rHip));
  rightHipPivot.add(rightThighRoot);
  const rightPatellaPivot = namedGroup("right-patella-pivot", subtractVec3(RIGHT_TROCHLEA_CENTER, rHip));
  rightHipPivot.add(rightPatellaPivot);
  const rightPatellaRoot = namedGroup("right-patella-root", negativeVec3(RIGHT_TROCHLEA_CENTER));
  rightPatellaPivot.add(rightPatellaRoot);
  const rightKneePivot = namedGroup("right-knee-pivot", subtractVec3(rKnee, rHip));
  rightHipPivot.add(rightKneePivot);
  const rightLowerLegRoot = namedGroup("right-lower-leg-root", negativeVec3(rKnee));
  rightKneePivot.add(rightLowerLegRoot);
  const rightAnklePivot = namedGroup("right-ankle-pivot", subtractVec3(rAnkle, rKnee));
  rightKneePivot.add(rightAnklePivot);
  const rightFootRoot = namedGroup("right-foot-root", negativeVec3(rAnkle));
  rightAnklePivot.add(rightFootRoot);

  return {
    staticRoot,
    neckPivot,
    headNeckRoot,
    wristPivot,
    handRoot,
    claviclePivot,
    clavicleRoot,
    scapulaPivot,
    scapulaRoot,
    shoulderPivot,
    upperArmRoot,
    elbowPivot,
    forearmRoot,
    hipPivot,
    thighRoot,
    patellaPivot,
    patellaRoot,
    kneePivot,
    lowerLegRoot,
    anklePivot,
    footRoot,
    rightClaviclePivot,
    rightClavicleRoot,
    rightScapulaPivot,
    rightScapulaRoot,
    rightShoulderPivot,
    rightUpperArmRoot,
    rightElbowPivot,
    rightForearmRoot,
    rightWristPivot,
    rightHandRoot,
    rightHipPivot,
    rightThighRoot,
    rightPatellaPivot,
    rightPatellaRoot,
    rightKneePivot,
    rightLowerLegRoot,
    rightAnklePivot,
    rightFootRoot,
  };
}

export function segmentRootFor(roots: KinematicSegmentRoots, segment: KinematicSegment): THREE.Group {
  switch (segment) {
    case "left-clavicle": return roots.clavicleRoot;
    case "left-scapula": return roots.scapulaRoot;
    case "left-upper-arm": return roots.upperArmRoot;
    case "left-forearm": return roots.forearmRoot;
    case "left-thigh": return roots.thighRoot;
    case "left-patella": return roots.patellaRoot;
    case "left-lower-leg": return roots.lowerLegRoot;
    case "left-foot": return roots.footRoot;
    case "left-hand": return roots.handRoot;
    case "right-clavicle": return roots.rightClavicleRoot;
    case "right-scapula": return roots.rightScapulaRoot;
    case "right-upper-arm": return roots.rightUpperArmRoot;
    case "right-forearm": return roots.rightForearmRoot;
    case "right-hand": return roots.rightHandRoot;
    case "right-thigh": return roots.rightThighRoot;
    case "right-patella": return roots.rightPatellaRoot;
    case "right-lower-leg": return roots.rightLowerLegRoot;
    case "right-foot": return roots.rightFootRoot;
    case "head-neck": return roots.headNeckRoot;
    default: return roots.staticRoot;
  }
}

const ZERO_JOINT_ANGLES: Record<JointId, number> = { knee: 0, shoulder: 0, "shoulder-flexion": 0, elbow: 0, wrist: 0, hip: 0, "hip-abduction": 0, ankle: 0, neck: 0 };

export function applyLimbGroupTransforms(
  pivots: LimbPivotGroups,
  angles: Record<JointId, number>,
  mirrorSign: 1 | -1,
  trochleaCenter: Vec3,
  hipPivotPosition: Vec3,
  kneePivotPosition: Vec3,
) {
  const knee = computeKneeKinematics(angles.knee);
  const shoulder = computeShoulderKinematics(angles.shoulder, angles["shoulder-flexion"]);
  const elbow = computeElbowKinematics(angles.elbow);

  pivots.claviclePivot.rotation.z = shoulder.clavicleElevationRad * mirrorSign;
  pivots.scapulaPivot.rotation.order = "ZXY";
  pivots.scapulaPivot.rotation.x = shoulder.scapulaTiltX;
  pivots.scapulaPivot.rotation.z = shoulder.scapulaRelativeZ * mirrorSign;
  pivots.shoulderPivot.rotation.order = "ZXY";
  pivots.shoulderPivot.rotation.y = shoulder.humeralExternalRotY * mirrorSign;
  pivots.shoulderPivot.rotation.x = shoulder.glenohumeralFlexionRad;
  pivots.shoulderPivot.rotation.z = shoulder.glenohumeralAbductionRad * mirrorSign;
  pivots.elbowPivot.rotation.x = elbow.flexionRad;
  pivots.elbowPivot.rotation.z = elbow.carryingConvergenceZ * mirrorSign;
  pivots.wristPivot.rotation.x = -(angles.wrist * Math.PI) / 180;
  pivots.hipPivot.rotation.x = -(angles.hip * Math.PI) / 180;
  pivots.hipPivot.rotation.z = ((angles["hip-abduction"] * Math.PI) / 180) * mirrorSign;
  pivots.patellaPivot.position.set(
    trochleaCenter[0] - hipPivotPosition[0],
    trochleaCenter[1] - hipPivotPosition[1],
    trochleaCenter[2] - hipPivotPosition[2],
  );
  pivots.patellaPivot.rotation.x = knee.patellaArcRad;
  pivots.kneePivot.position.set(
    kneePivotPosition[0] - hipPivotPosition[0],
    kneePivotPosition[1] - hipPivotPosition[1] + knee.rollbackY,
    kneePivotPosition[2] - hipPivotPosition[2] + knee.rollbackZ,
  );
  pivots.kneePivot.rotation.x = knee.flexionRad;
  pivots.kneePivot.rotation.y = knee.internalRotY * mirrorSign;
  pivots.anklePivot.rotation.x = (angles.ankle * Math.PI) / 180;
}

export function applyJointGroupTransforms(roots: KinematicPivotGroups, angles: Record<JointId, number>, side: ArticulationSide = "left") {
  const zeroed = ZERO_JOINT_ANGLES;
  const leftAngles = side === "right" ? zeroed : angles;
  const rightAngles = side === "left" ? zeroed : angles;
  applyLimbGroupTransforms(roots, leftAngles, 1, LEFT_TROCHLEA_CENTER, LEFT_JOINT_PIVOTS.hip, LEFT_JOINT_PIVOTS.knee);
  applyLimbGroupTransforms(
    rightLimbPivots(roots),
    rightAngles,
    -1,
    RIGHT_TROCHLEA_CENTER,
    mirrorX(LEFT_JOINT_PIVOTS.hip),
    mirrorX(LEFT_JOINT_PIVOTS.knee),
  );
  roots.neckPivot.rotation.y = (angles.neck * Math.PI) / 180;
}

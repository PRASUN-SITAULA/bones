import * as THREE from "three";
import type { Vec3 } from "@/features/anatomy/types/anatomy";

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
  | "head-neck";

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

export function transformWorldPointForSegment(point: Vec3, segment: KinematicSegment, angles: Record<JointId, number>): Vec3 {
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
  if (!structureId.endsWith("-left")) return "static";
  const baseId = structureId.slice(0, -"-left".length);
  if (baseId === "clavicle") return "left-clavicle";
  if (["scapula", "coracoclavicular-ligament", "shoulder-joint", "glenohumeral-ligaments", "deltoid", "rotator-cuff", "biceps-tendon"].includes(baseId)) return "left-scapula";
  if (["humerus", "elbow-joint", "biceps-muscle", "triceps-brachii"].includes(baseId)) return "left-upper-arm";
  if (["radius", "ulna", "flexor-carpi-radialis", "flexor-digitorum-superficialis", "flexor-digitorum-profundus", "brachioradialis", "extensor-carpi-radialis-longus", "extensor-carpi-radialis-brevis", "extensor-digitorum", "extensor-carpi-ulnaris"].includes(baseId)) return "left-forearm";
  if (["hand-bones", "thenar-muscles", "hypothenar-muscles", "hand-lumbricals", "hand-interossei"].includes(baseId)) return "left-hand";
  if (["femur", "hip-joint", "knee-joint", "rectus-femoris", "vastus-lateralis", "vastus-medialis", "vastus-intermedius", "biceps-femoris", "semitendinosus", "semimembranosus", "adductor-longus", "adductor-brevis", "adductor-magnus", "gracilis", "acl", "pcl", "mcl", "lcl", "quadriceps-tendon", "patellar-ligament", "hamstring-tendons", "gastrocnemius"].includes(baseId)) return "left-thigh";
  if (baseId === "patella") return "left-patella";
  if (["tibia", "fibula", "meniscus", "soleus", "tibialis-anterior", "achilles"].includes(baseId)) return "left-lower-leg";
  if (["talus", "calcaneus", "foot-bones", "deltoid-ligament", "atfl", "cfl", "ptfl", "ankle-joint", "abductor-hallucis", "flexor-digitorum-brevis", "abductor-digiti-minimi-foot", "hallucis-deep-muscles", "foot-lumbricals-interossei"].includes(baseId)) return "left-foot";
  return "static";
}

export interface KinematicPivotGroups {
  neckPivot: THREE.Group;
  wristPivot: THREE.Group;
  claviclePivot: THREE.Group;
  scapulaPivot: THREE.Group;
  shoulderPivot: THREE.Group;
  elbowPivot: THREE.Group;
  hipPivot: THREE.Group;
  patellaPivot: THREE.Group;
  kneePivot: THREE.Group;
  anklePivot: THREE.Group;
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
    case "head-neck": return roots.headNeckRoot;
    default: return roots.staticRoot;
  }
}

export function applyJointGroupTransforms(roots: KinematicPivotGroups, angles: Record<JointId, number>) {
  const knee = computeKneeKinematics(angles.knee);
  const shoulder = computeShoulderKinematics(angles.shoulder, angles["shoulder-flexion"]);
  const elbow = computeElbowKinematics(angles.elbow);
  const hip = LEFT_JOINT_PIVOTS.hip;
  const kneePivot = LEFT_JOINT_PIVOTS.knee;

  roots.claviclePivot.rotation.z = shoulder.clavicleElevationRad;
  roots.scapulaPivot.rotation.order = "ZXY";
  roots.scapulaPivot.rotation.x = shoulder.scapulaTiltX;
  roots.scapulaPivot.rotation.z = shoulder.scapulaRelativeZ;
  roots.shoulderPivot.rotation.order = "ZXY";
  roots.shoulderPivot.rotation.y = shoulder.humeralExternalRotY;
  roots.shoulderPivot.rotation.x = shoulder.glenohumeralFlexionRad;
  roots.shoulderPivot.rotation.z = shoulder.glenohumeralAbductionRad;
  roots.elbowPivot.rotation.x = elbow.flexionRad;
  roots.elbowPivot.rotation.z = elbow.carryingConvergenceZ;
  roots.neckPivot.rotation.y = (angles.neck * Math.PI) / 180;
  roots.wristPivot.rotation.x = -(angles.wrist * Math.PI) / 180;
  roots.hipPivot.rotation.x = -(angles.hip * Math.PI) / 180;
  roots.hipPivot.rotation.z = (angles["hip-abduction"] * Math.PI) / 180;
  roots.patellaPivot.position.set(
    LEFT_TROCHLEA_CENTER[0] - hip[0],
    LEFT_TROCHLEA_CENTER[1] - hip[1],
    LEFT_TROCHLEA_CENTER[2] - hip[2],
  );
  roots.patellaPivot.rotation.x = knee.patellaArcRad;
  roots.kneePivot.position.set(
    kneePivot[0] - hip[0],
    kneePivot[1] - hip[1] + knee.rollbackY,
    kneePivot[2] - hip[2] + knee.rollbackZ,
  );
  roots.kneePivot.rotation.x = knee.flexionRad;
  roots.kneePivot.rotation.y = knee.internalRotY;
  roots.anklePivot.rotation.x = (angles.ankle * Math.PI) / 180;
}

import * as THREE from "three";
import type { Vec3 } from "@/features/anatomy/types/anatomy";

export type JointId = "knee" | "shoulder" | "elbow" | "hip" | "ankle";
export type KinematicSegment =
  | "static"
  | "left-upper-arm"
  | "left-forearm"
  | "left-thigh"
  | "left-patella"
  | "left-lower-leg"
  | "left-foot";

export const LEFT_JOINT_PIVOTS: Record<JointId, Vec3> = {
  shoulder: [0.534, 2.645, -0.102],
  elbow: [0.660, 1.785, -0.128],
  hip: [0.315, 1.055, -0.104],
  knee: [0.234, -0.282, -0.106],
  ankle: [0.228, -1.490, -0.113],
};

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
    rollbackY: -0.008 * Math.sin(flexionRad),
    rollbackZ: -0.022 * Math.sin(flexionRad),
    patellaDeltaY: -0.075 * Math.sin(flexionRad * 0.72),
    patellaDeltaZ: -0.048 * (1 - Math.cos(flexionRad * 0.75)),
    patellaRotX: flexionRad * 0.42,
    meniscusRollbackZ: -0.012 * Math.sin(flexionRad),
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

export function transformKneePoint(point: Vec3, weight: number, angleDeg: number): Vec3 {
  const kinematics = computeKneeKinematics(angleDeg);
  const pivot = LEFT_JOINT_PIVOTS.knee;
  const flexed = rotateX(point, pivot, kinematics.flexionRad * weight);
  const rotated = rotateY(flexed, pivot, kinematics.internalRotY * weight);
  return [
    rotated[0],
    rotated[1] + kinematics.rollbackY * weight,
    rotated[2] + kinematics.rollbackZ * weight,
  ];
}

export function transformPatellaPoint(point: Vec3, weight: number, angleDeg: number): Vec3 {
  const kinematics = computeKneeKinematics(angleDeg);
  const rotated = rotateX(point, LEFT_PATELLA_CENTER, kinematics.patellaRotX * weight);
  return [
    rotated[0],
    rotated[1] + kinematics.patellaDeltaY * weight,
    rotated[2] + kinematics.patellaDeltaZ * weight,
  ];
}

export function segmentForStructureId(structureId: string): KinematicSegment {
  if (!structureId.endsWith("-left")) return "static";
  const baseId = structureId.slice(0, -"-left".length);
  if (["humerus", "shoulder-joint", "elbow-joint", "biceps-tendon", "rotator-cuff", "biceps-muscle", "triceps-brachii", "glenohumeral-ligaments", "coracoclavicular-ligament"].includes(baseId)) return "left-upper-arm";
  if (["radius", "ulna", "hand-bones", "flexor-carpi-radialis", "flexor-digitorum-superficialis", "flexor-digitorum-profundus", "brachioradialis", "extensor-carpi-radialis-longus", "extensor-carpi-radialis-brevis", "extensor-digitorum", "extensor-carpi-ulnaris", "thenar-muscles", "hypothenar-muscles", "hand-lumbricals", "hand-interossei"].includes(baseId)) return "left-forearm";
  if (["femur", "hip-joint", "knee-joint", "rectus-femoris", "vastus-lateralis", "vastus-medialis", "vastus-intermedius", "biceps-femoris", "semitendinosus", "semimembranosus", "adductor-longus", "adductor-brevis", "adductor-magnus", "gracilis", "acl", "pcl", "mcl", "lcl", "quadriceps-tendon", "patellar-ligament", "hamstring-tendons", "gastrocnemius"].includes(baseId)) return "left-thigh";
  if (baseId === "patella") return "left-patella";
  if (["tibia", "fibula", "meniscus", "soleus", "tibialis-anterior", "achilles"].includes(baseId)) return "left-lower-leg";
  if (["talus", "calcaneus", "foot-bones", "deltoid-ligament", "atfl", "cfl", "ptfl", "ankle-joint", "abductor-hallucis", "flexor-digitorum-brevis", "abductor-digiti-minimi-foot", "hallucis-deep-muscles", "foot-lumbricals-interossei"].includes(baseId)) return "left-foot";
  return "static";
}

export interface KinematicPivotGroups {
  shoulderPivot: THREE.Group;
  elbowPivot: THREE.Group;
  hipPivot: THREE.Group;
  patellaPivot: THREE.Group;
  kneePivot: THREE.Group;
  anklePivot: THREE.Group;
}

export interface KinematicSegmentRoots extends KinematicPivotGroups {
  staticRoot: THREE.Group;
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
  const hip = LEFT_JOINT_PIVOTS.hip;
  const knee = LEFT_JOINT_PIVOTS.knee;
  const ankle = LEFT_JOINT_PIVOTS.ankle;
  const patellaCenter = LEFT_PATELLA_CENTER;

  const shoulderPivot = namedGroup("left-shoulder-pivot", shoulder);
  const upperArmRoot = namedGroup("left-upper-arm-root", negativeVec3(shoulder));
  shoulderPivot.add(upperArmRoot);
  const elbowPivot = namedGroup("left-elbow-pivot", subtractVec3(elbow, shoulder));
  shoulderPivot.add(elbowPivot);
  const forearmRoot = namedGroup("left-forearm-root", negativeVec3(elbow));
  elbowPivot.add(forearmRoot);

  const hipPivot = namedGroup("left-hip-pivot", hip);
  const thighRoot = namedGroup("left-thigh-root", negativeVec3(hip));
  hipPivot.add(thighRoot);
  const patellaPivot = namedGroup("left-patella-pivot", subtractVec3(patellaCenter, hip));
  hipPivot.add(patellaPivot);
  const patellaRoot = namedGroup("left-patella-root", negativeVec3(patellaCenter));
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
    case "left-upper-arm": return roots.upperArmRoot;
    case "left-forearm": return roots.forearmRoot;
    case "left-thigh": return roots.thighRoot;
    case "left-patella": return roots.patellaRoot;
    case "left-lower-leg": return roots.lowerLegRoot;
    case "left-foot": return roots.footRoot;
    default: return roots.staticRoot;
  }
}

export function applyJointGroupTransforms(roots: KinematicPivotGroups, angles: Record<JointId, number>) {
  const knee = computeKneeKinematics(angles.knee);
  const hip = LEFT_JOINT_PIVOTS.hip;
  const kneePivot = LEFT_JOINT_PIVOTS.knee;
  const patellaCenter = LEFT_PATELLA_CENTER;

  roots.shoulderPivot.rotation.z = (angles.shoulder * Math.PI) / 180;
  roots.elbowPivot.rotation.x = -(angles.elbow * Math.PI) / 180;
  roots.hipPivot.rotation.x = -(angles.hip * Math.PI) / 180;
  roots.patellaPivot.position.set(
    patellaCenter[0] - hip[0],
    patellaCenter[1] - hip[1] + knee.patellaDeltaY,
    patellaCenter[2] - hip[2] + knee.patellaDeltaZ,
  );
  roots.patellaPivot.rotation.x = knee.patellaRotX;
  roots.kneePivot.position.set(
    kneePivot[0] - hip[0],
    kneePivot[1] - hip[1] + knee.rollbackY,
    kneePivot[2] - hip[2] + knee.rollbackZ,
  );
  roots.kneePivot.rotation.x = knee.flexionRad;
  roots.kneePivot.rotation.y = knee.internalRotY;
  roots.anklePivot.rotation.x = (angles.ankle * Math.PI) / 180;
}

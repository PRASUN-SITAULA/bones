import * as THREE from "three";
import {
  mirrorX,
  smoothstep,
  transformWorldPointForSegment,
  type JointId,
  type KinematicSegment,
} from "@/features/anatomy/scene/joint-kinematics";
import type { RealMeshEntry } from "@/features/anatomy/scene/real-mesh-utils";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { ArticulationSide, Vec3 } from "@/features/anatomy/types/anatomy";

export interface MuscleActivationState {
  role: "agonist" | "antagonist";
  intensity: number;
}

export interface TissueStrainState {
  state: "taut" | "slack";
  strain: number;
  intensity: number;
}

export const AGONIST_COLOR = "#FF6B4A";
export const ANTAGONIST_COLOR = "#4DA6FF";
export const TAUT_LOW_COLOR = "#F59E0B";
export const TAUT_HIGH_COLOR = "#EF4444";
export const SLACK_COLOR = "#38BDF8";

const agonistColorScratch = new THREE.Color(AGONIST_COLOR);
const antagonistColorScratch = new THREE.Color(ANTAGONIST_COLOR);
const tautLowColorScratch = new THREE.Color(TAUT_LOW_COLOR);
const tautHighColorScratch = new THREE.Color(TAUT_HIGH_COLOR);
const slackColorScratch = new THREE.Color(SLACK_COLOR);
const tintScratch = new THREE.Color();

const KNEE_FLEXION_AGONISTS = ["biceps-femoris", "semitendinosus", "semimembranosus", "gracilis", "gastrocnemius", "sartorius"];
const KNEE_FLEXION_ANTAGONISTS = ["rectus-femoris", "vastus-lateralis", "vastus-medialis", "vastus-intermedius"];
const SHOULDER_ABDUCTION_AGONISTS = ["deltoid", "rotator-cuff", "trapezius", "serratus-anterior", "supraspinatus"];
const SHOULDER_ABDUCTION_ANTAGONISTS = ["pectoralis-major", "latissimus-dorsi", "teres-major"];
const SHOULDER_FLEXION_AGONISTS = ["deltoid", "pectoralis-major", "biceps-muscle", "serratus-anterior", "trapezius", "supraspinatus", "subscapularis", "pectoralis-minor"];
const SHOULDER_FLEXION_ANTAGONISTS = ["latissimus-dorsi", "triceps-brachii", "teres-major"];
const ELBOW_FLEXION_AGONISTS = ["biceps-muscle", "brachioradialis"];
const ELBOW_FLEXION_ANTAGONISTS = ["triceps-brachii"];
const HIP_FLEXION_AGONISTS = ["rectus-femoris", "adductor-longus", "adductor-brevis", "gracilis", "iliopsoas", "sartorius", "tensor-fasciae-latae"];
const HIP_FLEXION_ANTAGONISTS = ["gluteus-maximus", "biceps-femoris", "semitendinosus", "semimembranosus", "piriformis"];
const PLANTARFLEXION_AGONISTS = ["gastrocnemius", "soleus"];
const PLANTARFLEXION_ANTAGONISTS = ["tibialis-anterior"];
const DORSIFLEXION_AGONISTS = ["tibialis-anterior"];
const DORSIFLEXION_ANTAGONISTS = ["gastrocnemius", "soleus"];
const HIP_ABDUCTION_AGONISTS = ["gluteus-medius", "gluteus-minimus", "tensor-fasciae-latae", "piriformis", "sartorius"];
const HIP_ABDUCTION_ANTAGONISTS = ["adductor-longus", "adductor-brevis", "adductor-magnus", "gracilis"];
const WRIST_FLEXION_AGONISTS = ["flexor-carpi-radialis", "flexor-digitorum-superficialis", "flexor-digitorum-profundus"];
const WRIST_FLEXION_ANTAGONISTS = ["extensor-carpi-radialis-longus", "extensor-carpi-radialis-brevis", "extensor-digitorum", "extensor-carpi-ulnaris"];

function signedContribution(baseId: string, agonists: string[], antagonists: string[], intensity: number) {
  if (intensity <= 0) return 0;
  if (agonists.includes(baseId)) return intensity;
  if (antagonists.includes(baseId)) return -intensity;
  return 0;
}

export function getMuscleActivation(structureId: string, angles: Record<JointId, number>): MuscleActivationState | null {
  if (structureId === "sternocleidomastoid-right") {
    const turningLeft = smoothstep(3, 45, angles.neck);
    const turningRight = smoothstep(3, 45, -angles.neck);
    const scoreRight = turningLeft - turningRight;
    if (Math.abs(scoreRight) < 0.04) return null;
    return { role: scoreRight > 0 ? "agonist" : "antagonist", intensity: Math.abs(scoreRight) };
  }
  if (!structureId.endsWith("-left") && !structureId.endsWith("-right")) return null;
  const baseId = structureId.endsWith("-left") ? structureId.slice(0, -"-left".length) : structureId.slice(0, -"-right".length);
  if (baseId === "sternocleidomastoid") {
    const turningLeft = smoothstep(3, 45, angles.neck);
    const turningRight = smoothstep(3, 45, -angles.neck);
    const scoreScm = turningRight - turningLeft;
    if (Math.abs(scoreScm) < 0.04) return null;
    return { role: scoreScm > 0 ? "agonist" : "antagonist", intensity: Math.abs(scoreScm) };
  }
  const knee = smoothstep(3, 125, angles.knee);
  const shAbd = smoothstep(3, 135, angles.shoulder);
  const shFlex = smoothstep(3, 145, angles["shoulder-flexion"]);
  const elbow = smoothstep(3, 125, angles.elbow);
  const hip = smoothstep(3, 100, angles.hip);
  const anklePlantar = smoothstep(3, 40, angles.ankle);
  const ankleDorsi = smoothstep(3, 22, -angles.ankle);
  const hipAbd = smoothstep(3, 42, angles["hip-abduction"]);
  const wristFlex = smoothstep(3, 60, angles.wrist);
  const wristExt = smoothstep(3, 42, -angles.wrist);

  let score = 0;
  score += signedContribution(baseId, KNEE_FLEXION_AGONISTS, KNEE_FLEXION_ANTAGONISTS, knee);
  score += signedContribution(baseId, SHOULDER_ABDUCTION_AGONISTS, SHOULDER_ABDUCTION_ANTAGONISTS, shAbd);
  score += signedContribution(baseId, SHOULDER_FLEXION_AGONISTS, SHOULDER_FLEXION_ANTAGONISTS, shFlex);
  score += signedContribution(baseId, ELBOW_FLEXION_AGONISTS, ELBOW_FLEXION_ANTAGONISTS, elbow);
  score += signedContribution(baseId, HIP_FLEXION_AGONISTS, HIP_FLEXION_ANTAGONISTS, hip);
  score += signedContribution(baseId, PLANTARFLEXION_AGONISTS, PLANTARFLEXION_ANTAGONISTS, anklePlantar);
  score += signedContribution(baseId, DORSIFLEXION_AGONISTS, DORSIFLEXION_ANTAGONISTS, ankleDorsi);
  score += signedContribution(baseId, HIP_ABDUCTION_AGONISTS, HIP_ABDUCTION_ANTAGONISTS, hipAbd);
  score += signedContribution(baseId, WRIST_FLEXION_AGONISTS, WRIST_FLEXION_ANTAGONISTS, wristFlex);
  score += signedContribution(baseId, WRIST_FLEXION_ANTAGONISTS, WRIST_FLEXION_AGONISTS, wristExt);

  score = Math.max(-1, Math.min(1, score));
  if (Math.abs(score) < 0.04) return null;
  return { role: score > 0 ? "agonist" : "antagonist", intensity: Math.abs(score) };
}

interface StrainEndpoints {
  from: Vec3;
  fromSegment: KinematicSegment;
  to: Vec3;
  toSegment: KinematicSegment;
}

const STRAIN_ENDPOINTS: Record<string, StrainEndpoints> = {
  "acl-left": { from: [0.256, -0.288, -0.118], fromSegment: "left-thigh", to: [0.232, -0.342, -0.052], toSegment: "left-lower-leg" },
  "pcl-left": { from: [0.208, -0.285, -0.112], fromSegment: "left-thigh", to: [0.236, -0.360, -0.145], toSegment: "left-lower-leg" },
  "mcl-left": { from: [0.118, -0.265, -0.090], fromSegment: "left-thigh", to: [0.132, -0.435, -0.088], toSegment: "left-lower-leg" },
  "lcl-left": { from: [0.348, -0.262, -0.105], fromSegment: "left-thigh", to: [0.344, -0.402, -0.138], toSegment: "left-lower-leg" },
  "quadriceps-tendon-left": { from: [0.262, -0.020, 0.036], fromSegment: "left-thigh", to: [0.264, -0.252, 0.016], toSegment: "left-patella" },
  "patellar-ligament-left": { from: [0.258, -0.342, 0.010], fromSegment: "left-patella", to: [0.278, -0.465, 0.008], toSegment: "left-lower-leg" },
  "hamstring-tendons-left": { from: [0.220, -0.200, -0.175], fromSegment: "left-thigh", to: [0.220, -0.460, -0.145], toSegment: "left-lower-leg" },
  "coracoclavicular-ligament-left": { from: [0.396, 2.735, -0.149], fromSegment: "left-clavicle", to: [0.414, 2.674, -0.062], toSegment: "left-scapula" },
  "glenohumeral-ligaments-left": { from: [0.448, 2.565, -0.118], fromSegment: "left-scapula", to: [0.537, 2.505, -0.080], toSegment: "left-upper-arm" },
  "biceps-tendon-left": { from: [0.434, 2.677, -0.065], fromSegment: "left-scapula", to: [0.555, 2.450, -0.065], toSegment: "left-upper-arm" },
  "achilles-left": { from: [0.220, -0.850, -0.195], fromSegment: "left-lower-leg", to: [0.215, -1.610, -0.245], toSegment: "left-foot" },
  "deltoid-ligament-left": { from: [0.149, -1.488, -0.098], fromSegment: "left-lower-leg", to: [0.186, -1.583, -0.103], toSegment: "left-foot" },
  "atfl-left": { from: [0.305, -1.522, -0.113], fromSegment: "left-lower-leg", to: [0.267, -1.549, -0.042], toSegment: "left-foot" },
  "cfl-left": { from: [0.301, -1.545, -0.155], fromSegment: "left-lower-leg", to: [0.284, -1.610, -0.141], toSegment: "left-foot" },
  "ptfl-left": { from: [0.298, -1.546, -0.171], fromSegment: "left-lower-leg", to: [0.263, -1.560, -0.149], toSegment: "left-foot" },
};

for (const [id, endpoints] of Object.entries({ ...STRAIN_ENDPOINTS })) {
  if (!id.endsWith("-left")) continue;
  const rightId = `${id.slice(0, -"-left".length)}-right`;
  const mirrorSegment = (segment: KinematicSegment): KinematicSegment =>
    (segment.startsWith("left-") ? `right-${segment.slice("left-".length)}` : segment) as KinematicSegment;
  STRAIN_ENDPOINTS[rightId] = {
    from: mirrorX(endpoints.from),
    fromSegment: mirrorSegment(endpoints.fromSegment),
    to: mirrorX(endpoints.to),
    toSegment: mirrorSegment(endpoints.toSegment),
  };
}

export function biomechanicsEligibleSide(structureId: string, side: ArticulationSide): boolean {
  if (structureId.startsWith("sternocleidomastoid-")) return true;
  if (structureId.endsWith("-left")) return side !== "right";
  if (structureId.endsWith("-right")) return side !== "left";
  return false;
}

function distanceBetween(a: Vec3, b: Vec3) {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export function getConnectiveTissueStrain(structureId: string, angles: Record<JointId, number>, side: ArticulationSide = "left"): TissueStrainState | null {
  const endpoints = STRAIN_ENDPOINTS[structureId];
  if (!endpoints) return null;
  const restLength = distanceBetween(endpoints.from, endpoints.to);
  const currentFrom = transformWorldPointForSegment(endpoints.from, endpoints.fromSegment, angles, side);
  const currentTo = transformWorldPointForSegment(endpoints.to, endpoints.toSegment, angles, side);
  const currentLength = distanceBetween(currentFrom, currentTo);
  const strain = (currentLength - restLength) / Math.max(restLength, 1e-5);
  if (Math.abs(strain) < 0.02) return null;
  const intensity = Math.min(1, (Math.abs(strain) - 0.02) / 0.18);
  return { state: strain > 0 ? "taut" : "slack", strain, intensity };
}

export function applyBiomechanicsToEntry(
  entry: RealMeshEntry,
  state: ReturnType<typeof useAnatomyViewerStore.getState>,
  angles: Record<JointId, number>,
) {
  if (!state.showBiomechanics) return;
  if (state.selectedIds.includes(entry.structure.id) || state.hoveredId === entry.structure.id) return;

  if (entry.structure.type === "muscle") {
    const activation = getMuscleActivation(entry.structure.id, angles);
    if (!activation) return;
    tintScratch.copy(activation.role === "agonist" ? agonistColorScratch : antagonistColorScratch);
    entry.material.color.lerp(tintScratch, activation.intensity * 0.55);
    entry.material.emissive.copy(tintScratch);
    entry.material.emissiveIntensity = 0.08 + 0.26 * activation.intensity;
    return;
  }

  if (entry.structure.type === "ligament" || entry.structure.type === "tendon") {
    const strain = getConnectiveTissueStrain(entry.structure.id, angles, state.articulationSide);
    if (!strain) return;
    if (strain.state === "taut") {
      tintScratch.copy(tautLowColorScratch).lerp(tautHighColorScratch, strain.intensity);
    } else {
      tintScratch.copy(slackColorScratch);
    }
    entry.material.color.lerp(tintScratch, 0.35 + 0.35 * strain.intensity);
    entry.material.emissive.copy(tintScratch);
    entry.material.emissiveIntensity = 0.08 + 0.24 * strain.intensity;
  }
}

export function createOverlayAngleTracker(): number[] {
  return new Array(9).fill(Number.NaN) as number[];
}

export function biomechanicsAnglesChanged(lastAngles: number[], angles: Record<JointId, number>) {
  const keys = [angles.knee, angles.shoulder, angles["shoulder-flexion"], angles.elbow, angles.wrist, angles.hip, angles["hip-abduction"], angles.ankle, angles.neck];
  let changed = false;
  for (let index = 0; index < keys.length; index += 1) {
    if (Number.isNaN(lastAngles[index]) || Math.abs(keys[index] - lastAngles[index]) >= 0.01) {
      changed = true;
    }
    lastAngles[index] = keys[index];
  }
  return changed;
}

export function applyBiomechanicsOverlayToEntries(
  entries: RealMeshEntry[],
  state: ReturnType<typeof useAnatomyViewerStore.getState>,
  applyEntry: (entry: RealMeshEntry, state: ReturnType<typeof useAnatomyViewerStore.getState>) => void,
) {
  if (!state.showBiomechanics) return;
  for (const entry of entries) {
    if (biomechanicsEligibleSide(entry.structure.id, state.articulationSide) && entry.structure.type !== "bone") applyEntry(entry, state);
  }
}

import type { JointId } from "@/features/anatomy/scene/joint-kinematics";

export interface MovementDefinition {
  id: string;
  label: string;
  joint: string;
  minAngle: number;
  maxAngle: number;
  neutralAngle: number;
  presets: { label: string; angle: number }[];
}

export const JOINT_MOVEMENTS: Record<JointId, MovementDefinition> = {
  knee: {
    id: "left-knee-flexion",
    label: "Left knee flexion",
    joint: "Knee joint",
    minAngle: 0,
    maxAngle: 135,
    neutralAngle: 0,
    presets: [
      { label: "Neutral 0°", angle: 0 },
      { label: "Flexion 90°", angle: 90 },
      { label: "Deep 125°", angle: 125 },
    ],
  },
  shoulder: {
    id: "left-shoulder-abduction",
    label: "Left shoulder abduction",
    joint: "Shoulder joint",
    minAngle: 0,
    maxAngle: 140,
    neutralAngle: 0,
    presets: [
      { label: "Neutral 0°", angle: 0 },
      { label: "Abduct 90°", angle: 90 },
      { label: "Overhead 135°", angle: 135 },
    ],
  },
  "shoulder-flexion": {
    id: "left-shoulder-flexion",
    label: "Left shoulder flexion",
    joint: "Shoulder joint",
    minAngle: 0,
    maxAngle: 150,
    neutralAngle: 0,
    presets: [
      { label: "Neutral 0°", angle: 0 },
      { label: "Forward 90°", angle: 90 },
      { label: "Overhead 145°", angle: 145 },
    ],
  },
  elbow: {
    id: "left-elbow-flexion",
    label: "Left elbow flexion",
    joint: "Elbow joint",
    minAngle: 0,
    maxAngle: 135,
    neutralAngle: 0,
    presets: [
      { label: "Neutral 0°", angle: 0 },
      { label: "Mid 70°", angle: 70 },
      { label: "Flexed 125°", angle: 125 },
    ],
  },
  hip: {
    id: "left-hip-flexion",
    label: "Left hip flexion",
    joint: "Hip joint",
    minAngle: 0,
    maxAngle: 115,
    neutralAngle: 0,
    presets: [
      { label: "Neutral 0°", angle: 0 },
      { label: "Step 45°", angle: 45 },
      { label: "Flexed 95°", angle: 95 },
    ],
  },
  wrist: {
    id: "left-wrist-flexion",
    label: "Left wrist flexion / extension",
    joint: "Wrist joint",
    minAngle: -45,
    maxAngle: 65,
    neutralAngle: 0,
    presets: [
      { label: "Extend -40°", angle: -40 },
      { label: "Neutral 0°", angle: 0 },
      { label: "Flex 60°", angle: 60 },
    ],
  },
  "hip-abduction": {
    id: "left-hip-abduction",
    label: "Left hip abduction",
    joint: "Hip joint",
    minAngle: 0,
    maxAngle: 45,
    neutralAngle: 0,
    presets: [
      { label: "Neutral 0°", angle: 0 },
      { label: "Mid 25°", angle: 25 },
      { label: "Wide 45°", angle: 45 },
    ],
  },
  neck: {
    id: "cervical-rotation",
    label: "Cervical spine rotation",
    joint: "Cervical spine",
    minAngle: -55,
    maxAngle: 55,
    neutralAngle: 0,
    presets: [
      { label: "Right -45°", angle: -45 },
      { label: "Neutral 0°", angle: 0 },
      { label: "Left 45°", angle: 45 },
    ],
  },
  ankle: {
    id: "left-ankle-flexion",
    label: "Left ankle flexion",
    joint: "Ankle joint",
    minAngle: -25,
    maxAngle: 45,
    neutralAngle: 0,
    presets: [
      { label: "Dorsiflex -20°", angle: -20 },
      { label: "Neutral 0°", angle: 0 },
      { label: "Plantar 40°", angle: 40 },
    ],
  },
};

export const JOINT_MOVEMENT_LIST: MovementDefinition[] = Object.values(JOINT_MOVEMENTS);
export const KNEE_FLEXION_MOVEMENT = JOINT_MOVEMENTS.knee;

export interface LearningStep {
  structureId: string;
  title: string;
  note: string;
}

export const KNEE_TOUR: LearningStep[] = [
  {
    structureId: "femur-left",
    title: "Femur",
    note: "The thigh bone forms the upper half of the knee joint and carries load into the leg.",
  },
  {
    structureId: "tibia-left",
    title: "Tibia",
    note: "The shinbone forms the lower weight-bearing surface of the knee.",
  },
  {
    structureId: "patella-left",
    title: "Patella",
    note: "The kneecap improves the leverage of the extensor mechanism.",
  },
  {
    structureId: "acl-left",
    title: "ACL",
    note: "The anterior cruciate ligament limits forward tibial translation and helps control rotation.",
  },
  {
    structureId: "pcl-left",
    title: "PCL",
    note: "The posterior cruciate ligament is the main restraint to backward tibial translation.",
  },
  {
    structureId: "mcl-left",
    title: "MCL",
    note: "The medial collateral ligament protects the inner knee against valgus opening.",
  },
  {
    structureId: "lcl-left",
    title: "LCL",
    note: "The lateral collateral ligament supports the outer knee and resists varus stress.",
  },
];

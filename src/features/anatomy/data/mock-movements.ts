export interface MovementDefinition {
  id: string;
  label: string;
  joint: string;
  minAngle: number;
  maxAngle: number;
  neutralAngle: number;
  presets: { label: string; angle: number }[];
}

export const KNEE_FLEXION_MOVEMENT: MovementDefinition = {
  id: "left-knee-flexion",
  label: "Left knee flexion",
  joint: "Knee joint",
  minAngle: 0,
  maxAngle: 135,
  neutralAngle: 0,
  presets: [
    { label: "Neutral", angle: 0 },
    { label: "Flexion", angle: 90 },
    { label: "Extension", angle: 5 },
  ],
};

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

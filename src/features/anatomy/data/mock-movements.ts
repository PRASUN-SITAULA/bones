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

export type LearningTourId = "knee" | "shoulder" | "elbow" | "hip" | "ankle";

export interface LearningStep {
  structureId: string;
  title: string;
  note: string;
  demoPose?: { joint: JointId; angle: number };
}

export interface LearningTour {
  id: LearningTourId;
  shortLabel: string;
  title: string;
  defaultJoint: JointId;
  steps: LearningStep[];
}

export const LEARNING_TOURS: LearningTour[] = [
  {
    id: "knee",
    shortLabel: "Knee",
    title: "Explore the knee joint",
    defaultJoint: "knee",
    steps: [
      { structureId: "femur-left", title: "Femur", note: "The thigh bone forms the upper half of the knee joint and carries load into the leg." },
      { structureId: "tibia-left", title: "Tibia", note: "The shinbone forms the lower weight-bearing surface of the knee." },
      { structureId: "patella-left", title: "Patella", note: "The kneecap glides along the femoral trochlea during flexion and improves the leverage of the extensor mechanism.", demoPose: { joint: "knee", angle: 65 } },
      { structureId: "meniscus-left", title: "Meniscus", note: "The meniscus absorbs shock and glides posteriorly with the rolling femoral condyles as the knee flexes.", demoPose: { joint: "knee", angle: 85 } },
      { structureId: "acl-left", title: "ACL", note: "The anterior cruciate ligament limits forward tibial translation and tightens as the knee approaches extension.", demoPose: { joint: "knee", angle: 15 } },
      { structureId: "pcl-left", title: "PCL", note: "The posterior cruciate ligament is the main restraint to backward tibial translation, tightening progressively in flexion.", demoPose: { joint: "knee", angle: 95 } },
      { structureId: "mcl-left", title: "MCL", note: "The medial collateral ligament protects the inner knee against valgus opening.", demoPose: { joint: "knee", angle: 25 } },
      { structureId: "lcl-left", title: "LCL", note: "The lateral collateral ligament supports the outer knee and resists varus stress, taut near extension.", demoPose: { joint: "knee", angle: 10 } },
    ],
  },
  {
    id: "shoulder",
    shortLabel: "Shoulder",
    title: "Explore the shoulder complex",
    defaultJoint: "shoulder",
    steps: [
      { structureId: "clavicle-left", title: "Clavicle", note: "The collarbone acts as a strut that suspends the arm from the sternum and elevates at the sternoclavicular joint as the arm rises.", demoPose: { joint: "shoulder", angle: 90 } },
      { structureId: "scapula-left", title: "Scapula", note: "The shoulder blade upwardly rotates in a roughly 2:1 scapulohumeral rhythm, orienting the glenoid beneath the rising arm.", demoPose: { joint: "shoulder", angle: 110 } },
      { structureId: "humerus-left", title: "Humerus", note: "The ball of the ball-and-socket joint: the humeral head enjoys the widest mobility of any joint in the body.", demoPose: { joint: "shoulder-flexion", angle: 95 } },
      { structureId: "coracoclavicular-ligament-left", title: "Coracoclavicular Ligament", note: "The conoid and trapezoid ligaments suspend the scapula from the clavicle, transmitting clavicular elevation into scapular rotation.", demoPose: { joint: "shoulder", angle: 75 } },
      { structureId: "glenohumeral-ligaments-left", title: "Glenohumeral Ligaments", note: "The capsular ligaments form a hammock beneath the humeral head that tightens as the arm goes overhead.", demoPose: { joint: "shoulder", angle: 115 } },
      { structureId: "rotator-cuff-left", title: "Rotator Cuff", note: "The cuff compresses the humeral head into the glenoid socket, steering the ball while the deltoid powers elevation.", demoPose: { joint: "shoulder", angle: 60 } },
      { structureId: "deltoid-left", title: "Deltoid", note: "The deltoid is the prime mover of shoulder abduction — watch it activate as the arm rises away from the body.", demoPose: { joint: "shoulder", angle: 90 } },
    ],
  },
  {
    id: "elbow",
    shortLabel: "Elbow",
    title: "Explore the elbow & forearm",
    defaultJoint: "elbow",
    steps: [
      { structureId: "humerus-left", title: "Distal Humerus", note: "The trochlea and capitellum form the hinge surfaces of the elbow, guiding pure flexion and extension." },
      { structureId: "ulna-left", title: "Ulna", note: "The olecranon and trochlear notch of the ulna wrap the humeral trochlea, giving the hinge its bony stability.", demoPose: { joint: "elbow", angle: 70 } },
      { structureId: "radius-left", title: "Radius", note: "The radial head rotates for forearm pronation while the radial tuberosity anchors the biceps tendon.", demoPose: { joint: "elbow", angle: 85 } },
      { structureId: "biceps-muscle-left", title: "Biceps Brachii", note: "The prime elbow flexor and supinator — watch its belly shorten and bulge as flexion increases.", demoPose: { joint: "elbow", angle: 95 } },
      { structureId: "triceps-brachii-left", title: "Triceps Brachii", note: "The posterior antagonist lengthens across the olecranon as the elbow flexes, controlling the descent eccentrically.", demoPose: { joint: "elbow", angle: 110 } },
      { structureId: "brachioradialis-left", title: "Brachioradialis", note: "This lateral elbow flexor spans the supracondylar ridge of the humerus into the distal radius.", demoPose: { joint: "elbow", angle: 80 } },
    ],
  },
  {
    id: "hip",
    shortLabel: "Hip",
    title: "Explore the hip & pelvis",
    defaultJoint: "hip",
    steps: [
      { structureId: "pelvis", title: "Pelvis", note: "The acetabular socket of the pelvis cradles the femoral head and transfers trunk load into the legs." },
      { structureId: "femur-left", title: "Proximal Femur", note: "The femoral head and neck articulate deeply within the acetabulum, combining stability with large-range motion.", demoPose: { joint: "hip", angle: 50 } },
      { structureId: "gluteus-medius-left", title: "Gluteus Medius", note: "The prime hip abductor and pelvic leveler — it contracts to lift the leg sideways and keeps the pelvis level in single-leg stance.", demoPose: { joint: "hip-abduction", angle: 30 } },
      { structureId: "gluteus-maximus-left", title: "Gluteus Maximus", note: "The powerful hip extensor lengthens as the hip flexes forward, storing elastic energy for extension.", demoPose: { joint: "hip", angle: 75 } },
      { structureId: "rectus-femoris-left", title: "Rectus Femoris", note: "A biarticular muscle: it flexes the hip and extends the knee, so its length depends on both joints.", demoPose: { joint: "hip", angle: 70 } },
      { structureId: "adductor-longus-left", title: "Adductor Longus", note: "This medial thigh adductor lengthens and resists as the hip abducts away from the midline.", demoPose: { joint: "hip-abduction", angle: 35 } },
    ],
  },
  {
    id: "ankle",
    shortLabel: "Ankle",
    title: "Explore the ankle & foot",
    defaultJoint: "ankle",
    steps: [
      { structureId: "tibia-left", title: "Distal Tibia", note: "The tibial plafond and medial malleolus form the roof and inner wall of the ankle mortise." },
      { structureId: "fibula-left", title: "Distal Fibula", note: "The lateral malleolus completes the mortise, stabilizing the talus against lateral shift." },
      { structureId: "talus-left", title: "Talus", note: "The wedge-shaped trochlea of the talus locks tightly into the mortise during dorsiflexion.", demoPose: { joint: "ankle", angle: -15 } },
      { structureId: "calcaneus-left", title: "Calcaneus", note: "The heel bone forms the lever arm through which the calf muscles plantarflex the foot.", demoPose: { joint: "ankle", angle: 30 } },
      { structureId: "achilles-left", title: "Achilles Tendon", note: "The strongest tendon in the body tensions as the ankle dorsiflexes, storing elastic energy for push-off.", demoPose: { joint: "ankle", angle: -18 } },
      { structureId: "atfl-left", title: "ATFL", note: "The anterior talofibular ligament is the primary lateral restraint, drawn taut in plantarflexion — the classic sprain position.", demoPose: { joint: "ankle", angle: 32 } },
      { structureId: "deltoid-ligament-left", title: "Deltoid Ligament", note: "This broad medial fan resists eversion, linking the medial malleolus to the talus and calcaneus.", demoPose: { joint: "ankle", angle: 15 } },
    ],
  },
];

export const learningTourById = new Map(LEARNING_TOURS.map((tour) => [tour.id, tour]));
export const KNEE_TOUR: LearningStep[] = LEARNING_TOURS[0].steps;

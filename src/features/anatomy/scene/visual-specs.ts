import type { StructureSide, Vec3 } from "@/features/anatomy/types/anatomy";

export type PrimitiveSpec =
  | {
      kind: "capsule";
      from: Vec3;
      to: Vec3;
      radius: number;
      bulbs?: boolean;
      color?: string;
      opacity?: number;
    }
  | {
      kind: "ellipsoid";
      position: Vec3;
      scale: Vec3;
      rotation?: Vec3;
      color?: string;
      opacity?: number;
    }
  | {
      kind: "box";
      position: Vec3;
      size: Vec3;
      rotation?: Vec3;
      color?: string;
      opacity?: number;
    }
  | {
      kind: "tube";
      points: Vec3[];
      radius: number;
      color?: string;
      opacity?: number;
    }
  | {
      kind: "torus";
      position: Vec3;
      rotation?: Vec3;
      radius: number;
      tube: number;
      scale?: Vec3;
      color?: string;
      opacity?: number;
    };

const sx = (side: StructureSide, x: number) => (side === "left" ? x : -x);
const p = (side: StructureSide, x: number, y: number, z: number): Vec3 => [sx(side, x), y, z];

export function parseSidedId(id: string): { baseId: string; side: StructureSide | null } {
  if (id.endsWith("-left")) return { baseId: id.slice(0, -5), side: "left" };
  if (id.endsWith("-right")) return { baseId: id.slice(0, -6), side: "right" };
  return { baseId: id, side: null };
}

const longBone = (
  side: StructureSide,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  radius: number,
): PrimitiveSpec[] => [
  { kind: "capsule", from: p(side, x1, y1, z1), to: p(side, x2, y2, z2), radius, bulbs: true },
];

function vertebraSpecs(startY: number, count: number, spacing: number, radius: number): PrimitiveSpec[] {
  const specs: PrimitiveSpec[] = [];
  for (let index = 0; index < count; index += 1) {
    const y = startY - index * spacing;
    specs.push({ kind: "ellipsoid", position: [0, y, -0.08], scale: [radius * 1.35, radius, radius * 1.05] });
    specs.push({ kind: "capsule", from: [-radius * 2.1, y, -0.09], to: [radius * 2.1, y, -0.09], radius: radius * 0.28 });
    specs.push({ kind: "capsule", from: [0, y, -0.12], to: [0, y - spacing * 0.25, -0.25], radius: radius * 0.32 });
  }
  return specs;
}

function ribSpecs(): PrimitiveSpec[] {
  const specs: PrimitiveSpec[] = [];
  for (let rib = 0; rib < 8; rib += 1) {
    const y = 2.72 - rib * 0.105;
    const width = 0.43 + rib * 0.022;
    for (const side of [-1, 1] as const) {
      specs.push({
        kind: "tube",
        radius: 0.018,
        points: [
          [side * 0.07, y, -0.12],
          [side * width * 0.65, y - 0.015, -0.18],
          [side * width, y - 0.045, -0.02],
          [side * width * 0.82, y - 0.08, 0.17],
          [side * 0.1, y - 0.07, 0.24],
        ],
      });
    }
  }
  return specs;
}

function handSpecs(side: StructureSide): PrimitiveSpec[] {
  const specs: PrimitiveSpec[] = [
    { kind: "ellipsoid", position: p(side, 0.86, 0.61, 0.04), scale: [0.1, 0.09, 0.07] },
    { kind: "ellipsoid", position: p(side, 0.93, 0.59, 0.04), scale: [0.09, 0.08, 0.065] },
  ];
  for (let finger = 0; finger < 5; finger += 1) {
    const spread = (finger - 2) * 0.045;
    const baseX = 0.88 + spread * (side === "left" ? -1 : 1);
    const length = finger === 0 ? 0.15 : 0.24 - Math.abs(finger - 2) * 0.025;
    specs.push({
      kind: "capsule",
      from: p(side, baseX, 0.53, 0.05),
      to: p(side, baseX + spread * 0.2, 0.53 - length, 0.05),
      radius: finger === 0 ? 0.018 : 0.014,
    });
    specs.push({
      kind: "capsule",
      from: p(side, baseX + spread * 0.2, 0.53 - length, 0.05),
      to: p(side, baseX + spread * 0.3, 0.45 - length * 1.45, 0.05),
      radius: finger === 0 ? 0.014 : 0.011,
    });
  }
  return specs;
}

function footSpecs(side: StructureSide): PrimitiveSpec[] {
  const specs: PrimitiveSpec[] = [
    { kind: "ellipsoid", position: p(side, 0.33, -1.66, 0.1), scale: [0.11, 0.07, 0.13] },
    { kind: "ellipsoid", position: p(side, 0.33, -1.68, 0.25), scale: [0.12, 0.055, 0.16] },
  ];
  for (let toe = 0; toe < 5; toe += 1) {
    const spread = (toe - 2) * 0.037;
    const x = 0.33 + spread * (side === "left" ? -1 : 1);
    const length = toe === 0 ? 0.16 : 0.12 - Math.abs(toe - 2) * 0.012;
    specs.push({
      kind: "capsule",
      from: p(side, x, -1.68, 0.28),
      to: p(side, x + spread * 0.15, -1.69, 0.28 + length),
      radius: toe === 0 ? 0.018 : 0.013,
    });
  }
  return specs;
}

function sidedBoneSpecs(baseId: string, side: StructureSide): PrimitiveSpec[] {
  switch (baseId) {
    case "clavicle":
      return [
        {
          kind: "tube",
          radius: 0.04,
          points: [p(side, 0.08, 2.76, 0.18), p(side, 0.32, 2.82, 0.16), p(side, 0.58, 2.75, 0.04)],
        },
        { kind: "ellipsoid", position: p(side, 0.1, 2.76, 0.18), scale: [0.07, 0.055, 0.05] },
        { kind: "ellipsoid", position: p(side, 0.58, 2.75, 0.04), scale: [0.075, 0.05, 0.05] },
      ];
    case "scapula":
      return [
        { kind: "ellipsoid", position: p(side, 0.5, 2.4, -0.2), scale: [0.28, 0.42, 0.055], rotation: [0.08, sx(side, -0.2), sx(side, 0.15)] },
        { kind: "tube", radius: 0.025, points: [p(side, 0.35, 2.58, -0.15), p(side, 0.58, 2.5, -0.1), p(side, 0.67, 2.55, 0)] },
        { kind: "ellipsoid", position: p(side, 0.66, 2.57, 0), scale: [0.09, 0.08, 0.075] },
      ];
    case "humerus":
      return [
        ...longBone(side, 0.67, 2.55, 0, 0.78, 1.58, 0, 0.075),
        { kind: "ellipsoid", position: p(side, 0.66, 2.58, 0), scale: [0.12, 0.11, 0.11] },
        { kind: "ellipsoid", position: p(side, 0.78, 1.56, 0.03), scale: [0.11, 0.075, 0.09] },
      ];
    case "radius":
      return longBone(side, 0.85, 1.52, 0.04, 0.93, 0.69, 0.04, 0.047);
    case "ulna":
      return longBone(side, 0.76, 1.55, -0.03, 0.82, 0.7, -0.02, 0.052);
    case "hand-bones":
      return handSpecs(side);
    case "femur":
      return [
        ...longBone(side, 0.3, 0.76, 0, 0.3, -0.38, 0, 0.095),
        { kind: "capsule", from: p(side, 0.27, 0.8, 0), to: p(side, 0.14, 0.91, 0.01), radius: 0.07 },
        { kind: "ellipsoid", position: p(side, 0.12, 0.91, 0.01), scale: [0.12, 0.12, 0.12] },
        { kind: "ellipsoid", position: p(side, 0.22, -0.4, 0.02), scale: [0.105, 0.1, 0.12] },
        { kind: "ellipsoid", position: p(side, 0.39, -0.4, 0.01), scale: [0.105, 0.1, 0.12] },
      ];
    case "patella":
      return [{ kind: "ellipsoid", position: p(side, 0.3, -0.43, 0.16), scale: [0.1, 0.12, 0.05] }];
    case "tibia":
      return [
        ...longBone(side, 0.3, -0.52, 0, 0.31, -1.48, 0, 0.085),
        { kind: "ellipsoid", position: p(side, 0.3, -0.5, 0.01), scale: [0.17, 0.07, 0.13] },
        { kind: "ellipsoid", position: p(side, 0.24, -1.48, 0.02), scale: [0.06, 0.09, 0.055] },
      ];
    case "fibula":
      return [
        ...longBone(side, 0.44, -0.58, -0.02, 0.43, -1.47, -0.02, 0.038),
        { kind: "ellipsoid", position: p(side, 0.44, -0.58, -0.02), scale: [0.07, 0.065, 0.06] },
        { kind: "ellipsoid", position: p(side, 0.43, -1.48, -0.01), scale: [0.055, 0.085, 0.055] },
      ];
    case "talus":
      return [{ kind: "ellipsoid", position: p(side, 0.32, -1.52, 0.03), scale: [0.11, 0.085, 0.13] }];
    case "calcaneus":
      return [
        { kind: "ellipsoid", position: p(side, 0.32, -1.63, -0.12), scale: [0.11, 0.09, 0.16], rotation: [0.12, 0, 0] },
        { kind: "box", position: p(side, 0.32, -1.68, -0.18), size: [0.16, 0.08, 0.18] },
      ];
    case "foot-bones":
      return footSpecs(side);
    default:
      return [];
  }
}

function sidedSoftTissueSpecs(baseId: string, side: StructureSide): PrimitiveSpec[] {
  switch (baseId) {
    case "deltoid-ligament":
      return [
        { kind: "capsule", from: p(side, 0.17, -1.48, -0.07), to: p(side, 0.25, -1.58, -0.06), radius: 0.025, opacity: 0.72 },
        { kind: "capsule", from: p(side, 0.17, -1.48, -0.08), to: p(side, 0.27, -1.64, -0.16), radius: 0.022 },
      ];
    case "atfl":
      return [{ kind: "capsule", from: p(side, 0.32, -1.5, -0.06), to: p(side, 0.25, -1.55, 0.01), radius: 0.018 }];
    case "cfl":
      return [{ kind: "capsule", from: p(side, 0.32, -1.51, -0.1), to: p(side, 0.25, -1.64, -0.17), radius: 0.018 }];
    case "ptfl":
      return [{ kind: "capsule", from: p(side, 0.31, -1.51, -0.17), to: p(side, 0.24, -1.55, -0.19), radius: 0.018 }];
    case "coracoclavicular-ligament":
      return [
        { kind: "capsule", from: p(side, 0.39, 2.72, 0.02), to: p(side, 0.49, 2.55, -0.06), radius: 0.03, opacity: 0.74 },
        { kind: "capsule", from: p(side, 0.35, 2.72, 0.02), to: p(side, 0.47, 2.55, -0.06), radius: 0.025 },
      ];
    case "glenohumeral-ligaments":
      return [
        { kind: "capsule", from: p(side, 0.46, 2.59, -0.03), to: p(side, 0.56, 2.49, -0.03), radius: 0.02 },
        { kind: "capsule", from: p(side, 0.46, 2.55, -0.05), to: p(side, 0.57, 2.45, -0.05), radius: 0.018 },
      ];
    case "achilles":
      return [{ kind: "capsule", from: p(side, 0.24, -0.88, -0.18), to: p(side, 0.24, -1.61, -0.23), radius: 0.045 }];
    case "biceps-tendon":
      return [{ kind: "capsule", from: p(side, 0.49, 2.66, -0.01), to: p(side, 0.58, 2.34, 0.02), radius: 0.022 }];
    case "rotator-cuff":
      return [
        { kind: "capsule", from: p(side, 0.4, 2.55, -0.16), to: p(side, 0.56, 2.57, -0.08), radius: 0.025 },
        { kind: "capsule", from: p(side, 0.4, 2.43, -0.18), to: p(side, 0.57, 2.5, -0.07), radius: 0.022 },
        { kind: "capsule", from: p(side, 0.46, 2.64, -0.01), to: p(side, 0.57, 2.55, 0), radius: 0.02 },
      ];
    case "deltoid":
      return [
        { kind: "ellipsoid", position: p(side, 0.56, 2.43, -0.06), scale: [0.19, 0.33, 0.2], opacity: 0.72 },
        { kind: "capsule", from: p(side, 0.51, 2.66, -0.05), to: p(side, 0.62, 2.15, -0.06), radius: 0.13, opacity: 0.58 },
      ];
    case "biceps-muscle":
      return [{ kind: "capsule", from: p(side, 0.57, 2.36, 0), to: p(side, 0.67, 1.82, -0.02), radius: 0.105, opacity: 0.68 }];
    case "quadriceps-muscle":
      return [
        { kind: "capsule", from: p(side, 0.28, 0.68, 0.1), to: p(side, 0.3, -0.25, 0.13), radius: 0.14, opacity: 0.6 },
        { kind: "capsule", from: p(side, 0.39, 0.62, 0.04), to: p(side, 0.37, -0.26, 0.08), radius: 0.09, opacity: 0.52 },
      ];
    case "hamstrings":
      return [
        { kind: "capsule", from: p(side, 0.25, 0.72, -0.11), to: p(side, 0.25, -0.28, -0.14), radius: 0.105, opacity: 0.56 },
        { kind: "capsule", from: p(side, 0.39, 0.68, -0.1), to: p(side, 0.4, -0.33, -0.12), radius: 0.085, opacity: 0.52 },
      ];
    case "gastrocnemius":
      return [
        { kind: "capsule", from: p(side, 0.2, -0.48, -0.13), to: p(side, 0.22, -1.15, -0.19), radius: 0.095, opacity: 0.56 },
        { kind: "capsule", from: p(side, 0.31, -0.48, -0.13), to: p(side, 0.31, -1.15, -0.19), radius: 0.085, opacity: 0.52 },
      ];
    case "shoulder-joint":
      return [{ kind: "ellipsoid", position: p(side, 0.5, 2.56, -0.07), scale: [0.12, 0.11, 0.11], opacity: 0.16 }];
    case "elbow-joint":
      return [{ kind: "ellipsoid", position: p(side, 0.69, 1.77, -0.07), scale: [0.1, 0.08, 0.09], opacity: 0.16 }];
    case "hip-joint":
      return [{ kind: "ellipsoid", position: p(side, 0.25, 1.08, -0.1), scale: [0.12, 0.11, 0.11], opacity: 0.16 }];
    case "knee-joint":
      return [{ kind: "ellipsoid", position: p(side, 0.24, -0.33, -0.04), scale: [0.12, 0.075, 0.1], opacity: 0.15 }];
    case "ankle-joint":
      return [{ kind: "ellipsoid", position: p(side, 0.23, -1.52, -0.1), scale: [0.1, 0.065, 0.09], opacity: 0.15 }];
    case "meniscus":
      return [
        { kind: "torus", position: p(side, 0.24, -0.34, -0.04), rotation: [Math.PI / 2, 0, 0], radius: 0.075, tube: 0.022, scale: [1, 0.72, 1], opacity: 0.65 },
      ];
    default:
      return [];
  }
}

function axialSpecs(baseId: string): PrimitiveSpec[] {
  switch (baseId) {
    case "skull":
      return [
        { kind: "ellipsoid", position: [0, 3.31, -0.03], scale: [0.35, 0.42, 0.37] },
        { kind: "ellipsoid", position: [0, 3.08, 0.12], scale: [0.24, 0.25, 0.17] },
        { kind: "ellipsoid", position: [-0.105, 3.17, 0.285], scale: [0.056, 0.036, 0.012], color: "#151B23", opacity: 0.66 },
        { kind: "ellipsoid", position: [0.105, 3.17, 0.285], scale: [0.056, 0.036, 0.012], color: "#151B23", opacity: 0.66 },
        { kind: "ellipsoid", position: [0, 3.07, 0.3], scale: [0.019, 0.043, 0.01], color: "#151B23", opacity: 0.64 },
        { kind: "capsule", from: [-0.17, 3.22, 0.285], to: [-0.045, 3.215, 0.305], radius: 0.018 },
        { kind: "capsule", from: [0.045, 3.215, 0.305], to: [0.17, 3.22, 0.285], radius: 0.018 },
        { kind: "tube", radius: 0.022, points: [[-0.27, 3.15, 0.02], [-0.22, 3.12, 0.13], [-0.12, 3.1, 0.22]] },
        { kind: "tube", radius: 0.022, points: [[0.27, 3.15, 0.02], [0.22, 3.12, 0.13], [0.12, 3.1, 0.22]] },
        { kind: "ellipsoid", position: [0, 3.02, 0.17], scale: [0.16, 0.11, 0.1] },
        { kind: "box", position: [0, 2.97, 0.16], size: [0.22, 0.065, 0.12] },
      ];
    case "mandible":
      return [
        {
          kind: "tube",
          radius: 0.045,
          points: [
            [-0.19, 3.03, 0.08],
            [-0.18, 2.95, 0.17],
            [0, 2.91, 0.22],
            [0.18, 2.95, 0.17],
            [0.19, 3.03, 0.08],
          ],
        },
        { kind: "ellipsoid", position: [-0.2, 3.06, 0.06], scale: [0.055, 0.1, 0.055] },
        { kind: "ellipsoid", position: [0.2, 3.06, 0.06], scale: [0.055, 0.1, 0.055] },
      ];
    case "cervical-vertebrae":
      return vertebraSpecs(3.0, 7, 0.075, 0.045);
    case "thoracic-vertebrae":
      return vertebraSpecs(2.72, 12, 0.075, 0.055);
    case "lumbar-vertebrae":
      return vertebraSpecs(1.78, 5, 0.105, 0.075);
    case "sacrum":
      return [
        { kind: "ellipsoid", position: [0, 0.98, -0.1], scale: [0.19, 0.25, 0.09] },
        { kind: "ellipsoid", position: [0, 0.78, -0.08], scale: [0.11, 0.14, 0.07] },
      ];
    case "sternum":
      return [
        { kind: "capsule", from: [0, 2.72, 0.22], to: [0, 2.04, 0.2], radius: 0.065, bulbs: true },
        { kind: "ellipsoid", position: [0, 2.75, 0.22], scale: [0.12, 0.07, 0.05] },
      ];
    case "ribs":
      return ribSpecs();
    case "pelvis":
      return [
        { kind: "ellipsoid", position: [-0.27, 0.94, -0.01], scale: [0.35, 0.19, 0.11], rotation: [0, 0.12, -0.28] },
        { kind: "ellipsoid", position: [0.27, 0.94, -0.01], scale: [0.35, 0.19, 0.11], rotation: [0, -0.12, 0.28] },
        { kind: "torus", position: [-0.28, 0.82, 0.02], rotation: [Math.PI / 2, 0, 0], radius: 0.11, tube: 0.04, opacity: 0.9 },
        { kind: "torus", position: [0.28, 0.82, 0.02], rotation: [Math.PI / 2, 0, 0], radius: 0.11, tube: 0.04, opacity: 0.9 },
        { kind: "tube", radius: 0.05, points: [[-0.25, 0.76, 0.08], [-0.12, 0.66, 0.17], [0, 0.67, 0.19], [0.12, 0.66, 0.17], [0.25, 0.76, 0.08]] },
      ];
    default:
      return [];
  }
}

export const DYNAMIC_KNEE_CONNECTOR_BASE_IDS = new Set([
  "acl",
  "pcl",
  "mcl",
  "lcl",
  "patellar-ligament",
  "patellar-tendon",
  "quadriceps-tendon",
  "hamstring-tendons",
]);

export const KNEE_MOVING_BASE_IDS = new Set([
  "tibia",
  "fibula",
  "talus",
  "calcaneus",
  "foot-bones",
  "achilles",
  "deltoid-ligament",
  "atfl",
  "cfl",
  "ptfl",
  "gastrocnemius",
  "soleus",
  "tibialis-anterior",
  "ankle-joint",
  "meniscus",
]);

const visualCache = new Map<string, PrimitiveSpec[]>();

export function getVisualSpecs(id: string): PrimitiveSpec[] {
  const cached = visualCache.get(id);
  if (cached) return cached;
  const { baseId, side } = parseSidedId(id);
  let specs: PrimitiveSpec[] = [];
  if (!DYNAMIC_KNEE_CONNECTOR_BASE_IDS.has(baseId)) {
    specs = side ? [...sidedBoneSpecs(baseId, side), ...sidedSoftTissueSpecs(baseId, side)] : axialSpecs(baseId);
  }
  visualCache.set(id, specs);
  return specs;
}

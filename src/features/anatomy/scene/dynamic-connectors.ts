import type { StructureSide, Vec3 } from "@/features/anatomy/types/anatomy";
import { parseSidedId } from "@/features/anatomy/scene/visual-specs";

export interface ConnectorSpec {
  origin: Vec3;
  insertion: Vec3;
  radius: number;
}

const sx = (side: StructureSide, x: number) => (side === "left" ? x : -x);
const p = (side: StructureSide, x: number, y: number, z: number): Vec3 => [sx(side, x), y, z];

export const LEFT_KNEE_PIVOT: Vec3 = [0.234, -0.282, -0.106];
export const RIGHT_KNEE_PIVOT: Vec3 = [-0.234, -0.282, -0.106];

export function kneePivotForSide(side: StructureSide): Vec3 {
  return side === "left" ? LEFT_KNEE_PIVOT : RIGHT_KNEE_PIVOT;
}

export function connectorSpecFor(id: string): ConnectorSpec | null {
  const { baseId, side } = parseSidedId(id);
  if (!side) return null;
  switch (baseId) {
    case "acl":
      return { origin: p(side, 0.268, -0.303, -0.134), insertion: p(side, 0.232, -0.343, -0.04), radius: 0.027 };
    case "pcl":
      return { origin: p(side, 0.235, -0.266, -0.135), insertion: p(side, 0.256, -0.358, -0.161), radius: 0.031 };
    case "mcl":
      return { origin: p(side, 0.11, -0.255, -0.112), insertion: p(side, 0.2, -0.513, -0.087), radius: 0.024 };
    case "lcl":
      return { origin: p(side, 0.37, -0.241, -0.108), insertion: p(side, 0.403, -0.411, -0.138), radius: 0.02 };
    case "patellar-ligament":
      return { origin: p(side, 0.302, -0.272, 0.089), insertion: p(side, 0.295, -0.495, 0.016), radius: 0.027 };
    case "patellar-tendon":
      return { origin: p(side, 0.302, -0.272, 0.089), insertion: p(side, 0.295, -0.495, 0.016), radius: 0.024 };
    case "quadriceps-tendon":
      return { origin: p(side, 0.26, 0.02, -0.01), insertion: p(side, 0.25, -0.28, 0.02), radius: 0.043 };
    case "hamstring-tendons":
      return { origin: p(side, 0.27, -0.02, -0.16), insertion: p(side, 0.29, -0.55, -0.13), radius: 0.032 };
    default:
      return null;
  }
}
